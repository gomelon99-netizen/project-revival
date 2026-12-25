import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, MessageSquarePlus, Plus, ReceiptText, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { createOrderFromChat } from "@/lib/agent/functions";
import { AGENT_SETTINGS_KEY } from "@/lib/agent/queries";
import type { AgentSettings, OrderItem } from "@/lib/agent/types";
import {
  formatOrderTotal,
  isPopulatedProduct,
  isPopulatedService,
  resolveOfferingMode,
} from "@/lib/commerce/catalog";
import { jidPhone } from "@/lib/format";
import type { Conversation } from "@/lib/inbox-queries";

export interface CatalogChoice {
  key: string;
  itemId?: string | undefined;
  itemType: "product" | "service";
  label: string;
  name: string;
  variant?: string | undefined;
  price: string;
}

export function buildQuoteMessage(input: {
  customerName: string;
  items: OrderItem[];
  total: string;
  deliveryAddress?: string | undefined;
  orderNumber?: string | undefined;
}) {
  const lines = input.items.map(
    (item) =>
      `• ${item.quantity}x ${item.name}${item.variant ? ` (${item.variant})` : ""}${item.unitPrice ? ` — ${item.unitPrice}` : ""}`,
  );
  const header = input.orderNumber
    ? `Hi ${input.customerName}, your order ${input.orderNumber} is confirmed:`
    : `Hi ${input.customerName}, here is your quote:`;
  const parts = [header, lines.join("\n")];
  if (input.total) parts.push(`Total: ${input.total}`);
  if (input.deliveryAddress?.trim()) parts.push(`Delivery: ${input.deliveryAddress.trim()}`);
  parts.push(
    input.orderNumber
      ? "Reply here if you'd like to adjust anything."
      : "Let me know if you'd like me to confirm this order for you!",
  );
  return parts.join("\n\n");
}

