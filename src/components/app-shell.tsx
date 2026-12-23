import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  Briefcase,
  Building2,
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
  Store,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Logo, LogoMark } from "@/components/logo";
import { useOnboarding } from "@/components/onboarding/onboarding-context";
import { StatusDot } from "@/components/status-dot";
import { Button } from "@/components/ui/button";
import { getSysOpsAdminStatus } from "@/lib/developer/portal.functions";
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
  "flex items-center gap-3 rounded-full px-3.5 py-2 text-sm text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:font-medium data-[status=active]:text-sidebar-accent-foreground";

function statusText(phase: ReturnType<typeof useWhatsApp>["phase"], label: string | null): string {
  if (phase === "unconfigured") return "Link service not set up";
  if (phase === "rejected") return "Link service refused this app";
  if (phase === "unreachable") return "Link service unreachable";
  return label ?? "Checking…";
}

function WorkspaceHeader({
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
    <div className={cn("border-b border-sidebar-border pb-4", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <p
          className="min-w-0 truncate text-[13.5px] font-semibold tracking-[-0.015em] text-foreground"
          title={displayTitle}
        >
          {displayTitle}
        </p>
        {isConnected && (
          <span className="inline-flex shrink-0 items-center gap-1.5 text-[11.5px] text-muted-foreground">
            <StatusDot status={status} className="size-1.5" />
            <span>{label}</span>
          </span>
        )}
      </div>

      {isConnected ? (
        phone ? (
          <p className="mt-1 truncate text-xs tabular-nums text-muted-foreground">+{phone}</p>
        ) : null
      ) : (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <StatusDot status={status} className="size-1.5" />
          <span className="truncate">{label}</span>
        </p>
      )}

      {canStartConnection && (
        <Button size="sm" className="mt-3 h-8 w-full rounded-full text-xs" onClick={onConnect}>
          <Plus className="size-3.5" /> Connect WhatsApp
        </Button>
      )}
    </div>
  );
}

function SetupBanner() {
  const settings = useQuery(agentSettingsQuery());
  const { openOnboarding } = useOnboarding();
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(false);
  const data = settings.data;
  if (!data || dismissed) return null;

  const k = data.knowledge;
  const isBusinessNamePending = !k.businessName.trim();
  const isCategoryPending = !k.category.trim();
  const isDescriptionPending = !k.business.trim();
  const hasProducts =
    k.productsStructured.some((item) => Boolean(item.name.trim())) || Boolean(k.products.trim());
  const hasServices =
    k.servicesStructured.some((item) => Boolean(item.name.trim())) || Boolean(k.services.trim());
  const isCatalogPending = !hasProducts && !hasServices;
  const hasFaqsOrPolicies =
    Boolean(k.faq.trim()) ||
    Boolean(k.policies.trim()) ||
    k.faqEntries.some((item) => Boolean(item.question.trim() || item.answer.trim())) ||
    k.policyEntries.some((item) => Boolean(item.trim()));
  const isRulesPending = !hasFaqsOrPolicies;
  const isAgentIdentityPending = !data.personality.name.trim();

  const offeringMode = resolveOfferingMode(k);

  type PendingSection = {
    label: string;
    step: 1 | 2 | 3 | 4 | null;
    to: "/business" | "/commerce" | "/agent";
  };

  const pendingCandidates: (PendingSection | null)[] = [
    isBusinessNamePending ? { label: "Business name", step: 1, to: "/business" } : null,
    isCategoryPending || isDescriptionPending
      ? { label: "Business category & description", step: 2, to: "/business" }
      : null,
    isCatalogPending
      ? {
          label: offeringMode === "services" ? "Services & availability" : "Products & delivery",
          step: 3,
          to: "/commerce",
        }
      : null,
    isRulesPending ? { label: "FAQs and policies", step: 4, to: "/business" } : null,
    isAgentIdentityPending ? { label: "Agent identity & persona", step: null, to: "/agent" } : null,
  ];
  const pending = pendingCandidates.filter((item): item is PendingSection => item !== null);

  if (pending.length === 0) return null;

  const firstPending = pending[0]!;

  const handleStartSetup = () => {
    if (typeof firstPending.step === "number") {
      openOnboarding(firstPending.step);
    } else {
      void navigate({ to: firstPending.to });
    }
  };

  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-primary/20 bg-white px-3 py-2.5 text-sm shadow-sm sm:gap-3 sm:px-6">
      <p className="min-w-0 flex-1 truncate text-foreground">
        Complete your setup so your agent has the right identity and business answers.
      </p>
      <Button
        type="button"
        size="sm"
        onClick={handleStartSetup}
        className="shrink-0 bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer"
      >
        Start guided setup
      </Button>
      <Dialog>
        <DialogTrigger asChild>
          <Button size="sm" variant="outline" className="hidden shrink-0 bg-white sm:inline-flex">
            Checklist
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Finish your setup</DialogTitle>
            <DialogDescription>
              Choose a pending section. You can jump directly into that step in guided setup or view
              its page.
            </DialogDescription>
          </DialogHeader>
          <div className="divide-y divide-border border-y border-border">
            {pending.length > 0 ? (
              pending.map((item) => (
                <div key={item.label} className="flex items-center justify-between py-3 gap-2">
                  <span className="text-sm font-medium text-foreground">{item.label}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {typeof item.step === "number" && (
                      <DialogClose asChild>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openOnboarding(item.step!)}
                          className="h-8 text-xs font-medium cursor-pointer"
                        >
                          Step {item.step} →
                        </Button>
                      </DialogClose>
                    )}
                    <DialogClose asChild>
                      <Link
                        to={item.to}
                        className="inline-flex h-8 items-center rounded-lg border border-input bg-white px-2.5 text-xs font-medium text-foreground hover:bg-secondary/50"
                      >
                        Open page →
                      </Link>
                    </DialogClose>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-4 text-center text-sm text-muted-foreground">
                All basic setup steps have been completed!
              </p>
            )}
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
        <X className="size-4" />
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
  const knowledge = settings.data?.knowledge;
  const offeringMode = knowledge ? resolveOfferingMode(knowledge) : "products";
  const isServices = offeringMode === "services";
  const catalogLabel = isServices ? "Services & bookings" : "Products & orders";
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
                <WorkspaceHeader
                  businessLabel={businessLabel}
                  status={status}
                  label={label}
                  phone={phone}
                  canStartConnection={false}
                  onConnect={startConnection}
                  className="mt-4"
                />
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
                    {isServices ? <Briefcase className="size-4" /> : <Store className="size-4" />}
                    <span>{catalogLabel}</span>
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
                {isAdmin && (
                  <SheetClose asChild>
                    <Link to="/sys-ops-console-9m2p7x" className={NAV_LINK}>
                      <Server className="size-4" /> System console
                    </Link>
                  </SheetClose>
                )}
                {canStartConnection && (
                  <Button size="sm" className="mt-4 w-full rounded-full" onClick={startConnection}>
                    <Plus /> Connect WhatsApp
                  </Button>
                )}
              </nav>
              <div className="shrink-0 border-t border-sidebar-border px-4 pb-5 pt-4">
                <p className="truncate px-2 text-xs text-muted-foreground" title={email}>
                  {email}
                </p>
                <SheetClose asChild>
                  <Link
                    to="/feedback"
                    className="mt-2 flex w-full items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground"
                  >
                    <MessageSquarePlus className="size-4 shrink-0" />
                    <span>Provide feedback</span>
                  </Link>
                </SheetClose>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-1 w-full justify-start rounded-full"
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
        className={`paper hidden shrink-0 flex-col overflow-hidden border-r border-sidebar-border bg-sidebar py-5 transition-[width] duration-200 md:flex ${collapsed ? "w-[4.25rem] px-2" : "w-60 px-3"}`}
      >
        <div
          className={`flex ${collapsed ? "flex-col items-center gap-3" : "items-center justify-between gap-2 px-1"}`}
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

        {!collapsed && (
          <WorkspaceHeader
            businessLabel={businessLabel}
            status={status}
            label={label}
            phone={phone}
            canStartConnection={canStartConnection}
            onConnect={startConnection}
            className="mx-3 mt-5"
          />
        )}

        <nav className={`flex flex-col gap-1 ${collapsed ? "mt-6 items-center" : "mt-4"}`}>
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
            aria-label={catalogLabel}
            title={collapsed ? catalogLabel : undefined}
            className={`${NAV_LINK} ${collapsed ? "size-10 justify-center p-0" : ""}`}
          >
            {isServices ? (
              <Briefcase className="size-4 shrink-0" />
            ) : (
              <Store className="size-4 shrink-0" />
            )}
            <span className={collapsed ? "hidden" : "truncate"}>{catalogLabel}</span>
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
            to="/business"
            aria-label="Business"
            title={collapsed ? "Business" : undefined}
            className={`${NAV_LINK} ${collapsed ? "size-10 justify-center p-0" : ""}`}
          >
            <Building2 className="size-4 shrink-0" />
            <span className={collapsed ? "hidden" : "truncate"}>Business</span>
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
          <Link
            to="/settings"
            aria-label="Settings"
            title={collapsed ? "Settings" : undefined}
            className={`${NAV_LINK} ${collapsed ? "size-10 justify-center p-0" : ""}`}
          >
            <Settings className="size-4 shrink-0" />
            <span className={collapsed ? "hidden" : "truncate"}>Settings</span>
          </Link>
          {isAdmin && (
            <Link
              to="/sys-ops-console-9m2p7x"
              aria-label="System console"
              title={collapsed ? "System console" : undefined}
              className={`${NAV_LINK} ${collapsed ? "size-10 justify-center p-0" : ""}`}
            >
              <Server className="size-4 shrink-0" />
              <span className={collapsed ? "hidden" : "truncate"}>System console</span>
            </Link>
          )}
        </nav>

        <div
          className={`mt-auto border-t border-sidebar-border pt-3 ${collapsed ? "flex flex-col items-center gap-1" : ""}`}
        >
          {!collapsed && (
            <p className="truncate px-2 text-xs text-muted-foreground" title={email}>
              {email}
            </p>
          )}
          <Link
            to="/feedback"
            aria-label="Provide feedback"
            title={collapsed ? "Provide feedback" : undefined}
            className={
              collapsed
                ? "grid size-10 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground"
                : "mt-1.5 flex w-full items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground"
            }
          >
            <MessageSquarePlus className="size-4 shrink-0" />
            {!collapsed && <span className="truncate">Provide feedback</span>}
          </Link>
          <Button
            variant="ghost"
            size={collapsed ? "icon" : "sm"}
            aria-label="Sign out"
            title={collapsed ? `Sign out (${email})` : undefined}
            className={
              collapsed
                ? "size-10 rounded-full text-muted-foreground hover:text-foreground"
                : "mt-0.5 w-full justify-start rounded-full"
            }
            onClick={signOut}
          >
            <LogOut className="size-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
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
