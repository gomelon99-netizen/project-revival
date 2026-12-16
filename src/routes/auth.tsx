import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Check, Loader2, MailCheck, MessageCircle, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";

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
        content: "Sign in or create your relay account to bring calm and control to your WhatsApp inbox.",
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
    title: "Welcome back",
    subtitle: "Your conversations are waiting where you left them.",
    submit: "Sign in",
  },
  "sign-up": {
    title: "Make WhatsApp easier to run",
    subtitle: "Create your relay account, then connect the number you already use.",
    submit: "Create account",
  },
  forgot: {
    title: "Reset your password",
    subtitle: "We’ll email you a link to choose a new one.",
    submit: "Send reset link",
  },
};

const inputClass =
  "h-11 rounded-xl border-border bg-background shadow-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/20";
const primaryClass = "h-11 rounded-full shadow-none";
const secondaryClass = "h-10 rounded-full border-border bg-transparent shadow-none hover:bg-accent";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<{ email: string; kind: "confirm" | "reset" } | null>(null);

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
      setError(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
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
    <div className="paper min-h-dvh bg-secondary/45 px-5 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-6xl flex-col">
        <Link to="/" aria-label="relay home" className="w-fit rounded-lg">
          <Logo />
        </Link>

        <div className="grid flex-1 items-center gap-10 py-10 lg:grid-cols-[1fr_26rem] lg:gap-24 lg:py-14">
          <div className="hidden max-w-xl lg:block">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Your WhatsApp, with a little more room to breathe</p>
            <h1 className="mt-5 max-w-xl text-[3.4rem] font-medium leading-[1.02] tracking-[-0.04em] text-foreground">Keep the conversations moving. Keep the decisions yours.</h1>
            <p className="mt-6 max-w-md text-[17px] leading-relaxed text-muted-foreground">relay gives your existing WhatsApp number an inbox, a memory and clear boundaries—so customers get a reply even when you are busy.</p>
            <div className="mt-9 grid max-w-sm gap-3 text-sm text-foreground">
              {["One place for every customer conversation", "Routine replies without losing your voice", "Approval when the answer really matters"].map((item) => (
                <div key={item} className="flex items-center gap-2.5"><span className="grid size-5 place-items-center rounded-full bg-accent text-primary"><Check className="size-3.5" /></span>{item}</div>
              ))}
            </div>
            <div className="mt-12 max-w-sm rounded-2xl border border-border bg-background/75 p-4 shadow-[var(--shadow-soft)]">
              <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground"><MessageCircle className="size-3.5 text-primary" /> A calmer inbox</div>
              <div className="mt-4 grid gap-2 text-[12px]">
                <div className="max-w-[82%] rounded-xl rounded-bl-sm bg-muted px-3 py-2 text-foreground">Can I get delivery on Saturday?</div>
                <div className="ml-auto max-w-[82%] rounded-xl rounded-br-sm bg-bubble-out px-3 py-2 text-foreground">Saturday works. I’ll check the final detail.</div>
                <div className="flex items-center gap-1.5 pt-1 text-[10px] text-muted-foreground"><ShieldCheck className="size-3.5 text-primary" /> A decision is waiting for you.</div>
              </div>
            </div>
          </div>

          <div className="w-full">
            <div className="card-soft bg-background p-6 sm:p-9">
              {sentTo ? (
                <div className="text-center">
                  <div aria-hidden="true" className="mx-auto flex size-12 items-center justify-center rounded-xl bg-accent text-primary"><MailCheck className="size-5" /></div>
                  <h2 className="mt-5 text-3xl text-foreground">Check your email</h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{sentTo.kind === "confirm" ? `We sent a confirmation link to ${sentTo.email}. Open it to finish creating your account, then sign in.` : `If an account exists for ${sentTo.email}, a link to reset the password is on its way.`}</p>
                  <Button variant="outline" className={`${secondaryClass} mt-6 w-full`} onClick={() => switchMode("sign-in")}>Back to sign in</Button>
                </div>
              ) : (
                <>
                  <div className="lg:hidden"><p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">relay inbox</p></div>
                  <h2 className="mt-3 text-3xl text-foreground sm:text-4xl">{copy.title}</h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{copy.subtitle}</p>
                  <form className="mt-7 space-y-5" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
                    <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} /></div>
                    {mode !== "forgot" && <div className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><Label htmlFor="password">Password</Label>{mode === "sign-in" && <button type="button" className="rounded-md text-xs font-medium text-primary underline-offset-4 hover:underline" onClick={() => switchMode("forgot")}>Forgot password?</button>}</div><Input id="password" type="password" autoComplete={mode === "sign-up" ? "new-password" : "current-password"} required minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className={inputClass} />{mode === "sign-up" && <p className="text-xs text-muted-foreground">At least 8 characters.</p>}</div>}
                    {error && <p role="alert" className="rounded-lg bg-destructive/5 p-3 text-sm leading-relaxed text-destructive">{error}</p>}
                    <Button type="submit" className={`${primaryClass} w-full`} disabled={busy} aria-busy={busy}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />} {copy.submit}</Button>
                  </form>
                  {mode !== "forgot" && <><div className="my-6 flex items-center gap-3 text-xs text-muted-foreground"><span aria-hidden="true" className="h-px flex-1 bg-border" /><span>or</span><span aria-hidden="true" className="h-px flex-1 bg-border" /></div><GoogleButton onClick={google} disabled={busy} /></>}
                  <p className="mt-6 text-center text-sm text-muted-foreground">{mode === "sign-in" ? "No account yet? " : mode === "sign-up" ? "Already have an account? " : "Remembered your password? "}<button type="button" className="rounded-md font-medium text-primary underline-offset-4 hover:underline" onClick={() => switchMode(mode === "sign-in" ? "sign-up" : "sign-in")}>{mode === "sign-in" ? "Create one" : "Sign in"}</button></p>
                </>
              )}
            </div>
            <p className="mt-5 text-center text-[12.5px] leading-relaxed text-muted-foreground">By continuing you agree to our <Link to="/terms" className="font-medium text-primary underline-offset-4 hover:underline">Terms of service</Link> and <Link to="/privacy" className="font-medium text-primary underline-offset-4 hover:underline">Privacy policy</Link>.</p>
          </div>
        </div>

        <Link to="/" className="w-fit rounded-md text-xs text-muted-foreground transition-colors hover:text-foreground">Back to relay</Link>
      </div>
    </div>
  );
}
