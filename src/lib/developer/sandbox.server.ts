import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendThroughLinkService } from "../relay-send.server";
import { createTicket } from "../relay-signing.server";
import { checkSlidingRateLimit } from "./auth.server";
import { normalizeRecipientJid } from "./provider.server";
import { SANDBOX_NUMBER_ALIAS, SANDBOX_SESSION_UUID } from "./types";
import { isMissingDeveloperSchemaError } from "./webhooks.server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const devDb = () => supabaseAdmin as any;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAILY_SANDBOX_LIMIT = 25;
const PER_MINUTE_SANDBOX_LIMIT = 5;

export interface SandboxLiveStatus {
  configured: boolean;
  sandboxId: string;
  alias: string;
  status: string;
  phoneNumber: string | null;
  qr: string | null;
  detail: string | null;
  lastConnectedAt: string | null;
  canManage: boolean;
  dailyLimit: number;
  dailyUsed: number;
  dailyRemaining: number;
}

export interface SandboxMessageLogItem {
  id: string;
  recipient: string;
  kind: "message" | "otp";
  messagePreview: string;
  providerMessageId: string | null;
  status: string;
  errorMessage: string | null;
  createdAt: string;
}

export function isSandboxReference(phoneNumberId: string | undefined | null): boolean {
  if (!phoneNumberId) return false;
  const trimmed = phoneNumberId.trim().toLowerCase();
  return trimmed === SANDBOX_NUMBER_ALIAS || trimmed === SANDBOX_SESSION_UUID;
}

export function getSandboxServiceUserId(): string {
  const configured = process.env["TEST_WHATSAPP_USER_ID"]?.trim();
  if (configured && UUID_RE.test(configured)) {
    return configured.toLowerCase();
  }
  return SANDBOX_SESSION_UUID;
}

export async function isPlatformAdmin(input: {
  userId: string;
  userEmail?: string;
}): Promise<boolean> {
  const email = input.userEmail?.trim().toLowerCase() ?? "";

  // 1. Explicit environment allowlist (SANDBOX_ADMIN_EMAIL / PLATFORM_ADMIN_EMAIL)
  const rawAllowList = [process.env["SANDBOX_ADMIN_EMAIL"], process.env["PLATFORM_ADMIN_EMAIL"]]
    .filter(Boolean)
    .join(",");
  if (rawAllowList.trim() && email) {
    const allowed = rawAllowList
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
    if (allowed.includes(email)) return true;
  }

  // 2. Server-only Supabase Auth app_metadata flags (cannot be edited by users)
  try {
    const { data } = await supabaseAdmin.auth.admin.getUserById(input.userId);
    const meta = (data?.user?.app_metadata ?? {}) as Record<string, unknown>;
    if (
      meta["platform_admin"] === true ||
      meta["is_platform_admin"] === true ||
      meta["role"] === "platform_admin" ||
      meta["role"] === "super_admin"
    ) {
      return true;
    }
  } catch {
    // Ignore transient auth admin lookup errors and check table fallback.
  }

  // 3. Dedicated platform_admins table (service_role / SQL Editor only)
  try {
    const byId = await devDb()
      .from("platform_admins")
      .select("id")
      .eq("user_id", input.userId)
      .maybeSingle();
    if (!byId.error && byId.data) return true;
    if (email) {
      const byEmail = await devDb()
        .from("platform_admins")
        .select("id")
        .ilike("email", email)
        .maybeSingle();
      if (!byEmail.error && byEmail.data) return true;
    }
  } catch {
    // Ignore missing schema error and fail closed.
  }

  return false;
}

