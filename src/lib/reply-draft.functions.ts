import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import {
  buildDraftInput,
  buildTranscript,
  DRAFT_CONTEXT_MESSAGES,
  DRAFT_INSTRUCTIONS_MAX,
  DRAFT_SYSTEM_PROMPT,
} from "./reply-draft";

export type DraftReplyResult = { draft: string; error: null } | { draft: null; error: string };

const inputSchema = z.object({
  conversationId: z.string().uuid(),
  instructions: z.string().max(DRAFT_INSTRUCTIONS_MAX),
});

/** Drafts the next reply for one of the signed-in user's conversations. Nothing is sent to WhatsApp. */
export const draftReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => inputSchema.parse(data))
  .handler(async ({ data, context }): Promise<DraftReplyResult> => {
    // Read as the signed-in user, so row-level security limits this to their own conversations.
    const conversation = await context.supabase
      .from("conversations")
      .select("contact_name, whatsapp_jid")
      .eq("id", data.conversationId)
      .maybeSingle();
    if (conversation.error || !conversation.data)
      return { draft: null, error: "This conversation couldn't be found." };

    const messages = await context.supabase
      .from("messages")
      .select("direction, message_type, message_content, sent_at")
      .eq("conversation_id", data.conversationId)
      .order("sent_at", { ascending: false })
      .limit(DRAFT_CONTEXT_MESSAGES);
    if (messages.error)
      return { draft: null, error: "The conversation's messages couldn't be read." };

    const { GatewayError, streamResponse } = await import("@lovable.dev/ai-gateway");
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        instructions: DRAFT_SYSTEM_PROMPT,
        input: buildDraftInput({
          contactName: conversation.data.contact_name ?? "unknown",
          transcript: buildTranscript(messages.data),
          instructions: data.instructions,
        }),
        reasoning: { effort: "low" },
      });
      let draft = "";
      for await (const event of stream) {
        if (event.type === "response.output_text.delta") draft += event.delta;
      }
      draft = draft.trim();
      if (!draft) return { draft: null, error: "The assistant didn't write anything. Try again." };
      return { draft: draft.slice(0, 4096), error: null };
    } catch (error) {
      if (!(error instanceof GatewayError)) throw error;
      console.error(
        `draftReply failed [${error.code} ${error.httpStatus ?? ""}]`,
        JSON.stringify(error.ids ?? {}),
      );
      if (error.code === "payment_required") {
        return {
          draft: null,
          error: "AI credits have run out. Add credits in Lovable, then try again.",
        };
      }
      if (error.code === "rate_limited") {
        return {
          draft: null,
          error: "The assistant is busy right now. Wait a moment and try again.",
        };
      }
      return { draft: null, error: "The assistant couldn't draft a reply. Please try again." };
    }
  });
