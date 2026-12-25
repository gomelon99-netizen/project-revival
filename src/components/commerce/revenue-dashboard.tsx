import { format, startOfDay, subDays } from "date-fns";
import { Plus, Settings2, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Button } from "@/components/ui/button";
import {
  PAYMENT_STATUSES,
  type BusinessProduct,
  type CommerceOrder,
  type PaymentStatus,
} from "@/lib/agent/types";
import { currencySymbolFor, formatMoney, parsePriceValue } from "@/lib/commerce/catalog";
import { cn } from "@/lib/utils";

type RevenueRange = "7d" | "14d" | "30d" | "all";

const RANGE_OPTIONS: { id: RevenueRange; label: string }[] = [
  { id: "7d", label: "7D" },
  { id: "14d", label: "14D" },
  { id: "30d", label: "30D" },
  { id: "all", label: "All time" },
];

const PAYMENT_META: Record<PaymentStatus, { label: string; bar: string; badge: string }> = {
  paid: {
    label: "Paid",
    bar: "bg-emerald-600",
    badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  },
  pending_verification: {
    label: "Verifying",
    bar: "bg-amber-500",
    badge: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  },
  unpaid: {
    label: "Unpaid",
    bar: "bg-neutral-400",
    badge: "border-border bg-muted/50 text-muted-foreground",
  },
  refunded: {
    label: "Refunded",
    bar: "bg-red-500",
    badge: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-400",
  },
};

interface RevenueDashboardProps {
  orders: CommerceOrder[];
  products: BusinessProduct[];
  currencyCode?: string | undefined;
  offeringMode: "products" | "services";
  onCreateOrder: () => void;
  onOpenOrder: (orderId: string) => void;
  onOpenCurrencySettings: () => void;
}

