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
      <DialogContent className="max-h-[90dvh] w-[calc(100vw-1.5rem)] overflow-y-auto p-4 sm:w-full sm:max-w-lg sm:p-6">
        <DialogHeader className="text-left">
          <DialogTitle className="text-base sm:text-lg">
            {initial ? "Edit customer" : "Add customer"}
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm">
            Store delivery addresses and account notes so both your team and AI agent have full
            context during WhatsApp chats.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void submit(e)} className="space-y-3 sm:space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="space-y-1">
              <Label htmlFor="cust-name" className="text-xs sm:text-sm">
                Full name
              </Label>
              <Input
                id="cust-name"
                required
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Hannah Patel"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="cust-phone" className="text-xs sm:text-sm">
                Phone / WhatsApp
              </Label>
              <Input
                id="cust-phone"
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 415 555 0148"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="cust-email" className="text-xs sm:text-sm">
                Email
              </Label>
              <Input
                id="cust-email"
                type="email"
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hannah@example.com"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="cust-tags" className="text-xs sm:text-sm">
                Tags
              </Label>
              <Input
                id="cust-tags"
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="VIP, Trade, Repeat"
              />
            </div>
            <div className="col-span-2 space-y-1">
              <Label htmlFor="cust-address" className="text-xs sm:text-sm">
                Delivery address
              </Label>
              <Input
                id="cust-address"
                className="h-8 text-xs sm:h-9 sm:text-sm"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="742 Evergreen Terrace, Apt 4B"
              />
            </div>
            <div className="col-span-2 space-y-1">
              <Label htmlFor="cust-notes" className="text-xs sm:text-sm">
                Notes
              </Label>
              <Textarea
                id="cust-notes"
                rows={3}
                className="text-xs sm:text-sm"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferences, billing terms, or special delivery instructions."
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
              disabled={saving || (!name.trim() && !phone.trim())}
            >
              {saving ? "Saving…" : initial ? "Save customer" : "Create customer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
