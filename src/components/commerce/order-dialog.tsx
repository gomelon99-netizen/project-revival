import * as SelectPrimitive from "@radix-ui/react-select";
import { ChevronDown, Plus, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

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
import { Select, SelectContent, SelectItem, SelectValue } from "@/components/ui/select";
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
  currencyPrefix?: string | undefined;
  saving: boolean;
  onAddCatalogItem?: (() => void) | undefined;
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

const MANUAL_CUSTOMER_VALUE = "__manual__";

const emptyLine = (): OrderItem => ({
  itemType: "product",
  name: "",
  variant: "",
  quantity: 1,
  unitPrice: "",
});

function formatLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export function OrderDialog({
  open,
  onOpenChange,
  offeringMode,
  products,
  services,
  customers,
  presetCustomer,
  currencyPrefix = "$",
  saving,
  onAddCatalogItem,
  onSubmit,
}: OrderDialogProps) {
  const isServices = offeringMode === "services";
  const itemSingular = isServices ? "service" : "product";
  const orderSingular = isServices ? "booking" : "order";
  const orderTitle = isServices ? "Create Booking" : "Create Order";
  const orderPlural = isServices ? "bookings" : "orders";

  const [selectedCustomerId, setSelectedCustomerId] = useState(MANUAL_CUSTOMER_VALUE);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [whatsappJid, setWhatsappJid] = useState<string | undefined>(undefined);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<OrderStatus>("confirmed");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>("unpaid");
  const [items, setItems] = useState<OrderItem[]>([emptyLine()]);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const shouldScrollToItemRef = useRef(false);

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
      setSelectedCustomerId(MANUAL_CUSTOMER_VALUE);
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

  useEffect(() => {
    if (!shouldScrollToItemRef.current) return;
    shouldScrollToItemRef.current = false;
    const frame = requestAnimationFrame(() => {
      const container = scrollContainerRef.current;
      if (container) {
        container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [items.length]);

  const handleSelectCustomer = (id: string) => {
    setSelectedCustomerId(id);
    if (id === MANUAL_CUSTOMER_VALUE) {
      setCustomerName("");
      setCustomerPhone("");
      setConversationId(undefined);
      setWhatsappJid(undefined);
      setDeliveryAddress("");
      return;
    }
    const matched = customers.find((c) => c.id === id);
    if (!matched) return;
    setCustomerName(matched.name);
    setCustomerPhone(matched.phone === "—" ? "" : matched.phone);
    setConversationId(matched.conversationId ?? undefined);
    setWhatsappJid(matched.whatsappJid ?? undefined);
    setDeliveryAddress(matched.address);
  };

  const addItem = () => {
    shouldScrollToItemRef.current = true;
    setItems((prev) => [...prev, emptyLine()]);
  };

  const validItems = items.filter((item) => item.name.trim().length > 0);
  const totalPreview = formatOrderTotal(validItems, currencyPrefix);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (
      catalogOptions.length === 0 ||
      validItems.length === 0 ||
      (!customerName.trim() && !customerPhone.trim())
    ) {
      return;
    }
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

  if (catalogOptions.length === 0) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-xl sm:max-w-md sm:rounded-2xl [&>button:last-child]:hidden">
          <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-5">
            <div className="space-y-1 text-left">
              <DialogTitle className="text-base font-semibold tracking-tight text-foreground">
                Add a {itemSingular} first
              </DialogTitle>
              <DialogDescription className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                You need at least one active {itemSingular} before creating {orderPlural}. Add your
                first {itemSingular} and come right back to create this {orderSingular}.
              </DialogDescription>
            </div>
            <DialogClose
              aria-label="Close"
              className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus:outline-hidden focus:ring-2 focus:ring-ring/40"
            >
              <X className="size-4" />
            </DialogClose>
          </div>
          <DialogFooter className="grid grid-cols-2 gap-2 px-5 pb-5 pt-3 sm:flex sm:flex-row sm:justify-end sm:space-x-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-9 rounded-lg border-border bg-background px-4 text-sm font-medium text-foreground shadow-none hover:bg-muted/60"
            >
              Cancel
            </Button>
            {onAddCatalogItem && (
              <Button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onAddCatalogItem();
                }}
                className="h-9 gap-1.5 rounded-lg bg-foreground px-4 text-sm font-medium text-background shadow-none hover:bg-foreground/90"
              >
                <Plus className="size-3.5" />
                Add {itemSingular}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-xl sm:w-full sm:max-w-xl sm:rounded-2xl [&>button:last-child]:hidden">
        {/* Header matching reference: Title left, circular bordered X button right */}
        <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-4 sm:px-5 sm:pt-4">
          <div className="min-w-0">
            <DialogTitle className="text-base font-semibold tracking-tight text-foreground">
              {orderTitle}
            </DialogTitle>
            <DialogDescription className="sr-only">
              {isServices
                ? "Pick a service from your catalog to create a customer booking."
                : "Create an order and automatically deduct matched product stock."}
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
          {/* Inner scrollable body */}
          <div
            ref={scrollContainerRef}
            className="modal-scroll min-h-0 flex-1 space-y-3 overflow-y-auto px-4 pb-2.5 sm:px-5"
          >
            {/* Card 1: Customer & Order Details */}
            <div className="space-y-3 rounded-xl border border-border bg-card p-3.5 sm:p-4">
              <div>
                <p className="text-sm font-semibold text-foreground">Customer Information</p>
                <p className="text-xs text-muted-foreground">
                  Pick an existing contact or fill in details manually.
                </p>
              </div>

              {customers.length > 0 && (
                <div className="space-y-1">
                  <Label
                    htmlFor="order-customer-pick"
                    className="text-xs font-semibold text-foreground"
                  >
                    Existing Customer
                  </Label>
                  <Select value={selectedCustomerId} onValueChange={handleSelectCustomer}>
                    <SelectPrimitive.Trigger
                      id="order-customer-pick"
                      className="flex h-9 w-full cursor-pointer items-center justify-between overflow-hidden rounded-lg border border-border bg-background text-sm text-foreground transition-colors hover:border-foreground/30 focus:outline-hidden focus:ring-2 focus:ring-ring/40"
                    >
                      <span className="truncate px-3 text-left">
                        <SelectValue placeholder="Enter customer manually…" />
                      </span>
                      <span className="flex h-full shrink-0 items-center justify-center border-l border-border px-2.5 text-foreground/70">
                        <ChevronDown className="size-3.5" />
                      </span>
                    </SelectPrimitive.Trigger>
                    <SelectContent className="rounded-xl border border-border bg-popover p-1.5 shadow-lg">
                      <SelectItem
                        value={MANUAL_CUSTOMER_VALUE}
                        className="cursor-pointer rounded-lg py-2 pl-2.5 pr-8 text-sm focus:bg-muted"
                      >
                        Enter customer manually…
                      </SelectItem>
                      {customers.map((customer) => (
                        <SelectItem
                          key={customer.id}
                          value={customer.id}
                          className="cursor-pointer rounded-lg py-2 pl-2.5 pr-8 text-sm focus:bg-muted"
                        >
                          {customer.name} ({customer.phone})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-x-4">
                <div className="space-y-1">
                  <Label
                    htmlFor="order-cust-name"
                    className="text-xs font-semibold text-foreground"
                  >
                    Customer Name
                  </Label>
                  <Input
                    id="order-cust-name"
                    required
                    className="h-9 rounded-lg border-border bg-background px-3 text-sm shadow-none placeholder:text-muted-foreground/70"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Daniel Kim"
                  />
                </div>
                <div className="space-y-1">
                  <Label
                    htmlFor="order-cust-phone"
                    className="text-xs font-semibold text-foreground"
                  >
                    Phone / WhatsApp
                  </Label>
                  <Input
                    id="order-cust-phone"
                    className="h-9 rounded-lg border-border bg-background px-3 text-sm shadow-none placeholder:text-muted-foreground/70"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+1 415 555 0192"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="order-status" className="text-xs font-semibold text-foreground">
                    {isServices ? "Booking Status" : "Order Status"}
                  </Label>
                  <Select value={status} onValueChange={(v) => setStatus(v as OrderStatus)}>
                    <SelectPrimitive.Trigger
                      id="order-status"
                      className="flex h-9 w-full cursor-pointer items-center justify-between overflow-hidden rounded-lg border border-border bg-background text-sm text-foreground transition-colors hover:border-foreground/30 focus:outline-hidden focus:ring-2 focus:ring-ring/40"
                    >
                      <span className="truncate px-3">
                        <SelectValue>{formatLabel(status)}</SelectValue>
                      </span>
                      <span className="flex h-full shrink-0 items-center justify-center border-l border-border px-2.5 text-foreground/70">
                        <ChevronDown className="size-3.5" />
                      </span>
                    </SelectPrimitive.Trigger>
                    <SelectContent className="rounded-xl border border-border bg-popover p-1.5 shadow-lg">
                      {ORDER_STATUSES.map((s) => (
                        <SelectItem
                          key={s}
                          value={s}
                          className="cursor-pointer rounded-lg py-2 pl-2.5 pr-8 text-sm focus:bg-muted"
                        >
                          {formatLabel(s)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="order-payment" className="text-xs font-semibold text-foreground">
                    Payment Status
                  </Label>
                  <Select
                    value={paymentStatus}
                    onValueChange={(v) => setPaymentStatus(v as PaymentStatus)}
                  >
                    <SelectPrimitive.Trigger
                      id="order-payment"
                      className="flex h-9 w-full cursor-pointer items-center justify-between overflow-hidden rounded-lg border border-border bg-background text-sm text-foreground transition-colors hover:border-foreground/30 focus:outline-hidden focus:ring-2 focus:ring-ring/40"
                    >
                      <span className="truncate px-3">
                        <SelectValue>{formatLabel(paymentStatus)}</SelectValue>
                      </span>
                      <span className="flex h-full shrink-0 items-center justify-center border-l border-border px-2.5 text-foreground/70">
                        <ChevronDown className="size-3.5" />
                      </span>
                    </SelectPrimitive.Trigger>
                    <SelectContent className="rounded-xl border border-border bg-popover p-1.5 shadow-lg">
                      {PAYMENT_STATUSES.map((p) => (
                        <SelectItem
                          key={p}
                          value={p}
                          className="cursor-pointer rounded-lg py-2 pl-2.5 pr-8 text-sm focus:bg-muted"
                        >
                          {formatLabel(p)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="order-address" className="text-xs font-semibold text-foreground">
                    Delivery Address{" "}
                    <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="order-address"
                    className="h-9 rounded-lg border-border bg-background px-3 text-sm shadow-none placeholder:text-muted-foreground/70"
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="Street, city, courier notes"
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="order-notes" className="text-xs font-semibold text-foreground">
                    Notes <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Textarea
                    id="order-notes"
                    rows={1}
                    className="min-h-9 resize-none rounded-lg border-border bg-background px-3 py-2 text-sm shadow-none placeholder:text-muted-foreground/70"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Saturday afternoon window"
                  />
                </div>
              </div>
            </div>

            {/* Card 2: Order / Booking Items */}
            <div className="space-y-3 rounded-xl border border-border bg-card p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-2.5">
                  <p className="text-sm font-semibold text-foreground">
                    {isServices ? "Booked Services" : "Order Items"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Total:{" "}
                    <span className="font-mono font-semibold tabular-nums text-foreground">
                      {totalPreview}
                    </span>
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={addItem}
                  className="h-7 rounded-lg border-border bg-background px-2.5 text-xs font-medium text-foreground shadow-none hover:bg-muted/60"
                >
                  <Plus className="size-3.5" />
                  Add Item
                </Button>
              </div>

              <div className="space-y-2.5">
                {items.map((line, index) => (
                  <div
                    key={index}
                    className="space-y-2 rounded-lg border border-border bg-muted/20 p-2.5"
                  >
                    {catalogOptions.length > 0 && (
                      <Select
                        value=""
                        onValueChange={(value) => {
                          const chosen = catalogOptions.find((o) => o.key === value);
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
                      >
                        <SelectPrimitive.Trigger
                          aria-label={`Choose catalog item for line ${index + 1}`}
                          className="flex h-8 w-full cursor-pointer items-center justify-between overflow-hidden rounded-lg border border-border bg-background text-xs text-muted-foreground transition-colors hover:border-foreground/30 focus:outline-hidden focus:ring-2 focus:ring-ring/40"
                        >
                          <span className="truncate px-2.5">Pick from catalog to auto-fill…</span>
                          <span className="flex h-full shrink-0 items-center justify-center border-l border-border px-2 text-foreground/70">
                            <ChevronDown className="size-3.5" />
                          </span>
                        </SelectPrimitive.Trigger>
                        <SelectContent className="rounded-xl border border-border bg-popover p-1.5 shadow-lg">
                          {catalogOptions.map((option) => (
                            <SelectItem
                              key={option.key}
                              value={option.key}
                              className="cursor-pointer rounded-lg py-1.5 pl-2.5 pr-8 text-xs focus:bg-muted"
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,0.85fr)_64px_minmax(0,0.75fr)_auto]">
                      <Input
                        aria-label="Item name"
                        placeholder="Item name"
                        className="col-span-2 h-8 rounded-lg border-border bg-background px-2.5 text-xs shadow-none sm:col-span-1"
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
                        className="col-span-2 h-8 rounded-lg border-border bg-background px-2.5 text-xs shadow-none sm:col-span-1"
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
                        className="h-8 rounded-lg border-border bg-background px-2 text-xs shadow-none"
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
                        className="h-8 rounded-lg border-border bg-background px-2.5 text-xs shadow-none"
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
                        className="col-span-2 h-8 w-full rounded-lg text-muted-foreground hover:text-destructive sm:col-span-1 sm:size-8"
                        disabled={items.length <= 1}
                        aria-label="Remove item"
                        onClick={() => setItems((prev) => prev.filter((_, idx) => idx !== index))}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer matching reference: Outline Cancel + Solid Dark Create */}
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
              disabled={
                saving || validItems.length === 0 || (!customerName.trim() && !customerPhone.trim())
              }
              className="h-9 rounded-lg bg-foreground px-4 text-sm font-medium text-background shadow-none hover:bg-foreground/90"
            >
              {saving ? "Creating…" : orderTitle}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
