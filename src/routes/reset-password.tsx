import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Eye, EyeOff, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import securityImg from "@/assets/images/security_vault_architecture_1797503120372.jpg";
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
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const [urlError, setUrlError] = useState<string | null>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const hp = new URLSearchParams(
      window.location.hash.startsWith("#") ? window.location.hash.slice(1) : window.location.hash,
    );
    const raw =
      sp.get("error_description") ||
      hp.get("error_description") ||
      sp.get("error") ||
      hp.get("error");
    const parsedUrlError = raw ? raw.replace(/\+/g, " ").trim() : null;
    if (parsedUrlError) {
      setUrlError(parsedUrlError);
      setReady(false);
      return;
    }

    const searchParams = new URLSearchParams(window.location.search);
    const fromRecoveryLink =
      window.location.hash.includes("type=recovery") ||
      searchParams.get("type") === "recovery" ||
      searchParams.has("code");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || (fromRecoveryLink && session)) {
        setReady(true);
      }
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
    const { readLastWorkspace } = await import("@/lib/workspace-route");
    await navigate({ to: readLastWorkspace(), replace: true });
  };

  return (
    <div className="min-h-dvh bg-background text-foreground lg:grid lg:h-dvh lg:grid-cols-[1.06fr_0.94fr] lg:overflow-hidden">
      {/* Left photographic recovery panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-foreground px-9 py-7 text-white lg:flex xl:px-12 xl:py-8">
        {!imgFailed && (
          <img
            src={securityImg}
            alt="Architectural travertine stone and hardware representing encrypted account security"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 size-full object-cover object-center"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/70 via-black/25 to-[#141413]/95"
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            to="/"
            aria-label="relay home"
            className="w-fit rounded-lg focus-visible:outline-white"
          >
            <Logo tone="inverted" />
          </Link>
          <span className="text-xs font-medium tracking-wide text-white/80">Account recovery</span>
        </div>

        <div className="relative z-10 mt-auto max-w-lg pt-10">
          <h2 className="text-balance text-[1.65rem] font-bold leading-[1.16] tracking-[-0.03em] text-white xl:text-[1.9rem]">
            Reset access without interrupting your inbox.
          </h2>
          <p className="mt-2.5 max-w-md text-[13.5px] leading-relaxed text-white/80">
            Updating your password only refreshes your dashboard login. Your linked WhatsApp session
            remains encrypted on disk and your conversation history stays intact.
          </p>

          <div className="mt-5 flex items-center justify-between gap-4 border-t border-white/20 pt-4 text-xs text-white/75">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 font-medium text-white transition-opacity hover:opacity-80"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to relay
            </Link>
            <span>AES-256-GCM encrypted sessions</span>
          </div>
        </div>
      </aside>

      {/* Right recovery state surface */}
      <div className="flex min-h-dvh flex-col bg-background lg:min-h-0">
        <header className="flex items-center justify-between border-b border-border px-5 py-3.5 lg:hidden">
          <Link to="/" aria-label="relay home" className="w-fit">
            <Logo tone="mono" />
          </Link>
          <Link
            to="/auth"
            className="text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Sign in
          </Link>
        </header>

        <div className="hidden items-center justify-end gap-6 px-9 pt-6 text-xs font-medium text-muted-foreground lg:flex">
          <Link to="/security" className="transition-colors hover:text-foreground">
            Security
          </Link>
          <Link to="/auth" className="transition-colors hover:text-foreground">
            Sign in
          </Link>
        </div>

        <main className="flex flex-1 items-center justify-center px-6 py-6 sm:px-10 lg:py-4">
          <div className="rise w-full max-w-[390px]">
            {ready === null && (
              <div
                role="status"
                className="flex flex-col items-center rounded-2xl border border-border bg-card px-6 py-9 text-center"
              >
                <Loader2 aria-hidden="true" className="size-5 animate-spin text-foreground" />
                <h1 className="mt-4 text-xl font-bold tracking-tight text-foreground">
                  Checking your link
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Just a moment while we verify your recovery session.
                </p>
              </div>
            )}

            {ready === false && (
              <div className="rounded-2xl border border-border bg-card p-6 text-center sm:p-7">
                <h1 className="text-xl font-bold tracking-tight text-foreground">
                  This link has expired
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {urlError ??
                    "Password reset links expire after a short window for security. Request a new one from the sign-in page."}
                </p>
                <Button
                  asChild
                  className="mt-5 h-10 w-full rounded-full bg-foreground font-semibold text-background shadow-none hover:bg-foreground/90"
                >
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
                <div>
                  <h1 className="text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-foreground">
                    Choose a new password
                  </h1>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
                    Set a strong password for your workspace. Your conversations will be waiting
                    when you sign back in.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="new-password" className="text-xs font-semibold text-foreground">
                    New password
                  </Label>
                  <div className="relative">
                    <Input
                      id="new-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      required
                      minLength={8}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="h-10 rounded-xl border-border bg-background px-3.5 pr-10 text-sm shadow-none transition-colors focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-foreground/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-1.5 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" aria-hidden="true" />
                      ) : (
                        <Eye className="size-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-muted-foreground">Minimum 8 characters.</p>
                </div>

                {error && (
                  <p
                    role="alert"
                    className="rounded-xl border border-destructive/25 bg-destructive/5 p-2.5 text-xs leading-relaxed text-destructive"
                  >
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  className="h-10 w-full rounded-full bg-foreground text-sm font-semibold text-background shadow-none hover:bg-foreground/90"
                  disabled={busy}
                  aria-busy={busy}
                >
                  {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
                  Save password
                </Button>
              </form>
            )}
          </div>
        </main>

        <footer className="border-t border-border px-5 py-3.5 lg:hidden">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back to relay
          </Link>
        </footer>
      </div>
    </div>
  );
}
