import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, Clock3, KeyRound, Layers, ShieldCheck, Users } from "lucide-react";
import { useEffect, useState } from "react";

import { DayDivider, Incoming, Outgoing, PhoneFrame, Typing } from "@/components/marketing/chat";
import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { InboxMock } from "@/components/marketing/inbox-mock";
import { ModePhone } from "@/components/marketing/mode-preview";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { MODES, PERMISSION_INFO, type AgentMode, type PermissionLevel } from "@/lib/agent/types";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "relay — your WhatsApp inbox, answered with care" },
      {
        name: "description",
        content:
          "Stop losing customers to an unattended WhatsApp inbox. relay brings your existing WhatsApp into a shared inbox, handles routine questions and puts sensitive decisions in your hands.",
      },
      { property: "og:title", content: "relay — your WhatsApp inbox, answered with care" },
      {
        property: "og:description",
        content:
          "Stop losing customers to an unattended WhatsApp inbox. relay handles routine replies and brings the conversations that need you to the front.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const MODE_CAPTION: Record<AgentMode, string> = {
  copilot: "Nothing is sent until you tap Use. You can edit the wording first.",
  hybrid: "Routine replies go out automatically. Anything sensitive waits for you.",
  autonomous: "relay answers and sends within the permissions you set.",
};

const HEADING =
  "text-[2.1rem] leading-[1.1] tracking-[-0.03em] font-medium text-foreground sm:text-[2.9rem]";
const LEAD = "text-[16px] leading-relaxed text-muted-foreground sm:text-[17px]";

