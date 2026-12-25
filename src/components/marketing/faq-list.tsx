import { ChevronDown, Minus, Plus } from "lucide-react";
import { useId, useState } from "react";

import { cn } from "@/lib/utils";

export interface FaqItem {
  q: string;
  a: string;
}

interface FaqListProps {
  items: FaqItem[];
  className?: string;
  /** "lines" is a ruled, numbered list; "rows" is a plain ruled list with a chevron. */
  variant?: "lines" | "rows";
  /** Index of the question open at first, or null for none. */
  defaultOpen?: number | null;
}

export function FaqList({ items, className, variant = "lines", defaultOpen = 0 }: FaqListProps) {
  const [open, setOpen] = useState<number | null>(defaultOpen);
  const baseId = useId();
  const cards = variant === "rows";

  return (
    <div className={cn(cards ? "" : "border-t border-border", className)}>
      {items.map((item, i) => {
        const isOpen = open === i;
        const panelId = `${baseId}-panel-${i}`;
        return (
          <div key={item.q} className={cn("border-b border-border", cards && "px-1 sm:px-3")}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              aria-controls={panelId}
              className="group flex w-full cursor-pointer items-start gap-4 py-5 text-left"
            >
              {!cards && (
                <span className="mt-1 w-6 shrink-0 font-mono text-[12px] tabular-nums text-muted-foreground">
                  {String(i + 1).padStart(2, "0")}
                </span>
              )}
              <span
                className={cn(
                  "flex-1 font-display leading-snug transition-colors",
                  cards
                    ? "text-[15px] font-bold group-hover:text-primary-ink"
                    : "text-base font-medium group-hover:text-foreground/75 sm:text-[1.125rem]",
                  cards && isOpen ? "text-primary-ink" : "text-foreground",
                )}
              >
                {item.q}
              </span>
              {cards ? (
                <ChevronDown
                  className={cn(
                    "mt-1 size-4 shrink-0 transition-transform",
                    isOpen ? "rotate-180 text-primary-ink" : "text-foreground",
                  )}
                />
              ) : (
                <span
                  className={cn(
                    "mt-0.5 grid size-7 shrink-0 place-items-center rounded-md border transition-colors",
                    isOpen
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-foreground",
                  )}
                >
                  {isOpen ? <Minus className="size-3.5" /> : <Plus className="size-3.5" />}
                </span>
              )}
            </button>
            <div
              id={panelId}
              className={cn(
                "grid transition-[grid-template-rows] duration-200 ease-out",
                isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
              )}
            >
              <div className="overflow-hidden">
                <p
                  className={cn(
                    "max-w-2xl pb-6 text-[15px] leading-relaxed text-muted-foreground",
                    !cards && "pl-10",
                  )}
                >
                  {item.a}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
