import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useRouteContext } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  Bot,
  Info,
  Loader2,
  LogOut,
  Menu,
  MessageCircle,
  PanelLeft,
  ShieldCheck,
  SlidersHorizontal,
  Sprout,
  UserRound,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { AgentPlayground } from "@/components/agent/agent-playground";
import {
  AssistantSection,
  ModeSection,
  PLAIN_MODES,
} from "@/components/agent/mode-identity-sections";
import { HandoverSection, PermissionsSection } from "@/components/agent/operations-sections";
import { SectionInfoDialog } from "@/components/agent/section-info-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useSignOut } from "@/hooks/use-sign-out";
import { saveAgentSettings } from "@/lib/agent/functions";
import { AGENT_SETTINGS_KEY, agentSettingsQuery } from "@/lib/agent/queries";
import type { AgentSettings } from "@/lib/agent/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/agent")({
  head: () => ({
    meta: [
      { title: "AI Agent — Relay" },
      {
        name: "description",
        content: "Choose how your AI assistant replies, sounds, and hands over chats.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => ({
    settings: await context.queryClient.ensureQueryData(agentSettingsQuery()),
  }),
  component: AgentDashboardPage,
});

const SECTIONS = [
  { id: "mode", label: "Reply mode", note: "How much it handles alone", icon: Bot },
  { id: "assistant", label: "Assistant", note: "Name, greeting & tone", icon: UserRound },
  {
    id: "permissions",
    label: "What it can do",
    note: "Automatic vs needs your approval",
    icon: SlidersHorizontal,
  },
  {
    id: "handover",
    label: "Handover & follow-ups",
    note: "When a person steps in & reminders",
    icon: ShieldCheck,
  },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

const NAV_ITEM_CLASS =
  "flex w-full shrink-0 cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors";

function mergeSectionFromSource(
  target: AgentSettings,
  source: AgentSettings,
  section: SectionId,
): AgentSettings {
  switch (section) {
    case "mode":
      return { ...target, mode: source.mode };
    case "assistant":
      return {
        ...target,
        personality: source.personality,
        greeting: source.greeting,
      };
    case "permissions":
      return { ...target, permissions: source.permissions };
    case "handover":
      return {
        ...target,
        escalation: source.escalation,
        assignment: source.assignment,
        followUp: source.followUp,
      };
  }
}

function isSectionDirty(
  section: SectionId,
  draft: AgentSettings,
  baseline: AgentSettings,
): boolean {
  return (
    JSON.stringify(mergeSectionFromSource(baseline, draft, section)) !== JSON.stringify(baseline)
  );
}

function AgentDashboardPage() {
  const loaderData = Route.useLoaderData();
  const { user } = useRouteContext({ from: "/_authenticated" });
  const signOut = useSignOut();
  const queryClient = useQueryClient();
  const cached = useQuery(agentSettingsQuery());
  const save = useServerFn(saveAgentSettings);

  const baseline = cached.data ?? loaderData.settings;
  const [draft, setDraft] = useState<AgentSettings>(baseline);
  const [saving, setSaving] = useState(false);
  const [editingBySection, setEditingBySection] = useState<Partial<Record<SectionId, boolean>>>({});
  const editingBySectionRef = useRef(editingBySection);
  editingBySectionRef.current = editingBySection;
  const [active, setActive] = useState<SectionId>("mode");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [testOpen, setTestOpen] = useState(false);

  useEffect(() => {
    if (!cached.data) return;
    setDraft((current) => {
      let next = cached.data!;
      for (const sec of SECTIONS) {
        if (editingBySectionRef.current[sec.id]) {
          next = mergeSectionFromSource(next, current, sec.id);
        }
      }
      return next;
    });
  }, [cached.data]);

  const isEditing = Boolean(editingBySection[active]);

  const sectionDirty = useMemo(
    () => isSectionDirty(active, draft, baseline),
    [active, baseline, draft],
  );

  const update = <K extends keyof AgentSettings>(key: K, patch: Partial<AgentSettings[K]>) =>
    setDraft(
      (current) =>
        ({ ...current, [key]: { ...(current[key] as object), ...patch } }) as AgentSettings,
    );

  const startEditing = (section: SectionId) => {
    setEditingBySection((prev) => ({ ...prev, [section]: true }));
  };

  const onSaveSection = async (section: SectionId) => {
    setSaving(true);
    const mergedPayload = mergeSectionFromSource(baseline, draft, section);
    const { assignmentCursor: _cursor, ...rest } = mergedPayload;
    void _cursor;
    const result = await save({ data: rest });
    setSaving(false);
    if (!result.ok) {
      toast.error(
        result.error.startsWith("[")
          ? "Some values are not valid. Please check the form."
          : result.error,
      );
      return;
    }
    toast.success("Your AI assistant settings are saved.");
    setEditingBySection((prev) => ({ ...prev, [section]: false }));
    await queryClient.invalidateQueries({ queryKey: AGENT_SETTINGS_KEY });
  };

  const onDiscardSection = (section: SectionId) => {
    setDraft((current) => mergeSectionFromSource(current, baseline, section));
    setEditingBySection((prev) => ({ ...prev, [section]: false }));
  };

  const modeInfo = PLAIN_MODES[draft.mode] ?? PLAIN_MODES.hybrid;
  const activeSection = SECTIONS.find((s) => s.id === active) ?? SECTIONS[0];

  const hasAssistantSetup = Boolean(
    draft.personality.name.trim() ||
    draft.personality.role.trim() ||
    draft.personality.persona.trim(),
  );

  const sectionActionLabel = (): string => {
    switch (active) {
      case "mode":
        return "Change mode";
      case "assistant":
        return hasAssistantSetup ? "Edit" : "Set up";
      case "permissions":
        return "Change rules";
      case "handover":
        return "Configure";
    }
  };

  return (
    <div className="flex h-dvh w-full flex-col overflow-x-clip bg-background md:flex-row">
      {/* Mobile Header */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-2.5 md:hidden">
        <div className="flex min-w-0 items-center gap-1.5">
          <Link
            to="/inbox"
            aria-label="Back to Relay Inbox"
            className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
          </Link>
          <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Sprout className="size-3.5" />
          </span>
          <span className="shrink-0 text-xs font-semibold text-foreground sm:text-sm">
            AI Agent
          </span>
          <span className="truncate text-[11px] text-muted-foreground sm:text-xs">
            · {activeSection.label}
          </span>
        </div>
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open AI agent menu"
              className="size-8 shrink-0"
            >
              <Menu className="size-4" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="sidebar-scroll flex h-dvh w-[min(82vw,18rem)] flex-col overflow-y-auto bg-card p-3.5"
          >
            <SheetHeader className="shrink-0 border-b border-border pb-4 text-left">
              <SheetTitle className="flex items-center gap-2 text-sm font-semibold">
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <Sprout className="size-4" />
                </span>
                <span>AI Agent</span>
              </SheetTitle>
              <SheetDescription className="text-xs">{modeInfo.label}</SheetDescription>
            </SheetHeader>

            <div className="mt-3 shrink-0">
              <SheetClose asChild>
                <Link
                  to="/inbox"
                  className="flex items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <ArrowLeft className="size-3.5" /> Back to Inbox
                </Link>
              </SheetClose>
            </div>

            <nav className="mt-4 flex flex-1 flex-col gap-1" aria-label="AI agent sections">
              {SECTIONS.map((item) => {
                const Icon = item.icon;
                const isSelected = active === item.id;
                return (
                  <SheetClose asChild key={item.id}>
                    <button
                      type="button"
                      onClick={() => setActive(item.id)}
                      className={cn(
                        NAV_ITEM_CLASS,
                        isSelected
                          ? "bg-primary font-semibold text-primary-foreground"
                          : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  </SheetClose>
                );
              })}
            </nav>

            <div className="mt-4 shrink-0 space-y-1 border-t border-border pt-3">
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
          "hidden shrink-0 flex-col overflow-hidden border-r border-border bg-card transition-[width] duration-200 md:flex",
          collapsed ? "w-[4rem]" : "w-60",
        )}
      >
        <div
          className={cn(
            "flex h-14 shrink-0 items-center border-b border-border px-3",
            collapsed ? "justify-center" : "justify-between gap-2",
          )}
        >
          <div className={cn("flex min-w-0 items-center gap-2.5", collapsed && "hidden")}>
            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Sprout className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-semibold leading-tight text-foreground">
                AI Agent
              </p>
              <p className="truncate text-[11px] leading-tight text-muted-foreground">
                {modeInfo.label}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
            onClick={() => setCollapsed((v) => !v)}
          >
            <PanelLeft className="size-4" />
          </Button>
        </div>

        <div className="shrink-0 px-2.5 pt-3">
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
          aria-label="AI agent sections"
          className={cn(
            "mt-4 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden px-2.5 pb-3",
            !collapsed && "sidebar-scroll",
          )}
        >
          {SECTIONS.map((item) => {
            const Icon = item.icon;
            const isSelected = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isSelected ? "page" : undefined}
                title={collapsed ? item.label : undefined}
                onClick={() => setActive(item.id)}
                className={cn(
                  NAV_ITEM_CLASS,
                  collapsed && "justify-center px-0",
                  isSelected
                    ? "bg-primary font-semibold text-primary-foreground"
                    : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" />
                <span className={cn("truncate", collapsed && "hidden")}>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="shrink-0 space-y-1 border-t border-border p-2.5">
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
        {cached.isError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <p className="text-sm text-muted-foreground">
              Your AI agent settings could not be loaded.
            </p>
            <Button variant="outline" size="sm" onClick={() => cached.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <>
            {/* Top Bar */}
            <header className="flex h-12 shrink-0 items-center justify-end gap-2 border-b border-border bg-background/95 px-4 backdrop-blur-sm sm:h-14 sm:px-6">
              <h1 className="sr-only">{activeSection.label}</h1>

              <div className="flex shrink-0 items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`About ${activeSection.label}`}
                  title={`About ${activeSection.label}`}
                  onClick={() => setInfoOpen(true)}
                  className="size-8 shrink-0 rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <Info className="size-4" />
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0 gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs"
                  onClick={() => setTestOpen(true)}
                >
                  <MessageCircle className="size-3.5" />
                  <span className="hidden sm:inline">Test chat</span>
                  <span className="sm:hidden">Test</span>
                </Button>

                {!isEditing ? (
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-medium"
                    onClick={() => startEditing(active)}
                  >
                    {sectionActionLabel()}
                  </Button>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 shrink-0 whitespace-nowrap rounded-md px-3 text-xs"
                      disabled={saving}
                      onClick={() => onDiscardSection(active)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 shrink-0 whitespace-nowrap rounded-md px-3.5 text-xs font-medium"
                      disabled={!sectionDirty || saving}
                      onClick={() => void onSaveSection(active)}
                    >
                      {saving && <Loader2 className="size-3.5 animate-spin" />}
                      <span className="hidden sm:inline">Save changes</span>
                      <span className="sm:hidden">Save</span>
                    </Button>
                  </>
                )}
              </div>
            </header>

            {/* Scrollable Workspace Body */}
            <div className="sidebar-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
              <div className="mx-auto w-full max-w-3xl px-4 py-5 sm:px-6 sm:py-7">
                <div className="pb-10">
                  <div className="w-full min-w-0 space-y-6">
                    {active === "mode" && (
                      <ModeSection
                        draft={draft}
                        disabled={!isEditing}
                        onSetMode={(mode) => setDraft((current) => ({ ...current, mode }))}
                      />
                    )}
                    {active === "assistant" && (
                      <AssistantSection draft={draft} disabled={!isEditing} update={update} />
                    )}
                    {active === "permissions" && (
                      <PermissionsSection
                        draft={draft}
                        disabled={!isEditing}
                        onSetPermissions={(permissions) =>
                          setDraft((current) => ({ ...current, permissions }))
                        }
                      />
                    )}
                    {active === "handover" && (
                      <HandoverSection draft={draft} disabled={!isEditing} update={update} />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Unsaved Changes Bar */}
            {isEditing && (sectionDirty || saving) && (
              <div className="shrink-0 border-t border-border bg-background/95 px-4 py-3 backdrop-blur-sm sm:px-6">
                <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                  <p className="min-w-0 truncate text-xs font-medium text-foreground sm:text-sm">
                    Unsaved changes in {activeSection.label}
                  </p>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-md px-3 text-xs"
                      disabled={saving}
                      onClick={() => onDiscardSection(active)}
                    >
                      Discard
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 rounded-md px-3.5 text-xs font-medium"
                      disabled={!sectionDirty || saving}
                      onClick={() => void onSaveSection(active)}
                    >
                      {saving && <Loader2 className="size-3.5 animate-spin" />}
                      Save changes
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <SectionInfoDialog
        open={infoOpen}
        onOpenChange={setInfoOpen}
        sectionId={activeSection.id}
        title={activeSection.label}
        subtitle={activeSection.note}
      />

      <Dialog open={testOpen} onOpenChange={setTestOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto p-5 sm:max-w-lg">
          <DialogHeader className="space-y-1 text-left">
            <DialogTitle className="text-base font-semibold">Test how your AI replies</DialogTitle>
            <DialogDescription className="text-xs">
              Try a sample customer message using your current settings. Nothing is sent to
              WhatsApp.
            </DialogDescription>
          </DialogHeader>
          <AgentPlayground draft={draft} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
