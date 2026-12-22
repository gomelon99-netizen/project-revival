import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const sendTextSchema = z.object({
  phone_number_id: z.string().uuid().or(z.literal("sandbox")),
  to: z.string().min(7).max(120),
  type: z.literal("text").optional().default("text"),
  message: z.string().min(1).max(4096),
});

export const Route = createFileRoute("/api/v1/messages/send")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const {
          apiJson,
          authenticateApiRequest,
          canAccessSession,
          checkIdempotency,
          recordApiLog,
          saveIdempotency,
        } = await import("@/lib/developer/auth.server");
        const auth = await authenticateApiRequest(request, ["messages.send", "sandbox.send"]);
        if (!auth.ok) return auth.response;

        const endpoint = "/api/v1/messages/send";
        const idempotencyKey = request.headers.get("idempotency-key")?.trim() || null;
        const cached = await checkIdempotency(auth.key.userId, idempotencyKey);
        if (cached.hit) {
          return apiJson(cached.body, cached.statusCode, {
            ...auth.headers,
            "Idempotency-Replayed": "true",
          });
        }

        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          const body = {
            success: false,
            error: {
              code: "invalid_json",
              message: "Request body must be valid JSON.",
              request_id: auth.key.requestId,
            },
          };
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint,
            statusCode: 400,
            errorMessage: "Invalid JSON",
          });
          return apiJson(body, 400, auth.headers);
        }

        const parsed = sendTextSchema.safeParse(raw);
        if (!parsed.success) {
          const body = {
            success: false,
            error: {
              code: "validation_error",
              message: parsed.error.issues[0]?.message ?? "Invalid request parameters.",
              request_id: auth.key.requestId,
            },
          };
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint,
            statusCode: 400,
            errorMessage: "Validation failed",
            requestSummary: raw,
          });
          return apiJson(body, 400, auth.headers);
        }

        const { isSandboxReference, sendViaSandbox } =
          await import("@/lib/developer/sandbox.server");
        if (isSandboxReference(parsed.data.phone_number_id)) {
          const sandboxSent = await sendViaSandbox({
            userId: auth.key.userId,
            to: parsed.data.to,
            text: parsed.data.message,
            kind: "message",
          });
          if (!sandboxSent.ok) {
            const body = {
              success: false,
              error: {
                code:
                  sandboxSent.status === 429
                    ? "rate_limit_exceeded"
                    : sandboxSent.status === 400
                      ? "invalid_recipient"
                      : "sandbox_unavailable",
                message: sandboxSent.error,
                request_id: auth.key.requestId,
              },
            };
            await recordApiLog({
              key: auth.key,
              method: "POST",
              endpoint,
              statusCode: sandboxSent.status,
              errorMessage: sandboxSent.error,
              requestSummary: parsed.data,
            });
            return apiJson(body, sandboxSent.status, auth.headers);
          }

          const messageId = sandboxSent.id || `msg_${auth.key.requestId}`;
          const responseBody = {
            success: true,
            message_id: messageId,
            status: "sent",
            provider: "whatsapp_web",
            sandbox: true,
            phone_number_id: "sandbox",
            from: sandboxSent.senderPhone,
            to: sandboxSent.recipient,
          };
          await saveIdempotency({
            userId: auth.key.userId,
            idempotencyKey,
            endpoint,
            statusCode: 200,
            responseBody,
          });
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint,
            statusCode: 200,
            messageId,
            incrementMessagesSent: true,
            requestSummary: parsed.data,
            responseSummary: responseBody,
          });
          return apiJson(responseBody, 200, auth.headers);
        }

        const { getOwnedConnection, normalizeRecipientJid, sendProviderText } =
          await import("@/lib/developer/provider.server");
        const connection = await getOwnedConnection(auth.key.userId, parsed.data.phone_number_id);
        if (!connection || !canAccessSession(auth.key, connection.id)) {
          const body = {
            success: false,
            error: {
              code: "connection_not_found",
              message: "Connected WhatsApp number not found or not accessible with this API key.",
              request_id: auth.key.requestId,
            },
          };
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint,
            statusCode: 404,
            errorMessage: "Connection not found or forbidden",
            requestSummary: parsed.data,
          });
          return apiJson(body, 404, auth.headers);
        }

        const jid = normalizeRecipientJid(parsed.data.to);
        if (!jid) {
          const body = {
            success: false,
            error: {
              code: "invalid_recipient",
              message: "Provide a valid recipient phone number including country code.",
              request_id: auth.key.requestId,
            },
          };
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint,
            statusCode: 400,
            sessionId: connection.id,
            errorMessage: "Invalid recipient",
            requestSummary: parsed.data,
          });
          return apiJson(body, 400, auth.headers);
        }

        // Respect human takeover: never silently message a conversation owned by a human agent.
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: conv } = await supabaseAdmin
          .from("conversations")
          .select("id, handling")
          .eq("user_id", auth.key.userId)
          .eq("whatsapp_jid", jid)
          .maybeSingle();
        if (conv && (conv.handling === "human" || conv.handling === "waiting_human")) {
          const body = {
            success: false,
            error: {
              code: "human_takeover_active",
              message:
                "This conversation is currently assigned to a human agent. Release takeover before sending via API.",
              request_id: auth.key.requestId,
            },
          };
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint,
            statusCode: 409,
            sessionId: connection.id,
            errorMessage: "Blocked by human takeover",
            requestSummary: parsed.data,
          });
          return apiJson(body, 409, auth.headers);
        }

        const sent = await sendProviderText({
          userId: auth.key.userId,
          connection,
          jid,
          text: parsed.data.message,
        });
        if (!sent.ok) {
          const status = sent.status === 429 ? 429 : sent.status === 409 ? 409 : 502;
          const body = {
            success: false,
            error: {
              code:
                status === 429
                  ? "provider_rate_limited"
                  : status === 409
                    ? "connection_unavailable"
                    : "send_failed",
              message: sent.error,
              request_id: auth.key.requestId,
            },
          };
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint,
            statusCode: status,
            sessionId: connection.id,
            errorMessage: sent.error,
            requestSummary: parsed.data,
          });
          return apiJson(body, status, auth.headers);
        }

        const messageId = sent.id || `msg_${auth.key.requestId}`;
        const responseBody = {
          success: true,
          message_id: messageId,
          status: "sent",
          provider: "whatsapp_web",
          phone_number_id: connection.id,
          to: parsed.data.to,
        };

        await saveIdempotency({
          userId: auth.key.userId,
          idempotencyKey,
          endpoint,
          statusCode: 200,
          responseBody,
        });
        await recordApiLog({
          key: auth.key,
          method: "POST",
          endpoint,
          statusCode: 200,
          messageId,
          sessionId: connection.id,
          incrementMessagesSent: true,
          requestSummary: parsed.data,
          responseSummary: responseBody,
        });

        const { dispatchWebhookEvent } = await import("@/lib/developer/webhooks.server");
        await dispatchWebhookEvent({
          userId: auth.key.userId,
          eventType: "message.sent",
          sessionId: connection.id,
          eventId: `evt_sent_${messageId}`,
          data: {
            message_id: messageId,
            phone_number_id: connection.id,
            to: parsed.data.to,
            message_type: "text",
            status: "sent",
            source: "api",
          },
        });

        return apiJson(responseBody, 200, auth.headers);
      },
    },
  },
});
