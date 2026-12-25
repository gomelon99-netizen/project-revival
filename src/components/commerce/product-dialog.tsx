import { useServerFn } from "@tanstack/react-start";
import {
  Archive,
  Check,
  CheckCircle2,
  ChevronDown,
  FileEdit,
  ImagePlus,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Textarea } from "@/components/ui/textarea";
import type { BusinessProduct } from "@/lib/agent/types";
import { computeProductProfit, makeId } from "@/lib/commerce/catalog";
import {
  ALLOWED_SERVICE_IMAGE_TYPES,
  evictBrowserImageCache,
  prepareServiceImageFile,
  warmBrowserImageCache,
} from "@/lib/commerce/image-upload";
import { deleteServiceImage, uploadServiceImage } from "@/lib/commerce/media.functions";
import { cn } from "@/lib/utils";

interface ProductDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: BusinessProduct | null;
  categories?: string[];
  saving: boolean;
  onSubmit: (product: BusinessProduct) => Promise<void>;
}

const emptyForm = (): BusinessProduct => ({
  id: makeId("prod"),
  name: "",
  description: "",
  price: "",
  compareAtPrice: "",
  costPrice: "",
  stock: "",
  sku: "",
  category: "",
  imageUrl: undefined,
  status: "active",
  lowStockThreshold: 5,
  variants: [],
});

const STATUS_OPTIONS = [
  { value: "active", label: "Active", icon: CheckCircle2 },
  { value: "draft", label: "Draft", icon: FileEdit },
  { value: "archived", label: "Archived", icon: Archive },
] as const;

