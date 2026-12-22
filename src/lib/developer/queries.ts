import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

import type {
  ApiKeySummary,
  ApiLogItem,
  ConnectedNumberItem,
  DeveloperOverviewData,
  DeveloperSettingsData,
  WebhookDeliveryItem,
  WebhookSummary,
} from "./portal.functions";
import { PROVIDER_CAPABILITIES } from "./types";

// Untyped handle for Developer Portal tables created by supabase/developer_portal_schema.sql
// (those tables aren't in the auto-generated types.ts file).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const devClient = () => supabase as any;

const DEFAULT_DEV_SETTINGS: DeveloperSettingsData = {
  allowNonExpiringKeys: true,
  defaultRateLimitPerMin: 60,
  webhookMaxAttempts: 5,
  requireHttpsWebhooks: true,
};

export function isMissingDeveloperSchemaError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message: unknown }).message)
        : String(error ?? "");
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : "";
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    code === "42501" ||
    /does not exist|Could not find the table|permission denied|PGRST205|42P01|42501/i.test(msg)
  );
}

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

export async function fetchConnectedNumbersDirect(): Promise<ConnectedNumberItem[]> {
  const { data, error } = await supabase
    .from("whatsapp_sessions")
    .select(
      "id, phone_number, connection_status, status_detail, last_connected_at, created_at, updated_at",
    )
    .not("phone_number", "is", null)
    .neq("phone_number", "")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);

  const capabilities = PROVIDER_CAPABILITIES.whatsapp_web;
  return (data ?? [])
    .filter((r) => Boolean(r.phone_number?.trim()))
    .map((r, idx) => ({
      id: r.id,
      phoneNumber: `+${r.phone_number}`,
      connectionName: `WhatsApp +${r.phone_number}`,
      provider: "whatsapp_web",
      providerLabel: capabilities.label,
      status: r.connection_status,
      detail: r.status_detail,
      connectedAt: r.created_at,
      lastActivityAt: r.last_connected_at ?? r.updated_at,
      apiAvailable: r.connection_status === "connected",
      capabilities,
    }));
}

