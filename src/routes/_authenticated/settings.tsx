import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import {
  ArrowRight,
  Loader2,
  LogOut,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useOnboarding } from "@/components/onboarding/onboarding-context";
import { TeamSection } from "@/components/settings/team-section";
import { StatusDot } from "@/components/status-dot";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSignOut } from "@/hooks/use-sign-out";
import { useWhatsApp } from "@/hooks/use-whatsapp";
import { supabase } from "@/integrations/supabase/client";
import { scheduleAccountDeletion } from "@/lib/account.functions";
import { agentSettingsQuery } from "@/lib/agent/queries";
import { MODES } from "@/lib/agent/types";
import { cn } from "@/lib/utils";
import { STATUS_LABELS } from "@/lib/whatsapp-api";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Relay" },
      { name: "description", content: "Manage your connection, team, setup, and account." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SettingsPage,
});

type SettingsTab = "connection" | "team" | "setup" | "account";

const SETTINGS_TABS: Array<{
  id: SettingsTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "connection", label: "Connection", icon: Smartphone },
  { id: "team", label: "Team", icon: Users },
  { id: "setup", label: "Setup", icon: SlidersHorizontal },
  { id: "account", label: "Account", icon: User },
];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-1 py-2.5 text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-foreground">{children}</dd>
    </div>
  );
}

function AgentCard() {
  const settings = useQuery(agentSettingsQuery());
  const mode = MODES.find((item) => item.key === (settings.data?.mode ?? "hybrid")) ?? MODES[1]!;
  return (
    <Link
      to="/agent"
      className="card-soft group flex items-center gap-4 p-5 transition-colors hover:border-primary/30 sm:p-6"
    >
      <div className="min-w-0 flex-1">
        <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">AI agent</p>
        <h2 className="mt-1 text-lg text-foreground">{mode.label} mode</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{mode.description}</p>
      </div>
      <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

function DeleteAccountCard({
  email,
  linked,
  onDisconnect,
}: {
  email: string;
  linked: boolean;
  onDisconnect: () => Promise<void>;
}) {
  const scheduleDeletionFn = useServerFn(scheduleAccountDeletion);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [deleting, setDeleting] = useState(false);

  const canSubmit = reason.trim().length >= 3;

  const handleDelete = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSubmit || deleting) return;
    setDeleting(true);
    try {
      if (linked) {
        await onDisconnect().catch(() => undefined);
      }
      const result = await scheduleDeletionFn({
        data: {
          reason: reason.trim(),
          origin: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      });
      if (!result.ok) {
        toast.error(result.error);
        setDeleting(false);
        return;
      }
      await queryClient.cancelQueries();
      queryClient.clear();
      await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
      setOpen(false);
      if (result.emailSent) {
        toast.success("Account deletion scheduled. We sent a confirmation email to you.");
      } else {
        toast.success("Account deletion scheduled for 7 days from now.");
      }
      await navigate({
        to: "/auth",
        search: { scheduled: "1", ...(email ? { email } : {}) },
        replace: true,
      });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not schedule account deletion right now.",
      );
      setDeleting(false);
    }
  };

  return (
    <section className="card-soft border-destructive/30 p-5 sm:p-6">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h2 className="text-lg text-destructive">Delete account</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Schedule permanent deletion for{" "}
            <span className="font-medium text-foreground">{email}</span>. All of your data will be
            wiped out after 7 days unless you restore your account before then.
          </p>
        </div>

        <AlertDialog
          open={open}
          onOpenChange={(next) => {
            if (deleting) return;
            setOpen(next);
            if (!next) setReason("");
          }}
        >
          <AlertDialogTrigger asChild>
            <Button type="button" variant="destructive" className="w-full shrink-0 sm:w-auto">
              <Trash2 className="size-4" />
              Delete account
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <form onSubmit={handleDelete} className="space-y-4">
              <AlertDialogHeader>
                <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                <AlertDialogDescription>
                  Your account (<span className="font-medium text-foreground">{email}</span>) will
                  be queued for deletion and processed within 7 days. Sign-in will be disabled right
                  away, and all data will be wiped out unless you restore within 7 days.
                </AlertDialogDescription>
              </AlertDialogHeader>

              <div className="space-y-2">
                <Label
                  htmlFor="delete-account-reason"
                  className="text-xs font-medium text-foreground"
                >
                  Reason for deletion
                </Label>
                <Textarea
                  id="delete-account-reason"
                  rows={3}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Tell us briefly why you're leaving…"
                  disabled={deleting}
                  maxLength={500}
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  We'll email confirmation and a restoration link to {email}.
                </p>
              </div>

              <AlertDialogFooter>
                <AlertDialogCancel type="button" disabled={deleting}>
                  Cancel
                </AlertDialogCancel>
                <Button type="submit" variant="destructive" disabled={!canSubmit || deleting}>
                  {deleting && <Loader2 className="size-4 animate-spin" />}
                  Submit &amp; delete
                </Button>
              </AlertDialogFooter>
            </form>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </section>
  );
}

