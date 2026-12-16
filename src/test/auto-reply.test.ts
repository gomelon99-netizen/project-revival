import { describe, expect, it } from "vitest";

import { nudgeFor, shouldAutoReply } from "@/lib/auto-reply";

const NOW = 1_800_000_000_000;
const HOUR = 60 * 60 * 1000;
const incoming = {
  assignedToAi: true,
  live: true,
  jid: "447911123456@s.whatsapp.net",
  fromMe: false,
  type: "text",
  content: "Are you open tomorrow?",
  sentAtMs: NOW - 1000,
  nowMs: NOW,
  aiRepliesInLastHour: 0,
};

describe("automatic AI replies", () => {
  it("answer a new text from a contact in a conversation assigned to the AI", () => {
    expect(shouldAutoReply(incoming)).toBe(true);
  });

  it("never answer a conversation that is not assigned to the AI", () => {
    expect(shouldAutoReply({ ...incoming, assignedToAi: false })).toBe(false);
  });

  it("never answer old history, the owner's own messages, groups or non-text messages", () => {
    expect(shouldAutoReply({ ...incoming, live: false })).toBe(false);
    expect(shouldAutoReply({ ...incoming, sentAtMs: NOW - 10 * 60 * 1000 })).toBe(false);
    expect(shouldAutoReply({ ...incoming, fromMe: true })).toBe(false);
    expect(shouldAutoReply({ ...incoming, jid: "12345678-87654321@g.us" })).toBe(false);
    expect(shouldAutoReply({ ...incoming, type: "image", content: "" })).toBe(false);
  });

  it("stop after six replies in an hour", () => {
    expect(shouldAutoReply({ ...incoming, aiRepliesInLastHour: 5 })).toBe(true);
    expect(shouldAutoReply({ ...incoming, aiRepliesInLastHour: 6 })).toBe(false);
  });
});

describe("nudges", () => {
  const quiet = {
    jid: "447911123456@s.whatsapp.net",
    lastDirection: "outgoing" as const,
    lastMessageAtMs: NOW - 25 * HOUR,
    quietPeriodMs: 24 * HOUR,
    nowMs: NOW,
    assignedToAi: true,
    followUpAlreadySent: false,
  };

  it("follow up once with a contact who went quiet after our message", () => {
    expect(nudgeFor(quiet)).toBe("follow_up_contact");
    expect(nudgeFor({ ...quiet, followUpAlreadySent: true })).toBeNull();
  });

  it("flag a chat for the owner when the contact is still waiting", () => {
    expect(nudgeFor({ ...quiet, lastDirection: "incoming" })).toBe("needs_owner");
    expect(nudgeFor({ ...quiet, lastDirection: "incoming", assignedToAi: false })).toBe("needs_owner");
  });

  it("do nothing before the quiet period ends, in groups, or to contacts in chats the AI doesn't handle", () => {
    expect(nudgeFor({ ...quiet, lastMessageAtMs: NOW - 23 * HOUR })).toBeNull();
    expect(nudgeFor({ ...quiet, jid: "12345678-87654321@g.us" })).toBeNull();
    expect(nudgeFor({ ...quiet, assignedToAi: false })).toBeNull();
  });
});
