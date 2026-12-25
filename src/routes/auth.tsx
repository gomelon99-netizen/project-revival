import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { ArrowLeft, Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { useEffect, useState } from "react";

import authPanelImg from "@/assets/images/mobile_storefront_link_1797503502716.jpg";
import { GoogleButton } from "@/components/google-button";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { checkMyDeletionStatus, sendMyWelcomeEmail } from "@/lib/account.functions";
import { cn } from "@/lib/utils";
import { readLastWorkspace, sanitizePostAuthRedirect } from "@/lib/workspace-route";

export const Route = createFileRoute("/auth")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { redirect?: string; scheduled?: string; email?: string; mode?: "sign-in" | "sign-up" } => {
    const rawRedirect = search["redirect"];
    const rawScheduled = search["scheduled"];
    const rawEmail = search["email"];
    const rawMode = search["mode"];
    return {
      ...(typeof rawRedirect === "string" && rawRedirect.startsWith("/")
        ? { redirect: rawRedirect }
        : {}),
      ...(rawScheduled === "1" ? { scheduled: "1" } : {}),
      ...(typeof rawEmail === "string" && rawEmail.includes("@") ? { email: rawEmail.trim() } : {}),
      ...(rawMode === "sign-up" || rawMode === "sign-in" ? { mode: rawMode } : {}),
    };
  },
  head: () => ({
    meta: [
      { title: "Sign in — relay" },
      {
        name: "description",
        content:
          "Sign in or create your relay account to connect your WhatsApp Business number and train your AI agent.",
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
    subtitle: "Pick up your WhatsApp conversations and AI drafts where you left off.",
    submit: "Sign in",
  },
  "sign-up": {
    title: "Create your workspace",
    subtitle: "Train your AI agent on your business, then pair your existing WhatsApp number.",
    submit: "Create account",
  },
  forgot: {
    title: "Reset your password",
    subtitle: "Enter your account email and we’ll send you a recovery link.",
    submit: "Send reset link",
  },
};

const inputClass =
  "h-10 rounded-xl border-border bg-background px-3.5 text-sm shadow-none transition-colors focus-visible:border-foreground focus-visible:ring-2 focus-visible:ring-foreground/15";

function readUrlAuthError(): string | null {
  if (typeof window === "undefined") return null;
  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith("#")
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);
  const rawDesc =
    searchParams.get("error_description") ||
    hashParams.get("error_description") ||
    searchParams.get("error") ||
    hashParams.get("error");
  if (!rawDesc) return null;
  return rawDesc.replace(/\+/g, " ").trim();
}

function getSupabaseRestConfig(): { url: string; key: string } | null {
  const client = supabase as unknown as { supabaseUrl?: unknown; supabaseKey?: unknown };
  if (typeof client.supabaseUrl === "string" && typeof client.supabaseKey === "string") {
    return { url: client.supabaseUrl.replace(/\/+$/, ""), key: client.supabaseKey };
  }
  return null;
}

async function isGoogleProviderEnabled(): Promise<boolean | null> {
  const cfg = getSupabaseRestConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.url}/auth/v1/settings`, {
      headers: { apikey: cfg.key },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as { external?: Record<string, unknown> };
    if (payload.external && typeof payload.external["google"] === "boolean") {
      return payload.external["google"];
    }
    return null;
  } catch {
    return null;
  }
}

function isRetryableAuthError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error && typeof error.name === "string" ? error.name : "";
  const status = "status" in error && typeof error.status === "number" ? error.status : undefined;
  return (
    name === "AuthRetryableFetchError" || status === 0 || (status !== undefined && status >= 500)
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const checkDeletionFn = useServerFn(checkMyDeletionStatus);
  const sendWelcomeEmailFn = useServerFn(sendMyWelcomeEmail);
  const targetRoute = search.redirect ? sanitizePostAuthRedirect(search.redirect) : null;
  const resolveDestination = () => targetRoute ?? readLastWorkspace();

  const [mode, setMode] = useState<Mode>(search.mode === "sign-up" ? "sign-up" : "sign-in");
  const [email, setEmail] = useState(search.email ?? "");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [country, setCountry] = useState("United States");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleExternalUrl, setGoogleExternalUrl] = useState<string | null>(null);
  const [deletionNotice, setDeletionNotice] = useState<{
    email: string;
    scheduledFor: string | null;
  } | null>(() =>
    search.scheduled === "1" ? { email: search.email ?? "", scheduledFor: null } : null,
  );
  const [sentTo, setSentTo] = useState<{ email: string; kind: "confirm" | "reset" } | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const urlAuthError = readUrlAuthError();
    if (urlAuthError) {
      setError(urlAuthError);
    }
  }, []);

  useEffect(() => {
    if (search.mode === "sign-up" || search.mode === "sign-in") {
      setMode(search.mode);
      setError(null);
      setGoogleExternalUrl(null);
      setSentTo(null);
    }
  }, [search.mode]);

  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (cancelled || !data.session?.user) return;

      const { data: userRes, error: userErr } = await supabase.auth.getUser();
      if (cancelled) return;
      if (!userRes.user && userErr) {
        if (!isRetryableAuthError(userErr)) {
          await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
        }
        return;
      }

      const activeUser = userRes.user ?? data.session.user;
      const metaStatus = activeUser.app_metadata?.["deletion_status"];
      if (metaStatus === "pending" || metaStatus === "restoration_requested") {
        const scheduledFor =
          typeof activeUser.app_metadata?.["deletion_scheduled_for"] === "string"
            ? activeUser.app_metadata["deletion_scheduled_for"]
            : null;
        await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
        if (!cancelled) {
          setDeletionNotice({
            email: activeUser.email ?? search.email ?? "",
            scheduledFor,
          });
        }
        return;
      }

      const deletionStatus = await checkDeletionFn().catch(() => null);
      if (cancelled) return;
      if (deletionStatus?.scheduledForDeletion) {
        await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
        if (!cancelled) {
          setDeletionNotice({
            email: deletionStatus.email || activeUser.email || "",
            scheduledFor: deletionStatus.scheduledFor,
          });
        }
        return;
      }

      void navigate({ to: targetRoute ?? readLastWorkspace(), replace: true });
    });
    return () => {
      cancelled = true;
    };
  }, [checkDeletionFn, navigate, search.email, targetRoute]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setGoogleExternalUrl(null);
    setDeletionNotice(null);
    setSentTo(null);
    setShowPassword(false);
    setFirstName("");
    setLastName("");
    setCountry("United States");
    setTermsAccepted(false);
  };

  const submit = async () => {
    if (mode === "sign-up") {
      if (!firstName.trim()) {
        setError("Please enter your first name.");
        return;
      }
      if (!lastName.trim()) {
        setError("Please enter your second name.");
        return;
      }
      if (!country.trim()) {
        setError("Please select your country.");
        return;
      }
      if (!termsAccepted) {
        setError("You must accept the terms and confirm you are 18 or older to create an account.");
        return;
      }
    }
    setBusy(true);
    setError(null);
    setGoogleExternalUrl(null);
    setDeletionNotice(null);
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
          options: {
            data: {
              first_name: firstName.trim(),
              last_name: lastName.trim(),
              full_name: `${firstName.trim()} ${lastName.trim()}`,
              country: country.trim(),
              age_verified: true,
              terms_accepted: true,
            },
            emailRedirectTo: `${window.location.origin}/auth`,
          },
        });
        if (signUpError) throw signUpError;
        if (
          data.user &&
          !data.session &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          setError("An account with this email already exists. Try signing in instead.");
          return;
        }
        if (data.session) {
          void sendWelcomeEmailFn({
            data: {
              origin: window.location.origin,
              businessName: `${firstName.trim()}'s Workspace`,
            },
          }).catch(() => undefined);
          await navigate({ to: resolveDestination(), replace: true });
        } else {
          setSentTo({ email, kind: "confirm" });
        }
      } else {
        const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;

        const deletionStatus = await checkDeletionFn().catch(() => null);
        const metaStatus = signInData.user?.app_metadata?.["deletion_status"];
        if (
          deletionStatus?.scheduledForDeletion ||
          metaStatus === "pending" ||
          metaStatus === "restoration_requested"
        ) {
          const scheduledFor =
            deletionStatus?.scheduledFor ??
            (typeof signInData.user?.app_metadata?.["deletion_scheduled_for"] === "string"
              ? signInData.user.app_metadata["deletion_scheduled_for"]
              : null);
          await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
          setPassword("");
          setDeletionNotice({
            email: deletionStatus?.email || signInData.user?.email || email.trim(),
            scheduledFor,
          });
          return;
        }

        await navigate({ to: resolveDestination(), replace: true });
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
    setGoogleExternalUrl(null);
    try {
      const enabled = await isGoogleProviderEnabled();
      if (enabled === false) {
        setError(
          "Google sign-in isn't enabled on this Supabase project yet. Enable Google under Authentication → Providers in Supabase, or sign in with your email and password.",
        );
        return;
      }

      const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth`,
          skipBrowserRedirect: true,
        },
      });
      if (oauthError) {
        setError(oauthError.message || "Google sign-in didn’t complete. Please try again.");
        return;
      }
      const rawUrl = data?.url;
      if (!rawUrl) {
        setError("Google sign-in couldn't start. Please try again.");
        return;
      }
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        setError("Invalid Google sign-in redirect URL.");
        return;
      }

      const isFramed = window.self !== window.top;
      if (!isFramed) {
        window.location.assign(parsed.href);
        return;
      }

      // Google OAuth blocks framing via X-Frame-Options: DENY; navigate the top window when embedded.
      try {
        if (window.top) {
          window.top.location.href = parsed.href;
          return;
        }
      } catch {
        // Cross-origin iframe sandbox blocked programmatic top navigation; offer a direct top-target link.
      }
      setGoogleExternalUrl(parsed.href);
    } finally {
      setBusy(false);
    }
  };

  const copy = COPY[mode];

  return (
    <div className="min-h-dvh bg-background text-foreground lg:grid lg:h-dvh lg:grid-cols-[1.06fr_0.94fr] lg:overflow-hidden">
      {/* Left photographic showcase column */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-foreground px-9 py-7 text-white lg:flex xl:px-12 xl:py-8">
        {!imgFailed && (
          <img
            src={authPanelImg}
            alt="Business owner managing WhatsApp conversations on her phone at an oak desk"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 size-full object-cover object-[50%_20%]"
          />
        )}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/70 via-black/20 to-[#141413]/95"
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            to="/"
            aria-label="relay home"
            className="w-fit rounded-lg focus-visible:outline-white"
          >
            <Logo tone="inverted" />
          </Link>
          <span className="text-xs font-medium tracking-wide text-white/80">
            WhatsApp AI Agent &amp; Team Inbox
          </span>
        </div>

        <div className="relative z-10 mt-auto max-w-lg pt-10">
          <h1 className="text-balance text-[1.65rem] font-bold leading-[1.16] tracking-[-0.03em] text-white xl:text-[1.9rem]">
            An AI agent for your WhatsApp that knows when to hand off to you.
          </h1>
          <p className="mt-2.5 max-w-md text-[13.5px] leading-relaxed text-white/80">
            Train your agent from your website, start in Copilot mode, and keep your existing
            WhatsApp number running normally.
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

      {/* Right form column */}
      <div className="flex min-h-dvh flex-col bg-background lg:min-h-0">
        {/* Mobile header */}
        <header className="flex items-center justify-between border-b border-border px-5 py-3.5 lg:hidden">
          <Link to="/" aria-label="relay home" className="w-fit">
            <Logo tone="mono" />
          </Link>
          <div className="flex items-center gap-4 text-xs font-medium text-muted-foreground">
            <Link to="/how-it-works" className="hover:text-foreground">
              How it works
            </Link>
            <Link to="/security" className="hover:text-foreground">
              Security
            </Link>
          </div>
        </header>

        {/* Desktop top utility links */}
        <div className="hidden items-center justify-end gap-6 px-9 pt-6 text-xs font-medium text-muted-foreground lg:flex">
          <Link to="/how-it-works" className="transition-colors hover:text-foreground">
            How it works
          </Link>
          <Link to="/security" className="transition-colors hover:text-foreground">
            Security
          </Link>
        </div>

        <main className="flex flex-1 items-center justify-center px-6 py-6 sm:px-10 lg:py-4">
          <div className="rise w-full max-w-[390px]">
            {deletionNotice ? (
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setDeletionNotice(null);
                    setError(null);
                    setPassword("");
                  }}
                  className="mb-5 inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  Back to sign in
                </button>

                <h2 className="text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-foreground [text-wrap:balance]">
                  Account scheduled for deletion
                </h2>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
                  Sign-in is paused while deletion is pending. Once processed, all conversations,
                  contacts, and settings will be permanently wiped out.
                </p>

                <dl className="mt-5 divide-y divide-border border-y border-border text-[13px]">
                  {deletionNotice.email && (
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <dt className="text-muted-foreground">Account</dt>
                      <dd className="min-w-0 truncate font-medium text-foreground">
                        {deletionNotice.email}
                      </dd>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-muted-foreground">Status</dt>
                    <dd className="font-medium text-amber-700 dark:text-amber-400">
                      Pending deletion
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-muted-foreground">Data wipe date</dt>
                    <dd className="font-medium tabular-nums text-foreground">
                      {deletionNotice.scheduledFor
                        ? format(new Date(deletionNotice.scheduledFor), "d MMM yyyy")
                        : "Within 7 days"}
                    </dd>
                  </div>
                </dl>

                <div className="mt-6 space-y-2.5">
                  <Button
                    asChild
                    className="h-10 w-full rounded-lg bg-foreground text-sm font-semibold text-background shadow-none transition-colors hover:bg-foreground/90"
                  >
                    <Link
                      to="/restore"
                      search={deletionNotice.email ? { email: deletionNotice.email } : {}}
                    >
                      Request restoration
                    </Link>
                  </Button>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    You can cancel deletion and restore access at any time before the wipe date.
                  </p>
                </div>
              </div>
            ) : sentTo ? (
              <div className="rounded-2xl border border-border bg-card p-6 text-center sm:p-7">
                <div
                  aria-hidden="true"
                  className="mx-auto flex size-11 items-center justify-center rounded-full border border-border bg-secondary text-foreground"
                >
                  <MailCheck className="size-5" />
                </div>
                <h2 className="mt-4 text-[1.35rem] font-bold tracking-tight text-foreground">
                  Check your email
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {sentTo.kind === "confirm"
                    ? `We sent a confirmation link to ${sentTo.email}. Open it to finish creating your account, then sign in.`
                    : `If an account exists for ${sentTo.email}, a link to reset your password is on its way.`}
                </p>
                <Button
                  variant="outline"
                  className="mt-5 h-10 w-full rounded-full border-border bg-background font-semibold text-foreground shadow-none hover:border-foreground hover:bg-secondary"
                  onClick={() => switchMode("sign-in")}
                >
                  Back to sign in
                </Button>
              </div>
            ) : (
              <div>
                {mode === "forgot" ? (
                  <button
                    type="button"
                    onClick={() => switchMode("sign-in")}
                    className="mb-4 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <ArrowLeft className="size-3.5" aria-hidden="true" />
                    Back to sign in
                  </button>
                ) : (
                  <div
                    role="tablist"
                    aria-label="Account mode"
                    className="mb-5 grid grid-cols-2 rounded-full border border-border bg-secondary p-1"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === "sign-in"}
                      onClick={() => switchMode("sign-in")}
                      className={cn(
                        "h-8 cursor-pointer rounded-full text-xs font-semibold whitespace-nowrap transition-all",
                        mode === "sign-in"
                          ? "bg-foreground text-background shadow-xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      Sign in
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === "sign-up"}
                      onClick={() => switchMode("sign-up")}
                      className={cn(
                        "h-8 cursor-pointer rounded-full text-xs font-semibold whitespace-nowrap transition-all",
                        mode === "sign-up"
                          ? "bg-foreground text-background shadow-xs"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      Create account
                    </button>
                  </div>
                )}

                <h2 className="text-[1.5rem] font-bold leading-tight tracking-[-0.025em] text-foreground">
                  {copy.title}
                </h2>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
                  {copy.subtitle}
                </p>

                <form
                  className="mt-5 space-y-3.5"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void submit();
                  }}
                >
                  {mode === "sign-up" && (
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="first-name"
                          className="text-xs font-semibold text-foreground"
                        >
                          First name
                        </Label>
                        <Input
                          id="first-name"
                          type="text"
                          autoComplete="given-name"
                          placeholder="Jane"
                          required
                          value={firstName}
                          onChange={(event) => setFirstName(event.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label
                          htmlFor="last-name"
                          className="text-xs font-semibold text-foreground"
                        >
                          Second name
                        </Label>
                        <Input
                          id="last-name"
                          type="text"
                          autoComplete="family-name"
                          placeholder="Doe"
                          required
                          value={lastName}
                          onChange={(event) => setLastName(event.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="email" className="text-xs font-semibold text-foreground">
                      Work email
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@company.com"
                      required
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      className={inputClass}
                    />
                  </div>

                  {mode === "sign-up" && (
                    <div className="space-y-1.5">
                      <Label
                        htmlFor="country-select"
                        className="text-xs font-semibold text-foreground"
                      >
                        Country
                      </Label>
                      <select
                        id="country-select"
                        value={country}
                        onChange={(event) => setCountry(event.target.value)}
                        className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:border-foreground focus:ring-2 focus:ring-foreground/15 focus:outline-none"
                      >
                        {[
                          "United States",
                          "United Kingdom",
                          "Kenya",
                          "Canada",
                          "Australia",
                          "Germany",
                          "France",
                          "India",
                          "Nigeria",
                          "South Africa",
                          "Ghana",
                          "Uganda",
                          "Tanzania",
                          "Rwanda",
                          "Brazil",
                          "Mexico",
                          "United Arab Emirates",
                          "Singapore",
                          "Other",
                        ].map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {mode !== "forgot" && (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label htmlFor="password" className="text-xs font-semibold text-foreground">
                          Password
                        </Label>
                        {mode === "sign-in" && (
                          <button
                            type="button"
                            className="cursor-pointer text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
                            onClick={() => switchMode("forgot")}
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Input
                          id="password"
                          type={showPassword ? "text" : "password"}
                          autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
                          placeholder={
                            mode === "sign-up" ? "At least 8 characters" : "Enter password"
                          }
                          required
                          minLength={mode === "sign-up" ? 8 : undefined}
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          className={cn(inputClass, "pr-10")}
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
                      {mode === "sign-up" && (
                        <p className="text-xs text-muted-foreground">
                          Minimum 8 characters. Keep it unique to this workspace.
                        </p>
                      )}
                    </div>
                  )}

                  {mode === "sign-up" && (
                    <div className="space-y-2 pt-1">
                      <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
                        <input
                          type="checkbox"
                          checked={termsAccepted}
                          onChange={(e) => setTermsAccepted(e.target.checked)}
                          required
                          className="mt-0.5 size-4 rounded border-border accent-foreground"
                        />
                        <span>
                          I confirm that I am{" "}
                          <strong className="text-foreground font-semibold">
                            18 years of age or older
                          </strong>{" "}
                          and agree to the{" "}
                          <Link
                            to="/terms"
                            className="font-medium text-foreground underline underline-offset-2"
                          >
                            Terms of Service
                          </Link>{" "}
                          and{" "}
                          <Link
                            to="/privacy"
                            className="font-medium text-foreground underline underline-offset-2"
                          >
                            Privacy Policy
                          </Link>
                          .
                        </span>
                      </label>
                    </div>
                  )}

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
                    className="h-10 w-full rounded-full bg-foreground text-sm font-semibold text-background shadow-none transition-colors hover:bg-foreground/90"
                    disabled={busy}
                    aria-busy={busy}
                  >
                    {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
                    {copy.submit}
                  </Button>
                </form>

                {mode !== "forgot" && (
                  <>
                    <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
                      <span aria-hidden="true" className="h-px flex-1 bg-border" />
                      <span>or</span>
                      <span aria-hidden="true" className="h-px flex-1 bg-border" />
                    </div>
                    <GoogleButton onClick={google} disabled={busy} />
                    {googleExternalUrl && (
                      <div className="mt-3 rounded-xl border border-border bg-secondary/50 p-3 text-center text-xs text-muted-foreground">
                        <p className="mb-2">Google sign-in must open outside the embedded frame.</p>
                        <Button asChild size="sm" variant="outline" className="h-8 rounded-full">
                          <a href={googleExternalUrl} target="_top" rel="noopener noreferrer">
                            Open Google sign-in
                          </a>
                        </Button>
                      </div>
                    )}
                  </>
                )}

                <p className="mt-5 text-center text-xs leading-relaxed text-muted-foreground">
                  By continuing you agree to our{" "}
                  <Link
                    to="/terms"
                    className="font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
                  >
                    Terms of service
                  </Link>{" "}
                  and{" "}
                  <Link
                    to="/privacy"
                    className="font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
                  >
                    Privacy policy
                  </Link>
                  .
                </p>
              </div>
            )}
          </div>
        </main>

        {/* Mobile bottom back link */}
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
