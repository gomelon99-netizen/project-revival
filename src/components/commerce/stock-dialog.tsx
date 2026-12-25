import * as SelectPrimitive from "@radix-ui/react-select";
import { ChevronDown, Package, Plus, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import type { BusinessProduct } from "@/lib/agent/types";
import {
  flattenInventoryRows,
  parseStockCount,
  stockHealth,
  type InventorySkuRow,
} from "@/lib/commerce/catalog";
import { cn } from "@/lib/utils";

export type StockAdjustMode = "add" | "set" | "remove";

export interface StockAdjustmentUpdate {
  productIndex: number;
  variantIndex: number | null;
  nextStock: string;
}

interface StockLineDraft {
  rowKey: string;
  mode: StockAdjustMode;
  amount: string;
}

interface StockDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: BusinessProduct[];
  initialRowKey?: string | null | undefined;
  saving: boolean;
  onGoToProducts: () => void;
  onSubmit: (updates: StockAdjustmentUpdate[]) => Promise<void>;
}

const MODE_LABELS: { id: StockAdjustMode; label: string; hint: string }[] = [
  { id: "add", label: "Add (+)", hint: "Restock units received" },
  { id: "set", label: "Set (=)", hint: "Set exact stock count" },
  { id: "remove", label: "Remove (-)", hint: "Deduct damaged or lost" },
];

const QUICK_ADD_AMOUNTS = [5, 10, 25, 50] as const;

const HEALTH_TEXT: Record<InventorySkuRow["health"], { label: string; className: string }> = {
  in_stock: { label: "In stock", className: "text-emerald-700 dark:text-emerald-400" },
  low: { label: "Low stock", className: "text-amber-700 dark:text-amber-400" },
  out: { label: "Out of stock", className: "text-destructive" },
  untracked: { label: "Untracked", className: "text-muted-foreground" },
};

function computeNextCount(
  currentStockText: string,
  mode: StockAdjustMode,
  amountRaw: string,
): number | null {
  const parsedAmount = Number.parseInt(amountRaw.trim(), 10);
  if (!Number.isFinite(parsedAmount) || parsedAmount < 0) return null;
  const currentCount = parseStockCount(currentStockText) ?? 0;
  if (mode === "add") return currentCount + parsedAmount;
  if (mode === "remove") return Math.max(0, currentCount - parsedAmount);
  return parsedAmount;
}

