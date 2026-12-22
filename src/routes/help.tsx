import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  Code2,
  Inbox,
  MessageSquareText,
  Search,
  ShieldCheck,
  ShoppingBag,
  Wrench,
  X,
} from "lucide-react";
import { useMemo, useState, type ComponentType } from "react";

import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { Reveal } from "@/components/marketing/scroll-reveal";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Help & FAQ — Relay Support Center" },
      {
        name: "description",
        content:
          "Find answers on linking your WhatsApp number, AI reply modes, shared inbox workflows, Commerce orders and bookings, REST API v1, webhooks, security, and troubleshooting.",
      },
      { property: "og:title", content: "Help & FAQ — Relay Support Center" },
      {
        property: "og:description",
        content:
          "Search every guide and FAQ for Relay: setup, Copilot/Hybrid/Autonomous modes, inbox handoffs, catalog sync, API v1, security, and fixes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HelpPage,
});

/* ------------------------------------------------------------------ */

type CategoryId =
  | "getting-started"
  | "ai-modes"
  | "inbox"
  | "commerce"
  | "developers"
  | "security"
  | "troubleshooting";

interface HelpCategory {
  id: CategoryId;
  title: string;
  accent: string;
  shortLabel: string;
  description: string;
  icon: ComponentType<{ className?: string }>;
  guideLink?: { to: "/how-it-works" | "/store" | "/developer" | "/security"; label: string };
  items: FaqItem[];
}