function getLinkServiceConfig(): { url: string; secret: string } | null {
  const url = process.env["WHATSAPP_SERVICE_URL"]?.trim().replace(/\/+$/, "");
  const secret = process.env["WHATSAPP_SERVICE_SECRET"]?.trim();
  if (!url || !secret || !/^https?:\/\//.test(url)) return null;
  return { url, secret };
}

function formatDisplayPhone(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const digits = raw.replace(/[^\d]/g, "");
  return digits ? `+${digits}` : raw.trim();
}

export async function countDailySandboxSends(userId: string): Promise<number> {
  const since = new Date(Date.now() - 86_400_000).toISOString();
  const { count, error } = await devDb()
    .from("sandbox_test_messages")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("status", "sent")
    .gte("created_at", since);
  if (error) {
    if (isMissingDeveloperSchemaError(error)) return 0;
    return 0;
  }
  return Number(count ?? 0);
}

async function queryLinkServiceSandbox(
  method: "GET" | "POST",
  path: string,
): Promise<{
  ok: boolean;
  status: string;
  phoneNumber: string | null;
  qr: string | null;
  detail: string | null;
  lastConnectedAt: string | null;
}> {
  const cfg = getLinkServiceConfig();
  if (!cfg) {
    return {
      ok: false,
      status: "unconfigured",
      phoneNumber: formatDisplayPhone(process.env["TEST_WHATSAPP_PHONE"]),
      qr: null,
      detail: "WhatsApp link service URL and secret are not configured.",
      lastConnectedAt: null,
    };
  }
  const sandboxUserId = getSandboxServiceUserId();
  const { ticket } = createTicket(sandboxUserId, cfg.secret, Date.now());
  try {
    const res = await fetch(`${cfg.url}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${ticket}`,
        "content-type": "application/json",
      },
      ...(method === "POST" ? { body: "{}" } : {}),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return {
        ok: false,
        status: "unreachable",
        phoneNumber: formatDisplayPhone(process.env["TEST_WHATSAPP_PHONE"]),
        qr: null,
        detail: text.slice(0, 200) || `Link service returned HTTP ${res.status}`,
        lastConnectedAt: null,
      };
    }
    const data = (await res.json()) as Record<string, unknown>;
    return {
      ok: true,
      status: typeof data["status"] === "string" ? data["status"] : "disconnected",
      phoneNumber:
        formatDisplayPhone(data["phoneNumber"]) ??
        formatDisplayPhone(process.env["TEST_WHATSAPP_PHONE"]),
      qr: typeof data["qr"] === "string" ? data["qr"] : null,
      detail: typeof data["detail"] === "string" ? data["detail"] : null,
      lastConnectedAt: typeof data["lastConnectedAt"] === "string" ? data["lastConnectedAt"] : null,
    };
  } catch {
    return {
      ok: false,
      status: "unreachable",
      phoneNumber: formatDisplayPhone(process.env["TEST_WHATSAPP_PHONE"]),
      qr: null,
      detail: "Could not reach WhatsApp link service.",
      lastConnectedAt: null,
    };
  }
}

export async function getSandboxLiveStatus(input: {
  userId: string;
  userEmail?: string;
  includeAdminQr?: boolean;
}): Promise<SandboxLiveStatus> {
  const cfg = getLinkServiceConfig();
  const [canManage, live, dailyUsed] = await Promise.all([
    isPlatformAdmin(input),
    queryLinkServiceSandbox("GET", "/api/whatsapp/status"),
    countDailySandboxSends(input.userId),
  ]);

  return {
    configured: Boolean(cfg),
    sandboxId: SANDBOX_SESSION_UUID,
    alias: SANDBOX_NUMBER_ALIAS,
    status: live.status,
    phoneNumber: live.phoneNumber,
    qr: canManage && input.includeAdminQr ? live.qr : null,
    detail: live.detail,
    lastConnectedAt: live.lastConnectedAt,
    canManage,
    dailyLimit: DAILY_SANDBOX_LIMIT,
    dailyUsed,
    dailyRemaining: Math.max(0, DAILY_SANDBOX_LIMIT - dailyUsed),
  };
}

export interface SchemaTableStatus {
  table: string;
  label: string;
  ready: boolean;
}

export async function checkDeveloperSchemaTables(): Promise<SchemaTableStatus[]> {
  const checks = [
    { table: "api_keys", label: "API Keys & Logs" },
    { table: "developer_webhooks", label: "Webhooks" },
    { table: "sandbox_test_messages", label: "Test Number Logs" },
    { table: "otp_verifications", label: "OTP Challenges" },
    { table: "otp_templates", label: "OTP Flows" },
    { table: "platform_admins", label: "Platform Admins" },
  ];
  return Promise.all(
    checks.map(async (c) => {
      const { error } = await devDb().from(c.table).select("id").limit(1);
      return {
        table: c.table,
        label: c.label,
        ready: !error || !isMissingDeveloperSchemaError(error),
      };
    }),
  );
}

export async function getAdminSandboxOverview(input: {
  userId: string;
  userEmail: string;
}): Promise<
  | {
      authorized: false;
    }
  | {
      authorized: true;
      status: SandboxLiveStatus;
      serviceUserId: string;
      platformSends24h: number;
      schemaTables: SchemaTableStatus[];
    }
> {
  const allowed = await isPlatformAdmin(input);
  if (!allowed) return { authorized: false };

  const since = new Date(Date.now() - 86_400_000).toISOString();
  const [status, countRes, schemaTables] = await Promise.all([
    getSandboxLiveStatus({ ...input, includeAdminQr: true }),
    devDb()
      .from("sandbox_test_messages")
      .select("id", { count: "exact", head: true })
      .eq("status", "sent")
      .gte("created_at", since),
    checkDeveloperSchemaTables(),
  ]);

  return {
    authorized: true,
    status,
    serviceUserId: getSandboxServiceUserId(),
    platformSends24h: Number(countRes.error ? 0 : (countRes.count ?? 0)),
    schemaTables,
  };
}

