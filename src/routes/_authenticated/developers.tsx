import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Check,
  Code2,
  Copy,
  FileCode2,
  FlaskConical,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeft,
  Phone,
  Settings,
  ShieldCheck,
  Store,
  Terminal,
  Webhook,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { AiPromptsTab } from "@/components/developers/ai-prompts-tab";
import { ApiKeysTab } from "@/components/developers/api-keys-tab";
import { DocsTab } from "@/components/developers/docs-tab";
import { LogsTab } from "@/components/developers/logs-tab";
import { NumbersTab } from "@/components/developers/numbers-tab";
import { OtpTab } from "@/components/developers/otp-tab";
import { OverviewTab } from "@/components/developers/overview-tab";
import { SandboxTab } from "@/components/developers/sandbox-tab";
import { SettingsTab } from "@/components/developers/settings-tab";
import { UsageTab } from "@/components/developers/usage-tab";
import { WebhooksTab } from "@/components/developers/webhooks-tab";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useQuery } from "@tanstack/react-query";
import { useSignOut } from "@/hooks/use-sign-out";
import { getDeveloperSchemaSql, getSandboxConsole } from "@/lib/developer/portal.functions";
import type { DeveloperSection } from "@/lib/developer/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/developers")({
  head: () => ({
    meta: [
      { title: "Developers — Relay" },
      { name: "description", content: "Manage API keys, webhooks, logs, and documentation." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DevelopersPage,
});

const SECTIONS: { key: DeveloperSection; label: string; icon: typeof LayoutDashboard }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "keys", label: "API Keys", icon: KeyRound },
  { key: "numbers", label: "Connected Numbers", icon: Phone },
  { key: "sandbox", label: "Test Number", icon: FlaskConical },
  { key: "otp", label: "OTP & Verification", icon: ShieldCheck },
  { key: "docs", label: "API Documentation", icon: BookOpen },
  { key: "prompts", label: "AI Prompts", icon: Terminal },
  { key: "webhooks", label: "Webhooks", icon: Webhook },
  { key: "logs", label: "API Logs", icon: Activity },
  { key: "usage", label: "Usage & Limits", icon: BarChart3 },
  { key: "settings", label: "Settings", icon: Settings },
];

const NAV_ITEM_CLASS =
  "flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] font-medium transition-colors";

function DevelopersPage() {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const signOut = useSignOut();
  const [section, setSection] = useState<DeveloperSection>("overview");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [sqlText, setSqlText] = useState<string | null>(null);
  const [sqlLoading, setSqlLoading] = useState(false);
  const [sqlVisible, setSqlVisible] = useState(false);
  const [sqlCopied, setSqlCopied] = useState(false);

  const sandboxAdminQuery = useQuery({
    queryKey: ["dev-sandbox"],
    queryFn: () => getSandboxConsole(),
  });
  const isAdmin = Boolean(sandboxAdminQuery.data?.status.canManage);

  const loadSql = async (): Promise<string | null> => {
    if (!isAdmin) return null;
    if (sqlText) return sqlText;
    setSqlLoading(true);
    try {
      const res = await getDeveloperSchemaSql();
      if (!res.authorized || !res.sql) return null;
      setSqlText(res.sql);
      return res.sql;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not load SQL script.");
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
    toast.success("SQL copied. Paste and run it in your Supabase SQL Editor.");
    window.setTimeout(() => setSqlCopied(false), 1800);
  };

  const handleToggleSql = async () => {
    if (!sqlVisible && !sqlText) {
      await loadSql();
    }
    setSqlVisible((v) => !v);
  };

  const activeLabel = SECTIONS.find((s) => s.key === section)?.label ?? "Overview";

  return (
    <div className="flex h-dvh w-full flex-col overflow-x-clip bg-background md:flex-row">
      {/* Mobile header */}
      <header className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-2.5 md:hidden">
        <div className="flex min-w-0 items-center gap-1.5">
          <Link
            to="/inbox"
            aria-label="Back to Relay Inbox"
            className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <Code2 className="size-4 shrink-0 text-foreground" />
          <span className="shrink-0 text-xs font-semibold text-foreground sm:text-sm">
            Developers
          </span>
          <span className="truncate text-[11px] text-muted-foreground sm:text-xs">
            · {activeLabel}
          </span>
        </div>
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open developer menu"
              className="size-8 shrink-0"
            >
              <Menu className="size-4" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="sidebar-scroll flex w-[min(82vw,18rem)] flex-col overflow-y-auto bg-card p-3.5"
          >
            <SheetHeader className="border-b border-border pb-4 text-left">
              <SheetTitle className="flex items-center gap-2 text-sm font-semibold">
                <Code2 className="size-4" />
                <span>Developers</span>
                <span className="ml-auto rounded border border-border bg-secondary/40 px-1.5 py-0.5 font-mono text-[10px] font-normal text-muted-foreground">
                  API v1
                </span>
              </SheetTitle>
              <SheetDescription className="text-xs">
                WhatsApp Messaging API, keys, webhooks &amp; logs
              </SheetDescription>
            </SheetHeader>

            <div className="mt-3">
              <SheetClose asChild>
                <Link
                  to="/inbox"
                  className="flex items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <ArrowLeft className="size-3.5" /> Back to Inbox
                </Link>
              </SheetClose>
            </div>

            <nav className="mt-4 flex flex-1 flex-col gap-0.5" aria-label="Developer sections">
              {SECTIONS.map((item) => {
                const Icon = item.icon;
                const active = section === item.key;
                return (
                  <SheetClose asChild key={item.key}>
                    <button
                      type="button"
                      onClick={() => setSection(item.key)}
                      className={cn(
                        NAV_ITEM_CLASS,
                        active
                          ? "bg-foreground text-background"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  </SheetClose>
                );
              })}
            </nav>

            <div className="mt-4 space-y-1 border-t border-border pt-3">
              <SheetClose asChild>
                <Link
                  to="/commerce"
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <Store className="size-4 shrink-0" />
                  <span>Commerce</span>
                </Link>
              </SheetClose>
              <p className="truncate px-2 pt-1 text-xs text-muted-foreground" title={user.email}>
                {user.email}
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="mt-1 w-full justify-start text-xs text-muted-foreground hover:text-foreground"
                onClick={signOut}
              >
                <LogOut className="size-3.5" /> Sign out
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </header>

      {/* Standalone Desktop Sidebar */}
      <aside
        className={cn(
          "hidden shrink-0 flex-col border-r border-border bg-card transition-[width] duration-200 md:flex",
          collapsed ? "w-[4rem]" : "w-60",
        )}
      >
        <div
          className={cn(
            "flex items-center border-b border-border px-3 py-3.5",
            collapsed ? "justify-center" : "justify-between gap-2",
          )}
        >
          <div className={cn("flex min-w-0 items-center gap-2", collapsed && "hidden")}>
            <Code2 className="size-4 shrink-0 text-foreground" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight text-foreground">
                Developers
              </p>
              <p className="font-mono text-[10px] text-muted-foreground">API v1</p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
            onClick={() => setCollapsed((v) => !v)}
          >
            <PanelLeft className="size-4" />
          </Button>
        </div>

        <div className="px-2.5 pt-3">
          <Link
            to="/inbox"
            title="Back to Relay Inbox"
            className={cn(
              "flex items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              collapsed && "justify-center px-0",
            )}
          >
            <ArrowLeft className="size-3.5 shrink-0" />
            <span className={collapsed ? "hidden" : ""}>Back to Inbox</span>
          </Link>
        </div>

        <nav
          aria-label="Developer sections"
          className={cn(
            "mt-4 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden px-2.5 pb-2",
            !collapsed && "sidebar-scroll",
          )}
        >
          {SECTIONS.map((item) => {
            const Icon = item.icon;
            const active = section === item.key;
            return (
              <button
                key={item.key}
                type="button"
                title={collapsed ? item.label : undefined}
                onClick={() => setSection(item.key)}
                className={cn(
                  NAV_ITEM_CLASS,
                  collapsed && "justify-center px-0",
                  active
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span className={cn("truncate", collapsed && "hidden")}>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-border p-2.5">
          <Link
            to="/commerce"
            title={collapsed ? "Commerce" : undefined}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              collapsed && "justify-center px-0",
            )}
          >
            <Store className="size-4 shrink-0" />
            <span className={cn("truncate", collapsed && "hidden")}>Commerce</span>
          </Link>
          <p
            className={cn(
              "truncate px-2 pt-1 text-xs text-muted-foreground",
              collapsed && "hidden",
            )}
            title={user.email}
          >
            {user.email}
          </p>
          <Button
            variant="ghost"
            size="sm"
            title={collapsed ? "Sign out" : undefined}
            className={cn(
              "mt-1 w-full text-xs text-muted-foreground hover:text-foreground",
              collapsed ? "justify-center px-0" : "justify-start",
            )}
            onClick={signOut}
          >
            <LogOut className="size-3.5 shrink-0" />
            <span className={collapsed ? "hidden" : ""}>Sign out</span>
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 md:p-6">
          <div className="mx-auto w-full min-w-0 max-w-6xl">
            {schemaMissing && isAdmin && (
              <div className="mb-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-[11px] text-foreground sm:mb-5 sm:p-4 sm:text-xs">
                <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <p className="font-semibold">Admin notice: database tables incomplete</p>
                    <p className="mt-1 leading-relaxed text-muted-foreground">
                      One or more Developer Portal tables are missing in Supabase (only visible to
                      site admins). Run{" "}
                      <code className="rounded bg-background px-1.5 py-0.5 font-mono text-foreground">
                        supabase/developer_portal_schema.sql
                      </code>{" "}
                      in your Supabase SQL Editor, then refresh.
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-md px-3 text-xs"
                      asChild
                    >
                      <Link to="/admin">Admin Console</Link>
                    </Button>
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
                {sqlVisible && sqlText && (
                  <pre className="mt-3 max-h-72 overflow-auto rounded-md border border-border bg-zinc-950 p-3 font-mono text-[10.5px] leading-relaxed text-zinc-100">
                    {sqlText}
                  </pre>
                )}
              </div>
            )}

            {schemaMissing && !isAdmin && (
              <div className="mb-4 rounded-lg border border-border bg-secondary/40 px-3.5 py-2.5 text-[11.5px] text-muted-foreground sm:mb-5">
                Some developer portal tables are currently being initialized by the site
                administrator. API documentation, AI prompts, and inline OTP tools remain available.
              </div>
            )}

            {section === "overview" && (
              <OverviewTab onNavigate={setSection} onSchemaMissing={setSchemaMissing} />
            )}
            {section === "keys" && (
              <ApiKeysTab schemaReady={!schemaMissing} onSchemaMissing={setSchemaMissing} />
            )}
            {section === "numbers" && <NumbersTab onNavigate={setSection} />}
            {section === "sandbox" && (
              <SandboxTab onNavigate={setSection} onSchemaMissing={setSchemaMissing} />
            )}
            {section === "otp" && <OtpTab onNavigate={setSection} />}
            {section === "docs" && <DocsTab />}
            {section === "prompts" && <AiPromptsTab />}
            {section === "webhooks" && (
              <WebhooksTab schemaReady={!schemaMissing} onSchemaMissing={setSchemaMissing} />
            )}
            {section === "logs" && <LogsTab />}
            {section === "usage" && <UsageTab />}
            {section === "settings" && <SettingsTab schemaReady={!schemaMissing} />}
          </div>
        </div>
      </main>
    </div>
  );
}
