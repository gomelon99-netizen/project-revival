import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";

import { ALL_SCOPES, ALL_WEBHOOK_EVENTS, PROVIDER_CAPABILITIES } from "./types";

const EXPIRY_DAYS_MAP: Record<string, number | null> = {
  "30d": 30,
  "90d": 90,
  "180d": 180,
  "365d": 365,
  never: null,
};

export interface ApiKeySummary {
  id: string;
  name: string;
  description: string;
  environment: "live" | "test";
  keyPrefix: string;
  status: string;
  scopes: string[];
  allowedSessionIds: string[] | null;
  rateLimitPerMin: number;
  expiresAt: string | null;
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface ConnectedNumberItem {
  id: string;
  phoneNumber: string | null;
  connectionName: string;
  provider: string;
  providerLabel: string;
  status: string;
  detail: string | null;
  connectedAt: string;
  lastActivityAt: string;
  apiAvailable: boolean;
  capabilities: typeof PROVIDER_CAPABILITIES.whatsapp_web;
}

export interface WebhookSummary {
  id: string;
  name: string;
  url: string;
  secretPrefix: string;
  events: string[];
  allowedSessionIds: string[] | null;
  active: boolean;
  maxAttempts: number;
  createdAt: string;
  updatedAt: string;
}

export interface WebhookDeliveryItem {
  id: string;
  webhookId: string;
  eventId: string;
  eventType: string;
  destinationUrl: string;
  payload: { [key: string]: Json | undefined };
  httpStatus: number | null;
  responseBodyPreview: string | null;
  responseTimeMs: number | null;
  attemptNumber: number;
  maxAttempts: number;
  status: string;
  errorMessage: string | null;
  nextRetryAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

export interface ApiLogItem {
  id: string;
  apiKeyId: string | null;
  apiKeyPrefix: string | null;
  requestId: string;
  method: string;
  endpoint: string;
  statusCode: number;
  responseTimeMs: number;
  messageId: string | null;
  errorMessage: string | null;
  requestSummary: { [key: string]: Json | undefined } | null;
  responseSummary: { [key: string]: Json | undefined } | null;
  createdAt: string;
}

export interface DeveloperSettingsData {
  allowNonExpiringKeys: boolean;
  defaultRateLimitPerMin: number;
  webhookMaxAttempts: number;
  requireHttpsWebhooks: boolean;
}

export interface DeveloperOverviewData {
  schemaReady: boolean;
  totals: {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    messagesSent: number;
    incomingMessages: number;
    webhookSuccessRate: number;
    webhookFailures: number;
    activeApiKeys: number;
    connectedNumbers: number;
  };
  chart: { date: string; requests: number; messages: number; failures: number }[];
  recentRequests: ApiLogItem[];
  recentDeliveries: WebhookDeliveryItem[];
  linkServiceConfigured: boolean;
}

async function getDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return supabaseAdmin as any;
}

async function isMissing(error: unknown): Promise<boolean> {
  const { isMissingDeveloperSchemaError } = await import("./webhooks.server");
  return isMissingDeveloperSchemaError(error);
}

const DEFAULT_DEV_SETTINGS: DeveloperSettingsData = {
  allowNonExpiringKeys: true,
  defaultRateLimitPerMin: 60,
  webhookMaxAttempts: 5,
  requireHttpsWebhooks: true,
};

function mapDeliveryRow(r: Record<string, unknown>): WebhookDeliveryItem {
  return {
    id: String(r["id"] ?? ""),
    webhookId: String(r["webhook_id"] ?? ""),
    eventId: String(r["event_id"] ?? ""),
    eventType: String(r["event_type"] ?? ""),
    destinationUrl: String(r["destination_url"] ?? ""),
    payload: (r["payload"] as { [key: string]: Json | undefined }) ?? {},
    httpStatus: typeof r["http_status"] === "number" ? r["http_status"] : null,
    responseBodyPreview:
      typeof r["response_body_preview"] === "string" ? r["response_body_preview"] : null,
    responseTimeMs: typeof r["response_time_ms"] === "number" ? r["response_time_ms"] : null,
    attemptNumber: Number(r["attempt_number"] ?? 1),
    maxAttempts: Number(r["max_attempts"] ?? 5),
    status: String(r["status"] ?? "pending"),
    errorMessage: typeof r["error_message"] === "string" ? r["error_message"] : null,
    nextRetryAt: typeof r["next_retry_at"] === "string" ? r["next_retry_at"] : null,
    deliveredAt: typeof r["delivered_at"] === "string" ? r["delivered_at"] : null,
    createdAt: String(r["created_at"] ?? ""),
  };
}

function mapLogRow(r: Record<string, unknown>): ApiLogItem {
  return {
    id: String(r["id"] ?? ""),
    apiKeyId: typeof r["api_key_id"] === "string" ? r["api_key_id"] : null,
    apiKeyPrefix: typeof r["api_key_prefix"] === "string" ? r["api_key_prefix"] : null,
    requestId: String(r["request_id"] ?? ""),
    method: String(r["method"] ?? ""),
    endpoint: String(r["endpoint"] ?? ""),
    statusCode: Number(r["status_code"] ?? 0),
    responseTimeMs: Number(r["response_time_ms"] ?? 0),
    messageId: typeof r["message_id"] === "string" ? r["message_id"] : null,
    errorMessage: typeof r["error_message"] === "string" ? r["error_message"] : null,
    requestSummary: (r["request_summary"] as { [key: string]: Json | undefined } | null) ?? null,
    responseSummary: (r["response_summary"] as { [key: string]: Json | undefined } | null) ?? null,
    createdAt: String(r["created_at"] ?? ""),
  };
}

/* ---------------------------------------------------------------- Overview */

export const getDeveloperOverview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { days?: number }) =>
    z.object({ days: z.number().int().min(1).max(90).default(14) }).parse(data ?? {}),
  )
  .handler(async ({ context, data }): Promise<DeveloperOverviewData> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    const sinceDate = new Date(Date.now() - (data.days - 1) * 86_400_000);
    const sinceIso = sinceDate.toISOString();
    const sinceDay = sinceIso.slice(0, 10);

    const [sessionsRes, incomingRes] = await Promise.all([
      context.supabase
        .from("whatsapp_sessions")
        .select("id, connection_status")
        .eq("user_id", context.userId),
      context.supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .eq("direction", "incoming")
        .gte("sent_at", sinceIso),
    ]);

    const connectedNumbers = (sessionsRes.data ?? []).filter(
      (s) => s.connection_status === "connected",
    ).length;
    const linkServiceConfigured = Boolean(
      process.env["WHATSAPP_SERVICE_URL"]?.trim() && process.env["WHATSAPP_SERVICE_SECRET"]?.trim(),
    );

    const usageRes = await db
      .from("api_usage_records")
      .select(
        "period_date, requests_count, success_count, failed_count, messages_sent, webhook_deliveries, webhook_failures",
      )
      .eq("user_id", context.userId)
      .gte("period_date", sinceDay);

    if (usageRes.error && (await isMissing(usageRes.error))) {
      return {
        schemaReady: false,
        totals: {
          totalRequests: 0,
          successfulRequests: 0,
          failedRequests: 0,
          messagesSent: 0,
          incomingMessages: incomingRes.count ?? 0,
          webhookSuccessRate: 100,
          webhookFailures: 0,
          activeApiKeys: 0,
          connectedNumbers,
        },
        chart: [],
        recentRequests: [],
        recentDeliveries: [],
        linkServiceConfigured,
      };
    }

    const [keysRes, logsRes, deliveriesRes] = await Promise.all([
      db
        .from("api_keys")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .eq("status", "active"),
      db
        .from("api_request_logs")
        .select(
          "id, api_key_id, api_key_prefix, request_id, method, endpoint, status_code, response_time_ms, message_id, error_message, request_summary, response_summary, created_at",
        )
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(8),
      db
        .from("webhook_deliveries")
        .select(
          "id, webhook_id, event_id, event_type, destination_url, payload, http_status, response_body_preview, response_time_ms, attempt_number, max_attempts, status, error_message, next_retry_at, delivered_at, created_at",
        )
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(8),
    ]);

    const bucket = new Map<string, { requests: number; messages: number; failures: number }>();
    for (let i = 0; i < data.days; i += 1) {
      const d = new Date(Date.now() - (data.days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
      bucket.set(d, { requests: 0, messages: 0, failures: 0 });
    }

    let totalRequests = 0;
    let successfulRequests = 0;
    let failedRequests = 0;
    let messagesSent = 0;
    let webhookDeliveries = 0;
    let webhookFailures = 0;

    for (const row of (usageRes.data ?? []) as Record<string, unknown>[]) {
      const day = String(row["period_date"] ?? "").slice(0, 10);
      const reqs = Number(row["requests_count"] ?? 0);
      const ok = Number(row["success_count"] ?? 0);
      const fail = Number(row["failed_count"] ?? 0);
      const msgs = Number(row["messages_sent"] ?? 0);
      const wh = Number(row["webhook_deliveries"] ?? 0);
      const whf = Number(row["webhook_failures"] ?? 0);
      totalRequests += reqs;
      successfulRequests += ok;
      failedRequests += fail;
      messagesSent += msgs;
      webhookDeliveries += wh;
      webhookFailures += whf;
      const entry = bucket.get(day);
      if (entry) {
        entry.requests += reqs;
        entry.messages += msgs;
        entry.failures += fail;
      }
    }

    const webhookSuccessRate =
      webhookDeliveries > 0
        ? Math.round(((webhookDeliveries - webhookFailures) / webhookDeliveries) * 1000) / 10
        : 100;

    return {
      schemaReady: true,
      totals: {
        totalRequests,
        successfulRequests,
        failedRequests,
        messagesSent,
        incomingMessages: incomingRes.count ?? 0,
        webhookSuccessRate,
        webhookFailures,
        activeApiKeys: keysRes.count ?? 0,
        connectedNumbers,
      },
      chart: [...bucket.entries()].map(([date, val]) => ({ date, ...val })),
      recentRequests: ((logsRes.data ?? []) as Record<string, unknown>[]).map(mapLogRow),
      recentDeliveries: ((deliveriesRes.data ?? []) as Record<string, unknown>[]).map(
        mapDeliveryRow,
      ),
      linkServiceConfigured,
    };
  });

/* ---------------------------------------------------------------- API Keys */

export const listApiKeys = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ schemaReady: boolean; keys: ApiKeySummary[] }> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    const { data: rows, error } = await db
      .from("api_keys")
      .select(
        "id, name, description, environment, key_prefix, status, allowed_session_ids, rate_limit_per_min, expires_at, last_used_at, revoked_at, created_at",
      )
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) {
      if (await isMissing(error)) return { schemaReady: false, keys: [] };
      throw new Error(error.message);
    }
    const { data: perms } = await db
      .from("api_key_permissions")
      .select("api_key_id, scope")
      .eq("user_id", context.userId);
    const scopeMap = new Map<string, string[]>();
    for (const p of (perms ?? []) as { api_key_id: string; scope: string }[]) {
      const list = scopeMap.get(p.api_key_id) ?? [];
      list.push(p.scope);
      scopeMap.set(p.api_key_id, list);
    }
    return {
      schemaReady: true,
      keys: ((rows ?? []) as Record<string, unknown>[]).map((r) => ({
        id: String(r["id"]),
        name: String(r["name"]),
        description: String(r["description"] ?? ""),
        environment: r["environment"] === "test" ? "test" : "live",
        keyPrefix: String(r["key_prefix"]),
        status: String(r["status"]),
        scopes: scopeMap.get(String(r["id"])) ?? [],
        allowedSessionIds: (r["allowed_session_ids"] as string[] | null) ?? null,
        rateLimitPerMin: Number(r["rate_limit_per_min"] ?? 60),
        expiresAt: typeof r["expires_at"] === "string" ? r["expires_at"] : null,
        lastUsedAt: typeof r["last_used_at"] === "string" ? r["last_used_at"] : null,
        revokedAt: typeof r["revoked_at"] === "string" ? r["revoked_at"] : null,
        createdAt: String(r["created_at"]),
      })),
    };
  });

