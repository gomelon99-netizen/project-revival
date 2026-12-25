import { Banknote, ExternalLink, Landmark, Plus, Smartphone, Trash2 } from "lucide-react";

import {
  ONLINE_PAYMENT_PROVIDER_META,
  PaymentProviderLogo,
} from "@/components/commerce/payment-provider-logos";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  DEFAULT_PAYMENT_METHODS,
  type AgentSettings,
  type BankAccount,
  type BusinessPaymentMethods,
  type MobileMoneyAccount,
  type MobileMoneyType,
  type OnlinePaymentProviderId,
} from "@/lib/agent/types";
import { makeId } from "@/lib/commerce/catalog";
import { cn } from "@/lib/utils";

const MOBILE_TYPE_LABELS: Record<MobileMoneyType, string> = {
  paybill: "Paybill",
  till: "Buy Goods / Till",
  send_money: "Send money",
  phone: "Phone number",
};

const emptyMobileAccount = (): MobileMoneyAccount => ({
  id: makeId("mm"),
  provider: "M-Pesa",
  type: "paybill",
  businessNumber: "",
  accountNumber: "",
  accountName: "",
  note: "",
});

const emptyBankAccount = (): BankAccount => ({
  id: makeId("bnk"),
  bankName: "",
  accountName: "",
  accountNumber: "",
  branchOrSwift: "",
  note: "",
});

function normalizePaymentMethods(raw?: BusinessPaymentMethods): BusinessPaymentMethods {
  if (!raw) {
    return {
      online: {
        paypal: { ...DEFAULT_PAYMENT_METHODS.online.paypal },
        stripe: { ...DEFAULT_PAYMENT_METHODS.online.stripe },
        pesapal: { ...DEFAULT_PAYMENT_METHODS.online.pesapal },
        paystack: { ...DEFAULT_PAYMENT_METHODS.online.paystack },
        flutterwave: { ...DEFAULT_PAYMENT_METHODS.online.flutterwave },
        bachs: { ...DEFAULT_PAYMENT_METHODS.online.bachs },
      },
      mobileMoney: { enabled: false, accounts: [] },
      cash: { enabled: false, instructions: "" },
      bank: { enabled: false, accounts: [] },
    };
  }
  return {
    online: {
      paypal: raw.online?.paypal ?? { ...DEFAULT_PAYMENT_METHODS.online.paypal },
      stripe: raw.online?.stripe ?? { ...DEFAULT_PAYMENT_METHODS.online.stripe },
      pesapal: raw.online?.pesapal ?? { ...DEFAULT_PAYMENT_METHODS.online.pesapal },
      paystack: raw.online?.paystack ?? { ...DEFAULT_PAYMENT_METHODS.online.paystack },
      flutterwave: raw.online?.flutterwave ?? { ...DEFAULT_PAYMENT_METHODS.online.flutterwave },
      bachs: raw.online?.bachs ?? { ...DEFAULT_PAYMENT_METHODS.online.bachs },
    },
    mobileMoney: raw.mobileMoney ?? { enabled: false, accounts: [] },
    cash: raw.cash ?? { enabled: false, instructions: "" },
    bank: raw.bank ?? { enabled: false, accounts: [] },
  };
}

function isLinkValue(value: string): boolean {
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) || /^[a-z0-9-]+\.[a-z]{2,}\//i.test(trimmed);
}

