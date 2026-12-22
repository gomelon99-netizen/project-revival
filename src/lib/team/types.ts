import { z } from "zod";

export const WORKSPACE_ROLES = ["owner", "admin", "member"] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const INVITE_ROLES = ["admin", "member"] as const;
export type InviteRole = (typeof INVITE_ROLES)[number];

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  owner: "Owner",
  admin: "Admin",
  member: "Member",
};

export interface WorkspaceOption {
  ownerId: string;
  name: string;
  role: WorkspaceRole;
  isCurrent: boolean;
}

export interface WorkspaceMemberItem {
  id: string;
  userId: string;
  email: string;
  displayName: string;
  role: WorkspaceRole;
  joinedAt: string;
}

export interface WorkspaceInviteItem {
  id: string;
  email: string;
  inviteeName: string;
  role: InviteRole;
  invitedByName: string;
  status: "pending" | "accepted" | "revoked" | "expired";
  expiresAt: string;
  createdAt: string;
  emailSentAt: string | null;
  emailError: string | null;
}

export interface WorkspaceTeamOverview {
  schemaReady: boolean;
  schemaError?: string | null;
  me: {
    userId: string;
    email: string;
    displayName: string;
  };
  activeWorkspace: {
    ownerId: string;
    name: string;
    role: WorkspaceRole;
    canManage: boolean;
  };
  workspaces: WorkspaceOption[];
  members: WorkspaceMemberItem[];
  invites: WorkspaceInviteItem[];
}

export interface MessageAttributionInfo {
  senderName: string;
  source: "human" | "ai_approved" | "ai_auto";
  senderUserId: string | null;
}

export interface InvitePreview {
  schemaReady: boolean;
  found: boolean;
  status: "pending" | "accepted" | "revoked" | "expired" | "invalid";
  workspaceName: string;
  inviterName: string;
  inviteeEmail: string;
  inviteeName: string;
  role: InviteRole;
  expiresAt: string | null;
}

export const displayNameSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Enter the name teammates and customers should see on your replies.")
    .max(80, "Keep your name under 80 characters."),
});

export const createInviteSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(160),
  inviteeName: z.string().trim().max(80).optional().default(""),
  role: z.enum(INVITE_ROLES).default("member"),
  origin: z.string().trim().max(300).optional(),
});

export const recordAttributionSchema = z.object({
  conversationId: z.string().uuid(),
  whatsappMessageId: z.string().trim().min(1).max(200),
  source: z.enum(["human", "ai_approved", "ai_auto"]).default("human"),
});

export function defaultDisplayName(email: string | null | undefined): string {
  const local = (email ?? "").split("@")[0]?.trim() ?? "";
  if (!local) return "Team member";
  return local
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .slice(0, 60);
}

export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) return "TM";
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("");
}

export function isMissingTeamSchemaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String(error.code ?? "") : "";
  const message = "message" in error ? String(error.message ?? "") : "";
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    code === "PGRST204" ||
    /does not exist|Could not find the table|in the schema cache/i.test(message)
  );
}