export const createApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      name: string;
      description?: string;
      environment?: "live" | "test";
      scopes: string[];
      allowedSessionIds?: string[] | null;
      expiry?: "30d" | "90d" | "180d" | "365d" | "never";
      rateLimitPerMin?: number;
    }) =>
      z
        .object({
          name: z.string().trim().min(1).max(80),
          description: z.string().trim().max(300).optional().default(""),
          environment: z.enum(["live", "test"]).optional().default("live"),
          scopes: z.array(z.string()).min(1),
          allowedSessionIds: z.array(z.string().uuid()).nullable().optional().default(null),
          expiry: z.enum(["30d", "90d", "180d", "365d", "never"]).optional().default("90d"),
          rateLimitPerMin: z.number().int().min(1).max(600).optional(),
        })
        .parse(data),
  )
  .handler(async ({ context, data }): Promise<{ rawKey: string; key: ApiKeySummary }> => {
    const db = await getDb();
    const { generateApiKey } = await import("./crypto.server");

    const { data: devSettings } = await db
      .from("developer_settings")
      .select("allow_non_expiring_keys, default_rate_limit_per_min")
      .eq("user_id", context.userId)
      .maybeSingle();

    const allowNever = devSettings?.allow_non_expiring_keys ?? true;
    const expiryKey = !allowNever && data.expiry === "never" ? "365d" : data.expiry;
    const days = EXPIRY_DAYS_MAP[expiryKey] ?? 90;
    const expiresAt = days ? new Date(Date.now() + days * 86_400_000).toISOString() : null;
    const rateLimit = data.rateLimitPerMin ?? Number(devSettings?.default_rate_limit_per_min ?? 60);

    const validScopes = data.scopes.filter((s) => (ALL_SCOPES as string[]).includes(s));
    if (validScopes.length === 0) throw new Error("Select at least one valid permission scope.");

    // Ensure any specified session IDs belong to this authenticated user.
    let sessionIds: string[] | null = null;
    if (data.allowedSessionIds && data.allowedSessionIds.length > 0) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: owned } = await supabaseAdmin
        .from("whatsapp_sessions")
        .select("id")
        .eq("user_id", context.userId)
        .in("id", data.allowedSessionIds);
      sessionIds = (owned ?? []).map((o) => o.id);
    }

    const { rawKey, keyPrefix, keyHash } = generateApiKey(data.environment);
    const { data: created, error } = await db
      .from("api_keys")
      .insert({
        user_id: context.userId,
        name: data.name,
        description: data.description,
        environment: data.environment,
        key_prefix: keyPrefix,
        key_hash: keyHash,
        status: "active",
        allowed_session_ids: sessionIds,
        rate_limit_per_min: rateLimit,
        expires_at: expiresAt,
      })
      .select(
        "id, name, description, environment, key_prefix, status, allowed_session_ids, rate_limit_per_min, expires_at, last_used_at, revoked_at, created_at",
      )
      .single();
    if (error || !created) throw new Error(error?.message ?? "Failed to create API key.");

    await db.from("api_key_permissions").insert(
      validScopes.map((scope) => ({
        api_key_id: created.id,
        user_id: context.userId,
        scope,
      })),
    );

    return {
      rawKey,
      key: {
        id: created.id,
        name: created.name,
        description: created.description ?? "",
        environment: created.environment === "test" ? "test" : "live",
        keyPrefix: created.key_prefix,
        status: created.status,
        scopes: validScopes,
        allowedSessionIds: created.allowed_session_ids ?? null,
        rateLimitPerMin: created.rate_limit_per_min,
        expiresAt: created.expires_at ?? null,
        lastUsedAt: null,
        revokedAt: null,
        createdAt: created.created_at,
      },
    };
  });