function SettingsPage() {
  const { user } = Route.useRouteContext();
  const { openOnboarding } = useOnboarding();
  const whatsapp = useWhatsApp();
  const signOut = useSignOut();
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>("connection");
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Partial<Record<SettingsTab, HTMLButtonElement | null>>>({});

  const snapshot = whatsapp.phase === "ready" ? whatsapp.snapshot : null;
  const linked = Boolean(
    snapshot && snapshot.status !== "not_connected" && snapshot.status !== "auth_expired",
  );

  // Smoothly auto-scroll the tab strip to center the selected tab on narrow viewports.
  useEffect(() => {
    const container = tabListRef.current;
    const tab = tabRefs.current[activeTab];
    if (!container || !tab) return;
    const containerRect = container.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    const targetLeft =
      container.scrollLeft +
      (tabRect.left - containerRect.left) -
      container.clientWidth / 2 +
      tabRect.width / 2;
    const maxScroll = Math.max(0, container.scrollWidth - container.clientWidth);
    container.scrollTo({
      left: Math.min(maxScroll, Math.max(0, targetLeft)),
      behavior: "smooth",
    });
  }, [activeTab]);

  const disconnect = async () => {
    setBusy(true);
    try {
      await whatsapp.disconnect();
      toast.success("WhatsApp was disconnected.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not disconnect. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="paper flex-1 overflow-y-auto px-4 py-8 sm:px-8 sm:py-10">
      <div className="rise mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl text-foreground sm:text-3xl">Settings</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your connection, team, setup, and account.
          </p>
        </div>

        {/* Auto-scrolling segmented tab bar */}
        <nav aria-label="Settings sections">
          <div
            ref={tabListRef}
            role="tablist"
            className="flex w-full min-w-0 items-center gap-1 overflow-x-auto scroll-smooth rounded-lg border border-border bg-muted/40 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {SETTINGS_TABS.map((tab) => {
              const Icon = tab.icon;
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors sm:flex-1 sm:text-sm",
                    selected
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5 shrink-0 sm:size-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </nav>

        {activeTab === "connection" && (
          <section className="card-soft p-5 sm:p-6">
            <h2 className="text-lg text-foreground">WhatsApp connection</h2>
            <dl className="mt-2 divide-y divide-border">
              <Row label="Status">
                <span className="inline-flex items-center gap-2">
                  <StatusDot status={snapshot?.status ?? null} />
                  {snapshot
                    ? STATUS_LABELS[snapshot.status]
                    : whatsapp.phase === "unconfigured"
                      ? "Link service not set up"
                      : whatsapp.phase === "rejected"
                        ? "Link service refused this app"
                        : whatsapp.phase === "unreachable"
                          ? "Link service unreachable"
                          : "Checking…"}
                </span>
              </Row>
              <Row label="Number">{snapshot?.phoneNumber ? `+${snapshot.phoneNumber}` : "—"}</Row>
              <Row label="Last connected">
                {snapshot?.lastConnectedAt
                  ? format(new Date(snapshot.lastConnectedAt), "d MMM yyyy, HH:mm")
                  : "—"}
              </Row>
            </dl>
            {snapshot?.detail && (
              <p className="mt-3 text-sm text-muted-foreground">{snapshot.detail}</p>
            )}

            {linked && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" className="mt-4" disabled={busy}>
                    {busy && <Loader2 className="animate-spin" />} Disconnect WhatsApp
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Disconnect WhatsApp?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This unlinks Relay from your WhatsApp account and deletes its saved login.
                      Your conversations stay here, and WhatsApp on your phone is not affected. You
                      can link again with a new QR code.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={disconnect}>Disconnect</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </section>
        )}

        {activeTab === "team" && <TeamSection />}

        {activeTab === "setup" && (
          <div className="space-y-4">
            <AgentCard />

            <section className="card-soft flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
              <div className="min-w-0">
                <h2 className="text-lg text-foreground">Business onboarding</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Walk through the 6-step setup modal to update your business details, catalog,
                  hours, and AI agent together.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full shrink-0 sm:w-auto"
                onClick={() => openOnboarding()}
              >
                Open setup guide
              </Button>
            </section>
          </div>
        )}

        {activeTab === "account" && (
          <div className="space-y-4">
            <section className="card-soft p-5 sm:p-6">
              <h2 className="text-lg text-foreground">Account</h2>
              <dl className="mt-2">
                <Row label="Email">{user.email}</Row>
              </dl>
              <Button variant="outline" className="mt-3" onClick={signOut}>
                <LogOut /> Sign out
              </Button>
            </section>

            <DeleteAccountCard
              email={user.email ?? ""}
              linked={linked}
              onDisconnect={() => whatsapp.disconnect()}
            />
          </div>
        )}
      </div>
    </div>
  );
}
