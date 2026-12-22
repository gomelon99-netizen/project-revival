import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { defaultDisplayName, isMissingTeamSchemaError } from "./team/types";

const GRACE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

const scheduleDeletionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(3, "Please tell us briefly why you're deleting your account.")
    .max(500, "Keep your reason under 500 characters."),
  origin: z.string().trim().max(300).optional(),
});

const requestRestorationSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(160),
  note: z.string().trim().max(500).optional().default(""),
  origin: z.string().trim().max(300).optional(),
});

const tokenSchema = z.object({
  token: z.string().trim().min(16).max(200),
});

export type DeletionQueueStatus = "pending" | "restoration_requested" | "restored" | "completed";

export interface DeletionCheckResult {
  scheduledForDeletion: boolean;
  status: DeletionQueueStatus | null;
  email: string;
  scheduledFor: string | null;
}

export interface RestorationPreviewResult {
  found: boolean;
  expired: boolean;
  status: DeletionQueueStatus | "invalid";
  email: string;
  scheduledFor: string | null;
}

function readAppMetaString(meta: Record<string, unknown> | undefined, key: string): string | null {
  const value = meta?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export const scheduleAccountDeletion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => scheduleDeletionSchema.parse(data))
  .handler(
    async ({
      data,
      context,
    }): Promise<
      | { ok: true; scheduledFor: string; emailSent: boolean; emailNote: string | null }
      | { ok: false; error: string }
    > => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { callEmailEdgeFunction, createInviteToken, hashInviteToken, sanitizeOrigin, teamDb } =
        await import("./team/workspace.server");

      const userId = context.userId;
      if (!userId) {
        return { ok: false, error: "Could not verify your account session." };
      }

      const authRes = await supabaseAdmin.auth.admin.getUserById(userId);
      const authUser = authRes.data.user;
      const email = (authUser?.email ?? "").trim().toLowerCase();
      if (!authUser || !email) {
        return { ok: false, error: "Could not find your account email." };
      }

      let displayName = defaultDisplayName(email);
      const profileRes = await teamDb
        .from("workspace_profiles")
        .select("display_name")
        .eq("user_id", userId)
        .maybeSingle();
      if (
        !profileRes.error &&
        typeof profileRes.data?.display_name === "string" &&
        profileRes.data.display_name.trim()
      ) {
        displayName = profileRes.data.display_name.trim();
      }

      const now = new Date();
      const requestedAt = now.toISOString();
      const scheduledFor = new Date(now.getTime() + GRACE_WINDOW_MS).toISOString();
      const rawToken = createInviteToken();
      const tokenHash = hashInviteToken(rawToken);
      const origin = sanitizeOrigin(data.origin);
      const restoreUrl = `${origin}/restore?token=${rawToken}`;

      // Persist queued status into server-controlled app_metadata so sign-in is blocked immediately.
      const existingMeta = (authUser.app_metadata ?? {}) as Record<string, unknown>;
      const metaRes = await supabaseAdmin.auth.admin.updateUserById(userId, {
        app_metadata: {
          ...existingMeta,
          deletion_status: "pending",
          deletion_requested_at: requestedAt,
          deletion_scheduled_for: scheduledFor,
          deletion_reason: data.reason,
          deletion_restore_token_hash: tokenHash,
        },
      });
      if (metaRes.error) {
        console.error("[Account Delete] Failed updating app_metadata:", metaRes.error.message);
        return {
          ok: false,
          error: "Could not schedule account deletion right now. Please try again.",
        };
      }

      // Record full queue entry in public.account_deletion_requests when the table exists.
      const queueRes = await teamDb.from("account_deletion_requests").upsert(
        {
          user_id: userId,
          email,
          display_name: displayName,
          reason: data.reason,
          status: "pending",
          restore_token_hash: tokenHash,
          requested_at: requestedAt,
          scheduled_for: scheduledFor,
          restoration_requested_at: null,
          restoration_note: "",
          restored_at: null,
          completed_at: null,
          updated_at: requestedAt,
        },
        { onConflict: "user_id" },
      );
      if (queueRes.error && !isMissingTeamSchemaError(queueRes.error)) {
        console.error(
          "[Account Delete] Failed writing deletion queue row:",
          queueRes.error.message,
        );
      }

      const emailRes = await callEmailEdgeFunction({
        kind: "account_deletion",
        to: email,
        displayName,
        scheduledFor,
        restoreUrl,
      });

      if (!queueRes.error) {
        await teamDb
          .from("account_deletion_requests")
          .update({
            confirmation_email_sent_at: emailRes.sent ? new Date().toISOString() : null,
            confirmation_email_error: emailRes.error,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", userId);
      }

      return {
        ok: true,
        scheduledFor,
        emailSent: emailRes.sent,
        emailNote: emailRes.sent ? null : emailRes.error,
      };
    },
  );

export const checkMyDeletionStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<DeletionCheckResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { teamDb } = await import("./team/workspace.server");

    const authRes = await supabaseAdmin.auth.admin.getUserById(context.userId);
    const authUser = authRes.data.user;
    const email = (authUser?.email ?? "").trim().toLowerCase();
    const meta = (authUser?.app_metadata ?? {}) as Record<string, unknown>;
    const metaStatus = readAppMetaString(meta, "deletion_status");
    const metaScheduled = readAppMetaString(meta, "deletion_scheduled_for");

    const queueRes = await teamDb
      .from("account_deletion_requests")
      .select("status, scheduled_for")
      .eq("user_id", context.userId)
      .maybeSingle();

    const row = !queueRes.error ? queueRes.data : null;
    const rawStatus = (typeof row?.status === "string" ? row.status : null) ?? metaStatus;
    const scheduledFor =
      (typeof row?.scheduled_for === "string" ? row.scheduled_for : null) ?? metaScheduled;

    if (rawStatus === "pending" || rawStatus === "restoration_requested") {
      return {
        scheduledForDeletion: true,
        status: rawStatus,
        email,
        scheduledFor,
      };
    }

    return {
      scheduledForDeletion: false,
      status: rawStatus === "restored" || rawStatus === "completed" ? rawStatus : null,
      email,
      scheduledFor: null,
    };
  });

