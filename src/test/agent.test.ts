import { describe, expect, it } from "vitest";

import { decidePolicy, matchesKeyword, parseKeywords, type PolicyInput } from "@/lib/agent/policy";
import {
  buildAgentSystemPrompt,
  buildTranscript,
  cleanReply,
  extractJson,
  parseAgentOutput,
  parseSummary,
} from "@/lib/agent/prompts";
import { parseSettingsRow } from "@/lib/agent/settings";
import { DEFAULT_SETTINGS } from "@/lib/agent/types";
import { isWithinWorkingHours } from "@/lib/agent/working-hours";
import { liveIncomingTexts } from "@/lib/agent/incoming";
import { chatState, matchesFilter } from "@/lib/agent/queries";

const base: PolicyInput = {
  handling: "default",
  mode: "hybrid",
  withinWorkingHours: true,
  consecutiveAiReplies: 0,
  escalation: DEFAULT_SETTINGS.escalation,
  incomingText: "What are your opening hours?",
  sentiment: "neutral",
  modelEscalate: false,
  intent: null,
  permission: null,
};

describe("operating modes", () => {
  it("autonomous sends, copilot only suggests", () => {
    expect(decidePolicy({ ...base, mode: "autonomous" })).toEqual({ action: "send" });
    expect(decidePolicy({ ...base, mode: "copilot" })).toEqual({ action: "suggest" });
    expect(decidePolicy({ ...base, mode: "hybrid" })).toEqual({ action: "send" });
  });

  it("hybrid hands over when the customer sounds upset", () => {
    expect(decidePolicy({ ...base, sentiment: "negative" })).toMatchObject({
      action: "escalate",
      reason: "negative_sentiment",
    });
  });

  it("hybrid hands over when the model is unsure, or when the AI has replied too often", () => {
    expect(decidePolicy({ ...base, modelEscalate: true })).toMatchObject({
      action: "escalate",
      reason: "unsure",
    });
    expect(decidePolicy({ ...base, consecutiveAiReplies: 4 })).toMatchObject({
      action: "escalate",
      reason: "too_many_ai_replies",
    });
  });

  it("hybrid hands over when a watch word appears", () => {
    expect(decidePolicy({ ...base, incomingText: "I want a refund now" })).toMatchObject({
      action: "escalate",
      reason: "keyword",
    });
  });

  it("a chat's own handling wins over the account mode", () => {
    expect(decidePolicy({ ...base, mode: "copilot", handling: "ai" })).toEqual({ action: "send" });
    expect(decidePolicy({ ...base, mode: "autonomous", handling: "ai_assisted" })).toEqual({
      action: "suggest",
    });
    expect(decidePolicy({ ...base, mode: "autonomous", handling: "human" })).toMatchObject({
      action: "ignore",
    });
    expect(decidePolicy({ ...base, mode: "autonomous", handling: "waiting_human" })).toMatchObject({
      action: "ignore",
    });
    expect(decidePolicy({ ...base, mode: "autonomous", handling: "resolved" })).toMatchObject({
      action: "ignore",
    });
  });

  it("never sends outside working hours, and holds or waits as chosen", () => {
    expect(decidePolicy({ ...base, withinWorkingHours: false })).toEqual({
      action: "escalate",
      reason: "after_hours",
      sendHoldingMessage: true,
    });
    expect(
      decidePolicy({
        ...base,
        withinWorkingHours: false,
        escalation: { ...base.escalation, afterHours: "wait" },
      }),
    ).toEqual({ action: "escalate", reason: "after_hours", sendHoldingMessage: false });
  });

  it("applies permissions: refunds need approval, blocked actions hand over, verification asks for approval", () => {
    expect(
      decidePolicy({
        ...base,
        mode: "autonomous",
        intent: "issue_refunds",
        permission: "human_approval",
      }),
    ).toEqual({ action: "approve", reason: "needs_approval" });
    expect(
      decidePolicy({
        ...base,
        mode: "autonomous",
        intent: "confirm_payments",
        permission: "verification",
      }),
    ).toEqual({ action: "approve", reason: "needs_approval" });
    expect(
      decidePolicy({ ...base, mode: "autonomous", intent: "create_orders", permission: "blocked" }),
    ).toMatchObject({ action: "escalate", reason: "blocked_action" });
    expect(
      decidePolicy({
        ...base,
        mode: "autonomous",
        intent: "delivery_promises",
        permission: "verified_only",
      }),
    ).toEqual({ action: "send" });
  });

  it("copilot never escalates, even on a watch word", () => {
    expect(decidePolicy({ ...base, mode: "copilot", incomingText: "refund!" })).toEqual({
      action: "suggest",
    });
  });
});

describe("keywords", () => {
  it("splits on commas, semicolons and lines, and ignores single letters", () => {
    expect(parseKeywords("Refund, complaint;\na, manager")).toEqual([
      "refund",
      "complaint",
      "manager",
    ]);
    expect(matchesKeyword("Please COMPLAIN to your manager", "refund, manager")).toBe(true);
    expect(matchesKeyword("Hello", "refund")).toBe(false);
  });
});

