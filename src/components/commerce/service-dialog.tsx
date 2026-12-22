import { useServerFn } from "@tanstack/react-start";
import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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
import type { BusinessService } from "@/lib/agent/types";
import { makeId } from "@/lib/commerce/catalog";
import {
  ALLOWED_SERVICE_IMAGE_TYPES,
  evictBrowserImageCache,
  prepareServiceImageFile,
  warmBrowserImageCache,
} from "@/lib/commerce/image-upload";
import { deleteServiceImage, uploadServiceImage } from "@/lib/commerce/media.functions";

interface ServiceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: BusinessService | null;
  saving: boolean;
  onSubmit: (service: BusinessService) => Promise<void>;
}

const emptyForm = (): BusinessService => ({
  id: makeId("svc"),
  name: "",
  description: "",
  price: "",
  duration: "",
  category: "",
  imageUrl: undefined,
  status: "active",
});

export function ServiceDialog({
  open,
  onOpenChange,
  initial,
  saving,
  onSubmit,
}: ServiceDialogProps) {
  const [form, setForm] = useState<BusinessService>(emptyForm);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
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
      setLocalPreview((prev) => {
        revokePreview(prev);
        return null;
      });
      setForm(
        initial
          ? {
              ...initial,
              id: initial.id || makeId("svc"),
              imageUrl: initial.imageUrl || undefined,
              status: initial.status ?? "active",
            }
          : emptyForm(),
      );
      return;
    }

    // Clean up any images uploaded during a session that was cancelled without saving.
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

    // If this image was just uploaded in the current unsaved dialog session, remove it now.
    if (currentUrl && pendingUploadsRef.current.includes(currentUrl)) {
      pendingUploadsRef.current = pendingUploadsRef.current.filter((u) => u !== currentUrl);
      void evictBrowserImageCache(currentUrl);
      void removeImage({ data: { imageUrl: currentUrl } });
    }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!form.name.trim() || uploading) return;

    const previousUrl = initial?.imageUrl;
    const nextUrl = form.imageUrl?.trim() || undefined;
    savedRef.current = true;

    await onSubmit({
      ...form,
      id: form.id || makeId("svc"),
      name: form.name.trim(),
      description: form.description.trim(),
      price: form.price.trim(),
      duration: form.duration?.trim() || undefined,
      category: form.category?.trim() || undefined,
      imageUrl: nextUrl,
    });

    // Clean up replaced/removed image files after saving so unused files don't linger in Supabase.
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1.5rem)] overflow-y-auto p-4 sm:w-full sm:max-w-lg sm:p-6">
        <DialogHeader className="text-left">
          <DialogTitle className="text-base sm:text-lg">
            {initial ? "Edit service" : "Add service"}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            Services stay synced with your Business profile so the AI agent can quote fees and
            create bookings or orders.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void submit(e)} className="space-y-3 sm:space-y-4">
          {/* Service Image Upload */}
          <div className="space-y-1.5">
            <Label htmlFor="svc-image-input" className="text-xs sm:text-sm">
              Service image (optional)
            </Label>
            <input
              ref={fileInputRef}
              id="svc-image-input"
              type="file"
              accept={ALLOWED_SERVICE_IMAGE_TYPES.join(",")}
              className="sr-only"
              onChange={(e) => void handleFileChange(e)}
            />
            <div className="flex items-center gap-3 rounded-lg border border-dashed border-border bg-secondary/30 p-2.5 sm:p-3">
              {previewSrc ? (
                <div className="relative size-16 shrink-0 overflow-hidden rounded-md border border-border bg-muted sm:size-20">
                  <img
                    src={previewSrc}
                    alt={form.name ? `${form.name} preview` : "Service image preview"}
                    className="size-full object-cover"
                  />
                  {uploading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/70">
                      <Loader2 className="size-4 animate-spin text-foreground" />
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex size-16 shrink-0 cursor-pointer items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50 sm:size-20"
                  aria-label="Choose service image"
                >
                  {uploading ? (
                    <Loader2 className="size-5 animate-spin" />
                  ) : (
                    <ImagePlus className="size-5" />
                  )}
                </button>
              )}

              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  JPG, PNG, WebP, or GIF · Max 5 MB. Stored once and cached for fast loading.
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={uploading}
                    className="h-7 rounded-md px-2.5 text-[11px] sm:text-xs"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploading ? (
                      <>
                        <Loader2 className="size-3 animate-spin" /> Uploading…
                      </>
                    ) : previewSrc ? (
                      "Change image"
                    ) : (
                      "Upload image"
                    )}
                  </Button>
                  {previewSrc && !uploading && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 rounded-md px-2 text-[11px] text-muted-foreground hover:text-destructive sm:text-xs"
                      onClick={handleRemoveImage}
                    >
                      <Trash2 className="size-3" /> Remove
                    </Button>
                  )}
                </div>
              </div>
            </div>
            {uploadError && (
              <p role="alert" className="text-[11px] text-destructive sm:text-xs">
                {uploadError}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="col-span-2 space-y-1">
              <Label htmlFor="svc-name" className="text-xs sm:text-sm">
                Service name
              </Label>
              <Input
                id="svc-name"
                required
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="White-glove delivery & assembly"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="svc-price" className="text-xs sm:text-sm">
                Rate / fee
              </Label>
              <Input
                id="svc-price"
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                placeholder="$75"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="svc-duration" className="text-xs sm:text-sm">
                Duration
              </Label>
              <Input
                id="svc-duration"
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={form.duration ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                placeholder="45 mins"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="svc-category" className="text-xs sm:text-sm">
                Category
              </Label>
              <Input
                id="svc-category"
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={form.category ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                placeholder="Installation"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="svc-status" className="text-xs sm:text-sm">
                Availability
              </Label>
              <select
                id="svc-status"
                value={form.status ?? "active"}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as "active" | "paused" }))
                }
                className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs sm:h-9 sm:px-3 sm:text-sm"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
              </select>
            </div>
            <div className="col-span-2 space-y-1">
              <Label htmlFor="svc-desc" className="text-xs sm:text-sm">
                What is included
              </Label>
              <Textarea
                id="svc-desc"
                rows={3}
                className="text-xs sm:text-sm"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Scope, booking notice, and any requirements."
              />
            </div>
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
              disabled={saving || uploading || !form.name.trim()}
            >
              {saving ? "Saving…" : initial ? "Save changes" : "Create service"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
