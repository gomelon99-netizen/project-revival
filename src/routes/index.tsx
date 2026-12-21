import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Check, Play } from "lucide-react";
import { useEffect, useState } from "react";

import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { HeroVisual, WalkthroughDialog } from "@/components/marketing/hero-showcase";
import { InboxMock } from "@/components/marketing/inbox-mock";
import {
  FeaturesAndBenefitsSection,
  HowItWorksSection,
  TrustStripSection,
} from "@/components/marketing/landing-sections";
import { ModePhone } from "@/components/marketing/mode-preview";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { MODES, type AgentMode } from "@/lib/agent/types";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "relay — AI customer agent & shared inbox for WhatsApp" },
      {
        name: "description",
        content:
          "Connect your existing WhatsApp number to an AI assistant and shared team inbox. Answer from your real catalog, manage orders or bookings, and hand sensitive chats to your team.",
      },
      { property: "og:title", content: "relay — AI customer agent & shared inbox for WhatsApp" },
      {
        property: "og:description",
        content:
          "An AI assistant and shared inbox for your existing WhatsApp number—with Copilot, Hybrid, and Autonomous reply modes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

/* ------------------------------------------------------------------ */

function Hero({ onOpenDemo }: { onOpenDemo: () => void }) {
  return (
    <section className="bg-background pb-14 pt-10 sm:pb-20 sm:pt-14">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-10">
          <div className="max-w-lg">
            <h1 className="font-display text-[1.95rem] font-bold leading-[1.12] tracking-[-0.03em] text-foreground sm:text-[2.45rem] lg:text-[2.7rem]">
              An AI agent for your WhatsApp—that knows when to hand off to you.
            </h1>

            <p className="mt-5 max-w-[29rem] text-[15.5px] leading-[1.65] text-muted-foreground">
              relay connects to the WhatsApp number you already use. It answers everyday questions
              from your real products, services, and prices, logs orders or bookings, and pauses
              whenever a customer needs a person.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-5">
              <Button
                asChild
                size="lg"
                className="h-11 rounded-full bg-foreground px-6 text-sm font-medium text-background hover:bg-foreground/90"
              >
                <Link to="/auth">
                  Connect WhatsApp
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>

              <button
                type="button"
                onClick={onOpenDemo}
                className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground underline-offset-4 hover:underline"
              >
                <Play className="size-3.5 fill-current" />
                <span>See how it works</span>
              </button>
            </div>
          </div>

          <div>
            <HeroVisual />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const MODE_CAPTION: Record<AgentMode, string> = {
  copilot: "Nothing is sent until you tap Use. You can edit the draft first.",
  hybrid: "Routine answers go out automatically. Refunds and sensitive chats wait for you.",
  autonomous: "relay replies on its own within the permissions you allow.",
};

function ModesSection() {
  const [active, setActive] = useState<AgentMode>("hybrid");
  const mode = MODES.find((m) => m.key === active)!;
  const order: AgentMode[] = ["copilot", "hybrid", "autonomous"];

  return (
    <section id="modes" className="border-t border-border bg-secondary/35 py-16 sm:py-22">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
          <div>
            <h2 className="font-display text-[1.6rem] font-semibold leading-[1.18] tracking-[-0.025em] text-foreground sm:text-[2rem]">
              Three ways to run it
            </h2>
            <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
              Choose one default for your account and change it for any individual chat whenever you
              want to step in.
            </p>

            <div
              role="tablist"
              aria-label="Reply modes"
              className="mt-7 inline-flex rounded-full border border-border bg-background p-1"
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
                      "cursor-pointer whitespace-nowrap shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition-colors sm:px-5",
                      selected
                        ? "bg-foreground text-background"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <div key={active} className="rise mt-7 max-w-lg border-t border-border pt-6">
              <p className="text-base font-medium leading-relaxed text-foreground">
                {mode.description}
              </p>
              <ul className="mt-5 grid gap-2.5">
                {mode.points.map((p) => (
                  <li
                    key={p}
                    className="flex items-start gap-2.5 text-[14.5px] text-muted-foreground"
                  >
                    <Check className="mt-1 size-4 shrink-0 text-foreground" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-xs text-muted-foreground">{MODE_CAPTION[active]}</p>
            </div>
          </div>

          <div className="mx-auto flex w-full max-w-[24rem] items-center justify-center">
            <div key={`${active}-phone`} className="rise w-full flex justify-center">
              <ModePhone mode={active} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

function InboxShowcaseSection() {
  return (
    <section id="inbox" className="border-t border-border bg-background py-16 sm:py-22">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="max-w-xl">
          <h2 className="font-display text-[1.6rem] font-semibold leading-[1.18] tracking-[-0.025em] text-foreground sm:text-[2rem]">
            A look inside your shared inbox
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
            Click between the sample chats to see drafted replies, refund approvals, stock lookups,
            and thread summaries.
          </p>
        </div>

        <div className="mt-8">
          <InboxMock />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */

const FAQ: FaqItem[] = [
  {
    q: "Do I need a new WhatsApp number?",
    a: "No. relay links to the number you already use, just like WhatsApp Web. Scan a QR code from Linked devices and your chats appear in the inbox.",
  },
  {
    q: "Will my phone still work normally?",
    a: "Yes. You can reply from your phone or from relay, and both stay in sync. You can turn the AI off for any single chat.",
  },
  {
    q: "Can the AI promise discounts or refunds on its own?",
    a: "Only if you allow it. By default it answers questions, checks stock, quotes prices, and takes orders or bookings—while refunds and custom discounts wait for your approval.",
  },
  {
    q: "What happens outside my opening hours?",
    a: "It pauses automated replies and sends your custom away message. It also hands off to a person when it spots an upset customer or a keyword like “refund”.",
  },
  {
    q: "Can it send bulk broadcasts?",
    a: "No. Sending is capped at 20 messages a minute per number, and follow-ups only nudge customers who were already mid-conversation.",
  },
  {
    q: "How do I stop using relay?",
    a: "Disconnect inside Settings. That deletes the saved WhatsApp session so relay can no longer read or send messages, while your WhatsApp account stays untouched.",
  },
];

function FaqSection() {
  return (
    <section id="faq" className="border-t border-border bg-background py-16 sm:py-22">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.4fr] lg:gap-16">
          <div>
            <h2 className="font-display text-[1.6rem] font-semibold leading-[1.18] tracking-[-0.025em] text-foreground sm:text-[2rem]">
              Common questions
            </h2>
            <p className="mt-3 max-w-xs text-[15px] leading-relaxed text-muted-foreground">
              Need help deciding? Send us an email and a real person will reply.
            </p>
            <Button
              asChild
              variant="outline"
              className="mt-5 h-9 rounded-full px-4 text-sm font-medium"
            >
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

function FinalBannerCta() {
  return (
    <section className="bg-background pb-16 pt-2 sm:pb-20">
      <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
        <div className="rounded-2xl bg-foreground px-6 py-12 text-background sm:px-12 sm:py-14">
          <div className="flex flex-col items-start justify-between gap-7 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <h2 className="font-display text-[1.55rem] font-semibold leading-[1.2] tracking-[-0.025em] text-background sm:text-[2rem]">
                Start with the WhatsApp number your customers already know.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-background/75">
                Link your phone, add your products or services, and begin in Copilot mode where
                nothing sends without your say-so.
              </p>
            </div>

            <Button
              asChild
              size="lg"
              className="h-11 shrink-0 rounded-full bg-background px-6 text-sm font-medium text-foreground hover:bg-background/90"
            >
              <Link to="/auth">
                Connect WhatsApp
                <ArrowRight className="ml-2 size-4" />
              </Link>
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
  const [demoOpen, setDemoOpen] = useState(false);

  // Signed-in people return straight to the dashboard they were last using.
  useEffect(() => {
    void supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const { readLastWorkspace } = await import("@/lib/workspace-route");
      void navigate({ to: readLastWorkspace(), replace: true });
    });
  }, [navigate]);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <Hero onOpenDemo={() => setDemoOpen(true)} />
        <HowItWorksSection />
        <FeaturesAndBenefitsSection />
        <ModesSection />
        <InboxShowcaseSection />
        <TrustStripSection />
        <FaqSection />
        <FinalBannerCta />
      </main>
      <SiteFooter />
      <WalkthroughDialog open={demoOpen} onOpenChange={setDemoOpen} />
    </div>
  );
}
