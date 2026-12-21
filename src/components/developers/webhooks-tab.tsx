import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  Copy,
  Plus,
  RefreshCw,
  RotateCw,
  Send,
  ShieldAlert,
  Trash2,
  Webhook,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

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
import {
  createWebhook,
  deleteWebhook,
  regenerateWebhookSecret,
  retryDelivery,
  sendWebhookTest,
  updateWebhook,
  type WebhookDeliveryItem,
} from "@/lib/developer/portal.functions";
import {
  fetchConnectedNumbersDirect,
  fetchWebhookDeliveriesDirect,
  fetchWebhooksDirect,
} from "@/lib/developer/queries";
import { WEBHOOK_EVENT_GROUPS } from "@/lib/developer/types";
import { cn } from "@/lib/utils";

export function WebhooksTab({
  schemaReady,
  onSchemaMissing,
}: {
  schemaReady: boolean;
  onSchemaMissing?: (missing: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const createHookFn = useServerFn(createWebhook);
  const updateHookFn = useServerFn(updateWebhook);
  const deleteHookFn = useServerFn(deleteWebhook);
  const regenSecretFn = useServerFn(regenerateWebhookSecret);
  const testHookFn = useServerFn(sendWebhookTest);
  const retryFn = useServerFn(retryDelivery);

  const [createOpen, setCreateOpen] = useState(false);
  const [revealSecret, setRevealSecret] = useState<{ name: string; secret: string } | null>(null);
  const [inspectDelivery, setInspectDelivery] = useState<WebhookDeliveryItem | null>(null);
  const [copied, setCopied] = useState(false);

  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<Set<string>>(
    () => new Set(["message.received", "message.sent", "message.delivered", "message.failed"]),
  );
  const [selectedNumbers, setSelectedNumbers] = useState<Set<string>>(() => new Set());
  const [statusFilter, setStatusFilter] = useState("all");

  const hooksQuery = useQuery({
    queryKey: ["dev-webhooks"],
    queryFn: async () => {
      const res = await fetchWebhooksDirect();
      onSchemaMissing?.(!res.schemaReady);
      return res;
    },
  });

  const deliveriesQuery = useQuery({
    queryKey: ["dev-webhook-deliveries", statusFilter],
    queryFn: () => fetchWebhookDeliveriesDirect({ status: statusFilter }),
    enabled: schemaReady,
  });

  const numbersQuery = useQuery({
    queryKey: ["dev-numbers"],
    queryFn: fetchConnectedNumbersDirect,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createHookFn({
        data: {
          name: name.trim(),
          url: url.trim(),
          events: [...selectedEvents],
          allowedSessionIds: selectedNumbers.size > 0 ? [...selectedNumbers] : null,
          active: true,
        },
      }),
    onSuccess: (res) => {
      setCreateOpen(false);
      setRevealSecret({ name: res.webhook.name, secret: res.signingSecret });
      setName("");
      setUrl("");
      void queryClient.invalidateQueries({ queryKey: ["dev-webhooks"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not create webhook."),
  });

  const toggleActive = useMutation({
    mutationFn: (item: { id: string; active: boolean }) =>
      updateHookFn({ data: { id: item.id, active: item.active } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["dev-webhooks"] }),
  });

  const removeMutation = useMutation({
    mutationFn: (id: string) => deleteHookFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Webhook deleted.");
      void queryClient.invalidateQueries({ queryKey: ["dev-webhooks"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-webhook-deliveries"] });
    },
  });

  const regenMutation = useMutation({
    mutationFn: async (item: { id: string; name: string }) => {
      const res = await regenSecretFn({ data: { id: item.id } });
      return { name: item.name, secret: res.signingSecret };
    },
    onSuccess: (res) => {
      setRevealSecret(res);
      void queryClient.invalidateQueries({ queryKey: ["dev-webhooks"] });
    },
  });

  const testMutation = useMutation({
    mutationFn: (id: string) => testHookFn({ data: { id } }),
    onSuccess: (res) => {
      if (res.ok) toast.success(`Test delivered (HTTP ${res.status ?? 200}).`);
      else toast.error(res.error ?? "Test delivery failed.");
      void queryClient.invalidateQueries({ queryKey: ["dev-webhook-deliveries"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-overview"] });
    },
  });

  const retryMutation = useMutation({
    mutationFn: (deliveryId: string) => retryFn({ data: { deliveryId } }),
    onSuccess: (res) => {
      if (res.ok) toast.success("Delivery retried and succeeded.");
      else toast.error(res.error ?? "Retry failed.");
      void queryClient.invalidateQueries({ queryKey: ["dev-webhook-deliveries"] });
    },
  });

  const toggleEvent = (evt: string) => {
    setSelectedEvents((prev) => {
      const next = new Set(prev);
      if (next.has(evt)) next.delete(evt);
      else next.add(evt);
      return next;
    });
  };

  const toggleNumber = (id: string) => {
    setSelectedNumbers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copySecret = async () => {
    if (!revealSecret) return;
    await navigator.clipboard.writeText(revealSecret.secret);
    setCopied(true);
    toast.success("Signing secret copied.");
    window.setTimeout(() => setCopied(false), 1800);
  };

  const hooks = hooksQuery.data?.webhooks ?? [];
  const deliveries = deliveriesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">Webhooks</h2>
          <p className="text-xs text-muted-foreground">
            Receive real-time signed HTTPS events for incoming WhatsApp messages, statuses,
            conversations, and AI actions.
          </p>
        </div>
        <Button
          size="sm"
          className="h-8 rounded-md px-3 text-xs"
          disabled={!schemaReady}
          onClick={() => setCreateOpen(true)}
        >
          <Plus className="size-3.5" /> Add webhook
        </Button>
      </div>

      {/* Registered endpoints */}
      {hooks.length === 0 ? (
        <div className="flex flex-col items-center rounded-lg border border-border bg-card px-6 py-12 text-center">
          <Webhook className="mb-2 size-6 text-muted-foreground" />
          <p className="text-sm font-medium text-foreground">No webhooks registered</p>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            Add an HTTPS endpoint to get HMAC-SHA256 signed notifications whenever messages arrive
            or change status.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {hooks.map((hook) => (
            <div key={hook.id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{hook.name}</span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 font-mono text-[10px]",
                        hook.active
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "bg-secondary text-muted-foreground",
                      )}
                    >
                      {hook.active ? "active" : "paused"}
                    </span>
                  </div>
                  <p className="break-all font-mono text-xs text-muted-foreground">{hook.url}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Secret:{" "}
                    <code className="font-mono text-foreground">{hook.secretPrefix}•••</code> ·{" "}
                    {hook.events.length} event{hook.events.length === 1 ? "" : "s"} subscribed
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 rounded-md px-2.5 text-xs"
                    disabled={testMutation.isPending}
                    onClick={() => testMutation.mutate(hook.id)}
                  >
                    <Send className="size-3" /> Send test
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-7 rounded-md px-2.5 text-xs"
                    onClick={() => toggleActive.mutate({ id: hook.id, active: !hook.active })}
                  >
                    {hook.active ? "Pause" : "Enable"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    title="Regenerate signing secret"
                    className="h-7 rounded-md px-2 text-xs"
                    onClick={() => regenMutation.mutate({ id: hook.id, name: hook.name })}
                  >
                    <RefreshCw className="size-3.5" />
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    title="Delete webhook"
                    className="h-7 rounded-md px-2 text-xs text-destructive hover:text-destructive"
                    onClick={() => removeMutation.mutate(hook.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {hook.events.map((ev) => (
                  <span
                    key={ev}
                    className="rounded border border-border bg-secondary/40 px-2 py-0.5 font-mono text-[10.5px] text-foreground"
                  >
                    {ev}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delivery history */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground">Delivery history</h3>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-md border border-border bg-card px-2 text-xs"
          >
            <option value="all">All statuses</option>
            <option value="delivered">Delivered</option>
            <option value="retrying">Retrying</option>
            <option value="failed">Failed</option>
          </select>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          {deliveries.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              No webhook deliveries recorded yet.
            </p>
          ) : (
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-border bg-secondary/40 text-[11px] font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5">Time</th>
                  <th className="px-4 py-2.5">Event</th>
                  <th className="px-4 py-2.5">Destination</th>
                  <th className="px-4 py-2.5">HTTP</th>
                  <th className="px-4 py-2.5">Attempt</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {deliveries.map((d) => (
                  <tr key={d.id} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {new Date(d.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-foreground">
                      {d.eventType}
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                      {d.destinationUrl}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{d.httpStatus ?? "—"}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">
                      {d.attemptNumber}/{d.maxAttempts}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={cn(
                          "rounded px-1.5 py-0.5 font-mono text-[10.5px] capitalize",
                          d.status === "delivered"
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : d.status === "failed"
                              ? "bg-destructive/10 text-destructive"
                              : "bg-secondary text-muted-foreground",
                        )}
                      >
                        {d.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 rounded-md px-2 text-xs"
                          onClick={() => setInspectDelivery(d)}
                        >
                          Inspect
                        </Button>
                        {d.status !== "delivered" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 rounded-md px-2 text-xs"
                            disabled={retryMutation.isPending}
                            onClick={() => retryMutation.mutate(d.id)}
                          >
                            <RotateCw className="size-3" /> Retry
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Create Webhook Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
          <DialogHeader className="border-b border-border px-5 py-4">
            <DialogTitle className="text-base font-semibold">Create webhook</DialogTitle>
            <DialogDescription className="text-xs">
              Destination URLs must be public HTTPS endpoints. Local and private networks are
              blocked.
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <div className="space-y-1.5">
              <Label htmlFor="wh-name" className="text-xs">
                Name
              </Label>
              <Input
                id="wh-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Production CRM sync"
                className="h-9 rounded-md text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="wh-url" className="text-xs">
                Destination URL (HTTPS)
              </Label>
              <Input
                id="wh-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/webhooks/whatsapp"
                className="h-9 rounded-md font-mono text-xs"
              />
            </div>
            {(numbersQuery.data ?? []).length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs">Filter by WhatsApp number (optional)</Label>
                <div className="space-y-1 rounded-md border border-border p-2.5">
                  {(numbersQuery.data ?? []).map((n) => (
                    <label key={n.id} className="flex cursor-pointer items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={selectedNumbers.has(n.id)}
                        onChange={() => toggleNumber(n.id)}
                        className="size-3.5 accent-foreground"
                      />
                      <span>{n.connectionName}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label className="text-xs">Events to subscribe ({selectedEvents.size})</Label>
              <div className="grid gap-3 sm:grid-cols-2">
                {WEBHOOK_EVENT_GROUPS.map((group) => (
                  <div key={group.group} className="rounded-md border border-border p-3">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {group.group}
                    </p>
                    <div className="space-y-1.5">
                      {group.events.map((ev) => (
                        <label
                          key={ev.id}
                          className="flex cursor-pointer items-start gap-2 text-xs"
                        >
                          <input
                            type="checkbox"
                            checked={selectedEvents.has(ev.id)}
                            onChange={() => toggleEvent(ev.id)}
                            className="mt-0.5 size-3.5 accent-foreground"
                          />
                          <span className="font-mono text-[11px] text-foreground">{ev.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter className="border-t border-border px-5 py-3">
            <Button
              variant="outline"
              size="sm"
              className="h-8 rounded-md px-3 text-xs"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              className="h-8 rounded-md px-4 text-xs"
              disabled={
                !name.trim() || !url.trim() || selectedEvents.size === 0 || createMutation.isPending
              }
              onClick={() => createMutation.mutate()}
            >
              Create webhook
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Signing secret reveal */}
      <Dialog open={Boolean(revealSecret)} onOpenChange={(o) => !o && setRevealSecret(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <ShieldAlert className="size-4" /> Save your signing secret
            </DialogTitle>
            <DialogDescription className="text-xs">
              Use this secret to verify <code className="font-mono">X-CC-Signature</code> on
              incoming webhooks for <strong>{revealSecret?.name}</strong>. It will not be shown
              again.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2 rounded-md border border-border bg-secondary/50 p-3">
            <code className="min-w-0 flex-1 break-all font-mono text-xs text-foreground">
              {revealSecret?.secret}
            </code>
            <Button
              size="sm"
              variant="outline"
              className="h-8 shrink-0 rounded-md px-2.5 text-xs"
              onClick={() => void copySecret()}
            >
              {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <DialogFooter>
            <Button
              size="sm"
              className="h-8 rounded-md px-4 text-xs"
              onClick={() => setRevealSecret(null)}
            >
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delivery payload inspector */}
      <Dialog open={Boolean(inspectDelivery)} onOpenChange={(o) => !o && setInspectDelivery(null)}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="text-base font-semibold">Delivery details</DialogTitle>
            <DialogDescription className="font-mono text-xs">
              {inspectDelivery?.eventType} · {inspectDelivery?.eventId}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-xs">
            <div>
              <p className="mb-1 font-medium text-muted-foreground">Payload</p>
              <pre className="max-h-56 overflow-auto rounded-md border border-border bg-secondary/40 p-3 font-mono text-[11px]">
                {JSON.stringify(inspectDelivery?.payload ?? {}, null, 2)}
              </pre>
            </div>
            <div>
              <p className="mb-1 font-medium text-muted-foreground">
                Response ({inspectDelivery?.httpStatus ?? "no status"} ·{" "}
                {inspectDelivery?.responseTimeMs ?? 0}ms)
              </p>
              <pre className="max-h-40 overflow-auto rounded-md border border-border bg-secondary/40 p-3 font-mono text-[11px]">
                {inspectDelivery?.responseBodyPreview ||
                  inspectDelivery?.errorMessage ||
                  "Empty response body"}
              </pre>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
