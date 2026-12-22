import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  createInviteSchema,
  displayNameSchema,
  isMissingTeamSchemaError,
  recordAttributionSchema,
  type InvitePreview,
  type MessageAttributionInfo,
  type WorkspaceInviteItem,
  type WorkspaceMemberItem,
  type WorkspaceTeamOverview,
} from "./types";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const getWorkspaceTeamOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<WorkspaceTeamOverview> => {
    const { resolveWorkspaceContext, teamDb } = await import("./workspace.server");
    const ws = await resolveWorkspaceContext(context.userId, context.claims["email"]);

    if (!ws.schemaReady) {
      return {
        schemaReady: false,
        schemaError: ws.schemaError ?? null,
        me: { userId: ws.userId, email: ws.email, displayName: ws.displayName },
        activeWorkspace: {
          ownerId: ws.workspaceOwnerId,
          name: ws.workspaceName,
          role: ws.role,
          canManage: ws.canManage,
        },
        workspaces: ws.workspaces,
        members: [
          {
            id: ws.userId,
            userId: ws.userId,
            email: ws.email,
            displayName: ws.displayName,
            role: "owner",
            joinedAt: new Date().toISOString(),
          },
        ],
        invites: [],
      };
    }

    const [membersRes, ownerProfileRes, invitesRes] = await Promise.all([
      teamDb
        .from("workspace_members")
        .select("id, user_id, email, display_name, role, joined_at")
        .eq("workspace_owner_id", ws.workspaceOwnerId)
        .eq("status", "active")
        .order("joined_at", { ascending: true }),
      teamDb
        .from("workspace_profiles")
        .select("user_id, email, display_name, created_at")
        .eq("user_id", ws.workspaceOwnerId)
        .maybeSingle(),
      ws.canManage
        ? teamDb
            .from("workspace_invites")
            .select(
              "id, email, invitee_name, role, invited_by_name, status, expires_at, created_at, email_sent_at, email_error",
            )
            .eq("workspace_owner_id", ws.workspaceOwnerId)
            .in("status", ["pending", "accepted"])
            .order("created_at", { ascending: false })
            .limit(30)
        : Promise.resolve({ data: [], error: null }),
    ]);

    const members: WorkspaceMemberItem[] = [];
    const ownerProfile = ownerProfileRes.data as {
      user_id: string;
      email: string;
      display_name: string;
      created_at: string;
    } | null;

    members.push({
      id: `owner-${ws.workspaceOwnerId}`,
      userId: ws.workspaceOwnerId,
      email: ownerProfile?.email || (ws.workspaceOwnerId === ws.userId ? ws.email : ""),
      displayName:
        ownerProfile?.display_name ||
        (ws.workspaceOwnerId === ws.userId ? ws.displayName : "Workspace owner"),
      role: "owner",
      joinedAt: ownerProfile?.created_at ?? new Date().toISOString(),
    });

    for (const row of (membersRes.data ?? []) as Array<{
      id: string;
      user_id: string;
      email: string;
      display_name: string;
      role: "owner" | "admin" | "member";
      joined_at: string;
    }>) {
      if (row.user_id === ws.workspaceOwnerId) continue;
      members.push({
        id: row.id,
        userId: row.user_id,
        email: row.email,
        displayName: row.display_name || row.email,
        role: row.role,
        joinedAt: row.joined_at,
      });
    }

    const now = Date.now();
    const invites: WorkspaceInviteItem[] = (
      (invitesRes.data ?? []) as Array<{
        id: string;
        email: string;
        invitee_name: string;
        role: "admin" | "member";
        invited_by_name: string;
        status: "pending" | "accepted" | "revoked" | "expired";
        expires_at: string;
        created_at: string;
        email_sent_at: string | null;
        email_error: string | null;
      }>
    ).map((row) => {
      const expired = row.status === "pending" && new Date(row.expires_at).getTime() < now;
      return {
        id: row.id,
        email: row.email,
        inviteeName: row.invitee_name ?? "",
        role: row.role,
        invitedByName: row.invited_by_name ?? "Owner",
        status: expired ? "expired" : row.status,
        expiresAt: row.expires_at,
        createdAt: row.created_at,
        emailSentAt: row.email_sent_at,
        emailError: row.email_error,
      };
    });

    return {
      schemaReady: true,
      me: { userId: ws.userId, email: ws.email, displayName: ws.displayName },
      activeWorkspace: {
        ownerId: ws.workspaceOwnerId,
        name: ws.workspaceName,
        role: ws.role,
        canManage: ws.canManage,
      },
      workspaces: ws.workspaces,
      members,
      invites,
    };
  });

