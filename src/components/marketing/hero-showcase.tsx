import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Globe, QrCode, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { useState } from "react";

import heroAsset from "@/assets/images/hero-relay-violet.webp.asset.json";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Small mosaic tile for the floating Copilot card. */
function RelayMosaicThumb() {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className="h-full w-full">
      <rect width="120" height="120" className="fill-sv-lav" />
      <rect width="60" height="60" className="fill-sv-indigo" />
      <circle cx="30" cy="30" r="20" className="fill-sv-sun" />
      <rect x="60" width="60" height="60" className="fill-sv-coral" />
      <path d="M60 60 A60 60 0 0 1 120 0 L120 60 Z" className="fill-sv-plum" />
      <rect y="60" width="60" height="60" className="fill-sv-orchid" />
      <path d="M0 120 A60 60 0 0 1 60 60 L60 120 Z" className="fill-sv-lav" />
      <circle cx="90" cy="90" r="20" className="fill-sv-violet" />
      <circle cx="90" cy="90" r="9" className="fill-sv-lav" />
    </svg>
  );
}

/** Hand-held WhatsApp chat on a violet blob, with the frosted Copilot card overlapping it. */
export function HeroVisual() {
  return (
    <div className="relative mx-auto flex w-full max-w-[36rem] items-center justify-center">
      <img
        src={heroAsset.url}
        alt="Hand holding a smartphone showing a live WhatsApp customer conversation with Oak & Linen handled through relay"
        width={1100}
        height={1100}
        fetchPriority="high"
        decoding="async"
        className="aspect-square w-full select-none object-contain mix-blend-multiply"
      />

      <div className="float-slow absolute bottom-[19%] left-0 z-20 flex max-w-[16.5rem] items-center gap-3 rounded-2xl border border-white/70 bg-white/75 p-3 shadow-[var(--sv-shadow-card)] backdrop-blur-md sm:-left-6 sm:max-w-[18.5rem] sm:p-3.5">
        <div className="size-14 shrink-0 overflow-hidden rounded-xl">
          <RelayMosaicThumb />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-primary">Draft ready · Copilot</p>
          <p className="mt-0.5 text-[12.5px] font-semibold leading-tight text-foreground">
            “Reserve one for 2:00 pm?”
          </p>
          <p className="mt-1 text-[10.5px] text-muted-foreground">
            Waits until you tap Use or Edit
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

const WALKTHROUGH_STEPS = [
  {
    step: "01",
    icon: QrCode,
    title: "Link your existing WhatsApp in two minutes",
    summary:
      "Open WhatsApp -> Linked devices on your phone and scan a QR code inside relay. Your existing number, phone app, and message history stay untouched.",
    highlight: "Session keys encrypted at rest with AES-256-GCM · Disconnect anytime",
  },
  {
    step: "02",
    icon: Globe,
    title: "Train relay on your website, catalog & policies",
    summary:
      "Paste your store URL for automatic import or enter products, variants, stock counts, branch landmarks, opening hours, and delivery rules.",
    highlight: "Answers strictly from verified business data—never invented prices",
  },
  {
    step: "03",
    icon: SlidersHorizontal,
    title: "Pick Copilot, Hybrid, or Autonomous per chat",
    summary:
      "Start safely in Copilot (drafts only), run Hybrid (auto-replies to routine questions while pausing for approval on refunds), or switch individual chats anytime.",
    highlight: "Custom agent name, 6 tones, greeting & sign-off matched to your team",
  },
  {
    step: "04",
    icon: ShieldCheck,
    title: "Enforce 7 permissions, escalation & quiet follow-ups",
    summary:
      "Keywords like refund or manager, upset tone, or outside-hours messages pause AI and route round-robin to teammates. Quiet leads receive polite follow-ups.",
    highlight: "Capped at 20 messages/minute—built for real customer conversations",
  },
];

export function WalkthroughDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const current = WALKTHROUGH_STEPS[stepIdx] ?? WALKTHROUGH_STEPS[0]!;
  const Icon = current.icon;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="site-violet max-w-xl overflow-hidden rounded-2xl border-border p-0">
        <DialogHeader className="border-b border-border bg-secondary/70 px-6 py-5 text-left">
          <div className="inline-flex w-fit items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-semibold text-foreground">
            Interactive Walkthrough · Step {stepIdx + 1} of {WALKTHROUGH_STEPS.length}
          </div>
          <DialogTitle className="mt-2 font-display text-xl font-bold text-foreground">
            How relay handles your WhatsApp inbox
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            Click through the four core steps from pairing your phone to safe AI handoffs.
          </DialogDescription>
        </DialogHeader>

        <div className="px-6 py-6">
          {/* Step pills */}
          <div className="grid grid-cols-4 gap-2">
            {WALKTHROUGH_STEPS.map((item, idx) => (
              <button
                key={item.step}
                type="button"
                onClick={() => setStepIdx(idx)}
                className={cn(
                  "cursor-pointer rounded-xl border px-3 py-2 text-left transition-colors",
                  idx === stepIdx
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground",
                )}
              >
                <span className="block font-mono text-[11px] font-semibold">{item.step}</span>
                <span className="mt-0.5 block truncate text-[11px] font-medium">
                  {idx === 0
                    ? "Link QR"
                    : idx === 1
                      ? "Knowledge"
                      : idx === 2
                        ? "Modes"
                        : "Guardrails"}
                </span>
              </button>
            ))}
          </div>

          {/* Active step card */}
          <div
            key={current.step}
            className="rise mt-5 rounded-2xl border border-border bg-card p-5"
          >
            <div className="flex items-start gap-4">
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                <Icon className="size-5" />
              </div>
              <div>
                <h4 className="font-display text-base font-bold text-foreground">
                  {current.title}
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {current.summary}
                </p>
                <div className="mt-4 inline-flex items-center gap-2 rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium text-foreground">
                  <Check className="size-3.5 text-primary" />
                  <span>{current.highlight}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={stepIdx === 0}
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                className="rounded-full px-4"
              >
                Previous
              </Button>
              {stepIdx < WALKTHROUGH_STEPS.length - 1 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setStepIdx((i) => Math.min(WALKTHROUGH_STEPS.length - 1, i + 1))}
                  className="rounded-full px-4"
                >
                  Next step
                </Button>
              )}
            </div>

            <Button
              asChild
              size="sm"
              className="rounded-full bg-primary px-5 text-primary-foreground hover:bg-primary/90"
            >
              <Link to="/auth" onClick={() => onOpenChange(false)}>
                Connect WhatsApp
                <ArrowRight className="ml-1.5 size-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
