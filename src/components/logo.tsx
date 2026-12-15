import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8", className)}>
      <rect width="32" height="32" rx="9" className="fill-primary" />
      <path
        className="fill-primary-foreground"
        d="M9 8.5h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7.2l-4.6 3.4a.75.75 0 0 1-1.2-.6v-2.8H9a3 3 0 0 1-3-3v-8a3 3 0 0 1 3-3Z"
      />
      <path
        className="stroke-primary"
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="m11.5 15.5 3 3 6-6"
      />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-lg font-semibold tracking-tight text-foreground">Relay</span>
    </span>
  );
}
