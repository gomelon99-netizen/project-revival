import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { writeReply } from "@/lib/ai-gateway-reply.server";

import {
  agentSettingsInput,
  parseSettingsRow,
  settingsToRow,
  type AgentSettingsRow,
} from "./settings";
import { extractJson } from "./prompts";
import { HANDLINGS, type Handling } from "./types";

export type SaveResult = { ok: true } | { ok: false; error: string };

/** Reads the signed-in user's agent settings, with defaults filled in. */
export const getAgentSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("ai_agent_settings")
      .select("*")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return parseSettingsRow((data as AgentSettingsRow | null) ?? null);
  });

/** Validates the whole agent form on the server, then saves it as the signed-in user. */
export const saveAgentSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => agentSettingsInput.parse(data))
  .handler(async ({ data, context }): Promise<SaveResult> => {
    const { error } = await context.supabase
      .from("ai_agent_settings")
      .upsert(settingsToRow(context.userId, data), { onConflict: "user_id" });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

/** Fetches public website copy for review; it never writes anything automatically. */
export const fetchBusinessWebsite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ url: z.string().url().max(500) }).parse(data))
  .handler(async ({ data }): Promise<{ ok: true; text: string } | { ok: false; error: string }> => {
    try {
      const response = await fetch(data.url, {
        headers: { "User-Agent": "Relay business profile importer/1.0" },
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) return { ok: false, error: `The website returned ${response.status}.` };
      const html = (await response.text()).slice(0, 500_000);
      const text = html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/gi, " ")
        .replace(/&amp;/gi, "&")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 20000);
      if (!text) return { ok: false, error: "No readable text was found on that page." };
      return { ok: true, text };
    } catch {
      return { ok: false, error: "The website could not be reached. Check the URL and try again." };
    }
  });

const profileText = (max: number) =>
  z.preprocess(
    (value) =>
      value == null
        ? ""
        : Array.isArray(value)
          ? value.join("\n")
          : typeof value === "string"
            ? value
            : String(value),
    z.string().max(max).default(""),
  );

const businessProfileSchema = z.object({
  business: profileText(20000),
  contact: profileText(4000),
  location: profileText(2000),
  hours: profileText(4000),
  products: profileText(20000),
  services: profileText(20000),
  pricing: profileText(20000),
  availability: profileText(20000),
  delivery: profileText(20000),
  faq: profileText(20000),
  policies: profileText(20000),
});

/** Fetches a website and uses OpenRouter to turn it into editable business fields. */
export const buildBusinessProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ url: z.string().url().max(500) }).parse(data))
  .handler(
    async ({
      data,
    }): Promise<
      { ok: true; profile: z.infer<typeof businessProfileSchema> } | { ok: false; error: string }
    > => {
      try {
        const response = await fetch(data.url, {
          headers: { "User-Agent": "Relay business profile importer/1.0" },
          signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) return { ok: false, error: `The website returned ${response.status}.` };
        const html = (await response.text()).slice(0, 500_000);
        const raw = html
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/gi, " ")
          .replace(/&amp;/gi, "&")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 20000);
        if (!raw) return { ok: false, error: "No readable text was found on that page." };
        const written = await writeReply({
          system:
            "You are a careful business information editor. Extract only facts explicitly present in the supplied website text. Never invent missing prices, availability, contacts, policies or services. Return one JSON object with exactly these string fields: business, contact, location, hours, products, services, pricing, availability, delivery, faq, policies. Make each field useful and concise; use an empty string when the website does not provide that information. For faq, write clear question-and-answer pairs. For products and services, preserve names, prices and details exactly.",
          prompt: `Build an editable business profile from this public website text.\n\nWebsite: ${data.url}\n\nRAW WEBSITE TEXT:\n${raw}`,
        });
        if (!written.text) {
          return { ok: false, error: written.error ?? "The profile could not be built." };
        }
        const parsed = written.text ? extractJson(written.text) : null;
        const profile = businessProfileSchema.safeParse(parsed);
        if (!profile.success)
          return {
            ok: false,
            error:
              "The website was read, but the profile response was incomplete. Try again or enter the details manually.",
          };
        return { ok: true, profile: profile.data };
      } catch {
        return {
          ok: false,
          error: "The website could not be fetched or refined. Check the URL and try again.",
        };
      }
    },
  );

