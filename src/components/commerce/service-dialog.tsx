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
import type { BusinessService } from "@/lib/agent/types";
import { makeId } from "@/lib/commerce/catalog";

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

  useEffect(() => {
    if (open) {
      setForm(
        initial
          ? {
              ...initial,
              id: initial.id || makeId("svc"),
              status: initial.status ?? "active",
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
      id: form.id || makeId("svc"),
      name: form.name.trim(),
      description: form.description.trim(),
      price: form.price.trim(),
      duration: form.duration?.trim() || undefined,
      category: form.category?.trim() || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit service" : "Add service"}</DialogTitle>
          <DialogDescription>
            Services stay synced with your Business profile so the AI agent can quote fees and
            create bookings or orders.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="svc-name">Service name</Label>
              <Input
                id="svc-name"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="White-glove delivery & assembly"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-price">Rate / fee</Label>
              <Input
                id="svc-price"
                value={form.price}
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                placeholder="$75"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-duration">Duration (optional)</Label>
              <Input
                id="svc-duration"
                value={form.duration ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                placeholder="45 mins"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-category">Category (optional)</Label>
              <Input
                id="svc-category"
                value={form.category ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                placeholder="Installation"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="svc-status">Availability</Label>
              <select
                id="svc-status"
                value={form.status ?? "active"}
                onChange={(e) =>
                  setForm((f) => ({ ...f, status: e.target.value as "active" | "paused" }))
                }
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="active">Active</option>
                <option value="paused">Paused</option>
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="svc-desc">What is included</Label>
              <Textarea
                id="svc-desc"
                rows={3}
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Scope, booking notice, and any requirements."
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !form.name.trim()}>
              {saving ? "Saving…" : initial ? "Save changes" : "Create service"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