export const updateMyDisplayName = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => displayNameSchema.parse(data))
  .handler(
    async ({
      data,
      context,
    }): Promise<{ ok: true; displayName: string } | { ok: false; error: string }> => {
      const { getAuthUserEmail, teamDb } = await import("./workspace.server");
      const email = await getAuthUserEmail(context.userId, context.claims["email"]);
      const displayName = data.displayName.trim();

      const { error } = await teamDb.from("workspace_profiles").upsert(
        {
          user_id: context.userId,
          email,
          display_name: displayName,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );
      if (error) {
        if (isMissingTeamSchemaError(error)) {
          return {
            ok: false,
            error: "Run supabase/workspace_team_schema.sql in Supabase first.",
          };
        }
        return { ok: false, error: error.message };
      }

      await teamDb
        .from("workspace_members")
        .update({ display_name: displayName, updated_at: new Date().toISOString() })
        .eq("user_id", context.userId);

      return { ok: true, displayName };
    },
  );

export const switchActiveWorkspace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ ownerId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; error: string }> => {
    const { getAuthUserEmail, isActiveWorkspaceMember, teamDb } =
      await import("./workspace.server");
    const allowed = await isActiveWorkspaceMember(context.userId, data.ownerId);
    if (!allowed) return { ok: false, error: "You don't have access to that workspace." };
    const email = await getAuthUserEmail(context.userId, context.claims["email"]);
    const { error } = await teamDb.from("workspace_profiles").upsert(
      {
        user_id: context.userId,
        email,
        active_workspace_owner_id: data.ownerId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

export const sendWorkspaceInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => createInviteSchema.parse(data))
  .handler(
    async ({
      data,
      context,
    }): Promise<
      | { ok: true; inviteUrl: string; emailSent: boolean; emailNote: string | null }
      | { ok: false; error: string }
    > => {
      const {
        createInviteToken,
        hashInviteToken,
        resolveWorkspaceContext,
        sanitizeOrigin,
        sendInviteEmailViaEdgeFunction,
        teamDb,
      } = await import("./workspace.server");

      const ws = await resolveWorkspaceContext(context.userId, context.claims["email"]);
      if (!ws.schemaReady) {
        return {
          ok: false,
          error: "Run supabase/workspace_team_schema.sql in Supabase first.",
        };
      }
      if (!ws.canManage) {
        return { ok: false, error: "Only workspace owners and admins can invite teammates." };
      }

      if (data.email === ws.email) {
        return { ok: false, error: "You're already in this workspace." };
      }

      const existingMember = await teamDb
        .from("workspace_members")
        .select("id")
        .eq("workspace_owner_id", ws.workspaceOwnerId)
        .eq("status", "active")
        .ilike("email", data.email)
        .maybeSingle();
      if (existingMember.data) {
        return { ok: false, error: "That person is already an active teammate." };
      }

      const rawToken = createInviteToken();
      const tokenHash = hashInviteToken(rawToken);
      const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();
      const origin = sanitizeOrigin(data.origin);
      const inviteUrl = `${origin}/invite?token=${rawToken}`;

      // Revoke any older pending invite for the same email so only the newest link works.
      await teamDb
        .from("workspace_invites")
        .update({ status: "revoked", updated_at: new Date().toISOString() })
        .eq("workspace_owner_id", ws.workspaceOwnerId)
        .eq("status", "pending")
        .ilike("email", data.email);

      const inserted = await teamDb
        .from("workspace_invites")
        .insert({
          workspace_owner_id: ws.workspaceOwnerId,
          workspace_name: ws.workspaceName,
          email: data.email,
          invitee_name: data.inviteeName ?? "",
          role: data.role,
          token_hash: tokenHash,
          invited_by_user_id: ws.userId,
          invited_by_name: ws.displayName,
          status: "pending",
          expires_at: expiresAt,
        })
        .select("id")
        .single();

      if (inserted.error || !inserted.data) {
        return { ok: false, error: inserted.error?.message ?? "Could not create invite." };
      }

      const emailResult = await sendInviteEmailViaEdgeFunction({
        to: data.email,
        inviteeName: data.inviteeName ?? "",
        inviterName: ws.displayName,
        workspaceName: ws.workspaceName,
        role: data.role,
        inviteUrl,
        expiresAt,
      });

      await teamDb
        .from("workspace_invites")
        .update({
          email_sent_at: emailResult.sent ? new Date().toISOString() : null,
          email_error: emailResult.error,
          updated_at: new Date().toISOString(),
        })
        .eq("id", inserted.data.id);

      return {
        ok: true,
        inviteUrl,
        emailSent: emailResult.sent,
        emailNote: emailResult.sent ? null : emailResult.error,
      };
    },
  );

export const resendWorkspaceInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ inviteId: z.string().uuid(), origin: z.string().max(300).optional() }).parse(data),
  )
  .handler(
    async ({
      data,
      context,
    }): Promise<
      | { ok: true; inviteUrl: string; emailSent: boolean; emailNote: string | null }
      | { ok: false; error: string }
    > => {
      const {
        createInviteToken,
        hashInviteToken,
        resolveWorkspaceContext,
        sanitizeOrigin,
        sendInviteEmailViaEdgeFunction,
        teamDb,
      } = await import("./workspace.server");

      const ws = await resolveWorkspaceContext(context.userId, context.claims["email"]);
      if (!ws.canManage) return { ok: false, error: "Only owners and admins can resend invites." };

      const inviteRes = await teamDb
        .from("workspace_invites")
        .select("id, workspace_owner_id, email, invitee_name, role, status")
        .eq("id", data.inviteId)
        .eq("workspace_owner_id", ws.workspaceOwnerId)
        .maybeSingle();

      if (inviteRes.error || !inviteRes.data) {
        return { ok: false, error: "Invite not found." };
      }
      if (inviteRes.data.status === "accepted") {
        return { ok: false, error: "This invite was already accepted." };
      }

      const rawToken = createInviteToken();
      const tokenHash = hashInviteToken(rawToken);
      const expiresAt = new Date(Date.now() + INVITE_TTL_MS).toISOString();
      const inviteUrl = `${sanitizeOrigin(data.origin)}/invite?token=${rawToken}`;

      const updateRes = await teamDb
        .from("workspace_invites")
        .update({
          token_hash: tokenHash,
          status: "pending",
          expires_at: expiresAt,
          workspace_name: ws.workspaceName,
          invited_by_name: ws.displayName,
          updated_at: new Date().toISOString(),
        })
        .eq("id", data.inviteId);

      if (updateRes.error) return { ok: false, error: updateRes.error.message };

      const emailResult = await sendInviteEmailViaEdgeFunction({
        to: inviteRes.data.email,
        inviteeName: inviteRes.data.invitee_name ?? "",
        inviterName: ws.displayName,
        workspaceName: ws.workspaceName,
        role: inviteRes.data.role === "admin" ? "admin" : "member",
        inviteUrl,
        expiresAt,
      });

      await teamDb
        .from("workspace_invites")
        .update({
          email_sent_at: emailResult.sent ? new Date().toISOString() : null,
          email_error: emailResult.error,
          updated_at: new Date().toISOString(),
        })
        .eq("id", data.inviteId);

      return {
        ok: true,
        inviteUrl,
        emailSent: emailResult.sent,
        emailNote: emailResult.sent ? null : emailResult.error,
      };
    },
  );

