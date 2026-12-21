import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { ApiLogItem } from "@/lib/developer/portal.functions";
import { fetchApiKeysDirect, fetchApiLogsDirect } from "@/lib/developer/queries";

export function LogsTab() {
  const [endpoint, setEndpoint] = useState("");
  const [status, setStatus] = useState("all");
  const [apiKeyId, setApiKeyId] = useState("all");
  const [days, setDays] = useState(14);
  const [selected, setSelected] = useState<ApiLogItem | null>(null);

  const keysQuery = useQuery({ queryKey: ["dev-api-keys"], queryFn: fetchApiKeysDirect });
  const logsQuery = useQuery({
    queryKey: ["dev-api-logs", endpoint, status, apiKeyId, days],
    queryFn: () => fetchApiLogsDirect({ endpoint, status, apiKeyId, days }),
  });

  const logs = logsQuery.data?.logs ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-foreground">API Logs</h2>
        <p className="text-xs text-muted-foreground">
          Sanitized request history. Secrets, authorization headers, and raw message text are never
          logged.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          value={endpoint}
          onChange={(e) => setEndpoint(e.target.value)}
          placeholder="Filter endpoint (e.g. /messages)"
          className="h-8 w-56 rounded-md text-xs"
        />
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-8 rounded-md border border-border bg-card px-2 text-xs"
        >
          <option value="all">All statuses</option>
          <option value="2xx">2xx Success</option>
          <option value="4xx">4xx Client error</option>
          <option value="5xx">5xx Server error</option>
        </select>
        <select
          value={apiKeyId}
          onChange={(e) => setApiKeyId(e.target.value)}
          className="h-8 rounded-md border border-border bg-card px-2 text-xs"
        >
          <option value="all">All API keys</option>
          {(keysQuery.data?.keys ?? []).map((k) => (
            <option key={k.id} value={k.id}>
              {k.name} ({k.keyPrefix}…)
            </option>
          ))}
        </select>
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="h-8 rounded-md border border-border bg-card px-2 text-xs"
        >
          <option value={1}>Last 24h</option>
          <option value={7}>Last 7d</option>
          <option value={14}>Last 14d</option>
          <option value={30}>Last 30d</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        {logs.length === 0 ? (
          <p className="px-4 py-10 text-center text-xs text-muted-foreground">
            No matching API requests found.
          </p>
        ) : (
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-b border-border bg-secondary/40 text-[11px] font-medium text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5">Time</th>
                <th className="px-4 py-2.5">Method & Endpoint</th>
                <th className="px-4 py-2.5">Key</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Latency</th>
                <th className="px-4 py-2.5 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-muted/30">
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px]">
                    <span className="font-semibold text-foreground">{log.method}</span>{" "}
                    <span className="text-muted-foreground">{log.endpoint}</span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                    {log.apiKeyPrefix ?? "—"}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px]">
                    <span
                      className={
                        log.statusCode >= 400
                          ? "text-destructive"
                          : "text-emerald-700 dark:text-emerald-400"
                      }
                    >
                      {log.statusCode}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                    {log.responseTimeMs}ms
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 rounded-md px-2 text-xs"
                      onClick={() => setSelected(log)}
                    >
                      Inspect
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-mono text-sm font-semibold">
              {selected?.method} {selected?.endpoint}
            </DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {selected?.requestId} · HTTP {selected?.statusCode} · {selected?.responseTimeMs}ms
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            {selected?.errorMessage && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-destructive">
                {selected.errorMessage}
              </div>
            )}
            <div>
              <p className="mb-1 font-medium text-muted-foreground">Sanitized request summary</p>
              <pre className="overflow-x-auto rounded-md border border-border bg-secondary/40 p-2.5 font-mono text-[11px]">
                {JSON.stringify(selected?.requestSummary ?? {}, null, 2)}
              </pre>
            </div>
            <div>
              <p className="mb-1 font-medium text-muted-foreground">Sanitized response summary</p>
              <pre className="overflow-x-auto rounded-md border border-border bg-secondary/40 p-2.5 font-mono text-[11px]">
                {JSON.stringify(selected?.responseSummary ?? {}, null, 2)}
              </pre>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