export async function fetchDeveloperOverviewDirect(
  days: number,
  linkServiceConfigured: boolean,
): Promise<DeveloperOverviewData> {
  const sinceDate = new Date(Date.now() - (days - 1) * 86_400_000);
  const sinceIso = sinceDate.toISOString();
  const sinceDay = sinceIso.slice(0, 10);

  const [sessionsRes, incomingRes] = await Promise.all([
    supabase.from("whatsapp_sessions").select("id, connection_status"),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("direction", "incoming")
      .gte("sent_at", sinceIso),
  ]);

  if (sessionsRes.error) throw new Error(sessionsRes.error.message);

  const connectedNumbers = (sessionsRes.data ?? []).filter(
    (s) => s.connection_status === "connected",
  ).length;
  const incomingMessages = incomingRes.error ? 0 : (incomingRes.count ?? 0);

  const db = devClient();
  const usageRes = await db
    .from("api_usage_records")
    .select(
      "period_date, requests_count, success_count, failed_count, messages_sent, webhook_deliveries, webhook_failures",
    )
    .gte("period_date", sinceDay);

  if (usageRes.error) {
    if (isMissingDeveloperSchemaError(usageRes.error)) {
      return {
        schemaReady: false,
        totals: {
          totalRequests: 0,
          successfulRequests: 0,
          failedRequests: 0,
          messagesSent: 0,
          incomingMessages,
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
    throw new Error(usageRes.error.message);
  }

  const [keysRes, logsRes, deliveriesRes] = await Promise.all([
    db.from("api_keys").select("id", { count: "exact", head: true }).eq("status", "active"),
    db
      .from("api_request_logs")
      .select(
        "id, api_key_id, api_key_prefix, request_id, method, endpoint, status_code, response_time_ms, message_id, error_message, request_summary, response_summary, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(8),
    db
      .from("webhook_deliveries")
      .select(
        "id, webhook_id, event_id, event_type, destination_url, payload, http_status, response_body_preview, response_time_ms, attempt_number, max_attempts, status, error_message, next_retry_at, delivered_at, created_at",
      )
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const bucket = new Map<string, { requests: number; messages: number; failures: number }>();
  for (let i = 0; i < days; i += 1) {
    const d = new Date(Date.now() - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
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
      incomingMessages,
      webhookSuccessRate,
      webhookFailures,
      activeApiKeys: keysRes.count ?? 0,
      connectedNumbers,
    },
    chart: [...bucket.entries()].map(([date, val]) => ({ date, ...val })),
    recentRequests: ((logsRes.data ?? []) as Record<string, unknown>[]).map(mapLogRow),
    recentDeliveries: ((deliveriesRes.data ?? []) as Record<string, unknown>[]).map(mapDeliveryRow),
    linkServiceConfigured,
  };
}

export async function fetchApiKeysDirect(): Promise<{
  schemaReady: boolean;
  keys: ApiKeySummary[];
}> {
  const db = devClient();
  const { data: rows, error } = await db
    .from("api_keys")
    .select(
      "id, name, description, environment, key_prefix, status, allowed_session_ids, rate_limit_per_min, expires_at, last_used_at, revoked_at, created_at",
    )
    .order("created_at", { ascending: false });
  if (error) {
    if (isMissingDeveloperSchemaError(error)) return { schemaReady: false, keys: [] };
    throw new Error(error.message);
  }
  const { data: perms } = await db.from("api_key_permissions").select("api_key_id, scope");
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
}

export async function fetchWebhooksDirect(): Promise<{
  schemaReady: boolean;
  webhooks: WebhookSummary[];
}> {
  const db = devClient();
  const { data: rows, error } = await db
    .from("developer_webhooks")
    .select(
      "id, name, url, secret_prefix, allowed_session_ids, active, max_attempts, created_at, updated_at",
    )
    .order("created_at", { ascending: false });
  if (error) {
    if (isMissingDeveloperSchemaError(error)) return { schemaReady: false, webhooks: [] };
    throw new Error(error.message);
  }
  const { data: subs } = await db.from("webhook_subscriptions").select("webhook_id, event_type");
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
}

export async function fetchWebhookDeliveriesDirect(input: {
  webhookId?: string;
  status?: string;
}): Promise<WebhookDeliveryItem[]> {
  const db = devClient();
  let q = db
    .from("webhook_deliveries")
    .select(
      "id, webhook_id, event_id, event_type, destination_url, payload, http_status, response_body_preview, response_time_ms, attempt_number, max_attempts, status, error_message, next_retry_at, delivered_at, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(100);
  if (input.webhookId) q = q.eq("webhook_id", input.webhookId);
  if (input.status && input.status !== "all") q = q.eq("status", input.status);
  const { data: rows, error } = await q;
  if (error) {
    if (isMissingDeveloperSchemaError(error)) return [];
    throw new Error(error.message);
  }
  return ((rows ?? []) as Record<string, unknown>[]).map(mapDeliveryRow);
}

export async function fetchApiLogsDirect(input: {
  endpoint?: string;
  status?: string;
  apiKeyId?: string;
  days: number;
}): Promise<{ schemaReady: boolean; logs: ApiLogItem[] }> {
  const db = devClient();
  const since = new Date(Date.now() - input.days * 86_400_000).toISOString();
  let q = db
    .from("api_request_logs")
    .select(
      "id, api_key_id, api_key_prefix, request_id, method, endpoint, status_code, response_time_ms, message_id, error_message, request_summary, response_summary, created_at",
    )
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(150);
  if (input.endpoint?.trim()) q = q.ilike("endpoint", `%${input.endpoint.trim()}%`);
  if (input.apiKeyId && input.apiKeyId !== "all") q = q.eq("api_key_id", input.apiKeyId);
  if (input.status === "2xx") q = q.gte("status_code", 200).lt("status_code", 300);
  else if (input.status === "4xx") q = q.gte("status_code", 400).lt("status_code", 500);
  else if (input.status === "5xx") q = q.gte("status_code", 500);
  const { data: rows, error } = await q;
  if (error) {
    if (isMissingDeveloperSchemaError(error)) return { schemaReady: false, logs: [] };
    throw new Error(error.message);
  }
  return {
    schemaReady: true,
    logs: ((rows ?? []) as Record<string, unknown>[]).map(mapLogRow),
  };
}

export async function fetchUsageStatsDirect(days: number) {
  const db = devClient();
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const { data: rows, error } = await db
    .from("api_usage_records")
    .select(
      "api_key_id, session_id, period_date, requests_count, success_count, failed_count, messages_sent, webhook_deliveries, webhook_failures",
    )
    .gte("period_date", since);
  if (error) {
    if (isMissingDeveloperSchemaError(error)) {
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
    db.from("api_keys").select("id, name, key_prefix"),
    supabase.from("whatsapp_sessions").select("id, phone_number"),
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
}

export async function fetchDeveloperSettingsDirect(): Promise<{
  schemaReady: boolean;
  settings: DeveloperSettingsData;
}> {
  const { data, error } = await devClient()
    .from("developer_settings")
    .select(
      "allow_non_expiring_keys, default_rate_limit_per_min, webhook_max_attempts, require_https_webhooks",
    )
    .maybeSingle();
  if (error) {
    if (isMissingDeveloperSchemaError(error)) {
      return { schemaReady: false, settings: DEFAULT_DEV_SETTINGS };
    }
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
}