export const revokeWorkspaceInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ inviteId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; error: string }> => {
    const { resolveWorkspaceContext, teamDb } = await import("./workspace.server");
    const ws = await resolveWorkspaceContext(context.userId, context.claims["email"]);
    if (!ws.canManage) return { ok: false, error: "Only owners and admins can revoke invites." };

    const { error } = await teamDb
      .from("workspace_invites")
      .update({ status: "revoked", updated_at: new Date().toISOString() })
      .eq("id", data.inviteId)
      .eq("workspace_owner_id", ws.workspaceOwnerId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

export const removeWorkspaceMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ memberId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; error: string }> => {
    const { resolveWorkspaceContext, teamDb } = await import("./workspace.server");
    const ws = await resolveWorkspaceContext(context.userId, context.claims["email"]);
    if (!ws.canManage) return { ok: false, error: "Only owners and admins can remove teammates." };

    const row = await teamDb
      .from("workspace_members")
      .select("id, user_id, role")
      .eq("id", data.memberId)
      .eq("workspace_owner_id", ws.workspaceOwnerId)
      .maybeSingle();

    if (!row.data) return { ok: false, error: "Member not found." };
    if (row.data.user_id === ws.workspaceOwnerId || row.data.role === "owner") {
      return { ok: false, error: "The workspace owner cannot be removed." };
    }

    const { error } = await teamDb
      .from("workspace_members")
      .update({ status: "removed", updated_at: new Date().toISOString() })
      .eq("id", data.memberId);
    if (error) return { ok: false, error: error.message };

    // Reset removed member's active workspace back to their own workspace if they were viewing this one.
    await teamDb
      .from("workspace_profiles")
      .update({ active_workspace_owner_id: row.data.user_id, updated_at: new Date().toISOString() })
      .eq("user_id", row.data.user_id)
      .eq("active_workspace_owner_id", ws.workspaceOwnerId);

    return { ok: true };
  });