export const requestAccountRestoration = createServerFn({ method: "POST" })
  .inputValidator((data) => requestRestorationSchema.parse(data))
  .handler(async ({ data }): Promise<{ ok: true; emailSent: boolean; message: string }> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { callEmailEdgeFunction, createInviteToken, hashInviteToken, sanitizeOrigin, teamDb } =
      await import("./team/workspace.server");

    const normalizedEmail = data.email.trim().toLowerCase();
    let targetUserId: string | null = null;
    let displayName = defaultDisplayName(normalizedEmail);
    let scheduledFor: string | null = null;
    let appMeta: Record<string, unknown> = {};

    const queueRes = await teamDb
      .from("account_deletion_requests")
      .select("user_id, display_name, status, scheduled_for")
      .ilike("email", normalizedEmail)
      .in("status", ["pending", "restoration_requested"])
      .maybeSingle();

    if (!queueRes.error && queueRes.data && typeof queueRes.data.user_id === "string") {
      const uid = queueRes.data.user_id;
      targetUserId = uid;
      displayName = queueRes.data.display_name || displayName;
      scheduledFor = queueRes.data.scheduled_for;
      const u = await supabaseAdmin.auth.admin.getUserById(uid);
      if (u.data.user?.app_metadata) {
        appMeta = u.data.user.app_metadata as Record<string, unknown>;
      }
    } else if (queueRes.error && isMissingTeamSchemaError(queueRes.error)) {
      // Fallback via Auth admin lookup if account_deletion_requests table hasn't been created yet.
      const list = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const match = list.data?.users.find(
        (u) => (u.email ?? "").trim().toLowerCase() === normalizedEmail,
      );
      if (match) {
        const meta = (match.app_metadata ?? {}) as Record<string, unknown>;
        const st = readAppMetaString(meta, "deletion_status");
        if (st === "pending" || st === "restoration_requested") {
          targetUserId = match.id;
          scheduledFor = readAppMetaString(meta, "deletion_scheduled_for");
          appMeta = meta;
        }
      }
    }

    const genericSuccess =
      "If that account has a pending deletion within the 7-day window, your restoration request has been logged and a confirmation link has been sent to that email.";

    if (!targetUserId || !scheduledFor) {
      return { ok: true, emailSent: false, message: genericSuccess };
    }

    if (new Date(scheduledFor).getTime() <= Date.now()) {
      return { ok: true, emailSent: false, message: genericSuccess };
    }

    const rawToken = createInviteToken();
    const tokenHash = hashInviteToken(rawToken);
    const nowIso = new Date().toISOString();
    const restoreUrl = `${sanitizeOrigin(data.origin)}/restore?token=${rawToken}`;

    await supabaseAdmin.auth.admin.updateUserById(targetUserId, {
      app_metadata: {
        ...appMeta,
        deletion_status: "restoration_requested",
        deletion_restore_token_hash: tokenHash,
        deletion_restoration_requested_at: nowIso,
      },
    });

    if (!queueRes.error) {
      await teamDb
        .from("account_deletion_requests")
        .update({
          status: "restoration_requested",
          restore_token_hash: tokenHash,
          restoration_requested_at: nowIso,
          restoration_note: data.note,
          updated_at: nowIso,
        })
        .eq("user_id", targetUserId);
    }

    const emailRes = await callEmailEdgeFunction({
      kind: "account_restoration",
      to: normalizedEmail,
      displayName,
      scheduledFor,
      restoreUrl,
    });

    return {
      ok: true,
      emailSent: emailRes.sent,
      message: genericSuccess,
    };
  });

