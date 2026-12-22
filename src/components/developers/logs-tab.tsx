import { useQuery } from "@tanstack/react-query";
import { Check, Copy, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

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
import { cn } from "@/lib/utils";

function extractField(
  obj: ApiLogItem["requestSummary"] | ApiLogItem["responseSummary"],
  key: string,
): string | null {
  if (!obj) return null;
  const val = obj[key];
  return typeof val === "string" || typeof val === "number" ? String(val) : null;
}

export function LogsTab() {
  const [endpoint, setEndpoint] = useState("");
  const [status, setStatus] = useState("all");
  const [apiKeyId, setApiKeyId] = useState("all");
  const [days, setDays] = useState(14);
  const [selected, setSelected] = useState<ApiLogItem | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const keysQuery = useQuery({ queryKey: ["dev-api-keys"], queryFn: fetchApiKeysDirect });
  const logsQuery = useQuery({
    queryKey: ["dev-api-logs", endpoint, status, apiKeyId, days],
    queryFn: () => fetchApiLogsDirect({ endpoint, status, apiKeyId, days }),
  });

  const logs = logsQuery.data?.logs ?? [];

  const copyText = async (label: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(label);
    toast.success(`${label} copied.`);
    window.setTimeout(() => setCopiedField(null), 1500);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
            API Logs
          </h2>
          <p className="text-[11px] text-muted-foreground sm:text-xs">
            Inspect every request, status code, message ID, metadata field, and response body.
            Secrets, auth headers, binary payloads, and raw message text are redacted.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          className="h-8 w-fit shrink-0 rounded-md px-3 text-xs"
          disabled={logsQuery.isFetching}
          onClick={() => void logsQuery.refetch()}
        >
          <RefreshCw className={cn("size-3.5", logsQuery.isFetching && "animate-spin")} /> Refresh
        </Button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <Input
          value={endpoint}
          onChange={(e) => setEndpoint(e.target.value)}
          placeholder="Filter endpoint (e.g. /messages)"
          className="h-8 w-full rounded-md text-xs sm:w-56"
        />
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="h-8 w-full rounded-md border border-border bg-card px-2 text-xs sm:w-auto"
          >
            <option value="all">All statuses</option>
            <option value="2xx">2xx Success</option>
            <option value="4xx">4xx Client error</option>
            <option value="5xx">5xx Server error</option>
          </select>
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-8 w-full rounded-md border border-border bg-card px-2 text-xs sm:w-auto"
          >
            <option value={1}>Last 24h</option>
            <option value={7}>Last 7d</option>
            <option value={14}>Last 14d</option>
            <option value={30}>Last 30d</option>
          </select>
          <select
            value={apiKeyId}
            onChange={(e) => setApiKeyId(e.target.value)}
            className="col-span-2 h-8 w-full rounded-md border border-border bg-card px-2 text-xs sm:col-span-1 sm:w-auto"
          >
            <option value="all">All API keys</option>
            {(keysQuery.data?.keys ?? []).map((k) => (
              <option key={k.id} value={k.id}>
                {k.name} ({k.keyPrefix}…)
              </option>
            ))}
          </select>
        </div>
      </div>

      {logsQuery.isError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          {logsQuery.error instanceof Error ? logsQuery.error.message : "Could not load API logs."}
        </div>
      )}

      <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
        {logsQuery.isPending ? (
          <p className="px-4 py-10 text-center text-xs text-muted-foreground">Loading API logs…</p>
        ) : logs.length === 0 ? (
          <p className="px-4 py-10 text-center text-xs text-muted-foreground">
            No matching API requests found.
          </p>
        ) : (
          <>
            <div className="divide-y divide-border sm:hidden">
              {logs.map((log) => {
                const to = extractField(log.requestSummary, "to");
                const mediaType = extractField(log.requestSummary, "type");
                return (
                  <button
                    key={log.id}
                    type="button"
                    className="w-full space-y-1.5 p-3 text-left transition-colors hover:bg-muted/30"
                    onClick={() => setSelected(log)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate font-mono text-[11px]">
                        <span className="font-semibold text-foreground">{log.method}</span>{" "}
                        <span className="text-muted-foreground">{log.endpoint}</span>
                      </p>
                      <span
                        className={cn(
                          "shrink-0 font-mono text-[11px] font-medium tabular-nums",
                          log.statusCode >= 400
                            ? "text-destructive"
                            : "text-emerald-700 dark:text-emerald-400",
                        )}
                      >
                        {log.statusCode}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10.5px] text-muted-foreground">
                      <span className="truncate text-foreground/80">
                        {to ?? log.messageId ?? "—"}
                      </span>
                      {mediaType ? (
                        <span className="rounded bg-secondary px-1 py-0.5 text-[10px]">
                          {mediaType}
                        </span>
                      ) : null}
                      <span>·</span>
                      <span className="tabular-nums">{log.responseTimeMs}ms</span>
                      {log.apiKeyPrefix && (
                        <>
                          <span>·</span>
                          <span>{log.apiKeyPrefix}</span>
                        </>
                      )}
                    </div>
                    <p className="text-[10.5px] text-muted-foreground">
                      {new Date(log.createdAt).toLocaleString()}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-border bg-secondary/40 text-[11px] font-medium text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5">Time</th>
                    <th className="px-4 py-2.5">Method & Endpoint</th>
                    <th className="px-4 py-2.5">Target / Message ID</th>
                    <th className="px-4 py-2.5">Key</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Latency</th>
                    <th className="px-4 py-2.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {logs.map((log) => {
                    const to = extractField(log.requestSummary, "to");
                    const mediaType = extractField(log.requestSummary, "type");
                    return (
                      <tr
                        key={log.id}
                        className="cursor-pointer hover:bg-muted/30"
                        onClick={() => setSelected(log)}
                      >
                        <td className="px-4 py-2.5 text-muted-foreground">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">
                          <span className="font-semibold text-foreground">{log.method}</span>{" "}
                          <span className="text-muted-foreground">{log.endpoint}</span>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">
                          <div className="text-foreground">
                            {to ?? log.messageId ?? "—"}
                            {mediaType ? (
                              <span className="ml-1.5 rounded bg-secondary px-1 py-0.5 text-[10px] text-muted-foreground">
                                {mediaType}
                              </span>
                            ) : null}
                          </div>
                          {to && log.messageId && (
                            <div className="text-[10px] text-muted-foreground">{log.messageId}</div>
                          )}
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
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelected(log);
                            }}
                          >
                            Inspect
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-h-[88dvh] w-[calc(100vw-1.5rem)] overflow-y-auto p-4 sm:w-full sm:max-w-2xl sm:p-6">
          <DialogHeader>
            <DialogTitle className="break-all font-mono text-sm font-semibold">
              {selected?.method} {selected?.endpoint}
            </DialogTitle>
            <DialogDescription className="break-all font-mono text-xs">
              {selected?.requestId} · HTTP {selected?.statusCode} · {selected?.responseTimeMs}ms
            </DialogDescription>
          </DialogHeader>

          {selected && (
            <div className="space-y-4 text-xs">
              {/* Metadata grid */}
              <div className="grid gap-2 rounded-md border border-border bg-secondary/30 p-3 sm:grid-cols-2">
                <div>
                  <span className="text-[11px] text-muted-foreground">Timestamp</span>
                  <p className="font-mono text-[11px] text-foreground">
                    {new Date(selected.createdAt).toLocaleString()}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground">API key prefix</span>
                  <p className="font-mono text-[11px] text-foreground">
                    {selected.apiKeyPrefix ?? "—"}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground">Request ID</span>
                  <p className="break-all font-mono text-[11px] text-foreground">
                    {selected.requestId}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] text-muted-foreground">Message ID</span>
                  <div className="flex items-center gap-1.5">
                    <p className="min-w-0 break-all font-mono text-[11px] text-foreground">
                      {selected.messageId ?? "—"}
                    </p>
                    {selected.messageId && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="size-5 shrink-0 rounded"
                        aria-label="Copy message ID"
                        onClick={() => void copyText("Message ID", selected.messageId!)}
                      >
                        {copiedField === "Message ID" ? (
                          <Check className="size-3" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {selected.errorMessage && (
                <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-destructive">
                  <p className="font-semibold">Error</p>
                  <p className="mt-0.5 break-words font-mono text-[11px]">
                    {selected.errorMessage}
                  </p>
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <p className="font-medium text-muted-foreground">Request fields (sanitized)</p>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 rounded px-2 text-[11px]"
                    onClick={() =>
                      void copyText(
                        "Request JSON",
                        JSON.stringify(selected.requestSummary ?? {}, null, 2),
                      )
                    }
                  >
                    {copiedField === "Request JSON" ? (
                      <Check className="size-3" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    Copy
                  </Button>
                </div>
                <pre className="max-h-60 overflow-auto rounded-md border border-border bg-secondary/40 p-3 font-mono text-[11px] text-foreground">
                  {JSON.stringify(selected.requestSummary ?? {}, null, 2)}
                </pre>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <p className="font-medium text-muted-foreground">Response body (sanitized)</p>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-6 rounded px-2 text-[11px]"
                    onClick={() =>
                      void copyText(
                        "Response JSON",
                        JSON.stringify(selected.responseSummary ?? {}, null, 2),
                      )
                    }
                  >
                    {copiedField === "Response JSON" ? (
                      <Check className="size-3" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    Copy
                  </Button>
                </div>
                <pre className="max-h-60 overflow-auto rounded-md border border-border bg-secondary/40 p-3 font-mono text-[11px] text-foreground">
                  {JSON.stringify(selected.responseSummary ?? {}, null, 2)}
                </pre>
              </div>

              <p className="text-[11px] text-muted-foreground">
                For privacy and security, secrets, authorization headers, raw base64 media bytes,
                and plaintext message bodies are redacted (showing character length only).
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