export const previewWorkspaceInvite = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ token: z.string().min(16).max(200) }).parse(data))
  .handler(async ({ data }): Promise<InvitePreview> => {
    const { hashInviteToken, teamDb } = await import("./workspace.server");
    const tokenHash = hashInviteToken(data.token);

    const res = await teamDb
      .from("workspace_invites")
      .select("workspace_name, invited_by_name, email, invitee_name, role, status, expires_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (res.error) {
      if (isMissingTeamSchemaError(res.error)) {
        return {
          schemaReady: false,
          found: false,
          status: "invalid",
          workspaceName: "",
          inviterName: "",
          inviteeEmail: "",
          inviteeName: "",
          role: "member",
          expiresAt: null,
        };
      }
      return {
        schemaReady: true,
        found: false,
        status: "invalid",
        workspaceName: "",
        inviterName: "",
        inviteeEmail: "",
        inviteeName: "",
        role: "member",
        expiresAt: null,
      };
    }

    if (!res.data) {
      return {
        schemaReady: true,
        found: false,
        status: "invalid",
        workspaceName: "",
        inviterName: "",
        inviteeEmail: "",
        inviteeName: "",
        role: "member",
        expiresAt: null,
      };
    }

    const expired =
      res.data.status === "pending" && new Date(res.data.expires_at).getTime() < Date.now();

    return {
      schemaReady: true,
      found: true,
      status: expired ? "expired" : res.data.status,
      workspaceName: res.data.workspace_name || "Relay Workspace",
      inviterName: res.data.invited_by_name || "Workspace owner",
      inviteeEmail: res.data.email,
      inviteeName: res.data.invitee_name || "",
      role: res.data.role === "admin" ? "admin" : "member",
      expiresAt: res.data.expires_at,
    };
  });

