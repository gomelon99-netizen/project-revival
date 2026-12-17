import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  KeyRound,
  Lock,
  Play,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { useEffect, useState } from "react";

import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { HeroVisual, WalkthroughDialog } from "@/components/marketing/hero-showcase";
import { InboxMock } from "@/components/marketing/inbox-mock";
import {
  AwesomeFeaturesSection,
  GuardrailsAndHoursSection,
  KnowledgeShowcaseSection,
  SectionBadge,
  TestimonialsAndMetricsSection,
  TrustedCapabilitiesStrip,
} from "@/components/marketing/landing-sections";
import { ModePhone } from "@/components/marketing/mode-preview";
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
          "Put an AI customer agent on your existing WhatsApp number. Train it on your products, pricing, and website, automate routine replies with strict permissions, follow up on quiet leads, and hand sensitive chats to your team.",
      },
      { property: "og:title", content: "relay — AI customer agent & shared inbox for WhatsApp" },
      {
        property: "og:description",
        content:
          "An AI customer agent and shared inbox for your existing WhatsApp number—trained on your business details with Copilot, Hybrid, and Autonomous modes.",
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
    <section className="relative overflow-hidden bg-background pb-12 pt-8 sm:pb-16 sm:pt-12">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-8">
          {/* Left column with restored original title, compact scale, and crisp black-and-white palette */}
          <div className="relative z-10 max-w-lg">
            <SectionBadge>relay — AI WhatsApp Agent</SectionBadge>

            <h1 className="mt-5 font-display text-[1.9rem] font-bold leading-[1.12] tracking-[-0.03em] text-foreground sm:text-[2.4rem] lg:text-[2.65rem]">
              An AI agent for your WhatsApp—that knows when to hand off to you.
            </h1>

            <p className="mt-4 max-w-[28rem] text-[15px] leading-[1.65] text-muted-foreground">
              relay pairs with your existing WhatsApp number, learns your catalog, pricing, and
              policies from your business profile or website, and answers routine questions while
              pausing whenever a decision matters.
            </p>

            {/* Primary pill CTA + Circular Play Demo button */}
            <div className="relative mt-8 flex flex-wrap items-center gap-5 sm:gap-7">
              <Button
                asChild
                size="lg"
                className="h-12 rounded-full bg-foreground px-6 text-[14px] font-semibold text-background shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-foreground/90"
              >
                <Link to="/auth" className="inline-flex items-center gap-3">
                  <QrCode className="size-4 shrink-0" />
                  <span className="h-4 w-px bg-background/25" aria-hidden="true" />
                  <span>Connect WhatsApp</span>
                </Link>
              </Button>

              <button
                type="button"
                onClick={onOpenDemo}
                className="group inline-flex cursor-pointer items-center gap-3 text-left"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full border border-foreground/30 bg-background text-foreground shadow-sm transition-all group-hover:border-foreground group-hover:bg-foreground group-hover:text-background">
                  <Play className="ml-0.5 size-4 fill-current" />
                </span>
                <span className="text-[12.5px] font-semibold leading-tight text-foreground">
                  Watch
                  <br />
                  Live Tour
                </span>
              </button>
            </div>

            {/* Bottom two icon micro-perks */}
            <div className="mt-10 flex flex-wrap items-center gap-7 sm:gap-9">
              <div className="inline-flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-full border border-border bg-secondary text-foreground">
                  <RefreshCw className="size-3.5" />
                </span>
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-foreground">
                  Start Free in Copilot
                </span>
              </div>

              <div className="inline-flex items-center gap-2.5">
                <span className="grid size-8 place-items-center rounded-full border border-border bg-secondary text-foreground">
                  <Smartphone className="size-3.5" />
                </span>
                <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-foreground">
                  Keep Your Existing Number
                </span>
              </div>
            </div>
          </div>

          {/* Right seamless WhatsApp hand mockup + floating Copilot card */}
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
  copilot: "Nothing is sent until you tap Use. You can edit the wording first.",
  hybrid: "Routine replies go out automatically. Anything sensitive waits for you.",
  autonomous: "relay answers and sends within the 7 permissions you set.",
};

