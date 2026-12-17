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
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{initial ? "Edit customer" : "Add customer"}</DialogTitle>
          <DialogDescription>
            Store delivery addresses and account notes so both your team and AI agent have full
            context during WhatsApp chats.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cust-name">Full name</Label>
              <Input
                id="cust-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Hannah Patel"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cust-phone">Phone / WhatsApp</Label>
              <Input
                id="cust-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 415 555 0148"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cust-email">Email (optional)</Label>
              <Input
                id="cust-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="hannah@example.com"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cust-tags">Tags (comma separated)</Label>
              <Input
                id="cust-tags"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="VIP, Trade, Repeat"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cust-address">Delivery address</Label>
              <Input
                id="cust-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="742 Evergreen Terrace, Apt 4B"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="cust-notes">Notes</Label>
              <Textarea
                id="cust-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferences, billing terms, or special delivery instructions."
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || (!name.trim() && !phone.trim())}>
              {saving ? "Saving…" : initial ? "Save customer" : "Create customer"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
