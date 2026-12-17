import { Link } from "@tanstack/react-router";
import { ArrowRight, Check, Globe, QrCode, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { useState } from "react";

import heroRelayMockupImg from "@/assets/images/hero_relay_global_1797506560480.jpg";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Geometric relay mosaic thumbnail for the floating frosted Copilot card. */
function RelayMosaicThumb() {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className="h-full w-full object-cover">
      <rect width="120" height="120" fill="#f4f4f1" />
      <rect x="0" y="0" width="60" height="60" fill="#141413" />
      <circle cx="30" cy="30" r="20" fill="#ffffff" />
      <rect x="60" y="0" width="60" height="60" fill="#e4e4df" />
      <circle cx="90" cy="30" r="16" fill="#141413" />
      <rect x="0" y="60" width="60" height="60" fill="#272725" />
      <path d="M0 120 A60 60 0 0 1 60 60 L60 120 Z" fill="#d8d8d2" />
      <rect x="60" y="60" width="60" height="60" fill="#ffffff" />
      <circle cx="90" cy="90" r="20" fill="#141413" />
      <circle cx="90" cy="90" r="9" fill="#ffffff" />
    </svg>
  );
}

/** Right-side seamless WhatsApp chat & hand mockup + overlapping frosted Copilot card. */
export function HeroVisual() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative mx-auto flex w-full max-w-[35rem] items-center justify-center">
      {/* Subtle floating edge dots */}
      <span
        aria-hidden="true"
        className="float-slow-delayed pointer-events-none absolute right-6 top-16 size-3 rounded-full bg-foreground/15"
      />
      <span
        aria-hidden="true"
        className="float-slow pointer-events-none absolute bottom-16 right-8 size-2.5 rounded-full bg-foreground/30"
      />

      {/* Seamless borderless studio mockup on pure white canvas (no card box) */}
      {imgFailed ? (
        <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-3xl bg-secondary p-8 text-center text-sm text-muted-foreground">
          <span>WhatsApp AI customer chat preview</span>
        </div>
      ) : (
        <img
          src={heroRelayMockupImg}
          alt="Hand holding a smartphone showing a live WhatsApp customer conversation with Oak & Linen handled through relay"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="aspect-square w-full max-w-[33rem] select-none object-contain mix-blend-multiply dark:rounded-3xl dark:mix-blend-normal"
        />
      )}

      {/* Overlapping lower-left frosted floating card without any sparkle icon */}
      <div className="float-slow absolute bottom-14 left-0 z-20 flex max-w-[16rem] items-center gap-3 rounded-2xl border border-border/80 bg-white/90 p-3 shadow-[0_22px_50px_-14px_rgba(20,20,19,0.2)] backdrop-blur-md sm:-left-2 sm:max-w-[18rem] sm:p-3.5 dark:border-border dark:bg-card/90">
        <div className="size-12 shrink-0 overflow-hidden rounded-xl border border-border/70">
          <RelayMosaicThumb />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-foreground">Draft ready · Copilot</p>
          <p className="mt-0.5 text-[11.5px] font-semibold leading-tight text-foreground">
            “Reserve one for 2:00 pm?”
          </p>
          <p className="mt-1 text-[10px] text-muted-foreground">Waits until you tap Use or Edit</p>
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
      <DialogContent className="max-w-xl overflow-hidden rounded-2xl border-border p-0">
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
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground",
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
              <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-foreground">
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
                  <Check className="size-3.5 text-foreground" />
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
              className="rounded-full bg-foreground px-5 text-background hover:bg-foreground/90"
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
