import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Building2,
  ChevronDown,
  Code2,
  LogOut,
  Menu,
  MessageSquarePlus,
  MessagesSquare,
  PanelLeft,
  Plus,
  Server,
  Settings,
  Sprout,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Logo, LogoMark } from "@/components/logo";
import { useOnboarding } from "@/components/onboarding/onboarding-context";
import { getMissingSetupSections } from "@/lib/agent/missing-setup";
import { QuickSwitcher } from "@/components/quick-switcher";
import { StatusDot } from "@/components/status-dot";
import { Button } from "@/components/ui/button";
import { getSysOpsAdminStatus } from "@/lib/developer/portal.functions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useWhatsApp } from "@/hooks/use-whatsapp";
import { useSignOut } from "@/hooks/use-sign-out";
import { agentSettingsQuery } from "@/lib/agent/queries";
import { resolveOfferingMode } from "@/lib/commerce/catalog";
import { cn } from "@/lib/utils";
import { STATUS_LABELS, type ConnectionStatus } from "@/lib/whatsapp-api";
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
  "flex shrink-0 items-center gap-3 rounded-full px-3.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground";

function statusText(phase: ReturnType<typeof useWhatsApp>["phase"], label: string | null): string {
  if (phase === "unconfigured") return "Link service not set up";
  if (phase === "rejected") return "Link service refused this app";
  if (phase === "unreachable") return "Link service unreachable";
  return label ?? "Checking…";
}

function WhatsAppTopBar({
  businessLabel,
  status,
  label,
  phone,
  canStartConnection,
  onConnect,
  className,
}: {
  businessLabel: string;
  status: ConnectionStatus | null;
  label: string;
  phone: string | null | undefined;
  canStartConnection: boolean;
  onConnect: () => void;
  className?: string;
}) {
  const isConnected = status === "connected";
  const displayTitle = businessLabel || "WhatsApp line";

  return (
    <div
      className={cn(
        "flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-background px-3 sm:h-12 sm:gap-3 sm:px-6",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <p
          className="min-w-0 truncate text-xs font-semibold tracking-[-0.015em] text-foreground sm:text-[13.5px]"
          title={displayTitle}
        >
          {displayTitle}
        </p>
        <span className="text-border" aria-hidden="true">
          ·
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground sm:text-xs">
          <StatusDot status={status} className="size-1.5" />
          <span className="whitespace-nowrap">{label}</span>
        </span>
        {isConnected && phone && (
          <span className="hidden truncate text-xs tabular-nums text-muted-foreground sm:inline">
            +{phone}
          </span>
        )}
      </div>

      {canStartConnection && (
        <Button
          size="sm"
          className="h-7 shrink-0 rounded-full px-3 text-[11px] sm:h-8 sm:px-3.5 sm:text-xs"
          onClick={onConnect}
        >
          <Plus className="size-3.5" />
          <span>
            Connect<span className="hidden sm:inline"> WhatsApp</span>
          </span>
        </Button>
      )}
    </div>
  );
}

function SetupBanner() {
  const settings = useQuery(agentSettingsQuery());
  const { openCompleteSetup } = useOnboarding();
  const [dismissed, setDismissed] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const data = settings.data;
  if (!data || dismissed) return null;

  const pending = getMissingSetupSections(data);
  if (pending.length === 0) return null;

  const firstPending = pending[0]!;

  const handleStartSetup = () => {
    openCompleteSetup(firstPending.id);
  };

  return (
    <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2 text-[11.5px] sm:gap-3 sm:px-6 sm:py-2.5 sm:text-[13px]">
      <div className="flex min-w-0 flex-1 flex-nowrap items-center gap-x-2 overflow-hidden sm:justify-between sm:gap-4">
        <p className="min-w-0 truncate text-muted-foreground">
          <span className="sm:hidden">Finish setup</span>
          <span className="hidden sm:inline">
            Complete your setup so your agent has the right identity and business answers.
          </span>
        </p>
        <span className="shrink-0 text-border sm:hidden" aria-hidden="true">
          ·
        </span>
        <div className="flex shrink-0 flex-nowrap items-center gap-x-2 sm:gap-x-2.5">
          <button
            type="button"
            onClick={handleStartSetup}
            className="cursor-pointer whitespace-nowrap font-semibold text-primary-ink underline decoration-primary-ink/40 underline-offset-4 transition-colors hover:decoration-primary-ink"
          >
            <span className="sm:hidden">Start setup</span>
            <span className="hidden sm:inline">Start guided setup</span>
          </button>
          <span className="text-border" aria-hidden="true">
            ·
          </span>
          <Dialog open={checklistOpen} onOpenChange={setChecklistOpen}>
            <DialogTrigger asChild>
              <button
                type="button"
                className="cursor-pointer whitespace-nowrap font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
              >
                Checklist
              </button>
            </DialogTrigger>
            <DialogContent className="w-[calc(100vw-1.5rem)] max-w-md gap-3 rounded-xl p-4 sm:gap-4 sm:p-6">
              <DialogHeader className="space-y-1 text-left">
                <DialogTitle className="text-base sm:text-lg">Finish your setup</DialogTitle>
                <DialogDescription className="text-xs leading-relaxed sm:text-sm">
                  Select a section to complete it.
                </DialogDescription>
              </DialogHeader>
              <div className="divide-y divide-border border-y border-border">
                {pending.length > 0 ? (
                  pending.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-3 py-2.5 sm:py-3"
                    >
                      <span className="min-w-0 truncate text-xs font-medium text-foreground sm:text-sm">
                        {item.label}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setChecklistOpen(false);
                          window.setTimeout(() => openCompleteSetup(item.id), 40);
                        }}
                        className="h-7 shrink-0 cursor-pointer whitespace-nowrap px-2.5 text-[11px] font-medium sm:h-8 sm:px-3 sm:text-xs"
                      >
                        Set up →
                      </Button>
                    </div>
                  ))
                ) : (
                  <p className="py-4 text-center text-xs text-muted-foreground sm:text-sm">
                    All basic setup steps have been completed!
                  </p>
                )}
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-6 shrink-0 rounded-full text-muted-foreground hover:text-foreground sm:size-7"
        aria-label="Dismiss setup banner"
        onClick={() => setDismissed(true)}
      >
        <X className="size-3.5" />
      </Button>
    </div>
  );
}