export function ChatOrderSheet({
  conversation,
  contactName,
  settings,
  onInsertText,
}: {
  conversation: Conversation;
  contactName: string;
  settings: AgentSettings | undefined;
  onInsertText: (text: string) => void;
}) {
  const queryClient = useQueryClient();
  const createOrder = useServerFn(createOrderFromChat);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const knowledge = settings?.knowledge;
  const offeringMode = knowledge ? resolveOfferingMode(knowledge) : "products";
  const isServices = offeringMode === "services";
  const itemSingular = isServices ? "service" : "product";
  const orderSingular = isServices ? "booking" : "order";
  const orderPlural = isServices ? "bookings" : "orders";

  const choices = useMemo<CatalogChoice[]>(() => {
    if (!knowledge) return [];
    const out: CatalogChoice[] = [];
    if (offeringMode === "products") {
      knowledge.productsStructured.forEach((p, idx) => {
        if (!isPopulatedProduct(p) || p.status === "archived") return;
        if (p.variants.length > 0) {
          p.variants.forEach((v, vIdx) => {
            out.push({
              key: `p-${idx}-v-${vIdx}`,
              itemId: p.id,
              itemType: "product",
              label: `${p.name} — ${v.name}${v.price || p.price ? ` (${v.price || p.price})` : ""}`,
              name: p.name,
              variant: v.name,
              price: v.price || p.price,
            });
          });
        } else {
          out.push({
            key: `p-${idx}`,
            itemId: p.id,
            itemType: "product",
            label: `${p.name}${p.price ? ` (${p.price})` : ""}`,
            name: p.name,
            price: p.price,
          });
        }
      });
    } else {
      knowledge.servicesStructured.forEach((s, idx) => {
        if (!isPopulatedService(s) || s.status === "paused") return;
        out.push({
          key: `s-${idx}`,
          itemId: s.id,
          itemType: "service",
          label: `${s.name}${s.price ? ` (${s.price})` : ""}`,
          name: s.name,
          price: s.price,
        });
      });
    }
    return out;
  }, [knowledge, offeringMode]);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next && items.length === 0) {
      const first = choices[0];
      setItems([
        first
          ? {
              itemId: first.itemId,
              itemType: first.itemType,
              name: first.name,
              variant: first.variant,
              quantity: 1,
              unitPrice: first.price,
            }
          : {
              itemType: offeringMode === "services" ? "service" : "product",
              name: "",
              variant: "",
              quantity: 1,
              unitPrice: "",
            },
      ]);
    }
  };

  const validItems = items.filter((item) => item.name.trim().length > 0);
  const totalPreview = formatOrderTotal(validItems);

  const updateItem = (idx: number, patch: Partial<OrderItem>) => {
    setItems((current) => current.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const pickCatalogItem = (idx: number, key: string) => {
    const found = choices.find((c) => c.key === key);
    if (!found) return;
    updateItem(idx, {
      itemId: found.itemId,
      itemType: found.itemType,
      name: found.name,
      variant: found.variant ?? "",
      unitPrice: found.price,
    });
  };

  const handleInsertQuote = () => {
    if (choices.length === 0 || validItems.length === 0) return;
    onInsertText(
      buildQuoteMessage({
        customerName: contactName,
        items: validItems,
        total: totalPreview,
        deliveryAddress: address,
      }),
    );
    setOpen(false);
    toast.success("Quote inserted into message box.");
  };

  const handleSaveOrder = async () => {
    if (choices.length === 0 || validItems.length === 0 || saving) return;
    setSaving(true);
    const result = await createOrder({
      data: {
        conversationId: conversation.id,
        whatsappJid: conversation.whatsapp_jid,
        customerName: contactName,
        customerPhone: jidPhone(conversation.whatsapp_jid),
        deliveryAddress: address.trim() || undefined,
        notes: notes.trim() || undefined,
        status: "confirmed",
        items: validItems,
      },
    });
    setSaving(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: AGENT_SETTINGS_KEY });
    onInsertText(
      buildQuoteMessage({
        customerName: contactName,
        items: validItems,
        total: result.order.total || totalPreview,
        deliveryAddress: address,
        orderNumber: result.order.orderNumber,
      }),
    );
    setItems([]);
    setAddress("");
    setNotes("");
    setOpen(false);
    toast.success(`Order ${result.order.orderNumber} saved and drafted in chat.`);
  };

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Draft quote or order"
          title="Draft quote or order"
          className="size-8 shrink-0 rounded-full text-muted-foreground hover:text-foreground sm:size-9"
        >
          <ReceiptText className="size-4" />
        </Button>
      </SheetTrigger>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 overflow-hidden bg-background p-0 sm:max-w-md"
      >
        <SheetHeader className="shrink-0 border-b border-border px-5 py-4 text-left">
          <SheetTitle className="text-base font-semibold">
            {choices.length === 0
              ? `Add a ${itemSingular} first`
              : `Draft quote or ${orderSingular}`}
          </SheetTitle>
          <SheetDescription className="text-xs">
            {choices.length === 0
              ? `Add at least one active ${itemSingular} in Business before creating ${orderPlural}.`
              : `Build items for ${contactName}. Insert a WhatsApp quote or confirm straight into ${isServices ? "Bookings" : "Orders"}.`}
          </SheetDescription>
        </SheetHeader>

        {choices.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-10 text-center">
            <p className="max-w-xs text-sm text-muted-foreground">
              You haven&apos;t added any {isServices ? "services" : "products"} yet. Create your
              first {itemSingular} in Business, then come back to send a quote or {orderSingular}.
            </p>
            <Button asChild size="sm" className="gap-1.5">
              <Link
                to="/commerce"
                search={{ menu: isServices ? "services" : "products" }}
                onClick={() => setOpen(false)}
              >
                <Plus className="size-3.5" />
                Add {itemSingular}
              </Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Line items
                  </Label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1 px-2 text-xs text-primary-ink"
                    onClick={() =>
                      setItems((current) => [
                        ...current,
                        {
                          itemType: offeringMode === "services" ? "service" : "product",
                          name: "",
                          variant: "",
                          quantity: 1,
                          unitPrice: "",
                        },
                      ])
                    }
                  >
                    <Plus className="size-3.5" /> Add item
                  </Button>
                </div>

                <div className="divide-y divide-border border-y border-border">
                  {items.map((item, idx) => (
                    <div key={idx} className="space-y-2.5 py-3.5">
                      {choices.length > 0 && (
                        <select
                          aria-label={`Pick catalog item ${idx + 1}`}
                          defaultValue=""
                          onChange={(e) => {
                            if (e.target.value) pickCatalogItem(idx, e.target.value);
                          }}
                          className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
                        >
                          <option value="">Choose from catalog…</option>
                          {choices.map((c) => (
                            <option key={c.key} value={c.key}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      )}
                      <div className="flex items-center gap-2">
                        <Input
                          placeholder="Item or service name"
                          value={item.name}
                          onChange={(e) => updateItem(idx, { name: e.target.value })}
                          className="h-9 flex-1 text-sm"
                        />
                        {items.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Remove item"
                            className="size-8 shrink-0 text-muted-foreground hover:text-destructive"
                            onClick={() => setItems((curr) => curr.filter((_, i) => i !== idx))}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                      <div className="grid grid-cols-[5rem_1fr] gap-2">
                        <Input
                          type="number"
                          min={1}
                          aria-label="Quantity"
                          value={item.quantity}
                          onChange={(e) =>
                            updateItem(idx, { quantity: Math.max(1, Number(e.target.value) || 1) })
                          }
                          className="h-8 font-mono text-xs tabular-nums"
                        />
                        <Input
                          placeholder="Unit price (e.g. $25)"
                          aria-label="Unit price"
                          value={item.unitPrice}
                          onChange={(e) => updateItem(idx, { unitPrice: e.target.value })}
                          className="h-8 font-mono text-xs"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="chat-order-address" className="text-xs font-medium">
                    Delivery address (optional)
                  </Label>
                  <Input
                    id="chat-order-address"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Street, building, landmark"
                    className="h-9 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="chat-order-notes" className="text-xs font-medium">
                    Notes (optional)
                  </Label>
                  <Textarea
                    id="chat-order-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Special instructions or timing"
                    className="resize-none text-sm"
                  />
                </div>
              </div>

              {totalPreview && (
                <div className="flex items-baseline justify-between border-t border-border pt-4">
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Estimated total
                  </span>
                  <span className="font-mono text-lg font-semibold tabular-nums text-foreground">
                    {totalPreview}
                  </span>
                </div>
              )}
            </div>

            <div className="shrink-0 space-y-2 border-t border-border px-5 py-4">
              <Button
                type="button"
                className="w-full gap-2"
                disabled={validItems.length === 0 || saving}
                onClick={() => void handleSaveOrder()}
              >
                {saving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Check className="size-4" />
                )}
                Save {orderSingular} &amp; draft confirmation
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-full gap-2"
                disabled={validItems.length === 0 || saving}
                onClick={handleInsertQuote}
              >
                <MessageSquarePlus className="size-4" />
                Insert quote only
              </Button>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