export async function connectSandboxNumber(input: { userId: string; userEmail: string }) {
  if (!(await isPlatformAdmin(input))) {
    throw new Error("Forbidden: Only a site administrator can pair the platform test number.");
  }
  const live = await queryLinkServiceSandbox("POST", "/api/whatsapp/connect");
  if (!live.ok) {
    throw new Error(live.detail ?? "Could not start WhatsApp pairing for the test number.");
  }
  return getSandboxLiveStatus({ ...input, includeAdminQr: true });
}

export async function disconnectSandboxNumber(input: { userId: string; userEmail: string }) {
  if (!(await isPlatformAdmin(input))) {
    throw new Error(
      "Forbidden: Only a site administrator can disconnect the platform test number.",
    );
  }
  const live = await queryLinkServiceSandbox("POST", "/api/whatsapp/disconnect");
  if (!live.ok) {
    throw new Error(live.detail ?? "Could not disconnect the test number.");
  }
  return getSandboxLiveStatus({ ...input, includeAdminQr: true });
}

export async function sendViaSandbox(input: {
  userId: string;
  to: string;
  text: string;
  kind: "message" | "otp";
}): Promise<
  | { ok: true; id: string; senderPhone: string | null; recipient: string }
  | { ok: false; status: number; error: string }
> {
  const jid = normalizeRecipientJid(input.to);
  if (!jid) {
    return {
      ok: false,
      status: 400,
      error: "Enter a valid phone number with country code (for example +254712345678).",
    };
  }
  const normalizedPhone = `+${jid.split("@")[0]}`;

  const minuteRate = checkSlidingRateLimit(
    `sandbox-send:${input.userId}`,
    PER_MINUTE_SANDBOX_LIMIT,
    60_000,
  );
  if (!minuteRate.allowed) {
    return {
      ok: false,
      status: 429,
      error: `Test number rate limit reached. Wait ${minuteRate.retryAfterSeconds}s before sending another test message.`,
    };
  }

  const dailyUsed = await countDailySandboxSends(input.userId);
  if (dailyUsed >= DAILY_SANDBOX_LIMIT) {
    return {
      ok: false,
      status: 429,
      error: `Daily sandbox limit of ${DAILY_SANDBOX_LIMIT} test messages reached. Connect your own WhatsApp number for higher volume.`,
    };
  }

  const live = await queryLinkServiceSandbox("GET", "/api/whatsapp/status");
  if (live.status !== "connected") {
    return {
      ok: false,
      status: 409,
      error:
        live.status === "unconfigured"
          ? "WhatsApp link service is not configured yet."
          : "The platform test number is offline. Pair it in Developers → Test Number before sending.",
    };
  }

  const sandboxUserId = getSandboxServiceUserId();
  const sent = await sendThroughLinkService({
    userId: sandboxUserId,
    jid,
    text: input.text,
  });

  const preview =
    input.kind === "otp"
      ? "[OTP verification code]"
      : input.text.trim().slice(0, 140) + (input.text.trim().length > 140 ? "…" : "");

  try {
    await devDb()
      .from("sandbox_test_messages")
      .insert({
        user_id: input.userId,
        recipient: normalizedPhone,
        recipient_jid: jid,
        kind: input.kind,
        message_preview: preview,
        provider_message_id: sent.ok ? sent.id || null : null,
        status: sent.ok ? "sent" : "failed",
        error_message: sent.ok ? null : sent.error.slice(0, 300),
      });
  } catch {
    // Sandbox audit logging is best-effort if table has not been applied yet.
  }

  if (!sent.ok) {
    return {
      ok: false,
      status: sent.status,
      error: sent.error || "Could not send message through the test number.",
    };
  }

  return {
    ok: true,
    id: sent.id,
    senderPhone: live.phoneNumber,
    recipient: normalizedPhone,
  };
}

export async function listSandboxMessages(userId: string): Promise<{
  schemaReady: boolean;
  messages: SandboxMessageLogItem[];
}> {
  const { data, error } = await devDb()
    .from("sandbox_test_messages")
    .select(
      "id, recipient, kind, message_preview, provider_message_id, status, error_message, created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(25);
  if (error) {
    if (isMissingDeveloperSchemaError(error)) {
      return { schemaReady: false, messages: [] };
    }
    throw new Error(error.message);
  }
  return {
    schemaReady: true,
    messages: ((data ?? []) as Record<string, unknown>[]).map((r) => ({
      id: String(r["id"] ?? ""),
      recipient: String(r["recipient"] ?? ""),
      kind: r["kind"] === "otp" ? "otp" : "message",
      messagePreview: String(r["message_preview"] ?? ""),
      providerMessageId:
        typeof r["provider_message_id"] === "string" ? r["provider_message_id"] : null,
      status: String(r["status"] ?? "sent"),
      errorMessage: typeof r["error_message"] === "string" ? r["error_message"] : null,
      createdAt: String(r["created_at"] ?? ""),
    })),
  };
}