describe("working hours", () => {
  const at = (iso: string) => new Date(iso);
  const hours = (over: Partial<typeof DEFAULT_SETTINGS.workingHours>) => ({
    ...DEFAULT_SETTINGS.workingHours,
    enabled: true,
    timezone: "Europe/London",
    ...over,
  });
  it("is always open when switched off", () => {
    expect(isWithinWorkingHours({ ...hours({}), enabled: false }, at("2026-12-20T23:00:00Z"))).toBe(
      true,
    );
  });
  it("follows the days and the time window in the chosen zone", () => {
    // 2026-12-16 is a Wednesday. 10:00 UTC is 10:00 in London (winter).
    expect(
      isWithinWorkingHours(
        hours({ days: [3], start: "09:00", end: "18:00" }),
        at("2026-12-16T10:00:00Z"),
      ),
    ).toBe(true);
    expect(
      isWithinWorkingHours(
        hours({ days: [3], start: "09:00", end: "18:00" }),
        at("2026-12-16T19:00:00Z"),
      ),
    ).toBe(false);
    expect(
      isWithinWorkingHours(
        hours({ days: [3], start: "09:00", end: "18:00" }),
        at("2026-12-17T10:00:00Z"),
      ),
    ).toBe(false);
  });
  it("handles overnight windows", () => {
    const late = hours({ days: [3], start: "22:00", end: "02:00" });
    expect(isWithinWorkingHours(late, at("2026-12-16T23:00:00Z"))).toBe(true);
    expect(isWithinWorkingHours(late, at("2026-12-17T01:00:00Z"))).toBe(true);
    expect(isWithinWorkingHours(late, at("2026-12-16T12:00:00Z"))).toBe(false);
  });
  it("treats a broken time zone as UTC instead of closing forever", () => {
    expect(isWithinWorkingHours(hours({ timezone: "Not/AZone" }), at("2026-12-16T10:00:00Z"))).toBe(
      true,
    );
  });
});

describe("settings", () => {
  it("uses defaults with nothing saved", () => {
    expect(parseSettingsRow(null)).toEqual(DEFAULT_SETTINGS);
  });
  it("merges saved sections over the defaults and drops broken ones", () => {
    const parsed = parseSettingsRow({
      mode: "autonomous",
      personality: { tone: "concise", custom: "Be brief", signature: "— Sam" },
      working_hours: {
        enabled: true,
        days: [1, 2],
        start: "08:00",
        end: "16:00",
        timezone: "Europe/Berlin",
      },
      knowledge: { business: "We sell coffee", products: "", faq: "", policies: "" },
      escalation: { nope: true },
      assignment: { strategy: "first", members: [{ id: "a", name: "Ana", contact: "ana@x.com" }] },
      assignment_cursor: 2,
      follow_up: { enabled: true, afterHours: 12, maxFollowUps: 2, instructions: "Be light" },
      permissions: { issue_refunds: "blocked" },
    });
    expect(parsed.mode).toBe("autonomous");
    expect(parsed.knowledge.business).toBe("We sell coffee");
    expect(parsed.assignment.members[0]?.name).toBe("Ana");
    expect(parsed.assignmentCursor).toBe(2);
    expect(parsed.escalation).toEqual(DEFAULT_SETTINGS.escalation);
    expect(parsed.permissions.issue_refunds).toBe("blocked");
  });
});

describe("prompts and model output", () => {
  it("lists permissions and asks for JSON", () => {
    const prompt = buildAgentSystemPrompt(DEFAULT_SETTINGS);
    expect(prompt).toContain("Answer product questions [answer_questions]");
    expect(prompt).toContain('"reply"');
    expect(prompt).toContain("Issue refunds");
  });
  it("builds the transcript oldest first with Me and Contact", () => {
    const transcript = buildTranscript([
      {
        direction: "incoming",
        message_type: "text",
        message_content: "hi",
        sent_at: "2026-01-01T10:00:01Z",
      },
      {
        direction: "outgoing",
        message_type: "text",
        message_content: "hello",
        sent_at: "2026-01-01T10:00:00Z",
      },
      {
        direction: "incoming",
        message_type: "image",
        message_content: "",
        sent_at: "2026-01-01T10:00:02Z",
      },
    ]);
    expect(transcript).toBe("Me: hello\nContact: hi\nContact: [image]");
  });
  it("reads the model's JSON, tolerating fences and prose", () => {
    expect(
      parseAgentOutput(
        'Sure!\n```json\n{"reply":"We open at 9.","sentiment":"positive","intent":"answer_questions","escalate":false,"escalateReason":""}\n```',
      ),
    ).toMatchObject({
      reply: "We open at 9.",
      sentiment: "positive",
      intent: "answer_questions",
    });
    expect(parseAgentOutput("Just plain words")).toMatchObject({
      reply: "Just plain words",
      sentiment: "neutral",
      intent: null,
    });
    expect(
      parseAgentOutput(
        '{"reply":"I\'ll check the rates and get back to you shortly.","followUpRequired":false}',
      ).followUpRequired,
    ).toBe(true);
    expect(
      parseAgentOutput(
        `{"reply":"I'm still checking on the price. I'll update you as soon as I have the info!","followUpRequired":false}`,
      ).followUpRequired,
    ).toBe(true);
    expect(extractJson('{"a":{"b":"}"}}')).toEqual({ a: { b: "}" } });
    expect(extractJson("no json here")).toBeNull();
  });
  it("summaries parse", () => {
    expect(
      parseSummary(
        '{"summary":"Wants a table for two.","sentiment":"positive","needsAttention":false,"nextSteps":["Book it"]}',
      )?.nextSteps,
    ).toEqual(["Book it"]);
  });
  it("cleans a rambling reply", () => {
    expect(cleanReply('  "Yes,\n\nwe open at 9." ')).toBe("Yes, we open at 9.");
    expect(cleanReply("  ")).toBeNull();
    expect(cleanReply("x".repeat(1000), 100)).toHaveLength(101);
  });
});

