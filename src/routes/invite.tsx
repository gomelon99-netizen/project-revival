import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Loader2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { acceptWorkspaceInvite, previewWorkspaceInvite } from "@/lib/team/functions";
import { defaultDisplayName, ROLE_LABELS } from "@/lib/team/types";

export const Route = createFileRoute("/invite")({
  validateSearch: (search: Record<string, unknown>): { token?: string } => {
    const raw = search["token"];
    return typeof raw === "string" && raw.trim() ? { token: raw.trim() } : {};
  },
  head: () => ({
    meta: [
      { title: "Accept invitation — relay" },
      { name: "description", content: "Join your team's shared WhatsApp workspace on relay." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: InviteAcceptPage,
});

function InviteAcceptPage() {
  const { token } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [acceptedWorkspace, setAcceptedWorkspace] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const email = data.session?.user?.email ?? null;
      setSessionEmail(email);
      setAuthChecked(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSessionEmail(session?.user?.email ?? null);
      setAuthChecked(true);
    });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const preview = useQuery({
    queryKey: ["workspace-invite-preview", token],
    queryFn: () => previewWorkspaceInvite({ data: { token: token ?? "" } }),
    enabled: Boolean(token && token.length >= 16),
    retry: false,
  });

  useEffect(() => {
    if (displayName) return;
    if (preview.data?.inviteeName) {
      setDisplayName(preview.data.inviteeName);
    } else if (sessionEmail) {
      setDisplayName(defaultDisplayName(sessionEmail));
    }
  }, [preview.data?.inviteeName, sessionEmail, displayName]);

  const acceptMutation = useMutation({
    mutationFn: () =>
      acceptWorkspaceInvite({
        data: {
          token: token ?? "",
          ...(displayName.trim() ? { displayName: displayName.trim() } : {}),
        },
      }),
    onSuccess: async (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setAcceptedWorkspace(res.workspaceName);
      await queryClient.invalidateQueries();
      toast.success(`Joined ${res.workspaceName}.`);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not accept invite."),
  });

  const redirectPath = token ? `/invite?token=${encodeURIComponent(token)}` : "/inbox";
  const invite = preview.data;
  const emailMismatch = Boolean(
    sessionEmail &&
    invite?.inviteeEmail &&
    sessionEmail.trim().toLowerCase() !== invite.inviteeEmail.trim().toLowerCase(),
  );

  const signOutAndSwitch = async () => {
    await supabase.auth.signOut({ scope: "local" });
    void navigate({ to: "/auth", search: { redirect: redirectPath } });
  };

  return (
    <div className="paper flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <div className="mb-8">
        <Link to="/">
          <Logo />
        </Link>
      </div>

      <div className="card-soft w-full max-w-md space-y-5 p-6">
        {!token || token.length < 16 ? (
          <div className="space-y-3 text-center">
            <h1 className="text-xl text-foreground">Invitation link incomplete</h1>
            <p className="text-sm text-muted-foreground">
              Open the full invitation link from your email to join your team's workspace.
            </p>
            <Button asChild variant="outline" className="w-full">
              <Link to="/inbox">Go to workspace</Link>
            </Button>
          </div>
        ) : preview.isPending || !authChecked ? (
          <div className="flex flex-col items-center gap-3 py-8 text-sm text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
            Checking invitation…
          </div>
        ) : acceptedWorkspace ? (
          <div className="space-y-4 text-center">
            <CheckCircle2 className="mx-auto size-10 text-emerald-600" />
            <div>
              <h1 className="text-xl text-foreground">You're in</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                You joined <strong>{acceptedWorkspace}</strong>. Your replies in the shared inbox
                will be labeled with your name.
              </p>
            </div>
            <Button className="w-full" onClick={() => void navigate({ to: "/inbox" })}>
              Open shared inbox
            </Button>
          </div>
        ) : !invite?.found || invite.status !== "pending" ? (
          <div className="space-y-3 text-center">
            <h1 className="text-xl text-foreground">
              {invite?.status === "accepted"
                ? "Invitation already accepted"
                : invite?.status === "expired"
                  ? "Invitation expired"
                  : invite?.status === "revoked"
                    ? "Invitation revoked"
                    : "Invitation not found"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {invite?.schemaReady === false
                ? "The workspace owner needs to finish running the team database setup in Supabase."
                : invite?.status === "accepted"
                  ? "This link was already used to join the workspace."
                  : invite?.status === "expired"
                    ? "Ask the workspace owner to send you a fresh invite from Settings."
                    : "Check that you opened the latest invite link from your email."}
            </p>
            <Button asChild variant="outline" className="w-full">
              <Link to={sessionEmail ? "/inbox" : "/auth"}>
                {sessionEmail ? "Open workspace" : "Go to sign in"}
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-2 text-center">
              <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-secondary text-foreground">
                <Users className="size-5" />
              </div>
              <h1 className="text-xl text-foreground">Join {invite.workspaceName}</h1>
              <p className="text-sm text-muted-foreground">
                <strong className="text-foreground">{invite.inviterName}</strong> invited{" "}
                <strong className="text-foreground">{invite.inviteeEmail}</strong> as a{" "}
                {ROLE_LABELS[invite.role].toLowerCase()}.
              </p>
            </div>

            {!sessionEmail ? (
              <div className="space-y-2.5 border-t border-border pt-4">
                <p className="text-center text-xs text-muted-foreground">
                  Sign in or create an account with <strong>{invite.inviteeEmail}</strong> to accept
                  this invite.
                </p>
                <Button asChild className="w-full">
                  <Link to="/auth" search={{ redirect: redirectPath }}>
                    Sign in or create account
                  </Link>
                </Button>
              </div>
            ) : emailMismatch ? (
              <div className="space-y-3 border-t border-border pt-4 text-center">
                <p className="text-xs text-muted-foreground">
                  You're signed in as <strong>{sessionEmail}</strong>, but this invite was sent to{" "}
                  <strong>{invite.inviteeEmail}</strong>.
                </p>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => void signOutAndSwitch()}
                >
                  Switch account
                </Button>
              </div>
            ) : (
              <form
                className="space-y-4 border-t border-border pt-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  acceptMutation.mutate();
                }}
              >
                <div className="space-y-1.5">
                  <Label htmlFor="accept-display-name" className="text-xs">
                    Your name (shown on replies you send)
                  </Label>
                  <Input
                    id="accept-display-name"
                    required
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. David Kimani"
                    className="h-10 text-sm"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full"
                  disabled={!displayName.trim() || acceptMutation.isPending}
                >
                  {acceptMutation.isPending ? <Loader2 className="animate-spin" /> : null}
                  Accept & join workspace
                </Button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
