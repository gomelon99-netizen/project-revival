import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  ArrowRightLeft,
  BookOpenCheck,
  Check,
  Clock3,
  Globe,
  Lock,
  MessageSquareText,
  Mic,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { PERMISSION_INFO, type PermissionLevel } from "@/lib/agent/types";
import { cn } from "@/lib/utils";

export function SectionBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2.5 text-[11.5px] font-bold uppercase tracking-[0.16em] text-primary">
      <span aria-hidden="true" className="h-[3px] w-5 rounded-full bg-sv-coral" />
      {children}
    </span>
  );
}

/** Scalloped edge leading into a lavender band. */
export function ScallopTop() {
  return <div aria-hidden="true" className="sv-scallop-up bg-background" />;
}

/** Scalloped edge leading out of a lavender band. */
export function ScallopBottom() {
  return <div aria-hidden="true" className="sv-scallop-down bg-background" />;
}

/* ------------------------------------------------------------------ */

const STACK_MARKS = [
  { icon: QrCode, label: "WhatsApp QR Link" },
  { icon: Globe, label: "Website URL Import" },
  { icon: BookOpenCheck, label: "Catalog & Pricing" },
  { icon: ShieldCheck, label: "Action Guardrails" },
  { icon: Users, label: "Round-Robin Routing" },
  { icon: Clock3, label: "Quiet Follow-ups" },
];