const HELP_CATEGORIES: HelpCategory[] = [
  {
    id: "getting-started",
    title: "Getting started &",
    accent: "WhatsApp linking",
    shortLabel: "Getting started",
    description:
      "Connect the WhatsApp number you already use, sync your conversations, and understand how Relay works alongside your phone.",
    icon: BookOpen,
    guideLink: { to: "/how-it-works", label: "Open linking guide" },
    items: [
      {
        q: "Do I need a new WhatsApp number or Meta Business API approval?",
        a: "No. Relay connects to the WhatsApp number you already use—personal or WhatsApp Business—just like WhatsApp Web. Scan a QR code inside Settings under Linked devices and your chats appear in the shared inbox without migrating numbers or waiting on Meta templates.",
      },
      {
        q: "How do I link my phone for the first time?",
        a: "Sign in to Relay, open Settings → WhatsApp connection, and wait for the live QR code to appear. On your phone, open WhatsApp → Settings (or the menu on Android) → Linked devices → Link a device, then scan the QR code on screen. Status updates live as soon as the link completes.",
      },
      {
        q: "Will WhatsApp keep working normally on my phone?",
        a: "Yes. You can continue replying directly from your phone or from Relay at any time, and both stay in sync. Replies you send from your phone show up in the Relay thread so your team and AI always see the latest context.",
      },
      {
        q: "How do I disconnect my number or stop using Relay?",
        a: "Open Settings and disconnect your WhatsApp session. That removes the saved encrypted session so Relay can no longer read or send messages on your line. You can also remove the linked device from WhatsApp on your phone. Your WhatsApp account and phone chat history remain untouched.",
      },
      {
        q: "Can I sign in with Google or email and password?",
        a: "Yes. Relay supports Google sign-in as well as email and password accounts with password recovery via the reset-password link.",
      },
      {
        q: "Does disconnecting delete my saved inbox history and catalog?",
        a: "No. Disconnecting ends the live WhatsApp link immediately while keeping your catalog, orders, settings, and existing conversation records in your account until you choose to remove them or contact support to delete your account data.",
      },
    ],
  },
  {
    id: "ai-modes",
    title: "AI agent &",
    accent: "reply modes",
    shortLabel: "AI & modes",
    description:
      "Choose how independent your AI assistant should be—from drafting suggestions only to replying automatically within strict permissions.",
    icon: MessageSquareText,
    items: [
      {
        q: "What is the difference between Copilot, Hybrid, and Autonomous mode?",
        a: "Copilot drafts suggested replies inside the thread, and nothing is sent until you review and click Use. Hybrid (the default) sends routine answers automatically—like prices, hours, and stock checks—while holding sensitive requests such as refunds or upset customers for your approval. Autonomous lets the AI handle conversations end-to-end inside the exact action permissions you allow.",
      },
      {
        q: "Can I change the reply mode for just one conversation?",
        a: "Yes. Every chat has its own handling override (Default, AI, AI assisted, Human, Waiting for human, or Resolved) plus optional per-chat AI instructions. Per-chat settings always override your account default.",
      },
      {
        q: "Can the AI promise refunds, cancellations, or custom discounts on its own?",
        a: "Not unless you explicitly permit it. Each action in your AI permissions matrix can be set to Allowed, Verified only, Human approval, or Blocked. By default, sensitive actions like refunds and custom discounts pause and surface an approval card in the chat.",
      },
      {
        q: "What happens outside my opening hours?",
        a: "Configure your working hours and time zone under AI agent settings. Outside those hours, Relay pauses regular automated replies and can send your custom away message instead so customers know when your team is back.",
      },
      {
        q: "What triggers automatic handoff to a human teammate?",
        a: "The agent escalates a chat whenever it detects an upset customer sentiment, hits a configured escalation keyword (such as 'refund', 'complaint', or 'speak to a manager'), encounters a blocked or approval-required action, or lacks confident knowledge to answer.",
      },
      {
        q: "How do follow-up nudges work?",
        a: "When enabled, Relay runs an hourly follow-up sweep that checks active conversations where a customer went quiet after receiving a response. It only nudges contacts who were already mid-conversation—never cold lists—and respects your working hours, mode, and handling state.",
      },
      {
        q: "How does the AI know my business tone, policies, and prices?",
        a: "Your AI personality, tone notes, knowledge base entries, FAQs, and live Commerce catalog (products, services, prices, and stock states) are automatically included when drafting replies. Updating a price or policy updates future answers right away.",
      },
      {
        q: "Could the AI accidentally answer the same incoming message twice?",
        a: "No. Every incoming WhatsApp message is claimed once inside the database with a unique index before the AI runs, and message ingestion itself is idempotent—so reconnects and history syncs never create duplicate replies.",
      },
    ],
  },
  {
    id: "inbox",
    title: "Shared inbox &",
    accent: "team handoff",
    shortLabel: "Inbox",
    description:
      "Work together on one WhatsApp line with clear ownership, contact details, summaries, and one-click takeover.",
    icon: Inbox,
    items: [
      {
        q: "How do I view a customer's contact details and controls inside a chat?",
        a: "Click the profile icon in the top header of an open chat thread. A right-side Contact Details panel slides open showing the contact's name, phone number, handling status, assignee, sentiment, thread summary, and per-chat AI instructions.",
      },
      {
        q: "Why does the left sidebar collapse when I open a conversation?",
        a: "On desktop, clicking a conversation automatically collapses the main navigation rail to give the chat list, message thread, and contact details panel maximum room. You can expand it anytime using the toggle icon next to the Relay mark.",
      },
      {
        q: "What do the different handling states mean?",
        a: "Default follows your account mode. AI lets the agent handle the thread. AI assisted keeps drafts and approvals ready for your team. Human pauses the AI completely so a teammate owns the chat. Waiting for human flags escalated threads needing attention. Follow-up pending tracks quiet threads scheduled for a nudge. Resolved marks completed conversations.",
      },
      {
        q: "How do approval and suggestion cards work inside the thread?",
        a: "In Copilot and Hybrid modes, AI drafts appear as interactive cards inside the chat thread rather than going straight to WhatsApp. You can edit the text, approve and send in one click, or dismiss the draft.",
      },
      {
        q: "Does taking over a chat also stop automated API sends?",
        a: "Yes. When a chat is marked Human or waiting for human takeover, calls to POST /api/v1/messages/send return HTTP 409 human_takeover_active so external automations respect your team's lock instead of talking over a teammate.",
      },
      {
        q: "Can teammates see thread summaries and sentiment at a glance?",
        a: "Yes. Relay stores an AI-generated summary and sentiment tag on active conversations so anyone picking up a handoff understands the full situation without rereading dozens of messages.",
      },
    ],
  },
  {
    id: "commerce",
    title: "Commerce, catalog &",
    accent: "bookings",
    shortLabel: "Commerce",
    description:
      "Track products or services, inventory, orders or bookings, payment states, and customers right beside your inbox.",
    icon: ShoppingBag,
    guideLink: { to: "/store", label: "Explore Commerce" },
    items: [
      {
        q: "Does Commerce support both physical product stores and service businesses?",
        a: "Yes. Relay adapts the labels and workflow to match how you sell—either Products, Stock, and Orders for retail and delivery businesses, or Services and Bookings for salons, clinics, studios, agencies, and repair teams.",
      },
      {
        q: "Does the AI quote prices and availability straight from my Commerce catalog?",
        a: "Yes. Every product, service, price, variant, and inventory status (In stock, Low stock, Out of stock, or Custom order) acts as the source of truth for your AI replies. Change a price once and both your dashboard and AI stay accurate.",
      },
      {
        q: "What fulfillment stages and payment states are tracked?",
        a: "Every order or booking moves through Pending, Confirmed, Preparing, Fulfilled, or Cancelled. Payment state is tracked separately as Unpaid, Verifying, Paid, or Refunded so nothing falls through the cracks between shifts.",
      },
      {
        q: "Do I have to create customer records manually?",
        a: "No. WhatsApp contacts from your inbox are automatically merged with your orders and bookings into one searchable Customers directory showing contact info and repeat order counts.",
      },
      {
        q: "Where do I open the Commerce dashboard?",
        a: "Sign in and select Commerce from the left sidebar, or click Open Commerce from the Commerce overview page.",
      },
    ],
  },
  {
    id: "developers",
    title: "Developers, API v1 &",
    accent: "webhooks",
    shortLabel: "Developers",
    description:
      "Connect websites, apps, and backend workflows to your linked WhatsApp line with scoped keys and signed webhooks.",
    icon: Code2,
    guideLink: { to: "/developer", label: "Read API docs" },
    items: [
      {
        q: "Should I ever call the Relay API from browser or frontend code?",
        a: "No. Always keep your API keys and webhook signing secrets on your backend (API routes, Edge Functions, or server workers). Never expose them in VITE_* or NEXT_PUBLIC_* client environment variables.",
      },
      {
        q: "How do I authenticate requests to /api/v1?",
        a: "Create a scoped API key inside Developers → API Keys and pass it as either Authorization: Bearer <KEY> or x-api-key: <KEY>. Restrict each key to only the exact scopes and phone numbers it needs (for example messages.send, messages.media.send, messages.read, contacts.read, contacts.write, conversations.read, or ai.invoke).",
      },
      {
        q: "How do I avoid sending duplicate messages when retrying a request?",
        a: "Pass a unique Idempotency-Key header (up to 128 characters) on POST send requests. Retrying with the same key returns the cached response with Idempotency-Replayed: true instead of sending the WhatsApp message twice.",
      },
      {
        q: "Which media types and file sizes does the API support?",
        a: "On connected WhatsApp numbers, POST /api/v1/messages/media supports image, audio, and document files up to 5 MB via public HTTPS media_url or base64 data with mime_type. Video returns HTTP 400 unsupported_media_type.",
      },
      {
        q: "Which webhook events are delivered and how do I verify them?",
        a: "Relay dispatches message.received, message.sent, message.delivered, message.read, message.failed, whatsapp.connected, whatsapp.disconnected, ai.response.generated, and ai.escalation. Verify the HMAC-SHA256 signature in X-CC-Signature using your raw request body and X-CC-Timestamp (reject timestamps older than 5 minutes), and deduplicate using X-CC-Event-Id.",
      },
      {
        q: "What happens if my webhook endpoint times out or returns an error?",
        a: "Your endpoint must respond with any HTTP 2xx status within 10 seconds. Failed deliveries automatically retry with backoff at 1 minute, 5 minutes, 15 minutes, 1 hour, and 6 hours.",
      },
      {
        q: "What are the built-in AI coding prompts inside the Developers portal?",
        a: "Open Developers → AI Prompts to copy ready-made, detailed integration specs tailored for Cursor, Lovable, Bolt, Antigravity, Claude Code, and v0 / Replit—including complete API v1 payloads, error handling, retry rules, and HMAC verification code.",
      },
    ],
  },
  {
    id: "security",
    title: "Security, privacy &",
    accent: "limits",
    shortLabel: "Security",
    description:
      "How Relay protects your WhatsApp session credentials, keeps customer data isolated per account, and prevents spam.",
    icon: ShieldCheck,
    guideLink: { to: "/security", label: "Read security page" },
    items: [
      {
        q: "Where are my WhatsApp login credentials stored?",
        a: "WhatsApp session credentials live exclusively on the dedicated WhatsApp link service's disk, encrypted per user. They are never stored in the database, never sent to the browser, and never written to logs.",
      },
      {
        q: "How do the web app and WhatsApp link service authenticate each other?",
        a: "They communicate using one shared secret key to sign short-lived one-hour user tickets and internal send/ingest payloads. The link service holds no database credentials.",
      },
      {
        q: "Can other Relay users ever see my messages, contacts, or catalog?",
        a: "No. Conversations, messages, settings, and Commerce data are protected with row-level security scoped to your authenticated account.",
      },
      {
        q: "Can Relay send bulk marketing broadcasts to thousands of contacts?",
        a: "No. Relay is built for two-way customer support and sales conversations—not bulk blasts. Outbound sending is rate-limited at 20 messages per minute per number, and automated follow-ups only nudge customers who were already mid-conversation.",
      },
      {
        q: "Is Relay affiliated with WhatsApp or Meta?",
        a: "No. Relay is an independent product and is not affiliated with, endorsed by, or sponsored by WhatsApp LLC or Meta Platforms, Inc.",
      },
    ],
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting &",
    accent: "common fixes",
    shortLabel: "Troubleshooting",
    description:
      "Quick steps for reconnecting a line, checking why an AI reply didn't send, fixing API errors, and resolving webhook failures.",
    icon: Wrench,
    items: [
      {
        q: "My QR code expired or won't scan—what should I do?",
        a: "Wait a few seconds for the live QR code to refresh automatically, or reload the connection screen to generate a fresh code. Make sure your phone has an active internet connection, brightness is turned up, and you are scanning from WhatsApp → Linked devices → Link a device (not your regular camera app).",
      },
      {
        q: "My WhatsApp line shows offline or reconnecting.",
        a: "Check that your phone is powered on and connected to the internet, and confirm the linked device has not been removed inside WhatsApp → Linked devices. If it stays offline, disconnect and re-scan the QR code once. While offline, API send requests safely return HTTP 409 connection_unavailable.",
      },
      {
        q: "Why didn't the AI reply to a customer's message?",
        a: "Check five things in order: (1) Your account or per-chat handling state isn't set to Human or Resolved. (2) You are inside configured working hours (or check your away message). (3) The message didn't trigger an approval/escalation rule (check for a draft or approval card inside the thread). (4) Your WhatsApp connection is active. (5) If you expected a direct send, confirm you are in Hybrid or Autonomous mode rather than Copilot.",
      },
      {
        q: "My API call returned HTTP 401, 403, or 429—how do I fix it?",
        a: "HTTP 401 means the API key is missing, invalid, or expired—verify your Authorization header or rotate the key in Developers → API Keys. HTTP 403 means the key lacks the required scope or phone number permission. HTTP 429 means you hit the rate limit—wait for the Retry-After header (in seconds) before retrying with the same Idempotency-Key.",
      },
      {
        q: "My webhook signature verification keeps failing.",
        a: "Make sure you compute the HMAC-SHA256 digest over the exact raw UTF-8 request body string (not a re-serialized JSON object), formatted as timestampHeader + '.' + rawBody with the 'sha256=' prefix. Also confirm your server clock is accurate within the 300-second tolerance window.",
      },
      {
        q: "I'm locked out of my account or forgot my password.",
        a: "Use the Forgot password link on the Sign in page to receive a password reset email, or sign in with Google if you originally created your account using Google authentication.",
      },
    ],
  },
];