export const revokeApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const db = await getDb();
    const { error } = await db
      .from("api_keys")
      .update({
        status: "revoked",
        revoked_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", context.userId)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const regenerateApiKey = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }): Promise<{ rawKey: string; keyPrefix: string }> => {
    const db = await getDb();
    const { data: existing, error: readErr } = await db
      .from("api_keys")
      .select("environment")
      .eq("user_id", context.userId)
      .eq("id", data.id)
      .maybeSingle();
    if (readErr || !existing) throw new Error("API key not found.");
    const { generateApiKey } = await import("./crypto.server");
    const { rawKey, keyPrefix, keyHash } = generateApiKey(
      existing.environment === "test" ? "test" : "live",
    );
    const { error } = await db
      .from("api_keys")
      .update({
        key_prefix: keyPrefix,
        key_hash: keyHash,
        status: "active",
        revoked_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", context.userId)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { rawKey, keyPrefix };
  });

/* ------------------------------------------------------- Connected Numbers */

export const listConnectedNumbers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ConnectedNumberItem[]> => {
    const { data: rows, error } = await context.supabase
      .from("whatsapp_sessions")
      .select(
        "id, phone_number, connection_status, status_detail, last_connected_at, created_at, updated_at",
      )
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const capabilities = PROVIDER_CAPABILITIES.whatsapp_web;
    return (rows ?? []).map((r, idx) => ({
      id: r.id,
      phoneNumber: r.phone_number ? `+${r.phone_number}` : null,
      connectionName: r.phone_number ? `WhatsApp +${r.phone_number}` : `WhatsApp Line ${idx + 1}`,
      provider: "whatsapp_web",
      providerLabel: capabilities.label,
      status: r.connection_status,
      detail: r.status_detail,
      connectedAt: r.created_at,
      lastActivityAt: r.last_connected_at ?? r.updated_at,
      apiAvailable: r.connection_status === "connected",
      capabilities,
    }));
  });

/* ---------------------------------------------------------------- Webhooks */

export const listWebhooks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ schemaReady: boolean; webhooks: WebhookSummary[] }> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    const { data: rows, error } = await db
      .from("developer_webhooks")
      .select(
        "id, name, url, secret_prefix, allowed_session_ids, active, max_attempts, created_at, updated_at",
      )
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) {
      if (await isMissing(error)) return { schemaReady: false, webhooks: [] };
      throw new Error(error.message);
    }
    const { data: subs } = await db
      .from("webhook_subscriptions")
      .select("webhook_id, event_type")
      .eq("user_id", context.userId);
    const eventMap = new Map<string, string[]>();
    for (const s of (subs ?? []) as { webhook_id: string; event_type: string }[]) {
      const list = eventMap.get(s.webhook_id) ?? [];
      list.push(s.event_type);
      eventMap.set(s.webhook_id, list);
    }
    return {
      schemaReady: true,
      webhooks: ((rows ?? []) as Record<string, unknown>[]).map((r) => ({
        id: String(r["id"]),
        name: String(r["name"]),
        url: String(r["url"]),
        secretPrefix: String(r["secret_prefix"]),
        events: eventMap.get(String(r["id"])) ?? [],
        allowedSessionIds: (r["allowed_session_ids"] as string[] | null) ?? null,
        active: Boolean(r["active"]),
        maxAttempts: Number(r["max_attempts"] ?? 5),
        createdAt: String(r["created_at"]),
        updatedAt: String(r["updated_at"]),
      })),
    };
  });

