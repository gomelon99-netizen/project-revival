import { ArrowDown, ArrowRight, ArrowUp, Plus, Trash2 } from "lucide-react";

import { SectionBlock } from "@/components/agent/agent-sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  ACTIONS,
  type AgentSettings,
  type WorkflowAction,
  type WorkflowRule,
  type WorkflowTrigger,
} from "@/lib/agent/types";
import { cn } from "@/lib/utils";

const TRIGGER_LABELS: Record<WorkflowTrigger, { label: string; hint: string }> = {
  keyword: { label: "Message contains", hint: "Comma-separated keywords" },
  sentiment_negative: { label: "Customer sounds upset", hint: "Negative sentiment detected" },
  intent: { label: "Customer intent is", hint: "Matched business action" },
  after_hours: { label: "Outside working hours", hint: "When schedule is closed" },
  unsure: { label: "AI is unsure", hint: "Missing verified facts" },
};

const ACTION_LABELS: Record<WorkflowAction, { label: string; color: string }> = {
  send_reply: { label: "Send AI reply directly", color: "text-success" },
  require_approval: { label: "Ask for approval first", color: "text-warning" },
  escalate: { label: "Hand over to a human", color: "text-destructive" },
  assign_member: { label: "Assign to teammate", color: "text-primary-ink" },
  insert_note: { label: "Flag with internal note", color: "text-warning" },
};

const STARTER_RULES: Omit<WorkflowRule, "id">[] = [
  {
    name: "Refund requests need approval",
    enabled: true,
    trigger: "intent",
    matchValue: "issue_refunds",
    action: "require_approval",
    actionValue: "",
  },
  {
    name: "Escalate VIP & wholesale",
    enabled: true,
    trigger: "keyword",
    matchValue: "wholesale, bulk order, invoice",
    action: "escalate",
    actionValue: "",
  },
  {
    name: "Upset customer handover",
    enabled: true,
    trigger: "sentiment_negative",
    matchValue: "",
    action: "escalate",
    actionValue: "",
  },
];