export function StockDialog({
  open,
  onOpenChange,
  products,
  initialRowKey,
  saving,
  onGoToProducts,
  onSubmit,
}: StockDialogProps) {
  const inventoryOptions = useMemo(() => flattenInventoryRows(products), [products]);
  const optionByKey = useMemo(
    () => new Map(inventoryOptions.map((row) => [row.rowKey, row])),
    [inventoryOptions],
  );

  const [lines, setLines] = useState<StockLineDraft[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const shouldScrollRef = useRef(false);

  useEffect(() => {
    if (!open) return;
    const defaultRow =
      (initialRowKey && optionByKey.has(initialRowKey)
        ? initialRowKey
        : inventoryOptions[0]?.rowKey) ?? "";
    setLines([{ rowKey: defaultRow, mode: "add", amount: "10" }]);
  }, [open, initialRowKey, inventoryOptions, optionByKey]);

  useEffect(() => {
    if (!shouldScrollRef.current) return;
    shouldScrollRef.current = false;
    const container = scrollRef.current;
    if (!container) return;
    requestAnimationFrame(() => {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    });
  }, [lines.length]);

  const updateLine = (index: number, patch: Partial<StockLineDraft>) => {
    setLines((prev) => prev.map((line, i) => (i === index ? { ...line, ...patch } : line)));
  };

  const addLine = () => {
    const usedKeys = new Set(lines.map((l) => l.rowKey));
    const unused = inventoryOptions.find((opt) => !usedKeys.has(opt.rowKey)) ?? inventoryOptions[0];
    shouldScrollRef.current = true;
    setLines((prev) => [...prev, { rowKey: unused?.rowKey ?? "", mode: "add", amount: "10" }]);
  };

  const removeLine = (index: number) => {
    setLines((prev) => prev.filter((_, i) => i !== index));
  };

  const resolvedUpdates = useMemo(() => {
    const out: StockAdjustmentUpdate[] = [];
    for (const line of lines) {
      const target = optionByKey.get(line.rowKey);
      if (!target) continue;
      const nextCount = computeNextCount(target.stock, line.mode, line.amount);
      if (nextCount === null) continue;
      out.push({
        productIndex: target.productIndex,
        variantIndex: target.variantIndex,
        nextStock: String(nextCount),
      });
    }
    return out;
  }, [lines, optionByKey]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (resolvedUpdates.length === 0) return;
    await onSubmit(resolvedUpdates);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-xl sm:w-full sm:max-w-xl sm:rounded-2xl [&>button:last-child]:hidden">
        <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-5 sm:pt-4">
          <div className="min-w-0">
            <DialogTitle className="text-base font-semibold tracking-tight text-foreground">
              Record Stock
            </DialogTitle>
            <DialogDescription className="sr-only">
              Record restocks, physical counts, or stock deductions for existing products.
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Close"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring/40"
          >
            <X className="size-4" />
          </DialogClose>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex min-h-0 flex-1 flex-col">
          <div
            ref={scrollRef}
            className="modal-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-2.5 sm:px-5"
          >
            {inventoryOptions.length === 0 ? (
              <div className="rounded-xl border border-border bg-card p-5 text-center sm:p-6">
                <div className="mx-auto flex size-10 items-center justify-center rounded-lg border border-border bg-muted/40 text-muted-foreground">
                  <Package className="size-4" />
                </div>
                <p className="mt-3 text-sm font-semibold text-foreground">
                  No existing products yet
                </p>
                <p className="mx-auto mt-1 max-w-xs text-xs text-muted-foreground">
                  Stock can only be recorded for existing catalog products. Add a product first,
                  then record its inventory here.
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="mt-4 h-8 rounded-lg px-3.5 text-xs"
                  onClick={() => {
                    onOpenChange(false);
                    onGoToProducts();
                  }}
                >
                  Go to Products
                </Button>
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-border bg-card p-3.5 sm:p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Stock Adjustments</p>
                    <p className="text-xs text-muted-foreground">
                      Update stock levels for one or more existing products.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addLine}
                    className="h-8 shrink-0 gap-1.5 rounded-lg border-border bg-background px-2.5 text-xs font-medium text-foreground shadow-none hover:bg-muted/60"
                  >
                    <Plus className="size-3.5" />
                    Add Item
                  </Button>
                </div>

                <div className="space-y-3">
                  {lines.map((line, idx) => {
                    const selected = optionByKey.get(line.rowKey);
                    const currentCount = selected ? parseStockCount(selected.stock) : null;
                    const nextCount = selected
                      ? computeNextCount(selected.stock, line.mode, line.amount)
                      : null;
                    const nextHealth =
                      selected && nextCount !== null
                        ? stockHealth(String(nextCount), selected.threshold)
                        : null;

                    return (
                      <div
                        key={`stock-line-${idx}`}
                        className="space-y-2.5 rounded-lg border border-border bg-muted/20 p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Label className="text-xs font-semibold text-foreground">
                            Existing Product {lines.length > 1 ? `#${idx + 1}` : ""}
                          </Label>
                          {lines.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Remove item"
                              className="size-6 rounded-md text-muted-foreground hover:text-destructive"
                              onClick={() => removeLine(idx)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </div>

                        <Select
                          value={line.rowKey}
                          onValueChange={(value) => updateLine(idx, { rowKey: value })}
                        >
                          <SelectPrimitive.Trigger
                            className={cn(
                              "flex h-9 w-full cursor-pointer items-center justify-between overflow-hidden rounded-lg border border-border bg-background text-left text-sm transition-colors hover:bg-muted/20 focus:outline-hidden focus:ring-2 focus:ring-ring/40",
                            )}
                          >
                            <span className="truncate px-3 text-foreground">
                              <SelectValue placeholder="Choose a product" />
                            </span>
                            <span className="flex h-full shrink-0 items-center border-l border-border px-2.5 text-muted-foreground">
                              <ChevronDown className="size-4" />
                            </span>
                          </SelectPrimitive.Trigger>
                          <SelectContent>
                            {inventoryOptions.map((opt) => (
                              <SelectItem key={opt.rowKey} value={opt.rowKey}>
                                {opt.productName}
                                {opt.variantName ? ` — ${opt.variantName}` : ""} ·{" "}
                                {opt.numericStock !== null
                                  ? `${opt.numericStock} in stock`
                                  : "Untracked"}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_9rem]">
                          <div className="space-y-1">
                            <span className="block text-[11px] font-medium text-muted-foreground">
                              Action
                            </span>
                            <div className="grid grid-cols-3 rounded-lg border border-border bg-background p-0.5">
                              {MODE_LABELS.map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  title={m.hint}
                                  onClick={() => updateLine(idx, { mode: m.id })}
                                  className={cn(
                                    "cursor-pointer rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
                                    line.mode === m.id
                                      ? "bg-foreground text-background"
                                      : "text-muted-foreground hover:text-foreground",
                                  )}
                                >
                                  {m.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <Label
                              htmlFor={`stock-qty-${idx}`}
                              className="block text-[11px] font-medium text-muted-foreground"
                            >
                              {line.mode === "set" ? "New count" : "Units"}
                            </Label>
                            <Input
                              id={`stock-qty-${idx}`}
                              type="number"
                              min={0}
                              inputMode="numeric"
                              required
                              className="h-9 rounded-lg border-border bg-background px-3 font-mono text-sm tabular-nums shadow-none"
                              value={line.amount}
                              onChange={(e) => updateLine(idx, { amount: e.target.value })}
                              placeholder="0"
                            />
                          </div>
                        </div>

                        {line.mode === "add" && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-muted-foreground">Quick add:</span>
                            {QUICK_ADD_AMOUNTS.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() =>
                                  updateLine(idx, {
                                    amount: String(
                                      (Number.parseInt(line.amount || "0", 10) || 0) + preset,
                                    ),
                                  })
                                }
                                className="cursor-pointer rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-foreground transition-colors hover:bg-muted"
                              >
                                +{preset}
                              </button>
                            ))}
                          </div>
                        )}

                        {selected && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2 text-xs">
                            <span className="text-muted-foreground">
                              Current:{" "}
                              <span className="font-mono font-medium tabular-nums text-foreground">
                                {currentCount !== null ? `${currentCount} units` : "Untracked"}
                              </span>
                            </span>
                            {nextCount !== null && nextHealth && (
                              <span className="font-mono font-semibold tabular-nums text-foreground">
                                New stock: {nextCount}{" "}
                                <span
                                  className={cn(
                                    "font-sans font-medium",
                                    HEALTH_TEXT[nextHealth].className,
                                  )}
                                >
                                  ({HEALTH_TEXT[nextHealth].label})
                                </span>
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="grid shrink-0 grid-cols-2 gap-2 px-4 pb-4 pt-2 sm:flex sm:flex-row sm:justify-end sm:space-x-0 sm:px-5 sm:pb-5">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg border-border bg-background px-4 text-sm font-medium text-foreground shadow-none hover:bg-muted/60"
            >
              Cancel
            </Button>
            {inventoryOptions.length > 0 && (
              <Button
                type="submit"
                disabled={saving || resolvedUpdates.length === 0}
                className="h-9 rounded-lg bg-foreground px-4 text-sm font-medium text-background shadow-none hover:bg-foreground/90"
              >
                {saving
                  ? "Saving…"
                  : resolvedUpdates.length > 1
                    ? `Save ${resolvedUpdates.length} Updates`
                    : "Save Stock"}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
