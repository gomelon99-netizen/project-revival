import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, Play } from "lucide-react";
import { useEffect, useState } from "react";

import inboxShowcaseImg from "@/assets/images/relay_real_inbox_showcase_1797847372459.jpg";
import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { HeroVisual, WalkthroughDialog } from "@/components/marketing/hero-showcase";
import {
  CommerceShowcaseSection,
  DevelopersShowcaseSection,
  FeaturesAndBenefitsSection,
  HowItWorksSection,
  TrustStripSection,
} from "@/components/marketing/landing-sections";
import { ModePreview } from "@/components/marketing/mode-preview";
import { Reveal } from "@/components/marketing/scroll-reveal";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { MODES, type AgentMode } from "@/lib/agent/types";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "relay — AI customer agent & shared inbox for WhatsApp" },
      {
        name: "description",
        content:
          "Connect your existing WhatsApp number to an AI assistant and shared team inbox. Answer from your real catalog, manage orders or bookings, and hand sensitive chats to your team.",
      },
      { property: "og:title", content: "relay — AI customer agent & shared inbox for WhatsApp" },
      {
        property: "og:description",
        content:
          "An AI assistant and shared inbox for your existing WhatsApp number—with Copilot, Hybrid, and Autonomous reply modes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

/* ------------------------------------------------------------------ */

function Hero({ onOpenDemo }: { onOpenDemo: () => void }) {
  return (
    <section className="overflow-x-clip bg-background pb-14 pt-10 sm:pb-20 sm:pt-14">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-10">
          <div className="max-w-lg">
            <Reveal variant="left" immediate delay={40}>
              <h1 className="font-display text-[1.7rem] font-bold leading-[1.2] tracking-[-0.03em] text-foreground sm:text-[2.05rem] lg:text-[2.2rem]">
                An AI agent for your WhatsApp—that{" "}
                <span className="title-accent">knows when to hand off</span> to you.
              </h1>
            </Reveal>

            <Reveal variant="left" immediate delay={150}>
              <p className="mt-5 max-w-[29rem] text-[15.5px] leading-[1.65] text-muted-foreground">
                relay connects to the WhatsApp number you already use. It answers everyday questions
                from your real products, services, and prices, logs orders or bookings, and pauses
                whenever a customer needs a person.
              </p>
            </Reveal>

            <Reveal variant="up" immediate delay={270}>
              <div className="mt-8 flex flex-wrap items-center gap-5">
                <Button
                  asChild
                  size="lg"
                  className="h-11 rounded-full bg-foreground px-6 text-sm font-medium text-background transition-transform duration-150 hover:-translate-y-0.5 hover:bg-foreground/90"
                >
                  <Link to="/auth">
                    Connect WhatsApp
                    <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>

                <button
                  type="button"
                  onClick={onOpenDemo}
                  className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground underline-offset-4 hover:underline"
                >
                  <Play className="size-3.5 fill-current" />
                  <span>See how it works</span>
                </button>
              </div>
            </Reveal>
          </div>

          <div>
            <HeroVisual />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const MODE_CAPTION: Record<AgentMode, string> = {
  copilot: "Nothing is sent until you tap Use. You can edit the draft first.",
  hybrid: "Routine answers go out automatically. Refunds and sensitive chats wait for you.",
  autonomous: "relay replies on its own within the permissions you allow.",
};

function ModesSection() {
  const [active, setActive] = useState<AgentMode>("hybrid");
  const mode = MODES.find((m) => m.key === active)!;
  const order: AgentMode[] = ["copilot", "hybrid", "autonomous"];

  return (
    <section
      id="modes"
      className="scroll-mt-20 overflow-x-clip border-t border-border bg-secondary/35 py-16 sm:py-22"
    >
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1fr] lg:gap-12">
          <Reveal variant="left">
            <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
              Three ways to <span className="title-accent">run it</span>
            </h2>
            <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
              Choose one default for your account and change it for any individual chat whenever you
              want to step in.
            </p>

            <div
              role="tablist"
              aria-label="Reply modes"
              className="mt-7 inline-flex max-w-full overflow-x-auto rounded-full border border-border bg-background p-1 [scrollbar-width:none]"
            >
              {order.map((key) => {
                const m = MODES.find((x) => x.key === key)!;
                const selected = key === active;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActive(key)}
                    className={cn(
                      "cursor-pointer whitespace-nowrap shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors sm:px-5",
                      selected
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <div key={active} className="rise mt-7 max-w-lg border-t border-border pt-6">
              <p className="text-base font-medium leading-relaxed text-foreground">
                {mode.description}
              </p>
              <ul className="mt-5 grid gap-2.5">
                {mode.points.map((p) => (
                  <li
                    key={p}
                    className="flex items-start gap-2.5 text-[14.5px] text-muted-foreground"
                  >
                    <Check className="mt-1 size-4 shrink-0 text-foreground" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-xs text-muted-foreground">{MODE_CAPTION[active]}</p>
            </div>
          </Reveal>

          <Reveal variant="right" delay={120} className="w-full">
            <div key={`${active}-preview`} className="rise w-full">
              <ModePreview mode={active} />
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function InboxShowcaseSection() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <section
      id="inbox"
      className="scroll-mt-20 overflow-x-clip border-t border-border bg-background py-16 sm:py-22"
    >
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <Reveal variant="up" className="max-w-xl">
          <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
            A look inside your <span className="title-accent">shared inbox</span>
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            Manage conversations, filter what needs a person, check contact details, and reply with
            AI assistance from one clean workspace.
          </p>
        </Reveal>

        <Reveal variant="scale" delay={120} className="mx-auto mt-8 max-w-3xl">
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-lift)]">
            {imgFailed ? (
              <div className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 bg-secondary p-8 text-center text-sm text-muted-foreground">
                <span>Relay shared WhatsApp inbox preview</span>
              </div>
            ) : (
              <img
                src={inboxShowcaseImg}
                alt="Relay shared WhatsApp inbox showing the collapsed navigation rail, conversation filters, live AI-assisted chat thread, contact details icon, and message composer"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="block h-auto w-full select-none object-cover"
              />
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const FAQ: FaqItem[] = [
  {
    q: "Do I need a new WhatsApp number?",
    a: "No. relay links to the number you already use, just like WhatsApp Web. Scan a QR code from Linked devices and your chats appear in the inbox.",
  },
  {
    q: "Will my phone still work normally?",
    a: "Yes. You can reply from your phone or from relay, and both stay in sync. You can turn the AI off for any single chat.",
  },
  {
    q: "Can the AI promise discounts or refunds on its own?",
    a: "Only if you allow it. By default it answers questions, checks stock, quotes prices, and takes orders or bookings—while refunds and custom discounts wait for your approval.",
  },
  {
    q: "What happens outside my opening hours?",
    a: "It pauses automated replies and sends your custom away message. It also hands off to a person when it spots an upset customer or a keyword like “refund”.",
  },
  {
    q: "Can it send bulk broadcasts?",
    a: "No. Sending is capped at 20 messages a minute per number, and follow-ups only nudge customers who were already mid-conversation.",
  },
  {
    q: "How do I stop using relay?",
    a: "Disconnect inside Settings. That deletes the saved WhatsApp session so relay can no longer read or send messages, while your WhatsApp account stays untouched.",
  },
];

function FaqSection() {
  return (
    <section
      id="faq"
      className="scroll-mt-20 overflow-x-clip border-t border-border bg-background py-16 sm:py-22"
    >
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.4fr] lg:gap-16">
          <Reveal variant="left">
            <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
              Common questions
            </h2>
            <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-muted-foreground">
              Need help deciding? Send us an email and a real person will reply.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <Button
                asChild
                variant="outline"
                className="h-9 rounded-full px-4 text-sm font-medium"
              >
                <Link to="/help">
                  Browse all FAQs
                  <ArrowRight className="ml-1.5 size-3.5" />
                </Link>
              </Button>
              <Button
                asChild
                variant="ghost"
                className="h-9 rounded-full px-4 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                <a href={`mailto:${SITE.email}`}>Email support</a>
              </Button>
            </div>
          </Reveal>
          <Reveal variant="right" delay={110}>
            <FaqList items={FAQ} />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function FinalBannerCta() {
  return (
    <section className="overflow-x-clip bg-background pb-16 pt-2 sm:pb-20">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <Reveal variant="scale">
          <div className="rounded-2xl bg-foreground px-6 py-12 text-background sm:px-12 sm:py-14">
            <div className="flex flex-col items-start justify-between gap-7 lg:flex-row lg:items-center">
              <Reveal variant="left" delay={120} className="max-w-xl">
                <h2 className="font-display text-[1.35rem] font-semibold leading-[1.26] tracking-[-0.025em] text-background sm:text-[1.65rem]">
                  Start with the WhatsApp number your customers{" "}
                  <span className="title-accent-invert">already know</span>.
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-background/75">
                  Link your phone, add your products or services, and begin in Copilot mode where
                  nothing sends without your say-so.
                </p>
              </Reveal>

              <Reveal variant="right" delay={190} className="shrink-0">
                <Button
                  asChild
                  size="lg"
                  className="h-11 shrink-0 rounded-full bg-background px-6 text-sm font-medium text-foreground transition-transform duration-150 hover:-translate-y-0.5 hover:bg-background/90"
                >
                  <Link to="/auth">
                    Connect WhatsApp
                    <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
              </Reveal>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function Index() {
  const navigate = useNavigate();
  const [demoOpen, setDemoOpen] = useState(false);

  // Signed-in people return straight to the dashboard they were last using.
  useEffect(() => {
    let cancelled = false;
    void supabase.auth.getUser().then(async ({ data }) => {
      if (cancelled || !data.user) return;
      const { readLastWorkspace } = await import("@/lib/workspace-route");
      if (!cancelled) void navigate({ to: readLastWorkspace(), replace: true });
    });
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <Hero onOpenDemo={() => setDemoOpen(true)} />
        <HowItWorksSection />
        <FeaturesAndBenefitsSection />
        <ModesSection />
        <InboxShowcaseSection />
        <CommerceShowcaseSection />
        <DevelopersShowcaseSection />
        <TrustStripSection />
        <FaqSection />
        <FinalBannerCta />
      </main>
      <SiteFooter />
      <WalkthroughDialog open={demoOpen} onOpenChange={setDemoOpen} />
    </div>
  );
}
