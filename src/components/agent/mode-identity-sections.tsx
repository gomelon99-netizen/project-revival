import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { Field, SectionBlock } from "@/components/agent/agent-sections";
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
import { TONES, TONE_INFO, type AgentMode, type AgentSettings, type Tone } from "@/lib/agent/types";
import { cn } from "@/lib/utils";

type UpdateSection = <K extends keyof AgentSettings>(
  key: K,
  patch: Partial<AgentSettings[K]>,
) => void;

export const PLAIN_MODES: Record<
  AgentMode,
  { label: string; tagline: string; description: string }
> = {
  autonomous: {
    label: "Reply automatically",
    tagline: "Handles everyday messages on its own",
    description:
      "Your assistant replies to customers straight away, answers questions, and only passes a chat to you when needed.",
  },
  hybrid: {
    label: "Reply & ask me when unsure",
    tagline: "Recommended — handles routine chats, checks on sensitive ones",
    description:
      "Your assistant answers everyday questions automatically, and asks for your approval or hands over when something is sensitive or unclear.",
  },
  copilot: {
    label: "Draft replies only",
    tagline: "You review and send every message",
    description:
      "Your assistant reads incoming messages and writes suggested replies for you, but never sends anything to a customer without you.",
  },
};

const MODE_ORDER: readonly AgentMode[] = ["autonomous", "hybrid", "copilot"];

