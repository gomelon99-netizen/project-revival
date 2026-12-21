import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { fetchUsageStatsDirect } from "@/lib/developer/queries";
import { cn } from "@/lib/utils";

export function UsageTab() {
  const [days, setDays] = useState(30);
  const usage = useQuery({
    queryKey: ["dev-usage", days],
    queryFn: () => fetchUsageStatsDirect(days),
  });

  const totals = usage.data?.totals ?? {
    requests: 0,
    success: 0,
    failed: 0,
    messagesSent: 0,
    webhookDeliveries: 0,
    webhookFailures: 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">Usage & Limits</h2>
          <p className="text-xs text-muted-foreground">
            Track consumption by API key and connected WhatsApp number.
          </p>
        </div>
        <div className="flex items-center rounded-md border border-border bg-card p-0.5 text-xs">
          {[7, 14, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={cn(
                "cursor-pointer rounded px-2.5 py-1 font-medium text-muted-foreground",
                days === d && "bg-foreground text-background",
              )}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Total requests", value: totals.requests },
          { label: "Successful", value: totals.success },
          { label: "Failed", value: totals.failed },
          { label: "Messages sent", value: totals.messagesSent },
          { label: "Webhook deliveries", value: totals.webhookDeliveries },
          { label: "Webhook failures", value: totals.webhookFailures },
        ].map((k) => (
          <div key={k.label} className="bg-card px-4 py-3">
            <p className="text-[11px] text-muted-foreground">{k.label}</p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground">
              {k.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-border bg-card">
          <div className="border-b border-border px-4 py-3">
            <h3 className="text-sm font-semibold text-foreground">Usage by API key</h3>
          </div>
          {(usage.data?.byKey ?? []).length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              No usage recorded yet.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-secondary/40 text-[11px] text-muted-foreground">
                <tr>
                  <th className="px-4 py-2">Key</th>
                  <th className="px-4 py-2 text-right">Requests</th>
                  <th className="px-4 py-2 text-right">Sent</th>
                  <th className="px-4 py-2 text-right">Failed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono text-[11px]">
                {(usage.data?.byKey ?? []).map((row) => (
                  <tr key={row.keyId}>
                    <td className="px-4 py-2.5 font-sans">
                      <p className="font-medium text-foreground">{row.name}</p>
                      <p className="font-mono text-[10.5px] text-muted-foreground">{row.prefix}…</p>
                    </td>
                    <td className="px-4 py-2.5 text-right">{row.requests}</td>
                    <td className="px-4 py-2.5 text-right">{row.messages}</td>
                    <td className="px-4 py-2.5 text-right text-destructive">{row.failures}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="rounded-lg border border-border bg-card">
          <div className="border-b border-border px-4 py-3">
            <h3 className="text-sm font-semibold text-foreground">Usage by WhatsApp number</h3>
          </div>
          {(usage.data?.byNumber ?? []).length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              No number traffic yet.
            </p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-secondary/40 text-[11px] text-muted-foreground">
                <tr>
                  <th className="px-4 py-2">Number</th>
                  <th className="px-4 py-2 text-right">Requests</th>
                  <th className="px-4 py-2 text-right">Messages sent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-mono text-[11px]">
                {(usage.data?.byNumber ?? []).map((row) => (
                  <tr key={row.sessionId}>
                    <td className="px-4 py-2.5 text-foreground">{row.label}</td>
                    <td className="px-4 py-2.5 text-right">{row.requests}</td>
                    <td className="px-4 py-2.5 text-right">{row.messages}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card p-4 text-xs">
        <h3 className="font-semibold text-foreground">
          Platform API limits vs. WhatsApp provider limits
        </h3>
        <div className="mt-2 space-y-1.5 leading-relaxed text-muted-foreground">
          <p>
            • <strong className="text-foreground">Platform API rate limit:</strong> Enforced per API
            key (default 60 req/min, configurable in Settings). Returns HTTP{" "}
            <code className="font-mono">429</code> with{" "}
            <code className="font-mono">RateLimit-Limit</code>,{" "}
            <code className="font-mono">RateLimit-Remaining</code>,{" "}
            <code className="font-mono">RateLimit-Reset</code>, and{" "}
            <code className="font-mono">Retry-After</code> headers.
          </p>
          <p>
            •{" "}
            <strong className="text-foreground">WhatsApp link service (Baileys) safety cap:</strong>{" "}
            Separate provider limit of 10 automated sends/min and 20 user sends/min per connected
            number to protect your WhatsApp account.
          </p>
        </div>
      </div>
    </div>
  );
}
