import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2, MailCheck, MessageCircle, ShieldCheck } from "lucide-react";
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
    <div className="paper min-h-dvh bg-[#f7f8f4] px-5 py-6 sm:px-8 sm:py-8">
      <div className="mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-6xl flex-col">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="relay home" className="w-fit rounded-lg"><Logo /></Link>
          <span className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">The relay inbox</span>
        </div>

        <div className="grid flex-1 items-center gap-12 py-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-24 lg:py-16">
          <div className="relative hidden min-h-[35rem] lg:block">
            <div className="absolute left-0 top-8 text-xs font-semibold uppercase tracking-[0.16em] text-primary">01 / Open the inbox</div>
            <h1 className="max-w-2xl pt-20 text-[4.25rem] font-medium leading-[0.96] tracking-[-0.05em] text-foreground">The messages are already coming in.</h1>
            <p className="mt-7 max-w-md text-[17px] leading-relaxed text-muted-foreground">Come back to the conversations that keep your business moving. relay puts the context beside the reply—and leaves the final call with you.</p>
            <div className="absolute bottom-2 left-0 w-[28rem] rotate-[-3deg] rounded-2xl border border-border bg-background p-4 shadow-[var(--shadow-lift)]">
              <div className="flex items-center gap-2 border-b border-border pb-3"><span className="grid size-8 place-items-center rounded-full bg-accent text-[10px] font-semibold text-primary">AY</span><span className="flex-1"><span className="block text-[12px] font-medium">Amina Yusuf</span><span className="block text-[10px] text-muted-foreground">WhatsApp · order #1042</span></span><span className="text-[10px] text-muted-foreground">09:41</span></div>
              <div className="grid gap-2.5 py-4 text-[12px] leading-relaxed"><div className="w-fit max-w-[78%] rounded-xl rounded-bl-sm bg-muted px-3 py-2">Would Saturday delivery work? Also, can I get a discount?</div><div className="ml-auto w-fit max-w-[78%] rounded-xl rounded-br-sm bg-bubble-out px-3 py-2">Saturday works. Discounts need your approval.</div></div>
              <div className="flex items-center gap-2 border-t border-border pt-3 text-[10px] text-muted-foreground"><ShieldCheck className="size-3.5 text-primary" /> relay paused before a decision it cannot make</div>
            </div>
            <div className="absolute bottom-0 right-2 w-48 rotate-[6deg] rounded-2xl border border-primary/20 bg-accent p-4 shadow-[var(--shadow-soft)]"><MessageCircle className="size-4 text-primary" /><p className="mt-5 text-sm leading-relaxed text-foreground">One inbox. Your rules. A real person when it matters.</p></div>
          </div>

          <div className="w-full">
            <div className="border-y border-border bg-background/50 px-0 py-8 sm:py-10 lg:border-y-0 lg:border-l lg:px-10 lg:py-4">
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
