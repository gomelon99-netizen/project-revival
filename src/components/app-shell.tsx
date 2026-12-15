import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut, MessagesSquare, Plus, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";

import { Logo, LogoMark } from "@/components/logo";
import { StatusDot } from "@/components/status-dot";
import { Button } from "@/components/ui/button";
import { useWhatsApp } from "@/hooks/use-whatsapp";
import { useSignOut } from "@/hooks/use-sign-out";
import { STATUS_LABELS } from "@/lib/whatsapp-api";

const NAV_LINK =
  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground";

function statusText(phase: ReturnType<typeof useWhatsApp>["phase"], label: string | null): string {
  if (phase === "unconfigured") return "Link service not set up";
  if (phase === "rejected") return "Link service refused this app";
  if (phase === "unreachable") return "Link service unreachable";
  return label ?? "Checking…";
}

export function AppShell({ email, children }: { email: string; children: ReactNode }) {
  const whatsapp = useWhatsApp();
  const navigate = useNavigate();
  const status = whatsapp.phase === "ready" ? (whatsapp.snapshot?.status ?? null) : null;
  const label = statusText(whatsapp.phase, status ? STATUS_LABELS[status] : null);
  const phone = status === "connected" ? whatsapp.snapshot?.phoneNumber : null;
  const canStartConnection =
    whatsapp.phase === "ready" &&
    (status === "not_connected" || status === "disconnected" || status === "auth_expired");

  const startConnection = async () => {
    await navigate({ to: "/inbox" });
    try {
      await whatsapp.connect();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start the connection.");
    }
  };

  const signOut = useSignOut();

  return (
    <div className="flex h-dvh flex-col bg-background md:flex-row">
      {/* Phone: compact top bar */}
      <header className="flex items-center justify-between gap-3 border-b border-border bg-sidebar px-3 py-2 md:hidden">
        <Link to="/inbox" className="flex min-w-0 items-center gap-2">
          <LogoMark className="size-7 shrink-0" />
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <StatusDot status={status} />
            <span className="truncate">{phone ? `+${phone}` : label}</span>
          </span>
        </Link>
        <nav className="flex shrink-0 items-center gap-1">
          <Button asChild variant="ghost" size="icon" aria-label="Conversations">
            <Link to="/inbox">
              <MessagesSquare />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon" aria-label="Settings">
            <Link to="/settings">
              <Settings />
            </Link>
          </Button>
        </nav>
      </header>

      {/* Desktop: sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar p-4 md:flex">
        <Logo />

        <div className="mt-6 rounded-xl border border-sidebar-border bg-card p-3">
          <p className="flex items-center gap-2 text-sm font-medium text-foreground">
            <StatusDot status={status} />
            <span className="truncate">{label}</span>
          </p>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {phone ? `+${phone}` : "No WhatsApp number linked"}
          </p>
          {canStartConnection && (
            <Button size="sm" className="mt-3 w-full" onClick={startConnection}>
              <Plus /> New connection
            </Button>
          )}
        </div>

        <nav className="mt-6 flex flex-col gap-1">
          <Link to="/inbox" className={NAV_LINK}>
            <MessagesSquare className="size-4" /> Conversations
          </Link>
          <Link to="/settings" className={NAV_LINK}>
            <Settings className="size-4" /> Settings
          </Link>
        </nav>

        <div className="mt-auto border-t border-sidebar-border pt-3">
          <p className="truncate px-1 text-xs text-muted-foreground" title={email}>
            {email}
          </p>
          <Button variant="ghost" size="sm" className="mt-1 w-full justify-start" onClick={signOut}>
            <LogOut /> Sign out
          </Button>
        </div>
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