export function ModeSection({
  draft,
  disabled,
  onSetMode,
}: {
  draft: AgentSettings;
  disabled: boolean;
  onSetMode: (mode: AgentSettings["mode"]) => void;
}) {
  const selectedMode = PLAIN_MODES[draft.mode] ?? PLAIN_MODES.hybrid;

  if (disabled) {
    return (
      <SectionBlock>
        <div className="divide-y divide-border border-y border-border">
          <div className="py-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">Reply mode</p>
            <p className="mt-1 text-sm font-semibold text-foreground">{selectedMode.label}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">{selectedMode.tagline}</p>
          </div>
          <div className="py-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">What happens</p>
            <p className="mt-1 max-w-xl text-xs leading-relaxed text-foreground sm:text-[13px]">
              {selectedMode.description}
            </p>
          </div>
        </div>
      </SectionBlock>
    );
  }

  return (
    <SectionBlock>
      <Field label="How should your assistant reply?" htmlFor="agent-mode-select">
        <Select
          value={draft.mode}
          onValueChange={(value) => onSetMode(value as AgentSettings["mode"])}
        >
          <SelectTrigger id="agent-mode-select" className="h-10 w-full max-w-md text-xs sm:text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MODE_ORDER.map((key) => {
              const info = PLAIN_MODES[key];
              return (
                <SelectItem key={key} value={key}>
                  <span className="font-medium">{info.label}</span>
                  <span className="text-muted-foreground"> — {info.tagline}</span>
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </Field>

      <p className="max-w-xl text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
        {selectedMode.description}
      </p>
    </SectionBlock>
  );
}

export function AssistantSection({
  draft,
  disabled,
  update,
}: {
  draft: AgentSettings;
  disabled: boolean;
  update: UpdateSection;
}) {
  const toneInfo = TONE_INFO[draft.personality.tone];

  if (disabled) {
    return (
      <SectionBlock>
        <div className="divide-y divide-border border-y border-border">
          <div className="grid grid-cols-1 gap-4 py-3.5 sm:grid-cols-2">
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-muted-foreground">Assistant name</p>
              <p className="mt-0.5 break-words text-sm text-foreground">
                {draft.personality.name.trim() || "Not set"}
              </p>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-muted-foreground">Job role</p>
              <p className="mt-0.5 break-words text-sm text-foreground">
                {draft.personality.role.trim() || "Not set"}
              </p>
            </div>
          </div>

          <div className="py-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">About your assistant</p>
            <p className="mt-1 max-w-xl whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground sm:text-sm">
              {draft.personality.persona.trim() || "No description added yet."}
            </p>
          </div>

          <div className="py-3.5">
            <div className="flex items-center justify-between gap-4">
              <p className="text-[11px] font-medium text-muted-foreground">Welcome message</p>
              <span className="text-xs font-medium text-foreground">
                {draft.greeting.enabled ? "On" : "Off"}
              </span>
            </div>
            {draft.greeting.enabled && (
              <p className="mt-1 max-w-xl whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground sm:text-sm">
                {draft.greeting.message.trim() || "No welcome message set."}
              </p>
            )}
          </div>

          <div className="py-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">Tone</p>
            <p className="mt-1 text-sm font-medium text-foreground">{toneInfo.label}</p>
            <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-muted-foreground">
              {toneInfo.guidance}
            </p>
          </div>

          <div className="py-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">Extra writing notes</p>
            <p className="mt-1 max-w-xl whitespace-pre-wrap break-words text-xs leading-relaxed text-foreground sm:text-sm">
              {draft.personality.custom.trim() || "None set"}
            </p>
          </div>

          <div className="py-3.5">
            <p className="text-[11px] font-medium text-muted-foreground">Message sign-off</p>
            <p className="mt-1 break-words text-xs text-foreground sm:text-sm">
              {draft.personality.signature.trim() || "No sign-off"}
            </p>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-3 pt-1 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-foreground sm:text-sm">
              Products, prices &amp; opening hours
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Your assistant reads these automatically from your Business profile.
            </p>
          </div>
          <Button asChild variant="outline" size="sm" className="h-8 shrink-0 rounded-md text-xs">
            <Link to="/commerce" search={{ menu: "profile" }}>
              Open Business <ArrowUpRight className="size-3.5" />
            </Link>
          </Button>
        </div>
      </SectionBlock>
    );
  }

  return (
    <SectionBlock>
      <div className="grid max-w-xl gap-4 sm:grid-cols-2">
        <Field label="Assistant name" htmlFor="identity-name">
          <Input
            id="identity-name"
            className="h-9 text-xs sm:text-sm"
            maxLength={120}
            value={draft.personality.name}
            onChange={(event) => update("personality", { name: event.target.value })}
            placeholder="e.g. Amina"
          />
        </Field>
        <Field label="Job role" htmlFor="identity-role">
          <Input
            id="identity-role"
            className="h-9 text-xs sm:text-sm"
            maxLength={120}
            value={draft.personality.role}
            onChange={(event) => update("personality", { role: event.target.value })}
            placeholder="e.g. customer support"
          />
        </Field>
      </div>

      <div className="max-w-xl">
        <Field
          label="About your assistant"
          hint={`${draft.personality.persona.length}/1,000`}
          htmlFor="identity-persona"
        >
          <Textarea
            id="identity-persona"
            rows={3}
            maxLength={1000}
            value={draft.personality.persona}
            onChange={(event) => update("personality", { persona: event.target.value })}
            placeholder="Describe how your assistant should treat customers and represent your business."
            className="resize-y text-xs sm:text-sm"
          />
        </Field>
      </div>

      <div className="max-w-xl space-y-3 border-t border-border pt-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Label htmlFor="greeting-enabled" className="text-xs font-medium sm:text-sm">
              Welcome message
            </Label>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Sent when greeting a new customer conversation.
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
          placeholder="Hi! Thanks for messaging us. How can we help today?"
          className="resize-none text-xs sm:text-sm"
        />
      </div>

      <div className="space-y-5 border-t border-border pt-5">
        <Field label="Tone">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tone">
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
                    "cursor-pointer whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-medium transition-colors sm:py-2 sm:text-[13px]",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:bg-muted/50",
                  )}
                >
                  {TONE_INFO[tone].label}
                </button>
              );
            })}
          </div>
        </Field>
        <p className="-mt-3 max-w-xl text-xs leading-relaxed text-muted-foreground">
          {toneInfo.guidance}
        </p>

        <div className="max-w-xl">
          <Field
            label="Extra writing notes"
            hint={`${draft.personality.custom.length}/600`}
            htmlFor="personality-custom"
          >
            <Textarea
              id="personality-custom"
              rows={2}
              maxLength={600}
              value={draft.personality.custom}
              onChange={(event) => update("personality", { custom: event.target.value })}
              placeholder="e.g. Keep replies short and never guess prices."
              className="resize-none text-xs sm:text-sm"
            />
          </Field>
        </div>

        <div className="max-w-sm">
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
              placeholder="Optional (e.g. — Sarah's Bakery)"
            />
          </Field>
        </div>
      </div>
    </SectionBlock>
  );
}
