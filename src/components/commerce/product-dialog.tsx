import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { BusinessProduct } from "@/lib/agent/types";
import { makeId } from "@/lib/commerce/catalog";

interface ProductDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: BusinessProduct | null;
  saving: boolean;
  onSubmit: (product: BusinessProduct) => Promise<void>;
}

const emptyForm = (): BusinessProduct => ({
  id: makeId("prod"),
  name: "",
  description: "",
  price: "",
  stock: "",
  sku: "",
  category: "",
  status: "active",
  lowStockThreshold: 5,
  variants: [],
});

export function ProductDialog({
  open,
  onOpenChange,
  initial,
  saving,
  onSubmit,
}: ProductDialogProps) {
  const [form, setForm] = useState<BusinessProduct>(emptyForm);

  useEffect(() => {
    if (open) {
      setForm(
        initial
          ? {
              ...initial,
              id: initial.id || makeId("prod"),
              status: initial.status ?? "active",
              lowStockThreshold: initial.lowStockThreshold ?? 5,
              variants: initial.variants.map((v) => ({ ...v })),
            }
          : emptyForm(),
      );
    }
  }, [open, initial]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) return;
    await onSubmit({
      ...form,
      id: form.id || makeId("prod"),
      name: form.name.trim(),
      description: form.description.trim(),
      price: form.price.trim(),
      stock: form.stock.trim(),
      sku: form.sku?.trim() || undefined,
      category: form.category?.trim() || undefined,
      variants: form.variants
        .filter((v) => v.name.trim() || v.price.trim() || v.stock.trim())
        .map((v) => ({
          name: v.name.trim(),
          price: v.price.trim(),
          stock: v.stock.trim(),
          sku: v.sku?.trim() || undefined,
        })),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1.5rem)] overflow-y-auto p-4 sm:w-full sm:max-w-xl sm:p-6">
        <DialogHeader className="text-left">
          <DialogTitle className="text-base sm:text-lg">
            {initial ? "Edit product" : "Add product"}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            Products saved here appear in Business profile and are used live by your AI agent when
            quoting prices, checking stock, and creating orders.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void submit(e)} className="space-y-3 sm:space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="col-span-2 space-y-1">
              <Label htmlFor="prod-name" className="text-xs sm:text-sm">
                Product name
              </Label>
              <Input
                id="prod-name"
                required
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Walnut Dining Chair"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="prod-price" className="text-xs sm:text-sm">
                Unit price
              </Label>
              <Input
                id="prod-price"
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                placeholder="$180"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="prod-stock" className="text-xs sm:text-sm">
                Stock qty
              </Label>
              <Input
                id="prod-stock"
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={form.stock}
                onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                placeholder="12 or Made to order"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="prod-sku" className="text-xs sm:text-sm">
                SKU (optional)
              </Label>
              <Input
                id="prod-sku"
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={form.sku ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                placeholder="WDC-001"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="prod-category" className="text-xs sm:text-sm">
                Category
              </Label>
              <Input
                id="prod-category"
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={form.category ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                placeholder="Furniture"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="prod-status" className="text-xs sm:text-sm">
                Catalog status
              </Label>
              <select
                id="prod-status"
                value={form.status ?? "active"}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    status: e.target.value as "active" | "draft" | "archived",
                  }))
                }
                className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm"
              >
                <option value="active">Active (AI can quote &amp; sell)</option>
                <option value="draft">Draft (hidden from AI)</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="prod-threshold" className="text-xs sm:text-sm">
                Low stock alert below
              </Label>
              <Input
                id="prod-threshold"
                type="number"
                min={0}
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={form.lowStockThreshold ?? 5}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    lowStockThreshold: Math.max(0, Number.parseInt(e.target.value || "0", 10) || 0),
                  }))
                }
              />
            </div>
            <div className="col-span-2 space-y-1">
              <Label htmlFor="prod-desc" className="text-xs sm:text-sm">
                Description
              </Label>
              <Textarea
                id="prod-desc"
                rows={3}
                className="text-xs sm:text-sm"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Dimensions, materials, lead time, or care instructions."
              />
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-border bg-secondary/40 p-2.5 sm:space-y-2.5 sm:p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">Variants (optional)</p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                onClick={() =>
                  setForm((f) => ({
                    ...f,
                    variants: [...f.variants, { name: "", price: "", stock: "", sku: "" }],
                  }))
                }
              >
                <Plus className="size-3.5" /> Add variant
              </Button>
            </div>
            {form.variants.length === 0 ? (
              <p className="text-[11px] text-muted-foreground sm:text-xs">
                Add sizes, finishes, or weights if they carry separate stock or pricing.
              </p>
            ) : (
              <div className="space-y-2">
                {form.variants.map((variant, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-2 gap-1.5 rounded-md border border-border bg-background p-2 sm:grid-cols-[1.2fr_0.8fr_0.8fr_0.8fr_auto] sm:gap-2 sm:border-0 sm:bg-transparent sm:p-0"
                  >
                    <Input
                      aria-label="Variant name"
                      placeholder="Oak finish"
                      className="col-span-2 h-8 text-xs sm:col-span-1 sm:h-9 sm:text-sm"
                      value={variant.name}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          variants: f.variants.map((v, i) =>
                            i === index ? { ...v, name: e.target.value } : v,
                          ),
                        }))
                      }
                    />
                    <Input
                      aria-label="Variant price"
                      placeholder="Price"
                      className="h-8 text-xs sm:h-9 sm:text-sm"
                      value={variant.price}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          variants: f.variants.map((v, i) =>
                            i === index ? { ...v, price: e.target.value } : v,
                          ),
                        }))
                      }
                    />
                    <Input
                      aria-label="Variant stock"
                      placeholder="Stock"
                      className="h-8 text-xs sm:h-9 sm:text-sm"
                      value={variant.stock}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          variants: f.variants.map((v, i) =>
                            i === index ? { ...v, stock: e.target.value } : v,
                          ),
                        }))
                      }
                    />
                    <div className="col-span-2 flex gap-1.5 sm:col-span-2 sm:gap-2">
                      <Input
                        aria-label="Variant SKU"
                        placeholder="SKU"
                        className="h-8 flex-1 text-xs sm:h-9 sm:text-sm"
                        value={variant.sku ?? ""}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            variants: f.variants.map((v, i) =>
                              i === index ? { ...v, sku: e.target.value } : v,
                            ),
                          }))
                        }
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0 sm:size-9"
                        aria-label="Remove variant"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            variants: f.variants.filter((_, i) => i !== index),
                          }))
                        }
                      >
                        <Trash2 className="size-3.5 sm:size-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter className="grid grid-cols-2 gap-2 sm:flex sm:flex-row sm:justify-end sm:space-x-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs sm:h-9 sm:text-sm"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              className="h-8 text-xs sm:h-9 sm:text-sm"
              disabled={saving || !form.name.trim()}
            >
              {saving ? "Saving…" : initial ? "Save changes" : "Create product"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
