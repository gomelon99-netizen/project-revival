import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";

import heroAtelierImg from "@/assets/images/hero_merchant_atelier_1797503119590.jpg";
import teamHandoffImg from "@/assets/images/team_handoff_desk_1797503502021.jpg";
import { Reveal } from "@/components/marketing/scroll-reveal";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/features")({
  head: () => ({
    meta: [
      { title: "Features — AI Agent, Guardrails & Follow-ups | relay" },
      {
        name: "description",
        content:
          "Explore every capability inside relay: catalog-grounded WhatsApp replies, five-level action permissions, quiet follow-ups, working hours, human escalation, and rich media.",
      },
      { property: "og:title", content: "Features — AI Agent, Guardrails & Follow-ups | relay" },
      {
        property: "og:description",
        content:
          "Answer WhatsApp questions from your real business facts, control every action with explicit permissions, and hand sensitive threads to your team.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: FeaturesPage,
});

const CORE_CAPABILITIES = [
  {
    n: "01",
    title: "Catalog-grounded answers",
    summary:
      "Every reply reads directly from the products, services, prices, stock counts, hours, locations, and policies you enter—never guesswork from the open web.",
    points: [
      "Supports both retail product catalogs and appointment-based service menus.",
      "Website importer drafts your profile for review before anything is saved.",
      "Markdown import lets you paste FAQs and policies and keep editing them inline.",
    ],
  },
  {
    n: "02",
    title: "Five-level action permissions",
    summary:
      "Decide separately what relay may answer on its own, what must be backed by verified profile facts, and what always stops for a human decision.",
    points: [
      "Set account defaults once across quoting, ordering, payments, delivery, and refunds.",
      "Override handling mode or add custom instructions on any individual chat.",
      "Sensitive promises like refunds and discounts wait for your explicit approval.",
    ],
  },
  {
    n: "03",
    title: "Hourly follow-ups for quiet chats",
    summary:
      "When a customer asks about an item and goes quiet, relay can send a single gentle nudge after your chosen delay—without spamming people who never wrote to you.",
    points: [
      "Default 24-hour wait and one follow-up per silent conversation.",
      "Cancelled automatically the instant you or the customer replies.",
      "Write your own follow-up tone and instructions so nudges sound like your shop.",
    ],
  },
  {
    n: "04",
    title: "Opening hours & holding messages",
    summary:
      "Configure opening hours in your local time zone. Outside those hours, relay pauses automated replies and sends your own holding message instead.",
    points: [
      "Day-by-day schedules match real shop hours, weekends, and holidays.",
      "Turn off the restriction if you want automated coverage around the clock.",
      "Customers always get a clear expectation of when a person returns.",
    ],
  },
  {
    n: "05",
    title: "Escalation & team assignment",
    summary:
      "When a conversation turns sensitive, hits a keyword trigger, or runs past your reply cap, relay pauses and routes it cleanly to your team.",
    points: [
      "Triggers on custom keywords such as refund, complaint, cancel, or manager.",
      "Detects frustrated tone and stops automation after four unanswered AI turns by default.",
      "Assigns escalated chats round-robin or to the first available teammate.",
    ],
  },
  {
    n: "06",
    title: "Voice, signature & per-chat memory",
    summary:
      "Give the agent a name, role, tone, optional greeting, and sign-off—while keeping summaries and sentiment readings visible on every conversation.",
    points: [
      "Six built-in tones: Friendly, Warm, Professional, Concise, Playful, and Caring.",
      "Photos, voice notes, and documents up to 6 MB move right inside the thread.",
      "Per-chat overrides always beat account defaults when a VIP or dispute appears.",
    ],
  },
];

const PERMISSION_MATRIX: {
  action: string;
  defaultLevel: string;
  behavior: string;
}[] = [
  {
    action: "Answer questions",
    defaultLevel: "Allowed",
    behavior: "Replies immediately using your business profile and FAQs.",
  },
  {
    action: "Check stock & prices",
    defaultLevel: "Allowed",
    behavior: "Quotes live catalog availability and listed pricing.",
  },
  {
    action: "Generate quotes & orders",
    defaultLevel: "Allowed",
    behavior: "Collects details and logs structured orders or bookings.",
  },
  {
    action: "Delivery promises",
    defaultLevel: "Verified info only",
    behavior: "Only states delivery windows written inside your profile.",
  },
  {
    action: "Confirm payments",
    defaultLevel: "Verify first",
    behavior: "Holds confirmation until a teammate checks the transaction.",
  },
  {
    action: "Issue refunds or discounts",
    defaultLevel: "Human approval",
    behavior: "Drafts a reply card and waits for one-tap approval.",
  },
];

const HONEST_BOUNDARIES = [
  "No bulk campaigns, cold broadcasts, or scheduled blasts.",
  "Sending is capped at 20 messages per minute per linked number.",
  "No card numbers or payment credentials collected by relay.",
  "Disconnect anytime from Settings to revoke WhatsApp access immediately.",
];

function FeaturesPage() {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [handoffImgFailed, setHandoffImgFailed] = useState(false);

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-border bg-background">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pb-14 pt-12 sm:px-8 sm:pb-20 sm:pt-18 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
            <Reveal variant="left" immediate className="min-w-0">
              <p className="text-sm font-medium text-foreground">Features</p>
              <h1 className="mt-4 max-w-2xl text-balance text-[1.75rem] font-semibold leading-[1.18] tracking-[-0.03em] text-foreground sm:text-[2.2rem]">
                Everything an AI agent needs—with{" "}
                <span className="title-accent">human guardrails</span> built in.
              </h1>
              <p className="mt-5 max-w-xl text-[15.5px] leading-[1.7] text-muted-foreground">
                relay connects directly to the WhatsApp number your customers already know. It reads
                your catalog, replies in your voice, follows up when someone goes quiet, and stops
                the moment a person should step in.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button
                  asChild
                  size="lg"
                  className="h-11 rounded-full bg-foreground px-6 text-sm font-medium text-background hover:bg-foreground/90"
                >
                  <Link to="/auth">
                    Connect WhatsApp <ArrowRight className="ml-2 size-4" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="h-11 rounded-full px-6">
                  <Link to="/modes">Compare reply modes</Link>
                </Button>
              </div>
            </Reveal>

            <Reveal variant="right" immediate delay={100} className="min-w-0">
              <div className="overflow-hidden rounded-2xl border border-border bg-secondary">
                {heroImgFailed ? (
                  <div className="flex aspect-[4/3] w-full items-center justify-center p-8 text-center text-sm text-muted-foreground">
                    Shop owner answering WhatsApp orders alongside relay
                  </div>
                ) : (
                  <img
                    src={heroAtelierImg}
                    alt="Business owner managing daily WhatsApp customer messages in a bright studio"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="block aspect-[4/3] w-full object-cover"
                  />
                )}
              </div>
            </Reveal>
          </div>
        </section>

        {/* Core Capabilities */}
        <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <Reveal variant="up" className="max-w-2xl">
            <h2 className="text-[1.35rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.65rem]">
              Six capabilities that run your inbox calmly
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              Every part of relay is designed to reduce repetitive typing while keeping customer
              trust and final judgment with your team.
            </p>
          </Reveal>

          <div className="mt-12 grid divide-y divide-border border-y border-border md:grid-cols-2 md:divide-y-0">
            {CORE_CAPABILITIES.map((cap, idx) => (
              <article
                key={cap.n}
                className={`py-8 sm:py-10 ${idx % 2 === 0 ? "md:pr-10" : "md:border-l md:border-border md:pl-10"} ${idx >= 2 ? "md:border-t md:border-border" : ""}`}
              >
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {cap.n}
                </span>
                <h3 className="mt-3 text-[1.2rem] font-semibold leading-snug tracking-[-0.02em] text-foreground">
                  {cap.title}
                </h3>
                <p className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">
                  {cap.summary}
                </p>
                <ul className="mt-5 grid gap-2.5">
                  {cap.points.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 text-[14px] leading-relaxed text-muted-foreground"
                    >
                      <Check className="mt-1 size-4 shrink-0 text-foreground" strokeWidth={2.2} />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        {/* Permission Matrix */}
        <section className="border-y border-border bg-secondary/40 py-16 sm:py-22">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <Reveal variant="up" className="max-w-2xl">
              <p className="text-sm font-medium text-foreground">Guardrails</p>
              <h2 className="mt-2.5 text-[1.35rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.65rem]">
                Explicit permissions for every action
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                Default rules stay conservative on day one. Adjust any action account-wide inside
                the AI agent page whenever your workflow changes.
              </p>
            </Reveal>

            <div className="mt-9 min-w-0 overflow-x-auto rounded-2xl border border-border bg-card">
              <table className="w-full min-w-[560px] border-collapse text-left text-[14.5px]">
                <thead>
                  <tr className="border-b border-border bg-secondary/60 text-xs font-medium text-muted-foreground">
                    <th className="px-5 py-3.5">Action</th>
                    <th className="px-5 py-3.5">Default level</th>
                    <th className="px-5 py-3.5">What happens in WhatsApp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {PERMISSION_MATRIX.map((row) => (
                    <tr key={row.action} className="align-top">
                      <td className="px-5 py-4 font-medium text-foreground">{row.action}</td>
                      <td className="px-5 py-4 text-foreground">{row.defaultLevel}</td>
                      <td className="px-5 py-4 text-muted-foreground">{row.behavior}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Team Handoff Split */}
        <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
            <Reveal variant="left">
              <div className="overflow-hidden rounded-2xl border border-border bg-secondary">
                {handoffImgFailed ? (
                  <div className="flex aspect-[4/3] w-full items-center justify-center p-8 text-center text-sm text-muted-foreground">
                    Team handing over sensitive customer requests cleanly
                  </div>
                ) : (
                  <img
                    src={teamHandoffImg}
                    alt="Two teammates reviewing an escalated customer inquiry together at a desk"
                    referrerPolicy="no-referrer"
                    onError={() => setHandoffImgFailed(true)}
                    className="block aspect-[4/3] w-full object-cover"
                  />
                )}
              </div>
            </Reveal>

            <Reveal variant="right" delay={100}>
              <p className="text-sm font-medium text-foreground">Built-in restraint</p>
              <h2 className="mt-2.5 text-[1.35rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.65rem]">
                Clear boundaries protect your WhatsApp number
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
                relay focuses on genuine customer conversations rather than spammy growth tricks.
                That keeps your reply quality high and your phone line healthy.
              </p>
              <ul className="mt-6 grid gap-3">
                {HONEST_BOUNDARIES.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-[14.5px] leading-relaxed text-muted-foreground"
                  >
                    <Check className="mt-1 size-4 shrink-0 text-foreground" strokeWidth={2.2} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild variant="outline" className="h-10 rounded-full px-5">
                  <Link to="/how-it-works">
                    Read setup guide <ArrowRight className="ml-1.5 size-4" />
                  </Link>
                </Button>
                <Button asChild variant="ghost" className="h-10 rounded-full px-5">
                  <Link to="/shared-inbox">Explore shared inbox</Link>
                </Button>
              </div>
            </Reveal>
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="pb-16 sm:pb-22">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-foreground px-6 py-12 text-background sm:px-12 sm:py-14 lg:flex-row lg:items-center">
              <div className="max-w-xl">
                <h2 className="text-[1.35rem] font-semibold leading-snug tracking-[-0.025em] text-background sm:text-[1.65rem]">
                  Start in Copilot mode where nothing sends without your approval.
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-background/75">
                  Link your number, load your products or services, and expand autonomy only when
                  you trust the answers.
                </p>
              </div>
              <Button
                asChild
                size="lg"
                className="h-11 shrink-0 rounded-full bg-background px-6 text-sm font-medium text-foreground hover:bg-background/90"
              >
                <Link to="/auth">
                  Open relay <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
