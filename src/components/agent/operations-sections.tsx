import { Plus, RotateCcw, X } from "lucide-react";

import { Counter, Field, SectionBlock } from "@/components/agent/agent-sections";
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
import {
  ACTIONS,
  DEFAULT_SETTINGS,
  PERMISSION_LEVELS,
  type AgentSettings,
  type PermissionLevel,
  type TeamMember,
} from "@/lib/agent/types";
import { cn } from "@/lib/utils";

type UpdateSection = <K extends keyof AgentSettings>(
  key: K,
  patch: Partial<AgentSettings[K]>,
) => void;

const PLAIN_PERMISSION_LABELS: Record<PermissionLevel, { label: string; hint: string }> = {
  allowed: {
    label: "Allowed automatically",
    hint: "Handles on its own",
  },
  verified_only: {
    label: "Only from Business info",
    hint: "Uses only saved prices & facts",
  },
  verification: {
    label: "Check with team first",
    hint: "AI starts, person confirms",
  },
  human_approval: {
    label: "Ask my approval first",
    hint: "Waits for your click in Inbox",
  },
  blocked: {
    label: "Always pass to a human",
    hint: "Hands over immediately",
  },
};

export function PermissionsSection({
  draft,
  disabled,
  onSetPermissions,
}: {
  draft: AgentSettings;
  disabled: boolean;
  onSetPermissions: (permissions: AgentSettings["permissions"]) => void;
}) {
  return (
    <SectionBlock
      action={
        !disabled ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-md text-xs"
            onClick={() => onSetPermissions(DEFAULT_SETTINGS.permissions)}
          >
            <RotateCcw className="size-3.5" /> Reset defaults
          </Button>
        ) : undefined
      }
    >
      <div className="divide-y divide-border border-y border-border">
        {ACTIONS.map((action) => {
          const level = draft.permissions[action.key];
          return (
            <div
              key={action.key}
              className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-foreground sm:text-sm">{action.label}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground sm:text-xs">
                  {action.description}
                </p>
              </div>
              {disabled ? (
                <span className="shrink-0 text-xs font-medium text-foreground sm:text-right sm:text-[13px]">
                  {PLAIN_PERMISSION_LABELS[level].label}
                </span>
              ) : (
                <Select
                  value={level}
                  onValueChange={(value) =>
                    onSetPermissions({
                      ...draft.permissions,
                      [action.key]: value as PermissionLevel,
                    })
                  }
                >
                  <SelectTrigger
                    aria-label={`Rule for ${action.label}`}
                    className="h-9 w-full shrink-0 text-xs sm:w-56 sm:text-[13px]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PERMISSION_LEVELS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {PLAIN_PERMISSION_LABELS[value].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          );
        })}
      </div>
    </SectionBlock>
  );
}

export function HandoverSection({
  draft,
  disabled,
  update,
}: {
  draft: AgentSettings;
  disabled: boolean;
  update: UpdateSection;
}) {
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

  if (disabled) {
    return (
      <SectionBlock>
        {/* Part 1: When a person steps in */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            When to pass a chat to a person
          </p>
          <div className="divide-y divide-border border-y border-border">
            <div className="py-3.5">
              <p className="text-[11px] font-medium text-muted-foreground">
                Words that call a human
              </p>
              <p className="mt-1 break-words text-xs text-foreground sm:text-sm">
                {draft.escalation.keywords.trim() || "None set"}
              </p>
            </div>
            <div className="flex items-center justify-between gap-4 py-3.5">
              <span className="text-xs font-medium text-foreground sm:text-sm">
                Pass chat when customer sounds upset
              </span>
              <span className="shrink-0 text-xs text-muted-foreground sm:text-sm">
                {draft.escalation.onNegative ? "Yes" : "Off"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 py-3.5">
              <span className="text-xs font-medium text-foreground sm:text-sm">
                Pass chat when the AI isn&apos;t sure
              </span>
              <span className="shrink-0 text-xs text-muted-foreground sm:text-sm">
                {draft.escalation.onUnsure ? "Yes" : "Off"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4 py-3.5">
              <span className="text-xs font-medium text-foreground sm:text-sm">
                Max AI replies in a row before handing over
              </span>
              <span className="font-mono text-xs tabular-nums text-foreground sm:text-sm">
                {draft.escalation.maxAiReplies}
              </span>
            </div>
            <div className="py-3.5">
              <p className="text-[11px] font-medium text-muted-foreground">
                Message sent while customer waits
              </p>
              <p className="mt-1 max-w-xl whitespace-pre-wrap break-words text-xs text-foreground sm:text-sm">
                {draft.escalation.holdingMessage.trim() || "None set"}
              </p>
            </div>
            <div className="flex items-center justify-between gap-4 py-3.5">
              <span className="text-xs font-medium text-foreground sm:text-sm">
                When closed (outside opening hours)
              </span>
              <span className="shrink-0 text-xs text-muted-foreground sm:text-sm">
                {draft.escalation.afterHours === "hold"
                  ? "Send holding message"
                  : "Wait until we open"}
              </span>
            </div>
          </div>
        </div>

        {/* Part 2: Who handles handovers */}
        <div className="space-y-2 pt-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Who handles handovers
          </p>
          <div className="divide-y divide-border border-y border-border">
            <div className="flex items-center justify-between gap-4 py-3.5">
              <span className="text-xs font-medium text-foreground sm:text-sm">
                How to pick a person
              </span>
              <span className="text-xs text-muted-foreground sm:text-sm">
                {draft.assignment.strategy === "round_robin"
                  ? "Take turns across list"
                  : "Always notify first person"}
              </span>
            </div>
            {draft.assignment.members.length === 0 ? (
              <div className="py-4 text-xs text-muted-foreground">
                Handovers go straight to your main account until you add someone.
              </div>
            ) : (
              draft.assignment.members.map((member, index) => (
                <div
                  key={member.id}
                  className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <span className="text-xs font-medium text-foreground sm:text-sm">
                    {member.name.trim() || `Person ${index + 1}`}
                  </span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {member.contact.trim() || "No contact"}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Part 3: Quiet-chat reminders */}
        <div className="space-y-2 pt-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Follow-up reminders
          </p>
          <div className="divide-y divide-border border-y border-border">
            <div className="flex items-center justify-between gap-4 py-3.5">
              <span className="text-xs font-medium text-foreground sm:text-sm">
                Check in when a customer stops replying
              </span>
              <span className="text-xs text-muted-foreground sm:text-sm">
                {draft.followUp.enabled ? "On" : "Off"}
              </span>
            </div>
            {draft.followUp.enabled && (
              <>
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <span className="text-xs font-medium text-foreground sm:text-sm">
                    Wait before reminding
                  </span>
                  <span className="font-mono text-xs tabular-nums text-foreground sm:text-sm">
                    {draft.followUp.afterHours} hours
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 py-3.5">
                  <span className="text-xs font-medium text-foreground sm:text-sm">
                    Max reminders per chat
                  </span>
                  <span className="font-mono text-xs tabular-nums text-foreground sm:text-sm">
                    {draft.followUp.maxFollowUps}
                  </span>
                </div>
                <div className="py-3.5">
                  <p className="text-[11px] font-medium text-muted-foreground">What to say</p>
                  <p className="mt-1 max-w-xl whitespace-pre-wrap break-words text-xs text-foreground sm:text-sm">
                    {draft.followUp.instructions.trim() || "Friendly check-in"}
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </SectionBlock>
    );
  }

  return (
    <SectionBlock>
      {/* Part 1: When to pass a chat to a person */}
      <div className="space-y-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          When to pass a chat to a person
        </p>

        <div className="max-w-xl">
          <Field
            label="Words that call a human"
            hint={`${draft.escalation.keywords.length}/300`}
            htmlFor="esc-keywords"
          >
            <Input
              id="esc-keywords"
              className="h-9 text-xs sm:text-sm"
              maxLength={300}
              value={draft.escalation.keywords}
              onChange={(event) => update("escalation", { keywords: event.target.value })}
              placeholder="e.g. refund, complaint, manager"
            />
          </Field>
        </div>

        <div className="divide-y divide-border border-y border-border">
          {(
            [
              [
                "onNegative",
                "Pass chat when customer sounds upset",
                "Stops AI replies if someone sounds angry or frustrated.",
              ],
              [
                "onUnsure",
                "Pass chat when the AI isn't sure",
                "Asks a person to reply instead of guessing missing details.",
              ],
            ] as const
          ).map(([key, label, hint]) => (
            <div key={key} className="flex items-start justify-between gap-4 py-3.5">
              <div className="min-w-0">
                <Label htmlFor={`esc-${key}`} className="text-xs font-medium sm:text-sm">
                  {label}
                </Label>
                <p className="mt-0.5 text-[11px] text-muted-foreground sm:text-xs">{hint}</p>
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
              Max AI replies in a row before handing over
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground sm:text-xs">
              Pass the chat to a person if the back-and-forth reaches this number.
            </p>
          </div>
          <Counter
            label="maximum AI replies"
            value={draft.escalation.maxAiReplies}
            max={20}
            onChange={(value) => update("escalation", { maxAiReplies: value })}
          />
        </div>

        <div className="max-w-xl">
          <Field
            label="Message sent while customer waits"
            hint={`${draft.escalation.holdingMessage.length}/300`}
            htmlFor="esc-holding"
          >
            <Textarea
              id="esc-holding"
              rows={2}
              maxLength={300}
              value={draft.escalation.holdingMessage}
              onChange={(event) => update("escalation", { holdingMessage: event.target.value })}
              className="resize-none text-xs sm:text-sm"
            />
          </Field>
        </div>

        <Field label="When closed (outside opening hours)" htmlFor="esc-after-hours">
          <Select
            value={draft.escalation.afterHours}
            onValueChange={(value) =>
              update("escalation", { afterHours: value as "hold" | "wait" })
            }
          >
            <SelectTrigger id="esc-after-hours" className="h-9 w-full max-w-md text-xs sm:text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hold">Send holding message</SelectItem>
              <SelectItem value="wait">Wait until we open</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </div>

      {/* Part 2: Who handles handovers */}
      <div className="space-y-4 border-t border-border pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Who handles handovers
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-md text-xs"
            onClick={addMember}
            disabled={draft.assignment.members.length >= 20}
          >
            <Plus className="size-3.5" /> Add person
          </Button>
        </div>

        <Field label="How to pick a person" htmlFor="assign-strategy">
          <Select
            value={draft.assignment.strategy}
            onValueChange={(value) =>
              update("assignment", { strategy: value as "round_robin" | "first" })
            }
          >
            <SelectTrigger id="assign-strategy" className="h-9 w-full max-w-md text-xs sm:text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="round_robin">Take turns across list</SelectItem>
              <SelectItem value="first">Always notify first person</SelectItem>
            </SelectContent>
          </Select>
        </Field>

        {draft.assignment.members.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Handovers go straight to your main account until you add someone.
          </p>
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
                  onChange={(event) => editMember(member.id, { name: event.target.value })}
                />
                <div className="flex gap-2 sm:contents">
                  <Input
                    aria-label={`Contact of person ${index + 1}`}
                    className="h-9 flex-1 text-xs sm:text-sm"
                    value={member.contact}
                    maxLength={120}
                    placeholder="Email or WhatsApp number"
                    onChange={(event) => editMember(member.id, { contact: event.target.value })}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-9 shrink-0 text-muted-foreground hover:text-destructive"
                    aria-label={`Remove ${member.name || "person"}`}
                    onClick={() => removeMember(member.id)}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Part 3: Quiet-chat reminders */}
      <div className="space-y-4 border-t border-border pt-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          Follow-up reminders
        </p>

        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <Label htmlFor="fu-enabled" className="text-xs font-medium sm:text-sm">
              Check in when a customer stops replying
            </Label>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Only sent when auto-replying; draft-only chats are never nudged automatically.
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
          <div className="grid max-w-md grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Wait before reminding (hours)" htmlFor="fu-hours">
              <Input
                id="fu-hours"
                type="number"
                min={1}
                max={336}
                className="h-9 font-mono text-xs tabular-nums sm:text-sm"
                value={draft.followUp.afterHours}
                onChange={(event) =>
                  update("followUp", {
                    afterHours: Math.min(336, Math.max(1, Number(event.target.value) || 1)),
                  })
                }
              />
            </Field>
            <Field label="Max reminders per chat">
              <Counter
                label="maximum reminders"
                value={draft.followUp.maxFollowUps}
                max={3}
                onChange={(value) => update("followUp", { maxFollowUps: value })}
              />
            </Field>
          </div>

          <div className="max-w-xl">
            <Field
              label="What to say"
              hint={`${draft.followUp.instructions.length}/500`}
              htmlFor="fu-instructions"
            >
              <Textarea
                id="fu-instructions"
                rows={2}
                maxLength={500}
                value={draft.followUp.instructions}
                onChange={(event) => update("followUp", { instructions: event.target.value })}
                placeholder="e.g. Check if they still want to book for Saturday."
                className="resize-none text-xs sm:text-sm"
              />
            </Field>
          </div>
        </div>
      </div>
    </SectionBlock>
  );
}