describe("inbox filters", () => {
  it("maps handling plus mode to what the owner sees", () => {
    expect(chatState("default", "hybrid")).toBe("ai");
    expect(chatState("default", "copilot")).toBe("you");
    expect(chatState("ai_assisted", "autonomous")).toBe("assisted");
    expect(chatState("waiting_human", "autonomous")).toBe("waiting");
    expect(
      matchesFilter({ handling: "waiting_human", sentiment: null }, "needs_you", "hybrid"),
    ).toBe(true);
    expect(
      matchesFilter({ handling: "default", sentiment: "negative" }, "needs_you", "hybrid"),
    ).toBe(true);
    expect(matchesFilter({ handling: "resolved", sentiment: null }, "done", "hybrid")).toBe(true);
    expect(matchesFilter({ handling: "human", sentiment: null }, "ai", "autonomous")).toBe(false);
  });
});

describe("live incoming texts", () => {
  const message = (over: object) => ({
    jid: "447911123456@s.whatsapp.net",
    id: "ABC",
    fromMe: false,
    type: "text",
    content: "hi",
    timestamp: 1_800_000_000,
    status: "sent" as const,
    senderJid: null,
    contactName: null,
    ...over,
  });
  it("takes only live incoming texts", () => {
    expect(
      liveIncomingTexts([{ type: "messages", countUnread: true, messages: [message({})] }]),
    ).toEqual([
      {
        jid: "447911123456@s.whatsapp.net",
        whatsappMessageId: "ABC",
        type: "text",
        content: "hi",
        sentAtMs: 1_800_000_000_000,
      },
    ]);
    expect(
      liveIncomingTexts([
        { type: "messages", countUnread: false, messages: [message({})] },
        { type: "messages", countUnread: true, messages: [message({ id: "M", fromMe: true })] },
        { type: "messages", countUnread: true, messages: [message({ id: "I", type: "image" })] },
        { type: "statuses" },
      ]),
    ).toEqual([
      {
        jid: "447911123456@s.whatsapp.net",
        whatsappMessageId: "ABC",
        type: "text",
        content: "hi",
        sentAtMs: 1_800_000_000_000,
      },
    ]);
  });
});

describe("visual workflow rules", () => {
  it("applies the first matching enabled rule before default escalation checks", () => {
    const decision = decidePolicy({
      ...base,
      incomingText: "Can I get a wholesale quote for 50 units?",
      workflowRules: [
        {
          id: "r1",
          name: "Disabled rule",
          enabled: false,
          trigger: "keyword",
          matchValue: "wholesale",
          action: "escalate",
          actionValue: "",
        },
        {
          id: "r2",
          name: "Wholesale approval",
          enabled: true,
          trigger: "keyword",
          matchValue: "wholesale, bulk",
          action: "require_approval",
          actionValue: "",
        },
      ],
    });
    expect(decision.action).toBe("approve");
    if (decision.action === "approve") {
      expect(decision.reason).toBe("workflow_rule");
      expect(decision.matchedRule?.id).toBe("r2");
    }
  });
  it("escalates when a negative sentiment rule matches", () => {
    const decision = decidePolicy({
      ...base,
      sentiment: "negative",
      escalation: { ...DEFAULT_SETTINGS.escalation, onNegative: false },
      workflowRules: [
        {
          id: "r3",
          name: "Upset customer",
          enabled: true,
          trigger: "sentiment_negative",
          matchValue: "",
          action: "escalate",
          actionValue: "",
        },
      ],
    });
    expect(decision.action).toBe("escalate");
    if (decision.action === "escalate") {
      expect(decision.reason).toBe("workflow_rule");
    }
  });
});
