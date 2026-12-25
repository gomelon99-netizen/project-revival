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
  businessName: profileText(200),
  category: profileText(120),
  phone: profileText(80),
  email: profileText(160),
  city: profileText(120),
  country: profileText(120),
  street: profileText(240),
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

function extractMetaHints(html: string): string {
  const hints: string[] = [];
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (titleMatch?.[1]) {
    hints.push(`Page Title: ${titleMatch[1].replace(/\s+/g, " ").trim()}`);
  }
  const ogSiteMatch =
    /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i.exec(html) ||
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:site_name["']/i.exec(html);
  if (ogSiteMatch?.[1]) {
    hints.push(`Site Name: ${ogSiteMatch[1].trim()}`);
  }
  const descMatch =
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i.exec(html) ||
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i.exec(html);
  if (descMatch?.[1]) {
    hints.push(`Meta Description: ${descMatch[1].trim()}`);
  }
  return hints.join("\n");
}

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
        const parsedUrl = new URL(data.url);
        if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
          return { ok: false, error: "Please enter a valid http or https website URL." };
        }
        const response = await fetch(data.url, {
          headers: { "User-Agent": "Relay business profile importer/1.0" },
          signal: AbortSignal.timeout(12000),
        });
        if (!response.ok) return { ok: false, error: `The website returned ${response.status}.` };
        const html = (await response.text()).slice(0, 500_000);
        const metaHints = extractMetaHints(html);
        const raw = html
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/gi, " ")
          .replace(/&amp;/gi, "&")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 20000);
        if (!raw && !metaHints) {
          return { ok: false, error: "No readable text was found on that page." };
        }
        const written = await writeReply({
          system:
            'You are a careful business information editor. Extract only facts explicitly present in the supplied website text. Never invent missing prices, availability, contacts, policies or services. Return one JSON object with these string fields: businessName, category, phone, email, city, country, street, business, contact, location, hours, products, services, pricing, availability, delivery, faq, policies. For category, choose the closest match from: "Retail", "Food and drink", "Electronics and gadgets", "Fashion and beauty products", "Handmade and crafts", "Wholesale and distribution", "Beauty and personal care", "Health and wellness", "Professional services", "Home and trades", "Education", "Hospitality and travel", "Events and entertainment", "Automotive and repair", "Nonprofit", "Other". Use an empty string when the website does not provide a field. For products and services, write one item per line with name, description, and price (e.g. "Oak Desk — Solid wood — $450"). For faq, write clear "Q: ...\\nA: ..." pairs.',
          prompt: `Build an editable business profile from this public website.\n\nWebsite: ${data.url}\n\n${metaHints ? `${metaHints}\n\n` : ""}RAW WEBSITE TEXT:\n${raw}`,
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
    const { isActiveWorkspaceMember, recordAttributionRow, resolveWorkspaceContext } =
      await import("@/lib/team/workspace.server");
    const row = await supabaseAdmin
      .from("ai_replies")
      .select("id, user_id, conversation_id, status, reply_text")
      .eq("id", data.replyId)
      .maybeSingle();
    if (row.error) return { ok: false, error: row.error.message };
    const reply = row.data;
    if (!reply) return { ok: false, error: "That reply couldn't be found." };
    const allowed =
      reply.user_id === context.userId ||
      (await isActiveWorkspaceMember(context.userId, reply.user_id));
    if (!allowed) return { ok: false, error: "That reply couldn't be found." };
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

    const ws = await resolveWorkspaceContext(context.userId, context.claims["email"]);
    const sent = await sendThroughLinkService({
      userId: reply.user_id,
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
        detail: `Approved by ${ws.displayName}`,
        updated_at: new Date().toISOString(),
      })
      .eq("id", reply.id);
    if (ws.schemaReady && sent.id) {
      await recordAttributionRow({
        workspaceOwnerId: reply.user_id,
        conversationId: reply.conversation_id,
        whatsappMessageId: sent.id,
        senderUserId: context.userId,
        senderName: ws.displayName,
        source: "ai_approved",
      });
    }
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
    const { isActiveWorkspaceMember, resolveWorkspaceContext } =
      await import("@/lib/team/workspace.server");
    const row = await supabaseAdmin
      .from("ai_replies")
      .select("id, user_id, conversation_id")
      .eq("id", data.replyId)
      .maybeSingle();
    if (row.error) return { ok: false, error: row.error.message };
    if (!row.data) return { ok: false, error: "That reply couldn't be found." };
    const allowed =
      row.data.user_id === context.userId ||
      (await isActiveWorkspaceMember(context.userId, row.data.user_id));
    if (!allowed) return { ok: false, error: "That reply couldn't be found." };
    const ws = await resolveWorkspaceContext(context.userId, context.claims["email"]);
    const { error } = await supabaseAdmin
      .from("ai_replies")
      .update({
        status: "dismissed",
        detail: `Dismissed by ${ws.displayName}`,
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

function generateContextualDescription(
  businessName: string,
  category: string,
  currentText: string,
): string {
  const name = businessName.trim() || "Our Business";
  const cat = category.trim() || "Professional Services";
  const baseNotes = currentText.trim();

  if (baseNotes && baseNotes.length > 10) {
    return `${name} is a premier provider specializing in ${cat.toLowerCase()}. ${baseNotes}. We are dedicated to delivering excellence, tailored solutions, and superior value to every client we serve.`;
  }

  const lowerCat = cat.toLowerCase();
  if (lowerCat.includes("retail") || lowerCat.includes("shop")) {
    return `${name} is your trusted destination for curated goods and retail excellence. We take pride in offering top-quality products, exceptional value, and a seamless shopping experience tailored to our community.`;
  }
  if (
    lowerCat.includes("food") ||
    lowerCat.includes("drink") ||
    lowerCat.includes("cafe") ||
    lowerCat.includes("bakery") ||
    lowerCat.includes("restaurant")
  ) {
    return `${name} brings you exceptional culinary experiences and delightful flavors. Crafted with passion and fresh ingredients, we serve our community with warm hospitality and memorable tastes.`;
  }
  if (
    lowerCat.includes("service") ||
    lowerCat.includes("consulting") ||
    lowerCat.includes("legal") ||
    lowerCat.includes("accounting") ||
    lowerCat.includes("professional")
  ) {
    return `${name} provides expert consulting and professional services designed to help you succeed. With strategic guidance, industry expertise, and personalized attention, we deliver trusted results for all our clients.`;
  }
  if (
    lowerCat.includes("health") ||
    lowerCat.includes("wellness") ||
    lowerCat.includes("beauty") ||
    lowerCat.includes("salon")
  ) {
    return `${name} is dedicated to your health, wellness, and personal care. We provide professional treatments and attentive service in a welcoming environment designed to help you look and feel your best.`;
  }
  if (lowerCat.includes("home") || lowerCat.includes("trades") || lowerCat.includes("repair")) {
    return `${name} delivers reliable home services and expert craftsmanship. From repairs to custom installations, we ensure quality workmanship and dependable support for every project.`;
  }

  return `${name} is a leading provider in the ${cat} sector, committed to delivering exceptional quality, professional expertise, and outstanding customer satisfaction.`;
}

/** Refines business description text using AI or smart context generation. */
export const refineBusinessDescription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        businessName: z.string().max(200),
        category: z.string().max(120),
        currentText: z.string().max(2000),
      })
      .parse(data),
  )
  .handler(
    async ({ data }): Promise<{ ok: true; description: string } | { ok: false; error: string }> => {
      const res = await writeReply({
        system:
          "You are an expert copywriter and business consultant. Write a concise, professional, and engaging 2-3 sentence business description tailored specifically to the given business name, category, and draft text. Return ONLY the polished business description text with no quotes, markdown formatting, or preamble.",
        prompt: `Business Name: ${data.businessName || "My Business"}\nCategory: ${data.category || "General"}\nDraft/Notes: ${data.currentText || "Provide a professional description for this business."}`,
        jsonMode: false,
      });

      if (
        !res.text ||
        res.text.length < 15 ||
        res.text.includes("A professional business providing high-quality")
      ) {
        return {
          ok: true,
          description: generateContextualDescription(
            data.businessName,
            data.category,
            data.currentText,
          ),
        };
      }

      return { ok: true, description: res.text.trim() };
    },
  );

/** Runs the real prompt builder, AI model, and policy engine against draft settings with zero side effects. */
export const testAgentReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        settings: agentSettingsInput,
        contactName: z.string().max(120).default("Test customer"),
        messages: z
          .array(
            z.object({
              direction: z.enum(["incoming", "outgoing"]),
              text: z.string().min(1).max(1500),
            }),
          )
          .min(1)
          .max(20),
        simulateAfterHours: z.boolean().default(false),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const {
      buildAgentSystemPrompt,
      buildAgentUserPrompt,
      buildTranscript,
      cleanReply,
      parseAgentOutput,
    } = await import("./prompts");
    const { decidePolicy, ESCALATION_LABELS } = await import("./policy");
    const { isWithinWorkingHours } = await import("./working-hours");

    const now = new Date();
    const transcript = buildTranscript(
      data.messages.map((m, idx) => ({
        direction: m.direction,
        message_type: "text",
        message_content: m.text,
        sent_at: new Date(now.getTime() - (data.messages.length - idx) * 30_000).toISOString(),
      })),
    );
    const fullSettings = { ...data.settings, assignmentCursor: 0 };
    const latestIncoming =
      [...data.messages].reverse().find((m) => m.direction === "incoming")?.text ??
      data.messages[data.messages.length - 1]!.text;
    const withinWorkingHours = data.simulateAfterHours
      ? false
      : isWithinWorkingHours(fullSettings.workingHours, now);

    const written = await writeReply({
      system: buildAgentSystemPrompt(fullSettings),
      prompt: buildAgentUserPrompt({
        contactName: data.contactName.trim() || "Test customer",
        transcript,
        settings: fullSettings,
        instructions: "",
        now,
      }),
    });

    if (!written.text) {
      return {
        ok: false as const,
        error: written.error ?? "The AI could not generate a test reply right now.",
      };
    }

    const output = parseAgentOutput(written.text);
    const replyText = cleanReply(output.reply) ?? output.reply.trim();
    const decision = decidePolicy({
      handling: "default",
      mode: fullSettings.mode,
      withinWorkingHours,
      consecutiveAiReplies: data.messages.filter((m) => m.direction === "outgoing").length,
      escalation: fullSettings.escalation,
      incomingText: latestIncoming,
      sentiment: output.sentiment,
      modelEscalate: output.escalate,
      intent: output.intent,
      permission: output.intent ? fullSettings.permissions[output.intent] : null,
      workflowRules: fullSettings.knowledge.workflowRules,
    });

    let reasonLabel = "Allowed by your operating mode";
    if ("matchedRule" in decision && decision.matchedRule) {
      reasonLabel = `Workflow rule: ${decision.matchedRule.name}`;
    } else if ("reason" in decision && decision.reason in ESCALATION_LABELS) {
      reasonLabel = ESCALATION_LABELS[decision.reason as keyof typeof ESCALATION_LABELS];
    } else if (decision.action === "suggest") {
      reasonLabel = "Copilot mode only drafts suggestions";
    }

    return {
      ok: true as const,
      reply:
        decision.action === "escalate" && decision.sendHoldingMessage
          ? fullSettings.escalation.holdingMessage.trim() || replyText
          : replyText,
      rawDraft: replyText,
      sentiment: output.sentiment,
      intent: output.intent,
      escalate: output.escalate,
      escalateReason: output.escalateReason,
      followUpRequired: output.followUpRequired,
      orderDraft: output.orderDraft,
      decision: decision.action,
      matchedRuleName: "matchedRule" in decision ? (decision.matchedRule?.name ?? null) : null,
      matchedRuleAction: "matchedRule" in decision ? (decision.matchedRule?.action ?? null) : null,
      reasonLabel,
      withinWorkingHours,
    };
  });

