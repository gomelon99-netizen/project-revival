import { createHash, randomBytes } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

import {
  defaultDisplayName,
  isMissingTeamSchemaError,
  type WorkspaceOption,
  type WorkspaceRole,
} from "./types";

// Untyped handle for tables created by supabase/workspace_team_schema.sql
export const teamDb = supabaseAdmin as unknown as SupabaseClient;

export function createInviteToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashInviteToken(rawToken: string): string {
  return createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function sanitizeOrigin(raw: string | undefined): string {
  const fallback =
    process.env["APP_URL"]?.trim().replace(/\/+$/, "") ||
    process.env["VITE_APP_URL"]?.trim().replace(/\/+$/, "") ||
    "http://localhost:3000";
  if (!raw) return fallback;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return fallback;
    return parsed.origin;
  } catch {
    return fallback;
  }
}

export async function getAuthUserEmail(userId: string, claimsEmail?: unknown): Promise<string> {
  if (typeof claimsEmail === "string" && claimsEmail.includes("@")) {
    return claimsEmail.trim().toLowerCase();
  }
  const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
  return (data.user?.email ?? "").trim().toLowerCase();
}

export async function getWorkspaceBusinessName(ownerId: string): Promise<string> {
  const { data } = await supabaseAdmin
    .from("ai_agent_settings")
    .select("knowledge")
    .eq("user_id", ownerId)
    .maybeSingle();
  const knowledge = data?.knowledge;
  if (knowledge && typeof knowledge === "object" && !Array.isArray(knowledge)) {
    const businessName = (knowledge as Record<string, unknown>)["businessName"];
    if (typeof businessName === "string" && businessName.trim()) {
      return businessName.trim().slice(0, 80);
    }
  }
  return "Relay Workspace";
}

export interface ResolvedWorkspace {
  schemaReady: boolean;
  schemaError?: string | null;
  userId: string;
  email: string;
  displayName: string;
  workspaceOwnerId: string;
  workspaceName: string;
  role: WorkspaceRole;
  canManage: boolean;
  workspaces: WorkspaceOption[];
}

function formatTeamSchemaError(error: { code?: string; message?: string }): string {
  const code = error.code ? ` (${error.code})` : "";
  const msg = error.message?.trim() || "Database query failed";
  return `${msg}${code}`;
}

export async function resolveWorkspaceContext(
  userId: string,
  claimsEmail?: unknown,
): Promise<ResolvedWorkspace> {
  const email = await getAuthUserEmail(userId, claimsEmail);
  const fallbackName = defaultDisplayName(email);

  const profileRes = await teamDb
    .from("workspace_profiles")
    .select("user_id, email, display_name, active_workspace_owner_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (profileRes.error) {
    const code = String(profileRes.error.code ?? "");
    const formatted = formatTeamSchemaError(profileRes.error);
    if (isMissingTeamSchemaError(profileRes.error) || code === "42501") {
      console.error("[Team] workspace_profiles check failed:", formatted);
      const name = await getWorkspaceBusinessName(userId);
      return {
        schemaReady: false,
        schemaError: formatted,
        userId,
        email,
        displayName: fallbackName,
        workspaceOwnerId: userId,
        workspaceName: name,
        role: "owner",
        canManage: true,
        workspaces: [{ ownerId: userId, name, role: "owner", isCurrent: true }],
      };
    }
    console.error("[Team] Unexpected workspace_profiles error:", formatted);
  }

  let displayName =
    typeof profileRes.data?.display_name === "string" && profileRes.data.display_name.trim()
      ? profileRes.data.display_name.trim()
      : fallbackName;

  if (!profileRes.data) {
    await teamDb.from("workspace_profiles").upsert(
      {
        user_id: userId,
        email,
        display_name: displayName,
        active_workspace_owner_id: userId,
      },
      { onConflict: "user_id" },
    );
  }

  const membershipsRes = await teamDb
    .from("workspace_members")
    .select("workspace_owner_id, role, status, display_name")
    .eq("user_id", userId)
    .eq("status", "active");

  if (membershipsRes.error) {
    const code = String(membershipsRes.error.code ?? "");
    const formatted = formatTeamSchemaError(membershipsRes.error);
    if (isMissingTeamSchemaError(membershipsRes.error) || code === "42501") {
      console.error("[Team] workspace_members check failed:", formatted);
      const name = await getWorkspaceBusinessName(userId);
      return {
        schemaReady: false,
        schemaError: formatted,
        userId,
        email,
        displayName,
        workspaceOwnerId: userId,
        workspaceName: name,
        role: "owner",
        canManage: true,
        workspaces: [{ ownerId: userId, name, role: "owner", isCurrent: true }],
      };
    }
    console.error("[Team] Unexpected workspace_members error:", formatted);
  }

  const memberRows = (membershipsRes.data ?? []) as Array<{
    workspace_owner_id: string;
    role: WorkspaceRole;
    status: string;
    display_name: string;
  }>;

  const preferredOwnerId =
    typeof profileRes.data?.active_workspace_owner_id === "string"
      ? profileRes.data.active_workspace_owner_id
      : null;

  let activeOwnerId = userId;
  let activeRole: WorkspaceRole = "owner";

  if (preferredOwnerId && preferredOwnerId !== userId) {
    const match = memberRows.find((row) => row.workspace_owner_id === preferredOwnerId);
    if (match) {
      activeOwnerId = match.workspace_owner_id;
      activeRole = match.role === "admin" ? "admin" : match.role === "owner" ? "owner" : "member";
    }
  } else if (!preferredOwnerId && memberRows.length === 1 && memberRows[0]) {
    // Only auto-enter joined workspace if user has no explicit preference yet
    // and owns no conversations of their own.
    const ownConv = await supabaseAdmin
      .from("conversations")
      .select("id")
      .eq("user_id", userId)
      .limit(1);
    if ((ownConv.data ?? []).length === 0) {
      activeOwnerId = memberRows[0].workspace_owner_id;
      activeRole = memberRows[0].role === "admin" ? "admin" : "member";
    }
  }

  const ownerIds = [...new Set([userId, ...memberRows.map((row) => row.workspace_owner_id)])];
  const names = await Promise.all(
    ownerIds.map(async (id) => ({
      id,
      name: await getWorkspaceBusinessName(id),
    })),
  );
  const nameByOwner = new Map(names.map((item) => [item.id, item.name]));

  const workspaces: WorkspaceOption[] = ownerIds.map((ownerId) => {
    const row = memberRows.find((item) => item.workspace_owner_id === ownerId);
    const role: WorkspaceRole =
      ownerId === userId ? "owner" : row?.role === "admin" ? "admin" : "member";
    const baseName = nameByOwner.get(ownerId) ?? "Relay Workspace";
    return {
      ownerId,
      name: ownerId === userId ? `${baseName} (yours)` : baseName,
      role,
      isCurrent: ownerId === activeOwnerId,
    };
  });

  if (!displayName) displayName = fallbackName;

  return {
    schemaReady: true,
    userId,
    email,
    displayName,
    workspaceOwnerId: activeOwnerId,
    workspaceName: nameByOwner.get(activeOwnerId) ?? "Relay Workspace",
    role: activeRole,
    canManage: activeRole === "owner" || activeRole === "admin",
    workspaces,
  };
}

