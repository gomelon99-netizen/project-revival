import { cn } from "@/lib/utils";

/** Two soft overlapping circles: two people, one conversation. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7", className)}>
      <circle cx="12" cy="17" r="8.5" className="fill-primary" />
      <circle cx="20" cy="15" r="8.5" className="fill-clay" fillOpacity="0.82" />
      <circle cx="16" cy="16" r="4.2" className="fill-background" fillOpacity="0.9" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className="font-display text-[1.4rem] lowercase leading-none tracking-tight text-foreground">
        relay
      </span>
    </span>
  );
}
