import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, Clock3 } from "lucide-react";
import { useEffect, useState } from "react";

import heroShopImg from "@/assets/images/hero_shop_operations_1797503502953.jpg";
import mobileLinkImg from "@/assets/images/mobile_storefront_link_1797503502716.jpg";
import teamHandoffImg from "@/assets/images/team_handoff_desk_1797503502021.jpg";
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
  "text-[1.85rem] font-semibold leading-[1.12] tracking-[-0.03em] text-foreground sm:text-[2.45rem]";
const LEAD = "text-[16px] leading-relaxed text-muted-foreground sm:text-[17px]";

function EditorialPhoto({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center rounded-xl border border-border bg-secondary p-8 text-center text-sm text-muted-foreground",
          className,
        )}
      >
        <span>{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn("rounded-xl border border-border object-cover", className)}
    />
  );
}

const HERO_FACTS = [
  { label: "Existing number", detail: "Keep your WhatsApp Business or personal number" },
  { label: "3 reply modes", detail: "Copilot, Hybrid, or Autonomous per account or chat" },
  { label: "20 msg / min cap", detail: "Built-in pacing with zero bulk broadcasts" },
  { label: "AES-256-GCM", detail: "Encrypted session keys kept out of the browser" },
];

function Hero() {
  return (
    <section className="border-b border-border bg-background">
      <div className="mx-auto w-full max-w-6xl px-5 pb-14 pt-12 sm:px-8 sm:pb-20 sm:pt-16">
        <div className="grid items-stretch gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
          <div className="flex flex-col justify-center">
            <p className="text-sm font-medium text-primary">
              Shared WhatsApp inbox · Existing phone number
            </p>
            <h1 className="mt-4 max-w-xl text-balance text-[2.35rem] font-semibold leading-[1.06] tracking-[-0.035em] text-foreground sm:text-[3.35rem]">
              Your business already lives on WhatsApp. Run it like a real inbox.
            </h1>
            <p className="mt-5 max-w-lg text-[16.5px] leading-relaxed text-muted-foreground sm:text-[17.5px]">
              relay connects your existing number to a shared web workspace. Answer stock and
              pricing questions from your product catalog, and hand refunds or edge cases straight
              to your team.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Button asChild size="lg" className="h-11 rounded-lg px-5 text-sm font-medium">
                <Link to="/auth">
                  Connect WhatsApp <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Link
                to="/how-it-works"
                className="text-sm font-medium text-foreground underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
              >
                See how linking works
              </Link>
            </div>
            <p className="mt-5 text-xs text-muted-foreground">
              Keep your phone number · Pair via QR code in two minutes · Disconnect anytime
            </p>
          </div>

          <div className="min-h-[18rem] lg:min-h-[26rem]">
            <EditorialPhoto
              src={heroShopImg}
              alt="Shop manager reviewing customer orders on a laptop at an oak counter"
              className="aspect-[16/10] w-full lg:aspect-auto lg:h-full"
            />
          </div>
        </div>

        <div className="mt-12 grid gap-6 border-t border-border pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {HERO_FACTS.map((fact) => (
            <div key={fact.label}>
              <p className="font-mono text-sm font-medium tabular-nums text-foreground">
                {fact.label}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{fact.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const INBOX_POINTS = [
  {
    title: "Photos, voice notes, and PDFs",
    text: "Send and listen to voice notes, inspect order photos, and share invoices up to 6 MB without switching devices.",
  },
  {
    title: "Live delivery and read ticks",
    text: "Track sent, delivered, and read state directly beside every customer message.",
  },
  {
    title: "Summaries and clean hand-offs",
    text: "Every conversation keeps an updated summary, tone reading, and owner so teammates pick up without scrolling back.",
  },
];

function Inbox() {
  return (
    <section id="inbox" className="border-b border-border bg-secondary">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="grid gap-6 md:grid-cols-[1fr_1fr] md:items-end">
          <h2 className={cn(HEADING, "text-balance")}>
            One inbox for your team, your catalog, and your rules.
          </h2>
          <p className={LEAD}>
            Click through the sample conversations below to see how Copilot drafts, keyword
            escalations, and automated stock answers sit side by side.
          </p>
        </div>

        <div className="mt-10">
          <InboxMock />
        </div>

        <div className="mt-10 grid gap-8 border-t border-border pt-8 md:grid-cols-3">
          {INBOX_POINTS.map((p) => (
            <div key={p.title}>
              <h3 className="text-base font-semibold text-foreground">{p.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{p.text}</p>
            </div>
          ))}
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
    <section id="modes" className="border-b border-border bg-background">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="max-w-2xl">
          <h2 className={cn(HEADING, "text-balance")}>Choose how much relay handles.</h2>
          <p className={cn(LEAD, "mt-3")}>
            One policy engine, three ways to run it. Switch modes across your account or override a
            single conversation whenever you need to step in.
          </p>
        </div>

        <div className="mt-10 grid items-start gap-12 lg:grid-cols-[1fr_auto] lg:gap-16">
          <div>
            <div
              role="tablist"
              aria-label="Reply modes"
              className="inline-flex rounded-lg border border-border bg-secondary p-1"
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
                      "whitespace-nowrap shrink-0 rounded-md px-4 py-2 text-sm font-medium transition-colors",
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

            <div key={active} className="rise mt-8 max-w-lg">
              <p className="text-sm font-medium text-primary">{mode.tagline}</p>
              <p className="mt-2 text-lg leading-relaxed text-foreground">{mode.description}</p>
              <ul className="mt-6 grid gap-2.5">
                {mode.points.map((p) => (
                  <li
                    key={p}
                    className="flex items-start gap-2.5 text-[15px] text-muted-foreground"
                  >
                    <Check className="mt-[0.2em] size-4 shrink-0 text-primary" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-6 border-t border-border pt-4 text-sm text-muted-foreground">
                {MODE_CAPTION[active]}
              </p>
            </div>
          </div>

          <div key={`${active}-phone`} className="rise mx-auto lg:mx-0">
            <ModePhone mode={active} />
          </div>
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

const LEVEL_TEXT_TONE: Record<PermissionLevel, string> = {
  allowed: "text-primary",
  verified_only: "text-foreground",
  verification: "text-foreground",
  human_approval: "text-clay",
  blocked: "text-destructive",
};

const RULES = [
  {
    n: "01.",
    title: "Working hours",
    text: "Set your open days and hours. Outside them, relay pauses automation and sends the holding message you wrote.",
  },
  {
    n: "02.",
    title: "Escalation triggers",
    text: "Keywords like refund, complaint, or lawyer, an upset tone, or four unanswered replies stop the agent and assign a person.",
  },
  {
    n: "03.",
    title: "Single quiet follow-up",
    text: "If an active inquiry goes quiet after relay replies, it can check in once after a delay you choose. Never more.",
  },
];

function Control() {
  return (
    <section className="border-b border-border bg-background">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <h2 className={cn(HEADING, "text-balance")}>Clear boundaries on every action.</h2>
            <p className={cn(LEAD, "mt-3")}>
              Set account-wide permissions once, then switch any individual thread to Human, AI, or
              Waiting for human whenever a conversation needs judgment.
            </p>

            <div className="mt-8 overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border bg-secondary px-5 py-3 text-xs font-medium text-muted-foreground">
                <span>Action</span>
                <span>Default policy</span>
              </div>
              <ul className="divide-y divide-border">
                {PERMISSION_ROWS.map((row) => (
                  <li
                    key={row.action}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm"
                  >
                    <span className="text-foreground">{row.action}</span>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 font-medium",
                        LEVEL_TEXT_TONE[row.level],
                      )}
                    >
                      {row.level === "human_approval" && <Clock3 className="size-3.5" />}
                      {PERMISSION_INFO[row.level].short}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-8">
            <EditorialPhoto
              src={teamHandoffImg}
              alt="Customer operations teammates reviewing conversations together at a desk"
              className="aspect-[4/3] w-full"
            />

            <div className="divide-y divide-border border-t border-border">
              {RULES.map((r) => (
                <div key={r.title} className="grid grid-cols-[2.25rem_1fr] gap-3 py-4">
                  <span className="font-mono text-xs tabular-nums text-muted-foreground pt-1">
                    {r.n}
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-foreground">{r.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{r.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const SECURITY_ITEMS = [
  {
    n: "01",
    title: "Encrypted WhatsApp credentials",
    text: "Your session keys are encrypted at rest on the link service with AES-256-GCM—never stored in the database, browser storage, or logs.",
  },
  {
    n: "02",
    title: "Short-lived signed tickets",
    text: "Browser sessions authenticate with one-hour HMAC-signed tickets. Ingest requests from the link service require a shared server secret.",
  },
  {
    n: "03",
    title: "Row-level workspace isolation",
    text: "Database row-level security restricts every read to the signed-in account, and outbound sending is capped at 20 messages per minute.",
  },
];

function Security() {
  return (
    <section className="border-b border-border bg-secondary">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div className="flex flex-col justify-between gap-8">
            <div>
              <h2 className={cn(HEADING, "text-balance")}>Built for a live WhatsApp connection.</h2>
              <p className={cn(LEAD, "mt-3")}>
                Because relay maintains an active device link, credentials, message ingestion, and
                outbound rate limits are isolated by design.
              </p>
              <div className="mt-6">
                <Button asChild variant="outline" className="h-10 rounded-lg px-4">
                  <Link to="/security">Read the security model</Link>
                </Button>
              </div>
            </div>

            <EditorialPhoto
              src={mobileLinkImg}
              alt="Business owner holding smartphone beside laptop on an oak desk"
              className="aspect-[4/3] w-full"
            />
          </div>

          <div className="divide-y divide-border border-y border-border self-center bg-background rounded-xl border-x px-6">
            {SECURITY_ITEMS.map((item) => (
              <div key={item.n} className="grid grid-cols-[2.25rem_1fr] gap-4 py-6">
                <span className="font-mono text-xs tabular-nums text-primary pt-1">{item.n}</span>
                <div>
                  <h3 className="text-base font-semibold text-foreground">{item.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    {item.text}
                  </p>
                </div>
              </div>
            ))}
          </div>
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

function Faq() {
  return (
    <section id="faq" className="border-b border-border bg-background">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.3fr] lg:gap-16">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <h2 className={HEADING}>Common questions</h2>
            <p className={cn(LEAD, "mt-3 max-w-sm")}>
              Something not covered? Write to us and a real person will answer, usually within two
              working days.
            </p>
            <Button asChild variant="outline" className="mt-6 h-10 rounded-lg px-4">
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

function FinalCta() {
  return (
    <section className="bg-secondary">
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
        <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
          <div className="max-w-xl">
            <h2 className={cn(HEADING, "text-balance")}>
              Start with the number your customers already have.
            </h2>
            <p className={cn(LEAD, "mt-3")}>
              Create an account, scan the QR code, and begin in Copilot mode so nothing goes out
              without your review.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg" className="h-11 rounded-lg px-5">
              <Link to="/auth">
                Open your inbox <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 rounded-lg px-5">
              <Link to="/how-it-works">How linking works</Link>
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
        <Inbox />
        <Modes />
        <Control />
        <Security />
        <Faq />
        <FinalCta />
      </main>
      <SiteFooter />
    </div>
  );
}