export async function isActiveWorkspaceMember(
  userId: string,
  workspaceOwnerId: string,
): Promise<boolean> {
  if (userId === workspaceOwnerId) return true;
  const { data, error } = await teamDb
    .from("workspace_members")
    .select("id")
    .eq("workspace_owner_id", workspaceOwnerId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
}

export interface SendInviteEmailResult {
  sent: boolean;
  configured: boolean;
  error: string | null;
}

export type EdgeEmailPayload =
  | {
      kind?: "team_invite";
      to: string;
      inviteeName: string;
      inviterName: string;
      workspaceName: string;
      role: "admin" | "member";
      inviteUrl: string;
      expiresAt: string;
    }
  | {
      kind: "account_deletion" | "account_restoration";
      to: string;
      displayName?: string;
      scheduledFor: string;
      restoreUrl: string;
    }
  | {
      kind: "welcome";
      to: string;
      displayName?: string;
      businessName?: string;
      dashboardUrl: string;
    };

/**
 * Calls the Supabase Edge Function `send-team-invite`, which reads Resend API
 * credentials (RESEND_API_KEY, RESEND_SENDER_EMAIL, optional RESEND_REPLY_TO)
 * strictly from Supabase secrets.
 */
export async function callEmailEdgeFunction(
  input: EdgeEmailPayload,
): Promise<SendInviteEmailResult> {
  const supabaseUrl = process.env["SUPABASE_URL"]?.trim().replace(/\/+$/, "");
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
  if (!supabaseUrl || !serviceKey) {
    return {
      sent: false,
      configured: false,
      error: "Supabase server environment variables are missing.",
    };
  }

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/send-team-invite`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(12_000),
    });

    const payload = (await response.json().catch(() => null)) as {
      sent?: boolean;
      configured?: boolean;
      error?: string;
    } | null;

    if (!response.ok) {
      return {
        sent: false,
        configured: false,
        error:
          response.status === 404
            ? "Deploy the send-team-invite Edge Function in Supabase to send emails automatically."
            : (payload?.error ?? `Email function returned HTTP ${response.status}.`),
      };
    }

    return {
      sent: Boolean(payload?.sent),
      configured: payload?.configured !== false,
      error: payload?.sent ? null : (payload?.error ?? "Email was not sent."),
    };
  } catch {
    return {
      sent: false,
      configured: false,
      error: "Could not reach the send-team-invite Supabase Edge Function.",
    };
  }
}

export async function sendInviteEmailViaEdgeFunction(input: {
  to: string;
  inviteeName: string;
  inviterName: string;
  workspaceName: string;
  role: "admin" | "member";
  inviteUrl: string;
  expiresAt: string;
}): Promise<SendInviteEmailResult> {
  return callEmailEdgeFunction({ kind: "team_invite", ...input });
}

export async function recordAttributionRow(input: {
  workspaceOwnerId: string;
  conversationId: string;
  whatsappMessageId: string;
  senderUserId: string | null;
  senderName: string;
  source: "human" | "ai_approved" | "ai_auto";
}): Promise<void> {
  const { error } = await teamDb.from("message_attributions").upsert(
    {
      workspace_owner_id: input.workspaceOwnerId,
      conversation_id: input.conversationId,
      whatsapp_message_id: input.whatsappMessageId,
      sender_user_id: input.senderUserId,
      sender_name: input.senderName.trim().slice(0, 80) || "Team member",
      source: input.source,
    },
    { onConflict: "workspace_owner_id,whatsapp_message_id" },
  );
  if (error && !isMissingTeamSchemaError(error)) {
    console.error("Failed to record message attribution:", error.message);
  }
}