export const previewAccountRestoration = createServerFn({ method: "POST" })
  .inputValidator((data) => tokenSchema.parse(data))
  .handler(async ({ data }): Promise<RestorationPreviewResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { hashInviteToken, teamDb } = await import("./team/workspace.server");

    const tokenHash = hashInviteToken(data.token);
    const queueRes = await teamDb
      .from("account_deletion_requests")
      .select("email, status, scheduled_for")
      .eq("restore_token_hash", tokenHash)
      .maybeSingle();

    if (!queueRes.error && queueRes.data) {
      const scheduledFor = queueRes.data.scheduled_for as string;
      const expired = new Date(scheduledFor).getTime() <= Date.now();
      return {
        found: true,
        expired,
        status: queueRes.data.status as DeletionQueueStatus,
        email: queueRes.data.email as string,
        scheduledFor,
      };
    }

    if (queueRes.error && isMissingTeamSchemaError(queueRes.error)) {
      const list = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const match = list.data?.users.find((u) => {
        const meta = (u.app_metadata ?? {}) as Record<string, unknown>;
        return readAppMetaString(meta, "deletion_restore_token_hash") === tokenHash;
      });
      if (match) {
        const meta = (match.app_metadata ?? {}) as Record<string, unknown>;
        const scheduledFor = readAppMetaString(meta, "deletion_scheduled_for");
        const status = readAppMetaString(meta, "deletion_status");
        const expired = scheduledFor ? new Date(scheduledFor).getTime() <= Date.now() : true;
        return {
          found: true,
          expired,
          status: status === "restoration_requested" || status === "pending" ? status : "invalid",
          email: (match.email ?? "").trim().toLowerCase(),
          scheduledFor,
        };
      }
    }

    return {
      found: false,
      expired: false,
      status: "invalid",
      email: "",
      scheduledFor: null,
    };
  });

export const confirmAccountRestoration = createServerFn({ method: "POST" })
  .inputValidator((data) => tokenSchema.parse(data))
  .handler(
    async ({ data }): Promise<{ ok: true; email: string } | { ok: false; error: string }> => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { hashInviteToken, teamDb } = await import("./team/workspace.server");

      const tokenHash = hashInviteToken(data.token);
      let userId: string | null = null;
      let email = "";
      let status: string | null = null;
      let scheduledFor: string | null = null;

      const queueRes = await teamDb
        .from("account_deletion_requests")
        .select("user_id, email, status, scheduled_for")
        .eq("restore_token_hash", tokenHash)
        .maybeSingle();

      if (!queueRes.error && queueRes.data) {
        userId = queueRes.data.user_id;
        email = queueRes.data.email;
        status = queueRes.data.status;
        scheduledFor = queueRes.data.scheduled_for;
      } else if (queueRes.error && isMissingTeamSchemaError(queueRes.error)) {
        const list = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const match = list.data?.users.find((u) => {
          const meta = (u.app_metadata ?? {}) as Record<string, unknown>;
          return readAppMetaString(meta, "deletion_restore_token_hash") === tokenHash;
        });
        if (match) {
          const meta = (match.app_metadata ?? {}) as Record<string, unknown>;
          userId = match.id;
          email = (match.email ?? "").trim().toLowerCase();
          status = readAppMetaString(meta, "deletion_status");
          scheduledFor = readAppMetaString(meta, "deletion_scheduled_for");
        }
      }

      if (!userId) {
        return { ok: false, error: "This restoration link is invalid or has already been used." };
      }
      if (status === "restored") {
        return { ok: true, email };
      }
      if (
        status === "completed" ||
        (scheduledFor && new Date(scheduledFor).getTime() <= Date.now())
      ) {
        return { ok: false, error: "The 7-day restoration window for this account has expired." };
      }

      const authRes = await supabaseAdmin.auth.admin.getUserById(userId);
      const existingMeta = {
        ...((authRes.data.user?.app_metadata ?? {}) as Record<string, unknown>),
      };
      delete existingMeta["deletion_status"];
      delete existingMeta["deletion_requested_at"];
      delete existingMeta["deletion_scheduled_for"];
      delete existingMeta["deletion_reason"];
      delete existingMeta["deletion_restore_token_hash"];
      delete existingMeta["deletion_restoration_requested_at"];

      const updateAuth = await supabaseAdmin.auth.admin.updateUserById(userId, {
        app_metadata: existingMeta,
      });
      if (updateAuth.error) {
        return { ok: false, error: "Could not restore your account right now. Please try again." };
      }

      if (!queueRes.error) {
        const nowIso = new Date().toISOString();
        await teamDb
          .from("account_deletion_requests")
          .update({
            status: "restored",
            restore_token_hash: null,
            restored_at: nowIso,
            updated_at: nowIso,
          })
          .eq("user_id", userId);
      }

      return { ok: true, email };
    },
  );

const welcomeEmailInputSchema = z.object({
  origin: z.string().trim().max(300).optional(),
  businessName: z.string().trim().max(160).optional(),
});

export const sendMyWelcomeEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data?: { origin?: string; businessName?: string }) =>
    welcomeEmailInputSchema.parse(data ?? {}),
  )
  .handler(
    async ({
      context,
      data,
    }): Promise<{ sent: boolean; alreadySent: boolean; error: string | null }> => {
      const { maybeSendWelcomeEmail } = await import("./welcome-email.server");
      return maybeSendWelcomeEmail({
        userId: context.userId,
        claimsEmail: context.claims["email"],
        businessName: data.businessName,
        origin: data.origin,
      });
    },
  );
