import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — relay" },
      {
        name: "description",
        content: "Set a new password for your relay account and return to your inbox.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  // null while checking; the form only shows for a genuine password-reset link.
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fromRecoveryLink = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    void supabase.auth.getSession().then(({ data: current }) => {
      setReady((known) => known ?? (fromRecoveryLink && Boolean(current.session)));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    toast.success("Your password was changed.");
    await navigate({ to: "/inbox", replace: true });
  };

  return (
    <div className="paper flex min-h-dvh flex-col items-center justify-center bg-background px-5 py-10 sm:px-6">
      <Link to="/" aria-label="relay home" className="rounded-lg">
        <Logo />
      </Link>
      <div className="rise card-soft mt-8 w-full max-w-md p-6 sm:p-9">
        {ready === null && (
          <div role="status" className="flex flex-col items-center py-6 text-center">
            <Loader2 aria-hidden="true" className="size-5 animate-spin text-muted-foreground" />
            <h1 className="mt-4 text-3xl text-foreground">Checking your link</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              Just a moment while we get your account ready.
            </p>
          </div>
        )}
        {ready === false && (
          <div className="text-center">
            <h1 className="text-3xl text-foreground">This link has expired</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Request a new password reset link from the sign-in page.
            </p>
            <Button
              asChild
              variant="outline"
              className="mt-6 h-10 w-full rounded-full border-border bg-transparent shadow-none hover:bg-accent"
            >
              <Link to="/auth">Back to sign in</Link>
            </Button>
          </div>
        )}
        {ready && (
          <form
            className="space-y-5"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <div>
              <h1 className="text-3xl text-foreground sm:text-4xl">Choose a new password</h1>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                A fresh start. Your conversations will be waiting when you sign back in.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-11 rounded-xl border-border bg-background shadow-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20"
              />
              <p className="text-xs text-muted-foreground">At least 8 characters.</p>
            </div>
            {error && (
              <p
                role="alert"
                className="rounded-lg bg-destructive/5 p-3 text-sm leading-relaxed text-destructive"
              >
                {error}
              </p>
            )}
            <Button
              type="submit"
              className="h-11 w-full rounded-full shadow-none"
              disabled={busy}
              aria-busy={busy}
            >
              {busy && <Loader2 className="animate-spin" aria-hidden="true" />} Save password
            </Button>
          </form>
        )}
      </div>

      <Link
        to="/"
        className="mt-7 rounded-md text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        Back to relay
      </Link>
    </div>
  );
}