export const createWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: {
      name: string;
      url: string;
      events: string[];
      allowedSessionIds?: string[] | null;
      active?: boolean;
    }) =>
      z
        .object({
          name: z.string().trim().min(1).max(80),
          url: z.string().trim().url().max(2000),
          events: z.array(z.string()).min(1),
          allowedSessionIds: z.array(z.string().uuid()).nullable().optional().default(null),
          active: z.boolean().optional().default(true),
        })
        .parse(data),
  )
  .handler(
    async ({ context, data }): Promise<{ webhook: WebhookSummary; signingSecret: string }> => {
      const db = await getDb();
      const { validateExternalUrl } = await import("./ssrf.server");
      const { encryptSecret, generateWebhookSecret } = await import("./crypto.server");

      const { data: devSettings } = await db
        .from("developer_settings")
        .select("require_https_webhooks, webhook_max_attempts")
        .eq("user_id", context.userId)
        .maybeSingle();
      const requireHttps = devSettings?.require_https_webhooks ?? true;
      const maxAttempts = Number(devSettings?.webhook_max_attempts ?? 5);

      const check = await validateExternalUrl(data.url, { requireHttps });
      if (!check.ok) throw new Error(check.reason);

      const validEvents = data.events.filter((e) => (ALL_WEBHOOK_EVENTS as string[]).includes(e));
      if (validEvents.length === 0) throw new Error("Select at least one webhook event.");

      const { rawSecret, secretPrefix } = generateWebhookSecret();
      const secretEncrypted = encryptSecret(rawSecret);

      const { data: created, error } = await db
        .from("developer_webhooks")
        .insert({
          user_id: context.userId,
          name: data.name,
          url: check.url.toString(),
          secret_prefix: secretPrefix,
          secret_encrypted: secretEncrypted,
          allowed_session_ids: data.allowedSessionIds,
          active: data.active,
          max_attempts: maxAttempts,
        })
        .select(
          "id, name, url, secret_prefix, allowed_session_ids, active, max_attempts, created_at, updated_at",
        )
        .single();
      if (error || !created) throw new Error(error?.message ?? "Failed to create webhook.");

      await db.from("webhook_subscriptions").insert(
        validEvents.map((eventType) => ({
          webhook_id: created.id,
          user_id: context.userId,
          event_type: eventType,
        })),
      );

      return {
        signingSecret: rawSecret,
        webhook: {
          id: created.id,
          name: created.name,
          url: created.url,
          secretPrefix: created.secret_prefix,
          events: validEvents,
          allowedSessionIds: created.allowed_session_ids ?? null,
          active: created.active,
          maxAttempts: created.max_attempts,
          createdAt: created.created_at,
          updatedAt: created.updated_at,
        },
      };
    },
  );