function safeHref(value: string): string {
  const trimmed = value.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function PaymentsDeliveryTab({
  knowledge,
  editing,
  onChangeText,
  onChangePaymentMethods,
}: {
  knowledge: AgentSettings["knowledge"];
  editing: boolean;
  onChangeText: (key: "pricing" | "availability" | "delivery", value: string) => void;
  onChangePaymentMethods: (next: BusinessPaymentMethods) => void;
}) {
  const pm = normalizePaymentMethods(knowledge.paymentMethods);

  const updateOnline = (
    id: OnlinePaymentProviderId,
    patch: Partial<BusinessPaymentMethods["online"][OnlinePaymentProviderId]>,
  ) => {
    onChangePaymentMethods({
      ...pm,
      online: {
        ...pm.online,
        [id]: { ...pm.online[id], ...patch },
      },
    });
  };

  const enabledOnlineProviders = ONLINE_PAYMENT_PROVIDER_META.filter(
    (meta) => pm.online[meta.id]?.enabled,
  );
  const populatedMobileAccounts = pm.mobileMoney.accounts.filter(
    (a) => a.provider.trim() || a.businessNumber.trim(),
  );
  const populatedBankAccounts = pm.bank.accounts.filter(
    (a) => a.bankName.trim() || a.accountNumber.trim() || a.accountName.trim(),
  );

  const noteFieldDefs = [
    {
      key: "pricing",
      label: "Additional payment notes",
      hint: "Deposits, taxes, currencies, or payment rules your AI agent should know.",
      rows: 4,
      placeholder: "50% deposit required on custom orders. Prices include VAT...",
    },
    {
      key: "availability",
      label: "Availability and lead times",
      hint: "Typical turnaround, booking windows, or how customers should check availability.",
      rows: 3,
      placeholder: "Made-to-order items require 24 hours notice...",
    },
    {
      key: "delivery",
      label: "Delivery and fulfilment",
      hint: "Fees, delivery times, pickup points, shipping areas, or collection details.",
      rows: 4,
      placeholder: "Same-day delivery for orders placed before 2pm...",
    },
  ] as const;

  const visibleNoteFields = editing
    ? noteFieldDefs
    : noteFieldDefs.filter((field) => knowledge[field.key].trim().length > 0);

  const showOnline = editing || enabledOnlineProviders.length > 0;
  const showMobile = editing || pm.mobileMoney.enabled;
  const showCash = editing || pm.cash.enabled;
  const showBank = editing || pm.bank.enabled;
  const showNotes = visibleNoteFields.length > 0;

  if (!editing && !showOnline && !showMobile && !showCash && !showBank && !showNotes) {
    return (
      <div className="rounded-lg border border-dashed border-border bg-secondary/20 px-4 py-8 text-center">
        <p className="text-sm font-medium text-foreground">
          No payment or delivery details added yet
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Click <span className="font-medium text-foreground">Edit profile</span> to enable online
          payments, mobile money, cash, bank transfer, or delivery notes.
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-border">
      {/* Online payments */}
      {showOnline && (
        <section className="space-y-4 pb-6 first:pt-0">
          <div>
            <h3 className="text-sm font-semibold text-foreground sm:text-base">Online payments</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {editing
                ? "Enable the checkout providers you accept and add your public payment link or merchant handle."
                : "Online payment providers customers can pay with."}
            </p>
          </div>

          {editing ? (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {ONLINE_PAYMENT_PROVIDER_META.map((meta) => {
                const cfg = pm.online[meta.id];
                return (
                  <div
                    key={meta.id}
                    className={cn(
                      "min-w-0 rounded-lg border p-3.5 transition-colors",
                      cfg.enabled
                        ? "border-foreground/30 bg-card"
                        : "border-border bg-secondary/25",
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <PaymentProviderLogo id={meta.id} />
                      <div className="min-w-0 flex-1">
                        <label className="flex cursor-pointer items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {meta.name}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">{meta.tagline}</p>
                          </div>
                          <Checkbox
                            checked={cfg.enabled}
                            onCheckedChange={(checked) =>
                              updateOnline(meta.id, { enabled: checked === true })
                            }
                            aria-label={`Enable ${meta.name}`}
                            className="mt-0.5 shrink-0"
                          />
                        </label>
                      </div>
                    </div>

                    {cfg.enabled && (
                      <div className="mt-3 space-y-2.5 border-t border-border pt-3">
                        <div className="min-w-0 space-y-1">
                          <Label htmlFor={`pay-${meta.id}-link`} className="text-xs">
                            {meta.fieldLabel}
                          </Label>
                          <Input
                            id={`pay-${meta.id}-link`}
                            value={cfg.paymentLink}
                            onChange={(e) => updateOnline(meta.id, { paymentLink: e.target.value })}
                            placeholder={meta.placeholder}
                            className="h-9 w-full min-w-0 text-xs sm:text-sm"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <Label htmlFor={`pay-${meta.id}-note`} className="text-xs">
                            Customer note (optional)
                          </Label>
                          <Input
                            id={`pay-${meta.id}-note`}
                            value={cfg.note ?? ""}
                            onChange={(e) => updateOnline(meta.id, { note: e.target.value })}
                            placeholder="e.g. Include your order number as reference"
                            className="h-9 w-full min-w-0 text-xs sm:text-sm"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="divide-y divide-border">
              {enabledOnlineProviders.map((meta) => {
                const cfg = pm.online[meta.id];
                const link = cfg.paymentLink.trim();
                return (
                  <div key={meta.id} className="flex items-start gap-3 py-3.5">
                    <PaymentProviderLogo id={meta.id} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground">{meta.name}</p>
                      {link ? (
                        isLinkValue(link) ? (
                          <a
                            href={safeHref(link)}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-0.5 inline-flex max-w-full items-center gap-1 break-all text-xs font-medium text-primary-ink underline decoration-primary-ink/40 underline-offset-4 hover:decoration-primary-ink sm:text-sm"
                          >
                            <span>{link}</span>
                            <ExternalLink className="size-3 shrink-0" />
                          </a>
                        ) : (
                          <p className="mt-0.5 break-all text-xs text-foreground sm:text-sm">
                            {link}
                          </p>
                        )
                      ) : (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Enabled — no link or handle added yet.
                        </p>
                      )}
                      {cfg.note?.trim() && (
                        <p className="mt-1 text-xs text-muted-foreground">{cfg.note.trim()}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Mobile money */}
      {showMobile && (
        <section className="space-y-4 py-6 first:pt-0">
          <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary/50 text-foreground">
                <Smartphone className="size-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-foreground sm:text-base">Mobile money</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  M-Pesa Paybill/Till, Airtel Money, MTN MoMo, T-Kash, or any mobile wallet.
                </p>
              </div>
            </div>
            {editing && (
              <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                <Checkbox
                  checked={pm.mobileMoney.enabled}
                  onCheckedChange={(checked) =>
                    onChangePaymentMethods({
                      ...pm,
                      mobileMoney: {
                        enabled: checked === true,
                        accounts:
                          checked === true && pm.mobileMoney.accounts.length === 0
                            ? [emptyMobileAccount()]
                            : pm.mobileMoney.accounts,
                      },
                    })
                  }
                />
                Accept mobile money
              </label>
            )}
          </div>

          {editing ? (
            pm.mobileMoney.enabled ? (
              <div className="space-y-3">
                <div className="divide-y divide-border border-y border-border">
                  {pm.mobileMoney.accounts.map((acc, index) => (
                    <div key={acc.id} className="space-y-3 py-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                          Wallet {index + 1}
                        </p>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground hover:text-destructive"
                          aria-label="Remove mobile money account"
                          onClick={() =>
                            onChangePaymentMethods({
                              ...pm,
                              mobileMoney: {
                                ...pm.mobileMoney,
                                accounts: pm.mobileMoney.accounts.filter((_, i) => i !== index),
                              },
                            })
                          }
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                        <div className="min-w-0 space-y-1">
                          <Label className="text-xs">Provider</Label>
                          <Input
                            value={acc.provider}
                            onChange={(e) =>
                              onChangePaymentMethods({
                                ...pm,
                                mobileMoney: {
                                  ...pm.mobileMoney,
                                  accounts: pm.mobileMoney.accounts.map((item, i) =>
                                    i === index ? { ...item, provider: e.target.value } : item,
                                  ),
                                },
                              })
                            }
                            placeholder="M-Pesa, Airtel Money, MTN MoMo..."
                            className="h-9 w-full min-w-0"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <Label className="text-xs">Type</Label>
                          <select
                            value={acc.type}
                            onChange={(e) =>
                              onChangePaymentMethods({
                                ...pm,
                                mobileMoney: {
                                  ...pm.mobileMoney,
                                  accounts: pm.mobileMoney.accounts.map((item, i) =>
                                    i === index
                                      ? { ...item, type: e.target.value as MobileMoneyType }
                                      : item,
                                  ),
                                },
                              })
                            }
                            className="h-9 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm"
                          >
                            <option value="paybill">Paybill</option>
                            <option value="till">Buy Goods / Till</option>
                            <option value="send_money">Send money</option>
                            <option value="phone">Phone number</option>
                          </select>
                        </div>
                        <div className="min-w-0 space-y-1">
                          <Label className="text-xs">
                            {acc.type === "paybill"
                              ? "Paybill number"
                              : acc.type === "till"
                                ? "Till number"
                                : "Phone number"}
                          </Label>
                          <Input
                            value={acc.businessNumber}
                            onChange={(e) =>
                              onChangePaymentMethods({
                                ...pm,
                                mobileMoney: {
                                  ...pm.mobileMoney,
                                  accounts: pm.mobileMoney.accounts.map((item, i) =>
                                    i === index
                                      ? { ...item, businessNumber: e.target.value }
                                      : item,
                                  ),
                                },
                              })
                            }
                            placeholder={acc.type === "paybill" ? "522522" : "0712 345 678"}
                            className="h-9 w-full min-w-0 font-mono text-xs sm:text-sm"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <Label className="text-xs">Account / reference (optional)</Label>
                          <Input
                            value={acc.accountNumber ?? ""}
                            onChange={(e) =>
                              onChangePaymentMethods({
                                ...pm,
                                mobileMoney: {
                                  ...pm.mobileMoney,
                                  accounts: pm.mobileMoney.accounts.map((item, i) =>
                                    i === index ? { ...item, accountNumber: e.target.value } : item,
                                  ),
                                },
                              })
                            }
                            placeholder="e.g. Order number or business acct"
                            className="h-9 w-full min-w-0"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <Label className="text-xs">Recipient / account name (optional)</Label>
                          <Input
                            value={acc.accountName ?? ""}
                            onChange={(e) =>
                              onChangePaymentMethods({
                                ...pm,
                                mobileMoney: {
                                  ...pm.mobileMoney,
                                  accounts: pm.mobileMoney.accounts.map((item, i) =>
                                    i === index ? { ...item, accountName: e.target.value } : item,
                                  ),
                                },
                              })
                            }
                            placeholder="Acme Bakery Ltd"
                            className="h-9 w-full min-w-0"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <Label className="text-xs">Instructions (optional)</Label>
                          <Input
                            value={acc.note ?? ""}
                            onChange={(e) =>
                              onChangePaymentMethods({
                                ...pm,
                                mobileMoney: {
                                  ...pm.mobileMoney,
                                  accounts: pm.mobileMoney.accounts.map((item, i) =>
                                    i === index ? { ...item, note: e.target.value } : item,
                                  ),
                                },
                              })
                            }
                            placeholder="Share confirmation code after payment"
                            className="h-9 w-full min-w-0"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() =>
                    onChangePaymentMethods({
                      ...pm,
                      mobileMoney: {
                        ...pm.mobileMoney,
                        accounts: [...pm.mobileMoney.accounts, emptyMobileAccount()],
                      },
                    })
                  }
                >
                  <Plus className="size-3.5" /> Add mobile wallet
                </Button>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                Mobile money is turned off. Check &ldquo;Accept mobile money&rdquo; above to add a
                Paybill, Till, or wallet number.
              </p>
            )
          ) : populatedMobileAccounts.length === 0 ? (
            <p className="text-xs text-muted-foreground">Accepted — no wallet details added yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {populatedMobileAccounts.map((acc) => (
                <div key={acc.id} className="space-y-1 py-3.5">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="text-sm font-semibold text-foreground">
                      {acc.provider.trim() || "Mobile money"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {MOBILE_TYPE_LABELS[acc.type]}
                    </span>
                  </div>
                  <dl className="grid grid-cols-1 gap-x-6 gap-y-1 pt-1 text-xs sm:grid-cols-2 sm:text-sm">
                    {acc.businessNumber.trim() && (
                      <div>
                        <dt className="text-[11px] text-muted-foreground">Number</dt>
                        <dd className="font-mono text-foreground">{acc.businessNumber.trim()}</dd>
                      </div>
                    )}
                    {acc.accountNumber?.trim() && (
                      <div>
                        <dt className="text-[11px] text-muted-foreground">Account / reference</dt>
                        <dd className="font-mono text-foreground">{acc.accountNumber.trim()}</dd>
                      </div>
                    )}
                    {acc.accountName?.trim() && (
                      <div>
                        <dt className="text-[11px] text-muted-foreground">Account name</dt>
                        <dd className="text-foreground">{acc.accountName.trim()}</dd>
                      </div>
                    )}
                  </dl>
                  {acc.note?.trim() && (
                    <p className="pt-0.5 text-xs text-muted-foreground">{acc.note.trim()}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Cash */}
      {showCash && (
        <section className="space-y-4 py-6 first:pt-0">
          <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary/50 text-foreground">
                <Banknote className="size-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-foreground sm:text-base">Cash</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Cash on delivery, in-store payment, or collection on pickup.
                </p>
              </div>
            </div>
            {editing && (
              <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                <Checkbox
                  checked={pm.cash.enabled}
                  onCheckedChange={(checked) =>
                    onChangePaymentMethods({
                      ...pm,
                      cash: { ...pm.cash, enabled: checked === true },
                    })
                  }
                />
                Accept cash
              </label>
            )}
          </div>

          {editing ? (
            pm.cash.enabled ? (
              <div className="max-w-2xl space-y-1.5">
                <Label htmlFor="cash-instructions" className="text-xs">
                  Cash instructions (optional)
                </Label>
                <Textarea
                  id="cash-instructions"
                  rows={3}
                  maxLength={500}
                  value={pm.cash.instructions}
                  onChange={(e) =>
                    onChangePaymentMethods({
                      ...pm,
                      cash: { ...pm.cash, instructions: e.target.value },
                    })
                  }
                  placeholder="e.g. Cash on delivery available within the city. Please have exact change ready."
                  className="w-full min-w-0 text-sm"
                />
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Cash payments are turned off.</p>
            )
          ) : (
            <p className="whitespace-pre-wrap break-words text-sm text-foreground">
              {pm.cash.instructions.trim() || "Accepted on delivery or in person."}
            </p>
          )}
        </section>
      )}

      {/* Bank transfer */}
      {showBank && (
        <section className="space-y-4 py-6 first:pt-0">
          <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-secondary/50 text-foreground">
                <Landmark className="size-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-foreground sm:text-base">
                  Bank transfer
                </h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Direct deposit, EFT, RTGS, or international wire details.
                </p>
              </div>
            </div>
            {editing && (
              <label className="flex shrink-0 cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                <Checkbox
                  checked={pm.bank.enabled}
                  onCheckedChange={(checked) =>
                    onChangePaymentMethods({
                      ...pm,
                      bank: {
                        enabled: checked === true,
                        accounts:
                          checked === true && pm.bank.accounts.length === 0
                            ? [emptyBankAccount()]
                            : pm.bank.accounts,
                      },
                    })
                  }
                />
                Accept bank transfer
              </label>
            )}
          </div>

          {editing ? (
            pm.bank.enabled ? (
              <div className="space-y-3">
                <div className="divide-y divide-border border-y border-border">
                  {pm.bank.accounts.map((acc, index) => (
                    <div key={acc.id} className="space-y-3 py-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                          Bank account {index + 1}
                        </p>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground hover:text-destructive"
                          aria-label="Remove bank account"
                          onClick={() =>
                            onChangePaymentMethods({
                              ...pm,
                              bank: {
                                ...pm.bank,
                                accounts: pm.bank.accounts.filter((_, i) => i !== index),
                              },
                            })
                          }
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                        <div className="min-w-0 space-y-1">
                          <Label className="text-xs">Bank name</Label>
                          <Input
                            value={acc.bankName}
                            onChange={(e) =>
                              onChangePaymentMethods({
                                ...pm,
                                bank: {
                                  ...pm.bank,
                                  accounts: pm.bank.accounts.map((item, i) =>
                                    i === index ? { ...item, bankName: e.target.value } : item,
                                  ),
                                },
                              })
                            }
                            placeholder="Equity Bank / Chase / Barclays"
                            className="h-9 w-full min-w-0"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <Label className="text-xs">Account name</Label>
                          <Input
                            value={acc.accountName}
                            onChange={(e) =>
                              onChangePaymentMethods({
                                ...pm,
                                bank: {
                                  ...pm.bank,
                                  accounts: pm.bank.accounts.map((item, i) =>
                                    i === index ? { ...item, accountName: e.target.value } : item,
                                  ),
                                },
                              })
                            }
                            placeholder="Acme Bakery Ltd"
                            className="h-9 w-full min-w-0"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <Label className="text-xs">Account number / IBAN</Label>
                          <Input
                            value={acc.accountNumber}
                            onChange={(e) =>
                              onChangePaymentMethods({
                                ...pm,
                                bank: {
                                  ...pm.bank,
                                  accounts: pm.bank.accounts.map((item, i) =>
                                    i === index ? { ...item, accountNumber: e.target.value } : item,
                                  ),
                                },
                              })
                            }
                            placeholder="0123456789012"
                            className="h-9 w-full min-w-0 font-mono text-xs sm:text-sm"
                          />
                        </div>
                        <div className="min-w-0 space-y-1">
                          <Label className="text-xs">Branch / Routing / SWIFT (optional)</Label>
                          <Input
                            value={acc.branchOrSwift ?? ""}
                            onChange={(e) =>
                              onChangePaymentMethods({
                                ...pm,
                                bank: {
                                  ...pm.bank,
                                  accounts: pm.bank.accounts.map((item, i) =>
                                    i === index ? { ...item, branchOrSwift: e.target.value } : item,
                                  ),
                                },
                              })
                            }
                            placeholder="EQBLKENA"
                            className="h-9 w-full min-w-0 font-mono text-xs sm:text-sm"
                          />
                        </div>
                        <div className="min-w-0 space-y-1 lg:col-span-2">
                          <Label className="text-xs">Reference / instructions (optional)</Label>
                          <Input
                            value={acc.note ?? ""}
                            onChange={(e) =>
                              onChangePaymentMethods({
                                ...pm,
                                bank: {
                                  ...pm.bank,
                                  accounts: pm.bank.accounts.map((item, i) =>
                                    i === index ? { ...item, note: e.target.value } : item,
                                  ),
                                },
                              })
                            }
                            placeholder="Use your order number as payment reference"
                            className="h-9 w-full min-w-0"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() =>
                    onChangePaymentMethods({
                      ...pm,
                      bank: {
                        ...pm.bank,
                        accounts: [...pm.bank.accounts, emptyBankAccount()],
                      },
                    })
                  }
                >
                  <Plus className="size-3.5" /> Add bank account
                </Button>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">Bank transfer is turned off.</p>
            )
          ) : populatedBankAccounts.length === 0 ? (
            <p className="text-xs text-muted-foreground">Accepted — no bank details added yet.</p>
          ) : (
            <div className="divide-y divide-border">
              {populatedBankAccounts.map((acc) => (
                <div key={acc.id} className="space-y-1.5 py-3.5">
                  <p className="text-sm font-semibold text-foreground">
                    {acc.bankName.trim() || "Bank account"}
                  </p>
                  <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2 sm:text-sm">
                    {acc.accountName.trim() && (
                      <div>
                        <dt className="text-[11px] text-muted-foreground">Account name</dt>
                        <dd className="text-foreground">{acc.accountName.trim()}</dd>
                      </div>
                    )}
                    {acc.accountNumber.trim() && (
                      <div>
                        <dt className="text-[11px] text-muted-foreground">Account number / IBAN</dt>
                        <dd className="break-all font-mono text-foreground">
                          {acc.accountNumber.trim()}
                        </dd>
                      </div>
                    )}
                    {acc.branchOrSwift?.trim() && (
                      <div>
                        <dt className="text-[11px] text-muted-foreground">Branch / SWIFT</dt>
                        <dd className="font-mono text-foreground">{acc.branchOrSwift.trim()}</dd>
                      </div>
                    )}
                  </dl>
                  {acc.note?.trim() && (
                    <p className="pt-0.5 text-xs text-muted-foreground">{acc.note.trim()}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Additional notes & Delivery */}
      {showNotes && (
        <div className="divide-y divide-border first:[&>section]:pt-0">
          {visibleNoteFields.map((field) => {
            const value = knowledge[field.key].trim();
            return (
              <section key={field.key} className="min-w-0 py-5">
                <div className="min-w-0 max-w-2xl space-y-2">
                  {editing ? (
                    <>
                      <Label htmlFor={`profile-${field.key}`} className="text-sm font-semibold">
                        {field.label}
                      </Label>
                      <p className="text-xs leading-relaxed text-muted-foreground">{field.hint}</p>
                      <Textarea
                        id={`profile-${field.key}`}
                        rows={field.rows}
                        maxLength={20000}
                        value={knowledge[field.key]}
                        onChange={(e) => onChangeText(field.key, e.target.value)}
                        placeholder={field.placeholder}
                        className="w-full min-w-0 resize-y text-sm leading-relaxed"
                      />
                    </>
                  ) : (
                    <>
                      <h3 className="text-sm font-semibold text-foreground">{field.label}</h3>
                      <p className="text-xs leading-relaxed text-muted-foreground">{field.hint}</p>
                      <p
                        className={cn(
                          "whitespace-pre-wrap break-words pt-1 text-sm leading-relaxed",
                          value ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {value || "Not added yet."}
                      </p>
                    </>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
