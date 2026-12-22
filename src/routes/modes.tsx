import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import { useState } from "react";

import autonomousSceneImg from "@/assets/images/mode_autonomous_scene_1797852434897.jpg";
import copilotSceneImg from "@/assets/images/mode_copilot_scene_1797852434441.jpg";
import hybridSceneImg from "@/assets/images/mode_hybrid_scene_1797852435773.jpg";
import { FaqList, type FaqItem } from "@/components/marketing/faq-list";
import { ModePreview } from "@/components/marketing/mode-preview";
import { Reveal } from "@/components/marketing/scroll-reveal";
import { SiteFooter } from "@/components/marketing/site-footer";
import { SiteHeader } from "@/components/marketing/site-header";
import { Button } from "@/components/ui/button";
import { MODES, type AgentMode } from "@/lib/agent/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/modes")({
  head: () => ({
    meta: [
      { title: "Reply Modes — Copilot, Hybrid & Autonomous | relay" },
      {
        name: "description",
        content:
          "Compare relay's three WhatsApp AI reply modes—Copilot, Hybrid, and Autonomous—and learn how per-chat overrides give you instant control on any conversation.",
      },
      { property: "og:title", content: "Reply Modes — Copilot, Hybrid & Autonomous | relay" },
      {
        property: "og:description",
        content:
          "One AI engine, three operating policies. Start with drafts in Copilot, automate routine replies in Hybrid, or hand off daily FAQs in Autonomous.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ModesPage,
});

const MODE_ORDER: AgentMode[] = ["copilot", "hybrid", "autonomous"];

const MODE_CAPTIONS: Record<AgentMode, string> = {
  copilot: "Nothing is sent until you tap Use. Edit any draft before it reaches your customer.",
  hybrid: "Routine answers go out automatically. Refunds and sensitive chats pause for you.",
  autonomous: "relay replies right away within the permissions and opening hours you allow.",
};

const MODE_SCENES: {
  key: AgentMode;
  eyebrow: string;
  title: string;
  body: string;
  bestFor: string;
  image: string;
  alt: string;
}[] = [
  {
    key: "copilot",
    eyebrow: "01 · Copilot",
    title: "You read every message before it goes out",
    body: "relay prepares a ready-made draft right above the composer based on your catalog and past messages. Tap Use to send, edit a few words, or discard it.",
    bestFor: "New accounts, high-ticket consultations, and sensitive client relationships.",
    image: copilotSceneImg,
    alt: "Business owner reviewing a drafted reply on screen before sending",
  },
  {
    key: "hybrid",
    eyebrow: "02 · Hybrid (default)",
    title: "Routine answers fly; tricky ones wait for you",
    body: "Opening hours, stock checks, delivery zones, and listed prices go out immediately. Complaints, refunds, custom discounts, and uncertain topics stop and wait for a person.",
    bestFor: "Most growing shops and service businesses balancing speed with care.",
    image: hybridSceneImg,
    alt: "Team desk balancing automatic routine answers with human handoffs",
  },
  {
    key: "autonomous",
    eyebrow: "03 · Autonomous",
    title: "Round-the-clock answers within strict rules",
    body: "relay handles incoming conversations automatically using your permissions, opening hours, escalation keywords, and reply cap. Blocked actions still never fire on their own.",
    bestFor: "High-volume stores with well-maintained pricing, stock, and clear policies.",
    image: autonomousSceneImg,
    alt: "Smooth retail storefront operations running with automated WhatsApp support",
  },
];

const COMPARISON_ROWS = [
  {
    dimension: "Routine questions (hours, stock, prices)",
    copilot: "Drafted for review",
    hybrid: "Sent automatically",
    autonomous: "Sent automatically",
  },
  {
    dimension: "Orders & booking intake",
    copilot: "Drafted for review",
    hybrid: "Sent if allowed",
    autonomous: "Sent if allowed",
  },
  {
    dimension: "Refunds & custom discounts",
    copilot: "Always waits for you",
    hybrid: "Always waits for you",
    autonomous: "Follows permission rule",
  },
  {
    dimension: "Upset customers & keyword triggers",
    copilot: "Stops & flags chat",
    hybrid: "Stops & escalates",
    autonomous: "Stops & escalates",
  },
  {
    dimension: "Per-chat override support",
    copilot: "Yes",
    hybrid: "Yes",
    autonomous: "Yes",
  },
];

const OVERRIDE_STATES = [
  {
    name: "AI",
    detail:
      "Let relay handle this specific thread automatically even if the account is in Copilot.",
  },
  {
    name: "AI assisted",
    detail: "Keep replies as editable suggestion cards inside the thread before anything sends.",
  },
  {
    name: "Human",
    detail: "Mute automation completely on this chat so only your team responds.",
  },
  {
    name: "Waiting for human",
    detail: "Flagged inside your Needs you filter until a teammate picks it up.",
  },
  {
    name: "Resolved",
    detail:
      "Archive the finished thread; a new message from the customer reopens it automatically.",
  },
];

const MODE_FAQS: FaqItem[] = [
  {
    q: "Can I switch modes later without losing my settings?",
    a: "Yes. Your catalog, tone, opening hours, escalation keywords, and permissions stay untouched. Switching between Copilot, Hybrid, and Autonomous takes one click.",
  },
  {
    q: "Which mode wins if a single chat has its own setting?",
    a: "The per-chat override always wins. For example, you can run Hybrid globally while pinning a VIP client’s thread to Human mode forever.",
  },
  {
    q: "Does Autonomous mode bypass blocked permissions?",
    a: "No. Even in Autonomous mode, any action set to Human approval or Blocked pauses and asks your team first.",
  },
];

function ModesPage() {
  const [active, setActive] = useState<AgentMode>("hybrid");
  const [failedImages, setFailedImages] = useState<Partial<Record<AgentMode, boolean>>>({});
  const selectedMode = MODES.find((m) => m.key === active)!;

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero + Interactive Preview */}
        <section className="border-b border-border bg-secondary/30 py-14 sm:py-20">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_1fr] lg:gap-12">
            <Reveal variant="left" immediate className="min-w-0">
              <p className="text-sm font-medium text-foreground">Reply modes</p>
              <h1 className="mt-4 max-w-xl text-balance text-[1.75rem] font-semibold leading-[1.18] tracking-[-0.03em] text-foreground sm:text-[2.2rem]">
                One AI engine. <span className="title-accent">Three ways</span> to run it.
              </h1>
              <p className="mt-4 max-w-lg text-[15.5px] leading-[1.7] text-muted-foreground">
                Pick one default mode for your entire account, then override it on any individual
                conversation whenever a customer needs a personal touch.
              </p>

              <div
                role="tablist"
                aria-label="Reply modes"
                className="mt-7 inline-flex max-w-full overflow-x-auto rounded-full border border-border bg-background p-1 [scrollbar-width:none]"
              >
                {MODE_ORDER.map((key) => {
                  const m = MODES.find((x) => x.key === key)!;
                  const isSelected = key === active;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={isSelected}
                      onClick={() => setActive(key)}
                      className={cn(
                        "shrink-0 cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition-colors sm:px-5",
                        isSelected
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
                  {selectedMode.description}
                </p>
                <ul className="mt-4 grid gap-2.5">
                  {selectedMode.points.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 text-[14.5px] text-muted-foreground"
                    >
                      <Check className="mt-1 size-4 shrink-0 text-foreground" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 text-xs text-muted-foreground">{MODE_CAPTIONS[active]}</p>
              </div>
            </Reveal>

            <Reveal variant="right" immediate delay={100} className="w-full min-w-0">
              <div key={`${active}-preview`} className="rise">
                <ModePreview mode={active} />
              </div>
            </Reveal>
          </div>
        </section>

        {/* Detailed Mode Scenes */}
        <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <div className="grid gap-16 sm:gap-22">
            {MODE_SCENES.map((scene, idx) => (
              <div key={scene.key} className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14">
                <div className={cn(idx % 2 === 1 && "lg:order-2")}>
                  <div className="overflow-hidden rounded-2xl border border-border bg-secondary">
                    {failedImages[scene.key] ? (
                      <div className="flex aspect-[4/3] w-full items-center justify-center p-8 text-center text-sm text-muted-foreground">
                        {scene.title}
                      </div>
                    ) : (
                      <img
                        src={scene.image}
                        alt={scene.alt}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => ({ ...prev, [scene.key]: true }))}
                        className="block aspect-[4/3] w-full object-cover"
                      />
                    )}
                  </div>
                </div>

                <div className={cn("max-w-lg", idx % 2 === 1 && "lg:order-1")}>
                  <p className="font-mono text-xs tabular-nums text-muted-foreground">
                    {scene.eyebrow}
                  </p>
                  <h2 className="mt-3 text-[1.35rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
                    {scene.title}
                  </h2>
                  <p className="mt-3 text-[15.5px] leading-[1.7] text-muted-foreground">
                    {scene.body}
                  </p>
                  <p className="mt-5 border-t border-border pt-4 text-[13.5px] text-muted-foreground">
                    <span className="font-medium text-foreground">Best for: </span>
                    {scene.bestFor}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Comparison Table */}
        <section className="border-y border-border bg-secondary/40 py-16 sm:py-22">
          <div className="mx-auto w-full max-w-6xl px-5 sm:px-8">
            <h2 className="text-[1.35rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.65rem]">
              Side-by-side comparison
            </h2>
            <p className="mt-2.5 max-w-xl text-[15px] text-muted-foreground">
              Every mode runs on the same knowledge base, working hours, and permission limits.
            </p>

            <div className="mt-8 min-w-0 overflow-x-auto rounded-2xl border border-border bg-card">
              <table className="w-full min-w-[620px] border-collapse text-left text-[14.5px]">
                <thead>
                  <tr className="border-b border-border bg-secondary/60 text-xs font-medium text-muted-foreground">
                    <th className="px-5 py-3.5">Behavior</th>
                    <th className="px-5 py-3.5">Copilot</th>
                    <th className="px-5 py-3.5">Hybrid</th>
                    <th className="px-5 py-3.5">Autonomous</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.dimension}>
                      <td className="px-5 py-4 font-medium text-foreground">{row.dimension}</td>
                      <td className="px-5 py-4 text-muted-foreground">{row.copilot}</td>
                      <td className="px-5 py-4 text-foreground">{row.hybrid}</td>
                      <td className="px-5 py-4 text-muted-foreground">{row.autonomous}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Per-chat Overrides */}
        <section className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 sm:py-22">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="text-sm font-medium text-foreground">Per-chat control</p>
              <h2 className="mt-2.5 text-[1.35rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
                Override any single conversation
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-muted-foreground">
                Inside the shared inbox, every chat header includes a handling menu so you can take
                over or hand back control in one tap.
              </p>
            </div>
            <div className="divide-y divide-border border-y border-border">
              {OVERRIDE_STATES.map((state) => (
                <div
                  key={state.name}
                  className="grid gap-1.5 py-4 sm:grid-cols-[10rem_1fr] sm:items-baseline sm:gap-6"
                >
                  <p className="text-sm font-semibold text-foreground">{state.name}</p>
                  <p className="text-[14.5px] leading-relaxed text-muted-foreground">
                    {state.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="border-t border-border bg-secondary/35 py-16 sm:py-20">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <h2 className="text-[1.35rem] font-semibold leading-snug tracking-[-0.025em] text-foreground sm:text-[1.6rem]">
                Questions about modes
              </h2>
              <p className="mt-3 text-[15px] text-muted-foreground">
                Not sure where to start? Copilot lets you test answers safely on real messages.
              </p>
            </div>
            <FaqList items={MODE_FAQS} />
          </div>
        </section>

        {/* CTA */}
        <section className="border-t border-border py-14 sm:py-16">
          <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-6 px-5 sm:px-8 lg:flex-row lg:items-center">
            <p className="max-w-xl text-[1.4rem] font-semibold leading-snug tracking-[-0.02em] text-foreground">
              Ready to pick your starting mode?
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="outline" size="lg" className="h-11 rounded-full px-6">
                <Link to="/features">All features</Link>
              </Button>
              <Button
                asChild
                size="lg"
                className="h-11 rounded-full bg-foreground px-6 text-background hover:bg-foreground/90"
              >
                <Link to="/auth">
                  Connect WhatsApp <ArrowRight className="ml-2 size-4" />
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
