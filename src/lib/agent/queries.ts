import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

import { parseSettingsRow, type AgentSettingsRow } from "./settings";
import type { AgentMode, Handling } from "./types";

export const AGENT_SETTINGS_KEY = ["agent-settings"];

export function agentSettingsQuery() {
  return queryOptions({
    queryKey: AGENT_SETTINGS_KEY,
    queryFn: async () => {
      const { data, error } = await supabase.from("ai_agent_settings").select("*").maybeSingle();
      if (error) throw new Error(error.message);
      return parseSettingsRow((data as AgentSettingsRow | null) ?? null);
    },
  });
}

export type AiReply = Tables<"ai_replies">;

/** Suggestions and drafted replies the owner still has to deal with, newest first. */
export function openRepliesQuery(conversationId: string) {
  return queryOptions({
    queryKey: ["ai-replies", "open", conversationId],
    queryFn: async (): Promise<AiReply[]> => {
      const { data, error } = await supabase
        .from("ai_replies")
        .select("*")
        .eq("conversation_id", conversationId)
        .in("status", ["suggested", "awaiting_approval"])
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

/** WhatsApp ids of the messages in this chat that the AI sent, so bubbles can say so. */
export function aiSentIdsQuery(conversationId: string) {
  return queryOptions({
    queryKey: ["ai-replies", "sent", conversationId],
    queryFn: async (): Promise<Set<string>> => {
      const { data, error } = await supabase
        .from("ai_replies")
        .select("whatsapp_message_id")
        .eq("conversation_id", conversationId)
        .eq("kind", "reply")
        .eq("status", "sent")
        .not("whatsapp_message_id", "is", null)
        .limit(500);
      if (error) throw new Error(error.message);
      return new Set(
        data.map((row) => row.whatsapp_message_id).filter((id): id is string => Boolean(id)),
      );
    },
  });
}

export type ChatState = "ai" | "assisted" | "you" | "waiting" | "follow_up" | "done";

export function chatState(handling: string, mode: AgentMode): ChatState {
  switch (handling as Handling) {
    case "ai":
      return "ai";
    case "ai_assisted":
      return "assisted";
    case "human":
      return "you";
    case "waiting_human":
      return "waiting";
    case "follow_up_pending":
      return "follow_up";
    case "resolved":
      return "done";
    default:
      return mode === "copilot" ? "you" : "ai";
  }
}

export const CHAT_STATE_LABEL: Record<ChatState, string> = {
  ai: "AI answering",
  assisted: "AI suggests",
  you: "You handle",
  waiting: "Waiting for you",
  follow_up: "AI follow-up pending",
  done: "Resolved",
};

export type InboxFilter = "all" | "unread" | "needs_you" | "ai" | "otp" | "groups" | "done";

export function matchesFilter(
  conversation: {
    handling: string;
    sentiment: string | null;
    unread_count?: number;
    whatsapp_jid?: string;
  },
  filter: InboxFilter,
  mode: AgentMode,
): boolean {
  if (filter === "all") return true;
  if (filter === "unread") return (conversation.unread_count ?? 0) > 0;
  if (filter === "groups") return Boolean(conversation.whatsapp_jid?.endsWith("@g.us"));
  if (filter === "otp") return false; // Rendered from otpMessagesQuery in the inbox list.
  const state = chatState(conversation.handling, mode);
  if (filter === "needs_you") {
    return (
      state === "waiting" ||
      state === "follow_up" ||
      state === "assisted" ||
      (state === "ai" && conversation.sentiment === "negative")
    );
  }
  if (filter === "ai") return state === "ai";
  return state === "done";
}
