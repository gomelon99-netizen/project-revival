import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";

import teamDeskImg from "@/assets/images/how_it_works_team_1797503118953.jpg";
import inboxShowcaseImg from "@/assets/images/relay_real_inbox_showcase_1797847372459.jpg";
import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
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
  const [showcaseFailed, setShowcaseFailed] = useState(false);
  const [teamFailed, setTeamFailed] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-border bg-background pb-14 pt-14 sm:pb-20 sm:pt-20">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <Reveal variant="up" immediate className="max-w-2xl">
              <p className="text-sm font-medium text-foreground">Shared inbox</p>
              <h1 className="mt-4 text-balance text-[1.75rem] font-semibold leading-[1.18] tracking-[-0.03em] text-foreground sm:text-[2.2rem]">
                Every WhatsApp chat, <span className="title-accent">calmly organized</span> in one
                place.
              </h1>
              <p className="mt-5 text-[15.5px] leading-[1.7] text-muted-foreground">
                See what your AI answered, jump straight to threads waiting on a person, review
                drafts, attach files, and keep your phone completely in sync.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button
                  asChild
                  size="lg"
                  className="h-11 rounded-full bg-foreground px-6 text-sm font-medium text-background hover:bg-foreground/90"
                >
                  <Link to="/auth">
                    Open your inbox <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-11 rounded-full px-6">
                  <Link to="/how-it-works">Setup guide</Link>
                </Button>
              </div>
            </Reveal>

            <Reveal variant="scale" immediate delay={120} className="mt-10 sm:mt-12">
              <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-lift)]">
                {showcaseFailed ? (
                  <div className="flex aspect-[16/9] w-full items-center justify-center bg-secondary p-8 text-center text-sm text-muted-foreground">
                    Relay shared WhatsApp inbox preview
                  </div>
                ) : (
                  <img
                    src={inboxShowcaseImg}
                    alt="Relay shared WhatsApp inbox showing conversation filters, live AI-assisted chat thread, contact details drawer, and message composer"
                    referrerPolicy="no-referrer"
                    onError={() => setShowcaseFailed(true)}
                    className="block h-auto w-full select-none object-cover"
                  />
                )}
              </div>
            </Reveal>
          </div>
        </section>

        {/* Conversation Filters */}
        <section className="border-b border-border bg-secondary/40 py-16 sm:py-22">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="text-sm font-medium text-foreground">Triage fast</p>
              <h2 className="mt-2.5 text-[1.35rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
                Seven focused views instead of an endless scroll
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                Open Needs you first every morning so approvals, upset customers, and handoffs never
                get buried under routine replies.
              </p>
            </div>
            <div className="divide-y divide-border border-y border-border">
              {INBOX_FILTERS.map((f) => (
                <div
                  key={f.name}
                  className="grid gap-1 py-3.5 sm:grid-cols-[8rem_1fr] sm:items-baseline sm:gap-6"
                >
                  <p className="text-sm font-semibold text-foreground">{f.name}</p>
                  <p className="text-[14.5px] text-muted-foreground">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Day-to-day Workflow */}
        <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <h2 className="max-w-xl text-[1.35rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.65rem]">
            Built for how shops and teams actually reply
          </h2>

          <div className="mt-10 grid divide-y divide-border border-y border-border md:grid-cols-2 md:divide-y-0">
            {WORKFLOW_ITEMS.map((item, idx) => (
              <article
                key={item.n}
                className={`py-8 ${idx % 2 === 0 ? "md:pr-10" : "md:border-l md:border-border md:pl-10"} ${idx >= 2 ? "md:border-t md:border-border" : ""}`}
              >
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {item.n}
                </span>
                <h3 className="mt-2.5 text-[1.15rem] font-semibold leading-snug tracking-[-0.02em] text-foreground">
                  {item.title}
                </h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-muted-foreground">
                  {item.text}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Team Sync Split */}
        <section className="border-y border-border bg-secondary/35 py-16 sm:py-20">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 sm:px-8 lg:grid-cols-2 lg:gap-14">
            <div className="overflow-hidden rounded-2xl border border-border bg-secondary">
              {teamFailed ? (
                <div className="flex aspect-[4/3] w-full items-center justify-center p-8 text-center text-sm text-muted-foreground">
                  Team answering customer chats together
                </div>
              ) : (
                <img
                  src={teamDeskImg}
                  alt="Small team coordinating WhatsApp customer replies from laptops and a linked phone"
                  referrerPolicy="no-referrer"
                  onError={() => setTeamFailed(true)}
                  className="block aspect-[4/3] w-full object-cover"
                />
              )}
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Same number, calmer day</p>
              <h2 className="mt-2.5 text-[1.35rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
                Pairs with your existing WhatsApp in under a minute
              </h2>
              <ul className="mt-6 grid gap-3">
                {[
                  "Scan one QR code from Linked devices inside WhatsApp on your phone.",
                  "Your recent chat history syncs so you pick up right where you left off.",
                  "Connected live status and phone number stay visible right inside the sidebar.",
                  "Switch seamlessly between Conversations, Commerce, AI agent, and Business.",
                ].map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-2.5 text-[14.5px] leading-relaxed text-muted-foreground"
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
        <section className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <h2 className="text-[1.35rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
              Inbox questions
            </h2>
            <p className="mt-3 text-[15px] text-muted-foreground">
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
        <section className="border-t border-border py-14 sm:py-16">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-6 px-5 sm:px-8 lg:flex-row lg:items-center">
            <p className="max-w-xl text-[1.4rem] font-semibold leading-snug tracking-[-0.02em] text-foreground">
              Link your WhatsApp number and open your shared inbox today.
            </p>
            <Button
              asChild
              size="lg"
              className="h-11 shrink-0 rounded-full bg-foreground px-6 text-background hover:bg-foreground/90"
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
