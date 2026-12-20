import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Lock,
  MessageSquareText,
  Mic,
  Play,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";

import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { HeroVisual, WalkthroughDialog } from "@/components/marketing/hero-showcase";
import { InboxMock } from "@/components/marketing/inbox-mock";
import {
  AwesomeFeaturesSection,
  FEATURE_ICONS,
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

const PRIMARY_BTN =
  "sv-btn h-12 rounded-full bg-primary px-7 text-sm font-bold text-primary-foreground hover:bg-primary/90";

function Hero({ onOpenDemo }: { onOpenDemo: () => void }) {
  return (
    <section className="relative overflow-hidden bg-background pb-28 pt-10 sm:pb-40 sm:pt-14">
      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-8">
          <div className="relative z-10 max-w-lg">
            <SectionBadge>relay — AI WhatsApp Agent</SectionBadge>

            <h1 className="sv-h1 mt-5 text-foreground">
              An AI agent for your WhatsApp—that knows when to{" "}
              <span className="sv-grad">hand off to you.</span>
            </h1>

            <p className="mt-5 max-w-[28rem] text-[15.5px] leading-[1.75] text-muted-foreground">
              relay pairs with your existing WhatsApp number, learns your catalog, pricing, and
              policies from your business profile or website, and answers routine questions while
              pausing whenever a decision matters.
            </p>

            <div className="relative mt-8 flex flex-wrap items-center gap-5 sm:gap-7">
              <Button asChild size="lg" className={PRIMARY_BTN}>
                <Link to="/auth" className="inline-flex items-center gap-3">
                  <QrCode className="size-4 shrink-0" />
                  <span className="h-4 w-px bg-primary-foreground/30" aria-hidden="true" />
                  <span>Connect WhatsApp</span>
                </Link>
              </Button>

              <button
                type="button"
                onClick={onOpenDemo}
                className="group inline-flex cursor-pointer items-center gap-3 text-left"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-primary text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Play className="ml-0.5 size-3.5 fill-current" />
                </span>
                <span className="text-[12.5px] font-bold leading-tight text-foreground">
                  Watch
                  <br />
                  Live Tour
                </span>
              </button>

              <span
                aria-hidden="true"
                className="absolute -bottom-12 left-[42%] hidden size-3.5 rounded-full bg-sv-violet sm:block"
              />
              <span
                aria-hidden="true"
                className="absolute -top-5 left-[46%] hidden size-1.5 rounded-full bg-sv-coral sm:block"
              />
            </div>

            <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-4">
              <div className="inline-flex items-center gap-2.5">
                <span className="grid size-7 place-items-center rounded-full bg-accent text-primary">
                  <RefreshCw className="size-3.5" />
                </span>
                <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-foreground">
                  Start Free in Copilot
                </span>
              </div>

              <div className="inline-flex items-center gap-2.5">
                <span className="grid size-7 place-items-center rounded-full bg-accent text-primary">
                  <Smartphone className="size-3.5" />
                </span>
                <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-foreground">
                  Keep Your Existing Number
                </span>
              </div>
            </div>
          </div>

          <div>
            <HeroVisual />
          </div>
        </div>
      </div>

      <svg
        viewBox="0 0 1440 140"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-[-1px] h-16 w-full sm:h-28"
      >
        <path
          d="M0,40 C260,120 520,96 760,62 C1010,26 1230,34 1440,84 L1440,140 L0,140 Z"
          className="fill-sv-lav-deep/60"
        />
        <path
          d="M0,78 C240,132 470,58 720,74 C1000,92 1220,128 1440,70 L1440,140 L0,140 Z"
          className="fill-sv-lav"
        />
      </svg>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const MODE_CAPTION: Record<AgentMode, string> = {
  copilot: "Nothing is sent until you tap Use. You can edit the wording first.",
  hybrid: "Routine replies go out automatically. Anything sensitive waits for you.",
  autonomous: "relay answers and sends within the 7 permissions you set.",
};

const MODE_ORDER: AgentMode[] = ["copilot", "hybrid", "autonomous"];

function ModesSection() {
  const [active, setActive] = useState<AgentMode>("hybrid");

  return (
    <section id="modes" className="relative overflow-hidden bg-background pb-20 sm:pb-28">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-14 lg:grid-cols-[1fr_1fr] lg:gap-20">
          <div>
            <SectionBadge>3 Flexible Operating Modes</SectionBadge>
            <h2 className="sv-h2 mt-4 text-foreground">
              Choose How Much <span className="sv-grad">relay Handles</span>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              One policy engine, three ways to run it. Switch modes globally or override a single
              conversation whenever a customer needs human judgment.
            </p>

            <div className="mt-7 grid gap-1">
              {MODE_ORDER.map((key) => {
                const m = MODES.find((x) => x.key === key)!;
                const open = key === active;
                return (
                  <div
                    key={key}
                    className={cn("rounded-xl transition-colors", open && "bg-sv-lav")}
                  >
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setActive(key)}
                      className="flex w-full cursor-pointer items-center justify-between gap-4 px-4 py-3.5 text-left"
                    >
                      <span
                        className={cn(
                          "text-[15px] font-bold",
                          open ? "text-primary" : "text-foreground",
                        )}
                      >
                        {m.label}
                        <span className="ml-2 text-[13px] font-medium text-muted-foreground">
                          {m.tagline}
                        </span>
                      </span>
                      <ChevronDown
                        className={cn(
                          "size-4 shrink-0 transition-transform",
                          open ? "rotate-180 text-primary" : "text-foreground",
                        )}
                      />
                    </button>
                    {open && (
                      <div className="rise px-4 pb-5">
                        <p className="text-[14px] leading-relaxed text-foreground">
                          {m.description}
                        </p>
                        <ul className="mt-3 grid gap-1.5">
                          {m.points.map((p) => (
                            <li
                              key={p}
                              className="flex items-start gap-2 text-[13.5px] text-muted-foreground"
                            >
                              <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                              <span>{p}</span>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-3 text-[12.5px] font-medium text-muted-foreground">
                          {MODE_CAPTION[key]}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <Button asChild size="lg" className={cn(PRIMARY_BTN, "mt-8")}>
              <Link to="/auth">Open your inbox</Link>
            </Button>
          </div>

          {/* Phone on a soft swirl, with two floating round badges */}
          <div className="relative mx-auto flex w-full max-w-[28rem] items-center justify-center py-6">
            <svg
              viewBox="0 0 420 460"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 m-auto w-full"
            >
              <path
                d="M72,56 C146,12 296,18 358,92 C420,166 410,318 342,390 C274,462 118,452 58,376 C-2,300 -2,100 72,56 Z"
                className="fill-sv-lav"
              />
              <path
                d="M118,100 C176,66 286,72 330,128 C374,184 366,300 316,352 C266,404 152,398 108,340 C64,282 60,134 118,100 Z"
                className="fill-background/70"
              />
            </svg>
            <span
              aria-hidden="true"
              className="absolute right-4 top-12 size-4 rounded-full bg-sv-indigo"
            />
            <span
              aria-hidden="true"
              className="absolute bottom-16 left-6 size-2 rounded-full bg-sv-coral"
            />
            <div key={`${active}-phone`} className="rise relative z-10 lg:rotate-3">
              <ModePhone mode={active} />
            </div>
            <img
              src={FEATURE_ICONS.permissions}
              alt=""
              width={360}
              height={360}
              loading="lazy"
              decoding="async"
              className="float-slow absolute bottom-[14%] left-0 z-20 size-16 rounded-full border-4 border-background object-cover shadow-[var(--sv-shadow-card)] sm:size-20"
            />
            <img
              src={FEATURE_ICONS.handoff}
              alt=""
              width={360}
              height={360}
              loading="lazy"
              decoding="async"
              className="float-slow-delayed absolute right-0 top-[30%] z-20 size-14 rounded-full border-4 border-background object-cover shadow-[var(--sv-shadow-card)] sm:size-[4.5rem]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const MESSAGE_KINDS = [
  { icon: MessageSquareText, cls: "size-20 bg-sv-violet/15 text-sv-indigo sm:size-24" },
  { icon: Mic, cls: "mt-10 size-16 bg-sv-orchid/20 text-sv-plum sm:size-20" },
  { icon: Sparkles, cls: "-mt-6 size-14 bg-sv-sun/30 text-sv-plum sm:size-16" },
  { icon: ImageIcon, cls: "mt-6 size-20 bg-sv-coral/25 text-sv-plum sm:size-28" },
  { icon: FileText, cls: "-mt-2 size-16 bg-sv-indigo/15 text-sv-indigo sm:size-24" },
];

function InboxShowcaseSection() {
  return (
    <section id="inbox" className="bg-background">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <SectionBadge>Shared Team Workspace</SectionBadge>
          <h2 className="sv-h2 mt-4 text-foreground">
            Inside Your Live <span className="sv-grad">WhatsApp Inbox</span>
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            Click between the four sample customer threads below to test Copilot drafts, refund
            escalations, stock lookups, AI summaries, and active rule guardrails.
          </p>
        </div>

        {/* The kinds of message the inbox carries, strung along a line */}
        <div aria-hidden="true" className="relative mx-auto mt-10 max-w-4xl pb-14">
          <svg
            viewBox="0 0 900 120"
            preserveAspectRatio="none"
            fill="none"
            className="pointer-events-none absolute inset-x-0 top-1/2 h-24 w-full -translate-y-1/2"
          >
            <path
              d="M0,70 C110,10 210,110 330,60 C450,10 520,104 640,62 C740,28 820,84 900,50"
              className="stroke-sv-lav-deep"
            />
            <path
              d="M0,40 C120,92 230,24 350,74 C470,120 560,30 660,70 C760,108 830,40 900,78"
              className="stroke-sv-lav-deep"
            />
          </svg>
          <span className="absolute left-[3%] top-2 size-3 rounded-full bg-sv-indigo" />
          <span className="absolute left-[61%] top-10 size-4 rounded-full bg-sv-coral" />
          <span className="absolute bottom-10 left-[36%] size-8 rounded-full bg-sv-lav" />
          <div className="relative flex items-start justify-between gap-3 px-2 sm:px-10">
            {MESSAGE_KINDS.map((kind, i) => {
              const Icon = kind.icon;
              return (
                <span
                  key={i}
                  className={cn("grid shrink-0 place-items-center rounded-full", kind.cls)}
                >
                  <Icon className="size-[38%] stroke-[1.6]" />
                </span>
              );
            })}
          </div>
        </div>
      </div>

      <div className="relative bg-sv-lav pb-24 pt-14 sm:pb-28 sm:pt-20">
        <svg
          viewBox="0 0 1440 60"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[-1px] h-8 w-full fill-background sm:h-12"
        >
          <path d="M0,0 L1440,0 L1440,22 C1180,64 960,6 720,30 C470,56 250,62 0,18 Z" />
        </svg>
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <div className="overflow-hidden rounded-2xl shadow-[0_50px_80px_-50px_var(--sv-plum)]">
            <InboxMock />
          </div>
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
    <section className="bg-background pb-20 sm:pb-28">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <SectionBadge>Security Architecture</SectionBadge>
          <h2 className="sv-h2 mt-4 text-foreground">
            Isolated by Design for a <span className="sv-grad">Live Number</span>
          </h2>
        </div>

        <div className="mt-10 grid divide-y divide-border rounded-2xl border border-border md:grid-cols-3 md:divide-x md:divide-y-0">
          {SECURITY_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-4 p-6 sm:p-8">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-linear-to-br from-sv-violet to-sv-plum text-primary-foreground">
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-[16px] font-bold leading-snug text-foreground">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted-foreground">
                    {item.text}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-7 text-center">
          <Link
            to="/security"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-primary underline-offset-4 hover:underline"
          >
            Read full security model
            <ArrowRight className="size-4" />
          </Link>
        </p>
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
  const half = Math.ceil(FAQ.length / 2);
  return (
    <section id="faq" className="border-t border-border bg-background py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="mx-auto max-w-xl text-center">
          <SectionBadge>FAQ</SectionBadge>
          <h2 className="sv-h2 mt-4 text-foreground">
            Common <span className="sv-grad">Questions</span>
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            Something not covered? Write to us and a real person will answer, usually within two
            working days.
          </p>
        </div>

        <div className="mx-auto mt-10 grid max-w-5xl items-start gap-x-10 lg:grid-cols-2">
          <FaqList items={FAQ.slice(0, half)} variant="rows" />
          <FaqList items={FAQ.slice(half)} variant="rows" defaultOpen={null} />
        </div>

        <p className="mt-9 text-center">
          <a
            href={`mailto:${SITE.email}`}
            className="text-sm font-bold text-primary underline-offset-4 hover:underline"
          >
            Email support
          </a>
        </p>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function FinalBannerCta() {
  return (
    <section className="bg-sv-lav pb-10 pt-20 sm:pt-24">
      <div className="mx-auto w-full max-w-3xl px-5 text-center sm:px-8">
        <h2 className="sv-h2 text-foreground">
          Start with the WhatsApp number your customers{" "}
          <span className="sv-grad">already trust.</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
          Create an account, scan the QR code, import your site or catalog, and start safely in
          Copilot mode.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
          <Button asChild size="lg" className={PRIMARY_BTN}>
            <Link to="/auth" className="inline-flex items-center gap-3">
              <QrCode className="size-4 shrink-0" />
              <span className="h-4 w-px bg-primary-foreground/30" aria-hidden="true" />
              <span>Open your inbox</span>
            </Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="h-12 rounded-full border-primary/40 bg-transparent px-7 text-sm font-bold text-foreground hover:bg-background hover:text-primary"
          >
            <Link to="/how-it-works">How linking works</Link>
          </Button>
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
    <div className="site-violet flex min-h-dvh flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <Hero onOpenDemo={() => setDemoOpen(true)} />
        <TrustedCapabilitiesStrip />
        <AwesomeFeaturesSection />
        <KnowledgeShowcaseSection />
        <ModesSection />
        <GuardrailsAndHoursSection />
        <InboxShowcaseSection />
        <TestimonialsAndMetricsSection />
        <FaqSection />
        <SecurityFoundationSection />
        <FinalBannerCta />
      </main>
      <SiteFooter />
      <WalkthroughDialog open={demoOpen} onOpenChange={setDemoOpen} />
    </div>
  );
}
