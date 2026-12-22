import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Check, Copy, Loader2, Phone, Plus, QrCode, RefreshCw, X } from "lucide-react";
import { useEffect, useState } from "react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { useWhatsApp } from "@/hooks/use-whatsapp";
import { fetchConnectedNumbersDirect } from "@/lib/developer/queries";
import type { DeveloperSection } from "@/lib/developer/types";
import { cn } from "@/lib/utils";

function InlineQrCode({ value }: { value: string | null }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!value) {
      setSrc(null);
      return;
    }
    void import("qrcode")
      .then((qrcode) =>
        qrcode.toDataURL(value, { width: 480, margin: 1, errorCorrectionLevel: "L" }),
      )
      .then((url) => {
        if (!cancelled) setSrc(url);
      })
      .catch(() => {
        if (!cancelled) setSrc(null);
      });
    return () => {
      cancelled = true;
    };
  }, [value]);

  return (
    <div className="mx-auto flex size-44 items-center justify-center rounded-lg border border-border bg-white p-2.5 sm:size-52 sm:p-3">
      {src ? (
        <img src={src} alt="QR code to link WhatsApp" className="size-full" />
      ) : (
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      )}
    </div>
  );
}

export function NumbersTab({ onNavigate }: { onNavigate?: (section: DeveloperSection) => void }) {
  const whatsapp = useWhatsApp();
  const queryClient = useQueryClient();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [connectOpen, setConnectOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const query = useQuery({
    queryKey: ["dev-numbers"],
    queryFn: fetchConnectedNumbersDirect,
  });

  const dbNumbers = query.data ?? [];
  const liveSnapshot = whatsapp.phase === "ready" ? whatsapp.snapshot : null;
  const hasConnectedDb = dbNumbers.some((n) => n.status === "connected");
  const showLiveFallback =
    dbNumbers.length === 0 &&
    liveSnapshot &&
    (liveSnapshot.status === "connected" || liveSnapshot.status === "reconnecting");

  const copyId = async (id: string) => {
    await navigator.clipboard.writeText(id);
    setCopiedId(id);
    toast.success("Connection ID copied.");
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const startPairing = async () => {
    setBusy(true);
    try {
      await whatsapp.connect();
      void queryClient.invalidateQueries({ queryKey: ["dev-numbers"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-overview"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start WhatsApp pairing.");
    } finally {
      setBusy(false);
    }
  };

  const disconnectCurrent = async () => {
    setBusy(true);
    try {
      await whatsapp.disconnect();
      toast.success("Disconnected current WhatsApp line.");
      void queryClient.invalidateQueries({ queryKey: ["dev-numbers"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-overview"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not disconnect WhatsApp.");
    } finally {
      setBusy(false);
    }
  };

  const refreshNumbers = () => {
    void query.refetch();
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
            Connected Numbers
          </h2>
          <p className="text-[11px] text-muted-foreground sm:text-xs">
            Use a line's <code className="font-mono">phone_number_id</code> in every Messaging API
            request.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            className="h-8 rounded-md px-3 text-xs"
            onClick={refreshNumbers}
            disabled={query.isFetching}
          >
            <RefreshCw className={cn("size-3.5", query.isFetching && "animate-spin")} /> Refresh
          </Button>
          <Button
            size="sm"
            className="h-8 rounded-md px-3 text-xs"
            onClick={() => setConnectOpen(true)}
          >
            <Plus className="size-3.5" />
            {hasConnectedDb || liveSnapshot?.status === "connected"
              ? "Add / switch number"
              : "Connect WhatsApp"}
          </Button>
        </div>
      </div>

      {query.isPending ? (
        <Skeleton className="h-40 w-full rounded-lg" />
      ) : query.isError && !showLiveFallback ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card px-6 py-10 text-center">
          <Phone className="size-6 text-muted-foreground" />
          <p className="text-sm font-medium text-foreground">Could not load connected numbers</p>
          <p className="max-w-md text-xs text-muted-foreground">
            {query.error instanceof Error ? query.error.message : "Database request failed."}
          </p>
          <Button
            size="sm"
            variant="outline"
            className="h-8 rounded-md px-3 text-xs"
            onClick={refreshNumbers}
          >
            <RefreshCw className="size-3.5" /> Retry
          </Button>
        </div>
      ) : dbNumbers.length === 0 && !showLiveFallback ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card px-6 py-12 text-center">
          <Phone className="size-6 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium text-foreground">No WhatsApp numbers connected</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Connect your WhatsApp number, or use the built-in Test Number to send test messages
              right away.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button
              size="sm"
              className="h-8 rounded-md px-3 text-xs"
              onClick={() => setConnectOpen(true)}
            >
              <QrCode className="size-3.5" /> Connect WhatsApp
            </Button>
            {onNavigate && (
              <Button
                size="sm"
                variant="outline"
                className="h-8 rounded-md px-3 text-xs"
                onClick={() => onNavigate("sandbox")}
              >
                Use Test Number
              </Button>
            )}
            <Button size="sm" variant="outline" className="h-8 rounded-md px-3 text-xs" asChild>
              <Link to="/inbox">Open Conversations</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {showLiveFallback && liveSnapshot && (
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-foreground">
              <p className="font-semibold">
                Live WhatsApp detected (
                {liveSnapshot.phoneNumber ? `+${liveSnapshot.phoneNumber}` : "Connected"})
              </p>
              <p className="mt-1 text-muted-foreground">
                Your link service reports this number as {liveSnapshot.status.replace("_", " ")},
                but its database record hasn't synced yet. Click Refresh in a few seconds once the
                link service sends a session event to obtain its{" "}
                <code className="font-mono text-foreground">phone_number_id</code>.
              </p>
            </div>
          )}

          {dbNumbers.length > 0 && (
            <div className="overflow-hidden rounded-lg border border-border bg-card">
              {/* Mobile compact cards */}
              <div className="divide-y divide-border sm:hidden">
                {dbNumbers.map((n) => (
                  <div key={n.id} className="space-y-2 p-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">{n.connectionName}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {n.phoneNumber ?? "Not paired"}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] capitalize",
                          n.status === "connected"
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "bg-secondary text-muted-foreground",
                        )}
                      >
                        {n.status.replace("_", " ")}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 rounded border border-border bg-secondary/30 px-2 py-1">
                      <code className="min-w-0 flex-1 truncate font-mono text-[10.5px] text-foreground">
                        {n.id}
                      </code>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-6 shrink-0 rounded-md"
                        aria-label="Copy phone_number_id"
                        onClick={() => void copyId(n.id)}
                      >
                        {copiedId === n.id ? (
                          <Check className="size-3" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                      </Button>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-muted-foreground">
                      <span>{n.providerLabel}</span>
                      <span>API: {n.apiAvailable ? "Available" : "Unavailable"}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="border-b border-border bg-secondary/40 text-[11px] font-medium text-muted-foreground">
                    <tr>
                      <th className="px-4 py-2.5">Connection</th>
                      <th className="px-4 py-2.5">phone_number_id</th>
                      <th className="px-4 py-2.5">Provider</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">API available</th>
                      <th className="px-4 py-2.5">Connected</th>
                      <th className="px-4 py-2.5">Last activity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {dbNumbers.map((n) => (
                      <tr key={n.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-foreground">{n.connectionName}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {n.phoneNumber ?? "Not paired"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            <code className="font-mono text-[11px] text-foreground" title={n.id}>
                              {n.id}
                            </code>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-6 rounded-md"
                              aria-label="Copy phone_number_id"
                              onClick={() => void copyId(n.id)}
                            >
                              {copiedId === n.id ? (
                                <Check className="size-3" />
                              ) : (
                                <Copy className="size-3" />
                              )}
                            </Button>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{n.providerLabel}</td>
                        <td className="px-4 py-3">
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 font-mono text-[10.5px] capitalize",
                              n.status === "connected"
                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                : "bg-secondary text-muted-foreground",
                            )}
                          >
                            {n.status.replace("_", " ")}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          {n.apiAvailable ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                              <Check className="size-3.5" /> Yes
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-muted-foreground">
                              <X className="size-3.5" /> No
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {new Date(n.connectedAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {new Date(n.lastActivityAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="rounded-lg border border-border bg-card p-4 text-xs">
            <h3 className="mb-2 font-semibold text-foreground">
              Provider capabilities (WhatsApp Web)
            </h3>
            <div className="grid gap-2 text-muted-foreground sm:grid-cols-3">
              <p>
                Text messages: <strong className="text-foreground">Supported</strong>
              </p>
              <p>
                Images, audio, documents:{" "}
                <strong className="text-foreground">Supported (≤ 5 MB)</strong>
              </p>
              <p>
                Video & Meta templates: <strong className="text-foreground">Not supported</strong>
              </p>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">
              Each account currently supports one active WhatsApp Web link at a time. API keys stay
              isolated to your workspace.
            </p>
          </div>
        </div>
      )}

      {/* Connect / Add / Switch WhatsApp Dialog */}
      <Dialog open={connectOpen} onOpenChange={setConnectOpen}>
        <DialogContent className="max-h-[90dvh] w-[calc(100vw-1.5rem)] overflow-y-auto p-4 sm:w-full sm:max-w-md sm:p-6">
          <DialogHeader>
            <DialogTitle>
              {hasConnectedDb || liveSnapshot?.status === "connected"
                ? "Switch or relink WhatsApp number"
                : "Connect a WhatsApp number"}
            </DialogTitle>
            <DialogDescription>
              Each workspace currently supports one active WhatsApp Web connection at a time.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs">
            {whatsapp.phase === "unconfigured" ? (
              <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-muted-foreground">
                <p className="font-medium text-foreground">Link service isn't configured yet</p>
                <p className="mt-1">
                  Set <code className="font-mono text-foreground">WHATSAPP_SERVICE_URL</code> and{" "}
                  <code className="font-mono text-foreground">WHATSAPP_SERVICE_SECRET</code> in your
                  app environment to enable QR pairing.
                </p>
              </div>
            ) : whatsapp.phase === "rejected" ? (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-muted-foreground">
                The link service answered, but rejected this app's shared key. Check that the same
                secret is set in both places.
              </div>
            ) : whatsapp.phase === "unreachable" ? (
              <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-muted-foreground">
                Could not reach the WhatsApp link service. Make sure it is running, then try again.
              </div>
            ) : liveSnapshot?.status === "waiting_qr" ? (
              <div className="space-y-3 text-center">
                <InlineQrCode value={liveSnapshot.qr} />
                <p className="text-muted-foreground">
                  Open WhatsApp on your phone → Settings → Linked Devices → Link a Device and scan
                  this QR code.
                </p>
              </div>
            ) : liveSnapshot?.status === "initializing" || liveSnapshot?.status === "connecting" ? (
              <div className="flex items-center gap-2 rounded-md border border-border bg-secondary/40 p-3">
                <Loader2 className="size-4 animate-spin text-muted-foreground" />
                <span className="text-foreground">
                  {liveSnapshot.status === "initializing"
                    ? "Preparing QR code from WhatsApp…"
                    : "Connecting… Keep your phone online."}
                </span>
              </div>
            ) : liveSnapshot?.status === "connected" ? (
              <div className="space-y-3 rounded-md border border-border bg-secondary/30 p-3">
                <p className="font-medium text-foreground">
                  Currently linked:{" "}
                  <span className="font-mono">
                    {liveSnapshot.phoneNumber ? `+${liveSnapshot.phoneNumber}` : "Connected"}
                  </span>
                </p>
                <p className="text-muted-foreground">
                  Because each account currently supports one WhatsApp Web link, linking a different
                  number replaces the current session. Disconnect first if you want to pair a
                  different number.
                </p>
                <Button
                  size="sm"
                  variant="destructive"
                  className="h-8 rounded-md px-3 text-xs"
                  disabled={busy}
                  onClick={() => void disconnectCurrent()}
                >
                  {busy && <Loader2 className="size-3.5 animate-spin" />}
                  Disconnect current number
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-muted-foreground">
                  Generate a QR code to link your WhatsApp number right from here. Your phone keeps
                  working normally.
                </p>
                <Button
                  size="sm"
                  className="h-8 rounded-md px-3 text-xs"
                  disabled={busy}
                  onClick={() => void startPairing()}
                >
                  {busy ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <QrCode className="size-3.5" />
                  )}
                  Generate QR code
                </Button>
              </div>
            )}
          </div>

          <DialogFooter className="grid grid-cols-2 gap-2 sm:flex sm:flex-row sm:justify-between sm:space-x-0">
            <Button size="sm" variant="outline" className="h-8 rounded-md px-3 text-xs" asChild>
              <Link to="/inbox" onClick={() => setConnectOpen(false)}>
                Open Conversations
              </Link>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 rounded-md px-3 text-xs"
              onClick={() => setConnectOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
