import { isGroupJid } from "./format";

/** An incoming message older than this is history, not something to answer now. */
export const AUTO_REPLY_MAX_AGE_MS = 5 * 60 * 1000;
/** Stops two automatic systems from answering each other forever. */
export const AUTO_REPLY_MAX_PER_HOUR = 6;

/** Whether the AI may answer this message by itself. Anything unclear means no. */
export function shouldAutoReply(input: {
  assignedToAi: boolean;
  /** False for messages arriving from a history sync. */
  live: boolean;
  jid: string;
  fromMe: boolean;
  type: string;
  content: string;
  sentAtMs: number;
  nowMs: number;
  aiRepliesInLastHour: number;
}): boolean {
  if (!input.assignedToAi || !input.live || input.fromMe) return false;
  if (isGroupJid(input.jid)) return false;
  if (input.type !== "text" || input.content.trim().length === 0) return false;
  if (input.nowMs - input.sentAtMs > AUTO_REPLY_MAX_AGE_MS) return false;
  return input.aiRepliesInLastHour < AUTO_REPLY_MAX_PER_HOUR;
}

export type Nudge = "follow_up_contact" | "needs_owner" | null;

/**
 * What a quiet conversation needs. The contact gets one follow-up when the last word was ours and
 * they have not answered for the quiet period; the owner gets a flag when the last word was the
 * contact's and nobody (the AI included) has answered for that long.
 */
export function nudgeFor(input: {
  jid: string;
  lastDirection: "incoming" | "outgoing";
  lastMessageAtMs: number;
  quietPeriodMs: number;
  nowMs: number;
  assignedToAi: boolean;
  /** A follow-up was already sent since the last message, so the contact is not chased twice. */
  followUpAlreadySent: boolean;
}): Nudge {
  if (isGroupJid(input.jid)) return null;
  if (input.nowMs - input.lastMessageAtMs < input.quietPeriodMs) return null;
  if (input.lastDirection === "incoming") return "needs_owner";
  if (!input.assignedToAi || input.followUpAlreadySent) return null;
  return "follow_up_contact";
}