export const updateWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: { id: string; name?: string; url?: string; active?: boolean; events?: string[] }) =>
      z
        .object({
          id: z.string().uuid(),
          name: z.string().trim().min(1).max(80).optional(),
          url: z.string().trim().url().max(2000).optional(),
          active: z.boolean().optional(),
          events: z.array(z.string()).min(1).optional(),
        })
        .parse(data),
  )
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const db = await getDb();
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof data.name === "string") updates["name"] = data.name;
    if (typeof data.active === "boolean") updates["active"] = data.active;
    if (typeof data.url === "string") {
      const { validateExternalUrl } = await import("./ssrf.server");
      const { data: devSettings } = await db
        .from("developer_settings")
        .select("require_https_webhooks")
        .eq("user_id", context.userId)
        .maybeSingle();
      const check = await validateExternalUrl(data.url, {
        requireHttps: devSettings?.require_https_webhooks ?? true,
      });
      if (!check.ok) throw new Error(check.reason);
      updates["url"] = check.url.toString();
    }
    const { error } = await db
      .from("developer_webhooks")
      .update(updates)
      .eq("user_id", context.userId)
      .eq("id", data.id);
    if (error) throw new Error(error.message);

    if (data.events) {
      const validEvents = data.events.filter((e) => (ALL_WEBHOOK_EVENTS as string[]).includes(e));
      await db
        .from("webhook_subscriptions")
        .delete()
        .eq("user_id", context.userId)
        .eq("webhook_id", data.id);
      if (validEvents.length > 0) {
        await db.from("webhook_subscriptions").insert(
          validEvents.map((eventType) => ({
            webhook_id: data.id,
            user_id: context.userId,
            event_type: eventType,
          })),
        );
      }
    }
    return { ok: true };
  });