const QUICK_GUIDES = [
  {
    to: "/how-it-works" as const,
    label: "Linking guide",
    desc: "Step-by-step QR setup and how replies sync with your phone.",
  },
  {
    to: "/store" as const,
    label: "Commerce guide",
    desc: "Catalogs, stock states, orders/bookings, and customer tracking.",
  },
  {
    to: "/developer" as const,
    label: "Developer API v1",
    desc: "Endpoints, scopes, signed webhooks, and error handling.",
  },
  {
    to: "/security" as const,
    label: "Security & privacy",
    desc: "Credential encryption, human controls, and data handling.",
  },
];

/* ------------------------------------------------------------------ */

function HelpPage() {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<"all" | CategoryId>("all");

  const totalQuestions = useMemo(
    () => HELP_CATEGORIES.reduce((sum, cat) => sum + cat.items.length, 0),
    [],
  );

  const normalizedQuery = query.trim().toLowerCase();

  const visibleCategories = useMemo(() => {
    return HELP_CATEGORIES.filter((cat) => activeCategory === "all" || cat.id === activeCategory)
      .map((cat) => {
        if (!normalizedQuery) return cat;
        const matchesCat =
          cat.shortLabel.toLowerCase().includes(normalizedQuery) ||
          cat.description.toLowerCase().includes(normalizedQuery);
        const items = cat.items.filter(
          (item) =>
            matchesCat ||
            item.q.toLowerCase().includes(normalizedQuery) ||
            item.a.toLowerCase().includes(normalizedQuery),
        );
        return { ...cat, items };
      })
      .filter((cat) => cat.items.length > 0);
  }, [activeCategory, normalizedQuery]);

  const matchingCount = useMemo(
    () => visibleCategories.reduce((sum, cat) => sum + cat.items.length, 0),
    [visibleCategories],
  );

  const resetFilters = () => {
    setQuery("");
    setActiveCategory("all");
  };

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero & Search */}
        <section className="overflow-x-clip bg-background pb-12 pt-12 sm:pb-16 sm:pt-16">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="max-w-3xl">
              <Reveal variant="left" immediate delay={40}>
                <p className="text-xs font-medium text-muted-foreground">
                  Help Center · {totalQuestions} answers across {HELP_CATEGORIES.length} topics
                </p>
                <h1 className="mt-2 font-display text-[1.7rem] font-bold leading-[1.2] tracking-[-0.025em] text-foreground sm:text-[2.1rem]">
                  Everything you need—<span className="title-accent">answers & help</span>
                </h1>
              </Reveal>

              <Reveal variant="left" immediate delay={120}>
                <p className="mt-4 max-w-2xl text-[15.5px] leading-[1.7] text-muted-foreground">
                  Search step-by-step guides and FAQs covering WhatsApp linking, AI reply modes,
                  shared inbox handoffs, Commerce orders and bookings, REST API v1, security, and
                  troubleshooting.
                </p>
              </Reveal>

              {/* Search input */}
              <Reveal variant="up" immediate delay={200} className="mt-7 max-w-xl">
                <label htmlFor="help-search" className="sr-only">
                  Search help articles and FAQs
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    id="help-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search questions (e.g., QR code, Hybrid, webhook, refund)..."
                    className="h-12 w-full rounded-full border border-border bg-card pl-11 pr-10 text-base text-foreground shadow-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground sm:text-sm"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      aria-label="Clear search"
                      className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
                {(normalizedQuery || activeCategory !== "all") && (
                  <p className="mt-2.5 pl-2 text-xs text-muted-foreground">
                    Showing {matchingCount} {matchingCount === 1 ? "answer" : "answers"}
                    {normalizedQuery ? ` for “${query.trim()}”` : ""}.
                  </p>
                )}
              </Reveal>
            </div>

            {/* Category filter strip */}
            <Reveal variant="up" immediate delay={260}>
              <div
                role="tablist"
                aria-label="Help topics"
                className="mt-8 flex flex-wrap items-center gap-2 border-t border-border pt-5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === "all"}
                  onClick={() => setActiveCategory("all")}
                  className={cn(
                    "cursor-pointer whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-medium transition-colors",
                    activeCategory === "all"
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground",
                  )}
                >
                  All topics ({totalQuestions})
                </button>
                {HELP_CATEGORIES.map((cat) => {
                  const selected = activeCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveCategory(cat.id)}
                      className={cn(
                        "cursor-pointer whitespace-nowrap rounded-full border px-4 py-1.5 text-xs font-medium transition-colors",
                        selected
                          ? "border-foreground bg-foreground text-background"
                          : "border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground",
                      )}
                    >
                      {cat.shortLabel}
                    </button>
                  );
                })}
              </div>
            </Reveal>
          </div>
        </section>

        {/* Quick guide cards */}
        {!normalizedQuery && activeCategory === "all" && (
          <section className="overflow-x-clip border-t border-border bg-secondary/35 py-10 sm:py-12">
            <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {QUICK_GUIDES.map((guide, idx) => (
                  <Reveal key={guide.to} variant="up" delay={idx * 70}>
                    <Link
                      to={guide.to}
                      className="group flex h-full flex-col justify-between rounded-xl border border-border bg-card p-5 transition-colors hover:border-foreground/40"
                    >
                      <div>
                        <p className="font-display text-sm font-semibold text-foreground">
                          {guide.label}
                        </p>
                        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                          {guide.desc}
                        </p>
                      </div>
                      <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                        Read guide
                        <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                      </span>
                    </Link>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Categorized FAQ sections */}
        <div className="border-t border-border bg-background">
          {visibleCategories.length === 0 ? (
            <section className="py-20">
              <div className="mx-auto max-w-md px-5 text-center sm:px-8">
                <h2 className="font-display text-[1.35rem] font-semibold tracking-[-0.02em] text-foreground">
                  No matching answers
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  We couldn&apos;t find any FAQ matching “{query.trim()}”. Try a broader keyword or
                  email our team directly.
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetFilters}
                    className="h-9 rounded-full px-4 text-sm font-medium"
                  >
                    Reset search
                  </Button>
                  <Button
                    asChild
                    className="h-9 rounded-full bg-foreground px-4 text-sm font-medium text-background hover:bg-foreground/90"
                  >
                    <a href={`mailto:${SITE.email}`}>Email support</a>
                  </Button>
                </div>
              </div>
            </section>
          ) : (
            visibleCategories.map((cat, idx) => {
              const Icon = cat.icon;
              return (
                <section
                  key={cat.id}
                  id={cat.id}
                  className={cn(
                    "scroll-mt-20 overflow-x-clip py-14 sm:py-18",
                    idx > 0 && "border-t border-border",
                    idx % 2 === 1 && "bg-secondary/25",
                  )}
                >
                  <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
                    <div className="grid gap-8 lg:grid-cols-[0.8fr_1.4fr] lg:gap-16">
                      <Reveal variant="left">
                        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                          <Icon className="size-4 text-foreground" />
                          <span>
                            {cat.items.length} {cat.items.length === 1 ? "question" : "questions"}
                          </span>
                        </div>
                        <h2 className="mt-2.5 font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.02em] text-foreground sm:text-[1.6rem]">
                          {cat.title} <span className="title-accent">{cat.accent}</span>
                        </h2>
                        <p className="mt-3 max-w-xs text-[14.5px] leading-relaxed text-muted-foreground">
                          {cat.description}
                        </p>
                        {cat.guideLink && (
                          <Link
                            to={cat.guideLink.to}
                            className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline-offset-4 hover:underline"
                          >
                            {cat.guideLink.label}
                            <ArrowRight className="size-3.5" />
                          </Link>
                        )}
                      </Reveal>

                      <Reveal variant="right" delay={80} className="min-w-0">
                        <FaqList
                          items={cat.items}
                          defaultOpen={normalizedQuery ? 0 : idx === 0 ? 0 : null}
                        />
                      </Reveal>
                    </div>
                  </div>
                </section>
              );
            })
          )}
        </div>

        {/* Contact Support CTA */}
        <section className="overflow-x-clip border-t border-border bg-background py-14 sm:py-18">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <Reveal variant="scale">
              <div className="rounded-2xl bg-foreground px-6 py-12 text-background sm:px-12 sm:py-14">
                <div className="flex flex-col items-start justify-between gap-7 lg:flex-row lg:items-center">
                  <div className="max-w-xl">
                    <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.02em] text-background sm:text-[1.6rem]">
                      Still have a question? Talk to a{" "}
                      <span className="title-accent-invert">real person.</span>
                    </h2>
                    <p className="mt-3 text-[15px] leading-relaxed text-background/75">
                      Email {SITE.email} with your question, setup step, or API request ID and our
                      team will help get you sorted.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button
                      asChild
                      size="lg"
                      className="h-11 shrink-0 rounded-full bg-background px-6 text-sm font-medium text-foreground hover:bg-background/90"
                    >
                      <a href={`mailto:${SITE.email}`}>
                        Email support
                        <ArrowRight className="ml-2 size-4" />
                      </a>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      size="lg"
                      className="h-11 shrink-0 rounded-full border-background/30 bg-transparent px-6 text-sm font-medium text-background hover:bg-background/10 hover:text-background"
                    >
                      <Link to="/auth">Sign in</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