export function WorkflowRulesSection({
  draft,
  onChange,
  onUseStarters,
  disabled,
}: {
  draft: AgentSettings;
  onChange: (rules: WorkflowRule[]) => void;
  onUseStarters?: () => void;
  disabled: boolean;
}) {
  const rules = draft.knowledge.workflowRules ?? [];

  const addRule = () => {
    onChange([
      ...rules,
      {
        id: `wf_${crypto.randomUUID().slice(0, 8)}`,
        name: "New routing rule",
        enabled: true,
        trigger: "keyword",
        matchValue: "",
        action: "require_approval",
        actionValue: "",
      },
    ]);
  };

  const addStarters = () => {
    const existing = new Set(rules.map((r) => r.name.toLowerCase()));
    const fresh = STARTER_RULES.filter((s) => !existing.has(s.name.toLowerCase())).map((s) => ({
      ...s,
      id: `wf_${crypto.randomUUID().slice(0, 8)}`,
    }));
    onChange([...rules, ...fresh]);
    onUseStarters?.();
  };

  const updateRule = (id: string, patch: Partial<WorkflowRule>) => {
    onChange(rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)));
  };

  const removeRule = (id: string) => {
    onChange(rules.filter((rule) => rule.id !== id));
  };

  const moveRule = (index: number, delta: -1 | 1) => {
    const next = [...rules];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const temp = next[index]!;
    next[index] = next[target]!;
    next[target] = temp;
    onChange(next);
  };

  if (disabled) {
    return (
      <SectionBlock>
        {rules.length === 0 ? (
          <div className="border-y border-dashed border-border py-10 text-center">
            <p className="text-sm font-medium text-foreground">No workflow rules yet</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
              Create custom WHEN → THEN rules above or start from common templates.
            </p>
            <div className="mt-4 flex justify-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addStarters}
                className="h-8 text-xs"
              >
                Add starter rules
              </Button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-border border-y border-border">
            {rules.map((rule, index) => (
              <div key={rule.id} className={cn("space-y-1.5 py-4", !rule.enabled && "opacity-55")}>
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-sm font-medium text-foreground">
                    <span className="mr-2 font-mono text-[11px] text-muted-foreground">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {rule.name || "Untitled rule"}
                  </p>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {rule.enabled ? "Active" : "Paused"}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  When{" "}
                  <span className="text-foreground">
                    {TRIGGER_LABELS[rule.trigger].label}
                    {rule.matchValue ? ` (${rule.matchValue})` : ""}
                  </span>{" "}
                  →{" "}
                  <span className={cn("font-medium", ACTION_LABELS[rule.action].color)}>
                    {ACTION_LABELS[rule.action].label}
                    {rule.actionValue ? ` (${rule.actionValue})` : ""}
                  </span>
                </p>
              </div>
            ))}
          </div>
        )}
      </SectionBlock>
    );
  }

  return (
    <SectionBlock
      action={
        rules.length > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-md text-xs"
            onClick={addRule}
          >
            <Plus className="size-3.5" /> Add rule
          </Button>
        ) : undefined
      }
    >
      {rules.length === 0 ? (
        <div className="border-y border-dashed border-border py-10 text-center">
          <p className="text-sm font-medium text-foreground">No workflow rules yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
            Add starter rules or create your own WHEN → THEN routing rule.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addStarters}
              className="h-8 text-xs"
            >
              Add starter rules
            </Button>
            <Button type="button" size="sm" onClick={addRule} className="h-8 text-xs">
              <Plus className="size-3.5" /> Create rule
            </Button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {rules.map((rule, index) => (
            <div
              key={rule.id}
              className={cn("space-y-3 py-5 transition-opacity", !rule.enabled && "opacity-55")}
            >
              {/* Rule header */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <Input
                    value={rule.name}
                    maxLength={100}
                    aria-label={`Rule ${index + 1} name`}
                    onChange={(e) => updateRule(rule.id, { name: e.target.value })}
                    className="h-8 w-full min-w-0 border-0 bg-transparent px-1 text-sm font-semibold shadow-none focus-visible:bg-muted/40 focus-visible:ring-0 sm:max-w-xs"
                  />
                </div>
                <div className="flex shrink-0 items-center justify-end gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 text-muted-foreground"
                    aria-label="Move rule up"
                    disabled={disabled || index === 0}
                    onClick={() => moveRule(index, -1)}
                  >
                    <ArrowUp className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 text-muted-foreground"
                    aria-label="Move rule down"
                    disabled={disabled || index === rules.length - 1}
                    onClick={() => moveRule(index, 1)}
                  >
                    <ArrowDown className="size-3.5" />
                  </Button>
                  <Switch
                    checked={rule.enabled}
                    aria-label={`Enable rule ${rule.name}`}
                    onCheckedChange={(checked) => updateRule(rule.id, { enabled: checked })}
                    className="mx-1"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 text-muted-foreground hover:text-destructive"
                    aria-label={`Delete rule ${rule.name}`}
                    onClick={() => removeRule(rule.id)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>

              {/* Visual WHEN -> THEN connector row */}
              <div className="grid min-w-0 gap-3 pl-1 sm:pl-6 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-center">
                {/* WHEN */}
                <div className="min-w-0 space-y-2 border-l-2 border-border pl-3">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    When
                  </span>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Select
                      value={rule.trigger}
                      onValueChange={(value) =>
                        updateRule(rule.id, {
                          trigger: value as WorkflowTrigger,
                          matchValue:
                            value === "intent" ? (ACTIONS[0]?.key ?? "answer_questions") : "",
                        })
                      }
                    >
                      <SelectTrigger className="h-9 flex-1 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(TRIGGER_LABELS) as WorkflowTrigger[]).map((key) => (
                          <SelectItem key={key} value={key}>
                            {TRIGGER_LABELS[key].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {rule.trigger === "keyword" && (
                      <Input
                        value={rule.matchValue}
                        maxLength={200}
                        placeholder="e.g. refund, bulk, urgent"
                        onChange={(e) => updateRule(rule.id, { matchValue: e.target.value })}
                        className="h-9 flex-1 text-xs"
                      />
                    )}
                    {rule.trigger === "intent" && (
                      <Select
                        value={rule.matchValue || ACTIONS[0]?.key}
                        onValueChange={(value) => updateRule(rule.id, { matchValue: value })}
                      >
                        <SelectTrigger className="h-9 flex-1 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ACTIONS.map((action) => (
                            <SelectItem key={action.key} value={action.key}>
                              {action.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>

                {/* Flow arrow */}
                <div className="hidden justify-center lg:flex">
                  <ArrowRight className="size-4 text-primary-ink" />
                </div>

                {/* THEN */}
                <div className="min-w-0 space-y-2 border-l-2 border-primary/40 pl-3">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-primary-ink">
                    Then
                  </span>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Select
                      value={rule.action}
                      onValueChange={(value) =>
                        updateRule(rule.id, { action: value as WorkflowAction })
                      }
                    >
                      <SelectTrigger
                        className={cn(
                          "h-9 flex-1 text-xs font-medium",
                          ACTION_LABELS[rule.action].color,
                        )}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(Object.keys(ACTION_LABELS) as WorkflowAction[]).map((key) => (
                          <SelectItem key={key} value={key}>
                            {ACTION_LABELS[key].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {(rule.action === "assign_member" || rule.action === "insert_note") && (
                      <Input
                        value={rule.actionValue}
                        maxLength={500}
                        placeholder={
                          rule.action === "assign_member" ? "Member name" : "Internal note text"
                        }
                        onChange={(e) => updateRule(rule.id, { actionValue: e.target.value })}
                        className="h-9 flex-1 text-xs"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionBlock>
  );
}
