import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { formatDistanceToNow } from "date-fns";
import { Check, Copy, Loader2, Mail, RotateCw, Trash2, UserPlus, Users, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getWorkspaceTeamOverview,
  removeWorkspaceMember,
  resendWorkspaceInvite,
  revokeWorkspaceInvite,
  sendWorkspaceInvite,
  switchActiveWorkspace,
  updateMyDisplayName,
} from "@/lib/team/functions";
import { initialsFromName, ROLE_LABELS, type InviteRole } from "@/lib/team/types";
import { cn } from "@/lib/utils";

export const TEAM_OVERVIEW_KEY = ["workspace-team-overview"] as const;

export function TeamSection() {
  const queryClient = useQueryClient();
  const loadOverview = useServerFn(getWorkspaceTeamOverview);
  const saveNameFn = useServerFn(updateMyDisplayName);
  const switchWsFn = useServerFn(switchActiveWorkspace);
  const sendInviteFn = useServerFn(sendWorkspaceInvite);
  const resendInviteFn = useServerFn(resendWorkspaceInvite);
  const revokeInviteFn = useServerFn(revokeWorkspaceInvite);
  const removeMemberFn = useServerFn(removeWorkspaceMember);

  const overview = useQuery({
    queryKey: TEAM_OVERVIEW_KEY,
    queryFn: () => loadOverview(),
  });

  const [displayName, setDisplayName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<InviteRole>("member");
  const [lastInvite, setLastInvite] = useState<{
    email: string;
    url: string;
    emailSent: boolean;
    note: string | null;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (overview.data?.me.displayName) {
      setDisplayName(overview.data.me.displayName);
    }
  }, [overview.data?.me.displayName]);

  const refreshAll = async () => {
    await queryClient.invalidateQueries({ queryKey: TEAM_OVERVIEW_KEY });
  };

  const nameMutation = useMutation({
    mutationFn: () => saveNameFn({ data: { displayName: displayName.trim() } }),
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Display name updated.");
      void refreshAll();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not save name."),
  });

  const switchMutation = useMutation({
    mutationFn: (ownerId: string) => switchWsFn({ data: { ownerId } }),
    onSuccess: async (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      await queryClient.invalidateQueries();
      toast.success("Switched workspace.");
    },
  });

  const inviteMutation = useMutation({
    mutationFn: () =>
      sendInviteFn({
        data: {
          email: inviteEmail.trim(),
          inviteeName: inviteName.trim(),
          role: inviteRole,
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      }),
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setLastInvite({
        email: inviteEmail.trim(),
        url: res.inviteUrl,
        emailSent: res.emailSent,
        note: res.emailNote,
      });
      setInviteEmail("");
      setInviteName("");
      if (res.emailSent) toast.success("Invitation email sent via Resend.");
      else toast.success("Invite link created. Copy and share it or finish Resend setup.");
      void refreshAll();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not send invite."),
  });

  const resendMutation = useMutation({
    mutationFn: (inviteId: string) =>
      resendInviteFn({
        data: {
          inviteId,
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      }),
    onSuccess: (res, inviteId) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      const match = overview.data?.invites.find((item) => item.id === inviteId);
      setLastInvite({
        email: match?.email ?? "teammate",
        url: res.inviteUrl,
        emailSent: res.emailSent,
        note: res.emailNote,
      });
      if (res.emailSent) toast.success("Invitation resent.");
      else toast.success("Fresh invite link ready to copy.");
      void refreshAll();
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (inviteId: string) => revokeInviteFn({ data: { inviteId } }),
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Invitation revoked.");
      void refreshAll();
    },
  });

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => removeMemberFn({ data: { memberId } }),
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success("Teammate removed.");
      void refreshAll();
    },
  });

  const copyLink = async (url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedUrl(true);
    toast.success("Invite link copied.");
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  const data = overview.data;
  const nameDirty = Boolean(
    data && displayName.trim() && displayName.trim() !== data.me.displayName,
  );

  return (
    <section className="card-soft space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-foreground" />
            <h2 className="text-lg text-foreground">Team & invites</h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Invite teammates to share this workspace. Every reply they send is labeled with their
            name.
          </p>
        </div>
        {data && (
          <span className="shrink-0 rounded-full border border-border bg-secondary px-2.5 py-0.5 text-[11px] font-medium text-foreground">
            {ROLE_LABELS[data.activeWorkspace.role]}
          </span>
        )}
      </div>

      {data && !data.schemaReady && (
        <div className="space-y-2 rounded-lg border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs leading-relaxed text-foreground">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="font-semibold">
              {data.schemaError?.includes("42501") ||
              data.schemaError?.toLowerCase().includes("permission denied")
                ? "Team tables need updated permissions"
                : "Finish Supabase setup for team invites"}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 shrink-0 px-2.5 text-[11px]"
              disabled={overview.isFetching}
              onClick={() => void overview.refetch()}
            >
              {overview.isFetching ? <Loader2 className="size-3 animate-spin" /> : null}
              Check again
            </Button>
          </div>
          <p className="text-muted-foreground">
            Re-run{" "}
            <code className="font-mono text-foreground">supabase/workspace_team_schema.sql</code> in
            your Supabase SQL Editor (it grants{" "}
            <code className="font-mono text-foreground">service_role</code> access and refreshes the
            schema cache), deploy the{" "}
            <code className="font-mono text-foreground">send-team-invite</code> Edge Function, and
            set <code className="font-mono text-foreground">RESEND_API_KEY</code> and{" "}
            <code className="font-mono text-foreground">RESEND_SENDER_EMAIL</code> in Supabase
            secrets.
          </p>
          {data.schemaError && (
            <p className="rounded border border-amber-500/25 bg-background/60 px-2.5 py-1.5 font-mono text-[11px] break-all text-muted-foreground">
              {data.schemaError}
            </p>
          )}
        </div>
      )}

      {/* Workspace switcher (shown only when user belongs to multiple workspaces) */}
      {data && data.workspaces.length > 1 && (
        <div className="space-y-2 border-t border-border pt-4">
          <Label htmlFor="active-workspace" className="text-xs font-medium text-muted-foreground">
            Active workspace
          </Label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              id="active-workspace"
              value={data.activeWorkspace.ownerId}
              disabled={switchMutation.isPending}
              onChange={(e) => switchMutation.mutate(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm sm:max-w-xs"
            >
              {data.workspaces.map((ws) => (
                <option key={ws.ownerId} value={ws.ownerId}>
                  {ws.name} — {ROLE_LABELS[ws.role]}
                </option>
              ))}
            </select>
            {switchMutation.isPending && (
              <Loader2 className="size-4 animate-spin text-muted-foreground" />
            )}
          </div>
        </div>
      )}

      {/* Display name for reply labeling */}
      <form
        className="space-y-2 border-t border-border pt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (displayName.trim()) nameMutation.mutate();
        }}
      >
        <Label htmlFor="my-display-name" className="text-xs font-medium text-muted-foreground">
          Your display name (shown on replies you send)
        </Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="my-display-name"
            value={displayName}
            maxLength={80}
            placeholder="e.g. Sarah Otieno"
            disabled={!data?.schemaReady || nameMutation.isPending}
            onChange={(e) => setDisplayName(e.target.value)}
            className="h-9 flex-1 text-sm"
          />
          <Button
            type="submit"
            variant="outline"
            size="sm"
            className="h-9 shrink-0 px-4"
            disabled={!data?.schemaReady || !nameDirty || nameMutation.isPending}
          >
            {nameMutation.isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
            Save name
          </Button>
        </div>
      </form>

      {/* Invite form (owners & admins only) */}
      {data?.activeWorkspace.canManage && (
        <form
          className="space-y-3 border-t border-border pt-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (inviteEmail.trim()) inviteMutation.mutate();
          }}
        >
          <div className="flex items-center gap-1.5">
            <UserPlus className="size-3.5 text-foreground" />
            <h3 className="text-sm font-semibold text-foreground">Invite a teammate</h3>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="invite-email" className="text-[11px] text-muted-foreground">
                Email address
              </Label>
              <Input
                id="invite-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="teammate@company.com"
                disabled={!data.schemaReady || inviteMutation.isPending}
                className="h-9 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="invite-name" className="text-[11px] text-muted-foreground">
                Name (optional)
              </Label>
              <Input
                id="invite-name"
                value={inviteName}
                maxLength={80}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="David Kimani"
                disabled={!data.schemaReady || inviteMutation.isPending}
                className="h-9 text-sm"
              />
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <select
              aria-label="Teammate role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value === "admin" ? "admin" : "member")}
              disabled={!data.schemaReady || inviteMutation.isPending}
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm sm:w-44"
            >
              <option value="member">Member — reply & manage chats</option>
              <option value="admin">Admin — can also invite</option>
            </select>
            <Button
              type="submit"
              size="sm"
              className="h-9 w-full shrink-0 px-4 sm:w-auto"
              disabled={!data.schemaReady || !inviteEmail.trim() || inviteMutation.isPending}
            >
              {inviteMutation.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Mail className="size-3.5" />
              )}
              Send invite
            </Button>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Emails send through your Supabase <code className="font-mono">send-team-invite</code>{" "}
            Edge Function using your Resend secrets.
          </p>
        </form>
      )}

      {/* One-time invite link feedback banner */}
      {lastInvite && (
        <div className="space-y-2 rounded-lg border border-border bg-secondary/40 p-3 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-medium text-foreground">
                {lastInvite.emailSent
                  ? `Invite emailed to ${lastInvite.email}`
                  : `Invite link created for ${lastInvite.email}`}
              </p>
              {!lastInvite.emailSent && lastInvite.note && (
                <p className="mt-0.5 text-[11px] text-muted-foreground">{lastInvite.note}</p>
              )}
            </div>
            <button
              type="button"
              aria-label="Dismiss invite link"
              onClick={() => setLastInvite(null)}
              className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-background hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
            <code className="min-w-0 flex-1 truncate rounded border border-border bg-background px-2.5 py-1.5 font-mono text-[11px] text-foreground">
              {lastInvite.url}
            </code>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 shrink-0 px-3 text-xs"
              onClick={() => void copyLink(lastInvite.url)}
            >
              {copiedUrl ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copiedUrl ? "Copied" : "Copy link"}
            </Button>
          </div>
        </div>
      )}

      {/* Active members list */}
      <div className="space-y-2.5 border-t border-border pt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">
            Members{" "}
            <span className="font-mono text-xs font-normal tabular-nums text-muted-foreground">
              {data?.members.length ?? 0}
            </span>
          </h3>
        </div>
        {overview.isPending ? (
          <div className="flex items-center gap-2 py-3 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" /> Loading team…
          </div>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border bg-background/50">
            {(data?.members ?? []).map((member) => {
              const isMe = member.userId === data?.me.userId;
              const canRemove =
                Boolean(data?.activeWorkspace.canManage) && member.role !== "owner" && !isMe;
              return (
                <div key={member.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold text-foreground">
                    {initialsFromName(member.displayName || member.email)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">
                      {member.displayName}
                      {isMe ? (
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                          (you)
                        </span>
                      ) : null}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{member.email || "—"}</p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded px-2 py-0.5 text-[11px] font-medium",
                      member.role === "owner"
                        ? "bg-foreground/10 text-foreground"
                        : "bg-secondary text-muted-foreground",
                    )}
                  >
                    {ROLE_LABELS[member.role]}
                  </span>
                  {canRemove && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove ${member.displayName}`}
                          className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent className="w-[calc(100vw-1.5rem)] sm:w-full sm:max-w-md">
                        <AlertDialogHeader>
                          <AlertDialogTitle>Remove {member.displayName}?</AlertDialogTitle>
                          <AlertDialogDescription>
                            They will lose access to this workspace right away. Previous replies
                            they sent will keep their name label.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter className="grid grid-cols-2 gap-2 sm:flex sm:flex-row sm:justify-end sm:space-x-0">
                          <AlertDialogCancel className="mt-0">Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => removeMutation.mutate(member.id)}>
                            Remove
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Invites history (owners & admins only) */}
      {data?.activeWorkspace.canManage && data.invites.length > 0 && (
        <div className="space-y-2.5 border-t border-border pt-4">
          <h3 className="text-sm font-semibold text-foreground">Invitations</h3>
          <div className="divide-y divide-border rounded-lg border border-border bg-background/50">
            {data.invites.map((invite) => (
              <div
                key={invite.id}
                className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-sm font-medium text-foreground">{invite.email}</p>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[10px] font-medium capitalize",
                        invite.status === "accepted"
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : invite.status === "pending"
                            ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                            : "bg-secondary text-muted-foreground",
                      )}
                    >
                      {invite.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {ROLE_LABELS[invite.role]} · sent{" "}
                    {formatDistanceToNow(new Date(invite.createdAt), { addSuffix: true })}
                    {invite.emailSentAt
                      ? " · emailed"
                      : invite.emailError
                        ? " · email pending setup"
                        : ""}
                  </p>
                </div>
                {invite.status !== "accepted" && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      disabled={resendMutation.isPending}
                      onClick={() => resendMutation.mutate(invite.id)}
                    >
                      <RotateCw className="size-3" /> Resend
                    </Button>
                    {invite.status === "pending" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2.5 text-xs text-destructive hover:text-destructive"
                        disabled={revokeMutation.isPending}
                        onClick={() => revokeMutation.mutate(invite.id)}
                      >
                        Revoke
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
