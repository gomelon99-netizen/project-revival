import { createFileRoute } from "@tanstack/react-router";
import { format } from "date-fns";
import { Loader2, LogOut } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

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
import { useSignOut } from "@/hooks/use-sign-out";
import { useWhatsApp } from "@/hooks/use-whatsapp";
import { STATUS_LABELS } from "@/lib/whatsapp-api";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Relay" },
      { name: "description", content: "Manage your account and WhatsApp connection." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SettingsPage,
});

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-3 py-2.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-foreground">{children}</dd>
    </div>
  );
}

function SettingsPage() {
  const { user } = Route.useRouteContext();
  const whatsapp = useWhatsApp();
  const signOut = useSignOut();
  const [busy, setBusy] = useState(false);
  const snapshot = whatsapp.phase === "ready" ? whatsapp.snapshot : null;
  const linked =
    snapshot && snapshot.status !== "not_connected" && snapshot.status !== "auth_expired";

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
    <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Settings</h1>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-base font-semibold text-foreground">WhatsApp connection</h2>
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
                    This unlinks Relay from your WhatsApp account and deletes its saved login. Your
                    conversations stay here, and WhatsApp on your phone is not affected. You can
                    link again with a new QR code.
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

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-base font-semibold text-foreground">Account</h2>
          <dl className="mt-2">
            <Row label="Email">{user.email}</Row>
          </dl>
          <Button variant="outline" className="mt-3" onClick={signOut}>
            <LogOut /> Sign out
          </Button>
        </section>
      </div>
    </div>
  );
}
