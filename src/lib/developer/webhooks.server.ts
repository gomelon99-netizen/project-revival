import { randomUUID } from "node:crypto";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { decryptSecret, signWebhookPayload } from "./crypto.server";
import { validateExternalUrl } from "./ssrf.server";
import type { WebhookEventType } from "./types";

// Untyped access for developer tables not yet in the generated Supabase types file.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const devDb = () => supabaseAdmin as any;

const RETRY_DELAYS_MS = [
  60_000, // 1 min
  5 * 60_000, // 5 min
  15 * 60_000, // 15 min
  60 * 60_000, // 1 hour
  6 * 60 * 60_000, // 6 hours
];

interface WebhookRow {
  id: string;
  user_id: string;
  name: string;
  url: string;
  secret_encrypted: string;
  allowed_session_ids: string[] | null;
  active: boolean;
  max_attempts: number;
}

interface DeliveryRow {
  id: string;
  user_id: string;
  webhook_id: string;
  event_id: string;
  event_type: string;
  destination_url: string;
  payload: Record<string, unknown>;
  attempt_number: number;
  max_attempts: number;
}

export function isMissingDeveloperSchemaError(error: unknown): boolean {
  const msg =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String((error as { message: unknown }).message)
        : String(error ?? "");
  return /does not exist|Could not find the table|PGRST205|42P01/i.test(msg);
}

async function bumpUsageWebhook(userId: string, failed: boolean): Promise<void> {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const { data: existing } = await devDb()
      .from("api_usage_records")
      .select("id, webhook_deliveries, webhook_failures")
      .eq("user_id", userId)
      .eq("period_date", today)
      .is("api_key_id", null)
      .is("session_id", null)
      .maybeSingle();
    if (existing) {
      await devDb()
        .from("api_usage_records")
        .update({
          webhook_deliveries: Number(existing.webhook_deliveries ?? 0) + 1,
          webhook_failures: Number(existing.webhook_failures ?? 0) + (failed ? 1 : 0),
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id);
    } else {
      await devDb()
        .from("api_usage_records")
        .insert({
          user_id: userId,
          period_date: today,
          webhook_deliveries: 1,
          webhook_failures: failed ? 1 : 0,
        });
    }
  } catch {
    // Never break webhook delivery because of usage aggregation errors.
  }
}

async function executeDelivery(delivery: DeliveryRow, webhook: WebhookRow): Promise<void> {
  const { data: devSettings } = await devDb()
    .from("developer_settings")
    .select("require_https_webhooks")
    .eq("user_id", delivery.user_id)
    .maybeSingle();
  const requireHttps =
    typeof devSettings?.require_https_webhooks === "boolean"
      ? devSettings.require_https_webhooks
      : process.env["NODE_ENV"] === "production";

  const check = await validateExternalUrl(webhook.url, { requireHttps });
  if (!check.ok) {
    await devDb()
      .from("webhook_deliveries")
      .update({
        status: "failed",
        error_message: check.reason,
        next_retry_at: null,
      })
      .eq("id", delivery.id);
    await bumpUsageWebhook(delivery.user_id, true);
    return;
  }

  let secret: string;
  try {
    secret = decryptSecret(webhook.secret_encrypted);
  } catch {
    await devDb()
      .from("webhook_deliveries")
      .update({
        status: "failed",
        error_message: "Could not decrypt signing secret on server.",
        next_retry_at: null,
      })
      .eq("id", delivery.id);
    await bumpUsageWebhook(delivery.user_id, true);
    return;
  }

  const body = JSON.stringify(delivery.payload);
  if (body.length > 256 * 1024) {
    await devDb()
      .from("webhook_deliveries")
      .update({
        status: "failed",
        error_message: "Webhook payload exceeded the 256 KB limit.",
        next_retry_at: null,
      })
      .eq("id", delivery.id);
    await bumpUsageWebhook(delivery.user_id, true);
    return;
  }

  const timestampSec = Math.floor(Date.now() / 1000);
  const signature = signWebhookPayload({ secret, timestamp: timestampSec, body });
  const started = Date.now();

  try {
    const response = await fetch(check.url.toString(), {
      method: "POST",
      redirect: "manual",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Relay-CustomerCare-Webhooks/1.0",
        "X-CC-Event": delivery.event_type,
        "X-CC-Delivery": delivery.id,
        "X-CC-Event-Id": delivery.event_id,
        "X-CC-Timestamp": String(timestampSec),
        "X-CC-Signature": signature,
      },
      body,
      signal: AbortSignal.timeout(10_000),
    });
    const elapsed = Date.now() - started;
    const rawPreview = await response.text().catch(() => "");
    const preview = rawPreview.slice(0, 2000);

    if (response.ok) {
      await devDb()
        .from("webhook_deliveries")
        .update({
          http_status: response.status,
          response_body_preview: preview,
          response_time_ms: elapsed,
          status: "delivered",
          error_message: null,
          next_retry_at: null,
          delivered_at: new Date().toISOString(),
        })
        .eq("id", delivery.id);
      await bumpUsageWebhook(delivery.user_id, false);
      return;
    }

    const canRetry = delivery.attempt_number < delivery.max_attempts;
    const delayMs =
      RETRY_DELAYS_MS[Math.min(delivery.attempt_number - 1, RETRY_DELAYS_MS.length - 1)] ??
      60 * 60_000;
    await devDb()
      .from("webhook_deliveries")
      .update({
        http_status: response.status,
        response_body_preview: preview,
        response_time_ms: elapsed,
        status: canRetry ? "retrying" : "failed",
        error_message: `HTTP ${response.status}`,
        next_retry_at: canRetry ? new Date(Date.now() + delayMs).toISOString() : null,
      })
      .eq("id", delivery.id);
    await bumpUsageWebhook(delivery.user_id, true);
  } catch (err) {
    const elapsed = Date.now() - started;
    const canRetry = delivery.attempt_number < delivery.max_attempts;
    const delayMs =
      RETRY_DELAYS_MS[Math.min(delivery.attempt_number - 1, RETRY_DELAYS_MS.length - 1)] ??
      60 * 60_000;
    const msg = err instanceof Error ? err.message : "Network error";
    await devDb()
      .from("webhook_deliveries")
      .update({
        response_time_ms: elapsed,
        status: canRetry ? "retrying" : "failed",
        error_message: msg.slice(0, 300),
        next_retry_at: canRetry ? new Date(Date.now() + delayMs).toISOString() : null,
      })
      .eq("id", delivery.id);
    await bumpUsageWebhook(delivery.user_id, true);
  }
}

