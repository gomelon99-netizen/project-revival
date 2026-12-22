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

/** Right-side seamless WhatsApp phone mockup with one concise Copilot draft note. */
export function HeroVisual() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative mx-auto flex w-full max-w-[26rem] flex-col items-center justify-center sm:flex-row">
      <div
        className="motion-in-right flex w-full items-center justify-center"
        style={{ animationDelay: "120ms" }}
      >
        {imgFailed ? (
          <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-secondary p-8 text-center text-sm text-muted-foreground">
            <span>WhatsApp customer chat preview</span>
          </div>
        ) : (
          <img
            src={heroRelayMockupImg}
            alt="Hand holding a smartphone showing a live WhatsApp customer conversation handled through relay"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="aspect-square w-full max-w-[24rem] select-none object-contain mix-blend-multiply dark:rounded-2xl dark:mix-blend-normal"
          />
        )}
      </div>

      <div
        className="motion-in-up z-20 mt-3 w-full max-w-[20rem] sm:absolute sm:bottom-8 sm:-left-1 sm:mt-0 sm:max-w-[14.5rem]"
        style={{ animationDelay: "420ms" }}
      >
        <div className="rounded-xl border border-border bg-background/95 p-3 shadow-[var(--shadow-lift)] backdrop-blur-sm sm:float-slow sm:p-3.5">
          <p className="text-[11px] font-medium text-muted-foreground">Draft ready · Copilot</p>
          <p className="mt-1 text-[12.5px] font-medium leading-snug text-foreground sm:text-[13px]">
            “Yes, 4 in stock at $890. Want me to hold one for Saturday?”
          </p>
          <p className="mt-1.5 text-[11px] text-muted-foreground">Waits until you approve</p>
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
    label: "Link",
    title: "Connect your existing WhatsApp number",
    summary:
      "Open WhatsApp on your phone, tap Linked devices, and scan the QR code inside relay. Your existing number, chats, and phone app keep working normally.",
    highlight: "Takes about two minutes · Disconnect anytime",
  },
  {
    step: "02",
    icon: Globe,
    label: "Catalog",
    title: "Add your products, services, and store rules",
    summary:
      "Paste your website URL to import details quickly, or manage your products, services, stock counts, prices, opening hours, and delivery rules directly.",
    highlight: "Replies use your real business details instead of guessing",
  },
  {
    step: "03",
    icon: SlidersHorizontal,
    label: "Modes",
    title: "Choose how much relay handles on its own",
    summary:
      "Start safely in Copilot (drafts only), run Hybrid (handles routine questions and pauses for sensitive topics), or switch individual chats anytime.",
    highlight: "Override any conversation right from your inbox",
  },
  {
    step: "04",
    icon: ShieldCheck,
    label: "Handoff",
    title: "Keep humans in charge of sensitive moments",
    summary:
      "Refunds, custom discounts, upset messages, or keywords you choose pause the AI and assign the chat to a teammate. Follow-ups run only during open hours.",
    highlight: "Capped at 20 messages per minute — no bulk spam",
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
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-xl overflow-hidden rounded-2xl border-border p-0">
        <DialogHeader className="border-b border-border bg-secondary/50 px-5 py-4 text-left sm:px-6 sm:py-5">
          <DialogDescription className="text-xs font-medium text-muted-foreground">
            Step {stepIdx + 1} of {WALKTHROUGH_STEPS.length}
          </DialogDescription>
          <DialogTitle className="mt-1 font-display text-xl font-semibold text-foreground">
            How relay works
          </DialogTitle>
        </DialogHeader>

        <div className="px-5 py-5 sm:px-6 sm:py-6">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {WALKTHROUGH_STEPS.map((item, idx) => (
              <button
                key={item.step}
                type="button"
                onClick={() => setStepIdx(idx)}
                className={cn(
                  "cursor-pointer rounded-lg border px-3 py-2 text-left transition-colors",
                  idx === stepIdx
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground",
                )}
              >
                <span className="block font-mono text-[11px]">{item.step}</span>
                <span className="mt-0.5 block truncate text-xs font-medium">{item.label}</span>
              </button>
            ))}
          </div>

          <div key={current.step} className="rise mt-5 border-y border-border py-5">
            <div className="flex items-start gap-4">
              <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-secondary text-foreground">
                <Icon className="size-4.5" />
              </div>
              <div>
                <h4 className="font-display text-base font-semibold text-foreground">
                  {current.title}
                </h4>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {current.summary}
                </p>
                <p className="mt-3 flex items-center gap-2 text-xs font-medium text-foreground">
                  <Check className="size-3.5 shrink-0" />
                  <span>{current.highlight}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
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
                  Next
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
