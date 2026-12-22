import { randomUUID } from "node:crypto";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { hashApiKey } from "./crypto.server";
import type { ApiScope } from "./types";
import { isMissingDeveloperSchemaError } from "./webhooks.server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const devDb = () => supabaseAdmin as any;

export interface AuthenticatedApiKey {
  id: string;
  userId: string;
  keyPrefix: string;
  environment: "live" | "test";
  scopes: Set<string>;
  allowedSessionIds: string[] | null;
  rateLimitPerMin: number;
  requestId: string;
  startedAt: number;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

export function checkSlidingRateLimit(
  bucketKey: string,
  limit: number,
  windowMs = 60_000,
  now = Date.now(),
): {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetSeconds: number;
  retryAfterSeconds: number;
} {
  let bucket = rateBuckets.get(bucketKey);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + windowMs };
    rateBuckets.set(bucketKey, bucket);
  }
  const resetSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  if (bucket.count >= limit) {
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetSeconds,
      retryAfterSeconds: resetSeconds,
    };
  }
  bucket.count += 1;
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - bucket.count),
    resetSeconds,
    retryAfterSeconds: 0,
  };
}

function rateHeaders(info: ReturnType<typeof checkSlidingRateLimit>): Record<string, string> {
  const headers: Record<string, string> = {
    "RateLimit-Limit": String(info.limit),
    "RateLimit-Remaining": String(info.remaining),
    "RateLimit-Reset": String(info.resetSeconds),
  };
  if (!info.allowed) {
    headers["Retry-After"] = String(info.retryAfterSeconds);
  }
  return headers;
}

export function apiJson(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

function extractRawKey(request: Request): string | null {
  const auth = request.headers.get("authorization");
  if (auth?.toLowerCase().startsWith("bearer ")) {
    const token = auth.slice(7).trim();
    if (token.startsWith("cc_live_") || token.startsWith("cc_test_")) return token;
  }
  const headerKey = request.headers.get("x-api-key")?.trim();
  if (headerKey && (headerKey.startsWith("cc_live_") || headerKey.startsWith("cc_test_"))) {
    return headerKey;
  }
  return null;
}

export function canAccessSession(key: AuthenticatedApiKey, sessionId: string): boolean {
  if (!key.allowedSessionIds || key.allowedSessionIds.length === 0) return true;
  return key.allowedSessionIds.includes(sessionId);
}

const BLOCKED_LOG_KEYS = new Set([
  "authorization",
  "x-api-key",
  "api_key",
  "secret",
  "secret_encrypted",
  "key_hash",
  "password",
  "token",
  "data",
  "message",
  "text",
  "code",
  "otp",
  "code_hash",
]);

function sanitizeLogValue(value: unknown, depth: number): unknown {
  if (depth > 3) return "[truncated]";
  if (typeof value === "number" || typeof value === "boolean" || value === null) {
    return value;
  }
  if (typeof value === "string") {
    return value.length > 1000 ? `${value.slice(0, 1000)}…` : value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeLogValue(item, depth + 1));
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (BLOCKED_LOG_KEYS.has(k.toLowerCase())) {
        out[k] = typeof v === "string" ? `[redacted:${v.length}chars]` : "[redacted]";
      } else {
        out[k] = sanitizeLogValue(v, depth + 1);
      }
    }
    return out;
  }
  return undefined;
}

/** Strips sensitive keys before saving API request/response summaries to logs. */
export function sanitizeSummary(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return sanitizeLogValue(value, 0) as Record<string, unknown>;
}

