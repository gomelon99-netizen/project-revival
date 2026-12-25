import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  Check,
  Code2,
  FileCode2,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  QrCode,
  RefreshCw,
  Server,
  Shield,
  Smartphone,
  Trash2,
  Unplug,
  UserCheck,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  adminRestoreUserAccount,
  getDeveloperSchemaSql,
  getSysOpsAdminStatus,
  getSysOpsConsoleData,
  pairSandboxNumber,
  sendSysOpsVerificationOtp,
  unlinkSandboxNumber,
  verifySysOpsVerificationCode,
} from "@/lib/developer/portal.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/sys-ops-console-9m2p7x")({
  head: () => ({
    meta: [
      { title: "System Operations Console — Relay" },
      { name: "description", content: "Platform system operations and management console." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SysOpsConsolePage,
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

type SysTab = "overview" | "users" | "whatsapp" | "restorations" | "testnumber" | "database";

function SysOpsConsolePage() {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const queryClient = useQueryClient();

  const [verified, setVerified] = useState(() => {
    if (typeof window === "undefined") return false;
    return sessionStorage.getItem("sys_ops_verified") === "true";
  });
  const [code, setCode] = useState("");
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [activeTab, setActiveTab] = useState<SysTab>("overview");
  const [busyAction, setBusyAction] = useState(false);

  const sendOtpFn = useServerFn(sendSysOpsVerificationOtp);
  const verifyOtpFn = useServerFn(verifySysOpsVerificationCode);
  const restoreAccountFn = useServerFn(adminRestoreUserAccount);
  const getAdminStatusFn = useServerFn(getSysOpsAdminStatus);

  useEffect(() => {
    void getAdminStatusFn()
      .then((res) => {
        if (res?.email) {
          setAdminEmail(res.email);
        }
      })
      .catch(() => {});
  }, [getAdminStatusFn]);

  const handleSendOtp = async () => {
    setSendingOtp(true);
    try {
      const res = await sendOtpFn();
      if (res.sent) {
        if (res.email) setAdminEmail(res.email);
        if (res.devCode) {
          setCode(res.devCode);
          toast.success(`Verification code generated: ${res.devCode}`);
        } else {
          toast.success("Security verification code sent to your email.");
        }
      } else {
        toast.error(res.error ?? "Could not send verification code.");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not send code.");
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) {
      toast.error("Enter the 6-digit code.");
      return;
    }
    setVerifying(true);
    try {
      const res = await verifyOtpFn({ data: { code: code.trim() } });
      if (res.ok) {
        sessionStorage.setItem("sys_ops_verified", "true");
        setVerified(true);
        toast.success("Identity verified. Welcome to Operations Console.");
      } else {
        toast.error(res.error ?? "Incorrect verification code.");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Verification failed.");
    } finally {
      setVerifying(false);
    }
  };

  const consoleQuery = useQuery({
    queryKey: ["sys-ops-data"],
    queryFn: () => getSysOpsConsoleData(),
    enabled: verified,
  });

  const restoreMutation = useMutation({
    mutationFn: (userId: string) => restoreAccountFn({ data: { userId } }),
    onSuccess: () => {
      toast.success("Account successfully restored.");
      void queryClient.invalidateQueries({ queryKey: ["sys-ops-data"] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not restore account."),
  });

  const pairSandboxMutation = useMutation({
    mutationFn: () => pairSandboxNumber(),
    onSuccess: () => {
      toast.success("Sandbox pairing initiated.");
      void queryClient.invalidateQueries({ queryKey: ["sys-ops-data"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not pair sandbox."),
  });

  const disconnectSandboxMutation = useMutation({
    mutationFn: () => unlinkSandboxNumber(),
    onSuccess: () => {
      toast.success("Sandbox test number disconnected.");
      void queryClient.invalidateQueries({ queryKey: ["sys-ops-data"] });
    },
    onError: (err) =>
      toast.error(err instanceof Error ? err.message : "Could not disconnect sandbox."),
  });

  // If not verified yet, show security gate
  if (!verified) {
    return (
      <div className="flex min-h-dvh w-full items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-2xl rounded-2xl border border-border bg-card p-8 shadow-xl">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-secondary text-foreground">
            <Lock className="size-6" />
          </div>
          <div className="mt-5 text-center">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              System Operations Console
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Restricted platform console. Verify your identity with a secure OTP code sent to your
              email.
            </p>
          </div>

          <div className="mt-6 space-y-4">
            <Button
              type="button"
              variant="outline"
              disabled={sendingOtp}
              onClick={() => void handleSendOtp()}
              className="h-10 w-full rounded-xl text-xs font-medium"
            >
              {sendingOtp && <Loader2 className="mr-2 size-4 animate-spin" />}
              <Mail className="mr-2 size-4" /> Send security OTP to email
            </Button>

            <form onSubmit={handleVerifyCode} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="sys-otp" className="text-xs font-semibold">
                  Verification code
                </Label>
                <Input
                  id="sys-otp"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="123456"
                  maxLength={8}
                  className="h-10 text-center font-mono text-base tracking-widest"
                  required
                />
              </div>

              <Button
                type="submit"
                disabled={verifying || !code.trim()}
                className="h-10 w-full rounded-xl text-xs font-semibold"
              >
                {verifying && <Loader2 className="mr-2 size-4 animate-spin" />}
                Verify &amp; Open Console
              </Button>
            </form>

            <div className="pt-2 text-center">
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="h-8 text-xs text-muted-foreground"
              >
                <Link to="/inbox">
                  <ArrowLeft className="mr-1.5 size-3.5" /> Return to inbox
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const data = consoleQuery.data;

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 text-sm font-semibold text-foreground">
            <div className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary-ink">
              <Shield className="size-4" />
            </div>
            <div>
              <span className="block text-sm font-semibold">System Operations Console</span>
              <span className="block text-[11px] font-normal text-muted-foreground">
                Signed in as <code className="font-mono text-foreground">{user.email}</code>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-8 rounded-md px-3 text-xs"
              onClick={() => {
                sessionStorage.removeItem("sys_ops_verified");
                setVerified(false);
              }}
            >
              Lock console
            </Button>
            <Button size="sm" variant="outline" className="h-8 rounded-md px-3 text-xs" asChild>
              <Link to="/inbox">
                <ArrowLeft className="size-3.5" /> Inbox
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-border pb-3 text-xs">
          {[
            { id: "overview" as SysTab, label: "Overview & Health", icon: Server },
            { id: "users" as SysTab, label: `Users (${data?.users?.length ?? 0})`, icon: Users },
            {
              id: "whatsapp" as SysTab,
              label: `WhatsApp Lines (${data?.sessions?.length ?? 0})`,
              icon: Smartphone,
            },
            {
              id: "restorations" as SysTab,
              label: `Account Restorations (${data?.deletions?.length ?? 0})`,
              icon: UserCheck,
            },
            { id: "testnumber" as SysTab, label: "Shared Test Number", icon: KeyRound },
          ].map((tab) => {
            const active = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-2 rounded-lg px-3.5 py-2 font-medium transition-colors",
                  active
                    ? "bg-foreground text-background"
                    : "bg-secondary/60 text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {consoleQuery.isPending ? (
          <div className="space-y-4">
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        ) : !data?.authorized ? (
          <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-xs text-destructive">
            Access denied. You must be signed in as the authorized platform administrator.
          </div>
        ) : (
          <div className="space-y-6">
            {/* TAB 1: OVERVIEW */}
            {activeTab === "overview" && (
              <div className="grid gap-5 md:grid-cols-3">
                <div className="rounded-xl border border-border bg-card p-5">
                  <p className="text-xs font-medium text-muted-foreground">
                    Total Registered Users
                  </p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
                    {data.users.length}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card p-5">
                  <p className="text-xs font-medium text-muted-foreground">
                    WhatsApp Sessions Linked
                  </p>
                  <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">
                    {data.sessions.length}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-card p-5">
                  <p className="text-xs font-medium text-muted-foreground">Test Number Status</p>
                  <p className="mt-2 text-lg font-semibold capitalize text-foreground">
                    {data.sandboxStatus.status.replace("_", " ")}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {data.sandboxStatus.phoneNumber || "No phone linked"}
                  </p>
                </div>
              </div>
            )}

            {/* TAB 2: USERS */}
            {activeTab === "users" && (
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="border-b border-border bg-secondary/30 px-4 py-3 text-xs font-semibold text-foreground">
                  Registered Accounts ({data.users.length})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-left text-xs">
                    <thead className="border-b border-border bg-secondary/20 font-medium text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2.5">User ID</th>
                        <th className="px-4 py-2.5">Email</th>
                        <th className="px-4 py-2.5">Created</th>
                        <th className="px-4 py-2.5">Last Sign In</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border tabular-nums">
                      {data.users.map((u) => (
                        <tr key={u.id} className="hover:bg-muted/30">
                          <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                            {u.id}
                          </td>
                          <td className="px-4 py-3 font-medium text-foreground">{u.email}</td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {new Date(u.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {u.lastSignInAt ? new Date(u.lastSignInAt).toLocaleString() : "Never"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: WHATSAPP SESSIONS */}
            {activeTab === "whatsapp" && (
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="border-b border-border bg-secondary/30 px-4 py-3 text-xs font-semibold text-foreground">
                  Connected WhatsApp Lines ({data.sessions.length})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead className="border-b border-border bg-secondary/20 font-medium text-muted-foreground">
                      <tr>
                        <th className="px-4 py-2.5">Session ID</th>
                        <th className="px-4 py-2.5">Owner User ID</th>
                        <th className="px-4 py-2.5">Phone Number</th>
                        <th className="px-4 py-2.5">Connection Status</th>
                        <th className="px-4 py-2.5">Last Updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border tabular-nums">
                      {data.sessions.map((s) => (
                        <tr key={String(s["id"])} className="hover:bg-muted/30">
                          <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                            {String(s["id"])}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-muted-foreground">
                            {String(s["user_id"])}
                          </td>
                          <td className="px-4 py-3 font-medium text-foreground">
                            {s["phone_number"] ? `+${String(s["phone_number"])}` : "Unpaired"}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={cn(
                                "rounded px-1.5 py-0.5 font-mono text-[10.5px] capitalize",
                                s["connection_status"] === "connected"
                                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                  : "bg-amber-500/10 text-amber-700 dark:text-amber-400",
                              )}
                            >
                              {String(s["connection_status"] ?? "disconnected")}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-muted-foreground">
                            {new Date(String(s["updated_at"] ?? "")).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 4: ACCOUNT RESTORATIONS */}
            {activeTab === "restorations" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-border bg-card p-4 text-xs">
                  <h3 className="font-semibold text-foreground">
                    Account Deletion &amp; Restoration Requests
                  </h3>
                  <p className="mt-0.5 text-muted-foreground">
                    Users who requested account deletion enter a 7-day grace period. You can restore
                    their account instantly upon request.
                  </p>
                </div>

                <div className="overflow-hidden rounded-xl border border-border bg-card">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[720px] text-left text-xs">
                      <thead className="border-b border-border bg-secondary/25 font-medium text-muted-foreground">
                        <tr>
                          <th className="px-4 py-2.5">User Email</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-4 py-2.5">Scheduled Wipe</th>
                          <th className="px-4 py-2.5">Reason / Note</th>
                          <th className="px-4 py-2.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border tabular-nums">
                        {data.deletions.map((d) => (
                          <tr key={String(d["id"])} className="hover:bg-muted/30">
                            <td className="px-4 py-3 font-medium text-foreground">
                              {String(d["email"])}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={cn(
                                  "rounded px-1.5 py-0.5 font-mono text-[10.5px] capitalize",
                                  d["status"] === "pending" ||
                                    d["status"] === "restoration_requested"
                                    ? "bg-amber-500/10 text-amber-700 dark:text-amber-400"
                                    : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                                )}
                              >
                                {String(d["status"])}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {new Date(String(d["scheduled_for"] ?? "")).toLocaleString()}
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {String(d["reason"] || d["restoration_note"] || "—")}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {d["status"] !== "restored" && d["status"] !== "completed" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 rounded-md px-2.5 text-xs"
                                  disabled={restoreMutation.isPending}
                                  onClick={() => restoreMutation.mutate(String(d["user_id"]))}
                                >
                                  {restoreMutation.isPending && (
                                    <Loader2 className="mr-1.5 size-3 animate-spin" />
                                  )}
                                  Restore account
                                </Button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: SHARED TEST NUMBER */}
            {activeTab === "testnumber" && (
              <div className="rounded-xl border border-border bg-card p-6 text-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Shared Test Number Control
                    </h3>
                    <p className="mt-0.5 text-muted-foreground">
                      Platform-wide sandbox line used for testing OTPs and messages across all
                      users.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-md px-3 text-xs"
                    onClick={() => void consoleQuery.refetch()}
                  >
                    <RefreshCw
                      className={cn("size-3.5", consoleQuery.isFetching && "animate-spin")}
                    />{" "}
                    Refresh
                  </Button>
                </div>

                <div className="space-y-4 pt-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-foreground">
                      {data.sandboxStatus.phoneNumber
                        ? `Linked Number: ${data.sandboxStatus.phoneNumber}`
                        : "No test number paired"}
                    </span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 font-mono text-[10.5px] capitalize",
                        data.sandboxStatus.status === "connected"
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "bg-amber-500/10 text-amber-700 dark:text-amber-400",
                      )}
                    >
                      {data.sandboxStatus.status}
                    </span>
                  </div>

                  {data.sandboxStatus.status === "waiting_qr" && data.sandboxStatus.qr ? (
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <InlineQrCode value={data.sandboxStatus.qr} />
                      <p className="max-w-md text-muted-foreground">
                        Scan this QR code with your test WhatsApp phone under Settings → Linked
                        Devices → Link a Device.
                      </p>
                    </div>
                  ) : data.sandboxStatus.status === "connected" ? (
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-muted-foreground">
                        Test number is active and ready for platform users.
                      </p>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="h-8 rounded-md px-3 text-xs"
                        disabled={disconnectSandboxMutation.isPending}
                        onClick={() => disconnectSandboxMutation.mutate()}
                      >
                        <Unplug className="mr-1.5 size-3.5" /> Disconnect test number
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4">
                      <p className="text-muted-foreground">Pair the shared test WhatsApp line.</p>
                      <Button
                        size="sm"
                        className="h-8 rounded-md px-3 text-xs"
                        disabled={pairSandboxMutation.isPending}
                        onClick={() => pairSandboxMutation.mutate()}
                      >
                        <QrCode className="mr-1.5 size-3.5" /> Generate pairing QR
                      </Button>
                    </div>
                  )}
                </div>

                {/* Sandbox message logs */}
                <div className="border-t border-border pt-4">
                  <h4 className="font-semibold text-foreground mb-3">
                    Recent Test Number Activity
                  </h4>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[500px] text-left text-xs">
                      <thead className="border-b border-border bg-secondary/30 text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2">Recipient</th>
                          <th className="px-3 py-2">Kind</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2">Time</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border tabular-nums">
                        {data.sandboxMessages.map((m) => (
                          <tr key={String(m["id"])}>
                            <td className="px-3 py-2 font-mono text-[11px]">
                              {String(m["recipient"])}
                            </td>
                            <td className="px-3 py-2 uppercase">{String(m["kind"])}</td>
                            <td className="px-3 py-2 font-mono">{String(m["status"])}</td>
                            <td className="px-3 py-2 text-muted-foreground">
                              {new Date(String(m["created_at"] ?? "")).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
