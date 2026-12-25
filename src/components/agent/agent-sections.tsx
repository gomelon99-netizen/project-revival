import { Minus, Plus } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export function SectionBlock({
  action,
  children,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-6">
      {action && <div className="flex justify-end">{action}</div>}
      <div className="space-y-6">{children}</div>
    </section>
  );
}

export function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <Label htmlFor={htmlFor} className="text-xs font-medium text-foreground sm:text-[13px]">
          {label}
        </Label>
        {hint && (
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{hint}</span>
        )}
      </div>
      {children}
    </div>
  );
}

export function Counter({
  value,
  min = 1,
  max,
  onChange,
  label,
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (next: number) => void;
  label: string;
}) {
  return (
    <div
      className="inline-flex h-9 items-center rounded-md border border-input bg-background"
      role="group"
      aria-label={label}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 rounded-l-md rounded-r-none text-muted-foreground hover:text-foreground"
        aria-label={`Decrease ${label}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus className="size-3.5" />
      </Button>
      <span className="min-w-10 border-x border-border px-2 text-center font-mono text-xs font-medium tabular-nums text-foreground sm:text-sm">
        {value}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 rounded-l-none rounded-r-md text-muted-foreground hover:text-foreground"
        aria-label={`Increase ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="size-3.5" />
      </Button>
    </div>
  );
}
