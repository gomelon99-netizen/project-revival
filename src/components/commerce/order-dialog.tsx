import { Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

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
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type BusinessProduct,
  type BusinessService,
  type OrderItem,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/agent/types";
import {
  formatOrderTotal,
  isPopulatedProduct,
  isPopulatedService,
  type UnifiedCustomer,
} from "@/lib/commerce/catalog";

interface OrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  offeringMode: "products" | "services";
  products: BusinessProduct[];
  services: BusinessService[];
  customers: UnifiedCustomer[];
  presetCustomer?: UnifiedCustomer | null;
  saving: boolean;
  onSubmit: (payload: {
    customerName: string;
    customerPhone: string;
    conversationId?: string | undefined;
    whatsappJid?: string | undefined;
    deliveryAddress?: string | undefined;
    notes?: string | undefined;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    items: OrderItem[];
  }) => Promise<void>;
}

const emptyLine = (): OrderItem => ({
  itemType: "product",
  name: "",
  variant: "",
  quantity: 1,
  unitPrice: "",
});

export function OrderDialog({
  open,
  onOpenChange,
  offeringMode,
  products,
  services,
  customers,
  presetCustomer,
  saving,
  onSubmit,
}: OrderDialogProps) {
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [whatsappJid, setWhatsappJid] = useState<string | undefined>(undefined);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<OrderStatus>("confirmed");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("unpaid");
  const [items, setItems] = useState<OrderItem[]>([emptyLine()]);

  const catalogOptions = useMemo(() => {
    const out: {
      key: string;
      itemId?: string | undefined;
      itemType: "product" | "service";
      label: string;
      name: string;
      variant?: string | undefined;
      price: string;
    }[] = [];
    if (offeringMode === "products") {
      products.forEach((p, idx) => {
        if (!isPopulatedProduct(p) || p.status === "archived") return;
        if (p.variants.length > 0) {
          p.variants.forEach((v, vIdx) => {
            out.push({
              key: `p-${idx}-v-${vIdx}`,
              itemId: p.id,
              itemType: "product",
              label: `${p.name} — ${v.name} (${v.price || p.price || "no price"})`,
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
            label: `${p.name} (${p.price || "no price"})`,
            name: p.name,
            price: p.price,
          });
        }
      });
    } else {
      services.forEach((s, idx) => {
        if (!isPopulatedService(s) || s.status === "paused") return;
        out.push({
          key: `s-${idx}`,
          itemId: s.id,
          itemType: "service",
          label: `${s.name} (${s.price || "no price"})`,
          name: s.name,
          price: s.price,
        });
      });
    }
    return out;
  }, [offeringMode, products, services]);

  useEffect(() => {
    if (!open) return;
    if (presetCustomer) {
      setSelectedCustomerId(presetCustomer.id);
      setCustomerName(presetCustomer.name);
      setCustomerPhone(presetCustomer.phone === "—" ? "" : presetCustomer.phone);
      setConversationId(presetCustomer.conversationId ?? undefined);
      setWhatsappJid(presetCustomer.whatsappJid ?? undefined);
      setDeliveryAddress(presetCustomer.address);
    } else {
      setSelectedCustomerId("");
      setCustomerName("");
      setCustomerPhone("");
      setConversationId(undefined);
      setWhatsappJid(undefined);
      setDeliveryAddress("");
    }
    setNotes("");
    setStatus("confirmed");
    setPaymentStatus("unpaid");
    const first = catalogOptions[0];
    if (first) {
      setItems([
        {
          itemId: first.itemId,
          itemType: first.itemType,
          name: first.name,
          variant: first.variant,
          quantity: 1,
          unitPrice: first.price,
        },
      ]);
    } else {
      setItems([emptyLine()]);
    }
  }, [open, presetCustomer, catalogOptions]);

  const handleSelectCustomer = (id: string) => {
    setSelectedCustomerId(id);
    const matched = customers.find((c) => c.id === id);
    if (!matched) return;
    setCustomerName(matched.name);
    setCustomerPhone(matched.phone === "—" ? "" : matched.phone);
    setConversationId(matched.conversationId ?? undefined);
    setWhatsappJid(matched.whatsappJid ?? undefined);
    setDeliveryAddress(matched.address);
  };

  const validItems = items.filter((item) => item.name.trim().length > 0);
  const totalPreview = formatOrderTotal(validItems);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (validItems.length === 0 || (!customerName.trim() && !customerPhone.trim())) return;
    await onSubmit({
      customerName: customerName.trim() || customerPhone.trim(),
      customerPhone: customerPhone.trim(),
      conversationId,
      whatsappJid,
      deliveryAddress: deliveryAddress.trim() || undefined,
      notes: notes.trim() || undefined,
      status,
      paymentStatus,
      items: validItems,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create order</DialogTitle>
          <DialogDescription>
            Confirming an order automatically deducts numeric inventory stock for matched catalog
            products.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          {customers.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="order-customer-pick">
                Select existing customer or WhatsApp contact
              </Label>
              <select
                id="order-customer-pick"
                value={selectedCustomerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Enter customer manually…</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name} ({customer.phone})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="order-cust-name">Customer name</Label>
              <Input
                id="order-cust-name"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Daniel Kim"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="order-cust-phone">Phone / WhatsApp</Label>
              <Input
                id="order-cust-phone"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="+1 415 555 0192"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="order-status">Order status</Label>
              <select
                id="order-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as OrderStatus)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm capitalize"
              >
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="order-payment">Payment status</Label>
              <select
                id="order-payment"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {PAYMENT_STATUSES.map((p) => (
                  <option key={p} value={p}>
                    {p.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2.5 rounded-lg border border-border bg-secondary/35 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">Order items</p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setItems((prev) => [...prev, emptyLine()])}
              >
                <Plus className="size-3.5" /> Add line
              </Button>
            </div>
            <div className="space-y-2.5">
              {items.map((line, index) => (
                <div
                  key={index}
                  className="space-y-2 rounded-md border border-border bg-background p-2.5"
                >
                  {catalogOptions.length > 0 && (
                    <select
                      aria-label={`Choose catalog item for line ${index + 1}`}
                      value=""
                      onChange={(e) => {
                        const chosen = catalogOptions.find((o) => o.key === e.target.value);
                        if (!chosen) return;
                        setItems((prev) =>
                          prev.map((row, idx) =>
                            idx === index
                              ? {
                                  ...row,
                                  itemId: chosen.itemId,
                                  itemType: chosen.itemType,
                                  name: chosen.name,
                                  variant: chosen.variant,
                                  unitPrice: chosen.price,
                                }
                              : row,
                          ),
                        );
                      }}
                      className="h-8 w-full rounded-md border border-input bg-background px-2.5 text-xs text-muted-foreground"
                    >
                      <option value="">Pick from catalog to auto-fill…</option>
                      {catalogOptions.map((option) => (
                        <option key={option.key} value={option.key}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  )}
                  <div className="grid gap-2 sm:grid-cols-[1.5fr_0.9fr_0.55fr_0.8fr_auto]">
                    <Input
                      aria-label="Item name"
                      placeholder="Item or service name"
                      value={line.name}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, idx) =>
                            idx === index ? { ...row, name: e.target.value } : row,
                          ),
                        )
                      }
                    />
                    <Input
                      aria-label="Variant"
                      placeholder="Variant"
                      value={line.variant ?? ""}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, idx) =>
                            idx === index ? { ...row, variant: e.target.value } : row,
                          ),
                        )
                      }
                    />
                    <Input
                      aria-label="Quantity"
                      type="number"
                      min={1}
                      value={line.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, idx) =>
                            idx === index
                              ? {
                                  ...row,
                                  quantity: Math.max(
                                    1,
                                    Number.parseInt(e.target.value || "1", 10) || 1,
                                  ),
                                }
                              : row,
                          ),
                        )
                      }
                    />
                    <Input
                      aria-label="Unit price"
                      placeholder="$0"
                      value={line.unitPrice}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((row, idx) =>
                            idx === index ? { ...row, unitPrice: e.target.value } : row,
                          ),
                        )
                      }
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={items.length <= 1}
                      aria-label="Remove item"
                      onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== index))}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2 pt-1 text-sm">
              <span className="text-muted-foreground">Order total:</span>
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {totalPreview}
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="order-address">Delivery address (optional)</Label>
              <Input
                id="order-address"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Street, city, courier notes"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="order-notes">Notes (optional)</Label>
              <Textarea
                id="order-notes"
                rows={1}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Saturday afternoon window"
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                saving || validItems.length === 0 || (!customerName.trim() && !customerPhone.trim())
              }
            >
              {saving ? "Creating…" : "Create order"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