export const deleteWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const db = await getDb();
    const { error } = await db
      .from("developer_webhooks")
      .delete()
      .eq("user_id", context.userId)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const regenerateWebhookSecret = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }): Promise<{ signingSecret: string; secretPrefix: string }> => {
    const db = await getDb();
    const { encryptSecret, generateWebhookSecret } = await import("./crypto.server");
    const { rawSecret, secretPrefix } = generateWebhookSecret();
    const { error } = await db
      .from("developer_webhooks")
      .update({
        secret_prefix: secretPrefix,
        secret_encrypted: encryptSecret(rawSecret),
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", context.userId)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { signingSecret: rawSecret, secretPrefix };
  });

export const sendWebhookTest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { id: string }) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ context, data }) => {
    const { sendTestWebhookEvent } = await import("./webhooks.server");
    return sendTestWebhookEvent(context.userId, data.id);
  });

export const listWebhookDeliveries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { webhookId?: string; status?: string }) =>
    z
      .object({
        webhookId: z.string().uuid().optional(),
        status: z.string().optional(),
      })
      .parse(data ?? {}),
  )
  .handler(async ({ context, data }): Promise<WebhookDeliveryItem[]> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    let q = db
      .from("webhook_deliveries")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (data.webhookId) q = q.eq("webhook_id", data.webhookId);
    if (data.status && data.status !== "all") q = q.eq("status", data.status);
    const { data: rows, error } = await q;
    if (error) {
      if (await isMissing(error)) return [];
      throw new Error(error.message);
    }
    return ((rows ?? []) as Record<string, unknown>[]).map(mapDeliveryRow);
  });

