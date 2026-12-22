import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowUpRight,
  BellRing,
  Bot,
  Check,
  Clock3,
  Loader2,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { saveAgentSettings } from "@/lib/agent/functions";
import { AGENT_SETTINGS_KEY, agentSettingsQuery } from "@/lib/agent/queries";
import {
  ACTIONS,
  DEFAULT_SETTINGS,
  MODES,
  PERMISSION_INFO,
  PERMISSION_LEVELS,
  TONES,
  TONE_INFO,
  type AgentSettings,
  type PermissionLevel,
  type TeamMember,
  type Tone,
} from "@/lib/agent/types";
import { browserTimeZone } from "@/lib/agent/working-hours";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/agent")({
  head: () => ({
    meta: [
      { title: "AI agent — relay" },
      {
        name: "description",
        content: "Choose how your AI agent works, what it knows and what it may do.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context }) => ({
    settings: await context.queryClient.ensureQueryData(agentSettingsQuery()),
  }),
  component: AgentPage,
});

const SECTIONS = [
  { id: "mode", label: "Mode", note: "When it replies alone", icon: Bot },
  { id: "identity", label: "Identity", note: "Name, role & greeting", icon: UserRound },
  { id: "personality", label: "Voice", note: "Tone, style & sign-off", icon: MessageCircle },
  { id: "hours", label: "Hours", note: "Schedule & after-hours", icon: Clock3 },
  { id: "escalation", label: "Handover", note: "When a person steps in", icon: ShieldCheck },
  { id: "assignment", label: "Team", note: "Who receives handovers", icon: Users },
  { id: "follow-ups", label: "Follow-ups", note: "Quiet-chat nudges", icon: BellRing },
  { id: "permissions", label: "Guardrails", note: "What it may do", icon: SlidersHorizontal },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const TIME_ZONES: string[] = (() => {
  try {
    const zones = (
      Intl as unknown as { supportedValuesOf?: (key: string) => string[] }
    ).supportedValuesOf?.("timeZone");
    return zones ?? [];
  } catch {
    return [];
  }
})();

function SectionBlock({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-5">
      <div className="flex flex-col justify-between gap-2 border-b border-border pb-3.5 sm:flex-row sm:items-end sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
            {title}
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {description}
          </p>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <Label htmlFor={htmlFor} className="text-xs font-medium text-foreground sm:text-[13px]">
          {label}
        </Label>
        {hint && (
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{hint}</span>
        )}
      </div>
      {children}
    </div>
  );
}

function Counter({
  value,
  min = 1,
  max,
  onChange,
  label,
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (next: number) => void;
  label: string;
}) {
  return (
    <div
      className="inline-flex h-9 items-center rounded-md border border-input bg-background"
      role="group"
      aria-label={label}
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 rounded-l-md rounded-r-none text-muted-foreground hover:text-foreground"
        aria-label={`Decrease ${label}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus className="size-3.5" />
      </Button>
      <span className="min-w-10 border-x border-border px-2 text-center font-mono text-xs font-medium tabular-nums text-foreground sm:text-sm">
        {value}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-8 rounded-l-none rounded-r-md text-muted-foreground hover:text-foreground"
        aria-label={`Increase ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="size-3.5" />
      </Button>
    </div>
  );
}

function AgentPage() {
  const loaderData = Route.useLoaderData();
  const queryClient = useQueryClient();
  const cached = useQuery(agentSettingsQuery());
  const save = useServerFn(saveAgentSettings);

  const baseline = cached.data ?? loaderData.settings;
  const [draft, setDraft] = useState<AgentSettings>(baseline);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [active, setActive] = useState<SectionId>("mode");

  const mobileTabListRef = useRef<HTMLDivElement | null>(null);
  const mobileTabRefs = useRef<Partial<Record<SectionId, HTMLButtonElement | null>>>({});

  // Sync draft when cached settings refresh from server.
  useEffect(() => {
    if (cached.data) setDraft(cached.data);
  }, [cached.data]);

  // Smoothly auto-scroll the mobile section tab bar to center the active tab.
  useEffect(() => {
    const container = mobileTabListRef.current;
    const tab = mobileTabRefs.current[active];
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
  }, [active]);

  const dirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(baseline),
    [draft, baseline],
  );

  const update = <K extends keyof AgentSettings>(key: K, patch: Partial<AgentSettings[K]>) =>
    setDraft(
      (current) =>
        ({ ...current, [key]: { ...(current[key] as object), ...patch } }) as AgentSettings,
    );

  const onSave = async () => {
    setSaving(true);
    const { assignmentCursor: _cursor, ...rest } = draft;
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
    toast.success("Your AI agent is updated.");
    await queryClient.invalidateQueries({ queryKey: AGENT_SETTINGS_KEY });
    setEditing(false);
  };

  const onDiscard = () => {
    setDraft(baseline);
    setEditing(false);
  };

  const addMember = () =>
    update("assignment", {
      members: [...draft.assignment.members, { id: crypto.randomUUID(), name: "", contact: "" }],
    });

  const editMember = (id: string, patch: Partial<TeamMember>) =>
    update("assignment", {
      members: draft.assignment.members.map((member) =>
        member.id === id ? { ...member, ...patch } : member,
      ),
    });

  const removeMember = (id: string) =>
    update("assignment", {
      members: draft.assignment.members.filter((member) => member.id !== id),
    });

  if (cached.isError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-sm text-muted-foreground">Your AI agent settings could not be loaded.</p>
        <Button variant="outline" size="sm" onClick={() => cached.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const modeInfo = MODES.find((mode) => mode.key === draft.mode) ?? MODES[1]!;
  const allowedCount = ACTIONS.filter((a) => draft.permissions[a.key] === "allowed").length;
  const approvalCount = ACTIONS.filter((a) => draft.permissions[a.key] === "human_approval").length;
  const scheduleSummary = draft.workingHours.enabled
    ? `${draft.workingHours.start}–${draft.workingHours.end}`
    : "Always on";
  const scheduleNote = draft.workingHours.enabled
    ? `${draft.workingHours.days.length} day${draft.workingHours.days.length === 1 ? "" : "s"}/wk`
    : "No quiet hours";

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-background">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border bg-background/95 px-3 backdrop-blur-sm sm:h-14 sm:px-6">
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold text-foreground sm:text-base">AI agent</h1>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <Button
            asChild
            type="button"
            variant="outline"
            size="sm"
            className="hidden h-8 rounded-md px-3 text-xs sm:inline-flex"
          >
            <Link to="/business">
              Business profile <ArrowUpRight className="size-3.5" />
            </Link>
          </Button>
          {!editing ? (
            <Button
              type="button"
              size="sm"
              className="h-7.5 shrink-0 whitespace-nowrap rounded-md px-2.5 text-[11px] sm:h-8 sm:px-3.5 sm:text-xs"
              onClick={() => setEditing(true)}
            >
              <Pencil className="size-3.5" />
              Edit settings
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7.5 rounded-md px-2 text-[11px] sm:h-8 sm:px-2.5 sm:text-xs"
                disabled={saving}
                onClick={onDiscard}
              >
                <X className="size-3.5" />
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-7.5 shrink-0 whitespace-nowrap rounded-md px-2.5 text-[11px] sm:h-8 sm:px-3.5 sm:text-xs"
                disabled={!dirty || saving}
                onClick={() => void onSave()}
              >
                {saving && <Loader2 className="size-3.5 animate-spin" />}
                Save changes
              </Button>
            </>
          )}
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-6 sm:py-6">
        {/* Live Configuration Summary Strip */}
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          <button
            type="button"
            onClick={() => setActive("mode")}
            className={cn(
              "cursor-pointer rounded-lg border bg-card p-2.5 text-left transition-colors hover:bg-muted/40 sm:p-3.5",
              active === "mode" ? "border-foreground/30" : "border-border",
            )}
          >
            <p className="text-[11px] text-muted-foreground sm:text-xs">Mode</p>
            <p className="mt-0.5 truncate text-sm font-semibold text-foreground sm:mt-1 sm:text-base">
              {modeInfo.label}
            </p>
            <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground sm:text-xs">
              {modeInfo.tagline}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActive("personality")}
            className={cn(
              "cursor-pointer rounded-lg border bg-card p-2.5 text-left transition-colors hover:bg-muted/40 sm:p-3.5",
              active === "personality" || active === "identity"
                ? "border-foreground/30"
                : "border-border",
            )}
          >
            <p className="text-[11px] text-muted-foreground sm:text-xs">Voice & persona</p>
            <p className="mt-0.5 truncate text-sm font-semibold text-foreground sm:mt-1 sm:text-base">
              {TONE_INFO[draft.personality.tone].label}
            </p>
            <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground sm:text-xs">
              {draft.personality.name.trim() || "No name set"}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActive("hours")}
            className={cn(
              "cursor-pointer rounded-lg border bg-card p-2.5 text-left transition-colors hover:bg-muted/40 sm:p-3.5",
              active === "hours" ? "border-foreground/30" : "border-border",
            )}
          >
            <p className="text-[11px] text-muted-foreground sm:text-xs">Schedule</p>
            <p className="mt-0.5 truncate font-mono text-sm font-semibold tabular-nums text-foreground sm:mt-1 sm:text-base">
              {scheduleSummary}
            </p>
            <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground sm:text-xs">
              {scheduleNote}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActive("permissions")}
            className={cn(
              "cursor-pointer rounded-lg border bg-card p-2.5 text-left transition-colors hover:bg-muted/40 sm:p-3.5",
              active === "permissions" ? "border-foreground/30" : "border-border",
            )}
          >
            <p className="text-[11px] text-muted-foreground sm:text-xs">Guardrails</p>
            <p className="mt-0.5 truncate font-mono text-sm font-semibold tabular-nums text-foreground sm:mt-1 sm:text-base">
              {allowedCount} allowed
            </p>
            <p className="mt-0.5 truncate font-mono text-[10.5px] tabular-nums text-muted-foreground sm:text-xs">
              {approvalCount} need approval
            </p>
          </button>
        </div>

        {/* Mobile & Tablet Auto-Scrolling Segmented Tab Strip */}
        <nav aria-label="AI agent sections" className="mt-4 lg:hidden">
          <div
            ref={mobileTabListRef}
            role="tablist"
            className="flex w-full min-w-0 items-center gap-1 overflow-x-auto scroll-smooth rounded-md border border-border bg-muted/35 p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {SECTIONS.map((section) => {
              const Icon = section.icon;
              const isSelected = active === section.id;
              return (
                <button
                  key={section.id}
                  ref={(el) => {
                    mobileTabRefs.current[section.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActive(section.id)}
                  className={cn(
                    "inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded px-2.5 py-1.5 text-[11px] transition-colors sm:px-3 sm:text-xs",
                    isSelected
                      ? "bg-background font-medium text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                  <span>{section.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Main Workspace Split */}
        <div className="mt-4 grid min-w-0 gap-6 lg:mt-6 lg:grid-cols-[224px_minmax(0,1fr)] lg:items-start lg:gap-8">
          {/* Desktop Sticky Sidebar */}
          <aside className="hidden lg:sticky lg:top-20 lg:block">
            <nav aria-label="AI agent settings navigation" className="space-y-0.5">
              {SECTIONS.map((section) => {
                const Icon = section.icon;
                const isSelected = active === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    aria-current={isSelected ? "page" : undefined}
                    onClick={() => setActive(section.id)}
                    className={cn(
                      "flex w-full cursor-pointer items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors",
                      isSelected
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                    )}
                  >
                    <Icon className="mt-0.5 size-4 shrink-0" />
                    <span className="min-w-0">
                      <span
                        className={cn(
                          "block text-[13px] leading-tight",
                          isSelected ? "font-semibold" : "font-medium",
                        )}
                      >
                        {section.label}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                        {section.note}
                      </span>
                    </span>
                  </button>
                );
              })}
            </nav>

            <div className="mt-5 border-t border-border pt-4">
              <p className="text-xs font-medium text-foreground">Business knowledge</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Products, pricing, services, FAQs, and delivery policies stay synced from Business.
              </p>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="mt-3 h-8 w-full justify-between rounded-md text-xs"
              >
                <Link to="/business">
                  Open Business <ArrowUpRight className="size-3.5" />
                </Link>
              </Button>
            </div>
          </aside>

          {/* Active Section Content */}
          <main className="min-w-0 rounded-lg border border-border bg-card p-4 sm:p-6">
            <fieldset disabled={!editing} className="min-w-0 space-y-5">
              {active === "mode" && (
                <SectionBlock
                  title="Operating mode"
                  description="Choose how much the AI can handle on its own. Hybrid is the safest starting point: it answers routine questions and asks you before sensitive steps."
                >
                  <div
                    className="grid gap-3 md:grid-cols-3"
                    role="radiogroup"
                    aria-label="Operating mode"
                  >
                    {MODES.map((mode) => {
                      const selected = draft.mode === mode.key;
                      return (
                        <button
                          key={mode.key}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setDraft((current) => ({ ...current, mode: mode.key }))}
                          className={cn(
                            "flex cursor-pointer flex-col rounded-lg border p-3.5 text-left transition-colors sm:p-4",
                            selected
                              ? "border-foreground bg-muted/40"
                              : "border-border bg-background hover:bg-muted/25",
                          )}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-foreground">
                              {mode.label}
                            </span>
                            <span
                              className={cn(
                                "flex size-4 shrink-0 items-center justify-center rounded-full border",
                                selected
                                  ? "border-foreground bg-foreground text-background"
                                  : "border-border",
                              )}
                            >
                              {selected && <Check className="size-2.5" />}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-medium text-muted-foreground">
                            {mode.tagline}
                          </p>
                          <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                            {mode.description}
                          </p>
                          <ul className="mt-3 space-y-1 border-t border-border pt-3">
                            {mode.points.map((point) => (
                              <li
                                key={point}
                                className="text-[11px] leading-snug text-muted-foreground"
                              >
                                · {point}
                              </li>
                            ))}
                          </ul>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Switching modes keeps your identity, voice, schedule, and guardrails intact.
                  </p>
                </SectionBlock>
              )}

              {active === "identity" && (
                <SectionBlock
                  title="Agent identity"
                  description="Give the person answering customers a consistent name, role, and opening greeting."
                >
                  <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-4">
                    <Field label="Name" hint="Shown in tone" htmlFor="identity-name">
                      <Input
                        id="identity-name"
                        className="h-9 text-xs sm:text-sm"
                        maxLength={120}
                        value={draft.personality.name}
                        onChange={(event) => update("personality", { name: event.target.value })}
                        placeholder="e.g. Amina"
                      />
                    </Field>
                    <Field
                      label="Role"
                      hint="How they introduce themselves"
                      htmlFor="identity-role"
                    >
                      <Input
                        id="identity-role"
                        className="h-9 text-xs sm:text-sm"
                        maxLength={120}
                        value={draft.personality.role}
                        onChange={(event) => update("personality", { role: event.target.value })}
                        placeholder="e.g. customer care specialist"
                      />
                    </Field>
                    <Field label="Gender identity" hint="Optional" htmlFor="identity-gender">
                      <Input
                        id="identity-gender"
                        className="h-9 text-xs sm:text-sm"
                        maxLength={120}
                        value={draft.personality.gender}
                        onChange={(event) => update("personality", { gender: event.target.value })}
                        placeholder="Optional"
                      />
                    </Field>
                  </div>

                  <Field
                    label="Persona"
                    hint={`${draft.personality.persona.length}/1,000`}
                    htmlFor="identity-persona"
                  >
                    <Textarea
                      id="identity-persona"
                      rows={4}
                      maxLength={1000}
                      value={draft.personality.persona}
                      onChange={(event) => update("personality", { persona: event.target.value })}
                      placeholder="Describe how this person thinks, speaks, and treats customers."
                      className="resize-y text-xs sm:text-sm"
                    />
                  </Field>

                  <div className="space-y-3 border-t border-border pt-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <Label
                          htmlFor="greeting-enabled"
                          className="text-xs font-medium sm:text-sm"
                        >
                          Default greeting
                        </Label>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Used when the agent opens a conversation.
                        </p>
                      </div>
                      <Switch
                        id="greeting-enabled"
                        checked={draft.greeting.enabled}
                        onCheckedChange={(value) => update("greeting", { enabled: value })}
                      />
                    </div>
                    <Textarea
                      id="greeting-message"
                      rows={2}
                      maxLength={500}
                      disabled={!draft.greeting.enabled}
                      value={draft.greeting.message}
                      onChange={(event) => update("greeting", { message: event.target.value })}
                      placeholder="Hi! Thanks for reaching out. How can I help you today?"
                      className="resize-none text-xs sm:text-sm"
                    />
                  </div>

                  <div className="flex flex-col items-start justify-between gap-3 border-t border-border pt-5 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-medium text-foreground sm:text-sm">
                        Products, services & policies
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Pricing, availability, delivery, and FAQs live in your Business profile.
                      </p>
                    </div>
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-8 shrink-0 rounded-md text-xs"
                    >
                      <Link to="/business">
                        Open Business <ArrowUpRight className="size-3.5" />
                      </Link>
                    </Button>
                  </div>
                </SectionBlock>
              )}

              {active === "personality" && (
                <SectionBlock
                  title="Voice & style"
                  description="Set how replies sound on WhatsApp. The agent automatically mirrors the language each customer writes in."
                >
                  <Field label="Tone">
                    <div
                      className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
                      role="radiogroup"
                      aria-label="Tone"
                    >
                      {TONES.map((tone) => {
                        const selected = draft.personality.tone === tone;
                        return (
                          <button
                            key={tone}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => update("personality", { tone: tone as Tone })}
                            className={cn(
                              "cursor-pointer whitespace-nowrap rounded-md border px-3 py-2 text-xs font-medium transition-colors sm:text-[13px]",
                              selected
                                ? "border-foreground bg-foreground text-background"
                                : "border-border bg-background text-foreground hover:bg-muted/50",
                            )}
                          >
                            {TONE_INFO[tone].label}
                          </button>
                        );
                      })}
                    </div>
                  </Field>
                  <p className="-mt-2 text-xs leading-relaxed text-muted-foreground">
                    {TONE_INFO[draft.personality.tone].guidance}
                  </p>

                  <Field
                    label="Additional style instructions"
                    hint={`${draft.personality.custom.length}/600`}
                    htmlFor="personality-custom"
                  >
                    <Textarea
                      id="personality-custom"
                      rows={3}
                      maxLength={600}
                      value={draft.personality.custom}
                      onChange={(event) => update("personality", { custom: event.target.value })}
                      placeholder="e.g. Keep messages short. Never use exclamation marks. Always mention free delivery over €50."
                      className="resize-none text-xs sm:text-sm"
                    />
                  </Field>

                  <Field
                    label="Message sign-off"
                    hint={`${draft.personality.signature.length}/80`}
                    htmlFor="personality-signature"
                  >
                    <Input
                      id="personality-signature"
                      className="h-9 text-xs sm:text-sm"
                      maxLength={80}
                      value={draft.personality.signature}
                      onChange={(event) => update("personality", { signature: event.target.value })}
                      placeholder="Leave empty for no signature"
                    />
                  </Field>
                </SectionBlock>
              )}

              {active === "hours" && (
                <SectionBlock
                  title="Working hours"
                  description="Control when the AI sends replies automatically and what happens when customers message outside those hours."
                >
                  <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
                    <div>
                      <Label htmlFor="hours-enabled" className="text-xs font-medium sm:text-sm">
                        Only reply during working hours
                      </Label>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        When off, the AI can reply at any time of day.
                      </p>
                    </div>
                    <Switch
                      id="hours-enabled"
                      checked={draft.workingHours.enabled}
                      onCheckedChange={(value) => update("workingHours", { enabled: value })}
                    />
                  </div>

                  <div
                    className={cn(
                      "space-y-5 transition-opacity",
                      !draft.workingHours.enabled && "pointer-events-none opacity-45",
                    )}
                  >
                    <Field label="Active days">
                      <div className="grid grid-cols-7 gap-1.5 sm:max-w-md">
                        {DAY_LABELS.map((label, index) => {
                          const on = draft.workingHours.days.includes(index);
                          return (
                            <button
                              key={label}
                              type="button"
                              aria-pressed={on}
                              onClick={() =>
                                update("workingHours", {
                                  days: on
                                    ? draft.workingHours.days.filter((day) => day !== index)
                                    : [...draft.workingHours.days, index].sort(),
                                })
                              }
                              className={cn(
                                "h-9 cursor-pointer rounded-md border text-[11px] font-medium transition-colors sm:text-xs",
                                on
                                  ? "border-foreground bg-foreground text-background"
                                  : "border-border bg-background text-muted-foreground hover:text-foreground",
                              )}
                            >
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </Field>

                    <div className="grid grid-cols-2 gap-3 sm:max-w-md sm:gap-4">
                      <Field label="From" htmlFor="hours-start">
                        <Input
                          id="hours-start"
                          type="time"
                          className="h-9 font-mono text-xs tabular-nums sm:text-sm"
                          value={draft.workingHours.start}
                          onChange={(event) =>
                            update("workingHours", { start: event.target.value })
                          }
                        />
                      </Field>
                      <Field label="Until" htmlFor="hours-end">
                        <Input
                          id="hours-end"
                          type="time"
                          className="h-9 font-mono text-xs tabular-nums sm:text-sm"
                          value={draft.workingHours.end}
                          onChange={(event) => update("workingHours", { end: event.target.value })}
                        />
                      </Field>
                    </div>

                    <Field label="Time zone">
                      {TIME_ZONES.length > 0 ? (
                        <Select
                          value={draft.workingHours.timezone || "browser"}
                          onValueChange={(value) =>
                            update("workingHours", { timezone: value === "browser" ? "" : value })
                          }
                        >
                          <SelectTrigger className="h-9 w-full text-xs sm:max-w-md sm:text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="browser">
                              Device time zone ({browserTimeZone()})
                            </SelectItem>
                            {TIME_ZONES.map((zone) => (
                              <SelectItem key={zone} value={zone}>
                                {zone.replace(/_/g, " ")}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          className="h-9 text-xs sm:max-w-md sm:text-sm"
                          value={draft.workingHours.timezone}
                          onChange={(event) =>
                            update("workingHours", { timezone: event.target.value })
                          }
                          placeholder="UTC"
                        />
                      )}
                    </Field>
                  </div>

                  <div className="border-t border-border pt-5">
                    <Field label="Outside working hours">
                      <div
                        className="grid gap-2 sm:grid-cols-2"
                        role="radiogroup"
                        aria-label="Outside working hours behavior"
                      >
                        {(
                          [
                            [
                              "hold",
                              "Send holding message",
                              "Let customers know you will reply soon, then wait for your team.",
                            ],
                            [
                              "wait",
                              "Stay silent until open",
                              "Queue messages quietly for the next working window.",
                            ],
                          ] as const
                        ).map(([value, title, desc]) => {
                          const selected = draft.escalation.afterHours === value;
                          return (
                            <button
                              key={value}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              onClick={() => update("escalation", { afterHours: value })}
                              className={cn(
                                "cursor-pointer rounded-md border p-3 text-left transition-colors",
                                selected
                                  ? "border-foreground bg-muted/40"
                                  : "border-border bg-background hover:bg-muted/25",
                              )}
                            >
                              <p className="text-xs font-medium text-foreground sm:text-[13px]">
                                {title}
                              </p>
                              <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                                {desc}
                              </p>
                            </button>
                          );
                        })}
                      </div>
                    </Field>
                  </div>
                </SectionBlock>
              )}

              {active === "escalation" && (
                <SectionBlock
                  title="Handover rules"
                  description="Decide when a conversation should pause the AI and move to Waiting for you."
                >
                  <Field
                    label="Trigger keywords"
                    hint={`${draft.escalation.keywords.length}/300`}
                    htmlFor="esc-keywords"
                  >
                    <Input
                      id="esc-keywords"
                      className="h-9 text-xs sm:text-sm"
                      maxLength={300}
                      value={draft.escalation.keywords}
                      onChange={(event) => update("escalation", { keywords: event.target.value })}
                      placeholder="refund, complaint, manager"
                    />
                    <p className="text-[11px] text-muted-foreground sm:text-xs">
                      Separate words or phrases with commas.
                    </p>
                  </Field>

                  <div className="divide-y divide-border border-y border-border">
                    {(
                      [
                        [
                          "onNegative",
                          "Hand over when customer sounds upset",
                          "Detects frustration, complaints, or negative tone.",
                        ],
                        [
                          "onUnsure",
                          "Hand over when the AI is unsure",
                          "Escalates instead of guessing missing facts.",
                        ],
                      ] as const
                    ).map(([key, label, hint]) => (
                      <div
                        key={key}
                        className="flex items-start justify-between gap-4 py-3.5 first:pt-3 last:pb-3"
                      >
                        <div className="min-w-0">
                          <Label htmlFor={`esc-${key}`} className="text-xs font-medium sm:text-sm">
                            {label}
                          </Label>
                          <p className="mt-0.5 text-[11px] text-muted-foreground sm:text-xs">
                            {hint}
                          </p>
                        </div>
                        <Switch
                          id={`esc-${key}`}
                          checked={draft.escalation[key]}
                          onCheckedChange={(value) => update("escalation", { [key]: value })}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-medium text-foreground sm:text-sm">
                        Maximum consecutive AI replies
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground sm:text-xs">
                        Hand over to a person once this limit is reached.
                      </p>
                    </div>
                    <Counter
                      label="maximum AI replies"
                      value={draft.escalation.maxAiReplies}
                      max={20}
                      onChange={(value) => update("escalation", { maxAiReplies: value })}
                    />
                  </div>

                  <Field
                    label="Holding message"
                    hint={`${draft.escalation.holdingMessage.length}/300`}
                    htmlFor="esc-holding"
                  >
                    <Textarea
                      id="esc-holding"
                      rows={2}
                      maxLength={300}
                      value={draft.escalation.holdingMessage}
                      onChange={(event) =>
                        update("escalation", { holdingMessage: event.target.value })
                      }
                      className="resize-none text-xs sm:text-sm"
                    />
                    <p className="text-[11px] text-muted-foreground sm:text-xs">
                      Sent when the AI steps back, unless switched off in Hours.
                    </p>
                  </Field>
                </SectionBlock>
              )}

              {active === "assignment" && (
                <SectionBlock
                  title="Team handover"
                  description="Add the teammates who pick up escalated chats and choose how conversations are routed."
                  action={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-md text-xs"
                      onClick={addMember}
                      disabled={draft.assignment.members.length >= 20}
                    >
                      <Plus className="size-3.5" /> Add member
                    </Button>
                  }
                >
                  <Field label="Routing rule">
                    <div
                      className="grid gap-2 sm:grid-cols-2"
                      role="radiogroup"
                      aria-label="Assignment routing rule"
                    >
                      {(
                        [
                          ["round_robin", "Take turns", "Rotate handovers evenly across the team."],
                          ["first", "First person", "Always assign to the first member listed."],
                        ] as const
                      ).map(([value, title, desc]) => {
                        const selected = draft.assignment.strategy === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => update("assignment", { strategy: value })}
                            className={cn(
                              "cursor-pointer rounded-md border p-3 text-left transition-colors",
                              selected
                                ? "border-foreground bg-muted/40"
                                : "border-border bg-background hover:bg-muted/25",
                            )}
                          >
                            <p className="text-xs font-medium text-foreground sm:text-[13px]">
                              {title}
                            </p>
                            <p className="mt-1 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                              {desc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </Field>

                  {draft.assignment.members.length === 0 ? (
                    <div className="rounded-md border border-dashed border-border px-4 py-8 text-center">
                      <p className="text-xs font-medium text-foreground sm:text-sm">
                        No team members added
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Handovers will be assigned directly to your account until you add someone.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-3 h-8 rounded-md text-xs"
                        onClick={addMember}
                      >
                        <Plus className="size-3.5" /> Add first member
                      </Button>
                    </div>
                  ) : (
                    <div className="divide-y divide-border border-y border-border">
                      {draft.assignment.members.map((member, index) => (
                        <div
                          key={member.id}
                          className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center"
                        >
                          <Input
                            aria-label={`Name of person ${index + 1}`}
                            className="h-9 text-xs sm:text-sm"
                            value={member.name}
                            maxLength={60}
                            placeholder="Name"
                            onChange={(event) =>
                              editMember(member.id, { name: event.target.value })
                            }
                          />
                          <div className="flex gap-2 sm:contents">
                            <Input
                              aria-label={`Contact of person ${index + 1}`}
                              className="h-9 flex-1 text-xs sm:text-sm"
                              value={member.contact}
                              maxLength={120}
                              placeholder="Email or WhatsApp number"
                              onChange={(event) =>
                                editMember(member.id, { contact: event.target.value })
                              }
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-9 shrink-0 text-muted-foreground hover:text-destructive"
                              aria-label={`Remove ${member.name || "member"}`}
                              onClick={() => removeMember(member.id)}
                            >
                              <X className="size-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </SectionBlock>
              )}

              {active === "follow-ups" && (
                <SectionBlock
                  title="Follow-ups"
                  description="Gently nudge customers who went quiet, while flagging chats still waiting for your reply."
                >
                  <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
                    <div>
                      <Label htmlFor="fu-enabled" className="text-xs font-medium sm:text-sm">
                        Follow up when a chat goes quiet
                      </Label>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Copilot chats are never nudged automatically.
                      </p>
                    </div>
                    <Switch
                      id="fu-enabled"
                      checked={draft.followUp.enabled}
                      onCheckedChange={(value) => update("followUp", { enabled: value })}
                    />
                  </div>

                  <div
                    className={cn(
                      "space-y-5 transition-opacity",
                      !draft.followUp.enabled && "pointer-events-none opacity-45",
                    )}
                  >
                    <div className="grid grid-cols-1 gap-4 sm:max-w-md sm:grid-cols-2">
                      <Field label="Wait (hours)" htmlFor="fu-hours">
                        <Input
                          id="fu-hours"
                          type="number"
                          min={1}
                          max={336}
                          className="h-9 font-mono text-xs tabular-nums sm:text-sm"
                          value={draft.followUp.afterHours}
                          onChange={(event) =>
                            update("followUp", {
                              afterHours: Math.min(
                                336,
                                Math.max(1, Number(event.target.value) || 1),
                              ),
                            })
                          }
                        />
                      </Field>
                      <Field label="Max follow-ups">
                        <Counter
                          label="maximum follow-ups"
                          value={draft.followUp.maxFollowUps}
                          max={3}
                          onChange={(value) => update("followUp", { maxFollowUps: value })}
                        />
                      </Field>
                    </div>

                    <Field
                      label="Follow-up instructions"
                      hint={`${draft.followUp.instructions.length}/500`}
                      htmlFor="fu-instructions"
                    >
                      <Textarea
                        id="fu-instructions"
                        rows={3}
                        maxLength={500}
                        value={draft.followUp.instructions}
                        onChange={(event) =>
                          update("followUp", { instructions: event.target.value })
                        }
                        placeholder="e.g. Check if they still want to book for Saturday and keep it light."
                        className="resize-none text-xs sm:text-sm"
                      />
                    </Field>

                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Follow-ups run automatically on an hourly schedule. Any quiet customer still
                      waiting for an answer from your team is flagged inside Inbox.
                    </p>
                  </div>
                </SectionBlock>
              )}

              {active === "permissions" && (
                <SectionBlock
                  title="Guardrails"
                  description="Choose what the AI may do on its own, what needs your approval, and what stays blocked."
                  action={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-md text-xs"
                      onClick={() =>
                        setDraft((current) => ({
                          ...current,
                          permissions: DEFAULT_SETTINGS.permissions,
                        }))
                      }
                    >
                      <RotateCcw className="size-3.5" /> Reset defaults
                    </Button>
                  }
                >
                  <div className="divide-y divide-border border-y border-border">
                    {ACTIONS.map((action) => {
                      const level = draft.permissions[action.key];
                      return (
                        <div
                          key={action.key}
                          className="flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-foreground sm:text-sm">
                              {action.label}
                            </p>
                            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                              {action.description}
                            </p>
                            <p className="mt-1 text-[11px] text-muted-foreground/85">
                              {PERMISSION_INFO[level].description}
                            </p>
                          </div>
                          <Select
                            value={level}
                            onValueChange={(value) =>
                              setDraft((current) => ({
                                ...current,
                                permissions: {
                                  ...current.permissions,
                                  [action.key]: value as PermissionLevel,
                                },
                              }))
                            }
                          >
                            <SelectTrigger
                              aria-label={`Permission for ${action.label}`}
                              className="h-9 w-full shrink-0 text-xs sm:w-48 sm:text-[13px]"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {PERMISSION_LEVELS.map((value) => (
                                <SelectItem key={value} value={value}>
                                  {PERMISSION_INFO[value].label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      );
                    })}
                  </div>
                </SectionBlock>
              )}
            </fieldset>
          </main>
        </div>

        {/* Mobile Business Profile Shortcut */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3 sm:hidden">
          <div className="min-w-0">
            <p className="text-xs font-medium text-foreground">Business knowledge</p>
            <p className="truncate text-[11px] text-muted-foreground">
              Products, prices, services & FAQs
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="h-8 shrink-0 rounded-md text-xs">
            <Link to="/business">
              Open <ArrowUpRight className="size-3.5" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Aligned Sticky Unsaved Changes Bar */}
      {(dirty || saving) && (
        <div className="sticky bottom-0 z-20 mt-auto border-t border-border bg-background/95 px-3 py-2.5 backdrop-blur-sm sm:px-6 sm:py-3">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <p className="truncate text-xs font-medium text-foreground sm:text-sm">
              Unsaved changes
            </p>
            <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 rounded-md px-3 text-xs"
                disabled={saving}
                onClick={onDiscard}
              >
                Discard
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-8 rounded-md px-3.5 text-xs"
                disabled={saving}
                onClick={() => void onSave()}
              >
                {saving && <Loader2 className="size-3.5 animate-spin" />}
                Save changes
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
