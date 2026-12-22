import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Expand } from "lucide-react";
import { useState } from "react";

import developersPreviewImg from "@/assets/images/relay_developers_redacted_us_1797850302599.jpg";
import { Reveal } from "@/components/marketing/scroll-reveal";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const STEPS = [
  {
    number: "01",
    title: "Link your existing WhatsApp number",
    description:
      "Scan a QR code from WhatsApp → Linked devices. You keep the same number, chat history, and phone app.",
  },
  {
    number: "02",
    title: "Add your business details",
    description:
      "Import your website or enter your products, services, prices, stock, hours, and policies so replies stay accurate.",
  },
  {
    number: "03",
    title: "Choose how much relay handles",
    description:
      "Start with suggested drafts in Copilot, let Hybrid answer routine questions, or turn on Autonomous within your rules.",
  },
];

export function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 overflow-x-clip border-t border-border bg-secondary/35 py-16 sm:py-20"
    >
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <Reveal variant="up" className="max-w-xl">
          <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
            How it works
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            Set up on the phone number your customers already message—no new number or WhatsApp API
            migration needed.
          </p>
        </Reveal>

        <ol className="mt-10 grid gap-8 border-t border-border pt-8 md:grid-cols-3 md:gap-10">
          {STEPS.map((step, idx) => (
            <li key={step.number}>
              <Reveal variant="up" delay={idx * 110} className="hover-lift space-y-2.5">
                <span className="font-mono text-xs font-medium tabular-nums text-muted-foreground">
                  {step.number}
                </span>
                <h3 className="font-display text-base font-semibold text-foreground">
                  {step.title}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{step.description}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const FEATURES = [
  {
    title: "Answers from your real catalog",
    benefit:
      "Customers get your actual prices, stock counts, service durations, and opening hours—not guessed answers.",
  },
  {
    title: "Orders, bookings, and customer records",
    benefit:
      "Track products or services, manage incoming orders or bookings from WhatsApp, and see every customer’s history in one place.",
  },
  {
    title: "Approval rules on sensitive actions",
    benefit:
      "Let relay handle everyday questions, while holding refunds, custom discounts, or delivery promises until you approve them.",
  },
  {
    title: "Automatic handoff to your team",
    benefit:
      "When a customer sounds upset or uses words like “refund” or “manager”, the AI pauses and assigns the thread to a teammate.",
  },
  {
    title: "Gentle follow-ups on quiet chats",
    benefit:
      "Send one polite nudge during working hours when someone goes quiet. It cancels automatically if either side replies first.",
  },
  {
    title: "One shared inbox for everyone",
    benefit:
      "Read and reply to texts, voice notes, photos, and PDFs from a browser—without handing one phone around the counter.",
  },
];

export function FeaturesAndBenefitsSection() {
  return (
    <section
      id="features"
      className="scroll-mt-20 overflow-x-clip border-t border-border bg-background py-16 sm:py-22"
    >
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <Reveal variant="left" className="max-w-xl">
          <h2 className="font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
            What relay does for your <span className="title-accent">business</span>
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            Faster answers for customers, fewer missed inquiries after hours, and clear boundaries
            around your pricing and policies.
          </p>
        </Reveal>

        <div className="mt-10 grid gap-x-12 gap-y-0 border-t border-border md:grid-cols-2">
          {FEATURES.map((item, idx) => (
            <Reveal
              key={item.title}
              variant={idx % 2 === 0 ? "left" : "right"}
              delay={Math.floor(idx / 2) * 90 + (idx % 2) * 55}
              className="group border-b border-border py-6 transition-colors duration-200 hover:border-foreground/30 sm:py-7"
            >
              <h3 className="font-display text-[16px] font-semibold text-foreground transition-transform duration-200 group-hover:translate-x-1">
                {item.title}
              </h3>
              <p className="mt-2 max-w-[34rem] text-[14.5px] leading-relaxed text-muted-foreground">
                {item.benefit}
              </p>
            </Reveal>
          ))}
        </div>

        <Reveal variant="up" delay={140} className="mt-8">
          <Button
            asChild
            variant="outline"
            className="h-10 rounded-full border-border px-5 text-sm font-medium text-foreground transition-colors hover:border-foreground"
          >
            <Link to="/how-it-works">
              Read the full linking guide
              <ArrowRight className="ml-1.5 size-4" />
            </Link>
          </Button>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function DashboardPreviewFrame({
  src,
  alt,
  title,
  routeLabel,
  caption,
  fallbackLabel,
  cropScrollbar = false,
}: {
  src: string;
  alt: string;
  title: string;
  routeLabel: string;
  caption: string;
  fallbackLabel: string;
  cropScrollbar?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => !failed && setOpen(true)}
        aria-label={`Enlarge ${title} preview`}
        className="group relative block w-full cursor-pointer overflow-hidden rounded-2xl border border-border bg-card text-left shadow-[var(--shadow-lift)] transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border bg-secondary/60 px-3.5 py-2.5 sm:px-4">
          <span className="min-w-0 truncate font-mono text-[11px] text-muted-foreground">
            {routeLabel}
          </span>
          {!failed && (
            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] font-medium text-muted-foreground transition-colors group-hover:text-foreground">
              <Expand className="size-3" />
              <span>View full screen</span>
            </span>
          )}
        </div>

        {failed ? (
          <div className="flex aspect-[16/7] w-full items-center justify-center bg-secondary p-8 text-center text-sm text-muted-foreground">
            <span>{fallbackLabel}</span>
          </div>
        ) : (
          <div className="overflow-hidden bg-background">
            <img
              src={src}
              alt={alt}
              referrerPolicy="no-referrer"
              onError={() => setFailed(true)}
              className={
                cropScrollbar
                  ? "block h-auto w-[calc(100%+18px)] max-w-none select-none object-cover object-left-top transition-transform duration-500 ease-out group-hover:scale-[1.012]"
                  : "block h-auto w-full select-none object-cover object-left-top transition-transform duration-500 ease-out group-hover:scale-[1.012]"
              }
            />
          </div>
        )}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-6xl overflow-hidden rounded-2xl border-border p-0">
          <DialogHeader className="border-b border-border bg-secondary/40 px-4 py-3.5 text-left sm:px-6 sm:py-4">
            <DialogTitle className="font-display text-lg font-semibold text-foreground">
              {title}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {caption}
            </DialogDescription>
          </DialogHeader>
          <div className="overflow-hidden bg-background p-3 sm:p-5">
            <div className="overflow-hidden rounded-xl border border-border">
              <img
                src={src}
                alt={alt}
                referrerPolicy="no-referrer"
                className={
                  cropScrollbar
                    ? "block h-auto w-[calc(100%+18px)] max-w-none object-contain object-left-top"
                    : "block h-auto w-full object-contain object-left-top"
                }
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ------------------------------------------------------------------ */

const COMMERCE_HIGHLIGHTS = [
  {
    title: "One live catalog",
    text: "Manage products, services, prices, and stock counts from the same source your AI quotes from.",
  },
  {
    title: "Orders & booking states",
    text: "Track every WhatsApp order or booking from pending to fulfilled alongside payment status.",
  },
  {
    title: "Connected customer records",
    text: "See each customer’s profile, history, and open requests without leaving the dashboard.",
  },
];

export function CommerceShowcaseSection() {
  return (
    <section
      id="commerce"
      className="scroll-mt-20 overflow-x-clip border-t border-border bg-secondary/35 py-16 sm:py-22"
    >
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
          <Reveal variant="left" className="max-w-xl">
            <p className="text-xs font-medium text-muted-foreground">Commerce workspace</p>
            <h2 className="mt-1.5 font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
              Turn WhatsApp chats into{" "}
              <span className="title-accent">tracked orders and bookings</span>
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              Give your team a dedicated dashboard for products, services, bookings, payment
              statuses, and customer histories.
            </p>
          </Reveal>

          <Reveal variant="right" delay={80} className="shrink-0">
            <Button
              asChild
              variant="outline"
              className="h-10 rounded-full border-border bg-background px-5 text-sm font-medium text-foreground transition-colors hover:border-foreground"
            >
              <Link to="/store">
                Explore Commerce
                <ArrowRight className="ml-1.5 size-4" />
              </Link>
            </Button>
          </Reveal>
        </div>

        <Reveal variant="scale" delay={100} className="mx-auto mt-8 max-w-3xl">
          <DashboardPreviewFrame
            src="/assets/aistudio/image_c94773cb.png"
            alt="Relay Commerce dashboard showing booking value, open bookings, customers, services, 14-day chart, and status breakdown"
            title="Relay Commerce dashboard"
            routeLabel="relay / commerce"
            caption="Track orders or bookings, catalog items, payment states, and customer records alongside WhatsApp."
            fallbackLabel="Relay Commerce dashboard preview"
            cropScrollbar
          />
        </Reveal>

        <div className="mt-8 grid gap-7 border-t border-border pt-7 md:grid-cols-3 md:gap-9">
          {COMMERCE_HIGHLIGHTS.map((item, idx) => (
            <Reveal key={item.title} variant="up" delay={idx * 90} className="hover-lift">
              <h3 className="flex items-center gap-2 font-display text-[15px] font-semibold text-foreground">
                <Check className="size-4 shrink-0 text-primary" />
                <span>{item.title}</span>
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const DEVELOPER_HIGHLIGHTS = [
  {
    title: "Scoped API v1 keys",
    text: "Send text, media, manage contacts, and trigger AI replies safely with per-key permissions.",
  },
  {
    title: "Signed real-time webhooks",
    text: "Receive HMAC-SHA256-verified events for incoming messages, delivery statuses, and line health.",
  },
  {
    title: "Logs & AI setup prompts",
    text: "Inspect full request/response logs, track limits, and copy ready-made prompts for Cursor or Lovable.",
  },
];

export function DevelopersShowcaseSection() {
  return (
    <section
      id="developers"
      className="scroll-mt-20 overflow-x-clip border-t border-border bg-background py-16 sm:py-22"
    >
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end">
          <Reveal variant="left" className="max-w-xl">
            <p className="text-xs font-medium text-muted-foreground">Developers portal · API v1</p>
            <h2 className="mt-1.5 font-display text-[1.35rem] font-semibold leading-[1.24] tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
              Wire WhatsApp messaging straight into{" "}
              <span className="title-accent">your own app</span>
            </h2>
            <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
              Connect websites, mobile apps, and internal tools to your live WhatsApp line with
              scoped keys, idempotent sends, and full API logs.
            </p>
          </Reveal>

          <Reveal variant="right" delay={80} className="shrink-0">
            <Button
              asChild
              variant="outline"
              className="h-10 rounded-full border-border px-5 text-sm font-medium text-foreground transition-colors hover:border-foreground"
            >
              <Link to="/developer">
                Explore Developer API
                <ArrowRight className="ml-1.5 size-4" />
              </Link>
            </Button>
          </Reveal>
        </div>

        <Reveal variant="scale" delay={100} className="mx-auto mt-8 max-w-3xl">
          <DashboardPreviewFrame
            src={developersPreviewImg}
            alt="Relay Developers dashboard showing API v1 status linked to a US number, total requests, webhook success rate, active API keys, connected numbers, and usage chart"
            title="Relay Developers portal"
            routeLabel="relay / developers"
            caption="Create scoped API keys, configure signed webhooks, inspect request logs, and copy integration prompts."
            fallbackLabel="Relay Developers portal preview"
          />
        </Reveal>

        <div className="mt-8 grid gap-7 border-t border-border pt-7 md:grid-cols-3 md:gap-9">
          {DEVELOPER_HIGHLIGHTS.map((item, idx) => (
            <Reveal key={item.title} variant="up" delay={idx * 90} className="hover-lift">
              <h3 className="flex items-center gap-2 font-display text-[15px] font-semibold text-foreground">
                <Check className="size-4 shrink-0 text-primary" />
                <span>{item.title}</span>
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const TRUST_POINTS = [
  {
    title: "Your number stays yours",
    text: "Keep replying directly from your phone whenever you like. Messages stay in sync in both places.",
  },
  {
    title: "No bulk blasts or spam",
    text: "Built for real customer conversations and capped at 20 messages per minute to protect your number.",
  },
  {
    title: "Disconnect in one click",
    text: "Remove the linked session from Settings anytime to stop relay from reading or sending messages.",
  },
];

export function TrustStripSection() {
  return (
    <section className="overflow-x-clip border-t border-border bg-secondary/35 py-14 sm:py-16">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <Reveal variant="left">
            <h2 className="font-display text-[1.3rem] font-semibold tracking-[-0.025em] text-foreground sm:text-[1.5rem]">
              Safe for a live business number
            </h2>
          </Reveal>
          <Reveal variant="right" delay={80}>
            <Link
              to="/security"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline-offset-4 hover:underline"
            >
              Security details
              <ArrowRight className="size-3.5" />
            </Link>
          </Reveal>
        </div>

        <div className="mt-8 grid gap-8 border-t border-border pt-7 md:grid-cols-3">
          {TRUST_POINTS.map((point, idx) => (
            <Reveal key={point.title} variant="up" delay={idx * 100} className="hover-lift">
              <h3 className="font-display text-[15px] font-semibold text-foreground">
                {point.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{point.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