export const retryDelivery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { deliveryId: string }) =>
    z.object({ deliveryId: z.string().uuid() }).parse(data),
  )
  .handler(async ({ context, data }) => {
    const { retryWebhookDelivery } = await import("./webhooks.server");
    return retryWebhookDelivery(context.userId, data.deliveryId);
  });

/* ---------------------------------------------------------------- API Logs */

export const listApiLogs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (data: { endpoint?: string; status?: string; apiKeyId?: string; days?: number }) =>
      z
        .object({
          endpoint: z.string().optional(),
          status: z.string().optional(),
          apiKeyId: z.string().optional(),
          days: z.number().int().min(1).max(90).optional().default(14),
        })
        .parse(data ?? {}),
  )
  .handler(async ({ context, data }): Promise<{ schemaReady: boolean; logs: ApiLogItem[] }> => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    const since = new Date(Date.now() - data.days * 86_400_000).toISOString();
    let q = db
      .from("api_request_logs")
      .select("*")
      .eq("user_id", context.userId)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(150);
    if (data.endpoint) q = q.ilike("endpoint", `%${data.endpoint.trim()}%`);
    if (data.apiKeyId && data.apiKeyId !== "all") q = q.eq("api_key_id", data.apiKeyId);
    if (data.status === "2xx") q = q.gte("status_code", 200).lt("status_code", 300);
    else if (data.status === "4xx") q = q.gte("status_code", 400).lt("status_code", 500);
    else if (data.status === "5xx") q = q.gte("status_code", 500);
    const { data: rows, error } = await q;
    if (error) {
      if (await isMissing(error)) return { schemaReady: false, logs: [] };
      throw new Error(error.message);
    }
    return {
      schemaReady: true,
      logs: ((rows ?? []) as Record<string, unknown>[]).map(mapLogRow),
    };
  });

/* ------------------------------------------------------------------- Usage */