export function TrustedCapabilitiesStrip() {
  return (
    <section className="bg-background pb-4 pt-6 sm:pt-8">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <p className="text-center text-sm font-medium text-muted-foreground">
          Built around your existing WhatsApp number and business rules
        </p>

        <div className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-6">
          {STACK_MARKS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center justify-center gap-2 text-[13px] font-semibold text-foreground/55 transition-colors hover:text-primary"
              >
                <Icon className="size-4.5 shrink-0 text-sv-violet" />
                <span className="truncate">{item.label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const AWESOME_FEATURES = [
  {
    icon: Globe,
    title: "Website & Catalog Brain",
    text: "Import your store website URL or enter stock, variants, prices, branches, and policies.",
  },
  {
    icon: SlidersHorizontal,
    title: "3 Operating Modes",
    text: "Switch cleanly between Copilot drafts, balanced Hybrid, or full Autonomous per chat.",
  },
  {
    icon: ShieldCheck,
    title: "7 Action Permissions",
    text: "Lock down refunds, payment confirms, and delivery dates behind human approval.",
  },
  {
    icon: ArrowRightLeft,
    title: "Smart Team Escalation",
    text: "Auto-pause on upset tone or keywords like refund and route chats round-robin.",
  },
  {
    icon: Mic,
    title: "Voice, Photos & PDFs",
    text: "Receive and send images, voice notes, and PDF quotes up to 6 MB with read ticks.",
  },
];

const FEATURE_TINTS = [
  "bg-linear-to-br from-sv-violet to-sv-indigo shadow-[0_18px_30px_-14px_var(--sv-indigo)]",
  "bg-linear-to-br from-sv-coral to-sv-orchid shadow-[0_18px_30px_-14px_var(--sv-orchid)]",
  "bg-linear-to-br from-sv-sun to-sv-coral shadow-[0_18px_30px_-14px_var(--sv-coral)]",
  "bg-linear-to-br from-sv-orchid to-sv-plum shadow-[0_18px_30px_-14px_var(--sv-plum)]",
  "bg-linear-to-br from-sv-indigo to-sv-plum shadow-[0_18px_30px_-14px_var(--sv-plum)]",
];

export function AwesomeFeaturesSection() {
  return (
    <section
      id="features"
      className="relative overflow-hidden bg-background pb-20 pt-16 sm:pb-24 sm:pt-20"
    >
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="mx-auto max-w-xl text-center">
          <SectionBadge>Features</SectionBadge>
          <h2 className="mt-4 sv-h2 text-foreground">
            Built for <span className="sv-grad">Real Customer Care</span>
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            More than a device bridge—relay combines an AI support brain, strict guardrails, and a
            shared team inbox on one number.
          </p>
        </div>

        <div className="mt-14 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-5 lg:gap-6">
          {AWESOME_FEATURES.map((feat, i) => {
            const Icon = feat.icon;
            return (
              <div key={feat.title} className="group flex flex-col items-center text-center">
                <div
                  className={cn(
                    "relative mb-6 grid size-20 place-items-center rounded-full text-primary-foreground transition-transform duration-300 group-hover:-translate-y-1.5",
                    FEATURE_TINTS[i % FEATURE_TINTS.length],
                  )}
                >
                  <Icon className="size-8 stroke-[1.6]" />
                  <span
                    aria-hidden="true"
                    className="absolute -right-1 top-0 size-4 rounded-full border-[3px] border-background bg-sv-sun"
                  />
                </div>
                <h3 className="text-[15.5px] font-bold text-foreground">{feat.title}</h3>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">
                  {feat.text}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const KNOWLEDGE_BULLETS = [
  {
    icon: Globe,
    title: "One-click Website URL Importer",
    detail:
      "Paste your site URL and relay pulls your business profile, FAQs, offerings, and contact rules cleanly.",
  },
  {
    icon: BookOpenCheck,
    title: "Exact stock, pricing & branch landmarks",
    detail:
      "Customers get accurate prices, sizes, delivery areas, and opening hours—zero hallucinated promises.",
  },
  {
    icon: MessageSquareText,
    title: "Your agent’s name, 6 tones & custom sign-off",
    detail:
      "Choose Friendly, Warm, Professional, Concise, Playful, or Caring with your own greeting and signature.",
  },
];

export function KnowledgeShowcaseSection() {
  const [selectedTone, setSelectedTone] = useState<"Warm" | "Professional" | "Concise">("Warm");

  const sampleReply =
    selectedTone === "Warm"
      ? "Hi Maya! We have 4 Walnut 3-Seater Sofas left at $890. Would Saturday 2:00 pm work for delivery?"
      : selectedTone === "Professional"
        ? "Good morning Maya. The Walnut 3-Seater Sofa is currently in stock (4 units, $890). Saturday delivery slots are open before 4:00 pm."
        : "In stock: 4 units · $890. Same-day local delivery available before 4 pm.";

  return (
    <>
      <ScallopTop />
      <section id="knowledge" className="bg-sv-lav py-16 sm:py-22">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16">
            {/* Left showcase visual */}
            <div className="relative mx-auto w-full max-w-[32rem]">
              <svg
                viewBox="0 0 500 460"
                aria-hidden="true"
                className="pointer-events-none w-full select-none"
              >
                <path
                  d="M72,96 C140,26 306,18 402,82 C486,138 494,296 420,382 C346,468 158,464 78,392 C-2,320 4,166 72,96 Z"
                  className="fill-background"
                />
                <circle cx="385" cy="95" r="46" className="fill-sv-coral/60" />
                <circle cx="96" cy="378" r="32" className="fill-sv-sun/80" />
              </svg>

              {/* Stacked floating UI workspace cards inside organic backdrop */}
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-4 sm:px-8">
                {/* Website importer bar */}
                <div className="w-full rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-lift)]">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="size-3.5" />
                      Business Website Importer
                    </span>
                    <span className="rounded bg-secondary px-2 py-0.5 text-[10px] text-foreground">
                      Synced
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/60 px-3 py-2 text-xs">
                    <span className="truncate font-mono text-foreground">
                      https://oakandlinen.com
                    </span>
                    <span className="shrink-0 font-semibold text-foreground">24 items</span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
                    <div className="rounded-lg bg-secondary/70 px-2 py-1.5">
                      <span className="block font-mono font-bold text-foreground">24</span>
                      <span className="text-[10px] text-muted-foreground">Products</span>
                    </div>
                    <div className="rounded-lg bg-secondary/70 px-2 py-1.5">
                      <span className="block font-mono font-bold text-foreground">2</span>
                      <span className="text-[10px] text-muted-foreground">Branches</span>
                    </div>
                    <div className="rounded-lg bg-secondary/70 px-2 py-1.5">
                      <span className="block font-mono font-bold text-foreground">12</span>
                      <span className="text-[10px] text-muted-foreground">Policies & FAQs</span>
                    </div>
                  </div>
                </div>

                {/* Interactive Tone preview card */}
                <div className="w-full rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-lift)]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-muted-foreground">
                      Try agent voice tone
                    </span>
                    <div className="inline-flex rounded-full border border-border bg-secondary p-0.5 text-[11px]">
                      {(["Warm", "Professional", "Concise"] as const).map((tone) => (
                        <button
                          key={tone}
                          type="button"
                          onClick={() => setSelectedTone(tone)}
                          className={cn(
                            "cursor-pointer rounded-full px-2.5 py-0.5 font-medium transition-colors",
                            selectedTone === tone
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {tone}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="mt-3 rounded-xl bg-secondary/70 px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
                    “{sampleReply}”
                  </p>
                </div>
              </div>
            </div>

            {/* Right copy block */}
            <div>
              <SectionBadge>Business Knowledge</SectionBadge>
              <h2 className="mt-4 sv-h2 text-foreground">
                Teach Your Agent Once, <span className="sv-grad">Answer Accurately</span>
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
                Every reply comes directly from your verified business profile—your catalog,
                delivery zones, branch hours, and tone guidelines. No invented discounts or guessed
                shipping dates.
              </p>

              <div className="mt-7 grid gap-5">
                {KNOWLEDGE_BULLETS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="flex items-start gap-4">
                      <div className="grid size-10 shrink-0 place-items-center rounded-full bg-background text-primary shadow-[var(--shadow-soft)]">
                        <Icon className="size-4.5" />
                      </div>
                      <div>
                        <h3 className="font-display text-[15px] font-bold text-foreground">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-8">
                <Button
                  asChild
                  size="lg"
                  className="h-11 rounded-full sv-btn bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  <Link to="/auth">
                    Import your business profile
                    <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
      <ScallopBottom />
    </>
  );
}

/* ------------------------------------------------------------------ */

const PERMISSION_ROWS: { action: string; detail: string; level: PermissionLevel }[] = [
  {
    action: "Answer customer questions",
    detail: "Uses business profile, FAQs & store policies",
    level: "allowed",
  },
  {
    action: "Check product stock",
    detail: "Reads live stock & variant availability",
    level: "allowed",
  },
  {
    action: "Generate quotes",
    detail: "Calculates line items from your catalog prices",
    level: "allowed",
  },
  {
    action: "Create orders",
    detail: "Collects delivery details & order notes",
    level: "allowed",
  },
  {
    action: "Confirm payments",
    detail: "Waits for verified payment confirmation",
    level: "verification",
  },
  {
    action: "Promises about delivery",
    detail: "Only quotes verified dispatch rules",
    level: "verified_only",
  },
  {
    action: "Issue refunds",
    detail: "Pauses automation and asks a teammate",
    level: "human_approval",
  },
];

const LEVEL_BADGE_STYLE: Record<PermissionLevel, string> = {
  allowed: "bg-primary text-primary-foreground border-primary",
  verified_only: "bg-secondary text-foreground border-border",
  verification: "bg-secondary text-foreground border-border",
  human_approval: "bg-background text-foreground border-border",
  blocked: "bg-secondary text-foreground border-border",
};

type WorkflowTab = "permissions" | "hours" | "followups";

export function GuardrailsAndHoursSection() {
  const [tab, setTab] = useState<WorkflowTab>("permissions");

  return (
    <>
      <ScallopTop />
      <section id="workflows" className="bg-sv-lav py-16 sm:py-22">
        <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
          <div className="grid items-start gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
            <div>
              <SectionBadge>Permissions & Automation</SectionBadge>
              <h2 className="mt-4 sv-h2 text-foreground">
                Clear Boundaries on <span className="sv-grad">Every Action</span>
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
                Decide once what relay may answer autonomously and what requires human approval. Set
                your store working hours, escalation keywords, team round-robin routing, and gentle
                quiet-lead follow-ups.
              </p>

              {/* Interactive inspection selector */}
              <div className="mt-7 grid gap-2.5">
                {(
                  [
                    {
                      key: "permissions",
                      icon: Lock,
                      title: "7 Action Permissions",
                      subtitle: "Allow, require verification, hold for approval, or block",
                    },
                    {
                      key: "hours",
                      icon: Clock3,
                      title: "Working Hours & Escalation",
                      subtitle: "Auto holding messages after hours + watch-word handoffs",
                    },
                    {
                      key: "followups",
                      icon: MessageSquareText,
                      title: "Hourly Quiet Follow-up Sweep",
                      subtitle: "Re-engages quiet inquiries once; cancels if you reply first",
                    },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setTab(item.key)}
                      className={cn(
                        "flex cursor-pointer items-start gap-3.5 rounded-2xl border p-4 text-left transition-all",
                        active
                          ? "border-primary bg-card shadow-[var(--shadow-soft)]"
                          : "border-border/80 bg-background/70 hover:border-primary/40",
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-9 shrink-0 place-items-center rounded-xl",
                          active
                            ? "bg-primary text-primary-foreground"
                            : "bg-secondary text-foreground",
                        )}
                      >
                        <Icon className="size-4" />
                      </span>
                      <span>
                        <span className="block font-display text-sm font-bold text-foreground">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {item.subtitle}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-7">
                <Button asChild variant="outline" className="h-10 rounded-full px-5 font-semibold">
                  <Link to="/security">
                    Read the security model
                    <ArrowRight className="ml-1.5 size-4" />
                  </Link>
                </Button>
              </div>
            </div>

            {/* Right interactive card view */}
            <div className="rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-lift)] sm:p-6">
              {tab === "permissions" && (
                <div className="rise">
                  <div className="flex items-center justify-between border-b border-border pb-4">
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        Default Account Permissions
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Enforced before any AI reply is sent
                      </p>
                    </div>
                    <span className="rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold text-foreground">
                      7 rules active
                    </span>
                  </div>
                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {PERMISSION_ROWS.map((row) => (
                      <div
                        key={row.action}
                        className="flex flex-col justify-between gap-2.5 rounded-2xl border border-border/80 bg-secondary/45 p-3.5"
                      >
                        <div>
                          <p className="text-[13.5px] font-semibold text-foreground">
                            {row.action}
                          </p>
                          <p className="mt-0.5 text-[11.5px] leading-snug text-muted-foreground">
                            {row.detail}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "inline-flex w-fit items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold",
                            LEVEL_BADGE_STYLE[row.level],
                          )}
                        >
                          {row.level === "human_approval" && <Clock3 className="size-3" />}
                          {PERMISSION_INFO[row.level].short}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === "hours" && (
                <div className="rise grid gap-4">
                  <div className="flex items-center justify-between border-b border-border pb-4">
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        Working Hours & Smart Escalation
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Automatic holding replies outside open hours
                      </p>
                    </div>
                    <span className="rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold text-foreground">
                      America/New_York
                    </span>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-border bg-secondary/45 p-4">
                      <p className="text-xs font-semibold text-muted-foreground">Business Hours</p>
                      <p className="mt-1.5 font-mono text-base font-bold text-foreground">
                        Mon – Sat · 08:30 – 18:00
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                        Outside hours, AI pauses and replies with your holding message: “Thanks for
                        messaging! We reopen at 8:30 am.”
                      </p>
                    </div>
                    <div className="rounded-2xl border border-border bg-secondary/45 p-4">
                      <p className="text-xs font-semibold text-muted-foreground">
                        Watch-Words & Sentiment
                      </p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {["refund", "complaint", "cancel", "lawyer", "manager"].map((word) => (
                          <span
                            key={word}
                            className="rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] font-medium text-foreground"
                          >
                            {word}
                          </span>
                        ))}
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                        Triggers immediate AI pause and assigns an available teammate round-robin.
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-secondary/60 p-4 text-xs text-foreground">
                    <span className="font-semibold text-foreground">Loop protection:</span> After 4
                    consecutive unanswered AI replies (`maxAiReplies: 4`), relay stops replying
                    automatically and marks the chat Waiting for human.
                  </div>
                </div>
              )}

              {tab === "followups" && (
                <div className="rise grid gap-4">
                  <div className="flex items-center justify-between border-b border-border pb-4">
                    <div>
                      <p className="text-sm font-bold text-foreground">
                        Quiet Lead Follow-up Sweep
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Runs hourly inside your working hours—never after dark
                      </p>
                    </div>
                    <span className="rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold text-foreground">
                      20 msg/min cap
                    </span>
                  </div>

                  <div className="grid gap-3">
                    <div className="flex items-start gap-3 rounded-2xl border border-border bg-secondary/45 p-4">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Only follows up on mid-conversation quotes & inquiries
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          Wait a configurable delay (for example 24 hours) after a customer goes
                          quiet before sending one polite nudge.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 rounded-2xl border border-border bg-secondary/45 p-4">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Automatically cancelled if you or the customer reply first
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          Zero double-messages and zero bulk broadcast lists. Resolved or
                          human-owned chats are skipped automatically.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
      <ScallopBottom />
    </>
  );
}

/* ------------------------------------------------------------------ */

const METRICS = [
  { value: "2 min", label: "QR device link setup" },
  { value: "3 modes", label: "Copilot, Hybrid & Autonomous" },
  { value: "20 / min", label: "Safe WhatsApp rate cap" },
  { value: "6 MB", label: "Voice notes, photos & PDFs" },
];

const STORIES = [
  {
    quote:
      "We used to lose late-evening sofa inquiries before morning. Now relay answers stock and weekend delivery questions in Copilot or Hybrid mode, and hands refund requests straight to Sam.",
    author: "Claire Bennett",
    role: "Showroom Lead · Oak & Linen Interiors",
  },
  {
    quote:
      "Importing our catalog URL saved hours of training. It quotes exact prices from our store table and pauses immediately whenever someone asks for a custom discount.",
    author: "David Chen",
    role: "Founder · Hardware Direct",
  },
  {
    quote:
      "Having AI summaries, sentiment, and our existing WhatsApp number inside one shared team web inbox means three staff can work from one line without handing over one phone.",
    author: "Aisha Hassan",
    role: "Operations Manager · Coast Apothecary",
  },
];

export function TestimonialsAndMetricsSection() {
  return (
    <section className="bg-background py-16 sm:py-22">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
          <div>
            <SectionBadge>Why Teams Switch</SectionBadge>
            <h2 className="mt-4 sv-h2 text-foreground">
              Built for High-Trust <span className="sv-grad">WhatsApp Teams</span>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              Give every customer fast, accurate replies without sacrificing control over your
              number, pricing promises, or escalation tone.
            </p>

            <div className="mt-8 grid grid-cols-2 gap-4">
              {METRICS.map((m) => (
                <div key={m.label} className="rounded-2xl border border-border bg-secondary/50 p-4">
                  <p className="sv-grad w-fit text-[1.7rem] font-bold tracking-tight">{m.value}</p>
                  <p className="mt-1 text-xs font-medium text-muted-foreground">{m.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4">
            {STORIES.map((story) => (
              <div
                key={story.author}
                className="rounded-3xl border border-border bg-card p-6 shadow-[var(--shadow-lift)]"
              >
                <div className="flex items-center gap-1 text-sv-sun">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="size-3.5 fill-current" />
                  ))}
                </div>
                <p className="mt-3 text-[14.5px] leading-relaxed text-foreground">
                  “{story.quote}”
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-xs">
                  <span className="font-semibold text-foreground">{story.author}</span>
                  <span className="text-muted-foreground">{story.role}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