export function ProductDialog({
  open,
  onOpenChange,
  initial,
  categories = [],
  saving,
  onSubmit,
}: ProductDialogProps) {
  const [form, setForm] = useState<BusinessProduct>(emptyForm);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [imageOpen, setImageOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [categoryQuery, setCategoryQuery] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const shouldScrollToVariantRef = useRef(false);
  const pendingUploadsRef = useRef<string[]>([]);
  const savedRef = useRef(false);

  const uploadImage = useServerFn(uploadServiceImage);
  const removeImage = useServerFn(deleteServiceImage);

  const revokePreview = (url: string | null) => {
    if (url && url.startsWith("blob:")) URL.revokeObjectURL(url);
  };

  useEffect(() => {
    if (open) {
      savedRef.current = false;
      pendingUploadsRef.current = [];
      setUploadError(null);
      setUploading(false);
      setCategoryOpen(false);
      setCategoryQuery("");
      setImageOpen(Boolean(initial?.imageUrl));
      setLocalPreview((prev) => {
        revokePreview(prev);
        return null;
      });
      setForm(
        initial
          ? {
              ...initial,
              id: initial.id || makeId("prod"),
              compareAtPrice: initial.compareAtPrice ?? "",
              costPrice: initial.costPrice ?? "",
              imageUrl: initial.imageUrl || undefined,
              status: initial.status ?? "active",
              lowStockThreshold: initial.lowStockThreshold ?? 5,
              variants: initial.variants.map((v) => ({ ...v })),
            }
          : emptyForm(),
      );
      return;
    }

    if (!savedRef.current && pendingUploadsRef.current.length > 0) {
      const toDelete = [...pendingUploadsRef.current];
      pendingUploadsRef.current = [];
      for (const url of toDelete) {
        void evictBrowserImageCache(url);
        void removeImage({ data: { imageUrl: url } });
      }
    }
    setLocalPreview((prev) => {
      revokePreview(prev);
      return null;
    });
  }, [open, initial, removeImage]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setUploadError(null);
    setUploading(true);
    try {
      const prepared = await prepareServiceImageFile(file);
      const previewUrl = URL.createObjectURL(prepared.blob);
      setLocalPreview((prev) => {
        revokePreview(prev);
        return previewUrl;
      });

      const result = await uploadImage({
        data: { data: prepared.data, mimeType: prepared.mimeType },
      });
      if (!result.ok) {
        setLocalPreview((prev) => {
          revokePreview(prev);
          return null;
        });
        setUploadError(result.error);
        return;
      }

      pendingUploadsRef.current.push(result.imageUrl);
      void warmBrowserImageCache(result.imageUrl, prepared.blob, prepared.mimeType);
      setForm((f) => ({ ...f, imageUrl: result.imageUrl }));
    } catch (error) {
      setLocalPreview((prev) => {
        revokePreview(prev);
        return null;
      });
      setUploadError(error instanceof Error ? error.message : "Could not upload image.");
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveImage = () => {
    const currentUrl = form.imageUrl;
    setUploadError(null);
    setLocalPreview((prev) => {
      revokePreview(prev);
      return null;
    });
    setForm((f) => ({ ...f, imageUrl: undefined }));

    if (currentUrl && pendingUploadsRef.current.includes(currentUrl)) {
      pendingUploadsRef.current = pendingUploadsRef.current.filter((u) => u !== currentUrl);
      void evictBrowserImageCache(currentUrl);
      void removeImage({ data: { imageUrl: currentUrl } });
    }
  };

  const addVariant = () => {
    shouldScrollToVariantRef.current = true;
    setForm((f) => ({
      ...f,
      variants: [...f.variants, { name: "", price: "", stock: "", sku: "" }],
    }));
  };

  useEffect(() => {
    if (!shouldScrollToVariantRef.current) return;
    shouldScrollToVariantRef.current = false;
    const newIndex = form.variants.length - 1;
    const frame = requestAnimationFrame(() => {
      const container = scrollContainerRef.current;
      if (container) {
        container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
      }
      const nameInput = document.getElementById(`variant-name-${newIndex}`);
      if (nameInput instanceof HTMLInputElement) {
        nameInput.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [form.variants.length]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || uploading) return;

    const previousUrl = initial?.imageUrl;
    const nextUrl = form.imageUrl?.trim() || undefined;
    savedRef.current = true;

    await onSubmit({
      ...form,
      id: form.id || makeId("prod"),
      name: form.name.trim(),
      description: form.description.trim(),
      price: form.price.trim(),
      compareAtPrice: form.compareAtPrice?.trim() || undefined,
      costPrice: form.costPrice?.trim() || undefined,
      stock: form.stock.trim(),
      sku: form.sku?.trim() || undefined,
      category: form.category?.trim() || undefined,
      status: initial ? (form.status ?? "active") : "active",
      imageUrl: nextUrl,
      variants: form.variants
        .filter((v) => v.name.trim() || v.price.trim() || v.stock.trim())
        .map((v) => ({
          name: v.name.trim(),
          price: v.price.trim(),
          stock: v.stock.trim(),
          sku: v.sku?.trim() || undefined,
        })),
    });

    const unused = pendingUploadsRef.current.filter((url) => url !== nextUrl);
    if (previousUrl && previousUrl !== nextUrl) {
      unused.push(previousUrl);
    }
    pendingUploadsRef.current = [];
    for (const url of unused) {
      void evictBrowserImageCache(url);
      void removeImage({ data: { imageUrl: url } });
    }
  };

  const previewSrc = localPreview || form.imageUrl || null;
  const profitInfo = computeProductProfit(form.price, form.costPrice);
  const currentStatus =
    STATUS_OPTIONS.find((opt) => opt.value === (form.status ?? "active")) ?? STATUS_OPTIONS[0];
  const CurrentStatusIcon = currentStatus.icon;

  const availableCategories = useMemo(() => {
    const byKey = new Map<string, string>();
    for (const raw of [...categories, form.category ?? ""]) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!byKey.has(key)) byKey.set(key, trimmed);
    }
    return [...byKey.values()].sort((a, b) => a.localeCompare(b));
  }, [categories, form.category]);

  const trimmedCategoryQuery = categoryQuery.trim();
  const filteredCategories = useMemo(() => {
    if (!trimmedCategoryQuery) return availableCategories;
    const q = trimmedCategoryQuery.toLowerCase();
    return availableCategories.filter((cat) => cat.toLowerCase().includes(q));
  }, [availableCategories, trimmedCategoryQuery]);

  const exactCategoryMatch = trimmedCategoryQuery
    ? availableCategories.find((cat) => cat.toLowerCase() === trimmedCategoryQuery.toLowerCase())
    : undefined;
  const canCreateCategory = Boolean(trimmedCategoryQuery) && !exactCategoryMatch;

  const selectCategory = (value: string) => {
    setForm((f) => ({ ...f, category: value }));
    setCategoryQuery("");
    setCategoryOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-xl sm:w-full sm:max-w-xl sm:rounded-2xl [&>button:last-child]:top-6">
        {/* Clean Header matching reference: Title left, + Add Variant right */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 pb-2.5 pl-4 pr-12 pt-4 sm:pl-5 sm:pr-12">
          <DialogTitle className="text-base font-semibold tracking-tight text-foreground">
            {initial ? "Edit Product" : "Add New Product"}
          </DialogTitle>
          <DialogDescription className="sr-only">
            Enter product details, pricing, stock, and optional variants for your catalog.
          </DialogDescription>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addVariant}
            className="h-8 rounded-lg border-border bg-background px-3 text-xs font-medium text-foreground shadow-none hover:bg-muted/60"
          >
            <Plus className="size-3.5" />
            Add Variant
          </Button>
        </div>

        <form onSubmit={(e) => void submit(e)} className="flex min-h-0 flex-1 flex-col">
          <div
            ref={scrollContainerRef}
            className="modal-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-2.5 sm:px-5"
          >
            {/* Primary Product Card */}
            <div>
              <div className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-3.5">
                {/* Row 1: Name & Category */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-x-4">
                  <div className="space-y-1">
                    <Label htmlFor="prod-name" className="text-xs font-semibold text-foreground">
                      Product Name
                    </Label>
                    <Input
                      id="prod-name"
                      required
                      className="h-9 rounded-lg border-border bg-background px-3 text-sm shadow-none placeholder:text-muted-foreground/70"
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="Walnut Dining Chair"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="prod-category"
                      className="text-xs font-semibold text-foreground"
                    >
                      Category
                    </Label>
                    <Popover
                      modal
                      open={categoryOpen}
                      onOpenChange={(next) => {
                        setCategoryOpen(next);
                        if (!next) setCategoryQuery("");
                      }}
                    >
                      <PopoverTrigger asChild>
                        <button
                          id="prod-category"
                          type="button"
                          role="combobox"
                          aria-expanded={categoryOpen}
                          className="flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 text-left text-sm transition-colors hover:border-foreground/30 focus:outline-hidden focus:ring-2 focus:ring-ring/40"
                        >
                          <span
                            className={cn(
                              "truncate",
                              form.category?.trim()
                                ? "text-foreground"
                                : "text-muted-foreground/70",
                            )}
                          >
                            {form.category?.trim() || "Select or create"}
                          </span>
                          <ChevronDown
                            className={cn(
                              "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
                              categoryOpen && "rotate-180",
                            )}
                          />
                        </button>
                      </PopoverTrigger>
                      <PopoverContent
                        align="start"
                        sideOffset={4}
                        className="w-[var(--radix-popover-trigger-width)] rounded-xl border border-border bg-popover p-1.5 shadow-lg"
                      >
                        <div className="relative mb-1">
                          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            autoFocus
                            value={categoryQuery}
                            onChange={(e) => setCategoryQuery(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key !== "Enter") return;
                              e.preventDefault();
                              if (exactCategoryMatch) {
                                selectCategory(exactCategoryMatch);
                              } else if (canCreateCategory) {
                                selectCategory(trimmedCategoryQuery);
                              } else if (filteredCategories[0]) {
                                selectCategory(filteredCategories[0]);
                              }
                            }}
                            placeholder="Search or create…"
                            className="h-8 rounded-lg border-border bg-background pl-8 pr-2.5 text-xs shadow-none placeholder:text-muted-foreground/70"
                          />
                        </div>

                        <div className="modal-scroll max-h-44 overflow-y-auto">
                          {canCreateCategory && (
                            <button
                              type="button"
                              onClick={() => selectCategory(trimmedCategoryQuery)}
                              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-muted"
                            >
                              <Plus className="size-3.5 shrink-0 text-muted-foreground" />
                              <span className="truncate">
                                Create &ldquo;{trimmedCategoryQuery}&rdquo;
                              </span>
                            </button>
                          )}

                          {filteredCategories.map((cat) => {
                            const selected =
                              (form.category ?? "").trim().toLowerCase() === cat.toLowerCase();
                            return (
                              <button
                                key={cat}
                                type="button"
                                onClick={() => selectCategory(cat)}
                                className={cn(
                                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-muted",
                                  selected
                                    ? "bg-muted/70 font-medium text-foreground"
                                    : "text-foreground",
                                )}
                              >
                                <span className="truncate">{cat}</span>
                                {selected && (
                                  <Check className="size-3.5 shrink-0 text-foreground" />
                                )}
                              </button>
                            );
                          })}

                          {!canCreateCategory && filteredCategories.length === 0 && (
                            <p className="px-2.5 py-2 text-center text-xs text-muted-foreground">
                              Type a name to create a category
                            </p>
                          )}

                          {form.category?.trim() && !trimmedCategoryQuery && (
                            <button
                              type="button"
                              onClick={() => selectCategory("")}
                              className="mt-1 flex w-full cursor-pointer items-center gap-2 rounded-lg border-t border-border px-2.5 pb-1 pt-2 text-left text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                              <X className="size-3.5 shrink-0" />
                              <span>Clear category</span>
                            </button>
                          )}
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>

                {/* Row 2: Description moved right up */}
                <div className="space-y-1">
                  <Label htmlFor="prod-desc" className="text-xs font-semibold text-foreground">
                    Description
                  </Label>
                  <Textarea
                    id="prod-desc"
                    rows={2}
                    className="min-h-[56px] resize-y rounded-lg border-border bg-background px-3 py-2 text-sm shadow-none placeholder:text-muted-foreground/70"
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="Dimensions, materials, lead time, or care instructions..."
                  />
                </div>

                {/* Row 3: Compact 4-column numeric fields */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="space-y-1">
                    <Label htmlFor="prod-price" className="text-xs font-semibold text-foreground">
                      Selling Price
                    </Label>
                    <Input
                      id="prod-price"
                      className="h-9 rounded-lg border-border bg-background px-2.5 text-sm shadow-none placeholder:text-muted-foreground/70"
                      value={form.price}
                      onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                      placeholder="$150"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="prod-cost-price"
                      className="text-xs font-semibold text-foreground"
                    >
                      Cost / Item
                    </Label>
                    <Input
                      id="prod-cost-price"
                      className="h-9 rounded-lg border-border bg-background px-2.5 text-sm shadow-none placeholder:text-muted-foreground/70"
                      value={form.costPrice ?? ""}
                      onChange={(e) => setForm((f) => ({ ...f, costPrice: e.target.value }))}
                      placeholder="$90"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="prod-stock" className="text-xs font-semibold text-foreground">
                      Stock Qty
                    </Label>
                    <Input
                      id="prod-stock"
                      className="h-9 rounded-lg border-border bg-background px-2.5 text-sm shadow-none placeholder:text-muted-foreground/70"
                      value={form.stock}
                      onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                      placeholder="12"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label
                      htmlFor="prod-threshold"
                      className="text-xs font-semibold text-foreground"
                    >
                      Low Stock
                    </Label>
                    <Input
                      id="prod-threshold"
                      type="number"
                      min={0}
                      className="h-9 rounded-lg border-border bg-background px-2.5 text-sm shadow-none"
                      value={form.lowStockThreshold ?? 5}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          lowStockThreshold: Math.max(
                            0,
                            Number.parseInt(e.target.value || "0", 10) || 0,
                          ),
                        }))
                      }
                    />
                  </div>
                </div>

                {profitInfo && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 rounded-lg border border-border bg-secondary/40 px-3 py-1.5 text-xs">
                    <span className="text-muted-foreground">
                      Gross profit:{" "}
                      <span
                        className={cn(
                          "font-mono font-semibold tabular-nums",
                          profitInfo.profit < 0 ? "text-destructive" : "text-foreground",
                        )}
                      >
                        {profitInfo.profitFormatted}
                      </span>
                    </span>
                    <span className="text-muted-foreground">
                      Margin:{" "}
                      <span
                        className={cn(
                          "font-mono font-semibold tabular-nums",
                          profitInfo.profit < 0 ? "text-destructive" : "text-foreground",
                        )}
                      >
                        {profitInfo.marginPct.toFixed(1)}%
                      </span>
                    </span>
                  </div>
                )}

                {/* Row 4: Status (when editing) + Collapsible Image */}
                <div className="space-y-3">
                  {initial && (
                    <div className="max-w-xs space-y-1">
                      <Label
                        htmlFor="prod-status"
                        className="text-xs font-semibold text-foreground"
                      >
                        Status
                      </Label>
                      <Select
                        value={form.status ?? "active"}
                        onValueChange={(value) =>
                          setForm((f) => ({
                            ...f,
                            status: value as "active" | "draft" | "archived",
                          }))
                        }
                      >
                        <SelectPrimitive.Trigger
                          id="prod-status"
                          className="flex h-9 w-full cursor-pointer items-center justify-between overflow-hidden rounded-lg border border-border bg-background text-sm text-foreground transition-colors hover:border-foreground/30 focus:outline-hidden focus:ring-2 focus:ring-ring/40"
                        >
                          <span className="flex min-w-0 items-center gap-2 px-3">
                            <CurrentStatusIcon className="size-3.5 shrink-0 text-muted-foreground" />
                            <SelectValue>{currentStatus.label}</SelectValue>
                          </span>
                          <span className="flex h-full shrink-0 items-center justify-center border-l border-border px-2.5 text-foreground/70">
                            <ChevronDown className="size-3.5" />
                          </span>
                        </SelectPrimitive.Trigger>
                        <SelectContent className="rounded-xl border border-border bg-popover p-1.5 shadow-lg">
                          {STATUS_OPTIONS.map((opt) => {
                            const Icon = opt.icon;
                            return (
                              <SelectItem
                                key={opt.value}
                                value={opt.value}
                                className="cursor-pointer rounded-lg py-2 pl-2.5 pr-8 text-sm focus:bg-muted"
                              >
                                <span className="flex items-center gap-2.5">
                                  <Icon className="size-4 shrink-0 text-muted-foreground" />
                                  <span>{opt.label}</span>
                                </span>
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <Collapsible open={imageOpen} onOpenChange={setImageOpen}>
                    <CollapsibleTrigger asChild>
                      <button
                        type="button"
                        className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-left text-xs font-semibold text-foreground transition-colors hover:bg-muted/50"
                      >
                        <span className="flex items-center gap-2">
                          <ImagePlus className="size-3.5 shrink-0 text-muted-foreground" />
                          <span>
                            Product Image{" "}
                            <span className="font-normal text-muted-foreground">(optional)</span>
                          </span>
                        </span>
                        <span className="flex items-center gap-2">
                          {!imageOpen && previewSrc && (
                            <span className="text-[11px] font-normal text-muted-foreground">
                              Attached
                            </span>
                          )}
                          <ChevronDown
                            className={cn(
                              "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
                              imageOpen && "rotate-180",
                            )}
                          />
                        </span>
                      </button>
                    </CollapsibleTrigger>

                    <CollapsibleContent className="pt-2">
                      <input
                        ref={fileInputRef}
                        id="prod-image-input"
                        type="file"
                        accept={ALLOWED_SERVICE_IMAGE_TYPES.join(",")}
                        className="sr-only"
                        onChange={(e) => void handleFileChange(e)}
                      />
                      <div className="flex h-9 items-center justify-between gap-2 rounded-lg border border-border bg-background px-2.5">
                        <div className="flex min-w-0 items-center gap-2">
                          {previewSrc ? (
                            <div className="relative size-6 shrink-0 overflow-hidden rounded border border-border bg-muted">
                              <img
                                src={previewSrc}
                                alt={form.name ? `${form.name} preview` : "Product image preview"}
                                className="size-full object-cover"
                              />
                            </div>
                          ) : (
                            <ImagePlus className="size-4 shrink-0 text-muted-foreground" />
                          )}
                          <span className="truncate text-xs text-muted-foreground">
                            {uploading
                              ? "Uploading…"
                              : previewSrc
                                ? "Image attached"
                                : "No image chosen"}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            disabled={uploading}
                            className="h-7 rounded-md px-2 text-xs font-medium text-foreground hover:bg-muted"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            {uploading ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : previewSrc ? (
                              "Change"
                            ) : (
                              "Upload"
                            )}
                          </Button>
                          {previewSrc && !uploading && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label="Remove product image"
                              className="size-7 rounded-md text-muted-foreground hover:text-destructive"
                              onClick={handleRemoveImage}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                      {uploadError && (
                        <p role="alert" className="mt-1 text-[11px] text-destructive">
                          {uploadError}
                        </p>
                      )}
                    </CollapsibleContent>
                  </Collapsible>
                </div>
              </div>
            </div>

            {/* Repeatable Variant Cards */}
            {form.variants.map((variant, index) => (
              <div key={index} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    Variant <span className="font-semibold text-foreground">- {index + 1}</span>
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 rounded-md px-2 text-xs text-muted-foreground hover:text-destructive"
                    onClick={() =>
                      setForm((f) => ({
                        ...f,
                        variants: f.variants.filter((_, i) => i !== index),
                      }))
                    }
                  >
                    <Trash2 className="size-3.5" />
                    Remove
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-card p-3.5 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,0.7fr)_minmax(0,0.7fr)] sm:p-4">
                  <div className="col-span-2 space-y-1 sm:col-span-1">
                    <Label
                      htmlFor={`variant-name-${index}`}
                      className="text-xs font-semibold text-foreground"
                    >
                      Variant Name
                    </Label>
                    <Input
                      id={`variant-name-${index}`}
                      placeholder="e.g. Oak finish, Large"
                      className="h-9 rounded-lg border-border bg-background px-3 text-sm shadow-none placeholder:text-muted-foreground/70"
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
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor={`variant-price-${index}`}
                      className="text-xs font-semibold text-foreground"
                    >
                      Price
                    </Label>
                    <Input
                      id={`variant-price-${index}`}
                      placeholder="$165"
                      className="h-9 rounded-lg border-border bg-background px-2.5 text-sm shadow-none placeholder:text-muted-foreground/70"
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
                  </div>
                  <div className="space-y-1">
                    <Label
                      htmlFor={`variant-stock-${index}`}
                      className="text-xs font-semibold text-foreground"
                    >
                      Stock Qty
                    </Label>
                    <Input
                      id={`variant-stock-${index}`}
                      placeholder="10"
                      className="h-9 rounded-lg border-border bg-background px-2.5 text-sm shadow-none placeholder:text-muted-foreground/70"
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
                  </div>
                </div>
              </div>
            ))}

            {form.variants.length > 0 && (
              <button
                type="button"
                onClick={addVariant}
                className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-background text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted/50 hover:text-foreground"
              >
                <Plus className="size-3.5" />
                Add another variant
              </button>
            )}
          </div>

          {/* Footer aligned bottom-right matching reference: Outline Cancel + Solid Dark Save */}
          <DialogFooter className="grid shrink-0 grid-cols-2 gap-2 px-4 pb-4 pt-2 sm:flex sm:flex-row sm:justify-end sm:space-x-0 sm:px-5 sm:pb-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg border-border bg-background px-4 text-sm font-medium text-foreground shadow-none hover:bg-muted/60"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving || uploading || !form.name.trim()}
              className="h-9 rounded-lg bg-foreground px-4 text-sm font-medium text-background shadow-none hover:bg-foreground/90"
            >
              {saving ? "Saving…" : initial ? "Save Changes" : "Save Product"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