export const getUsageStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { days?: number }) =>
    z.object({ days: z.number().int().min(1).max(90).default(30) }).parse(data ?? {}),
  )
  .handler(async ({ context, data }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = context.supabase as any;
    const since = new Date(Date.now() - data.days * 86_400_000).toISOString().slice(0, 10);
    const { data: rows, error } = await db
      .from("api_usage_records")
      .select(
        "api_key_id, session_id, period_date, requests_count, success_count, failed_count, messages_sent, webhook_deliveries, webhook_failures",
      )
      .eq("user_id", context.userId)
      .gte("period_date", since);
    if (error) {
      if (await isMissing(error)) {
        return {
          schemaReady: false,
          totals: {
            requests: 0,
            success: 0,
            failed: 0,
            messagesSent: 0,
            webhookDeliveries: 0,
            webhookFailures: 0,
          },
          byKey: [] as {
            keyId: string;
            name: string;
            prefix: string;
            requests: number;
            messages: number;
            failures: number;
          }[],
          byNumber: [] as {
            sessionId: string;
            label: string;
            requests: number;
            messages: number;
          }[],
        };
      }
      throw new Error(error.message);
    }

    const [keysRes, sessionsRes] = await Promise.all([
      db.from("api_keys").select("id, name, key_prefix").eq("user_id", context.userId),
      context.supabase
        .from("whatsapp_sessions")
        .select("id, phone_number")
        .eq("user_id", context.userId),
    ]);

    const keyMeta = new Map<string, { name: string; prefix: string }>();
    for (const k of (keysRes.data ?? []) as { id: string; name: string; key_prefix: string }[]) {
      keyMeta.set(k.id, { name: k.name, prefix: k.key_prefix });
    }
    const sessionMeta = new Map<string, string>();
    for (const s of sessionsRes.data ?? []) {
      sessionMeta.set(s.id, s.phone_number ? `+${s.phone_number}` : s.id.slice(0, 8));
    }

    const totals = {
      requests: 0,
      success: 0,
      failed: 0,
      messagesSent: 0,
      webhookDeliveries: 0,
      webhookFailures: 0,
    };
    const byKey = new Map<string, { requests: number; messages: number; failures: number }>();
    const byNumber = new Map<string, { requests: number; messages: number }>();

    for (const r of (rows ?? []) as Record<string, unknown>[]) {
      const reqs = Number(r["requests_count"] ?? 0);
      const ok = Number(r["success_count"] ?? 0);
      const fail = Number(r["failed_count"] ?? 0);
      const msgs = Number(r["messages_sent"] ?? 0);
      const wh = Number(r["webhook_deliveries"] ?? 0);
      const whf = Number(r["webhook_failures"] ?? 0);
      totals.requests += reqs;
      totals.success += ok;
      totals.failed += fail;
      totals.messagesSent += msgs;
      totals.webhookDeliveries += wh;
      totals.webhookFailures += whf;

      const keyId = typeof r["api_key_id"] === "string" ? r["api_key_id"] : null;
      if (keyId) {
        const entry = byKey.get(keyId) ?? { requests: 0, messages: 0, failures: 0 };
        entry.requests += reqs;
        entry.messages += msgs;
        entry.failures += fail;
        byKey.set(keyId, entry);
      }
      const sid = typeof r["session_id"] === "string" ? r["session_id"] : null;
      if (sid) {
        const entry = byNumber.get(sid) ?? { requests: 0, messages: 0 };
        entry.requests += reqs;
        entry.messages += msgs;
        byNumber.set(sid, entry);
      }
    }

    return {
      schemaReady: true,
      totals,
      byKey: [...byKey.entries()].map(([keyId, v]) => ({
        keyId,
        name: keyMeta.get(keyId)?.name ?? "Deleted key",
        prefix: keyMeta.get(keyId)?.prefix ?? "—",
        ...v,
      })),
      byNumber: [...byNumber.entries()].map(([sessionId, v]) => ({
        sessionId,
        label: sessionMeta.get(sessionId) ?? sessionId.slice(0, 8),
        ...v,
      })),
    };
  });

/* ---------------------------------------------------------------- Settings */

export const getDeveloperSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({ context }): Promise<{ schemaReady: boolean; settings: DeveloperSettingsData }> => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const db = context.supabase as any;
      const { data, error } = await db
        .from("developer_settings")
        .select("*")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (error) {
        if (await isMissing(error)) return { schemaReady: false, settings: DEFAULT_DEV_SETTINGS };
        throw new Error(error.message);
      }
      if (!data) return { schemaReady: true, settings: DEFAULT_DEV_SETTINGS };
      return {
        schemaReady: true,
        settings: {
          allowNonExpiringKeys: Boolean(data.allow_non_expiring_keys),
          defaultRateLimitPerMin: Number(data.default_rate_limit_per_min ?? 60),
          webhookMaxAttempts: Number(data.webhook_max_attempts ?? 5),
          requireHttpsWebhooks: Boolean(data.require_https_webhooks),
        },
      };
    },
  );

export const updateDeveloperSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: DeveloperSettingsData) =>
    z
      .object({
        allowNonExpiringKeys: z.boolean(),
        defaultRateLimitPerMin: z.number().int().min(1).max(600),
        webhookMaxAttempts: z.number().int().min(1).max(10),
        requireHttpsWebhooks: z.boolean(),
      })
      .parse(data),
  )
  .handler(async ({ context, data }): Promise<{ ok: true }> => {
    const db = await getDb();
    const { error } = await db.from("developer_settings").upsert(
      {
        user_id: context.userId,
        allow_non_expiring_keys: data.allowNonExpiringKeys,
        default_rate_limit_per_min: data.defaultRateLimitPerMin,
        webhook_max_attempts: data.webhookMaxAttempts,
        require_https_webhooks: data.requireHttpsWebhooks,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });
