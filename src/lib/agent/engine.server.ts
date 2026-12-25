import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";

import { writeReply } from "../ai-gateway-reply.server";
import { sendThroughLinkService } from "../relay-send.server";
import { decidePolicy, ESCALATION_LABELS, type Decision, type EscalationReason } from "./policy";
import {
  buildAgentSystemPrompt,
  buildAgentUserPrompt,
  buildImmediateFollowUpPrompt,
  buildFollowUpPrompt,
  buildSummaryPrompt,
  buildTranscript,
  cleanReply,
  containsFollowUpPromise,
  CONTEXT_MESSAGES,
  formatKnowledge,
  parseAgentOutput,
  parseSummary,
  type ConversationSummary,
  type AgentOutput,
  type OrderDraft,
} from "./prompts";
import { parseSettingsRow, type AgentSettingsRow } from "./settings";
import { createOrderInKnowledge, phoneFromJid } from "../commerce/catalog";
import type { AgentSettings, CommerceOrder, Handling, OrderStatus, Sentiment } from "./types";
import { effectiveMode } from "./types";
import { isGroupJid } from "../format";
import type { IncomingCandidate } from "./incoming";
import { isWithinWorkingHours } from "./working-hours";

/** An incoming message older than this is history, not something to answer now. */
export const AUTO_REPLY_MAX_AGE_MS = 5 * 60 * 1000;
/** Safety brake on how many automatic messages one account can send in an hour. */
export const MAX_AI_SENDS_PER_HOUR = 20;
const FOLLOW_UP_PER_RUN = 5;
const HOUR_MS = 60 * 60 * 1000;

export type Outcome =
  | { kind: "sent" }
  | { kind: "suggested" }
  | { kind: "escalated"; reason: EscalationReason }
  | { kind: "awaiting_approval"; reason: EscalationReason }
  | { kind: "ignored"; reason: string }
  | { kind: "failed"; detail: string };

const errorText = (error: unknown) => (error instanceof Error ? error.message : "unknown error");
const iso = (date: Date) => date.toISOString();

/* ------------------------------------------------------------------ settings */

export async function loadSettings(userId: string): Promise<AgentSettings> {
  const { data, error } = await supabaseAdmin
    .from("ai_agent_settings")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return parseSettingsRow((data as AgentSettingsRow | null) ?? null);
}

/* --------------------------------------------------------------- conversation */

interface ConversationRow {
  id: string;
  whatsapp_jid: string;
  contact_name: string | null;
  handling: Handling;
  ai_instructions: string | null;
}

async function loadConversation(userId: string, jid: string): Promise<ConversationRow | null> {
  const { data, error } = await supabaseAdmin
    .from("conversations")
    .select("id, whatsapp_jid, contact_name, handling, ai_instructions")
    .eq("user_id", userId)
    .eq("whatsapp_jid", jid)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as ConversationRow | null) ?? null;
}

function buildCustomerContext(
  conversation: { id: string; whatsapp_jid: string },
  settings: AgentSettings,
): string {
  const phone = phoneFromJid(conversation.whatsapp_jid);
  const customer = (settings.knowledge.customers ?? []).find(
    (entry) =>
      entry.whatsappJid === conversation.whatsapp_jid ||
      entry.conversationId === conversation.id ||
      (phone && entry.phone === phone),
  );
  const orders = (settings.knowledge.orders ?? [])
    .filter(
      (order) =>
        order.whatsappJid === conversation.whatsapp_jid ||
        order.conversationId === conversation.id ||
        (phone && order.customerPhone === phone),
    )
    .slice(0, 5);

  const lines: string[] = [];
  if (customer) {
    lines.push(
      `Saved customer: ${customer.name}${customer.address ? ` | Address: ${customer.address}` : ""}${customer.notes ? ` | Notes: ${customer.notes}` : ""}`,
    );
  }
  if (orders.length > 0) {
    lines.push(
      ...orders.map(
        (order) =>
          `Order ${order.orderNumber} (${order.status}, payment: ${order.paymentStatus}, total: ${order.total}): ${order.items.map((item) => `${item.quantity}x ${item.name}${item.variant ? ` (${item.variant})` : ""}`).join(", ")}`,
      ),
    );
  }
  return lines.join("\n");
}

async function recordAiOrder(input: {
  userId: string;
  conversation: { id: string; whatsapp_jid: string; contact_name: string | null };
  settings: AgentSettings;
  orderDraft: OrderDraft;
  status: OrderStatus;
}): Promise<CommerceOrder | null> {
  try {
    // Re-read latest knowledge right before mutating so concurrent edits aren't overwritten.
    const latest = await loadSettings(input.userId);
    const created = createOrderInKnowledge(latest.knowledge, {
      customerName:
        input.orderDraft.customerName?.trim() ||
        input.conversation.contact_name ||
        phoneFromJid(input.conversation.whatsapp_jid) ||
        "WhatsApp customer",
      customerPhone: phoneFromJid(input.conversation.whatsapp_jid),
      conversationId: input.conversation.id,
      whatsappJid: input.conversation.whatsapp_jid,
      deliveryAddress: input.orderDraft.deliveryAddress,
      notes:
        input.orderDraft.notes ||
        (input.status === "pending"
          ? "Captured by AI agent — pending confirmation"
          : "Created by AI agent"),
      status: input.status,
      paymentStatus: "unpaid",
      source: "ai_agent",
      items: input.orderDraft.items.map((item) => ({
        name: item.name,
        variant: item.variant,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
    });
    const { error } = await supabaseAdmin
      .from("ai_agent_settings")
      .update({
        knowledge: created.knowledge as unknown as NonNullable<Json>,
        updated_at: iso(new Date()),
      })
      .eq("user_id", input.userId);
    if (error) {
      console.error(`AI order save failed: ${error.message}`);
      return null;
    }
    return created.order;
  } catch (err) {
    console.error(`AI order creation failed: ${errorText(err)}`);
    return null;
  }
}

async function loadTranscript(conversationId: string) {
  const { data, error } = await supabaseAdmin
    .from("messages")
    .select("direction, message_type, message_content, sent_at")
    .eq("conversation_id", conversationId)
    .order("sent_at", { ascending: false })
    .limit(CONTEXT_MESSAGES);
  if (error) throw new Error(error.message);
  return data;
}

/** AI replies sent in a row at the end of the conversation (stops at the last human message). */
async function consecutiveAiReplies(conversationId: string): Promise<number> {
  const [recent, ai] = await Promise.all([
    supabaseAdmin
      .from("messages")
      .select("whatsapp_message_id, direction")
      .eq("conversation_id", conversationId)
      .order("sent_at", { ascending: false })
      .limit(40),
    supabaseAdmin
      .from("ai_replies")
      .select("whatsapp_message_id")
      .eq("conversation_id", conversationId)
      .eq("kind", "reply")
      .eq("status", "sent")
      .not("whatsapp_message_id", "is", null)
      .limit(200),
  ]);
  if (recent.error) throw new Error(recent.error.message);
  if (ai.error) throw new Error(ai.error.message);
  const aiIds = new Set((ai.data ?? []).map((row) => row.whatsapp_message_id));
  let count = 0;
  for (const message of recent.data ?? []) {
    if (message.direction !== "outgoing" || !aiIds.has(message.whatsapp_message_id)) break;
    count += 1;
  }
  return count;
}

async function sendsInLastHour(userId: string): Promise<number> {
  const { count, error } = await supabaseAdmin
    .from("ai_replies")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "sent")
    .gt("created_at", iso(new Date(Date.now() - HOUR_MS)));
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/* ------------------------------------------------------------------ actions */

async function updateReply(
  replyId: string,
  fields: {
    status:
      "pending" | "sent" | "suggested" | "awaiting_approval" | "escalated" | "failed" | "dismissed";
    reply_text?: string | null;
    detail?: string | null;
    action?: string | null;
    sentiment?: Sentiment | null;
    whatsapp_message_id?: string | null;
    follow_up_required?: boolean;
    follow_up_at?: string | null;
    owner_nudge?: string | null;
  },
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("ai_replies")
    .update({ ...fields, updated_at: iso(new Date()) })
    .eq("id", replyId);
  if (error) console.error(`ai_reply update failed: ${error.message}`);
}

async function sendImmediateFollowUp(
  userId: string,
  conversation: ConversationRow,
  settings: AgentSettings,
): Promise<boolean> {
  const written = await writeReply({
    system: buildAgentSystemPrompt(settings),
    prompt: buildImmediateFollowUpPrompt({
      contactName: conversation.contact_name ?? "unknown",
      transcript: buildTranscript(await loadTranscript(conversation.id)),
      settings,
    }),
  });
  const output = written.text ? parseAgentOutput(written.text) : null;
  let text = output ? cleanReply(output.reply, 900) : null;
  if (text && containsFollowUpPromise(text)) {
    text =
      "I'm sorry, but I don't have the verified information yet. A team member needs to confirm the details for you.";
  }
  if (!text) return false;
  const log = await supabaseAdmin
    .from("ai_replies")
    .insert({
      user_id: userId,
      conversation_id: conversation.id,
      kind: "follow_up",
      status: "pending",
      mode: effectiveMode(settings.mode, conversation.handling),
      reply_text: text,
    })
    .select("id")
    .single();
  if (log.error) {
    console.error(`immediate follow-up log failed: ${log.error.message}`);
    return false;
  }
  const sent = await sendThroughLinkService({ userId, jid: conversation.whatsapp_jid, text });
  await updateReply(
    log.data.id,
    sent.ok
      ? { status: "sent", whatsapp_message_id: sent.id || null }
      : { status: "failed", detail: sent.error.slice(0, 300) },
  );
  return sent.ok;
}

async function setSentiment(
  conversationId: string,
  current: string | null,
  sentiment: Sentiment | null,
) {
  if (!sentiment || sentiment === current) return;
  const { error } = await supabaseAdmin
    .from("conversations")
    .update({ sentiment })
    .eq("id", conversationId);
  if (error) console.error(`sentiment update failed: ${error.message}`);
}

/** Picks who gets the conversation when the AI hands over, and moves the round-robin on. */
export async function nextAssignee(userId: string, settings: AgentSettings): Promise<string> {
  const members = settings.assignment.members;
  if (members.length === 0) return "You";
  const index =
    settings.assignment.strategy === "first" ? 0 : settings.assignmentCursor % members.length;
  if (settings.assignment.strategy === "round_robin") {
    const { error } = await supabaseAdmin
      .from("ai_agent_settings")
      .update({ assignment_cursor: index + 1, updated_at: iso(new Date()) })
      .eq("user_id", userId);
    if (error) console.error(`assignment cursor update failed: ${error.message}`);
  }
  return members[index]?.name ?? "You";
}

async function handToHuman(
  userId: string,
  conversationId: string,
  settings: AgentSettings,
  reason: EscalationReason,
) {
  const assignedTo = await nextAssignee(userId, settings);
  const { error } = await supabaseAdmin
    .from("conversations")
    .update({ handling: "waiting_human", assigned_to: assignedTo, resolved_at: null })
    .eq("id", conversationId);
  if (error) console.error(`hand-off update failed: ${error.message}`);
  void reason;
}

/* -------------------------------------------------------------------- engine */

async function handleMessage(
  userId: string,
  candidate: IncomingCandidate,
  settings: AgentSettings,
): Promise<Outcome> {
  const conversation = await loadConversation(userId, candidate.jid);
  if (!conversation) return { kind: "ignored", reason: "no conversation" };
  if (
    conversation.handling === "human" ||
    conversation.handling === "waiting_human" ||
    conversation.handling === "resolved"
  ) {
    return { kind: "ignored", reason: `handling is ${conversation.handling}` };
  }
  if (Date.now() - candidate.sentAtMs > AUTO_REPLY_MAX_AGE_MS)
    return { kind: "ignored", reason: "old message" };

  const saved = await supabaseAdmin
    .from("messages")
    .select("id")
    .eq("conversation_id", conversation.id)
    .eq("whatsapp_message_id", candidate.whatsappMessageId)
    .maybeSingle();
  if (saved.error) throw new Error(saved.error.message);
  if (!saved.data) return { kind: "ignored", reason: "message not saved" };

  const mode = effectiveMode(settings.mode, conversation.handling);

  // Claim the message first: a duplicate delivery can never be answered twice.
  const claim = await supabaseAdmin
    .from("ai_replies")
    .insert({
      user_id: userId,
      conversation_id: conversation.id,
      message_id: saved.data.id,
      kind: "reply",
      mode,
    })
    .select("id")
    .single();
  if (claim.error) {
    if (claim.error.code === "23505") return { kind: "ignored", reason: "already handled" };
    throw new Error(claim.error.message);
  }
  const replyId = claim.data.id;

  try {
    const transcript = await loadTranscript(conversation.id);
    const customerContext = buildCustomerContext(conversation, settings);
    const written = await writeReply({
      system: buildAgentSystemPrompt(settings),
      prompt: buildAgentUserPrompt({
        contactName: conversation.contact_name ?? "unknown",
        transcript: buildTranscript(transcript),
        settings,
        instructions: conversation.ai_instructions ?? "",
        customerContext,
        now: new Date(),
      }),
    });
    if (!written.text) {
      await updateReply(replyId, { status: "failed", detail: written.error ?? "no reply written" });
      return { kind: "failed", detail: written.error ?? "no reply written" };
    }

    const output: AgentOutput = parseAgentOutput(written.text);
    const text = cleanReply(output.reply);
    await setSentiment(conversation.id, null, output.sentiment);

    const decision: Decision = decidePolicy({
      handling: conversation.handling,
      mode: settings.mode,
      withinWorkingHours: isWithinWorkingHours(settings.workingHours, new Date()),
      consecutiveAiReplies: await consecutiveAiReplies(conversation.id),
      escalation: settings.escalation,
      incomingText: candidate.content,
      sentiment: output.sentiment,
      modelEscalate: output.escalate,
      intent: output.intent,
      permission: output.intent ? settings.permissions[output.intent] : null,
      workflowRules: settings.knowledge.workflowRules,
    });

    const base = {
      action: output.intent,
      sentiment: output.sentiment,
    };

    if (decision.action === "ignore") {
      await updateReply(replyId, {
        status: "dismissed",
        detail: `ignored: ${decision.reason}`,
        ...base,
      });
      return { kind: "ignored", reason: decision.reason };
    }

    if (decision.action === "suggest") {
      let detail = "Waiting for you to use it";
      if (output.orderDraft && settings.permissions.create_orders !== "blocked") {
        const createdOrder = await recordAiOrder({
          userId,
          conversation,
          settings,
          orderDraft: output.orderDraft,
          status: "pending",
        });
        if (createdOrder)
          detail = `Order ${createdOrder.orderNumber} drafted (${createdOrder.total})`;
      }
      await updateReply(replyId, {
        status: "suggested",
        reply_text: text,
        detail,
        ...base,
      });
      return { kind: "suggested" };
    }

    if (decision.action === "approve") {
      let detail = ESCALATION_LABELS[decision.reason];
      if (output.orderDraft && settings.permissions.create_orders !== "blocked") {
        const createdOrder = await recordAiOrder({
          userId,
          conversation,
          settings,
          orderDraft: output.orderDraft,
          status: "pending",
        });
        if (createdOrder)
          detail = `Order ${createdOrder.orderNumber} (${createdOrder.total}) · ${detail}`;
      }
      await updateReply(replyId, {
        status: "awaiting_approval",
        reply_text: text,
        detail: detail.slice(0, 300),
        ...base,
      });
      await handToHuman(userId, conversation.id, settings, decision.reason);
      return { kind: "awaiting_approval", reason: decision.reason };
    }

    if (decision.action === "escalate") {
      const holding = settings.escalation.holdingMessage.trim();
      let sentText: string | null = null;
      let failure: string | null = null;
      if (decision.sendHoldingMessage && holding) {
        const result = await sendThroughLinkService({ userId, jid: candidate.jid, text: holding });
        if (result.ok) sentText = holding;
        else failure = `holding message: ${result.error}`;
      }
      await updateReply(replyId, {
        status: "escalated",
        reply_text: sentText ?? text,
        detail: `${ESCALATION_LABELS[decision.reason]}${failure ? ` (${failure})` : ""}`.slice(
          0,
          300,
        ),
        ...base,
      });
      await handToHuman(userId, conversation.id, settings, decision.reason);
      return { kind: "escalated", reason: decision.reason };
    }

    // Send: an autonomous or hybrid routine answer, unless the hourly brake is on.
    if ((await sendsInLastHour(userId)) >= MAX_AI_SENDS_PER_HOUR) {
      await updateReply(replyId, {
        status: "awaiting_approval",
        reply_text: text,
        detail: ESCALATION_LABELS.rate_limited,
        ...base,
      });
      await handToHuman(userId, conversation.id, settings, "rate_limited");
      return { kind: "awaiting_approval", reason: "rate_limited" };
    }
    if (!text) {
      await updateReply(replyId, { status: "failed", detail: "nothing to say", ...base });
      return { kind: "ignored", reason: "empty reply" };
    }
    const sent = await sendThroughLinkService({ userId, jid: candidate.jid, text });
    if (!sent.ok) {
      await updateReply(replyId, {
        status: "failed",
        reply_text: text,
        detail: `send ${sent.status}: ${sent.error}`.slice(0, 300),
        ...base,
      });
      return { kind: "failed", detail: sent.error };
    }
    let sentDetail: string | null = null;
    if (output.orderDraft && settings.permissions.create_orders !== "blocked") {
      const createdOrder = await recordAiOrder({
        userId,
        conversation,
        settings,
        orderDraft: output.orderDraft,
        status: "confirmed",
      });
      if (createdOrder) {
        sentDetail = `Order ${createdOrder.orderNumber} created (${createdOrder.total})`;
      }
    }
    await updateReply(replyId, {
      status: "sent",
      reply_text: text,
      detail: sentDetail,
      whatsapp_message_id: sent.id || null,
      follow_up_required: output.followUpRequired,
      follow_up_at: output.followUpRequired ? iso(new Date()) : null,
      owner_nudge: output.followUpRequired
        ? "The AI told the customer it would check this and follow up. Take over if you want to handle it yourself."
        : null,
      ...base,
    });
    if (output.followUpRequired) {
      const { error: followUpError } = await supabaseAdmin
        .from("conversations")
        .update({ handling: "follow_up_pending", resolved_at: null })
        .eq("id", conversation.id);
      if (followUpError) console.error(`follow-up state update failed: ${followUpError.message}`);
      const completed = await sendImmediateFollowUp(userId, conversation, settings);
      if (completed) {
        await updateReply(replyId, {
          status: "sent",
          follow_up_required: false,
          follow_up_at: null,
          owner_nudge: null,
        });
        await supabaseAdmin
          .from("conversations")
          .update({ handling: "default" })
          .eq("id", conversation.id)
          .eq("handling", "follow_up_pending");
      }
    }
    return { kind: "sent" };
  } catch (error) {
    await updateReply(replyId, { status: "failed", detail: errorText(error).slice(0, 300) });
    throw error;
  }
}

/** Answers live incoming messages one by one, keeping the order they arrived in. Never throws. */
export async function answerIncoming(
  userId: string,
  candidates: IncomingCandidate[],
): Promise<Outcome[]> {
  const outcomes: Outcome[] = [];
  let settings: AgentSettings;
  try {
    settings = await loadSettings(userId);
  } catch (error) {
    console.error(`agent settings could not be read: ${errorText(error)}`);
    return [];
  }
  for (const candidate of candidates) {
    if (isGroupJid(candidate.jid)) continue;
    try {
      outcomes.push(await handleMessage(userId, candidate, settings));
    } catch (error) {
      console.error(`agent failed on ${candidate.jid}: ${errorText(error)}`);
      outcomes.push({ kind: "failed", detail: errorText(error) });
    }
  }
  return outcomes;
}

/* ------------------------------------------------------------ on-demand work */

/** A suggestion for the owner, stored so the inbox can show it. Nothing is sent. */
export async function createSuggestion(
  userId: string,
  conversationId: string,
  instructions: string,
  store = true,
): Promise<string | null> {
  const conversation = await supabaseAdmin
    .from("conversations")
    .select("id, contact_name, whatsapp_jid, handling, ai_instructions")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .maybeSingle();
  if (conversation.error) throw new Error(conversation.error.message);
  if (!conversation.data) return null;
  const settings = await loadSettings(userId);
  const transcript = await loadTranscript(conversationId);
  const customerContext = buildCustomerContext(
    { id: conversation.data.id, whatsapp_jid: conversation.data.whatsapp_jid },
    settings,
  );
  const written = await writeReply({
    system: buildAgentSystemPrompt(settings),
    prompt: buildAgentUserPrompt({
      contactName: conversation.data.contact_name ?? "unknown",
      transcript: buildTranscript(transcript),
      settings,
      instructions: [conversation.data.ai_instructions, instructions].filter(Boolean).join("\n"),
      customerContext,
      now: new Date(),
    }),
  });
  if (!written.text) return null;
  const output = parseAgentOutput(written.text);
  const text = cleanReply(output.reply);
  if (!text) return null;
  if (!store) return text;
  await supabaseAdmin.from("ai_replies").insert({
    user_id: userId,
    conversation_id: conversationId,
    kind: "reply",
    status: "suggested",
    mode: effectiveMode(settings.mode, conversation.data.handling as Handling),
    reply_text: text,
    sentiment: output.sentiment,
    action: output.intent,
    detail: "Asked for by you",
  });
  return text;
}

/** A plain-English summary of one conversation, saved on it so the inbox can show it again. */
export async function summarizeConversation(
  userId: string,
  conversationId: string,
): Promise<ConversationSummary | null> {
  const conversation = await supabaseAdmin
    .from("conversations")
    .select("id, contact_name")
    .eq("id", conversationId)
    .eq("user_id", userId)
    .maybeSingle();
  if (conversation.error) throw new Error(conversation.error.message);
  if (!conversation.data) return null;
  const transcript = await loadTranscript(conversationId);
  const written = await writeReply({
    system:
      "You summarise WhatsApp conversations for a small business owner. Be specific and plain. Output only the JSON object asked for.",
    prompt: buildSummaryPrompt({
      contactName: conversation.data.contact_name ?? "unknown",
      transcript: buildTranscript(transcript),
    }),
  });
  const summary = written.text ? parseSummary(written.text) : null;
  if (!summary) return null;
  await supabaseAdmin
    .from("conversations")
    .update({
      ai_summary: summary.summary,
      ai_summary_at: iso(new Date()),
      sentiment: summary.sentiment,
    })
    .eq("id", conversationId);
  return summary;
}

/* ---------------------------------------------------------------- follow-ups */

interface SweepConversation {
  id: string;
  user_id: string;
  whatsapp_jid: string;
  contact_name: string | null;
  handling: Handling;
  last_message_at: string | null;
  ai_instructions: string | null;
}

/**
 * One scheduled sweep. Two jobs:
 *  - a quiet conversation where the customer had the last word becomes "waiting for you" and is
 *    handed to a person (the needs-owner flag from the roadmap);
 *  - a quiet conversation where the owner had the last word gets at most `maxFollowUps` gentle
 *    follow-ups from the AI (when follow-ups are on and the chat isn't in copilot).
 */
export async function runFollowUpSweep(
  now = new Date(),
): Promise<{ flagged: number; followedUp: number }> {
  let followedUp = 0;
  const due = await supabaseAdmin
    .from("ai_replies")
    .select("id, user_id, conversation_id, mode, follow_up_at")
    .eq("kind", "reply")
    .eq("status", "sent")
    .eq("follow_up_required", true)
    .lte("follow_up_at", iso(now))
    .limit(FOLLOW_UP_PER_RUN);
  if (due.error) throw new Error(due.error.message);
  for (const item of due.data ?? []) {
    const conversation = await supabaseAdmin
      .from("conversations")
      .select("id, user_id, whatsapp_jid, contact_name, handling, ai_instructions")
      .eq("id", item.conversation_id)
      .eq("handling", "follow_up_pending")
      .maybeSingle();
    if (conversation.error) throw new Error(conversation.error.message);
    if (!conversation.data || isGroupJid(conversation.data.whatsapp_jid)) continue;
    const settings = await loadSettings(item.user_id);
    const transcript = await loadTranscript(item.conversation_id);
    const written = await writeReply({
      system: buildAgentSystemPrompt(settings),
      prompt: buildFollowUpPrompt({
        contactName: conversation.data.contact_name ?? "unknown",
        transcript: buildTranscript(transcript),
        settings,
        instructions:
          conversation.data.ai_instructions ??
          "Please complete the check you promised and report back clearly.",
      }),
    });
    const followUpOutput = written.text ? parseAgentOutput(written.text) : null;
    const text = followUpOutput ? cleanReply(followUpOutput.reply, 400) : null;
    if (!text) continue;
    const log = await supabaseAdmin
      .from("ai_replies")
      .insert({
        user_id: item.user_id,
        conversation_id: item.conversation_id,
        kind: "follow_up",
        status: "pending",
        mode: item.mode,
        reply_text: text,
      })
      .select("id")
      .single();
    if (log.error) continue;
    const sent = await sendThroughLinkService({
      userId: item.user_id,
      jid: conversation.data.whatsapp_jid,
      text,
    });
    await updateReply(
      log.data.id,
      sent.ok
        ? { status: "sent", whatsapp_message_id: sent.id || null }
        : { status: "failed", detail: sent.error.slice(0, 300) },
    );
    if (sent.ok) {
      followedUp += 1;
      await supabaseAdmin
        .from("ai_replies")
        .update({
          follow_up_required: false,
          follow_up_at: null,
          owner_nudge: null,
          updated_at: iso(now),
        })
        .eq("id", item.id);
      await supabaseAdmin
        .from("conversations")
        .update({ handling: "default" })
        .eq("id", item.conversation_id)
        .eq("handling", "follow_up_pending");
    }
  }
  const { data: rows, error } = await supabaseAdmin
    .from("ai_agent_settings")
    .select("*")
    .filter("follow_up->>enabled", "eq", "true")
    .limit(500);
  if (error) throw new Error(error.message);
  let flagged = 0;

  for (const row of (rows ?? []) as (AgentSettingsRow & { user_id: string })[]) {
    const settings = parseSettingsRow(row);
    const quietMs = settings.followUp.afterHours * HOUR_MS;
    const cutoff = iso(new Date(now.getTime() - quietMs));
    const { data: quiet, error: quietError } = await supabaseAdmin
      .from("conversations")
      .select("id, user_id, whatsapp_jid, contact_name, handling, last_message_at, ai_instructions")
      .eq("user_id", row.user_id)
      .in("handling", ["default", "ai", "ai_assisted"])
      .lt("last_message_at", cutoff)
      .order("last_message_at", { ascending: true })
      .limit(100);
    if (quietError) throw new Error(quietError.message);

    let sentHere = 0;
    for (const conversation of (quiet ?? []) as SweepConversation[]) {
      if (isGroupJid(conversation.whatsapp_jid) || !conversation.last_message_at) continue;
      const last = await supabaseAdmin
        .from("messages")
        .select("direction, sent_at")
        .eq("conversation_id", conversation.id)
        .order("sent_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (last.error) throw new Error(last.error.message);
      if (!last.data) continue;

      if (last.data.direction === "incoming") {
        if (conversation.handling === "ai_assisted") continue;
        await handToHuman(conversation.user_id, conversation.id, settings, "after_hours");
        flagged += 1;
        continue;
      }

      const mode = effectiveMode(settings.mode, conversation.handling);
      if (mode === "copilot" || sentHere >= FOLLOW_UP_PER_RUN) continue;

      const followUps = await supabaseAdmin
        .from("ai_replies")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", conversation.id)
        .eq("kind", "follow_up")
        .gte("created_at", last.data.sent_at);
      if (followUps.error) throw new Error(followUps.error.message);
      if ((followUps.count ?? 0) >= settings.followUp.maxFollowUps) continue;

      const transcript = await loadTranscript(conversation.id);
      const written = await writeReply({
        system: buildAgentSystemPrompt(settings),
        prompt: buildFollowUpPrompt({
          contactName: conversation.contact_name ?? "unknown",
          transcript: buildTranscript(transcript),
          settings,
          instructions: settings.followUp.instructions,
        }),
      });
      const followUpOutput = written.text ? parseAgentOutput(written.text) : null;
      const text = followUpOutput ? cleanReply(followUpOutput.reply, 400) : null;
      if (!text) continue;
      const log = await supabaseAdmin
        .from("ai_replies")
        .insert({
          user_id: conversation.user_id,
          conversation_id: conversation.id,
          kind: "follow_up",
          status: "pending",
          mode,
          reply_text: text,
        })
        .select("id")
        .single();
      if (log.error) {
        console.error(`follow-up log failed: ${log.error.message}`);
        continue;
      }
      const sent = await sendThroughLinkService({
        userId: conversation.user_id,
        jid: conversation.whatsapp_jid,
        text,
      });
      await updateReply(
        log.data.id,
        sent.ok
          ? { status: "sent", whatsapp_message_id: sent.id || null }
          : { status: "failed", detail: sent.error.slice(0, 300) },
      );
      if (sent.ok) {
        followedUp += 1;
        sentHere += 1;
      }
    }
  }
  return { flagged, followedUp };
}

export { formatKnowledge };
