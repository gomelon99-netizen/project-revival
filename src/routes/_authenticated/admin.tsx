import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import {
  ArrowLeft,
  Check,
  Copy,
  FileCode2,
  Loader2,
  QrCode,
  RefreshCw,
  Shield,
  Unplug,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getAdminSandboxConsole,
  getDeveloperSchemaSql,
  pairSandboxNumber,
  unlinkSandboxNumber,
} from "@/lib/developer/portal.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Site Admin — Relay" },
      { name: "description", content: "Manage the platform test number." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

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
        qrcode.toDataURL(value, { width: 420, margin: 1, errorCorrectionLevel: "L" }),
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
    <div className="flex size-48 items-center justify-center rounded-lg border border-border bg-white p-3">
      {src ? (
        <img src={src} alt="QR code to link shared test number" className="size-full" />
      ) : (
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      )}
    </div>
  );
}

function AdminPage() {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [sqlText, setSqlText] = useState<string | null>(null);
  const [sqlVisible, setSqlVisible] = useState(false);
  const [sqlLoading, setSqlLoading] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);

  const loadSql = async (): Promise<string | null> => {
    if (sqlText) return sqlText;
    setSqlLoading(true);
    try {
      const res = await getDeveloperSchemaSql();
      if (!res.authorized || !res.sql) return null;
      setSqlText(res.sql);
      return res.sql;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load SQL.");
      return null;
    } finally {
      setSqlLoading(false);
    }
  };

  const handleCopySql = async () => {
    const text = await loadSql();
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setSqlCopied(true);
    toast.success("SQL copied. Run it in your Supabase SQL Editor.");
    window.setTimeout(() => setSqlCopied(false), 1800);
  };

  const handleToggleSql = async () => {
    if (!sqlVisible && !sqlText) await loadSql();
    setSqlVisible((v) => !v);
  };

  const query = useQuery({
    queryKey: ["admin-sandbox"],
    queryFn: () => getAdminSandboxConsole(),
    refetchInterval: (q) => {
      const data = q.state.data;
      if (!data || !data.authorized) return false;
      const st = data.status.status;
      return st === "waiting_qr" || st === "initializing" || st === "connecting" ? 2500 : false;
    },
  });

  const handlePair = async () => {
    setBusy(true);
    try {
      await pairSandboxNumber();
      void queryClient.invalidateQueries({ queryKey: ["admin-sandbox"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-sandbox"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start pairing.");
    } finally {
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setBusy(true);
    try {
      await unlinkSandboxNumber();
      toast.success("Platform test number disconnected.");
      void queryClient.invalidateQueries({ queryKey: ["admin-sandbox"] });
      void queryClient.invalidateQueries({ queryKey: ["dev-sandbox"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not disconnect.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-12 max-w-4xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
            <Shield className="size-4 text-muted-foreground" />
            <span>Platform Admin</span>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" className="h-8 rounded-md px-3 text-xs" asChild>
              <Link to="/developers">Developers</Link>
            </Button>
            <Button size="sm" variant="outline" className="h-8 rounded-md px-3 text-xs" asChild>
              <Link to="/inbox">
                <ArrowLeft className="size-3.5" /> Inbox
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Shared Test Number Control
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Wire and monitor the single WhatsApp line used by all Relay users for{" "}
            <code className="font-mono text-foreground">phone_number_id: "sandbox"</code> tests.
          </p>
        </div>

        {query.isPending ? (
          <Skeleton className="h-44 w-full rounded-lg" />
        ) : !query.data?.authorized ? (
          <div className="space-y-3 border-t border-border pt-6 text-xs">
            <p className="text-sm font-semibold text-foreground">
              Site administrator access required
            </p>
            <p className="max-w-xl leading-relaxed text-muted-foreground">
              Signed in as <code className="font-mono text-foreground">{user.email}</code>. Regular
              workspace users can consume the shared test number in Developers, while pairing and
              disconnecting it is restricted to site administrators.
            </p>
            <div className="rounded-md border border-border bg-secondary/40 p-3 text-[11px] leading-relaxed text-muted-foreground">
              To grant admin access to this account, set{" "}
              <code className="font-mono text-foreground">SANDBOX_ADMIN_EMAIL={user.email}</code> in
              your server environment or run in Supabase SQL Editor:
              <pre className="mt-2 overflow-x-auto rounded bg-zinc-950 p-2 font-mono text-[10.5px] text-zinc-100">
                {`INSERT INTO public.platform_admins (email) VALUES ('${user.email}') ON CONFLICT (email) DO NOTHING;`}
              </pre>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-lg border border-border bg-card p-5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {query.data.status.phoneNumber
                        ? `Linked: ${query.data.status.phoneNumber}`
                        : "No test number paired yet"}
                    </span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 font-mono text-[10.5px] capitalize",
                        query.data.status.status === "connected"
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "bg-amber-500/10 text-amber-700 dark:text-amber-400",
                      )}
                    >
                      {query.data.status.status.replace("_", " ")}
                    </span>
                  </div>
                  <p className="text-muted-foreground">
                    Service session UUID:{" "}
                    <code className="font-mono text-foreground">{query.data.serviceUserId}</code> ·
                    Platform-wide sends (24h):{" "}
                    <strong className="tabular-nums text-foreground">
                      {query.data.platformSends24h}
                    </strong>
                  </p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-md px-3 text-xs"
                  disabled={query.isFetching}
                  onClick={() => void query.refetch()}
                >
                  <RefreshCw className={cn("size-3.5", query.isFetching && "animate-spin")} />{" "}
                  Refresh
                </Button>
              </div>

              <div className="pt-4">
                {!query.data.status.configured ? (
                  <p className="text-muted-foreground">
                    Set <code className="font-mono text-foreground">WHATSAPP_SERVICE_URL</code> and{" "}
                    <code className="font-mono text-foreground">WHATSAPP_SERVICE_SECRET</code>{" "}
                    first.
                  </p>
                ) : query.data.status.status === "waiting_qr" ? (
                  <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                    <InlineQrCode value={query.data.status.qr} />
                    <div className="space-y-1.5">
                      <p className="font-medium text-foreground">Scan with the test WhatsApp</p>
                      <p className="max-w-md text-muted-foreground">
                        Open WhatsApp on the dedicated test phone → Settings → Linked Devices → Link
                        a Device and scan this QR code.
                      </p>
                    </div>
                  </div>
                ) : query.data.status.status === "initializing" ||
                  query.data.status.status === "connecting" ? (
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" />
                    <span>Preparing QR code / connecting shared test number…</span>
                  </div>
                ) : query.data.status.status === "connected" ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="max-w-lg text-muted-foreground">
                      This line is active for all Relay users. Regular users only see a read-only
                      status and send form in Developers — only site administrators can unlink or
                      replace it here.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      className="h-8 rounded-md px-3 text-xs"
                      disabled={busy}
                      onClick={() => void handleDisconnect()}
                    >
                      {busy ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Unplug className="size-3.5" />
                      )}
                      Disconnect test number
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="max-w-lg text-muted-foreground">
                      Link a WhatsApp line as Relay's platform test number so users can test
                      messages and OTPs immediately without connecting their own phone first.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 rounded-md px-3 text-xs"
                      disabled={busy}
                      onClick={() => void handlePair()}
                    >
                      {busy ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <QrCode className="size-3.5" />
                      )}
                      Generate pairing QR
                    </Button>
                  </div>
                )}
              </div>
            </div>

            {/* Developer Portal Database Schema Status */}
            <div className="rounded-lg border border-border bg-card p-5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Developer Portal Database Schema
                  </h2>
                  <p className="mt-0.5 text-muted-foreground">
                    Verify all Supabase tables needed for API keys, webhooks, OTP flows, and test
                    number logs.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-md px-3 text-xs"
                    disabled={sqlLoading}
                    onClick={() => void handleToggleSql()}
                  >
                    <FileCode2 className="size-3.5" />
                    {sqlVisible ? "Hide SQL" : "View SQL"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 rounded-md px-3 text-xs"
                    disabled={sqlLoading}
                    onClick={() => void handleCopySql()}
                  >
                    {sqlCopied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                    {sqlCopied ? "Copied" : "Copy SQL"}
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {query.data.schemaTables.map((t) => (
                  <div
                    key={t.table}
                    className="flex items-center justify-between rounded-md border border-border bg-secondary/30 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{t.label}</p>
                      <p className="truncate font-mono text-[10.5px] text-muted-foreground">
                        {t.table}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px]",
                        t.ready
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "bg-amber-500/10 text-amber-700 dark:text-amber-400",
                      )}
                    >
                      {t.ready ? "ready" : "missing"}
                    </span>
                  </div>
                ))}
              </div>

              {sqlVisible && sqlText && (
                <pre className="mt-4 max-h-72 overflow-auto rounded-md border border-border bg-zinc-950 p-3 font-mono text-[10.5px] leading-relaxed text-zinc-100">
                  {sqlText}
                </pre>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
