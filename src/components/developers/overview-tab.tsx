import { useQuery } from "@tanstack/react-query";
import { KeyRound, Phone, RefreshCw, Webhook } from "lucide-react";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useWhatsApp } from "@/hooks/use-whatsapp";
import { fetchDeveloperOverviewDirect } from "@/lib/developer/queries";
import type { DeveloperSection } from "@/lib/developer/types";
import { cn } from "@/lib/utils";

const RANGES = [
  { days: 7, label: "7d" },
  { days: 14, label: "14d" },
  { days: 30, label: "30d" },
];

export function OverviewTab({
  onNavigate,
  onSchemaMissing,
}: {
  onNavigate: (section: DeveloperSection) => void;
  onSchemaMissing?: (missing: boolean) => void;
}) {
  const [days, setDays] = useState(14);
  const whatsapp = useWhatsApp();
  const linkServiceConfigured =
    whatsapp.phase === "ready" || whatsapp.phase === "loading" || whatsapp.phase === "rejected";

  const overview = useQuery({
    queryKey: ["dev-overview", days],
    queryFn: async () => {
      const res = await fetchDeveloperOverviewDirect(days, linkServiceConfigured);
      onSchemaMissing?.(!res.schemaReady);
      return res;
    },
  });

  if (overview.isPending) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-3 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-card p-4">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-2 h-7 w-16" />
            </div>
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    );
  }

  const data = overview.data;
  if (overview.isError || !data) {
    const message =
      overview.error instanceof Error
        ? overview.error.message
        : "Could not load developer overview.";
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card p-8 text-center">
        <p className="text-sm font-medium text-foreground">Could not load developer overview</p>
        <p className="max-w-md text-xs text-muted-foreground">{message}</p>
        <Button
          size="sm"
          variant="outline"
          className="h-8 rounded-md px-3 text-xs"
          onClick={() => void overview.refetch()}
        >
          <RefreshCw className="size-3.5" /> Retry
        </Button>
      </div>
    );
  }

  const liveConnected = whatsapp.phase === "ready" && whatsapp.snapshot?.status === "connected";
  const connectedCount = Math.max(data.totals.connectedNumbers, liveConnected ? 1 : 0);

  let serviceDot = "bg-amber-500";
  let serviceText = "Checking link service…";
  if (whatsapp.phase === "unconfigured") {
    serviceDot = "bg-amber-500";
    serviceText = "Link service URL/secret not configured in app environment";
  } else if (whatsapp.phase === "rejected") {
    serviceDot = "bg-destructive";
    serviceText = "Link service rejected this app's shared key";
  } else if (whatsapp.phase === "unreachable") {
    serviceDot = "bg-amber-500";
    serviceText = "Link service unreachable — showing saved account data";
  } else if (liveConnected) {
    serviceDot = "bg-emerald-600";
    serviceText = whatsapp.snapshot?.phoneNumber
      ? `Operational · Linked to +${whatsapp.snapshot.phoneNumber}`
      : "Operational · Connected to WhatsApp link service";
  } else if (whatsapp.phase === "ready") {
    serviceDot = "bg-amber-500";
    serviceText = "Link service ready · No WhatsApp number currently connected";
  }

  const t = data.totals;
  const kpis = [
    { label: "Total requests", value: t.totalRequests.toLocaleString() },
    { label: "Successful", value: t.successfulRequests.toLocaleString() },
    { label: "Failed requests", value: t.failedRequests.toLocaleString() },
    { label: "Messages sent (API)", value: t.messagesSent.toLocaleString() },
    { label: "Incoming messages", value: t.incomingMessages.toLocaleString() },
    { label: "Webhook success", value: `${t.webhookSuccessRate}%` },
    { label: "Webhook failures", value: t.webhookFailures.toLocaleString() },
    { label: "Active API keys", value: t.activeApiKeys.toLocaleString() },
    { label: "Connected numbers", value: connectedCount.toLocaleString() },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
            Overview
          </h2>
          <p className="text-[11px] text-muted-foreground sm:text-xs">
            Live activity across your REST API, WhatsApp lines, and outbound webhooks.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <Button
            size="sm"
            variant="outline"
            className="h-7.5 rounded-md px-2.5 text-[11px] sm:h-8 sm:px-3 sm:text-xs"
            onClick={() => onNavigate("numbers")}
          >
            <Phone className="size-3 sm:size-3.5" />{" "}
            {connectedCount > 0 ? "Manage numbers" : "Add number"}
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7.5 rounded-md px-2.5 text-[11px] sm:h-8 sm:px-3 sm:text-xs"
            onClick={() => onNavigate("webhooks")}
          >
            <Webhook className="size-3 sm:size-3.5" /> Webhooks
          </Button>
          <Button
            size="sm"
            className="h-7.5 rounded-md px-2.5 text-[11px] sm:h-8 sm:px-3 sm:text-xs"
            onClick={() => onNavigate("keys")}
          >
            <KeyRound className="size-3 sm:size-3.5" /> Create API key
          </Button>
        </div>
      </div>

      {/* Service status strip */}
      <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-card px-3 py-2.5 text-[11px] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-3 sm:text-xs">
        <div className="flex min-w-0 items-start gap-2 sm:items-center">
          <span className={cn("mt-1 size-2 shrink-0 rounded-full sm:mt-0", serviceDot)} />
          <p className="min-w-0 leading-snug">
            <span className="font-medium text-foreground">Messaging API</span>{" "}
            <span className="text-muted-foreground">{serviceText}</span>
          </p>
        </div>
        <span className="shrink-0 font-mono text-[10.5px] text-muted-foreground sm:text-[11px]">
          Base URL: /api/v1
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((item) => (
          <div key={item.label} className="min-w-0 bg-card px-3 py-2.5 sm:px-4 sm:py-3.5">
            <p className="truncate text-[10.5px] font-medium text-muted-foreground sm:text-[11px]">
              {item.label}
            </p>
            <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-foreground sm:mt-1 sm:text-xl">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      {/* Usage Chart */}
      <div className="min-w-0 rounded-lg border border-border bg-card p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2 sm:mb-4 sm:items-center">
          <div>
            <h3 className="text-sm font-semibold text-foreground">API usage</h3>
            <p className="text-xs text-muted-foreground">Requests and API messages sent per day.</p>
          </div>
          <div className="flex items-center rounded-md border border-border bg-background p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.days}
                type="button"
                onClick={() => setDays(r.days)}
                className={cn(
                  "cursor-pointer rounded px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors",
                  days === r.days && "bg-foreground text-background",
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <div className="h-44 w-full sm:h-60">
          {data.chart.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              No API traffic recorded yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.chart} margin={{ top: 4, right: 4, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(val: string) => val.slice(5)}
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 6,
                    border: "1px solid hsl(var(--border))",
                    background: "hsl(var(--card))",
                    fontSize: 12,
                  }}
                />
                <Bar
                  dataKey="requests"
                  name="Requests"
                  fill="hsl(var(--foreground))"
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey="messages"
                  name="API messages"
                  fill="hsl(var(--muted-foreground))"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Recent Requests & Deliveries */}
      <div className="grid min-w-0 gap-3 sm:gap-4 lg:grid-cols-2">
        <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5 sm:px-4 sm:py-3">
            <h3 className="text-xs font-semibold text-foreground sm:text-sm">
              Recent API requests
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("logs")}
              className="shrink-0 cursor-pointer text-[11px] text-muted-foreground hover:text-foreground hover:underline sm:text-xs"
            >
              View all
            </button>
          </div>
          {data.recentRequests.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground sm:px-4 sm:py-8">
              No API requests yet.
            </p>
          ) : (
            <ul className="divide-y divide-border text-xs">
              {data.recentRequests.map((log) => (
                <li
                  key={log.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 sm:px-4 sm:py-2.5"
                >
                  <div className="min-w-0 truncate">
                    <span className="font-mono font-semibold text-foreground">{log.method}</span>{" "}
                    <span className="font-mono text-muted-foreground">{log.endpoint}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 font-mono text-[10.5px] sm:text-[11px]">
                    <span
                      className={
                        log.statusCode >= 400
                          ? "text-destructive"
                          : "text-emerald-700 dark:text-emerald-400"
                      }
                    >
                      {log.statusCode}
                    </span>
                    <span className="text-muted-foreground">{log.responseTimeMs}ms</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2.5 sm:px-4 sm:py-3">
            <h3 className="text-xs font-semibold text-foreground sm:text-sm">
              Recent webhook deliveries
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("webhooks")}
              className="shrink-0 cursor-pointer text-[11px] text-muted-foreground hover:text-foreground hover:underline sm:text-xs"
            >
              Manage
            </button>
          </div>
          {data.recentDeliveries.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              No webhook deliveries yet.
            </p>
          ) : (
            <ul className="divide-y divide-border text-xs">
              {data.recentDeliveries.map((del) => (
                <li key={del.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate font-mono font-medium text-foreground">
                      {del.eventType}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {del.destinationUrl}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 font-mono text-[11px] capitalize",
                      del.status === "delivered"
                        ? "text-emerald-700 dark:text-emerald-400"
                        : del.status === "failed"
                          ? "text-destructive"
                          : "text-muted-foreground",
                    )}
                  >
                    {del.httpStatus ?? del.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
