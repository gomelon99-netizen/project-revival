import { format, startOfDay, subDays } from "date-fns";
import { Plus } from "lucide-react";
import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Button } from "@/components/ui/button";
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type CommerceOrder,
  type OrderStatus,
  type PaymentStatus,
} from "@/lib/agent/types";
import { cn } from "@/lib/utils";

const STATUS_BAR_CLASS: Record<OrderStatus, string> = {
  pending: "bg-amber-500",
  confirmed: "bg-sky-600",
  preparing: "bg-neutral-500",
  fulfilled: "bg-emerald-600",
  cancelled: "bg-red-500",
};

const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  paid: "Paid",
  pending_verification: "Verifying",
  unpaid: "Unpaid",
  refunded: "Refunded",
};

interface OverviewAnalyticsProps {
  orders: CommerceOrder[];
  offeringMode: "products" | "services";
  onCreateOrder: () => void;
  onFilterStatus: (status: OrderStatus) => void;
}

export function OverviewAnalytics({
  orders,
  offeringMode,
  onCreateOrder,
  onFilterStatus,
}: OverviewAnalyticsProps) {
  const nounPlural = offeringMode === "services" ? "bookings" : "orders";
  const nounSingular = offeringMode === "services" ? "booking" : "order";

  const chartData = useMemo(() => {
    const today = startOfDay(new Date());
    const days = Array.from({ length: 14 }, (_, idx) => {
      const date = subDays(today, 13 - idx);
      const key = format(date, "yyyy-MM-dd");
      return {
        key,
        label: format(date, "MMM d"),
        shortLabel: idx % 2 === 1 || idx === 13 ? format(date, "d") : "",
        count: 0,
      };
    });
    const byKey = new Map(days.map((d) => [d.key, d]));
    for (const order of orders) {
      const parsed = new Date(order.createdAt);
      if (Number.isNaN(parsed.getTime())) continue;
      const bucket = byKey.get(format(parsed, "yyyy-MM-dd"));
      if (bucket) bucket.count += 1;
    }
    return days;
  }, [orders]);

  const recent14Total = useMemo(() => chartData.reduce((sum, d) => sum + d.count, 0), [chartData]);

  const statusCounts = useMemo(() => {
    const map: Record<OrderStatus, number> = {
      pending: 0,
      confirmed: 0,
      preparing: 0,
      fulfilled: 0,
      cancelled: 0,
    };
    for (const order of orders) {
      map[order.status] = (map[order.status] ?? 0) + 1;
    }
    return map;
  }, [orders]);

  const paymentCounts = useMemo(() => {
    const map: Record<PaymentStatus, number> = {
      unpaid: 0,
      pending_verification: 0,
      paid: 0,
      refunded: 0,
    };
    for (const order of orders) {
      map[order.paymentStatus] = (map[order.paymentStatus] ?? 0) + 1;
    }
    return map;
  }, [orders]);

  return (
    <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
      {/* Real 14-day Orders / Bookings Volume */}
      <section className="flex flex-col rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              {offeringMode === "services" ? "Bookings" : "Orders"} — last 14 days
            </h2>
          </div>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {recent14Total} total
          </span>
        </div>

        <div className="flex-1 p-4">
          {recent14Total === 0 ? (
            <div className="flex h-52 flex-col items-center justify-center text-center">
              <p className="text-sm font-medium text-foreground">
                No {nounPlural} in the last 14 days
              </p>
              <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                New {nounPlural} recorded manually or from WhatsApp will plot here by date.
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-4 h-8 rounded-md px-3 text-xs"
                onClick={onCreateOrder}
              >
                <Plus className="size-3.5" /> New {nounSingular}
              </Button>
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 6, left: -22, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="2 2" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    interval={1}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                    contentStyle={{
                      backgroundColor: "var(--popover)",
                      borderColor: "var(--border)",
                      borderRadius: "6px",
                      fontSize: "12px",
                      color: "var(--popover-foreground)",
                    }}
                    formatter={(value: number) => [
                      value,
                      offeringMode === "services" ? "Bookings" : "Orders",
                    ]}
                  />
                  <Bar
                    dataKey="count"
                    fill="var(--foreground)"
                    radius={[3, 3, 0, 0]}
                    maxBarSize={28}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Real Status & Payment Breakdown */}
      <section className="flex flex-col rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">Status breakdown</h2>
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {orders.length} all-time
          </span>
        </div>

        <div className="flex flex-1 flex-col justify-between gap-5 p-4">
          <div className="space-y-2.5">
            {ORDER_STATUSES.map((status) => {
              const count = statusCounts[status];
              const pct = orders.length > 0 ? Math.round((count / orders.length) * 100) : 0;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => onFilterStatus(status)}
                  className="group block w-full cursor-pointer text-left"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="capitalize text-foreground group-hover:underline">
                      {status}
                    </span>
                    <span className="font-mono tabular-nums text-muted-foreground">
                      {count} <span className="text-[11px]">({pct}%)</span>
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className={cn(
                        "h-full transition-[width] duration-300",
                        STATUS_BAR_CLASS[status],
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="border-t border-border pt-3.5">
            <p className="text-xs font-medium text-muted-foreground">Payment state</p>
            <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-2">
              {PAYMENT_STATUSES.map((pay) => (
                <div key={pay} className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{PAYMENT_LABELS[pay]}</span>
                  <span className="font-mono font-medium tabular-nums text-foreground">
                    {paymentCounts[pay]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