/** Dispatches an event to all active webhooks subscribed by this user. Never throws. */
export async function dispatchWebhookEvent(input: {
  userId: string;
  eventType: WebhookEventType;
  data: Record<string, unknown>;
  sessionId?: string | null;
  eventId?: string;
}): Promise<number> {
  try {
    const { data: subs, error: subErr } = await devDb()
      .from("webhook_subscriptions")
      .select("webhook_id")
      .eq("user_id", input.userId)
      .eq("event_type", input.eventType);
    if (subErr) {
      if (isMissingDeveloperSchemaError(subErr)) return 0;
      console.error("webhook sub lookup failed:", subErr.message);
      return 0;
    }
    const webhookIds = ((subs ?? []) as { webhook_id: string }[]).map((s) => s.webhook_id);
    if (webhookIds.length === 0) return 0;

    const { data: hooks, error: hookErr } = await devDb()
      .from("developer_webhooks")
      .select("*")
      .eq("user_id", input.userId)
      .eq("active", true)
      .in("id", webhookIds);
    if (hookErr || !hooks) return 0;

    const eventId = input.eventId ?? `evt_${randomUUID().replace(/-/g, "")}`;
    const payload = {
      id: eventId,
      type: input.eventType,
      created_at: new Date().toISOString(),
      data: input.data,
    };

    let dispatched = 0;
    for (const hook of hooks as WebhookRow[]) {
      if (
        input.sessionId &&
        Array.isArray(hook.allowed_session_ids) &&
        hook.allowed_session_ids.length > 0 &&
        !hook.allowed_session_ids.includes(input.sessionId)
      ) {
        continue;
      }
      const { data: inserted, error: insertErr } = await devDb()
        .from("webhook_deliveries")
        .insert({
          user_id: input.userId,
          webhook_id: hook.id,
          event_id: eventId,
          event_type: input.eventType,
          destination_url: hook.url,
          payload,
          attempt_number: 1,
          max_attempts: hook.max_attempts,
          status: "pending",
        })
        .select("*")
        .maybeSingle();
      if (insertErr || !inserted) continue;
      dispatched += 1;
      await executeDelivery(inserted as DeliveryRow, hook);
    }
    return dispatched;
  } catch (err) {
    if (!isMissingDeveloperSchemaError(err)) {
      console.error("webhook dispatch failed:", err instanceof Error ? err.message : "unknown");
    }
    return 0;
  }
}

