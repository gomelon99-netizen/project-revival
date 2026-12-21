import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  BellRing,
  Bot,
  Clock3,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { getAgentSettings, saveAgentSettings } from "@/lib/agent/functions";
import { AGENT_SETTINGS_KEY, agentSettingsQuery } from "@/lib/agent/queries";
import { browserTimeZone } from "@/lib/agent/working-hours";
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
import { useServerFn } from "@tanstack/react-start";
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
  loader: async () => ({ settings: await getAgentSettings() }),
  component: AgentPage,
});

const SECTIONS = [
  { id: "identity", label: "Identity", note: "Who customers meet", icon: UserRound },
  { id: "mode", label: "How it works", note: "When it can reply", icon: Bot },
  { id: "personality", label: "Voice", note: "How it sounds", icon: MessageCircle },
  { id: "escalation", label: "Handover", note: "When a person steps in", icon: ShieldCheck },
  { id: "assignment", label: "Your team", note: "Who receives handovers", icon: Users },
  { id: "follow-ups", label: "Follow-ups", note: "Keep conversations moving", icon: BellRing },
  { id: "permissions", label: "Guardrails", note: "What it may do", icon: SlidersHorizontal },
];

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

const ActiveSectionContext = createContext("identity");

function Section({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  const active = useContext(ActiveSectionContext);
  return (
    <section id={id} hidden={active !== id} className="border-b border-border py-8 sm:py-10">
      <h2 className="text-xl text-foreground">{title}</h2>
      <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{intro}</p>
      <div className="mt-6 space-y-6">{children}</div>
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
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <Label htmlFor={htmlFor} className="text-sm text-foreground">
          {label}
        </Label>
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Counter({
  value,
  max,
  onChange,
}: {
  value: number;
  max: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="inline-flex items-center rounded-full border border-border bg-card">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="rounded-full"
        aria-label="Decrease"
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        <Minus />
      </Button>
      <span className="w-10 text-center text-sm tabular-nums text-foreground">{value}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="rounded-full"
        aria-label="Increase"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus />
      </Button>
    </div>
  );
}

function AgentPage() {
  const loaderData = Route.useLoaderData();
  const queryClient = useQueryClient();
  const cached = useQuery(agentSettingsQuery());
  const save = useServerFn(saveAgentSettings);
  const [draft, setDraft] = useState<AgentSettings>(loaderData.settings);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [active, setActive] = useState("mode");

  // The loader gives the first copy; a refetch of the cached copy replaces it when it arrives.
  useEffect(() => {
    if (cached.data) setDraft(cached.data);
  }, [cached.data]);

  const dirty = useMemo(
    () =>
      JSON.stringify(draft) !== JSON.stringify(loaderData.settings) &&
      JSON.stringify(draft) !== JSON.stringify(cached.data ?? loaderData.settings),
    [draft, loaderData.settings, cached.data],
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

  const jump = (id: string) => setActive(id);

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
        <p className="text-sm text-muted-foreground">Your AI agent settings couldn't be loaded.</p>
        <Button variant="outline" onClick={() => cached.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const modeInfo = MODES.find((mode) => mode.key === draft.mode) ?? MODES[1]!;

  return (
    <div className="paper flex-1 overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 pb-40 pt-7 sm:px-8 sm:pt-10">
        <header className="rise flex flex-col items-start justify-between gap-4 border-b border-border pb-7 sm:flex-row sm:gap-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.16em] text-primary">
              <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10">
                <Bot className="size-4" />
              </span>
              Agent workspace
            </div>
            <h1 className="mt-4 text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
              Shape how your team shows up.
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Set the person behind your replies, the moments it can handle alone, and the moments
              it should bring someone in.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            {editing && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDraft(loaderData.settings);
                  setEditing(false);
                }}
              >
                <X /> Cancel
              </Button>
            )}
            <Button
              type="button"
              variant={editing ? "outline" : "default"}
              size="sm"
              disabled={editing}
              onClick={() => setEditing(true)}
            >
              {editing ? "Editing" : "Edit settings"}
            </Button>
          </div>
        </header>

        <div className="mt-7 grid gap-7 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
          <aside className="min-w-0 lg:sticky lg:top-6">
            {/* Mobile & tablet horizontal pill nav */}
            <nav aria-label="AI agent sections" className="lg:hidden">
              <div className="flex gap-1.5 overflow-x-auto border-b border-border pb-3 [scrollbar-width:none]">
                {SECTIONS.map((section) => (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => jump(section.id)}
                    className={cn(
                      "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                      active === section.id
                        ? "border-foreground bg-foreground text-background"
                        : "border-border bg-card text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <section.icon className="size-3.5 shrink-0" />
                    <span>{section.label}</span>
                  </button>
                ))}
              </div>
            </nav>

            {/* Desktop vertical nav */}
            <div className="hidden border-y border-border py-3 lg:block">
              <p className="px-3 pb-2 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                Configure
              </p>
              <nav aria-label="AI agent desktop sections">
                <ul className="space-y-1">
                  {SECTIONS.map((section) => (
                    <li key={section.id}>
                      <button
                        type="button"
                        onClick={() => jump(section.id)}
                        className={cn(
                          "group flex w-full cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted/60",
                          active === section.id && "bg-primary/8 text-foreground shadow-sm",
                        )}
                      >
                        <section.icon
                          className={cn(
                            "mt-0.5 size-4 shrink-0 text-muted-foreground",
                            active === section.id && "text-primary",
                          )}
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-medium">{section.label}</span>
                          <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">
                            {section.note}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
            <div className="mt-6 hidden border-t border-border pt-4 lg:block">
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <Clock3 className="size-3.5 text-primary" /> Current setup
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                Business facts live in Business. This page controls the person and the guardrails.
              </p>
              <Button
                asChild
                type="button"
                variant="link"
                size="sm"
                className="mt-1 h-auto px-0 text-xs"
              >
                <Link to="/business">Open Business</Link>
              </Button>
            </div>
          </aside>

          <main className="min-w-0">
            <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_auto]">
              <div className="border-y border-border px-1 py-4">
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  Now editing
                </p>
                <p className="mt-1 text-lg font-medium text-foreground">
                  {SECTIONS.find((section) => section.id === active)?.label}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {SECTIONS.find((section) => section.id === active)?.note}
                </p>
              </div>
              <div className="border-y border-primary/20 px-1 py-4 sm:min-w-48">
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-primary/75">
                  Operating mode
                </p>
                <p className="mt-1 text-lg font-medium text-foreground">{modeInfo.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">{modeInfo.tagline}</p>
              </div>
            </div>
            <fieldset disabled={!editing} className="min-w-0 px-1 sm:px-3">
              <ActiveSectionContext.Provider value={active}>
                <div>
                  <Section
                    id="identity"
                    title="Agent identity"
                    intro="Give the person customers are speaking to a consistent identity. These details guide the AI's voice and self-reference; it will never claim to be a bot."
                  >
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field
                        label="Name"
                        hint="What should customers call this person?"
                        htmlFor="identity-name"
                      >
                        <Input
                          id="identity-name"
                          maxLength={120}
                          value={draft.personality.name}
                          onChange={(event) => update("personality", { name: event.target.value })}
                          placeholder="e.g. Amina"
                        />
                      </Field>
                      <Field
                        label="Role"
                        hint="How should they introduce their role?"
                        htmlFor="identity-role"
                      >
                        <Input
                          id="identity-role"
                          maxLength={120}
                          value={draft.personality.role}
                          onChange={(event) => update("personality", { role: event.target.value })}
                          placeholder="e.g. customer care specialist"
                        />
                      </Field>
                      <Field
                        label="Gender identity"
                        hint="Optional; only relevant when natural in the conversation."
                        htmlFor="identity-gender"
                      >
                        <Input
                          id="identity-gender"
                          maxLength={120}
                          value={draft.personality.gender}
                          onChange={(event) =>
                            update("personality", { gender: event.target.value })
                          }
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
                        placeholder="Describe how this person thinks, speaks and treats customers."
                        className="resize-y"
                      />
                    </Field>
                    <div className="space-y-3 border-t border-border pt-5">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <Label htmlFor="greeting-enabled">Default greeting</Label>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Use this when the agent opens a conversation. Turn it off to let the
                            agent answer without a scripted greeting.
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
                        className="resize-none"
                      />
                      <p className="text-xs text-muted-foreground">
                        Use the default greeting or replace it with your own message.
                      </p>
                    </div>
                    <div className="flex flex-col items-start justify-between gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:gap-4">
                      <div>
                        <p className="text-sm font-medium text-foreground">Business knowledge</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Products, pricing, availability, delivery, FAQs and policies live in one
                          dedicated source of truth.
                        </p>
                      </div>
                      <Button
                        asChild
                        type="button"
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                      >
                        <Link to="/business">Open Business</Link>
                      </Button>
                    </div>
                  </Section>

                  {/* 1. Operating mode */}
                  <Section
                    id="mode"
                    title="Operating mode"
                    intro="How much should the AI do by itself? Hybrid is a good place to start: it answers the easy messages and hands the hard ones to you."
                  >
                    <div
                      className="divide-y divide-border border-y border-border"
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
                              "flex w-full flex-col py-4 text-left transition-colors hover:bg-muted/40 sm:px-2",
                              selected && "text-foreground",
                            )}
                          >
                            <span className="flex items-center justify-between">
                              <span className="font-display text-lg text-foreground">
                                {mode.label}
                              </span>
                              <span
                                className={cn(
                                  "flex size-4 items-center justify-center rounded-full border",
                                  selected ? "border-primary" : "border-border",
                                )}
                              >
                                {selected && <span className="size-2 rounded-full bg-primary" />}
                              </span>
                            </span>
                            <span className="mt-0.5 text-xs uppercase tracking-wide text-muted-foreground">
                              {mode.tagline}
                            </span>
                            <span className="mt-2 text-sm leading-snug text-muted-foreground">
                              {mode.description}
                            </span>
                            <span className="mt-3 space-y-1">
                              {mode.points.map((point) => (
                                <span key={point} className="block text-xs text-muted-foreground">
                                  · {point}
                                </span>
                              ))}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Right now: <span className="text-foreground">{modeInfo.label}</span>.
                      Switching modes keeps your other settings.
                    </p>
                  </Section>

                  {/* 2. Personality */}
                  <Section
                    id="personality"
                    title="Response personality"
                    intro="How should the AI sound in your chats? It will still match the language the customer writes in."
                  >
                    <Field label="Tone">
                      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tone">
                        {TONES.map((tone) => (
                          <button
                            key={tone}
                            type="button"
                            role="radio"
                            aria-checked={draft.personality.tone === tone}
                            onClick={() => update("personality", { tone: tone as Tone })}
                            className={cn(
                              "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                              draft.personality.tone === tone
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border bg-card text-foreground hover:bg-muted",
                            )}
                          >
                            {TONE_INFO[tone].label}
                          </button>
                        ))}
                      </div>
                    </Field>
                    <p className="-mt-3 text-xs leading-relaxed text-muted-foreground">
                      {TONE_INFO[draft.personality.tone].guidance}
                    </p>
                    <Field
                      label="Anything else it should know about your style"
                      hint={`${draft.personality.custom.length}/600`}
                      htmlFor="personality-custom"
                    >
                      <Textarea
                        id="personality-custom"
                        rows={3}
                        maxLength={600}
                        value={draft.personality.custom}
                        onChange={(event) => update("personality", { custom: event.target.value })}
                        placeholder="e.g. Use my name, Sam. Never use exclamation marks. Always mention our free delivery over €50."
                        className="resize-none"
                      />
                    </Field>
                    <Field
                      label="Sign every message with"
                      hint={`${draft.personality.signature.length}/80`}
                      htmlFor="personality-signature"
                    >
                      <Input
                        id="personality-signature"
                        maxLength={80}
                        value={draft.personality.signature}
                        onChange={(event) =>
                          update("personality", { signature: event.target.value })
                        }
                        placeholder="Leave empty for no signature"
                      />
                    </Field>
                  </Section>

                  {/* 3. Working hours */}
                  <Section
                    id="hours"
                    title="Working hours"
                    intro="Outside these hours the AI won't send answers. You decide whether customers get a holding message."
                  >
                    <div className="flex items-center justify-between gap-4">
                      <Label htmlFor="hours-enabled" className="text-sm text-foreground">
                        Only answer within working hours
                      </Label>
                      <Switch
                        id="hours-enabled"
                        checked={draft.workingHours.enabled}
                        onCheckedChange={(value) => update("workingHours", { enabled: value })}
                      />
                    </div>
                    <div
                      className={cn(
                        "space-y-6 transition-opacity",
                        !draft.workingHours.enabled && "pointer-events-none opacity-40",
                      )}
                    >
                      <Field label="Days">
                        <div className="flex flex-wrap gap-1.5">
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
                                  "size-10 rounded-full border text-xs font-medium transition-colors",
                                  on
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-card text-muted-foreground",
                                )}
                              >
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </Field>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="From" htmlFor="hours-start">
                          <Input
                            id="hours-start"
                            type="time"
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
                            value={draft.workingHours.end}
                            onChange={(event) =>
                              update("workingHours", { end: event.target.value })
                            }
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
                            <SelectTrigger className="w-full">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="browser">
                                Use this device's time zone ({browserTimeZone()})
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
                            value={draft.workingHours.timezone}
                            onChange={(event) =>
                              update("workingHours", { timezone: event.target.value })
                            }
                            placeholder="UTC"
                          />
                        )}
                      </Field>
                    </div>
                    <Field label="Outside working hours">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        {(
                          [
                            ["hold", "Send a holding message, then wait for you"],
                            ["wait", "Stay silent until you're open"],
                          ] as const
                        ).map(([value, label]) => (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={draft.escalation.afterHours === value}
                            onClick={() => update("escalation", { afterHours: value })}
                            className={cn(
                              "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                              draft.escalation.afterHours === value
                                ? "border-primary bg-accent text-foreground"
                                : "border-border bg-card text-muted-foreground",
                            )}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </Field>
                  </Section>

                  {/* 4. Knowledge base */}
                  <Section
                    id="knowledge"
                    title="Business knowledge"
                    intro="Keep every fact in one place so the AI can answer consistently across WhatsApp conversations."
                  >
                    <div className="flex flex-col gap-4 border-y border-border py-5 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          Products, services, prices, availability, delivery, contacts and FAQs
                        </p>
                        <p className="mt-1 max-w-xl text-sm leading-relaxed text-muted-foreground">
                          Open Business to add, review or import everything the agent is allowed to
                          say about your company.
                        </p>
                      </div>
                      <Button asChild type="button" variant="outline">
                        <Link to="/business">Manage business details</Link>
                      </Button>
                    </div>
                  </Section>

                  {/* 5. Escalation */}
                  <Section
                    id="escalation"
                    title="Escalation"
                    intro="When should a person take over? Any of these turns the chat into “Waiting for you”."
                  >
                    <Field
                      label="Watch for these words"
                      hint={`${draft.escalation.keywords.length}/300`}
                      htmlFor="esc-keywords"
                    >
                      <Input
                        id="esc-keywords"
                        maxLength={300}
                        value={draft.escalation.keywords}
                        onChange={(event) => update("escalation", { keywords: event.target.value })}
                        placeholder="refund, complaint, manager"
                      />
                      <p className="text-xs text-muted-foreground">Separate them with commas.</p>
                    </Field>
                    <div className="space-y-3">
                      {(
                        [
                          ["onNegative", "Hand over when the customer sounds upset"],
                          ["onUnsure", "Hand over when the AI isn't sure"],
                        ] as const
                      ).map(([key, label]) => (
                        <div key={key} className="flex items-center justify-between gap-4">
                          <Label htmlFor={`esc-${key}`} className="text-sm text-foreground">
                            {label}
                          </Label>
                          <Switch
                            id={`esc-${key}`}
                            checked={draft.escalation[key]}
                            onCheckedChange={(value) => update("escalation", { [key]: value })}
                          />
                        </div>
                      ))}
                    </div>
                    <Field label="Maximum AI replies in a row" hint="then hand over">
                      <Counter
                        value={draft.escalation.maxAiReplies}
                        max={20}
                        onChange={(value) => update("escalation", { maxAiReplies: value })}
                      />
                    </Field>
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
                        className="resize-none"
                      />
                      <p className="text-xs text-muted-foreground">
                        Sent when the AI steps back, if you haven't switched it off above.
                      </p>
                    </Field>
                  </Section>

                  {/* 6. Assignment */}
                  <Section
                    id="assignment"
                    title="Assignment"
                    intro="Who should pick up chats the AI hands over? Add the people who answer your WhatsApp."
                  >
                    <Field label="Who gets it">
                      <div className="flex flex-col gap-2 sm:flex-row">
                        {(
                          [
                            ["round_robin", "Take turns (round robin)"],
                            ["first", "Always the first person"],
                          ] as const
                        ).map(([value, label]) => (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={draft.assignment.strategy === value}
                            onClick={() => update("assignment", { strategy: value })}
                            className={cn(
                              "rounded-full border px-3.5 py-1.5 text-sm transition-colors",
                              draft.assignment.strategy === value
                                ? "border-primary bg-accent text-foreground"
                                : "border-border bg-card text-muted-foreground",
                            )}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </Field>
                    <div className="space-y-2">
                      {draft.assignment.members.map((member, index) => (
                        <div
                          key={member.id}
                          className="grid grid-cols-1 gap-2 rounded-lg border border-border p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:border-0 sm:p-0"
                        >
                          <Input
                            aria-label={`Name of person ${index + 1}`}
                            value={member.name}
                            maxLength={60}
                            placeholder="Name"
                            onChange={(event) =>
                              editMember(member.id, { name: event.target.value })
                            }
                          />
                          <Input
                            aria-label={`Contact of person ${index + 1}`}
                            value={member.contact}
                            maxLength={120}
                            placeholder="Email or phone"
                            onChange={(event) =>
                              editMember(member.id, { contact: event.target.value })
                            }
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Remove ${member.name || "person"}`}
                            onClick={() => removeMember(member.id)}
                          >
                            <X />
                          </Button>
                        </div>
                      ))}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={addMember}
                        disabled={draft.assignment.members.length >= 20}
                      >
                        <Plus /> Add a person
                      </Button>
                      {draft.assignment.members.length === 0 && (
                        <p className="text-xs text-muted-foreground">
                          With no one added, hand-offs are assigned to you.
                        </p>
                      )}
                    </div>
                  </Section>

                  {/* 7. Follow-ups */}
                  <Section
                    id="follow-ups"
                    title="Follow-ups"
                    intro="Gently nudge a customer who went quiet, and flag chats where they're still waiting for an answer."
                  >
                    <div className="flex items-center justify-between gap-4">
                      <Label htmlFor="fu-enabled" className="text-sm text-foreground">
                        Follow up when a chat goes quiet
                      </Label>
                      <Switch
                        id="fu-enabled"
                        checked={draft.followUp.enabled}
                        onCheckedChange={(value) => update("followUp", { enabled: value })}
                      />
                    </div>
                    <div
                      className={cn(
                        "space-y-6 transition-opacity",
                        !draft.followUp.enabled && "pointer-events-none opacity-40",
                      )}
                    >
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Field label="Wait this many hours" htmlFor="fu-hours">
                          <Input
                            id="fu-hours"
                            type="number"
                            min={1}
                            max={336}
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
                        <Field label="At most how many follow-ups">
                          <Counter
                            value={draft.followUp.maxFollowUps}
                            max={3}
                            onChange={(value) => update("followUp", { maxFollowUps: value })}
                          />
                        </Field>
                      </div>
                      <Field
                        label="How should it sound?"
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
                          placeholder="e.g. Ask if they still want the table for Saturday, keep it light."
                          className="resize-none"
                        />
                      </Field>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        Follow-ups run on a schedule from the server. Chats in Copilot mode are
                        never followed up automatically; a quiet customer waiting for an answer is
                        always flagged for you.
                      </p>
                    </div>
                  </Section>

                  {/* 8. Permissions */}
                  <Section
                    id="permissions"
                    title="Permissions"
                    intro="What is the AI allowed to do? These are promises and actions, not just words: anything that needs approval waits for you."
                  >
                    <div className="hidden grid-cols-[minmax(0,1fr)_13rem] gap-3 border-b border-border pb-2 text-xs uppercase tracking-wide text-muted-foreground sm:grid">
                      <span>Action</span>
                      <span>Allowed</span>
                    </div>
                    <div className="divide-y divide-border">
                      {ACTIONS.map((action) => {
                        const level = draft.permissions[action.key];
                        return (
                          <div
                            key={action.key}
                            className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_13rem] sm:items-center"
                          >
                            <div>
                              <p className="text-sm font-medium text-foreground">{action.label}</p>
                              <p className="text-xs leading-snug text-muted-foreground">
                                {action.description}
                              </p>
                              <p className="mt-1 text-xs leading-snug text-muted-foreground/90">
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
                                className="w-full"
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
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setDraft((current) => ({
                          ...current,
                          permissions: DEFAULT_SETTINGS.permissions,
                        }))
                      }
                    >
                      Reset to the suggested defaults
                    </Button>
                  </Section>
                </div>
              </ActiveSectionContext.Provider>
            </fieldset>
          </main>
        </div>
      </div>

      {(dirty || saving) && (
        <div className="rise fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 px-4 py-3 backdrop-blur md:pl-64">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">You have unsaved changes.</p>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={saving}
                onClick={() => setDraft(loaderData.settings)}
              >
                Discard
              </Button>
              <Button size="sm" disabled={saving} onClick={onSave} className="rounded-full px-5">
                {saving && <Loader2 className="animate-spin" />} Save changes
              </Button>
            </div>
          </div>
        </div>
      )}
      {cached.isPending && !loaderData.settings ? <Skeleton className="hidden" /> : null}
    </div>
  );
}
