import {
  effectiveMode,
  type ActionKey,
  type AgentMode,
  type Handling,
  type PermissionLevel,
  type Sentiment,
  type WorkflowRule,
} from "./types";

export type EscalationReason =
  | "keyword"
  | "negative_sentiment"
  | "unsure"
  | "too_many_ai_replies"
  | "after_hours"
  | "needs_approval"
  | "blocked_action"
  | "rate_limited"
  | "workflow_rule";

export const ESCALATION_LABELS: Record<EscalationReason, string> = {
  keyword: "Matched a word you watch for",
  negative_sentiment: "The customer seems upset",
  unsure: "The AI wasn't sure",
  too_many_ai_replies: "The AI has replied several times in a row",
  after_hours: "Outside your working hours",
  needs_approval: "Your permissions ask for approval",
  blocked_action: "The AI isn't allowed to do this",
  rate_limited: "Too many automatic replies this hour",
  workflow_rule: "Matched a visual workflow rule",
};

/** What the engine does with one incoming message. */
export type Decision =
  | { action: "ignore"; reason: "human" | "waiting_human" | "resolved" }
  | { action: "send"; matchedRule?: WorkflowRule }
  | { action: "suggest"; matchedRule?: WorkflowRule }
  | { action: "approve"; reason: EscalationReason; matchedRule?: WorkflowRule }
  | {
      action: "escalate";
      reason: EscalationReason;
      sendHoldingMessage: boolean;
      matchedRule?: WorkflowRule;
    };

export interface PolicyInput {
  handling: Handling;
  mode: AgentMode;
  withinWorkingHours: boolean;
  /** How many AI replies in a row came before this message. */
  consecutiveAiReplies: number;
  escalation: {
    keywords: string;
    maxAiReplies: number;
    onNegative: boolean;
    onUnsure: boolean;
    afterHours: "hold" | "wait";
  };
  incomingText: string;
  sentiment: Sentiment;
  /** The model's own flag that a person should take over. */
  modelEscalate: boolean;
  /** What the customer is asking for, as understood by the model. */
  intent: ActionKey | null;
  /** The permission for that intent (null when the model named no action). */
  permission: PermissionLevel | null;
  /** Optional visual workflow rules evaluated before default escalation checks. */
  workflowRules?: WorkflowRule[] | undefined;
}

export function parseKeywords(raw: string): string[] {
  return raw
    .split(/[,;\n]/)
    .map((word) => word.trim().toLowerCase())
    .filter((word) => word.length >= 2);
}

export function matchesKeyword(text: string, raw: string): boolean {
  const lower = text.toLowerCase();
  return parseKeywords(raw).some((word) => lower.includes(word));
}

export function matchWorkflowRule(
  rules: WorkflowRule[] | undefined,
  input: Pick<
    PolicyInput,
    "incomingText" | "sentiment" | "intent" | "withinWorkingHours" | "modelEscalate"
  >,
): WorkflowRule | null {
  if (!rules || rules.length === 0) return null;
  for (const rule of rules) {
    if (!rule.enabled) continue;
    switch (rule.trigger) {
      case "keyword":
        if (rule.matchValue.trim() && matchesKeyword(input.incomingText, rule.matchValue)) {
          return rule;
        }
        break;
      case "sentiment_negative":
        if (input.sentiment === "negative") return rule;
        break;
      case "intent":
        if (rule.matchValue.trim() && input.intent === rule.matchValue.trim()) {
          return rule;
        }
        break;
      case "after_hours":
        if (!input.withinWorkingHours) return rule;
        break;
      case "unsure":
        if (input.modelEscalate) return rule;
        break;
    }
  }
  return null;
}

/**
 * The single place that turns "what the customer said" plus "how this account is set up" into one
 * of four outcomes. Autonomous sends, hybrid sends or hands over, copilot only suggests. The chat's
 * own handling wins over the account mode; permissions and custom workflow rules can adjust outcomes.
 */
export function decidePolicy(input: PolicyInput): Decision {
  if (
    input.handling === "human" ||
    input.handling === "waiting_human" ||
    input.handling === "resolved"
  ) {
    return { action: "ignore", reason: input.handling };
  }
  const mode = effectiveMode(input.mode, input.handling);

  if (mode === "copilot") return { action: "suggest" };

  const matchedRule = matchWorkflowRule(input.workflowRules, input);
  if (matchedRule) {
    if (matchedRule.action === "escalate" || matchedRule.action === "assign_member") {
      return {
        action: "escalate",
        reason: "workflow_rule",
        sendHoldingMessage: true,
        matchedRule,
      };
    }
    if (matchedRule.action === "require_approval") {
      return { action: "approve", reason: "workflow_rule", matchedRule };
    }
    if (matchedRule.action === "send_reply") {
      return { action: "send", matchedRule };
    }
  }

  if (input.intent && input.permission === "human_approval")
    return { action: "approve", reason: "needs_approval" };
  if (input.intent && input.permission === "blocked") {
    return { action: "escalate", reason: "blocked_action", sendHoldingMessage: true };
  }

  if (!input.withinWorkingHours) {
    return {
      action: "escalate",
      reason: "after_hours",
      sendHoldingMessage: input.escalation.afterHours === "hold",
    };
  }
  if (matchesKeyword(input.incomingText, input.escalation.keywords)) {
    return { action: "escalate", reason: "keyword", sendHoldingMessage: true };
  }
  if (input.escalation.onNegative && input.sentiment === "negative") {
    return { action: "escalate", reason: "negative_sentiment", sendHoldingMessage: true };
  }
  if (input.escalation.onUnsure && input.modelEscalate) {
    return { action: "escalate", reason: "unsure", sendHoldingMessage: true };
  }
  if (input.consecutiveAiReplies >= input.escalation.maxAiReplies) {
    return { action: "escalate", reason: "too_many_ai_replies", sendHoldingMessage: true };
  }
  if (input.intent && input.permission === "verification") {
    return { action: "approve", reason: "needs_approval" };
  }
  return { action: "send" };
}
