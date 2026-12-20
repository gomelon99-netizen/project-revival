import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  Clock3,
  Globe,
  MessageSquareText,
  QrCode,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";

import handoffIcon from "@/assets/images/feature-handoff.webp.asset.json";
import knowledgeIcon from "@/assets/images/feature-knowledge.webp.asset.json";
import mediaIcon from "@/assets/images/feature-media.webp.asset.json";
import modesIcon from "@/assets/images/feature-modes.webp.asset.json";
import permissionsIcon from "@/assets/images/feature-permissions.webp.asset.json";
import { Button } from "@/components/ui/button";
import { PERMISSION_INFO, type PermissionLevel } from "@/lib/agent/types";
import { cn } from "@/lib/utils";

export const FEATURE_ICONS = {
  knowledge: knowledgeIcon.url,
  modes: modesIcon.url,
  permissions: permissionsIcon.url,
  handoff: handoffIcon.url,
  media: mediaIcon.url,
};

/** Small tinted label that sits above a section heading. */
export function SectionBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md bg-sv-violet/10 px-3 py-1 text-[13px] font-medium text-primary">
      {children}
    </span>
  );
}

/** Rippled edge that closes a lavender band; it takes the colour of the band below. */
export function WaveEdge({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={cn("block h-3.5 w-full text-background", className)}>
      <defs>
        <pattern id="sv-wave-edge" width="44" height="14" patternUnits="userSpaceOnUse">
          <path d="M0 7 Q11 -1 22 7 T44 7 V14 H0 Z" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="14" fill="url(#sv-wave-edge)" />
    </svg>
  );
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
    <section className="bg-sv-lav pt-12 sm:pt-16">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <p className="text-center text-[17px] font-bold leading-snug text-foreground">
          <span className="text-primary">Built around your existing WhatsApp number</span> and
          business rules
        </p>

        <div className="mt-9 grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
          {STACK_MARKS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex min-w-0 items-center justify-center gap-2 text-[14px] font-bold tracking-tight text-foreground/40"
              >
                <Icon className="size-5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </div>
            );
          })}
        </div>

        <hr className="mt-12 border-sv-lav-deep sm:mt-16" />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const AWESOME_FEATURES = [
  {
    image: FEATURE_ICONS.knowledge,
    title: "Website & Catalog Brain",
    text: "Import your store website URL or enter stock, variants, prices, branches, and policies.",
  },
  {
    image: FEATURE_ICONS.modes,
    title: "3 Operating Modes",
    text: "Switch cleanly between Copilot drafts, balanced Hybrid, or full Autonomous per chat.",
  },
  {
    image: FEATURE_ICONS.permissions,
    title: "7 Action Permissions",
    text: "Lock down refunds, payment confirms, and delivery dates behind human approval.",
  },
  {
    image: FEATURE_ICONS.handoff,
    title: "Smart Team Escalation",
    text: "Auto-pause on upset tone or keywords like refund and route chats round-robin.",
  },
  {
    image: FEATURE_ICONS.media,
    title: "Voice, Photos & PDFs",
    text: "Receive and send images, voice notes, and PDF quotes up to 6 MB with read ticks.",
  },
];