export const acceptWorkspaceInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        token: z.string().min(16).max(200),
        displayName: z.string().trim().min(1).max(80).optional(),
      })
      .parse(data),
  )
  .handler(
    async ({
      data,
      context,
    }): Promise<{ ok: true; workspaceName: string } | { ok: false; error: string }> => {
      const { getAuthUserEmail, hashInviteToken, teamDb } = await import("./workspace.server");
      const { defaultDisplayName } = await import("./types");

      const email = await getAuthUserEmail(context.userId, context.claims["email"]);
      const tokenHash = hashInviteToken(data.token);

      const inviteRes = await teamDb
        .from("workspace_invites")
        .select(
          "id, workspace_owner_id, workspace_name, email, invitee_name, role, status, expires_at",
        )
        .eq("token_hash", tokenHash)
        .maybeSingle();

      if (inviteRes.error) {
        if (isMissingTeamSchemaError(inviteRes.error)) {
          return {
            ok: false,
            error: "Run supabase/workspace_team_schema.sql in Supabase first.",
          };
        }
        return { ok: false, error: inviteRes.error.message };
      }

      const invite = inviteRes.data;
      if (!invite) return { ok: false, error: "This invitation link is invalid." };
      if (invite.status === "accepted") {
        return { ok: false, error: "This invitation has already been accepted." };
      }
      if (invite.status === "revoked") {
        return { ok: false, error: "This invitation was revoked by the workspace owner." };
      }
      if (new Date(invite.expires_at).getTime() < Date.now()) {
        return { ok: false, error: "This invitation has expired. Ask the owner to resend it." };
      }
      if (email !== String(invite.email).trim().toLowerCase()) {
        return {
          ok: false,
          error: `This invitation was sent to ${invite.email}. Sign in with that email address to join.`,
        };
      }

      const existingProfile = await teamDb
        .from("workspace_profiles")
        .select("display_name")
        .eq("user_id", context.userId)
        .maybeSingle();

      const resolvedName =
        data.displayName?.trim() ||
        existingProfile.data?.display_name?.trim() ||
        invite.invitee_name?.trim() ||
        defaultDisplayName(email);

      await teamDb.from("workspace_profiles").upsert(
        {
          user_id: context.userId,
          email,
          display_name: resolvedName,
          active_workspace_owner_id: invite.workspace_owner_id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );

      if (context.userId !== invite.workspace_owner_id) {
        const memberRes = await teamDb.from("workspace_members").upsert(
          {
            workspace_owner_id: invite.workspace_owner_id,
            user_id: context.userId,
            email,
            display_name: resolvedName,
            role: invite.role === "admin" ? "admin" : "member",
            status: "active",
            joined_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "workspace_owner_id,user_id" },
        );
        if (memberRes.error) return { ok: false, error: memberRes.error.message };
      }

      await teamDb
        .from("workspace_invites")
        .update({
          status: "accepted",
          accepted_by_user_id: context.userId,
          accepted_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", invite.id);

      return { ok: true, workspaceName: invite.workspace_name || "Workspace" };
    },
  );

export const recordMessageAttribution = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => recordAttributionSchema.parse(data))
  .handler(async ({ data, context }): Promise<{ ok: boolean }> => {
    const { recordAttributionRow, resolveWorkspaceContext } = await import("./workspace.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ws = await resolveWorkspaceContext(context.userId, context.claims["email"]);
    if (!ws.schemaReady) return { ok: false };

    const conv = await supabaseAdmin
      .from("conversations")
      .select("id")
      .eq("id", data.conversationId)
      .eq("user_id", ws.workspaceOwnerId)
      .maybeSingle();
    if (conv.error || !conv.data) return { ok: false };

    await recordAttributionRow({
      workspaceOwnerId: ws.workspaceOwnerId,
      conversationId: data.conversationId,
      whatsappMessageId: data.whatsappMessageId,
      senderUserId: ws.userId,
      senderName: ws.displayName,
      source: data.source,
    });
    return { ok: true };
  });

export const getConversationAttributions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ conversationId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }): Promise<Record<string, MessageAttributionInfo>> => {
    const { resolveWorkspaceContext, teamDb } = await import("./workspace.server");
    const ws = await resolveWorkspaceContext(context.userId, context.claims["email"]);
    if (!ws.schemaReady) return {};

    const res = await teamDb
      .from("message_attributions")
      .select("whatsapp_message_id, sender_name, source, sender_user_id")
      .eq("workspace_owner_id", ws.workspaceOwnerId)
      .eq("conversation_id", data.conversationId)
      .order("created_at", { ascending: false })
      .limit(500);

    if (res.error) return {};

    const out: Record<string, MessageAttributionInfo> = {};
    for (const row of (res.data ?? []) as Array<{
      whatsapp_message_id: string;
      sender_name: string;
      source: "human" | "ai_approved" | "ai_auto";
      sender_user_id: string | null;
    }>) {
      out[row.whatsapp_message_id] = {
        senderName: row.sender_name,
        source: row.source,
        senderUserId: row.sender_user_id,
      };
    }
    return out;
  });
