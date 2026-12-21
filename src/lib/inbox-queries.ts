import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type Conversation = Tables<"conversations">;
export type Message = Tables<"messages">;

const CONVERSATION_PAGE = 100;
const MESSAGE_PAGE = 60;

export function conversationsQuery(search: string) {
  // Characters with a meaning in the filter syntax are dropped from what the person typed.
  const term = search.replace(/[%,()*\\"]/g, " ").trim();
  return queryOptions({
    queryKey: ["conversations", "list", term],
    queryFn: async (): Promise<Conversation[]> => {
      let query = supabase
        .from("conversations")
        .select("*")
        .not("last_message_at", "is", null)
        .order("last_message_at", { ascending: false })
        .order("id")
        .limit(CONVERSATION_PAGE);
      if (term) {
        query = query.or(
          `contact_name.ilike.%${term}%,whatsapp_jid.ilike.%${term.replace(/^\+/, "")}%`,
        );
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

export function conversationQuery(id: string) {
  return queryOptions({
    queryKey: ["conversations", "detail", id],
    queryFn: async (): Promise<Conversation | null> => {
      const { data, error } = await supabase
        .from("conversations")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

export async function findConversationByJid(jid: string): Promise<Conversation | null> {
  const { data, error } = await supabase
    .from("conversations")
    .select("*")
    .eq("whatsapp_jid", jid)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function markConversationRead(id: string): Promise<void> {
  const { error } = await supabase.from("conversations").update({ unread_count: 0 }).eq("id", id);
  if (error) throw new Error(error.message);
}

interface MessageCursor {
  sentAt: string;
  id: string;
}

/** Newest messages first, one page at a time; older pages load as the person scrolls back. */
export function messagesQuery(conversationId: string) {
  return infiniteQueryOptions({
    queryKey: ["messages", conversationId],
    initialPageParam: null,
    queryFn: async ({ pageParam }: { pageParam: MessageCursor | null }): Promise<Message[]> => {
      let query = supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conversationId)
        .order("sent_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(MESSAGE_PAGE);
      if (pageParam) {
        query = query.or(
          `sent_at.lt."${pageParam.sentAt}",and(sent_at.eq."${pageParam.sentAt}",id.lt.${pageParam.id})`,
        );
      }
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return data;
    },
    getNextPageParam: (lastPage: Message[]): MessageCursor | null => {
      const oldest = lastPage.at(-1);
      return lastPage.length === MESSAGE_PAGE && oldest
        ? { sentAt: oldest.sent_at, id: oldest.id }
        : null;
    },
  });
}

export interface OtpMessageItem {
  id: string;
  conversationId: string;
  contactName: string | null;
  whatsappJid: string;
  profilePictureUrl: string | null;
  content: string;
  sentAt: string;
}

/** Recent incoming messages that contain verification codes / OTPs. */
export function otpMessagesQuery() {
  return queryOptions({
    queryKey: ["otp-messages"],
    queryFn: async (): Promise<OtpMessageItem[]> => {
      const { extractOtpCode, isOtpMessage } = await import("@/lib/otp");
      const { data, error } = await supabase
        .from("messages")
        .select(
          "id, conversation_id, message_content, sent_at, conversations(contact_name, whatsapp_jid, profile_picture_url)",
        )
        .eq("direction", "incoming")
        .not("message_type", "in", "(image,audio,video,video_note,sticker,document)")
        .or(
          "message_content.ilike.%otp%,message_content.ilike.%code%,message_content.ilike.%verification%,message_content.ilike.%verify%,message_content.ilike.%passcode%,message_content.ilike.%2fa%,message_content.ilike.%one-time%,message_content.ilike.%one time%,message_content.ilike.%pin%,message_content.ilike.%security%",
        )
        .order("sent_at", { ascending: false })
        .limit(80);
      if (error) throw new Error(error.message);

      const results: OtpMessageItem[] = [];
      for (const row of data) {
        if (!isOtpMessage(row.message_content) || !extractOtpCode(row.message_content)) continue;
        const conv = Array.isArray(row.conversations) ? row.conversations[0] : row.conversations;
        results.push({
          id: row.id,
          conversationId: row.conversation_id,
          contactName: conv?.contact_name ?? null,
          whatsappJid: conv?.whatsapp_jid ?? "",
          profilePictureUrl: conv?.profile_picture_url ?? null,
          content: row.message_content,
          sentAt: row.sent_at,
        });
      }
      return results;
    },
  });
}