export function AppShell({ email, children }: { email: string; children: ReactNode }) {
  const whatsapp = useWhatsApp();
  const settings = useQuery(agentSettingsQuery());
  const navigate = useNavigate();
  const location = useRouterState({ select: (state) => state.location });
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountInitial = email.trim().charAt(0).toUpperCase() || "A";
  const knowledge = settings.data?.knowledge;
  const offeringMode = knowledge ? resolveOfferingMode(knowledge) : "products";
  const isServices = offeringMode === "services";
  const businessLabel = knowledge?.businessName?.trim() || "";
  const status = whatsapp.phase === "ready" ? (whatsapp.snapshot?.status ?? null) : null;
  const label = statusText(whatsapp.phase, status ? STATUS_LABELS[status] : null);
  const phone = status === "connected" ? whatsapp.snapshot?.phoneNumber : null;
  const canStartConnection =
    whatsapp.phase === "ready" &&
    (status === "not_connected" || status === "disconnected" || status === "auth_expired");
  const activeChatId =
    location.pathname === "/inbox" &&
    typeof (location.search as Record<string, unknown>)["chat"] === "string"
      ? String((location.search as Record<string, unknown>)["chat"])
      : null;
  const threadOpen = Boolean(activeChatId);
  const onConnectScreen =
    location.pathname === "/inbox" && status !== "connected" && status !== "reconnecting";

  const getAdminStatusFn = useServerFn(getSysOpsAdminStatus);
  const adminQuery = useQuery({
    queryKey: ["sys-ops-admin-status", email],
    queryFn: () => getAdminStatusFn(),
    staleTime: 60_000,
  });
  const isAdmin = Boolean(adminQuery.data?.admin);

  useEffect(() => {
    if (activeChatId) {
      setCollapsed(true);
    }
  }, [activeChatId]);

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
    <div className="flex h-dvh w-full flex-col overflow-x-clip bg-background md:flex-row">
      {/* Phone: keep the conversation header as the top bar when a thread is open. */}
      {!threadOpen && (
        <header className="relative z-20 flex shrink-0 items-center justify-between gap-3 border-b border-border bg-sidebar px-3 py-2 md:hidden">
          <Link to="/inbox" className="flex min-w-0 items-center gap-2">
            <LogoMark className="size-6 shrink-0" />
            <span className="truncate text-xs font-medium text-foreground">Relay</span>
          </Link>
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Open menu"
                className="rounded-full"
              >
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="flex h-dvh w-[min(86vw,22rem)] flex-col gap-0 overflow-hidden bg-sidebar p-0"
            >
              <SheetHeader className="shrink-0 px-4 pb-0 pt-6 text-left">
                <SheetTitle>
                  <Logo />
                </SheetTitle>
                <SheetDescription className="sr-only">
                  {businessLabel || "WhatsApp line"} — {phone ? `+${phone}` : label}
                </SheetDescription>
              </SheetHeader>
              <nav
                className="sidebar-scroll mt-3 flex min-h-0 flex-1 flex-col gap-1 overflow-y-scroll overscroll-contain px-4 pb-4 pt-2"
                aria-label="Mobile navigation"
              >
                <SheetClose asChild>
                  <Link to="/inbox" className={NAV_LINK}>
                    <MessagesSquare className="size-4" /> Conversations
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link to="/commerce" className={NAV_LINK}>
                    <Building2 className="size-4" /> Business
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link to="/agent" className={NAV_LINK}>
                    <Sprout className="size-4" /> AI agent
                  </Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link to="/developers" className={NAV_LINK}>
                    <Code2 className="size-4" /> Developers
                  </Link>
                </SheetClose>
                {canStartConnection && (
                  <Button size="sm" className="mt-4 w-full rounded-full" onClick={startConnection}>
                    <Plus /> Connect WhatsApp
                  </Button>
                )}
              </nav>
              <div className="shrink-0 border-t border-sidebar-border px-3 pb-4 pt-3">
                <button
                  type="button"
                  aria-expanded={accountOpen}
                  onClick={() => setAccountOpen((open) => !open)}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-full px-2 py-1.5 text-left transition-colors hover:bg-sidebar-accent/60"
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-full border border-sidebar-border bg-background text-[11px] font-semibold text-foreground">
                    {accountInitial}
                  </span>
                  <span
                    className="min-w-0 flex-1 truncate text-xs font-medium text-foreground"
                    title={email}
                  >
                    {email}
                  </span>
                  <ChevronDown
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                      accountOpen && "rotate-180",
                    )}
                  />
                </button>
                {accountOpen && (
                  <div className="mt-1.5 flex flex-col gap-0.5 pl-1">
                    <SheetClose asChild>
                      <Link
                        to="/settings"
                        className="flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground"
                      >
                        <Settings className="size-4 shrink-0" />
                        <span>Settings</span>
                      </Link>
                    </SheetClose>
                    {isAdmin && (
                      <SheetClose asChild>
                        <Link
                          to="/sys-ops-console-9m2p7x"
                          className="flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground"
                        >
                          <Server className="size-4 shrink-0" />
                          <span>System console</span>
                        </Link>
                      </SheetClose>
                    )}
                    <SheetClose asChild>
                      <Link
                        to="/feedback"
                        className="flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground"
                      >
                        <MessageSquarePlus className="size-4 shrink-0" />
                        <span>Provide feedback</span>
                      </Link>
                    </SheetClose>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-0.5 w-full justify-start gap-2.5 rounded-full px-3 text-sm font-normal text-muted-foreground hover:text-foreground"
                      onClick={signOut}
                    >
                      <LogOut className="size-4 shrink-0" /> Sign out
                    </Button>
                  </div>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </header>
      )}

      {/* Desktop: sidebar */}
      <aside
        className={`paper hidden shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar py-5 transition-[width] duration-200 md:flex ${collapsed ? "w-[4.25rem] px-2" : "w-60 px-3"}`}
      >
        <div
          className={`flex shrink-0 ${collapsed ? "flex-col items-center gap-3" : "items-center justify-between gap-2 px-1"}`}
        >
          {collapsed ? (
            <Link
              to="/inbox"
              aria-label="relay home"
              title="relay"
              className="grid size-9 place-items-center rounded-lg transition-colors hover:bg-sidebar-accent/60"
            >
              <LogoMark className="size-6" />
            </Link>
          ) : (
            <Logo />
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="size-9 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
            onClick={() => setCollapsed((value) => !value)}
          >
            <PanelLeft className="size-4" />
          </Button>
        </div>

        <QuickSwitcher collapsed={collapsed} isServices={isServices} />

        <nav
          className={`flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden pb-2 ${collapsed ? "mt-4 items-center" : "sidebar-scroll mt-3 pr-0.5"}`}
        >
          <Link
            to="/inbox"
            aria-label="Conversations"
            title={collapsed ? "Conversations" : undefined}
            className={`${NAV_LINK} ${collapsed ? "size-10 justify-center p-0" : ""}`}
          >
            <MessagesSquare className="size-4 shrink-0" />
            <span className={collapsed ? "hidden" : "truncate"}>Conversations</span>
          </Link>
          <Link
            to="/commerce"
            aria-label="Business"
            title={collapsed ? "Business" : undefined}
            className={`${NAV_LINK} ${collapsed ? "size-10 justify-center p-0" : ""}`}
          >
            <Building2 className="size-4 shrink-0" />
            <span className={collapsed ? "hidden" : "truncate"}>Business</span>
          </Link>
          <Link
            to="/agent"
            aria-label="AI agent"
            title={collapsed ? "AI agent" : undefined}
            className={`${NAV_LINK} ${collapsed ? "size-10 justify-center p-0" : ""}`}
          >
            <Sprout className="size-4 shrink-0" />
            <span className={collapsed ? "hidden" : "truncate"}>AI agent</span>
          </Link>
          <Link
            to="/developers"
            aria-label="Developers"
            title={collapsed ? "Developers" : undefined}
            className={`${NAV_LINK} ${collapsed ? "size-10 justify-center p-0" : ""}`}
          >
            <Code2 className="size-4 shrink-0" />
            <span className={collapsed ? "hidden" : "truncate"}>Developers</span>
          </Link>
        </nav>

        <div
          className={`mt-auto shrink-0 border-t border-sidebar-border pt-3 ${collapsed ? "flex flex-col items-center" : ""}`}
        >
          {collapsed ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account menu"
                  title={email}
                  className="grid size-10 cursor-pointer place-items-center rounded-full border border-sidebar-border bg-background text-xs font-semibold text-foreground transition-colors hover:border-foreground/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {accountInitial}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="right" align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <p className="truncate text-xs font-medium text-foreground">{email}</p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/settings" className="cursor-pointer">
                    <Settings className="size-4" />
                    <span>Settings</span>
                  </Link>
                </DropdownMenuItem>
                {isAdmin && (
                  <DropdownMenuItem asChild>
                    <Link to="/sys-ops-console-9m2p7x" className="cursor-pointer">
                      <Server className="size-4" />
                      <span>System console</span>
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                  <Link to="/feedback" className="cursor-pointer">
                    <MessageSquarePlus className="size-4" />
                    <span>Provide feedback</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()} className="cursor-pointer">
                  <LogOut className="size-4" />
                  <span>Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <button
                type="button"
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen((open) => !open)}
                className="flex w-full cursor-pointer items-center gap-2.5 rounded-full px-2 py-1.5 text-left transition-colors hover:bg-sidebar-accent/60"
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-full border border-sidebar-border bg-background text-[11px] font-semibold text-foreground">
                  {accountInitial}
                </span>
                <span
                  className="min-w-0 flex-1 truncate text-xs font-medium text-foreground"
                  title={email}
                >
                  {email}
                </span>
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                    accountOpen && "rotate-180",
                  )}
                />
              </button>
              {accountOpen && (
                <div className="mt-1.5 flex flex-col gap-0.5">
                  <Link
                    to="/settings"
                    className="flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground"
                  >
                    <Settings className="size-4 shrink-0" />
                    <span className="truncate">Settings</span>
                  </Link>
                  {isAdmin && (
                    <Link
                      to="/sys-ops-console-9m2p7x"
                      className="flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground"
                    >
                      <Server className="size-4 shrink-0" />
                      <span className="truncate">System console</span>
                    </Link>
                  )}
                  <Link
                    to="/feedback"
                    className="flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground"
                  >
                    <MessageSquarePlus className="size-4 shrink-0" />
                    <span className="truncate">Provide feedback</span>
                  </Link>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-0.5 w-full justify-start gap-2.5 rounded-full px-3 text-sm font-normal text-muted-foreground hover:text-foreground"
                    onClick={signOut}
                  >
                    <LogOut className="size-4 shrink-0" />
                    <span>Sign out</span>
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        {!onConnectScreen && (
          <WhatsAppTopBar
            businessLabel={businessLabel}
            status={status}
            label={label}
            phone={phone}
            canStartConnection={canStartConnection}
            onConnect={startConnection}
            className={threadOpen ? "hidden md:flex" : undefined}
          />
        )}
        <SetupBanner />
        {children}
      </main>
    </div>
  );
}