function ModesSection() {
  const [active, setActive] = useState<AgentMode>("hybrid");
  const mode = MODES.find((m) => m.key === active)!;
  const order: AgentMode[] = ["copilot", "hybrid", "autonomous"];

  return (
    <section id="modes" className="bg-background py-16 sm:py-22">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          {/* Left copy + interactive tab switcher */}
          <div>
            <SectionBadge>3 Flexible Operating Modes</SectionBadge>
            <h2 className="mt-4 font-display text-[1.7rem] font-bold leading-[1.15] tracking-[-0.03em] text-foreground sm:text-[2.15rem]">
              Choose How Much relay Handles
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              One policy engine, three ways to run it. Switch modes globally or override a single
              conversation whenever a customer needs human judgment.
            </p>

            <div
              role="tablist"
              aria-label="Reply modes"
              className="mt-7 inline-flex rounded-full border border-border bg-secondary p-1"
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
                      "cursor-pointer whitespace-nowrap shrink-0 rounded-full px-5 py-2 text-sm font-semibold transition-all",
                      selected
                        ? "bg-foreground text-background shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <div
              key={active}
              className="rise mt-7 max-w-lg rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
            >
              <p className="text-xs font-bold uppercase tracking-wider text-foreground">
                {mode.tagline}
              </p>
              <p className="mt-2 text-base font-medium leading-relaxed text-foreground">
                {mode.description}
              </p>
              <ul className="mt-5 grid gap-2.5">
                {mode.points.map((p) => (
                  <li
                    key={p}
                    className="flex items-start gap-2.5 text-[14px] text-muted-foreground"
                  >
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-secondary text-foreground">
                      <Check className="size-3" />
                    </span>
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-5 border-t border-border pt-4 text-xs font-medium text-muted-foreground">
                {MODE_CAPTION[active]}
              </p>
            </div>
          </div>

          {/* Right backdrop + interactive ModePhone */}
          <div className="relative mx-auto flex w-full max-w-[28rem] items-center justify-center py-4">
            <svg
              viewBox="0 0 420 460"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 m-auto w-full select-none"
            >
              <path
                d="M72,56 C146,12 296,18 358,92 C420,166 410,318 342,390 C274,462 118,452 58,376 C-2,300 -2,100 72,56 Z"
                fill="#eeeeea"
              />
              <circle cx="355" cy="365" r="36" fill="#e2e2dd" />
            </svg>
            <div key={`${active}-phone`} className="rise relative z-10">
              <ModePhone mode={active} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function InboxShowcaseSection() {
  return (
    <section id="inbox" className="border-t border-border/70 bg-background py-16 sm:py-22">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <SectionBadge>Shared Team Workspace</SectionBadge>
          <h2 className="mt-4 font-display text-[1.7rem] font-bold leading-[1.15] tracking-[-0.03em] text-foreground sm:text-[2.15rem]">
            Inside Your Live WhatsApp Inbox
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            Click between the four sample customer threads below to test Copilot drafts, refund
            escalations, stock lookups, AI summaries, and active rule guardrails.
          </p>
        </div>

        <div className="mt-10 rounded-3xl border border-border/80 bg-secondary/50 p-2 sm:p-4">
          <InboxMock />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const SECURITY_PILLARS = [
  {
    icon: Lock,
    title: "AES-256-GCM encrypted link keys",
    text: "WhatsApp device credentials stay encrypted on disk in the isolated link service—never stored in your database, browser storage, or logs.",
  },
  {
    icon: KeyRound,
    title: "1-hour HMAC signed tickets",
    text: "Browser sessions authenticate through signed one-hour tickets, and inbound WhatsApp ingests verify a shared server secret.",
  },
  {
    icon: ShieldCheck,
    title: "Row-level isolation & 20/min cap",
    text: "Every workspace read enforces Supabase row-level security, while outbound messaging is strictly capped at 20 messages per minute.",
  },
];

function SecurityFoundationSection() {
  return (
    <section className="border-t border-border/70 bg-secondary/45 py-16 sm:py-20">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <SectionBadge>Security Architecture</SectionBadge>
            <h2 className="mt-3 font-display text-[1.65rem] font-bold leading-[1.15] tracking-[-0.03em] text-foreground sm:text-[2rem]">
              Isolated by Design for a Live Number
            </h2>
          </div>
          <Button asChild variant="outline" className="h-10 rounded-full px-5 font-semibold">
            <Link to="/security">
              Read full security model
              <ArrowRight className="ml-1.5 size-4" />
            </Link>
          </Button>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {SECURITY_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-soft)]"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-secondary text-foreground">
                  <Icon className="size-4.5" />
                </span>
                <h3 className="mt-4 font-display text-base font-bold text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const FAQ: FaqItem[] = [
  {
    q: "Do I need a new WhatsApp number?",
    a: "No. relay links to the number you already use, the same way WhatsApp Web does. Scan a code from WhatsApp -> Linked devices and your chats appear in the inbox.",
  },
  {
    q: "Will my phone still work normally?",
    a: "Yes. Messages you send from the inbox show up on your phone and messages on your phone show up in relay. You can reply from either place, and switch the AI off for any chat.",
  },
  {
    q: "Who can read my chats?",
    a: "Only people you allow into your relay account. When relay drafts a reply, it uses the relevant conversation and the business details you have provided; the Privacy Policy explains what is used.",
  },
  {
    q: "Can the AI make promises to my customers?",
    a: "Only within the permissions you set. By default it may answer questions, check stock, quote and create orders, but it may not promise delivery dates without verified information, and refunds need your approval.",
  },
  {
    q: "What happens when I’m busy or asleep?",
    a: "Outside your working hours the agent sends the holding message you wrote. It also stops replying after a set number of attempts, or when it detects an upset customer or an escalation keyword, and hands the chat to a person.",
  },
  {
    q: "Can it send bulk messages or campaigns?",
    a: "No. relay is limited to 20 messages a minute per number, and there is no bulk or scheduled sending. Follow-ups go to people who were mid-conversation, a set number of times at most.",
  },
  {
    q: "How do I stop using relay?",
    a: "Open Settings and disconnect. That deletes the saved WhatsApp login, so relay can no longer read or send anything. Your WhatsApp account is untouched.",
  },
];

function FaqSection() {
  return (
    <section id="faq" className="border-t border-border/70 bg-background py-16 sm:py-22">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.88fr_1.32fr] lg:gap-16">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <SectionBadge>FAQ</SectionBadge>
            <h2 className="mt-4 font-display text-[1.7rem] font-bold leading-[1.15] tracking-[-0.03em] text-foreground sm:text-[2.1rem]">
              Common Questions
            </h2>
            <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-muted-foreground">
              Something not covered? Write to us and a real person will answer, usually within two
              working days.
            </p>
            <Button asChild variant="outline" className="mt-6 h-10 rounded-full px-5 font-semibold">
              <a href={`mailto:${SITE.email}`}>Email support</a>
            </Button>
          </div>
          <FaqList items={FAQ} />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function FinalBannerCta() {
  return (
    <section className="bg-background pb-16 pt-4 sm:pb-22">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="relative overflow-hidden rounded-[2rem] bg-foreground px-6 py-12 text-background shadow-[0_24px_60px_-20px_rgba(20,20,19,0.28)] sm:px-12 sm:py-16">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 size-72 rounded-full border border-white/10 bg-white/5"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 right-24 size-64 rounded-full bg-white/10 blur-2xl"
          />

          <div className="relative z-10 flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <span className="inline-flex rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white">
                Ready in two minutes
              </span>
              <h2 className="mt-4 font-display text-[1.7rem] font-bold leading-[1.15] tracking-[-0.03em] text-white sm:text-[2.15rem]">
                Start with the WhatsApp number your customers already trust.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-white/75">
                Create an account, scan the QR code, import your site or catalog, and start safely
                in Copilot mode.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3.5">
              <Button
                asChild
                size="lg"
                className="h-12 rounded-full bg-background px-7 text-sm font-bold text-foreground hover:bg-background/90"
              >
                <Link to="/auth">
                  Open your inbox
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 rounded-full border-white/30 bg-transparent px-6 text-sm font-semibold text-white hover:bg-white/10 hover:text-white"
              >
                <Link to="/how-it-works">How linking works</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function Index() {
  const navigate = useNavigate();
  const [demoOpen, setDemoOpen] = useState(false);

  // Signed-in people go straight to their conversations.
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/inbox", replace: true });
    });
  }, [navigate]);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <Hero onOpenDemo={() => setDemoOpen(true)} />
        <TrustedCapabilitiesStrip />
        <AwesomeFeaturesSection />
        <KnowledgeShowcaseSection />
        <ModesSection />
        <InboxShowcaseSection />
        <GuardrailsAndHoursSection />
        <TestimonialsAndMetricsSection />
        <SecurityFoundationSection />
        <FaqSection />
        <FinalBannerCta />
      </main>
      <SiteFooter />
      <WalkthroughDialog open={demoOpen} onOpenChange={setDemoOpen} />
    </div>
  );
}
