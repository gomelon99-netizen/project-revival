import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const aiRespondSchema = z.object({
  phone_number_id: z.string().uuid().optional(),
  conversation_id: z.string().uuid().optional(),
  customer_message: z.string().min(1).max(4000).optional(),
  instructions: z.string().max(1000).optional(),
  mode: z.enum(["suggest", "send", "workflow"]).default("suggest"),
});

export const Route = createFileRoute("/api/v1/ai/respond")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { apiJson, authenticateApiRequest, canAccessSession, recordApiLog } =
          await import("@/lib/developer/auth.server");
        const auth = await authenticateApiRequest(request, ["ai.invoke"]);
        if (!auth.ok) return auth.response;

        const endpoint = "/api/v1/ai/respond";
        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          return apiJson(
            {
              success: false,
              error: {
                code: "invalid_json",
                message: "Invalid JSON body.",
                request_id: auth.key.requestId,
              },
            },
            400,
            auth.headers,
          );
        }
        const parsed = aiRespondSchema.safeParse(raw);
        if (!parsed.success) {
          return apiJson(
            {
              success: false,
              error: {
                code: "validation_error",
                message: parsed.error.issues[0]?.message ?? "Invalid AI request.",
                request_id: auth.key.requestId,
              },
            },
            400,
            auth.headers,
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { loadSettings } = await import("@/lib/agent/engine.server");
        const {
          buildAgentSystemPrompt,
          buildAgentUserPrompt,
          buildTranscript,
          cleanReply,
          parseAgentOutput,
        } = await import("@/lib/agent/prompts");
        const { writeReply } = await import("@/lib/ai-gateway-reply.server");
        const { dispatchWebhookEvent } = await import("@/lib/developer/webhooks.server");

        const settings = await loadSettings(auth.key.userId);
        let conversation: {
          id: string;
          session_id: string;
          whatsapp_jid: string;
          contact_name: string | null;
          handling: string;
          ai_instructions: string | null;
        } | null = null;

        if (parsed.data.conversation_id) {
          const { data } = await supabaseAdmin
            .from("conversations")
            .select("id, session_id, whatsapp_jid, contact_name, handling, ai_instructions")
            .eq("user_id", auth.key.userId)
            .eq("id", parsed.data.conversation_id)
            .maybeSingle();
          conversation = data;
          if (!conversation || !canAccessSession(auth.key, conversation.session_id)) {
            return apiJson(
              {
                success: false,
                error: {
                  code: "conversation_not_found",
                  message: "Conversation not found or inaccessible.",
                  request_id: auth.key.requestId,
                },
              },
              404,
              auth.headers,
            );
          }
          // Enforce human-takeover rules: never bypass a human-owned or resolved chat when sending.
          if (
            parsed.data.mode === "send" &&
            (conversation.handling === "human" || conversation.handling === "waiting_human")
          ) {
            await recordApiLog({
              key: auth.key,
              method: "POST",
              endpoint,
              statusCode: 409,
              sessionId: conversation.session_id,
              errorMessage: "Blocked by human takeover",
            });
            return apiJson(
              {
                success: false,
                error: {
                  code: "human_takeover_active",
                  message:
                    "A human agent currently owns this conversation. Use mode='suggest' or release takeover first.",
                  request_id: auth.key.requestId,
                },
              },
              409,
              auth.headers,
            );
          }
        }

        const transcriptRows = conversation
          ? ((
              await supabaseAdmin
                .from("messages")
                .select("direction, message_type, message_content, sent_at")
                .eq("conversation_id", conversation.id)
                .order("sent_at", { ascending: false })
                .limit(20)
            ).data ?? [])
          : parsed.data.customer_message
            ? [
                {
                  direction: "incoming",
                  message_type: "text",
                  message_content: parsed.data.customer_message,
                  sent_at: new Date().toISOString(),
                },
              ]
            : [];

        if (transcriptRows.length === 0) {
          return apiJson(
            {
              success: false,
              error: {
                code: "missing_context",
                message: "Provide either conversation_id or customer_message.",
                request_id: auth.key.requestId,
              },
            },
            400,
            auth.headers,
          );
        }

        const written = await writeReply({
          system: buildAgentSystemPrompt(settings),
          prompt: buildAgentUserPrompt({
            contactName: conversation?.contact_name ?? "customer",
            transcript: buildTranscript(transcriptRows),
            settings,
            instructions: [conversation?.ai_instructions, parsed.data.instructions]
              .filter(Boolean)
              .join("\n"),
            customerContext: "",
            now: new Date(),
          }),
        });

        if (!written.text) {
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint,
            statusCode: 502,
            errorMessage: written.error ?? "AI error",
          });
          return apiJson(
            {
              success: false,
              error: {
                code: "ai_error",
                message: written.error ?? "AI agent failed to generate a response.",
                request_id: auth.key.requestId,
              },
            },
            502,
            auth.headers,
          );
        }

        const output = parseAgentOutput(written.text);
        const replyText = cleanReply(output.reply);
        if (!replyText) {
          return apiJson(
            {
              success: false,
              error: {
                code: "empty_ai_reply",
                message: "AI returned an empty response.",
                request_id: auth.key.requestId,
              },
            },
            502,
            auth.headers,
          );
        }

        let sentMessageId: string | null = null;
        let executionStatus = parsed.data.mode === "send" ? "sent" : "suggested";

        if (parsed.data.mode === "send") {
          if (!conversation) {
            return apiJson(
              {
                success: false,
                error: {
                  code: "conversation_required",
                  message: "conversation_id is required when mode='send'.",
                  request_id: auth.key.requestId,
                },
              },
              400,
              auth.headers,
            );
          }
          if (output.escalate) {
            executionStatus = "escalated";
            await dispatchWebhookEvent({
              userId: auth.key.userId,
              eventType: "ai.escalation",
              sessionId: conversation.session_id,
              data: { conversation_id: conversation.id, reason: "ai_flagged_escalation" },
            });
          } else {
            const { getOwnedConnection, sendProviderText } =
              await import("@/lib/developer/provider.server");
            const connection = await getOwnedConnection(auth.key.userId, conversation.session_id);
            if (!connection) {
              return apiJson(
                {
                  success: false,
                  error: {
                    code: "connection_not_found",
                    message: "Connected WhatsApp number not found.",
                    request_id: auth.key.requestId,
                  },
                },
                404,
                auth.headers,
              );
            }
            const sendRes = await sendProviderText({
              userId: auth.key.userId,
              connection,
              jid: conversation.whatsapp_jid,
              text: replyText,
            });
            if (!sendRes.ok) {
              await recordApiLog({
                key: auth.key,
                method: "POST",
                endpoint,
                statusCode: 502,
                sessionId: connection.id,
                errorMessage: sendRes.error,
              });
              return apiJson(
                {
                  success: false,
                  error: {
                    code: "send_failed",
                    message: sendRes.error,
                    request_id: auth.key.requestId,
                  },
                },
                502,
                auth.headers,
              );
            }
            sentMessageId = sendRes.id || null;
          }
        } else if (parsed.data.mode === "workflow" && conversation) {
          await supabaseAdmin.from("ai_replies").insert({
            user_id: auth.key.userId,
            conversation_id: conversation.id,
            kind: "reply",
            status: "suggested",
            mode: settings.mode,
            reply_text: replyText,
            sentiment: output.sentiment,
            action: output.intent,
            detail: "Generated via Developer API",
          });
          executionStatus = "queued_suggestion";
        }

        await dispatchWebhookEvent({
          userId: auth.key.userId,
          eventType: "ai.response.generated",
          sessionId: conversation?.session_id ?? null,
          data: {
            conversation_id: conversation?.id ?? null,
            mode: parsed.data.mode,
            status: executionStatus,
            sentiment: output.sentiment,
            intent: output.intent,
            escalate: output.escalate,
          },
        });

        await recordApiLog({
          key: auth.key,
          method: "POST",
          endpoint,
          statusCode: 200,
          messageId: sentMessageId,
          sessionId: conversation?.session_id ?? null,
          incrementMessagesSent: Boolean(sentMessageId),
        });

        return apiJson(
          {
            success: true,
            data: {
              status: executionStatus,
              reply: replyText,
              sentiment: output.sentiment,
              intent: output.intent,
              escalate: output.escalate,
              message_id: sentMessageId,
            },
          },
          200,
          auth.headers,
        );
      },
    },
  },
});
