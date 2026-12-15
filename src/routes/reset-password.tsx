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
      { title: "Choose a new password — Relay" },
      { name: "description", content: "Set a new password for your Relay account." },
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
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-10">
      <Link to="/" aria-label="Relay home">
        <Logo />
      </Link>
      <div className="mt-8 w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-xs">
        {ready === null && (
          <div className="flex justify-center py-6">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        )}
        {ready === false && (
          <div className="text-center">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">This link has expired</h1>
            <p className="mt-2 text-sm text-muted-foreground">Request a new password reset link from the sign-in page.</p>
            <Button asChild variant="outline" className="mt-5 w-full">
              <Link to="/auth">Back to sign in</Link>
            </Button>
          </div>
        )}
        {ready && (
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Choose a new password</h1>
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
              />
              <p className="text-xs text-muted-foreground">At least 8 characters.</p>
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />} Save password
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