/** Saves an internal team note on a conversation inside ai_agent_settings.knowledge. */
export const saveInternalNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        conversationId: z.string().uuid(),
        text: z.string().trim().min(1).max(2000),
        mentions: z.array(z.string().max(80)).max(20).optional().default([]),
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<SaveResult> => {
    const { resolveWorkspaceContext } = await import("@/lib/team/workspace.server");
    const ws = await resolveWorkspaceContext(context.userId, context.claims["email"]);
    const current = await context.supabase.from("ai_agent_settings").select("*").maybeSingle();
    if (current.error) return { ok: false, error: current.error.message };
    const parsed = parseSettingsRow((current.data as AgentSettingsRow | null) ?? null);
    const nextNotes = [
      ...(parsed.knowledge.internalNotes ?? []).slice(-499),
      {
        id: `note_${crypto.randomUUID().slice(0, 8)}`,
        conversationId: data.conversationId,
        authorName: ws.displayName || "Team member",
        text: data.text,
        mentions: data.mentions,
        createdAt: new Date().toISOString(),
      },
    ];
    const nextSettings = {
      ...parsed,
      knowledge: { ...parsed.knowledge, internalNotes: nextNotes },
    };
    const { error } = await context.supabase
      .from("ai_agent_settings")
      .upsert(settingsToRow(context.userId, nextSettings), { onConflict: "user_id" });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

/** Deletes an internal team note by id. */
export const deleteInternalNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ noteId: z.string().min(1).max(64) }).parse(data))
  .handler(async ({ data, context }): Promise<SaveResult> => {
    const current = await context.supabase.from("ai_agent_settings").select("*").maybeSingle();
    if (current.error) return { ok: false, error: current.error.message };
    const parsed = parseSettingsRow((current.data as AgentSettingsRow | null) ?? null);
    const nextNotes = (parsed.knowledge.internalNotes ?? []).filter((n) => n.id !== data.noteId);
    const nextSettings = {
      ...parsed,
      knowledge: { ...parsed.knowledge, internalNotes: nextNotes },
    };
    const { error } = await context.supabase
      .from("ai_agent_settings")
      .upsert(settingsToRow(context.userId, nextSettings), { onConflict: "user_id" });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

/** Updates canned reply templates without overwriting concurrent orders or notes. */
export const saveCannedReplies = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        cannedReplies: z
          .array(
            z.object({
              id: z.string().min(1).max(64),
              shortcut: z.string().trim().min(1).max(40),
              title: z.string().trim().min(1).max(80),
              body: z.string().trim().min(1).max(2000),
            }),
          )
          .max(100),
      })
      .parse(data),
  )
  .handler(async ({ data, context }): Promise<SaveResult> => {
    const current = await context.supabase.from("ai_agent_settings").select("*").maybeSingle();
    if (current.error) return { ok: false, error: current.error.message };
    const parsed = parseSettingsRow((current.data as AgentSettingsRow | null) ?? null);
    const nextSettings = {
      ...parsed,
      knowledge: { ...parsed.knowledge, cannedReplies: data.cannedReplies },
    };
    const { error } = await context.supabase
      .from("ai_agent_settings")
      .upsert(settingsToRow(context.userId, nextSettings), { onConflict: "user_id" });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  });

