import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const sendOtpSchema = z.object({
  template_id: z.string().uuid().optional(),
  phone_number_id: z.string().uuid().or(z.literal("sandbox")).optional(),
  to: z.string().min(7).max(120),
  code: z.string().trim().min(4).max(16),
  purpose: z
    .enum(["auth", "login", "signup", "reset_password", "transaction", "custom"])
    .optional(),
  app_name: z.string().trim().min(1).max(60).optional(),
  code_length: z.number().int().min(4).max(8).optional(),
  expiry_minutes: z.number().int().min(1).max(30).optional(),
  max_attempts: z.number().int().min(1).max(10).optional(),
  template: z.string().trim().max(400).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const Route = createFileRoute("/api/v1/otp/send")({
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
        const auth = await authenticateApiRequest(request, ["otp.send", "messages.send"]);
        if (!auth.ok) return auth.response;

        const endpoint = "/api/v1/otp/send";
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

        const parsed = sendOtpSchema.safeParse(raw);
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

        if (
          parsed.data.phone_number_id &&
          parsed.data.phone_number_id !== "sandbox" &&
          !canAccessSession(auth.key, parsed.data.phone_number_id)
        ) {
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
            errorMessage: "Connection forbidden",
            requestSummary: parsed.data,
          });
          return apiJson(body, 404, auth.headers);
        }

        const { sendOtpChallenge } = await import("@/lib/developer/otp.server");
        const result = await sendOtpChallenge({
          userId: auth.key.userId,
          ...(parsed.data.template_id !== undefined ? { templateId: parsed.data.template_id } : {}),
          ...(parsed.data.phone_number_id !== undefined
            ? { phoneNumberId: parsed.data.phone_number_id }
            : {}),
          to: parsed.data.to,
          code: parsed.data.code,
          ...(parsed.data.purpose !== undefined ? { purpose: parsed.data.purpose } : {}),
          ...(parsed.data.app_name !== undefined ? { appName: parsed.data.app_name } : {}),
          ...(parsed.data.code_length !== undefined ? { codeLength: parsed.data.code_length } : {}),
          ...(parsed.data.expiry_minutes !== undefined
            ? { expiryMinutes: parsed.data.expiry_minutes }
            : {}),
          ...(parsed.data.max_attempts !== undefined
            ? { maxAttempts: parsed.data.max_attempts }
            : {}),
          ...(parsed.data.template !== undefined ? { template: parsed.data.template } : {}),
          ...(parsed.data.metadata !== undefined ? { metadata: parsed.data.metadata } : {}),
          allowedSessionIds: auth.key.allowedSessionIds,
        });

        if (!result.ok) {
          const body = {
            success: false,
            error: {
              code: result.code,
              message: result.error,
              request_id: auth.key.requestId,
            },
          };
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint,
            statusCode: result.status,
            errorMessage: result.error,
            requestSummary: parsed.data,
          });
          return apiJson(body, result.status, auth.headers);
        }

        const responseBody = {
          success: true,
          otp_id: result.otpId,
          message_id: result.messageId,
          to: result.to,
          purpose: result.purpose,
          app_name: result.appName,
          sender_kind: result.senderKind,
          from: result.senderPhone,
          code_length: result.codeLength,
          max_attempts: result.maxAttempts,
          expires_at: result.expiresAt,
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
          messageId: result.messageId,
          sessionId: result.senderKind === "sandbox" ? null : result.sessionId,
          incrementMessagesSent: true,
          requestSummary: parsed.data,
          responseSummary: responseBody,
        });

        return apiJson(responseBody, 200, auth.headers);
      },
    },
  },
});
