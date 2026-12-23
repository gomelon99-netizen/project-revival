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
  Menu,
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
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

  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const verified = Boolean(sessionToken);
  const [code, setCode] = useState("");
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [gateError, setGateError] = useState<string | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [activeTab, setActiveTab] = useState<SysTab>("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  const sendOtpFn = useServerFn(sendSysOpsVerificationOtp);
  const verifyOtpFn = useServerFn(verifySysOpsVerificationCode);
  const restoreAccountFn = useServerFn(adminRestoreUserAccount);
  const getAdminStatusFn = useServerFn(getSysOpsAdminStatus);

  useEffect(() => {
    void getAdminStatusFn()
      .then((res) => {
        setIsAdmin(Boolean(res?.admin));
      })
      .catch((err) => {
        setGateError(err instanceof Error ? err.message : "Could not check administrator status.");
      });
  }, [getAdminStatusFn]);

  const handleSendOtp = async () => {
    setSendingOtp(true);
    setGateError(null);
    setStatusMessage(null);
    try {
      const res = await sendOtpFn();
      if (res.sent) {
        setChallengeToken(res.challenge ?? null);
        setOtpSent(true);
        setStatusMessage("A 6-digit verification code has been sent to your email.");
        toast.success("Security verification code sent to your email.");
      } else {
        const msg = res.error ?? "Could not send verification code.";
        setGateError(msg);
        toast.error(msg);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not send code.";
      setGateError(msg);
      toast.error(msg);
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.replace(/\D/g, "");
    if (cleaned.length !== 6) {
      const msg = "Enter the 6-digit verification code.";
      setGateError(msg);
      toast.error(msg);
      return;
    }
    setVerifying(true);
    setGateError(null);
    try {
      const res = await verifyOtpFn({
        data: {
          code: cleaned,
          ...(challengeToken ? { challenge: challengeToken } : {}),
        },
      });
      if (res.ok && res.sessionToken) {
        setSessionToken(res.sessionToken);
        setChallengeToken(null);
        setCode("");
        setOtpSent(false);
        setStatusMessage(null);
        toast.success("Identity verified. Welcome to Operations Console.");
      } else {
        const msg = res.error ?? "Incorrect verification code.";
        setGateError(msg);
        toast.error(msg);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Verification failed.";
      setGateError(msg);
      toast.error(msg);
    } finally {
      setVerifying(false);
    }
  };

  const consoleQuery = useQuery({
    queryKey: ["sys-ops-data", sessionToken],
    queryFn: () => getSysOpsConsoleData({ data: { sessionToken: sessionToken ?? "" } }),
    enabled: Boolean(sessionToken),
  });

  const restoreMutation = useMutation({
    mutationFn: (userId: string) =>
      restoreAccountFn({ data: { userId, sessionToken: sessionToken ?? "" } }),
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
      <div className="flex min-h-dvh w-full items-center justify-center bg-background p-4 sm:p-8">
        <div className="w-full rounded-2xl border border-border bg-card p-6 shadow-xl sm:p-10">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-secondary text-foreground">
            <Lock className="size-6" />
          </div>
          <div className="mt-5 text-center">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              System Operations Console
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Restricted platform console. Verify your identity with a 6-digit OTP code sent to your
              email.
            </p>
          </div>

          <div className="mt-6 w-full space-y-4">
            {isAdmin === false && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive">
                This account is not listed as a platform administrator. Grant access via{" "}
                <code className="font-mono">platform_admins</code> or server environment settings.
              </div>
            )}

            {gateError && (
              <div
                role="alert"
                className="rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive"
              >
                {gateError}
              </div>
            )}

            {statusMessage && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-400">
                {statusMessage}
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              disabled={sendingOtp || isAdmin === false}
              onClick={() => void handleSendOtp()}
              className="h-10 w-full rounded-xl text-xs font-medium"
            >
              {sendingOtp ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : (
                <Mail className="mr-2 size-4" />
              )}
              {otpSent ? "Resend security OTP to email" : "Send security OTP to email"}
            </Button>

            <form onSubmit={handleVerifyCode} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="sys-otp" className="text-xs font-semibold">
                  Verification code
                </Label>
                <Input
                  id="sys-otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  maxLength={6}
                  className="h-10 text-center font-mono text-base tracking-widest"
                  required
                />
              </div>

              <Button
                type="submit"
                disabled={verifying || code.replace(/\D/g, "").length !== 6 || isAdmin === false}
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

  const navItems: Array<{
    id: SysTab;
    label: string;
    icon: typeof Server;
    badge?: number;
  }> = [
    { id: "overview", label: "Overview & Health", icon: Server },
    { id: "users", label: "Users", icon: Users, badge: data?.users?.length ?? 0 },
    {
      id: "whatsapp",
      label: "WhatsApp Lines",
      icon: Smartphone,
      badge: data?.sessions?.length ?? 0,
    },
    {
      id: "restorations",
      label: "Account Restorations",
      icon: UserCheck,
      badge: data?.deletions?.length ?? 0,
    },
    { id: "testnumber", label: "Shared Test Number", icon: KeyRound },
  ];

  const currentNav = navItems.find((item) => item.id === activeTab) ?? navItems[0]!;

  const handleLockConsole = () => {
    setSessionToken(null);
    setChallengeToken(null);
    setCode("");
    setOtpSent(false);
    setStatusMessage(null);
    setGateError(null);
    setMobileNavOpen(false);
  };

  const renderSidebarBody = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-sidebar-border px-4 py-4">
        <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <Shield className="size-4" />
        </div>
        <div className="min-w-0">
          <span className="block truncate text-sm font-semibold text-foreground">
            System Console
          </span>
          <span className="block truncate text-[11px] font-normal text-muted-foreground">
            Administrator session active
          </span>
        </div>
      </div>

      <nav aria-label="Admin console navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
        <p className="px-2.5 pb-1.5 text-[11px] font-medium text-muted-foreground">Console</p>
        {navItems.map((tab) => {
          const active = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                onNavigate?.();
              }}
              className={cn(
                "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors",
                active
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground",
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon className="size-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </span>
              {typeof tab.badge === "number" && (
                <span
                  className={cn(
                    "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                    active
                      ? "bg-background/20 text-background"
                      : "bg-secondary text-muted-foreground",
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto space-y-1.5 border-t border-sidebar-border p-3">
        <Button
          size="sm"
          variant="outline"
          className="h-8 w-full justify-start gap-2 rounded-lg px-2.5 text-xs"
          onClick={handleLockConsole}
        >
          <Lock className="size-3.5" />
          Lock console
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 w-full justify-start gap-2 rounded-lg px-2.5 text-xs text-muted-foreground hover:text-foreground"
          asChild
        >
          <Link to="/inbox" onClick={() => onNavigate?.()}>
            <ArrowLeft className="size-3.5" />
            Return to inbox
          </Link>
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh w-full bg-background">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        {renderSidebarBody()}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <SheetTrigger asChild>
                <Button
                  size="icon"
                  variant="outline"
                  className="size-8 shrink-0 lg:hidden"
                  aria-label="Open admin navigation"
                >
                  <Menu className="size-4" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-0">
                <SheetHeader className="sr-only">
                  <SheetTitle>System Operations Console</SheetTitle>
                  <SheetDescription>Navigate platform admin tools.</SheetDescription>
                </SheetHeader>
                {renderSidebarBody(() => setMobileNavOpen(false))}
              </SheetContent>
            </Sheet>

            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-foreground">{currentNav.label}</h1>
            </div>
          </div>

          <Button
            size="sm"
            variant="outline"
            className="h-8 shrink-0 rounded-md px-3 text-xs"
            disabled={consoleQuery.isFetching}
            onClick={() => void consoleQuery.refetch()}
          >
            <RefreshCw
              className={cn("mr-1.5 size-3.5", consoleQuery.isFetching && "animate-spin")}
            />
            Refresh
          </Button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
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
                      Users who requested account deletion enter a 7-day grace period. You can
                      restore their account instantly upon request.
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
    </div>
  );
}