export function RevenueDashboard({
  orders,
  products,
  currencyCode = "USD",
  offeringMode,
  onCreateOrder,
  onOpenOrder,
  onOpenCurrencySettings,
}: RevenueDashboardProps) {
  const [range, setRange] = useState<RevenueRange>("30d");
  const isServices = offeringMode === "services";
  const nounSingular = isServices ? "booking" : "order";
  const nounPlural = isServices ? "bookings" : "orders";
  const prefix = currencySymbolFor(currencyCode);

  const filteredOrders = useMemo(() => {
    if (range === "all") return orders;
    const days = range === "7d" ? 7 : range === "14d" ? 14 : 30;
    const cutoff = startOfDay(subDays(new Date(), days - 1)).getTime();
    return orders.filter((order) => {
      const time = new Date(order.createdAt).getTime();
      return Number.isFinite(time) && time >= cutoff;
    });
  }, [orders, range]);

  const costByProductName = useMemo(() => {
    const map = new Map<string, number>();
    for (const product of products) {
      const cost = parsePriceValue(product.costPrice ?? "");
      if (cost && product.name.trim()) {
        map.set(product.name.trim().toLowerCase(), cost.amount);
      }
    }
    return map;
  }, [products]);

  const metrics = useMemo(() => {
    let grossRevenue = 0;
    let collected = 0;
    let outstanding = 0;
    let refunded = 0;
    let activeCount = 0;
    let maxDecimals = 0;
    let estCost = 0;
    let hasCostData = false;

    const byPayment: Record<PaymentStatus, { count: number; amount: number }> = {
      paid: { count: 0, amount: 0 },
      pending_verification: { count: 0, amount: 0 },
      unpaid: { count: 0, amount: 0 },
      refunded: { count: 0, amount: 0 },
    };

    const byItem = new Map<string, { name: string; qty: number; revenue: number }>();

    for (const order of filteredOrders) {
      const parsed = parsePriceValue(order.total);
      const amount = parsed?.amount ?? 0;
      if (parsed && parsed.decimals > maxDecimals) maxDecimals = parsed.decimals;

      byPayment[order.paymentStatus].count += 1;
      byPayment[order.paymentStatus].amount += amount;

      if (order.paymentStatus === "refunded") {
        refunded += amount;
        continue;
      }
      if (order.status === "cancelled") continue;

      activeCount += 1;
      grossRevenue += amount;
      if (order.paymentStatus === "paid") {
        collected += amount;
      } else {
        outstanding += amount;
      }

      for (const item of order.items) {
        const lineParsed = parsePriceValue(item.unitPrice);
        const qty = Math.max(1, item.quantity);
        const lineRev = (lineParsed?.amount ?? 0) * qty;
        const key = item.name.trim().toLowerCase() || "item";
        const current = byItem.get(key) ?? {
          name: item.name.trim() || "Unnamed item",
          qty: 0,
          revenue: 0,
        };
        current.qty += qty;
        current.revenue += lineRev;
        byItem.set(key, current);

        const unitCost = costByProductName.get(key);
        if (unitCost !== undefined) {
          hasCostData = true;
          estCost += unitCost * qty;
        }
      }
    }

    const avgOrder = activeCount > 0 ? grossRevenue / activeCount : 0;
    const estProfit = hasCostData ? grossRevenue - estCost : null;
    const topItems = [...byItem.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5);

    return {
      grossRevenue,
      collected,
      outstanding,
      refunded,
      activeCount,
      avgOrder,
      estProfit,
      decimals: maxDecimals,
      byPayment,
      topItems,
    };
  }, [filteredOrders, costByProductName]);

  const chartData = useMemo(() => {
    const today = startOfDay(new Date());
    const numDays = range === "7d" ? 7 : range === "14d" ? 14 : 30;
    const buckets: { key: string; label: string; paid: number; unpaid: number }[] = [];
    const byKey = new Map<string, (typeof buckets)[number]>();

    if (range === "all" && filteredOrders.length > 0) {
      const monthMap = new Map<string, { label: string; paid: number; unpaid: number }>();
      for (const order of filteredOrders) {
        if (order.status === "cancelled" || order.paymentStatus === "refunded") continue;
        const date = new Date(order.createdAt);
        if (Number.isNaN(date.getTime())) continue;
        const key = format(date, "yyyy-MM");
        const entry = monthMap.get(key) ?? {
          label: format(date, "MMM yy"),
          paid: 0,
          unpaid: 0,
        };
        const amount = parsePriceValue(order.total)?.amount ?? 0;
        if (order.paymentStatus === "paid") entry.paid += amount;
        else entry.unpaid += amount;
        monthMap.set(key, entry);
      }
      return [...monthMap.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, value]) => ({ key, ...value }));
    }

    for (let i = numDays - 1; i >= 0; i -= 1) {
      const d = subDays(today, i);
      const key = format(d, "yyyy-MM-dd");
      const row = { key, label: format(d, "MMM d"), paid: 0, unpaid: 0 };
      buckets.push(row);
      byKey.set(key, row);
    }
    for (const order of filteredOrders) {
      if (order.status === "cancelled" || order.paymentStatus === "refunded") continue;
      const date = new Date(order.createdAt);
      if (Number.isNaN(date.getTime())) continue;
      const row = byKey.get(format(date, "yyyy-MM-dd"));
      if (!row) continue;
      const amount = parsePriceValue(order.total)?.amount ?? 0;
      if (order.paymentStatus === "paid") row.paid += amount;
      else row.unpaid += amount;
    }
    return buckets;
  }, [filteredOrders, range]);

  const fmt = (value: number) => formatMoney(value, prefix, metrics.decimals);
  const recentLedger = useMemo(
    () =>
      [...filteredOrders]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 12),
    [filteredOrders],
  );

  const collectedRate =
    metrics.grossRevenue > 0 ? Math.round((metrics.collected / metrics.grossRevenue) * 100) : 0;

  if (orders.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card px-4 py-12 text-center sm:px-6 sm:py-20">
        <div className="mx-auto flex size-10 items-center justify-center rounded-lg border border-border bg-muted/40 text-muted-foreground sm:size-11">
          <Wallet className="size-4 sm:size-5" />
        </div>
        <h2 className="mt-3 text-sm font-semibold text-foreground sm:text-base">No revenue yet</h2>
        <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground sm:text-sm">
          Once you record {nounPlural} and mark payments as paid, your income breakdown, trends, and
          transactions will appear here.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            size="sm"
            className="h-8 rounded-md px-3.5 text-xs"
            onClick={onCreateOrder}
          >
            <Plus className="size-3.5" /> New {nounSingular}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-md px-3.5 text-xs"
            onClick={onOpenCurrencySettings}
          >
            <Settings2 className="size-3.5" />
            Currency: <span className="font-mono font-semibold">{currencyCode.toUpperCase()}</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Range & Currency Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          type="button"
          onClick={onOpenCurrencySettings}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
        >
          <Settings2 className="size-3.5" />
          <span>
            Currency:{" "}
            <span className="font-mono font-semibold text-foreground">
              {currencyCode.toUpperCase()}
            </span>
          </span>
        </button>

        <div className="inline-flex items-center rounded-lg border border-border bg-card p-0.5">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={cn(
                "cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                range === opt.id
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {metrics.activeCount === 0 && filteredOrders.length === 0 ? (
        <div className="rounded-lg border border-border bg-card px-4 py-12 text-center sm:px-6 sm:py-16">
          <div className="mx-auto flex size-10 items-center justify-center rounded-lg border border-border bg-muted/40 text-muted-foreground">
            <Wallet className="size-4 sm:size-5" />
          </div>
          <h2 className="mt-3 text-sm font-semibold text-foreground sm:text-base">
            No {nounPlural} in this period
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground sm:text-sm">
            Try switching to a wider date range to see your recorded income.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 rounded-md px-3.5 text-xs"
              onClick={() => setRange("all")}
            >
              View all time
            </Button>
          </div>
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <div className="rounded-xl border border-border bg-card p-3.5 sm:p-4">
              <p className="text-xs text-muted-foreground">Gross revenue</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground sm:text-2xl">
                {fmt(metrics.grossRevenue)}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {metrics.activeCount} active {metrics.activeCount === 1 ? nounSingular : nounPlural}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-3.5 sm:p-4">
              <p className="text-xs text-muted-foreground">Collected (paid)</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground sm:text-2xl">
                {fmt(metrics.collected)}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">{collectedRate}% collected</p>
            </div>

            <div className="rounded-xl border border-border bg-card p-3.5 sm:p-4">
              <p className="text-xs text-muted-foreground">Outstanding</p>
              <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground sm:text-2xl">
                {fmt(metrics.outstanding)}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {metrics.byPayment.unpaid.count + metrics.byPayment.pending_verification.count}{" "}
                awaiting payment
              </p>
            </div>

            <div className="rounded-xl border border-border bg-card p-3.5 sm:p-4">
              <p className="text-xs text-muted-foreground">
                {metrics.estProfit !== null ? "Est. profit" : `Avg. ${nounSingular} value`}
              </p>
              <p
                className={cn(
                  "mt-1 font-mono text-lg font-semibold tabular-nums sm:text-2xl",
                  metrics.estProfit !== null && metrics.estProfit < 0
                    ? "text-destructive"
                    : "text-foreground",
                )}
              >
                {metrics.estProfit !== null ? fmt(metrics.estProfit) : fmt(metrics.avgOrder)}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                {metrics.estProfit !== null
                  ? `Avg. ${fmt(metrics.avgOrder)} / ${nounSingular}`
                  : metrics.refunded > 0
                    ? `${fmt(metrics.refunded)} refunded`
                    : `Across ${metrics.activeCount} ${nounPlural}`}
              </p>
            </div>
          </div>

          {/* Revenue Chart */}
          <section className="rounded-xl border border-border bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Income over time</h2>
                <p className="text-xs text-muted-foreground">
                  Paid vs outstanding {nounPlural} recorded in this period.
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-sm bg-emerald-600" />
                  Paid
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-sm bg-neutral-300 dark:bg-neutral-600" />
                  Outstanding
                </span>
              </div>
            </div>

            <div className="p-3 sm:p-4">
              {metrics.activeCount === 0 ? (
                <div className="flex h-44 flex-col items-center justify-center text-center sm:h-56">
                  <p className="text-sm font-medium text-foreground">No income recorded yet</p>
                  <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                    Create {nounPlural} and mark payments as paid to track your revenue here.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onCreateOrder}
                    className="mt-3 h-8 rounded-lg px-3 text-xs"
                  >
                    <Plus className="size-3.5" />
                    New {nounSingular}
                  </Button>
                </div>
              ) : (
                <div className="h-52 w-full sm:h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 6, left: -12, bottom: 0 }}>
                      <CartesianGrid
                        vertical={false}
                        stroke="var(--border)"
                        strokeDasharray="2 2"
                      />
                      <XAxis
                        dataKey="label"
                        tickLine={false}
                        axisLine={false}
                        interval={range === "30d" ? 4 : range === "14d" ? 1 : 0}
                        tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                      />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                        tickFormatter={(v: number) => formatMoney(v, prefix, 0)}
                      />
                      <Tooltip
                        cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                        contentStyle={{
                          backgroundColor: "var(--popover)",
                          borderColor: "var(--border)",
                          borderRadius: "8px",
                          fontSize: "11px",
                          color: "var(--popover-foreground)",
                        }}
                        formatter={(value: number, name: string) => [
                          fmt(value),
                          name === "paid" ? "Paid" : "Outstanding",
                        ]}
                      />
                      <Bar
                        dataKey="paid"
                        stackId="rev"
                        fill="#059669"
                        radius={[0, 0, 0, 0]}
                        maxBarSize={28}
                      />
                      <Bar
                        dataKey="unpaid"
                        stackId="rev"
                        fill="var(--input)"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </section>

          {/* Breakdown row */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Payment Breakdown */}
            <section className="rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className="text-sm font-semibold text-foreground">By payment status</h2>
                <span className="font-mono text-xs tabular-nums text-muted-foreground">
                  {filteredOrders.length} {filteredOrders.length === 1 ? nounSingular : nounPlural}
                </span>
              </div>
              <div className="space-y-3 p-4">
                {PAYMENT_STATUSES.map((status) => {
                  const row = metrics.byPayment[status];
                  const denom = metrics.grossRevenue + metrics.refunded;
                  const pct = denom > 0 ? Math.round((row.amount / denom) * 100) : 0;
                  return (
                    <div key={status} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-foreground">
                          {PAYMENT_META[status].label}{" "}
                          <span className="font-normal text-muted-foreground">({row.count})</span>
                        </span>
                        <span className="font-mono tabular-nums text-foreground">
                          {fmt(row.amount)}{" "}
                          <span className="text-[11px] text-muted-foreground">({pct}%)</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className={cn(
                            "h-full transition-[width] duration-300",
                            PAYMENT_META[status].bar,
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Top Products / Services */}
            <section className="rounded-xl border border-border bg-card">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h2 className="text-sm font-semibold text-foreground">
                  Top {isServices ? "services" : "products"}
                </h2>
                <span className="text-xs text-muted-foreground">By revenue</span>
              </div>
              {metrics.topItems.length === 0 ? (
                <div className="flex h-36 items-center justify-center p-4 text-center text-xs text-muted-foreground">
                  No sales data for this period yet.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {metrics.topItems.map((item) => {
                    const share =
                      metrics.grossRevenue > 0
                        ? Math.round((item.revenue / metrics.grossRevenue) * 100)
                        : 0;
                    return (
                      <div
                        key={item.name}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{item.name}</p>
                          <p className="text-[11px] text-muted-foreground">{item.qty} sold</p>
                        </div>
                        <div className="shrink-0 text-right font-mono tabular-nums">
                          <p className="font-semibold text-foreground">{fmt(item.revenue)}</p>
                          <p className="text-[11px] text-muted-foreground">{share}%</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Recent Income Ledger */}
          <section className="overflow-hidden rounded-xl border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold text-foreground">Recent transactions</h2>
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                {recentLedger.length} shown
              </span>
            </div>

            {recentLedger.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No transactions in this period.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-[13px]">
                  <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">
                        {isServices ? "Booking" : "Order"}
                      </th>
                      <th className="px-4 py-2.5 font-medium">Customer</th>
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium">Payment</th>
                      <th className="px-4 py-2.5 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {recentLedger.map((order) => {
                      const date = new Date(order.createdAt);
                      const dateLabel = Number.isNaN(date.getTime())
                        ? "—"
                        : format(date, "MMM d, yyyy");
                      const meta = PAYMENT_META[order.paymentStatus];
                      return (
                        <tr
                          key={order.id}
                          onClick={() => onOpenOrder(order.id)}
                          className="cursor-pointer transition-colors hover:bg-muted/30"
                        >
                          <td className="whitespace-nowrap px-4 py-2.5 font-mono font-medium text-foreground">
                            {order.orderNumber}
                          </td>
                          <td className="max-w-[180px] truncate px-4 py-2.5 text-foreground">
                            {order.customerName}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                            {dateLabel}
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5">
                            <span
                              className={cn(
                                "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium",
                                meta.badge,
                              )}
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-medium tabular-nums text-foreground">
                            {order.total}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