/** Per-chat override: what the AI may do in this one conversation. */
export const setConversationHandling = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ conversationId: z.string().uuid(), handling: z.enum(HANDLINGS) }).parse(data),
  )
  .handler(async ({ data, context }): Promise<SaveResult> => {
    const handling = data.handling as Handling;
    const fields: TablesUpdate<"conversations"> = {
      handling,
      resolved_at: handling === "resolved" ? new Date().toISOString() : null,
    };
    if (handling === "default" || handling === "ai") fields.assigned_to = null;
    const { error } = await context.supabase
      .from("conversations")
      .update(fields)
      .eq("id", data.conversationId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

export const saveConversationInstructions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ conversationId: z.string().uuid(), instructions: z.string().max(1000) }).parse(data),
  )
  .handler(async ({ data, context }): Promise<SaveResult> => {
    const { error } = await context.supabase
      .from("conversations")
      .update({ ai_instructions: data.instructions.trim() || null })
      .eq("id", data.conversationId);
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

/** Asks the AI for a reply suggestion in one conversation; nothing is sent. */
export const askForSuggestion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        conversationId: z.string().uuid(),
        instructions: z.string().max(500).default(""),
        store: z.boolean().default(true),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { createSuggestion } = await import("./engine.server");
    const text = await createSuggestion(
      context.userId,
      data.conversationId,
      data.instructions,
      data.store,
    );
    return {
      text,
      error: text ? null : "The assistant couldn't write a suggestion. Please try again.",
    };
  });

export const summariseConversation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ conversationId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { summarizeConversation } = await import("./engine.server");
    const summary = await summarizeConversation(context.userId, data.conversationId);
    return {
      summary,
      error: summary ? null : "Couldn't summarise this conversation. Please try again.",
    };
  });

const replyIdInput = z.object({ replyId: z.string().uuid() });

/** Approves a drafted reply: sends it to WhatsApp and hands the chat back to the normal mode. */
export const approveAiReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    replyIdInput.extend({ text: z.string().min(1).max(4096).optional() }).parse(data),
  )
  .handler(async ({ data, context }): Promise<SaveResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { sendThroughLinkService } = await import("@/lib/relay-send.server");
    const row = await supabaseAdmin
      .from("ai_replies")
      .select("id, user_id, conversation_id, status, reply_text")
      .eq("id", data.replyId)
      .maybeSingle();
    if (row.error) return { ok: false, error: row.error.message };
    const reply = row.data;
    if (!reply || reply.user_id !== context.userId)
      return { ok: false, error: "That reply couldn't be found." };
    if (reply.status !== "awaiting_approval")
      return { ok: false, error: "This reply was already handled." };
    const conversation = await supabaseAdmin
      .from("conversations")
      .select("whatsapp_jid")
      .eq("id", reply.conversation_id)
      .maybeSingle();
    if (conversation.error || !conversation.data)
      return { ok: false, error: "That chat couldn't be found." };
    const text = data.text?.trim() || reply.reply_text || "";
    if (!text) return { ok: false, error: "There is nothing to send." };

    const sent = await sendThroughLinkService({
      userId: context.userId,
      jid: conversation.data.whatsapp_jid,
      text,
    });
    if (!sent.ok) return { ok: false, error: `WhatsApp didn't accept it: ${sent.error}` };
    await supabaseAdmin
      .from("ai_replies")
      .update({
        status: "sent",
        reply_text: text,
        whatsapp_message_id: sent.id || null,
        detail: "Approved by you",
        updated_at: new Date().toISOString(),
      })
      .eq("id", reply.id);
    await supabaseAdmin
      .from("conversations")
      .update({ handling: "default", assigned_to: null })
      .eq("id", reply.conversation_id);
    return { ok: true };
  });

/** Throws a drafted reply away and leaves the chat for you. */
export const dismissAiReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    replyIdInput.extend({ takeOver: z.boolean().default(false) }).parse(data),
  )
  .handler(async ({ data, context }): Promise<SaveResult> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const row = await supabaseAdmin
      .from("ai_replies")
      .select("id, user_id, conversation_id")
      .eq("id", data.replyId)
      .maybeSingle();
    if (row.error) return { ok: false, error: row.error.message };
    if (!row.data || row.data.user_id !== context.userId)
      return { ok: false, error: "That reply couldn't be found." };
    const { error } = await supabaseAdmin
      .from("ai_replies")
      .update({
        status: "dismissed",
        detail: "Dismissed by you",
        updated_at: new Date().toISOString(),
      })
      .eq("id", data.replyId);
    if (error) return { ok: false, error: error.message };
    if (data.takeOver) {
      await supabaseAdmin
        .from("conversations")
        .update({ handling: "human" })
        .eq("id", row.data.conversation_id);
    }
    return { ok: true };
  });
