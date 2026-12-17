import { cn } from "@/lib/utils";

/** Clean geometric relay mark: two interlocking rounded nodes representing customer + team. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true" className={cn("size-6 shrink-0", className)}>
      <rect x="2" y="6" width="14" height="14" rx="4" className="fill-primary" />
      <rect
        x="12"
        y="8"
        width="14"
        height="14"
        rx="4"
        className="fill-foreground/15 stroke-primary"
        strokeWidth="1.75"
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 whitespace-nowrap shrink-0", className)}>
      <LogoMark />
      <span className="font-display text-[1.25rem] font-semibold lowercase leading-none tracking-[-0.03em] text-foreground">
        relay
      </span>
    </span>
  );
}
