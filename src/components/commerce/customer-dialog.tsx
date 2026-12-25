import { X } from "lucide-react";
import { useEffect, useState } from "react";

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
import { Textarea } from "@/components/ui/textarea";
import type { CommerceCustomer } from "@/lib/agent/types";
import { makeId, type UnifiedCustomer } from "@/lib/commerce/catalog";

interface CustomerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial: UnifiedCustomer | null;
  saving: boolean;
  onSubmit: (customer: CommerceCustomer) => Promise<void>;
}

export function CustomerDialog({
  open,
  onOpenChange,
  initial,
  saving,
  onSubmit,
}: CustomerDialogProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (open) {
      setName(initial?.name ?? "");
      setPhone(initial?.phone && initial.phone !== "—" ? initial.phone : "");
      setEmail(initial?.email ?? "");
      setAddress(initial?.address ?? "");
      setTagsText(initial?.tags.join(", ") ?? "");
      setNotes(initial?.notes ?? "");
    }
  }, [open, initial]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() && !phone.trim()) return;
    const now = new Date().toISOString();
    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 15);
    await onSubmit({
      id: initial?.savedRecordId || makeId("cust"),
      name: name.trim() || phone.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      whatsappJid: initial?.whatsappJid ?? undefined,
      conversationId: initial?.conversationId ?? undefined,
      address: address.trim() || undefined,
      tags,
      notes: notes.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-xl sm:w-full sm:max-w-xl sm:rounded-2xl [&>button:last-child]:hidden">
        {/* Header matching Add Product & Create Order modals */}
        <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-5 sm:pt-4">
          <div className="min-w-0">
            <DialogTitle className="text-base font-semibold tracking-tight text-foreground">
              {initial ? "Edit Customer" : "Add New Customer"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Store contact details, delivery address, tags, and notes for orders and WhatsApp
              chats.
            </DialogDescription>
          </div>
          <DialogClose
            aria-label="Close"
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring/40"
          >
            <X className="size-4" />
          </DialogClose>
        </div>

        <form onSubmit={(e) => void submit(e)} className="flex min-h-0 flex-1 flex-col">
          <div className="modal-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-2.5 sm:px-5">
            <div className="space-y-3 rounded-xl border border-border bg-card p-3.5 sm:p-4">
              <div>
                <p className="text-sm font-semibold text-foreground">Customer Information</p>
                <p className="text-xs text-muted-foreground">
                  Save contact and delivery details for orders and WhatsApp chats.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-x-4">
                <div className="space-y-1">
                  <Label htmlFor="cust-name" className="text-xs font-semibold text-foreground">
                    Full Name
                  </Label>
                  <Input
                    id="cust-name"
                    required
                    className="h-9 rounded-lg border-border bg-background px-3 text-sm shadow-none placeholder:text-muted-foreground/70"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Hannah Patel"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cust-phone" className="text-xs font-semibold text-foreground">
                    Phone / WhatsApp
                  </Label>
                  <Input
                    id="cust-phone"
                    className="h-9 rounded-lg border-border bg-background px-3 text-sm shadow-none placeholder:text-muted-foreground/70"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 415 555 0148"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cust-email" className="text-xs font-semibold text-foreground">
                    Email <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="cust-email"
                    type="email"
                    className="h-9 rounded-lg border-border bg-background px-3 text-sm shadow-none placeholder:text-muted-foreground/70"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="hannah@example.com"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="cust-tags" className="text-xs font-semibold text-foreground">
                    Tags <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="cust-tags"
                    className="h-9 rounded-lg border-border bg-background px-3 text-sm shadow-none placeholder:text-muted-foreground/70"
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="VIP, Trade, Repeat"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="cust-address" className="text-xs font-semibold text-foreground">
                  Delivery Address{" "}
                  <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="cust-address"
                  className="h-9 rounded-lg border-border bg-background px-3 text-sm shadow-none placeholder:text-muted-foreground/70"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="742 Evergreen Terrace, Apt 4B"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="cust-notes" className="text-xs font-semibold text-foreground">
                  Notes <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Textarea
                  id="cust-notes"
                  rows={2}
                  className="min-h-[60px] resize-y rounded-lg border-border bg-background px-3 py-2 text-sm shadow-none placeholder:text-muted-foreground/70"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferences, billing terms, or delivery instructions..."
                />
              </div>
            </div>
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
            <Button
              type="submit"
              disabled={saving || (!name.trim() && !phone.trim())}
              className="h-9 rounded-lg bg-foreground px-4 text-sm font-medium text-background shadow-none hover:bg-foreground/90"
            >
              {saving ? "Saving…" : initial ? "Save Changes" : "Save Customer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
