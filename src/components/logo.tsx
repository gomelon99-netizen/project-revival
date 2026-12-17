import { cn } from "@/lib/utils";

type LogoTone = "default" | "mono" | "inverted";

/** Clean geometric relay mark: two interlocking rounded nodes representing customer + team. */
export function LogoMark({ className, tone = "default" }: { className?: string; tone?: LogoTone }) {
  const firstRectClass =
    tone === "inverted" ? "fill-white" : tone === "mono" ? "fill-foreground" : "fill-primary";
  const secondRectClass =
    tone === "inverted"
      ? "fill-white/20 stroke-white"
      : tone === "mono"
        ? "fill-foreground/12 stroke-foreground"
        : "fill-foreground/15 stroke-primary";

  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={cn("size-6 shrink-0", className)}>
      <rect x="2" y="6" width="14" height="14" rx="4" className={firstRectClass} />
      <rect
        x="12"
        y="8"
        width="14"
        height="14"
        rx="4"
        className={secondRectClass}
        strokeWidth="1.75"
      />
    </svg>
  );
}

export function Logo({ className, tone = "default" }: { className?: string; tone?: LogoTone }) {
  return (
    <span className={cn("inline-flex items-center gap-2 whitespace-nowrap shrink-0", className)}>
      <LogoMark tone={tone} />
      <span
        className={cn(
          "font-display text-[1.25rem] font-semibold lowercase leading-none tracking-[-0.03em]",
          tone === "inverted" ? "text-white" : "text-foreground",
        )}
      >
        relay
      </span>
    </span>
  );
}