function Hero() {
  const delays = [200, 700, 1500, 1800, 2300];

  return (
    <section className="border-b border-border">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 pb-16 pt-14 sm:px-8 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:pb-24">
        <div className="rise">
          <p className="text-sm font-medium text-primary">For businesses that sell through WhatsApp</p>
          <h1 className={cn(HEADING, "mt-4 max-w-[35rem]")}>Stop losing customers in your WhatsApp inbox.</h1>
          <p className={cn(LEAD, "mt-5 max-w-[32rem]")}>
            Messages arrive while you are serving customers, driving or asleep. relay keeps every
            conversation moving: it answers the repeat questions, remembers the context and brings
            anything important to you before it goes cold.
          </p>
          <div className="mt-6 grid max-w-[32rem] gap-2 text-sm text-muted-foreground sm:grid-cols-3 sm:gap-3">
            {[
              ["Missed enquiries", "answered"],
              ["Repeated questions", "handled"],
              ["Sensitive decisions", "escalated"],
            ].map(([pain, outcome]) => (
              <div key={pain} className="flex items-center gap-2 sm:block">
                <Check className="size-4 shrink-0 text-primary sm:mb-1.5" />
                <span>
                  <span className="text-foreground">{pain}</span> {outcome}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="h-11 rounded-full px-6">
              <Link to="/auth">
                Get your inbox under control <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 rounded-full px-6">
              <Link to="/how-it-works">How it works</Link>
            </Button>
          </div>
          <p className="mt-6 text-sm text-muted-foreground">
            Keep your existing number. Link it in about two minutes. Your phone keeps working as usual.
          </p>
        </div>

        <div className="flex flex-col items-center gap-5">
          <PhoneFrame title="Elena Morris" subtitle="online" initials="EM">
            <div className="seq flex flex-col gap-1.5">
              <div style={{ animationDelay: `${delays[0]}ms` }}>
                <DayDivider>Today</DayDivider>
              </div>
              <div style={{ animationDelay: `${delays[1]}ms` }}>
                <Incoming time="08:41">
                  Hi! Do you still have the 60cm tiles? I need about 40.
                </Incoming>
              </div>
              <div style={{ animationDelay: `${delays[2]}ms` }} className="pl-1">
                <Typing label="relay is drafting" />
              </div>
              <div style={{ animationDelay: `${delays[3]}ms` }}>
                <Outgoing time="08:41" tick="read">
                  Hi Elena, yes, 120 in stock at KSh 950 each. I can reserve 40 for you, collection
                  today or delivery tomorrow.
                </Outgoing>
              </div>
              <div style={{ animationDelay: `${delays[4]}ms` }}>
                <Incoming time="08:43">Delivery tomorrow please. Any discount?</Incoming>
              </div>
            </div>
          </PhoneFrame>

          <div className="card-soft w-full max-w-[19rem] p-4">
            <p className="text-xs font-medium text-primary">Waiting for you</p>
            <p className="mt-1.5 text-sm leading-relaxed text-foreground">
              Elena asked for a discount on a KSh 38,000 order. Discounts are set to “your
              approval”.
            </p>
            <div className="mt-3 flex gap-2">
              <span className="inline-flex h-8 items-center rounded-full bg-primary px-3.5 text-xs font-medium text-primary-foreground">
                Approve
              </span>
              <span className="inline-flex h-8 items-center rounded-full border border-border px-3.5 text-xs font-medium">
                Edit
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function Modes() {
  const [active, setActive] = useState<AgentMode>("hybrid");
  const mode = MODES.find((m) => m.key === active)!;
  const order: AgentMode[] = ["copilot", "hybrid", "autonomous"];

  return (
    <section id="modes" className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="max-w-2xl">
        <h2 className={HEADING}>Choose how much relay does.</h2>
        <p className={cn(LEAD, "mt-4")}>
          One AI agent, three ways to run it. Switch whenever you like, or set it differently for a
          single chat.
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Reply modes"
        className="mt-8 inline-flex rounded-full border border-border bg-muted p-1"
      >
        {order.map((key) => {
          const m = MODES.find((x) => x.key === key)!;
          const selected = key === active;
          return (
            <button
              key={key}
              role="tab"
              aria-selected={selected}
              onClick={() => setActive(key)}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-medium transition-colors",
                selected
                  ? "bg-background text-foreground shadow-[var(--shadow-soft)]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m.label}
            </button>
          );
        })}
      </div>

      <div className="mt-10 grid items-start gap-10 lg:grid-cols-[1fr_auto] lg:gap-16">
        <div key={active} className="rise max-w-lg">
          <p className="text-sm text-muted-foreground">{mode.tagline}</p>
          <p className="mt-2 text-lg leading-relaxed text-foreground">{mode.description}</p>
          <ul className="mt-6 grid gap-2.5">
            {mode.points.map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-[15px] text-muted-foreground">
                <Check className="mt-[0.2em] size-4 shrink-0 text-primary" /> {p}
              </li>
            ))}
          </ul>
          <p className="mt-6 border-t border-border pt-4 text-sm text-muted-foreground">
            {MODE_CAPTION[active]}
          </p>
        </div>
        <div key={`${active}-phone`} className="rise mx-auto lg:mx-0">
          <ModePhone mode={active} />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const INBOX_POINTS = [
  {
    title: "Photos, voice notes and documents",
    text: "Send and receive images, voice notes and files up to 6 MB, without leaving the chat.",
  },
  {
    title: "Delivery and read ticks",
    text: "See exactly what your customers see: sent, delivered and read.",
  },
  {
    title: "Summaries and hand-offs",
    text: "Every chat carries an AI summary, a tone reading and a handling label, so anyone can pick it up.",
  },
];

function Inbox() {
  return (
    <section id="inbox" className="border-y border-border bg-secondary/60">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="max-w-2xl">
          <h2 className={HEADING}>Your inbox, on the web.</h2>
          <p className={cn(LEAD, "mt-4")}>
            The conversation list, the chat itself and the context around it, on one screen. Works
            on a desktop, a tablet or a phone browser.
          </p>
        </div>
        <div className="mt-10">
          <InboxMock />
        </div>
        <div className="mt-10 grid gap-8 border-t border-border pt-8 md:grid-cols-3">
          {INBOX_POINTS.map((p) => (
            <div key={p.title}>
              <h3 className="text-base font-medium text-foreground">{p.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const PERMISSION_ROWS: { action: string; level: PermissionLevel }[] = [
  { action: "Answer customer questions", level: "allowed" },
  { action: "Check stock", level: "allowed" },
  { action: "Generate quotes", level: "allowed" },
  { action: "Create orders", level: "allowed" },
  { action: "Confirm payments", level: "verification" },
  { action: "Promises about delivery", level: "verified_only" },
  { action: "Issue refunds", level: "human_approval" },
];

const LEVEL_TONE: Record<PermissionLevel, string> = {
  allowed: "bg-accent text-accent-foreground",
  verified_only: "bg-secondary text-secondary-foreground",
  verification: "bg-secondary text-secondary-foreground",
  human_approval: "bg-clay/15 text-clay",
  blocked: "bg-muted text-muted-foreground",
};

const RULES = [
  {
    icon: Clock3,
    title: "Working hours",
    text: "Set your days and hours. Outside them, relay sends the holding message you wrote instead of answering.",
  },
  {
    icon: Users,
    title: "Escalation",
    text: "Keywords such as refund, complaint or lawyer, an upset customer, or four unanswered replies stop the AI and bring in a person.",
  },
  {
    icon: Layers,
    title: "Follow-ups",
    text: "If a chat goes quiet after relay’s reply, it can check in once, after a delay you choose. It never chases.",
  },
];

function Control() {
  return (
    <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="max-w-2xl">
        <h2 className={HEADING}>You stay in control.</h2>
        <p className={cn(LEAD, "mt-4")}>
          Each action the AI can take has a permission. Set them once for the account, then switch
          any single chat back to you when it matters.
        </p>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-soft)]">
          <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
            <span className="text-sm font-medium text-foreground">What the AI may do</span>
            <span className="text-xs text-muted-foreground">Account defaults</span>
          </div>
          <ul>
            {PERMISSION_ROWS.map((row) => (
              <li
                key={row.action}
                className="flex items-center justify-between gap-4 border-b border-border/70 px-5 py-3 last:border-b-0"
              >
                <span className="text-[14.5px] text-foreground">{row.action}</span>
                <span
                  className={cn(
                    "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium",
                    LEVEL_TONE[row.level],
                  )}
                >
                  {row.level === "human_approval" && <Clock3 className="size-3.5" />}
                  {PERMISSION_INFO[row.level].short}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-6">
          {RULES.map((r) => (
            <div key={r.title} className="flex gap-4">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground">
                <r.icon className="size-4" />
              </span>
              <div>
                <h3 className="text-base font-medium text-foreground">{r.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{r.text}</p>
              </div>
            </div>
          ))}
          <p className="border-t border-border pt-5 text-sm text-muted-foreground">
            Per chat, switch a conversation to <strong className="text-foreground">You</strong>,{" "}
            <strong className="text-foreground">AI</strong> or{" "}
            <strong className="text-foreground">Waiting for human</strong>, and add an instruction
            for that chat only.
          </p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const SECURITY = [
  {
    icon: KeyRound,
    title: "Your WhatsApp login is encrypted",
    text: "It is kept on the link service with AES-256-GCM, never in the database, never in your browser, never in logs.",
  },
  {
    icon: ShieldCheck,
    title: "Requests are signed and short-lived",
    text: "The app signs a one-hour ticket for you. The link service only accepts requests signed with a shared secret.",
  },
  {
    icon: Layers,
    title: "Your rows are your rows",
    text: "Database rules limit each account to its own conversations. Sending is capped at 20 messages a minute.",
  },
];

function Security() {
  return (
    <section className="border-t border-border bg-secondary/60">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <h2 className={HEADING}>Your chats are yours.</h2>
            <p className={cn(LEAD, "mt-4")}>
              relay holds a live connection to your WhatsApp, so it is built to protect it.
            </p>
          </div>
          <Button asChild variant="outline" className="h-10 shrink-0 rounded-full px-5">
            <Link to="/security">How we protect your data</Link>
          </Button>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {SECURITY.map((s) => (
            <div key={s.title} className="rounded-2xl border border-border bg-background p-6">
              <s.icon className="size-5 text-primary" />
              <h3 className="mt-4 text-base font-medium text-foreground">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const FAQ: FaqItem[] = [
  {
    q: "Do I need a new WhatsApp number?",
    a: "No. relay links to the number you already use, the same way WhatsApp Web does. Scan a code from WhatsApp → Linked devices and your chats appear in the inbox.",
  },
  {
    q: "Will my phone still work normally?",
    a: "Yes. Messages you send from the inbox show up on your phone and messages on your phone show up in relay. You can reply from either place, and switch the AI off for any chat.",
  },
  {
    q: "Is this an official WhatsApp product?",
    a: "No. relay uses WhatsApp’s standard linked-device technology, not the official WhatsApp Business API, and is not affiliated with Meta. You are responsible for following WhatsApp’s own terms. If WhatsApp signs relay out, you can relink with a new code.",
  },
  {
    q: "Who can read my chats?",
    a: "Only people with your relay login. Your database rules keep each account’s rows separate. To draft replies, the relevant messages are sent to our AI provider; the Privacy Policy explains exactly what is sent.",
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

function Faq() {
  return (
    <section id="faq" className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <h2 className={HEADING}>Questions</h2>
          <p className={cn(LEAD, "mt-4 max-w-sm")}>
            Something not covered? Write to us and a person will answer, usually within two working
            days.
          </p>
          <Button asChild variant="outline" className="mt-6 h-10 rounded-full px-5">
            <a href={`mailto:${SITE.email}`}>Ask a question</a>
          </Button>
        </div>
        <FaqList items={FAQ} />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function FinalCta() {
  return (
    <section className="border-t border-border bg-background">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="card-soft flex flex-col items-start gap-8 p-8 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <h2 className={HEADING}>Start with the number you already have.</h2>
            <p className={cn(LEAD, "mt-4")}>
              Create an account, scan the code, and your inbox is waiting. Start in Copilot and move
              up when you are ready.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg" className="h-11 rounded-full px-6">
              <Link to="/auth">
                Open your inbox <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 rounded-full px-6">
              <Link to="/how-it-works">Read how linking works</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function Index() {
  const navigate = useNavigate();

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
        <Hero />
        <Modes />
        <Inbox />
        <Control />
        <Security />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