/** Creates a Commerce order straight from a WhatsApp conversation. */
export const createOrderFromChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        conversationId: z.string().uuid(),
        whatsappJid: z.string().max(120),
        customerName: z.string().trim().min(1).max(160),
        customerPhone: z.string().max(64).default(""),
        deliveryAddress: z.string().max(300).optional(),
        notes: z.string().max(1000).optional(),
        status: z.enum(["pending", "confirmed"]).default("confirmed"),
        items: z
          .array(
            z.object({
              itemId: z.string().max(64).optional(),
              itemType: z.enum(["product", "service"]),
              name: z.string().trim().min(1).max(160),
              variant: z.string().max(160).optional(),
              quantity: z.number().int().min(1).max(10000),
              unitPrice: z.string().max(80),
            }),
          )
          .min(1)
          .max(50),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => {
    const { createOrderInKnowledge } = await import("@/lib/commerce/catalog");
    const current = await context.supabase.from("ai_agent_settings").select("*").maybeSingle();
    if (current.error) return { ok: false as const, error: current.error.message };
    const parsed = parseSettingsRow((current.data as AgentSettingsRow | null) ?? null);
    const created = createOrderInKnowledge(parsed.knowledge, {
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      conversationId: data.conversationId,
      whatsappJid: data.whatsappJid,
      deliveryAddress: data.deliveryAddress,
      notes: data.notes ?? "Created from Inbox chat",
      status: data.status,
      paymentStatus: "unpaid",
      source: "manual",
      items: data.items,
    });
    const nextSettings = { ...parsed, knowledge: created.knowledge };
    const { error } = await context.supabase
      .from("ai_agent_settings")
      .upsert(settingsToRow(context.userId, nextSettings), { onConflict: "user_id" });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, order: created.order };
  });
