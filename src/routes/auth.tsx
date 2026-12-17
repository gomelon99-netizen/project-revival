import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check, Loader2, MailCheck } from "lucide-react";
import { useEffect, useState } from "react";

import mobileLinkImg from "@/assets/images/mobile_storefront_link_1797503502716.jpg";
import { GoogleButton } from "@/components/google-button";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — relay" },
      {
        name: "description",
        content:
          "Sign in or create your relay account to bring calm and control to your WhatsApp inbox.",
      },
      { property: "og:title", content: "Sign in — relay" },
      {
        property: "og:description",
        content: "Open your relay inbox and keep your WhatsApp conversations moving.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "sign-in" | "sign-up" | "forgot";

const COPY: Record<Mode, { title: string; subtitle: string; submit: string }> = {
  "sign-in": {
    title: "Sign in to relay",
    subtitle: "Pick up your WhatsApp conversations where you left off.",
    submit: "Sign in",
  },
  "sign-up": {
    title: "Create your account",
    subtitle: "Set up your workspace, then link the WhatsApp number you already use.",
    submit: "Create account",
  },
  forgot: {
    title: "Reset your password",
    subtitle: "We’ll email you a link to choose a new one.",
    submit: "Send reset link",
  },
};

const inputClass =
  "h-11 rounded-lg border-border bg-background shadow-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<{ email: string; kind: "confirm" | "reset" } | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/inbox", replace: true });
    });
  }, [navigate]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setSentTo(null);
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (resetError) throw resetError;
        setSentTo({ email, kind: "reset" });
      } else if (mode === "sign-up") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (signUpError) throw signUpError;
        if (data.session) await navigate({ to: "/inbox", replace: true });
        else setSentTo({ email, kind: "confirm" });
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        await navigate({ to: "/inbox", replace: true });
      }
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    setError(null);
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (oauthError) {
      setError(oauthError.message || "Google sign-in didn’t complete. Please try again.");
      setBusy(false);
    }
  };

  const copy = COPY[mode];

  return (
    <div className="min-h-dvh bg-background px-5 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-6xl flex-col">
        <header className="flex items-center justify-between border-b border-border pb-5">
          <Link to="/" aria-label="relay home" className="w-fit">
            <Logo />
          </Link>
          <Link
            to="/how-it-works"
            className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            How it works
          </Link>
        </header>

        <div className="grid flex-1 items-center gap-12 py-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-14">
          <div className="hidden flex-col justify-between gap-8 lg:flex">
            <div>
              <h1 className="max-w-lg text-balance text-[2.5rem] font-semibold leading-[1.08] tracking-[-0.03em] text-foreground">
                Open your shared WhatsApp inbox.
              </h1>
              <p className="mt-4 max-w-md text-[16px] leading-relaxed text-muted-foreground">
                Keep your existing number, start in Copilot mode so every reply waits for your
                approval, and invite teammates when you are ready.
              </p>
              <ul className="mt-6 grid gap-2.5 text-sm text-foreground">
                {[
                  "Pair via WhatsApp Linked Devices in about two minutes",
                  "Your phone keeps working normally at all times",
                  "Disconnect from Settings whenever you want",
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5 text-muted-foreground">
                    <Check className="size-4 shrink-0 text-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {imgFailed ? (
              <div className="aspect-[4/3] w-full rounded-xl border border-border bg-secondary" />
            ) : (
              <img
                src={mobileLinkImg}
                alt="Business owner linking their phone at an oak desk"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="aspect-[4/3] w-full rounded-xl border border-border object-cover"
              />
            )}
          </div>

          <div className="mx-auto w-full max-w-md lg:max-w-none">
            <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
              {sentTo ? (
                <div className="py-4 text-center">
                  <div
                    aria-hidden="true"
                    className="mx-auto flex size-11 items-center justify-center rounded-lg border border-border bg-secondary text-primary"
                  >
                    <MailCheck className="size-5" />
                  </div>
                  <h2 className="mt-5 text-2xl font-semibold text-foreground">Check your email</h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {sentTo.kind === "confirm"
                      ? `We sent a confirmation link to ${sentTo.email}. Open it to finish creating your account, then sign in.`
                      : `If an account exists for ${sentTo.email}, a link to reset the password is on its way.`}
                  </p>
                  <Button
                    variant="outline"
                    className="mt-6 h-11 w-full rounded-lg"
                    onClick={() => switchMode("sign-in")}
                  >
                    Back to sign in
                  </Button>
                </div>
              ) : (
                <>
                  <h2 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
                    {copy.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {copy.subtitle}
                  </p>
                  <form
                    className="mt-7 space-y-5"
                    onSubmit={(event) => {
                      event.preventDefault();
                      void submit();
                    }}
                  >
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        className={inputClass}
                      />
                    </div>
                    {mode !== "forgot" && (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Label htmlFor="password">Password</Label>
                          {mode === "sign-in" && (
                            <button
                              type="button"
                              className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                              onClick={() => switchMode("forgot")}
                            >
                              Forgot password?
                            </button>
                          )}
                        </div>
                        <Input
                          id="password"
                          type="password"
                          autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
                          required
                          minLength={8}
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          className={inputClass}
                        />
                        {mode === "sign-up" && (
                          <p className="text-xs text-muted-foreground">At least 8 characters.</p>
                        )}
                      </div>
                    )}
                    {error && (
                      <p
                        role="alert"
                        className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm leading-relaxed text-destructive"
                      >
                        {error}
                      </p>
                    )}
                    <Button
                      type="submit"
                      className="h-11 w-full rounded-lg shadow-none"
                      disabled={busy}
                      aria-busy={busy}
                    >
                      {busy && <Loader2 className="animate-spin" aria-hidden="true" />}{" "}
                      {copy.submit}
                    </Button>
                  </form>
                  {mode !== "forgot" && (
                    <>
                      <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
                        <span aria-hidden="true" className="h-px flex-1 bg-border" />
                        <span>or</span>
                        <span aria-hidden="true" className="h-px flex-1 bg-border" />
                      </div>
                      <GoogleButton onClick={google} disabled={busy} />
                    </>
                  )}
                  <p className="mt-6 text-center text-sm text-muted-foreground">
                    {mode === "sign-in"
                      ? "No account yet? "
                      : mode === "sign-up"
                        ? "Already have an account? "
                        : "Remembered your password? "}
                    <button
                      type="button"
                      className="font-medium text-primary underline-offset-4 hover:underline"
                      onClick={() => switchMode(mode === "sign-in" ? "sign-up" : "sign-in")}
                    >
                      {mode === "sign-in" ? "Create one" : "Sign in"}
                    </button>
                  </p>
                </>
              )}
            </div>

            <p className="mt-5 text-center text-xs leading-relaxed text-muted-foreground">
              By continuing you agree to our{" "}
              <Link
                to="/terms"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Terms of service
              </Link>{" "}
              and{" "}
              <Link
                to="/privacy"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Privacy policy
              </Link>
              .
            </p>
          </div>
        </div>

        <footer className="border-t border-border pt-5">
          <Link
            to="/"
            className="w-fit text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            Back to relay
          </Link>
        </footer>
      </div>
    </div>
  );
}
