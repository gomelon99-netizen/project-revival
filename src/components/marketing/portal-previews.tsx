import {
  Activity,
  BookOpen,
  Boxes,
  Building2,
  Code2,
  KeyRound,
  LayoutDashboard,
  Package,
  Phone,
  Plus,
  ShoppingBag,
  Sparkles,
  Store,
  Users,
  Wallet,
  Webhook,
} from "lucide-react";

import { cn } from "@/lib/utils";

const COMMERCE_CHART_BARS = [42, 58, 48, 70, 64, 82, 55, 76, 88, 68, 92, 85, 74, 96];

const ORDER_BREAKDOWN = [
  { label: "Fulfilled", count: 94, pct: 72 },
  { label: "Confirmed", count: 18, pct: 14 },
  { label: "Preparing", count: 11, pct: 8 },
  { label: "Pending", count: 8, pct: 6 },
];

export function CommercePortalPreview() {
  return (
    <div className="grid min-h-[22rem] grid-cols-1 bg-background text-left sm:grid-cols-[12rem_1fr]">
      {/* Sidebar */}
      <div className="hidden flex-col justify-between border-r border-border bg-secondary/35 p-3 sm:flex">
        <div>
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-foreground text-background">
              <Store className="size-3.5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">Oak &amp; Linen</p>
              <p className="truncate text-[10px] text-muted-foreground">Retail · Goods</p>
            </div>
          </div>

          <ul className="mt-3 space-y-0.5 text-[11.5px]">
            {[
              { icon: LayoutDashboard, label: "Overview", active: true },
              { icon: Package, label: "Products", count: "38" },
              { icon: Boxes, label: "Inventory", count: "52" },
              { icon: ShoppingBag, label: "Orders", count: "131" },
              { icon: Wallet, label: "Revenue" },
              { icon: Users, label: "Customers", count: "64" },
              { icon: Building2, label: "Business profile" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.label}
                  className={cn(
                    "flex items-center justify-between rounded-md px-2 py-1.5",
                    item.active ? "bg-muted font-medium text-foreground" : "text-muted-foreground",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="size-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.count && (
                    <span className="font-mono text-[10px] tabular-nums">{item.count}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </div>

        <p className="truncate border-t border-border pt-2.5 text-[10.5px] text-muted-foreground">
          ops@oakandlinen.com
        </p>
      </div>

      {/* Main workspace */}
      <div className="min-w-0 p-3.5 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="text-xs">
            <span className="text-muted-foreground">Oak &amp; Linen / </span>
            <span className="font-semibold text-foreground">Overview</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[10.5px] font-medium text-foreground">
              <ShoppingBag className="size-3" />
              New order
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-foreground px-2 py-1 text-[10.5px] font-medium text-background">
              <Plus className="size-3" />
              Add product
            </span>
          </div>
        </div>

        {/* KPI strip */}
        <div className="mt-3.5 grid grid-cols-2 divide-x divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-4 sm:divide-y-0">
          {[
            { label: "Revenue", value: "$14,820", sub: "118 paid · excl. cancelled" },
            { label: "Open orders", value: "18", sub: "8 pending · 131 total" },
            { label: "Customers", value: "64", sub: "49 repeat buyers" },
            { label: "Products", value: "38", sub: "Active in catalog" },
          ].map((kpi) => (
            <div key={kpi.label} className="p-3">
              <p className="text-[10.5px] text-muted-foreground">{kpi.label}</p>
              <p className="mt-1 font-mono text-base font-semibold tabular-nums text-foreground sm:text-lg">
                {kpi.value}
              </p>
              <p className="mt-0.5 truncate text-[10px] text-muted-foreground">{kpi.sub}</p>
            </div>
          ))}
        </div>

        {/* Chart + Breakdown */}
        <div className="mt-3.5 grid gap-3 lg:grid-cols-[1.35fr_1fr]">
          <div className="rounded-xl border border-border bg-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">Orders — last 14 days</p>
              <span className="font-mono text-[10.5px] tabular-nums text-muted-foreground">
                131 total
              </span>
            </div>
            <div className="mt-4 flex h-28 items-end gap-1.5 border-b border-border pb-1">
              {COMMERCE_CHART_BARS.map((height, idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-t-sm bg-foreground/85"
                  style={{ height: `${height}%` }}
                />
              ))}
            </div>
            <div className="mt-1.5 flex justify-between font-mono text-[9.5px] text-muted-foreground">
              <span>14d ago</span>
              <span>Today</span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-foreground">Status breakdown</p>
              <span className="font-mono text-[10.5px] tabular-nums text-muted-foreground">
                all-time
              </span>
            </div>
            <div className="mt-3 space-y-2.5">
              {ORDER_BREAKDOWN.map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-foreground">{row.label}</span>
                    <span className="font-mono tabular-nums text-muted-foreground">
                      {row.count} ({row.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div className="h-full bg-foreground" style={{ width: `${row.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

const DEV_CHART_BARS = [30, 48, 44, 62, 58, 76, 68, 84, 72, 90, 64, 78, 88, 94];

export function DevelopersPortalPreview({ baseUrl = "/api/v1" }: { baseUrl?: string }) {
  return (
    <div className="grid min-h-[22rem] grid-cols-1 bg-background text-left sm:grid-cols-[12rem_1fr]">
      {/* Sidebar */}
      <div className="hidden flex-col justify-between border-r border-border bg-secondary/35 p-3 sm:flex">
        <div>
          <div className="flex items-center gap-2 border-b border-border pb-3">
            <span className="grid size-7 shrink-0 place-items-center rounded-md bg-foreground text-background">
              <Code2 className="size-3.5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground">Developers</p>
              <p className="truncate font-mono text-[10px] text-muted-foreground">API v1</p>
            </div>
          </div>

          <ul className="mt-3 space-y-0.5 text-[11.5px]">
            {[
              { icon: LayoutDashboard, label: "Overview", active: true },
              { icon: KeyRound, label: "API Keys" },
              { icon: Phone, label: "Connected Numbers" },
              { icon: BookOpen, label: "API Documentation" },
              { icon: Sparkles, label: "AI Prompts" },
              { icon: Webhook, label: "Webhooks" },
              { icon: Activity, label: "API Logs" },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.label}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-2 py-1.5",
                    item.active ? "bg-muted font-medium text-foreground" : "text-muted-foreground",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="truncate border-t border-border pt-2.5 text-[10.5px] text-muted-foreground">
          dev@oakandlinen.com
        </p>
      </div>

      {/* Main workspace */}
      <div className="min-w-0 p-3.5 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-foreground">Overview</p>
            <p className="text-[11px] text-muted-foreground">
              Live activity across your REST API, WhatsApp lines, and webhooks.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[10.5px] font-medium text-foreground">
              <Phone className="size-3" />
              Numbers
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-[10.5px] font-medium text-foreground">
              <Webhook className="size-3" />
              Webhooks
            </span>
            <span className="inline-flex items-center gap-1 rounded-md bg-foreground px-2 py-1 text-[10.5px] font-medium text-background">
              <KeyRound className="size-3" />
              Create API key
            </span>
          </div>
        </div>

        {/* Status banner */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-[11px]">
          <span className="flex items-center gap-2 text-foreground">
            <span className="size-2 rounded-full bg-emerald-600" aria-hidden="true" />
            <span className="font-medium">Messaging API</span>
            <span className="text-muted-foreground">Operational · Linked to +1 (415) 555-0142</span>
          </span>
          <span className="font-mono text-[10.5px] text-muted-foreground">Base URL: {baseUrl}</span>
        </div>

        {/* Complete 4x2 KPI grid (no empty corner cell) */}
        <div className="mt-3 grid grid-cols-2 divide-x divide-y divide-border overflow-hidden rounded-xl border border-border bg-card sm:grid-cols-4">
          {[
            { label: "Total requests", value: "12,480" },
            { label: "Successful", value: "12,412" },
            { label: "Messages sent", value: "9,140" },
            { label: "Incoming messages", value: "6,820" },
            { label: "Webhook success", value: "99.8%" },
            { label: "Webhook failures", value: "3" },
            { label: "Active API keys", value: "3" },
            { label: "Connected numbers", value: "2" },
          ].map((stat) => (
            <div key={stat.label} className="p-2.5 sm:p-3">
              <p className="text-[10.5px] text-muted-foreground">{stat.label}</p>
              <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-foreground sm:text-base">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* API usage chart */}
        <div className="mt-3 rounded-xl border border-border bg-card p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-foreground">API usage</p>
              <p className="text-[10.5px] text-muted-foreground">
                Requests and API messages sent per day.
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-md border border-border bg-background p-0.5 font-mono text-[10px]">
              <span className="px-1.5 py-0.5 text-muted-foreground">7d</span>
              <span className="rounded bg-foreground px-1.5 py-0.5 text-background">14d</span>
              <span className="px-1.5 py-0.5 text-muted-foreground">30d</span>
            </div>
          </div>
          <div className="mt-3 flex h-20 items-end gap-1.5 border-b border-border pb-1">
            {DEV_CHART_BARS.map((height, idx) => (
              <div
                key={idx}
                className="flex-1 rounded-t-sm bg-foreground"
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
