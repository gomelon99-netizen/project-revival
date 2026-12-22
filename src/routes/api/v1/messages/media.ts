import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const mediaSchema = z.object({
  phone_number_id: z.string().uuid(),
  to: z.string().min(7).max(120),
  type: z.enum(["image", "audio", "document", "video"]),
  media_url: z.string().url().max(2000).optional(),
  data: z.string().max(8_000_000).optional(),
  mime_type: z.string().max(120).optional(),
  file_name: z.string().max(180).optional(),
  caption: z.string().max(1024).optional(),
});

export const Route = createFileRoute("/api/v1/messages/media")({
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
        const auth = await authenticateApiRequest(request, ["messages.media.send"]);
        if (!auth.ok) return auth.response;

        const endpoint = "/api/v1/messages/media";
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
          return apiJson(
            {
              success: false,
              error: {
                code: "invalid_json",
                message: "Request body must be valid JSON.",
                request_id: auth.key.requestId,
              },
            },
            400,
            auth.headers,
          );
        }

        const parsed = mediaSchema.safeParse(raw);
        if (!parsed.success) {
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint,
            statusCode: 400,
            errorMessage: "Validation error",
          });
          return apiJson(
            {
              success: false,
              error: {
                code: "validation_error",
                message: parsed.error.issues[0]?.message ?? "Invalid request parameters.",
                request_id: auth.key.requestId,
              },
            },
            400,
            auth.headers,
          );
        }

        if (parsed.data.type === "video") {
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint,
            statusCode: 400,
            errorMessage: "Video not supported on WhatsApp Web connection",
          });
          return apiJson(
            {
              success: false,
              error: {
                code: "unsupported_media_type",
                message:
                  "This WhatsApp connection currently supports image, audio, and document media only.",
                request_id: auth.key.requestId,
              },
            },
            400,
            auth.headers,
          );
        }

        const {
          fetchValidatedMedia,
          getOwnedConnection,
          normalizeRecipientJid,
          sendProviderMedia,
        } = await import("@/lib/developer/provider.server");
        const connection = await getOwnedConnection(auth.key.userId, parsed.data.phone_number_id);
        if (!connection || !canAccessSession(auth.key, connection.id)) {
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint,
            statusCode: 404,
            errorMessage: "Connection not found",
          });
          return apiJson(
            {
              success: false,
              error: {
                code: "connection_not_found",
                message: "Connected WhatsApp number not found or inaccessible.",
                request_id: auth.key.requestId,
              },
            },
            404,
            auth.headers,
          );
        }

        const jid = normalizeRecipientJid(parsed.data.to);
        if (!jid) {
          return apiJson(
            {
              success: false,
              error: {
                code: "invalid_recipient",
                message: "Invalid recipient phone number.",
                request_id: auth.key.requestId,
              },
            },
            400,
            auth.headers,
          );
        }

        let base64Data = parsed.data.data;
        let mimeType = parsed.data.mime_type;
        let fileName = parsed.data.file_name;

        if (parsed.data.media_url) {
          const downloaded = await fetchValidatedMedia(parsed.data.media_url);
          if (!downloaded.ok) {
            const errBody = {
              success: false,
              error: {
                code: "invalid_media_url",
                message: downloaded.error,
                request_id: auth.key.requestId,
              },
            };
            await recordApiLog({
              key: auth.key,
              method: "POST",
              endpoint,
              statusCode: downloaded.status,
              sessionId: connection.id,
              errorMessage: downloaded.error,
              requestSummary: parsed.data,
              responseSummary: errBody,
            });
            return apiJson(errBody, downloaded.status, auth.headers);
          }
          base64Data = downloaded.data;
          mimeType = mimeType || downloaded.mimeType;
          fileName = fileName || downloaded.fileName;
        }

        if (!base64Data || !mimeType) {
          return apiJson(
            {
              success: false,
              error: {
                code: "missing_media",
                message: "Provide either media_url (HTTPS) or base64 data with mime_type.",
                request_id: auth.key.requestId,
              },
            },
            400,
            auth.headers,
          );
        }

        const sent = await sendProviderMedia({
          userId: auth.key.userId,
          connection,
          jid,
          type: parsed.data.type,
          data: base64Data,
          mimeType,
          fileName,
          caption: parsed.data.caption,
        });

        if (!sent.ok) {
          const status = sent.status === 429 ? 429 : sent.status === 409 ? 409 : 502;
          const errBody = {
            success: false,
            error: { code: "send_failed", message: sent.error, request_id: auth.key.requestId },
          };
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint,
            statusCode: status,
            sessionId: connection.id,
            errorMessage: sent.error,
            requestSummary: parsed.data,
            responseSummary: errBody,
          });
          return apiJson(errBody, status, auth.headers);
        }

        const messageId = sent.id || `msg_${auth.key.requestId}`;
        const responseBody = {
          success: true,
          message_id: messageId,
          status: "sent",
          provider: "whatsapp_web",
          media_type: parsed.data.type,
          phone_number_id: connection.id,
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
        return apiJson(responseBody, 200, auth.headers);
      },
    },
  },
});
