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
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit product" : "Add product"}</DialogTitle>
          <DialogDescription>
            Products saved here appear in Business profile and are used live by your AI agent when
            quoting prices, checking stock, and creating orders.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="prod-name">Product name</Label>
              <Input
                id="prod-name"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Walnut Dining Chair"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-price">Unit price</Label>
              <Input
                id="prod-price"
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                placeholder="$180"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-stock">Stock quantity</Label>
              <Input
                id="prod-stock"
                value={form.stock}
                onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                placeholder="12 or Made to order"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-sku">SKU (optional)</Label>
              <Input
                id="prod-sku"
                value={form.sku ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                placeholder="WDC-001"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-category">Category (optional)</Label>
              <Input
                id="prod-category"
                value={form.category ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                placeholder="Furniture"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-status">Catalog status</Label>
              <select
                id="prod-status"
                value={form.status ?? "active"}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    status: e.target.value as "active" | "draft" | "archived",
                  }))
                }
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="active">Active (AI can quote &amp; sell)</option>
                <option value="draft">Draft (hidden from AI)</option>
                <option value="archived">Archived</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="prod-threshold">Low stock alert below</Label>
              <Input
                id="prod-threshold"
                type="number"
                min={0}
                value={form.lowStockThreshold ?? 5}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    lowStockThreshold: Math.max(0, Number.parseInt(e.target.value || "0", 10) || 0),
                  }))
                }
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="prod-desc">Description</Label>
              <Textarea
                id="prod-desc"
                rows={3}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Dimensions, materials, lead time, or care instructions."
              />
            </div>
          </div>

          <div className="space-y-2.5 rounded-lg border border-border bg-secondary/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">Variants (optional)</p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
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
              <p className="text-xs text-muted-foreground">
                Add sizes, finishes, or weights if they carry separate stock or pricing.
              </p>
            ) : (
              <div className="space-y-2">
                {form.variants.map((variant, index) => (
                  <div
                    key={index}
                    className="grid gap-2 sm:grid-cols-[1.2fr_0.8fr_0.8fr_0.8fr_auto]"
                  >
                    <Input
                      aria-label="Variant name"
                      placeholder="Oak finish"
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
                    <Input
                      aria-label="Variant SKU"
                      placeholder="SKU"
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
                      aria-label="Remove variant"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          variants: f.variants.filter((_, i) => i !== index),
                        }))
                      }
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !form.name.trim()}>
              {saving ? "Saving…" : initial ? "Save changes" : "Create product"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
