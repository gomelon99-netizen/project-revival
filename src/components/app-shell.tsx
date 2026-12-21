import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Building2,
  Code2,
  LogOut,
  Menu,
  MessagesSquare,
  PanelLeft,
  Plus,
  Settings,
  Sprout,
  Store,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { toast } from "sonner";

import { Logo, LogoMark } from "@/components/logo";
import { StatusDot } from "@/components/status-dot";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useWhatsApp } from "@/hooks/use-whatsapp";
import { useSignOut } from "@/hooks/use-sign-out";
import { agentSettingsQuery } from "@/lib/agent/queries";
import { resolveOfferingMode } from "@/lib/commerce/catalog";
import { STATUS_LABELS } from "@/lib/whatsapp-api";
import { useQuery } from "@tanstack/react-query";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const NAV_LINK =
  "flex items-center gap-3 rounded-full px-3.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground";

function statusText(phase: ReturnType<typeof useWhatsApp>["phase"], label: string | null): string {
  if (phase === "unconfigured") return "Link service not set up";
  if (phase === "rejected") return "Link service refused this app";
  if (phase === "unreachable") return "Link service unreachable";
  return label ?? "Checking…";
}

function SetupBanner() {
  const settings = useQuery(agentSettingsQuery());
  const [dismissed, setDismissed] = useState(false);
  const data = settings.data;
  if (!data || dismissed) return null;
  const pending = [
    !data.personality.name.trim() ? { label: "Agent identity", to: "/agent" as const } : null,
    !data.knowledge.business.trim() &&
    !data.knowledge.contact.trim() &&
    !data.knowledge.location.trim()
      ? { label: "Business profile", to: "/business" as const }
      : null,
    !data.knowledge.products.trim() &&
    !data.knowledge.services.trim() &&
    !data.knowledge.pricing.trim() &&
    !data.knowledge.productsStructured.some((item) => item.name.trim()) &&
    !data.knowledge.servicesStructured.some((item) => item.name.trim())
      ? {
          label:
            resolveOfferingMode(data.knowledge) === "services"
              ? "Services catalog"
              : "Products catalog",
          to: "/commerce" as const,
        }
      : null,
    !data.knowledge.faq.trim() && !data.knowledge.policies.trim()
      ? { label: "FAQs and policies", to: "/business" as const }
      : null,
  ].filter((item): item is { label: string; to: "/agent" | "/business" | "/commerce" } =>
    Boolean(item),
  );
  if (pending.length === 0) return null;
  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-primary/20 bg-white px-3 py-2.5 text-sm shadow-sm sm:gap-3 sm:px-6">
      <p className="min-w-0 flex-1 truncate text-foreground">
        Complete your setup so your agent has the right identity and business answers.
      </p>
      <Dialog>
        <DialogTrigger asChild>
          <Button size="sm" variant="outline" className="shrink-0 bg-white">
            Finish setup
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Finish your setup</DialogTitle>
            <DialogDescription>
              Choose a pending section. Your progress is saved in your account.
            </DialogDescription>
          </DialogHeader>
          <div className="divide-y divide-border border-y border-border">
            {pending.map((item) => (
              <DialogClose asChild key={item.label}>
                <Link
                  to={item.to}
                  className="flex w-full items-center justify-between py-3 text-left text-sm hover:text-primary"
                >
                  <span>{item.label}</span>
                  <span className="text-xs text-muted-foreground">Open section →</span>
                </Link>
              </DialogClose>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 shrink-0 rounded-full text-muted-foreground"
        aria-label="Dismiss setup banner"
        onClick={() => setDismissed(true)}
      >
        <X />
      </Button>
    </div>
  );
}

export function AppShell({ email, children }: { email: string; children: ReactNode }) {
  const whatsapp = useWhatsApp();
  const navigate = useNavigate();
  const location = useRouterState({ select: (state) => state.location });
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const status = whatsapp.phase === "ready" ? (whatsapp.snapshot?.status ?? null) : null;
  const label = statusText(whatsapp.phase, status ? STATUS_LABELS[status] : null);
  const phone = status === "connected" ? whatsapp.snapshot?.phoneNumber : null;
  const canStartConnection =
    whatsapp.phase === "ready" &&
    (status === "not_connected" || status === "disconnected" || status === "auth_expired");
  const threadOpen =
    location.pathname === "/inbox" && Object.prototype.hasOwnProperty.call(location.search, "chat");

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
      {/* Phone: keep the conversation header as the top bar when a thread is open. */}
      {!threadOpen && (
        <header className="flex items-center justify-between gap-3 border-b border-border bg-sidebar px-3 py-2 md:hidden">
          <Link to="/inbox" className="flex min-w-0 items-center gap-2">
            <LogoMark className="size-6 shrink-0" />
            <span className="truncate text-xs font-medium text-foreground">Relay</span>
          </Link>
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open menu" className="rounded-full">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[min(86vw,22rem)] bg-sidebar px-4">
              <SheetHeader className="border-b border-sidebar-border pb-5 text-left">
                <SheetTitle>
                  <Logo />
                </SheetTitle>
                <SheetDescription className="flex items-center gap-2 text-xs">
                  <StatusDot status={status} />
                  <span className="truncate">{phone ? `+${phone}` : label}</span>
                </SheetDescription>
              </SheetHeader>
              <nav className="mt-6 flex flex-col gap-1" aria-label="Mobile navigation">
                <SheetClose asChild>
                  <Link to="/inbox" className={NAV_LINK}>
                    <MessagesSquare className="size-4" /> Conversations
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link to="/commerce" className={NAV_LINK}>
                    <Store className="size-4" /> Commerce
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link to="/agent" className={NAV_LINK}>
                    <Sprout className="size-4" /> AI agent
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link to="/business" className={NAV_LINK}>
                    <Building2 className="size-4" /> Business
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link to="/developers" className={NAV_LINK}>
                    <Code2 className="size-4" /> Developers
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link to="/settings" className={NAV_LINK}>
                    <Settings className="size-4" /> Settings
                  </Link>
                </SheetClose>
              </nav>
              {canStartConnection && (
                <Button size="sm" className="mt-6 w-full rounded-full" onClick={startConnection}>
                  <Plus /> Connect WhatsApp
                </Button>
              )}
              <div className="absolute inset-x-4 bottom-5 border-t border-sidebar-border pt-4">
                <p className="truncate px-2 text-xs text-muted-foreground" title={email}>
                  {email}
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2 w-full justify-start rounded-full"
                  onClick={signOut}
                >
                  <LogOut /> Sign out
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </header>
      )}

      {/* Desktop: sidebar */}
      <aside
        className={`paper hidden shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-5 transition-[width] duration-200 md:flex ${collapsed ? "w-[4.5rem]" : "w-60"}`}
      >
        <Logo />

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="mt-4 self-end rounded-full"
          onClick={() => setCollapsed((value) => !value)}
        >
          <PanelLeft />
        </Button>

        <div className={`mt-4 ${collapsed ? "hidden" : ""}`}>
          <p className="flex items-center gap-2 px-3 text-xs text-muted-foreground">
            <StatusDot status={status} />
            <span className="truncate">{label}</span>
          </p>
          <p className="mt-0.5 truncate px-3 text-xs text-muted-foreground/80">
            {phone ? `+${phone}` : "No WhatsApp number linked"}
          </p>
          {canStartConnection && (
            <Button size="sm" className="mt-3 ml-1 rounded-full" onClick={startConnection}>
              <Plus /> Connect WhatsApp
            </Button>
          )}
        </div>

        <nav className="mt-8 flex flex-col gap-0.5">
          <Link
            to="/inbox"
            aria-label="Conversations"
            className={`${NAV_LINK} ${collapsed ? "justify-center px-2" : ""}`}
          >
            <MessagesSquare className="size-4" />{" "}
            <span className={collapsed ? "hidden" : ""}>Conversations</span>
          </Link>
          <Link
            to="/commerce"
            aria-label="Commerce"
            className={`${NAV_LINK} ${collapsed ? "justify-center px-2" : ""}`}
          >
            <Store className="size-4" /> <span className={collapsed ? "hidden" : ""}>Commerce</span>
          </Link>
          <Link
            to="/agent"
            aria-label="AI agent"
            className={`${NAV_LINK} ${collapsed ? "justify-center px-2" : ""}`}
          >
            <Sprout className="size-4" />{" "}
            <span className={collapsed ? "hidden" : ""}>AI agent</span>
          </Link>
          <Link
            to="/business"
            aria-label="Business"
            className={`${NAV_LINK} ${collapsed ? "justify-center px-2" : ""}`}
          >
            <Building2 className="size-4" />{" "}
            <span className={collapsed ? "hidden" : ""}>Business</span>
          </Link>
          <Link
            to="/developers"
            aria-label="Developers"
            className={`${NAV_LINK} ${collapsed ? "justify-center px-2" : ""}`}
          >
            <Code2 className="size-4" />{" "}
            <span className={collapsed ? "hidden" : ""}>Developers</span>
          </Link>
          <Link
            to="/settings"
            aria-label="Settings"
            className={`${NAV_LINK} ${collapsed ? "justify-center px-2" : ""}`}
          >
            <Settings className="size-4" />{" "}
            <span className={collapsed ? "hidden" : ""}>Settings</span>
          </Link>
        </nav>

        <div className={`mt-auto border-t border-sidebar-border pt-3 ${collapsed ? "hidden" : ""}`}>
          <p className="truncate px-2 text-xs text-muted-foreground" title={email}>
            {email}
          </p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-1 w-full justify-start rounded-full"
            onClick={signOut}
          >
            <LogOut /> Sign out
          </Button>
        </div>
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <SetupBanner />
        {children}
      </main>
    </div>
  );
}