export function AwesomeFeaturesSection() {
  return (
    <section id="features" className="relative overflow-hidden bg-sv-lav pt-16 sm:pt-20">
      <svg
        aria-hidden="true"
        viewBox="0 0 1000 500"
        fill="none"
        className="pointer-events-none absolute bottom-0 left-1/2 hidden w-[62rem] -translate-x-1/2 lg:block"
      >
        {[150, 290, 430].map((r) => (
          <circle
            key={r}
            cx="500"
            cy="500"
            r={r}
            className="stroke-sv-violet/30"
            strokeDasharray="2 7"
            strokeLinecap="round"
          />
        ))}
      </svg>

      <div className="relative mx-auto w-full max-w-6xl px-5 pb-20 sm:px-8 sm:pb-24">
        <div className="mx-auto max-w-xl text-center">
          <SectionBadge>Features</SectionBadge>
          <h2 className="sv-h2 mt-4 text-foreground">
            Built for <span className="sv-grad">Real Customer Care</span>
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            More than a device bridge—relay combines an AI support brain, strict guardrails, and a
            shared team inbox on one number.
          </p>
        </div>

        <div className="mt-14 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
          {AWESOME_FEATURES.map((feat) => (
            <div key={feat.title} className="group flex flex-col items-center text-center">
              <img
                src={feat.image}
                alt=""
                width={360}
                height={360}
                loading="lazy"
                decoding="async"
                className="size-[6.5rem] rounded-full object-cover shadow-[0_24px_34px_-20px_var(--sv-plum)] transition-transform duration-300 group-hover:-translate-y-1.5"
              />
              <h3 className="mt-6 text-[15.5px] font-bold leading-snug text-foreground">
                {feat.title}
              </h3>
              <p className="mt-2 max-w-[15rem] text-[13.5px] leading-relaxed text-muted-foreground">
                {feat.text}
              </p>
            </div>
          ))}
        </div>
      </div>

      <WaveEdge className="relative" />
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

const KNOWLEDGE_STATS = [
  { value: "24", label: "Products" },
  { value: "2", label: "Branches" },
  { value: "12", label: "Policies & FAQs" },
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
    <section id="knowledge" className="relative overflow-hidden bg-background py-20 sm:py-28">
      {/* Contour lines behind the device */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 600"
        fill="none"
        className="pointer-events-none absolute -left-40 top-1/2 hidden w-[44rem] -translate-y-1/2 lg:block"
      >
        {[80, 120, 160, 200, 240, 280].map((r, i) => (
          <ellipse
            key={r}
            cx="300"
            cy="300"
            rx={r}
            ry={r * 0.78}
            transform={`rotate(${-18 + i * 5} 300 300)`}
            className="stroke-sv-lav-deep"
          />
        ))}
      </svg>

      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-14 lg:grid-cols-[1.02fr_0.98fr] lg:gap-20">
          {/* One device, one screen */}
          <div className="relative mx-auto w-full max-w-[31rem]">
            <span
              aria-hidden="true"
              className="absolute -bottom-5 left-[58%] size-4 rounded-full bg-sv-indigo"
            />
            <span
              aria-hidden="true"
              className="absolute -right-3 top-10 size-9 rounded-full bg-sv-coral/80"
            />
            <div className="relative rounded-[2rem] bg-sv-ink p-2.5 shadow-[0_44px_70px_-34px_var(--sv-ink)] sm:p-3 lg:-rotate-3">
              <div className="rounded-[1.4rem] bg-background p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex min-w-0 items-center gap-2 text-[13px] font-bold text-foreground">
                    <Globe className="size-4 shrink-0 text-primary" />
                    <span className="truncate">Business Website Importer</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-semibold text-primary">
                    <span className="size-1.5 rounded-full bg-primary" />
                    Synced
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 rounded-full bg-sv-lav px-4 py-2.5 text-xs">
                  <span className="truncate font-mono text-foreground">
                    https://oakandlinen.com
                  </span>
                  <span className="shrink-0 font-semibold text-foreground">24 items</span>
                </div>

                <dl className="mt-5 grid grid-cols-3 divide-x divide-border text-center">
                  {KNOWLEDGE_STATS.map((s) => (
                    <div key={s.label} className="px-2">
                      <dd className="text-[1.6rem] font-bold leading-none text-foreground">
                        {s.value}
                      </dd>
                      <dt className="mt-1.5 text-[11px] text-muted-foreground">{s.label}</dt>
                    </div>
                  ))}
                </dl>

                <div className="mt-6 border-t border-border pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-foreground">
                      Try agent voice tone
                    </span>
                    <div className="inline-flex gap-1 text-[11.5px]">
                      {(["Warm", "Professional", "Concise"] as const).map((tone) => (
                        <button
                          key={tone}
                          type="button"
                          onClick={() => setSelectedTone(tone)}
                          aria-pressed={selectedTone === tone}
                          className={cn(
                            "cursor-pointer rounded-full px-3 py-1 font-semibold transition-colors",
                            selectedTone === tone
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:text-primary",
                          )}
                        >
                          {tone}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="mt-3 min-h-[4.5rem] rounded-2xl rounded-tl-sm bg-sv-lav px-4 py-3 text-[13px] leading-relaxed text-foreground">
                    “{sampleReply}”
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div>
            <SectionBadge>Business Knowledge</SectionBadge>
            <h2 className="sv-h2 mt-4 text-foreground">
              Teach Your Agent Once, <span className="sv-grad">Answer Accurately</span>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              Every reply comes directly from your verified business profile—your catalog, delivery
              zones, branch hours, and tone guidelines. No invented discounts or guessed shipping
              dates.
            </p>

            <ul className="mt-7 grid gap-5">
              {KNOWLEDGE_BULLETS.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.title} className="flex items-start gap-3.5">
                    <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-accent text-primary">
                      <Icon className="size-4" />
                    </span>
                    <span>
                      <span className="block text-[15px] font-bold text-foreground">
                        {item.title}
                      </span>
                      <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                        {item.detail}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>

            <Button
              asChild
              size="lg"
              className="sv-btn mt-9 h-12 rounded-full bg-primary px-7 text-sm font-bold text-primary-foreground hover:bg-primary/90"
            >
              <Link to="/auth">Import your business profile</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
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

type WorkflowTab = "permissions" | "hours" | "followups";

const WORKFLOWS: {
  key: WorkflowTab;
  title: string;
  subtitle: string;
  panel: string;
  note: string;
  chip: string;
}[] = [
  {
    key: "permissions",
    title: "7 Action Permissions",
    subtitle: "Allow, require verification, hold for approval, or block",
    panel: "Default Account Permissions",
    note: "Enforced before any AI reply is sent",
    chip: "7 rules active",
  },
  {
    key: "hours",
    title: "Working Hours & Escalation",
    subtitle: "Auto holding messages after hours + watch-word handoffs",
    panel: "Working Hours & Smart Escalation",
    note: "Automatic holding replies outside open hours",
    chip: "America/New_York",
  },
  {
    key: "followups",
    title: "Hourly Quiet Follow-up Sweep",
    subtitle: "Re-engages quiet inquiries once; cancels if you reply first",
    panel: "Quiet Lead Follow-up Sweep",
    note: "Runs hourly inside your working hours—never after dark",
    chip: "20 msg/min cap",
  },
];

const NIGHT_LABEL = "text-[11px] font-semibold uppercase tracking-[0.08em] text-sv-violet";
const NIGHT_TEXT = "text-[12.5px] leading-relaxed text-primary-foreground/65";

export function GuardrailsAndHoursSection() {
  const [tab, setTab] = useState<WorkflowTab>("permissions");
  const current = WORKFLOWS.find((w) => w.key === tab) ?? WORKFLOWS[0]!;

  return (
    <section id="workflows" className="relative overflow-hidden bg-background py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-20">
          {/* Violet shape with the settings window sitting on it */}
          <div className="relative mx-auto w-full max-w-[34rem]">
            <svg
              aria-hidden="true"
              viewBox="0 0 560 520"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <defs>
                <linearGradient id="sv-blob-fill" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="var(--sv-violet)" />
                  <stop offset="1" stopColor="var(--sv-plum)" />
                </linearGradient>
              </defs>
              <path
                d="M34,214 C10,96 120,10 262,8 C392,6 430,58 492,132 C566,220 566,372 482,446 C400,518 262,514 168,478 C92,448 54,330 34,214 Z"
                fill="url(#sv-blob-fill)"
              />
            </svg>
            <span
              aria-hidden="true"
              className="absolute left-2 top-4 size-4 rounded-full bg-sv-indigo"
            />
            <span
              aria-hidden="true"
              className="absolute -bottom-3 left-[14%] size-10 rounded-full border border-sv-lav-deep"
            />

            <div className="relative px-5 py-10 sm:px-9 sm:py-14">
              <div
                key={tab}
                className="rise rounded-2xl bg-sv-ink p-5 text-primary-foreground shadow-[0_40px_60px_-30px_var(--sv-ink)] sm:p-6"
              >
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="size-2.5 rounded-full bg-sv-coral" />
                  <span className="size-2.5 rounded-full bg-sv-sun" />
                  <span className="size-2.5 rounded-full bg-sv-violet" />
                </div>
                <div className="mt-4 flex flex-wrap items-end justify-between gap-2 border-b border-primary-foreground/10 pb-4">
                  <div>
                    <p className="text-[14px] font-bold">{current.panel}</p>
                    <p className="mt-0.5 text-[11.5px] text-primary-foreground/55">
                      {current.note}
                    </p>
                  </div>
                  <span className="rounded-full bg-primary-foreground/10 px-2.5 py-1 text-[10.5px] font-semibold">
                    {current.chip}
                  </span>
                </div>

                {tab === "permissions" && (
                  <ul className="divide-y divide-primary-foreground/10">
                    {PERMISSION_ROWS.map((row) => (
                      <li
                        key={row.action}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-semibold">
                            {row.action}
                          </span>
                          <span className="block truncate text-[11px] text-primary-foreground/50">
                            {row.detail}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "inline-flex shrink-0 items-center gap-1.5 text-[11px] font-semibold",
                            row.level === "allowed"
                              ? "text-sv-violet"
                              : row.level === "human_approval"
                                ? "text-sv-coral"
                                : "text-sv-sun",
                          )}
                        >
                          <span className="size-1.5 rounded-full bg-current" />
                          {PERMISSION_INFO[row.level].short}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {tab === "hours" && (
                  <div className="divide-y divide-primary-foreground/10">
                    <div className="py-4">
                      <p className={NIGHT_LABEL}>Business Hours</p>
                      <p className="mt-1.5 font-mono text-[15px] font-bold">
                        Mon – Sat · 08:30 – 18:00
                      </p>
                      <p className={cn(NIGHT_TEXT, "mt-1.5")}>
                        Outside hours, AI pauses and replies with your holding message: “Thanks for
                        messaging! We reopen at 8:30 am.”
                      </p>
                    </div>
                    <div className="py-4">
                      <p className={NIGHT_LABEL}>Watch-Words & Sentiment</p>
                      <p className="mt-2 flex flex-wrap gap-1.5">
                        {["refund", "complaint", "cancel", "lawyer", "manager"].map((word) => (
                          <span
                            key={word}
                            className="rounded-md bg-primary-foreground/10 px-2 py-0.5 font-mono text-[11px]"
                          >
                            {word}
                          </span>
                        ))}
                      </p>
                      <p className={cn(NIGHT_TEXT, "mt-2")}>
                        Triggers immediate AI pause and assigns an available teammate round-robin.
                      </p>
                    </div>
                    <p className={cn(NIGHT_TEXT, "pt-4")}>
                      <span className="font-semibold text-primary-foreground">
                        Loop protection:
                      </span>{" "}
                      After 4 consecutive unanswered AI replies, relay stops replying automatically
                      and marks the chat Waiting for human.
                    </p>
                  </div>
                )}

                {tab === "followups" && (
                  <ul className="divide-y divide-primary-foreground/10">
                    <li className="flex items-start gap-3 py-4">
                      <Check className="mt-0.5 size-4 shrink-0 text-sv-violet" />
                      <span>
                        <span className="block text-[13px] font-semibold">
                          Only follows up on mid-conversation quotes & inquiries
                        </span>
                        <span className={cn(NIGHT_TEXT, "mt-1 block")}>
                          Wait a configurable delay (for example 24 hours) after a customer goes
                          quiet before sending one polite nudge.
                        </span>
                      </span>
                    </li>
                    <li className="flex items-start gap-3 pt-4">
                      <Check className="mt-0.5 size-4 shrink-0 text-sv-violet" />
                      <span>
                        <span className="block text-[13px] font-semibold">
                          Automatically cancelled if you or the customer reply first
                        </span>
                        <span className={cn(NIGHT_TEXT, "mt-1 block")}>
                          Zero double-messages and zero bulk broadcast lists. Resolved or
                          human-owned chats are skipped automatically.
                        </span>
                      </span>
                    </li>
                  </ul>
                )}
              </div>
            </div>
          </div>

          <div>
            <SectionBadge>Permissions & Automation</SectionBadge>
            <h2 className="sv-h2 mt-4 text-foreground">
              Clear Boundaries on <span className="sv-grad">Every Action</span>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              Decide once what relay may answer autonomously and what requires human approval. Set
              your store working hours, escalation keywords, team round-robin routing, and gentle
              quiet-lead follow-ups.
            </p>

            <ul className="mt-7 grid gap-1">
              {WORKFLOWS.map((item) => {
                const active = tab === item.key;
                return (
                  <li key={item.key}>
                    <button
                      type="button"
                      onClick={() => setTab(item.key)}
                      aria-pressed={active}
                      className="group flex w-full cursor-pointer items-start gap-3.5 py-2 text-left"
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-[0.55rem] size-1.5 shrink-0 rounded-full transition-colors",
                          active ? "bg-primary" : "bg-sv-lav-deep group-hover:bg-sv-violet",
                        )}
                      />
                      <span>
                        <span
                          className={cn(
                            "block text-[15px] font-bold transition-colors",
                            active
                              ? "text-foreground"
                              : "text-foreground/45 group-hover:text-foreground/80",
                          )}
                        >
                          {item.title}
                        </span>
                        <span
                          className={cn(
                            "mt-0.5 block text-[13px] leading-relaxed transition-colors",
                            active ? "text-muted-foreground" : "text-muted-foreground/60",
                          )}
                        >
                          {item.subtitle}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>

            <Button
              asChild
              size="lg"
              className="sv-btn mt-8 h-12 rounded-full bg-primary px-7 text-sm font-bold text-primary-foreground hover:bg-primary/90"
            >
              <Link to="/security">Read the security model</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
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
    initials: "CB",
    tint: "bg-linear-to-br from-sv-coral to-sv-orchid",
  },
  {
    quote:
      "Importing our catalog URL saved hours of training. It quotes exact prices from our store table and pauses immediately whenever someone asks for a custom discount.",
    author: "David Chen",
    role: "Founder · Hardware Direct",
    initials: "DC",
    tint: "bg-linear-to-br from-sv-violet to-sv-plum",
  },
  {
    quote:
      "Having AI summaries, sentiment, and our existing WhatsApp number inside one shared team web inbox means three staff can work from one line without handing over one phone.",
    author: "Aisha Hassan",
    role: "Operations Manager · Coast Apothecary",
    initials: "AH",
    tint: "bg-linear-to-br from-sv-sun to-sv-coral",
  },
];

export function TestimonialsAndMetricsSection() {
  return (
    <section className="relative -mt-10 overflow-hidden rounded-t-[2.5rem] bg-background py-20 sm:py-28">
      {/* Faint globe behind the quotes */}
      <svg
        aria-hidden="true"
        viewBox="0 0 600 600"
        fill="none"
        className="pointer-events-none absolute right-[-6rem] top-1/2 hidden w-[40rem] -translate-y-1/2 lg:block"
      >
        <circle cx="300" cy="300" r="280" className="stroke-sv-lav-deep" />
        {[60, 130, 200, 280].map((rx) => (
          <ellipse key={rx} cx="300" cy="300" rx={rx} ry="280" className="stroke-sv-lav-deep" />
        ))}
        {[-190, -95, 0, 95, 190].map((y) => (
          <line
            key={y}
            x1={300 - Math.sqrt(280 * 280 - y * y)}
            x2={300 + Math.sqrt(280 * 280 - y * y)}
            y1={300 + y}
            y2={300 + y}
            className="stroke-sv-lav-deep"
          />
        ))}
      </svg>

      <div className="relative mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16">
          <div>
            <SectionBadge>Why Teams Switch</SectionBadge>
            <h2 className="sv-h2 mt-4 text-foreground">
              Built for High-Trust <span className="sv-grad">WhatsApp Teams</span>
            </h2>
            <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
              Give every customer fast, accurate replies without sacrificing control over your
              number, pricing promises, or escalation tone.
            </p>

            <dl className="mt-9 grid grid-cols-2 gap-y-8">
              {METRICS.map((m, i) => (
                <div
                  key={m.label}
                  className={cn("pr-4", i % 2 === 1 && "border-l border-border pl-7")}
                >
                  <dd className="text-[1.75rem] font-bold leading-none text-primary">{m.value}</dd>
                  <dt className="mt-2 text-[13px] leading-snug text-muted-foreground">
                    {m.label}
                  </dt>
                </div>
              ))}
            </dl>

            <Button
              asChild
              size="lg"
              className="sv-btn mt-10 h-12 rounded-full bg-primary px-7 text-sm font-bold text-primary-foreground hover:bg-primary/90"
            >
              <Link to="/auth">
                Open your inbox
                <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
          </div>

          <div className="grid gap-5">
            {STORIES.map((story, i) => (
              <figure
                key={story.author}
                className={cn(
                  "flex items-start gap-4 rounded-2xl bg-card p-5 shadow-[0_26px_60px_-30px_var(--sv-plum)] sm:gap-5 sm:p-6",
                  i === 1 ? "lg:ml-12" : "lg:mr-12",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-14 shrink-0 place-items-center rounded-full text-[15px] font-bold text-primary-foreground sm:size-16",
                    story.tint,
                  )}
                >
                  {story.initials}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-0.5 text-sv-sun" aria-hidden="true">
                    {Array.from({ length: 5 }).map((_, n) => (
                      <Star key={n} className="size-3.5 fill-current" />
                    ))}
                  </div>
                  <blockquote className="mt-2 text-[14.5px] font-semibold leading-relaxed text-foreground">
                    “{story.quote}”
                  </blockquote>
                  <figcaption className="mt-3 text-[12px] text-muted-foreground">
                    <span className="font-bold uppercase tracking-[0.04em] text-foreground">
                      {story.author}
                    </span>{" "}
                    / {story.role}
                  </figcaption>
                </div>
              </figure>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
