import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";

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
    <section id="how-it-works" className="border-t border-border bg-secondary/35 py-16 sm:py-20">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-xl">
          <h2 className="font-display text-[1.6rem] font-semibold leading-[1.18] tracking-[-0.025em] text-foreground sm:text-[2rem]">
            How it works
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            Set up on the phone number your customers already message—no new number or WhatsApp API
            migration needed.
          </p>
        </div>

        <ol className="mt-10 grid gap-8 border-t border-border pt-8 md:grid-cols-3 md:gap-10">
          {STEPS.map((step) => (
            <li key={step.number} className="space-y-2.5">
              <span className="font-mono text-xs font-medium text-muted-foreground">
                {step.number}
              </span>
              <h3 className="font-display text-base font-semibold text-foreground">{step.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{step.description}</p>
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
    <section id="features" className="border-t border-border bg-background py-16 sm:py-22">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-xl">
          <h2 className="font-display text-[1.6rem] font-semibold leading-[1.18] tracking-[-0.025em] text-foreground sm:text-[2rem]">
            What relay does for your business
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            Faster answers for customers, fewer missed inquiries after hours, and clear boundaries
            around your pricing and policies.
          </p>
        </div>

        <div className="mt-10 grid gap-x-12 gap-y-0 border-t border-border md:grid-cols-2">
          {FEATURES.map((item) => (
            <div key={item.title} className="border-b border-border py-6 sm:py-7">
              <h3 className="font-display text-[16px] font-semibold text-foreground">
                {item.title}
              </h3>
              <p className="mt-2 max-w-[34rem] text-[14.5px] leading-relaxed text-muted-foreground">
                {item.benefit}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-8">
          <Button
            asChild
            variant="outline"
            className="h-10 rounded-full border-border px-5 text-sm font-medium text-foreground hover:border-foreground"
          >
            <Link to="/how-it-works">
              Read the full linking guide
              <ArrowRight className="ml-1.5 size-4" />
            </Link>
          </Button>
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
    <section className="border-t border-border bg-secondary/35 py-14 sm:py-16">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <h2 className="font-display text-[1.45rem] font-semibold tracking-[-0.025em] text-foreground sm:text-[1.75rem]">
            Safe for a live business number
          </h2>
          <Link
            to="/security"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground underline-offset-4 hover:underline"
          >
            Security details
            <ArrowRight className="size-3.5" />
          </Link>
        </div>

        <div className="mt-8 grid gap-8 border-t border-border pt-7 md:grid-cols-3">
          {TRUST_POINTS.map((point) => (
            <div key={point.title}>
              <h3 className="font-display text-[15px] font-semibold text-foreground">
                {point.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{point.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
