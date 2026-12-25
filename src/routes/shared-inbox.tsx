import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Bot,
  Building2,
  Check,
  MessageSquare,
  QrCode,
  ShoppingBag,
  Smartphone,
} from "lucide-react";

import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { InboxMock } from "@/components/marketing/inbox-mock";
import { Reveal } from "@/components/marketing/scroll-reveal";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/shared-inbox")({
  head: () => ({
    meta: [
      { title: "Shared Inbox — Team WhatsApp Workspace | relay" },
      {
        name: "description",
        content:
          "See how relay's shared WhatsApp inbox brings conversation filters, AI reply cards, summaries, contact details, media messaging, and team handoffs into one clean view.",
      },
      { property: "og:title", content: "Shared Inbox — Team WhatsApp Workspace | relay" },
      {
        property: "og:description",
        content:
          "Keep every customer chat organized beside your existing phone. Filter what needs a person, approve AI drafts in one tap, and send photos or voice notes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SharedInboxPage,
});

const INBOX_FILTERS = [
  { name: "All", desc: "Every synced chat from your linked WhatsApp number, newest first." },
  { name: "Unread", desc: "Incoming messages your team has not opened yet." },
  { name: "Needs you", desc: "Escalations, pending approvals, drafts, and frustrated tones." },
  { name: "AI", desc: "Conversations currently answered automatically by your agent." },
  { name: "OTP", desc: "Verification and one-time passcode messages kept separate." },
  { name: "Groups", desc: "WhatsApp group threads organized away from direct customers." },
  { name: "Resolved", desc: "Completed threads that automatically reopen on a new reply." },
];

const WORKFLOW_ITEMS = [
  {
    n: "01",
    title: "One-tap AI reply cards",
    text: "In Copilot or when a permission asks for approval, relay places a clean card right inside the thread. Use it as written, edit it in the composer, or dismiss it.",
  },
  {
    n: "02",
    title: "AI summaries & tone cues",
    text: "Open the contact details drawer to read a concise summary of long chats, see the customer’s sentiment, and add special instructions for that thread alone.",
  },
  {
    n: "03",
    title: "Photos, voice notes & documents",
    text: "Send and receive images, voice notes, and PDFs up to 6 MB directly in the browser without picking up your phone.",
  },
  {
    n: "04",
    title: "Start new chats safely",
    text: "Enter any phone number to begin a conversation. relay checks whether the number is registered on WhatsApp before opening the thread.",
  },
  {
    n: "05",
    title: "Idempotent sync with your phone",
    text: "Keep replying from WhatsApp on your phone whenever you like. Reconnects and history syncs stay deduplicated so messages never appear twice.",
  },
  {
    n: "06",
    title: "Clean handoffs to teammates",
    text: "Add team members with contact details and route escalated threads round-robin or to the first available person. Each teammate signs in with their own account.",
  },
];

const INBOX_FAQS: FaqItem[] = [
  {
    q: "Will my phone still show the same chats?",
    a: "Yes. relay connects as a linked device—just like WhatsApp Web—so your phone continues to receive and send every message normally.",
  },
  {
    q: "What file size can I send from the inbox?",
    a: "You can send photos, voice notes, and documents up to 6 MB per message right from the composer.",
  },
  {
    q: "Can I pause the AI on just one customer?",
    a: "Yes. Open the handling menu in the top bar of any conversation and switch it to Human mode. You can switch it back anytime.",
  },
];

function SharedInboxPage() {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-border bg-background pb-10 pt-8 sm:pb-20 sm:pt-20">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-8">
            <Reveal variant="up" immediate className="max-w-2xl">
              <p className="text-sm font-medium text-foreground">Shared inbox</p>
              <h1 className="mt-3 text-balance text-[1.65rem] font-semibold leading-[1.18] tracking-[-0.03em] text-foreground sm:mt-4 sm:text-[2.2rem]">
                Every WhatsApp chat, <span className="title-accent">calmly organized</span> in one
                place.
              </h1>
              <p className="mt-4 text-[15px] leading-[1.65] text-muted-foreground sm:mt-5 sm:text-[15.5px] sm:leading-[1.7]">
                See what your AI answered, jump straight to threads waiting on a person, review
                drafts, attach files, and keep your phone completely in sync.
              </p>
              <div className="mt-6 flex flex-col gap-2.5 sm:mt-8 sm:flex-row sm:flex-wrap sm:gap-3">
                <Button
                  asChild
                  size="lg"
                  className="h-11 w-full rounded-full bg-foreground px-6 text-sm font-medium text-background hover:bg-foreground/90 sm:w-auto"
                >
                  <Link to="/auth">
                    Open your inbox <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-11 w-full rounded-full px-6 sm:w-auto"
                >
                  <Link to="/how-it-works">Setup guide</Link>
                </Button>
              </div>
            </Reveal>

            <Reveal variant="scale" immediate delay={120} className="mt-8 sm:mt-12">
              <InboxMock />
            </Reveal>
          </div>
        </section>

        {/* Conversation Filters */}
        <section className="border-b border-border bg-secondary/40 py-12 sm:py-22">
          <div className="mx-auto grid w-full max-w-6xl gap-7 px-4 sm:gap-10 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">Triage fast</p>
              <h2 className="mt-2 text-[1.3rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:mt-2.5 sm:text-[1.6rem]">
                Seven focused views instead of an endless scroll
              </h2>
              <p className="mt-2.5 text-[14.5px] leading-relaxed text-muted-foreground sm:mt-3 sm:text-[15px]">
                Open Needs you first every morning so approvals, upset customers, and handoffs never
                get buried under routine replies.
              </p>
            </div>
            <div className="min-w-0 divide-y divide-border border-y border-border">
              {INBOX_FILTERS.map((f) => (
                <div
                  key={f.name}
                  className="grid gap-1 py-3 sm:grid-cols-[8rem_1fr] sm:items-baseline sm:gap-6 sm:py-3.5"
                >
                  <p className="text-sm font-semibold text-foreground">{f.name}</p>
                  <p className="text-[14px] text-muted-foreground sm:text-[14.5px]">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Day-to-day Workflow */}
        <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-8 sm:py-24">
          <h2 className="max-w-xl text-[1.3rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.65rem]">
            Built for how shops and teams actually reply
          </h2>

          <div className="mt-7 grid divide-y divide-border border-y border-border sm:mt-10 md:grid-cols-2 md:divide-y-0">
            {WORKFLOW_ITEMS.map((item, idx) => (
              <article
                key={item.n}
                className={`min-w-0 py-5 sm:py-8 ${idx % 2 === 0 ? "md:pr-10" : "md:border-l md:border-border md:pl-10"} ${idx >= 2 ? "md:border-t md:border-border" : ""}`}
              >
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {item.n}
                </span>
                <h3 className="mt-2 text-[1.05rem] font-semibold leading-snug tracking-[-0.02em] text-foreground sm:mt-2.5 sm:text-[1.15rem]">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-muted-foreground sm:mt-2 sm:text-[14.5px]">
                  {item.text}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Team Sync Split */}
        <section className="border-y border-border bg-secondary/35 py-12 sm:py-20">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-8 px-4 sm:gap-10 sm:px-8 lg:grid-cols-2 lg:gap-14">
            <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-lift)]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary/60 px-3.5 py-2.5 text-xs sm:px-4">
                <span className="font-medium text-foreground">WhatsApp pairing</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] text-emerald-700 dark:text-emerald-400 sm:text-[11px]">
                  <span className="size-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
                  Connected · +1 (415) 555-0142
                </span>
              </div>

              <div className="grid gap-3 p-3 sm:grid-cols-[12rem_1fr] sm:gap-4 sm:p-5">
                {/* Sidebar status & module switcher */}
                <div className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-secondary/35 p-2.5 sm:p-3">
                  <div className="grid grid-cols-2 gap-1 sm:grid-cols-1">
                    {[
                      { icon: MessageSquare, label: "Conversations", active: true },
                      { icon: ShoppingBag, label: "Commerce" },
                      { icon: Bot, label: "AI agent" },
                      { icon: Building2, label: "Business" },
                    ].map((nav) => {
                      const Icon = nav.icon;
                      return (
                        <div
                          key={nav.label}
                          className={
                            nav.active
                              ? "flex items-center gap-2 rounded-md bg-background px-2.5 py-1.5 text-xs font-medium text-foreground shadow-2xs"
                              : "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-muted-foreground"
                          }
                        >
                          <Icon className="size-3.5 shrink-0" />
                          <span className="truncate">{nav.label}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-border bg-background p-2.5 text-[11px] sm:mt-4 sm:block">
                    <p className="flex items-center gap-1.5 font-medium text-foreground">
                      <Smartphone className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      Phone synced
                    </p>
                    <p className="font-mono text-[10.5px] text-muted-foreground sm:mt-0.5">
                      +1 (415) 555-0142
                    </p>
                  </div>
                </div>

                {/* Linked devices QR pairing panel */}
                <div className="flex min-w-0 flex-col justify-between rounded-xl border border-border bg-background p-3.5 sm:p-4">
                  <div>
                    <p className="text-xs font-semibold text-foreground">Link your number</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      WhatsApp → Linked devices → Link a device
                    </p>
                  </div>

                  <div className="my-3 flex items-center justify-center sm:my-4">
                    <div className="rounded-xl border border-border bg-card p-3 sm:p-3.5">
                      <QrCode className="size-20 text-foreground sm:size-24" strokeWidth={1.35} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5 text-[11px] text-muted-foreground">
                    <span>History synced</span>
                    <span className="font-mono text-foreground">Same number</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">Same number, calmer day</p>
              <h2 className="mt-2 text-[1.3rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:mt-2.5 sm:text-[1.6rem]">
                Pairs with your existing WhatsApp in under a minute
              </h2>
              <ul className="mt-5 grid gap-2.5 sm:mt-6 sm:gap-3">
                {[
                  "Scan one QR code from Linked devices inside WhatsApp on your phone.",
                  "Your recent chat history syncs so you pick up right where you left off.",
                  "Connected live status and phone number stay visible right inside the sidebar.",
                  "Switch seamlessly between Conversations, Commerce, AI agent, and Business.",
                ].map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-2.5 text-[14px] leading-relaxed text-muted-foreground sm:text-[14.5px]"
                  >
                    <Check className="mt-1 size-4 shrink-0 text-foreground" strokeWidth={2.2} />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="mx-auto grid w-full max-w-6xl gap-7 px-4 py-12 sm:gap-10 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div className="min-w-0">
            <h2 className="text-[1.3rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
              Inbox questions
            </h2>
            <p className="mt-2.5 text-[14.5px] text-muted-foreground sm:mt-3 sm:text-[15px]">
              More answers live in our{" "}
              <Link
                to="/help"
                className="font-medium text-foreground underline underline-offset-4 hover:opacity-75"
              >
                Help &amp; FAQ
              </Link>
              .
            </p>
          </div>
          <FaqList items={INBOX_FAQS} />
        </section>

        {/* CTA */}
        <section className="border-t border-border py-12 sm:py-16">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-5 px-4 sm:gap-6 sm:px-8 lg:flex-row lg:items-center">
            <p className="max-w-xl text-[1.25rem] font-semibold leading-snug tracking-[-0.02em] text-foreground sm:text-[1.4rem]">
              Link your WhatsApp number and open your shared inbox today.
            </p>
            <Button
              asChild
              size="lg"
              className="h-11 w-full shrink-0 rounded-full bg-foreground px-6 text-background hover:bg-foreground/90 sm:w-auto"
            >
              <Link to="/auth">
                Connect WhatsApp <ArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