export async function sendTestWebhookEvent(
  userId: string,
  webhookId: string,
): Promise<{ ok: boolean; deliveryId?: string; status?: number | null; error?: string }> {
  const { data: hook, error } = await devDb()
    .from("developer_webhooks")
    .select("*")
    .eq("user_id", userId)
    .eq("id", webhookId)
    .maybeSingle();
  if (error || !hook) return { ok: false, error: "Webhook not found." };

  const eventId = `evt_test_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const payload = {
    id: eventId,
    type: "webhook.test",
    created_at: new Date().toISOString(),
    data: {
      message: "Test event from Relay Customer Care Developer Portal.",
      webhook_id: webhookId,
    },
  };
  const { data: inserted, error: insertErr } = await devDb()
    .from("webhook_deliveries")
    .insert({
      user_id: userId,
      webhook_id: webhookId,
      event_id: eventId,
      event_type: "webhook.test",
      destination_url: (hook as WebhookRow).url,
      payload,
      attempt_number: 1,
      max_attempts: 1,
      status: "pending",
    })
    .select("*")
    .single();
  if (insertErr || !inserted) {
    return { ok: false, error: insertErr?.message ?? "Could not create delivery." };
  }
  await executeDelivery(inserted as DeliveryRow, hook as WebhookRow);
  const { data: done } = await devDb()
    .from("webhook_deliveries")
    .select("status, http_status, error_message")
    .eq("id", inserted.id)
    .single();
  return {
    ok: done?.status === "delivered",
    deliveryId: inserted.id,
    status: done?.http_status ?? null,
    ...(done?.error_message ? { error: done.error_message } : {}),
  };
}

export async function retryWebhookDelivery(
  userId: string,
  deliveryId: string,
): Promise<{ ok: boolean; error?: string }> {
  const { data: delivery, error } = await devDb()
    .from("webhook_deliveries")
    .select("*")
    .eq("user_id", userId)
    .eq("id", deliveryId)
    .maybeSingle();
  if (error || !delivery) return { ok: false, error: "Delivery not found." };

  const { data: hook } = await devDb()
    .from("developer_webhooks")
    .select("*")
    .eq("user_id", userId)
    .eq("id", delivery.webhook_id)
    .maybeSingle();
  if (!hook) return { ok: false, error: "Webhook endpoint no longer exists." };

  const nextAttempt = Number(delivery.attempt_number ?? 1) + 1;
  await devDb()
    .from("webhook_deliveries")
    .update({ attempt_number: nextAttempt, status: "pending", next_retry_at: null })
    .eq("id", deliveryId);

  await executeDelivery(
    { ...(delivery as DeliveryRow), attempt_number: nextAttempt },
    hook as WebhookRow,
  );
  const { data: updated } = await devDb()
    .from("webhook_deliveries")
    .select("status, error_message")
    .eq("id", deliveryId)
    .single();
  return updated?.status === "delivered"
    ? { ok: true }
    : { ok: false, error: updated?.error_message ?? "Retry failed." };
}

export async function retryDueWebhookDeliveries(limit = 25): Promise<{ processed: number }> {
  try {
    const nowIso = new Date().toISOString();
    const { data: due, error } = await devDb()
      .from("webhook_deliveries")
      .select("*")
      .eq("status", "retrying")
      .lte("next_retry_at", nowIso)
      .order("next_retry_at", { ascending: true })
      .limit(limit);
    if (error || !due) return { processed: 0 };

    let processed = 0;
    for (const delivery of due as DeliveryRow[]) {
      const { data: hook } = await devDb()
        .from("developer_webhooks")
        .select("*")
        .eq("id", delivery.webhook_id)
        .eq("active", true)
        .maybeSingle();
      if (!hook) {
        await devDb()
          .from("webhook_deliveries")
          .update({
            status: "failed",
            error_message: "Webhook inactive or deleted.",
            next_retry_at: null,
          })
          .eq("id", delivery.id);
        continue;
      }
      const nextAttempt = Number(delivery.attempt_number ?? 1) + 1;
      await devDb()
        .from("webhook_deliveries")
        .update({ attempt_number: nextAttempt, status: "pending" })
        .eq("id", delivery.id);
      await executeDelivery({ ...delivery, attempt_number: nextAttempt }, hook as WebhookRow);
      processed += 1;
    }
    return { processed };
  } catch {
    return { processed: 0 };
  }
}