export async function recordApiLog(input: {
  key: AuthenticatedApiKey;
  method: string;
  endpoint: string;
  statusCode: number;
  messageId?: string | null;
  errorMessage?: string | null;
  sessionId?: string | null;
  incrementMessagesSent?: boolean;
  requestSummary?: unknown;
  responseSummary?: unknown;
}): Promise<void> {
  try {
    const elapsed = Math.max(0, Date.now() - input.key.startedAt);
    await devDb()
      .from("api_request_logs")
      .insert({
        user_id: input.key.userId,
        api_key_id: input.key.id,
        api_key_prefix: input.key.keyPrefix,
        request_id: input.key.requestId,
        method: input.method,
        endpoint: input.endpoint,
        status_code: input.statusCode,
        response_time_ms: elapsed,
        message_id: input.messageId ?? null,
        error_message: input.errorMessage ? input.errorMessage.slice(0, 300) : null,
        request_summary: sanitizeSummary(input.requestSummary),
        response_summary: sanitizeSummary(input.responseSummary),
      });

    const today = new Date().toISOString().slice(0, 10);
    const isSuccess = input.statusCode >= 200 && input.statusCode < 400;
    let query = devDb()
      .from("api_usage_records")
      .select("id, requests_count, success_count, failed_count, messages_sent")
      .eq("user_id", input.key.userId)
      .eq("period_date", today)
      .eq("api_key_id", input.key.id);
    query = input.sessionId
      ? query.eq("session_id", input.sessionId)
      : query.is("session_id", null);
    const { data: existing } = await query.maybeSingle();

    if (existing) {
      await devDb()
        .from("api_usage_records")
        .update({
          requests_count: Number(existing.requests_count ?? 0) + 1,
          success_count: Number(existing.success_count ?? 0) + (isSuccess ? 1 : 0),
          failed_count: Number(existing.failed_count ?? 0) + (isSuccess ? 0 : 1),
          messages_sent:
            Number(existing.messages_sent ?? 0) + (input.incrementMessagesSent ? 1 : 0),
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);
    } else {
      await devDb()
        .from("api_usage_records")
        .insert({
          user_id: input.key.userId,
          api_key_id: input.key.id,
          session_id: input.sessionId ?? null,
          period_date: today,
          requests_count: 1,
          success_count: isSuccess ? 1 : 0,
          failed_count: isSuccess ? 0 : 1,
          messages_sent: input.incrementMessagesSent ? 1 : 0,
        });
    }
  } catch {
    // Logging must never crash a valid API response.
  }
}

export async function checkIdempotency(
  userId: string,
  idempotencyKey: string | null,
): Promise<{ hit: true; statusCode: number; body: unknown } | { hit: false }> {
  if (!idempotencyKey || idempotencyKey.length > 128) return { hit: false };
  try {
    const { data } = await devDb()
      .from("api_idempotency_keys")
      .select("status_code, response_body")
      .eq("user_id", userId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    if (!data) return { hit: false };
    return { hit: true, statusCode: Number(data.status_code ?? 200), body: data.response_body };
  } catch {
    return { hit: false };
  }
}

export async function saveIdempotency(input: {
  userId: string;
  idempotencyKey: string | null;
  endpoint: string;
  statusCode: number;
  responseBody: unknown;
}): Promise<void> {
  if (!input.idempotencyKey || input.idempotencyKey.length > 128) return;
  try {
    await devDb().from("api_idempotency_keys").insert({
      user_id: input.userId,
      idempotency_key: input.idempotencyKey,
      endpoint: input.endpoint,
      status_code: input.statusCode,
      response_body: input.responseBody,
    });
  } catch {
    // Duplicate insert ignored.
  }
}

/** Authenticates an API key, enforces scope & rate limit, and returns structured error responses. */
export async function authenticateApiRequest(
  request: Request,
  requiredScopes: ApiScope[],
): Promise<
  | { ok: true; key: AuthenticatedApiKey; headers: Record<string, string> }
  | { ok: false; response: Response }
> {
  const requestId = `req_${randomUUID().replace(/-/g, "").slice(0, 20)}`;
  const startedAt = Date.now();
  const rawKey = extractRawKey(request);
  if (!rawKey) {
    return {
      ok: false,
      response: apiJson(
        {
          success: false,
          error: {
            code: "missing_api_key",
            message: "Provide your API key via Authorization: Bearer cc_live_... or x-api-key.",
            request_id: requestId,
          },
        },
        401,
        { "X-Request-Id": requestId },
      ),
    };
  }

  const keyHash = hashApiKey(rawKey);
  let row: {
    id: string;
    user_id: string;
    key_prefix: string;
    environment: "live" | "test";
    status: string;
    allowed_session_ids: string[] | null;
    rate_limit_per_min: number;
    expires_at: string | null;
  } | null = null;

  try {
    const { data, error } = await devDb()
      .from("api_keys")
      .select(
        "id, user_id, key_prefix, environment, status, allowed_session_ids, rate_limit_per_min, expires_at",
      )
      .eq("key_hash", keyHash)
      .maybeSingle();
    if (error) {
      if (isMissingDeveloperSchemaError(error)) {
        return {
          ok: false,
          response: apiJson(
            {
              success: false,
              error: {
                code: "developer_schema_missing",
                message:
                  "Developer Portal database tables have not been created yet. Run supabase/developer_portal_schema.sql in Supabase.",
                request_id: requestId,
              },
            },
            503,
            { "X-Request-Id": requestId },
          ),
        };
      }
      throw error;
    }
    row = data;
  } catch {
    return {
      ok: false,
      response: apiJson(
        {
          success: false,
          error: {
            code: "auth_error",
            message: "Could not verify API key.",
            request_id: requestId,
          },
        },
        500,
        { "X-Request-Id": requestId },
      ),
    };
  }

  if (!row || row.status !== "active") {
    return {
      ok: false,
      response: apiJson(
        {
          success: false,
          error: {
            code: "invalid_api_key",
            message: "API key is invalid or has been revoked.",
            request_id: requestId,
          },
        },
        401,
        { "X-Request-Id": requestId },
      ),
    };
  }

  if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) {
    await devDb().from("api_keys").update({ status: "expired" }).eq("id", row.id);
    return {
      ok: false,
      response: apiJson(
        {
          success: false,
          error: {
            code: "expired_api_key",
            message: "This API key has expired. Generate a new key in the Developers portal.",
            request_id: requestId,
          },
        },
        401,
        { "X-Request-Id": requestId },
      ),
    };
  }

  const { data: perms } = await devDb()
    .from("api_key_permissions")
    .select("scope")
    .eq("api_key_id", row.id);
  const scopes = new Set<string>(((perms ?? []) as { scope: string }[]).map((p) => p.scope));

  const missingScope = requiredScopes.length > 0 && !requiredScopes.some((s) => scopes.has(s));
  const rate = checkSlidingRateLimit(`key:${row.id}`, row.rate_limit_per_min || 60);
  const headers = { "X-Request-Id": requestId, ...rateHeaders(rate) };

  const key: AuthenticatedApiKey = {
    id: row.id,
    userId: row.user_id,
    keyPrefix: row.key_prefix,
    environment: row.environment,
    scopes,
    allowedSessionIds: row.allowed_session_ids,
    rateLimitPerMin: row.rate_limit_per_min || 60,
    requestId,
    startedAt,
  };

  if (!rate.allowed) {
    await recordApiLog({
      key,
      method: request.method,
      endpoint: new URL(request.url).pathname,
      statusCode: 429,
      errorMessage: "Rate limit exceeded",
    });
    return {
      ok: false,
      response: apiJson(
        {
          success: false,
          error: {
            code: "rate_limit_exceeded",
            message: `Rate limit of ${rate.limit} requests/min exceeded. Retry in ${rate.retryAfterSeconds}s.`,
            request_id: requestId,
          },
        },
        429,
        headers,
      ),
    };
  }

  if (missingScope) {
    await recordApiLog({
      key,
      method: request.method,
      endpoint: new URL(request.url).pathname,
      statusCode: 403,
      errorMessage: `Missing required scope: ${requiredScopes.join(" or ")}`,
    });
    return {
      ok: false,
      response: apiJson(
        {
          success: false,
          error: {
            code: "insufficient_scope",
            message: `This API key lacks the required permission (${requiredScopes.join(" or ")}).`,
            request_id: requestId,
          },
        },
        403,
        headers,
      ),
    };
  }

  // Best-effort last_used_at update.
  void devDb().from("api_keys").update({ last_used_at: new Date().toISOString() }).eq("id", row.id);

  return { ok: true, key, headers };
}
