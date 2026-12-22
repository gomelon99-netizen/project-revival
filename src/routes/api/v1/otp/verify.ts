import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const verifyOtpSchema = z.object({
  otp_id: z.string().uuid().optional(),
  to: z.string().min(7).max(120).optional(),
  purpose: z
    .enum(["auth", "login", "signup", "reset_password", "transaction", "custom"])
    .optional(),
  code: z.string().trim().min(4).max(8),
});

export const Route = createFileRoute("/api/v1/otp/verify")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { apiJson, authenticateApiRequest, recordApiLog } =
          await import("@/lib/developer/auth.server");
        const auth = await authenticateApiRequest(request, ["otp.verify", "messages.send"]);
        if (!auth.ok) return auth.response;

        const endpoint = "/api/v1/otp/verify";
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

        const parsed = verifyOtpSchema.safeParse(raw);
        if (!parsed.success) {
          const body = {
            success: false,
            error: {
              code: "validation_error",
              message: parsed.error.issues[0]?.message ?? "Invalid verification parameters.",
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

        const { verifyOtpChallenge } = await import("@/lib/developer/otp.server");
        const result = await verifyOtpChallenge({
          userId: auth.key.userId,
          ...(parsed.data.otp_id !== undefined ? { otpId: parsed.data.otp_id } : {}),
          ...(parsed.data.to !== undefined ? { to: parsed.data.to } : {}),
          ...(parsed.data.purpose !== undefined ? { purpose: parsed.data.purpose } : {}),
          code: parsed.data.code,
        });

        if (!result.ok) {
          const body = {
            success: false,
            verified: false,
            ...(result.attemptsRemaining !== undefined
              ? { attempts_remaining: result.attemptsRemaining }
              : {}),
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
            requestSummary: raw,
          });
          return apiJson(body, result.status, auth.headers);
        }

        const responseBody = {
          success: true,
          verified: true,
          otp_id: result.otpId,
          to: result.to,
          purpose: result.purpose,
          verified_at: result.verifiedAt,
        };
        await recordApiLog({
          key: auth.key,
          method: "POST",
          endpoint,
          statusCode: 200,
          requestSummary: raw,
          responseSummary: responseBody,
        });
        return apiJson(responseBody, 200, auth.headers);
      },
    },
  },
});
