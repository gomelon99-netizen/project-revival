import { createHash, createHmac, randomInt, randomUUID } from "node:crypto";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { checkSlidingRateLimit } from "./auth.server";
import { timingSafeHexEqual } from "./crypto.server";
import { getOwnedConnection, normalizeRecipientJid, sendProviderText } from "./provider.server";
import { isSandboxReference, sendViaSandbox } from "./sandbox.server";
import { SANDBOX_NUMBER_ALIAS, SANDBOX_SESSION_UUID } from "./types";
import { dispatchWebhookEvent, isMissingDeveloperSchemaError } from "./webhooks.server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const devDb = () => supabaseAdmin as any;

export type OtpPurpose = "auth" | "login" | "signup" | "reset_password" | "transaction" | "custom";

export interface OtpLogItem {
  id: string;
  senderKind: "connected" | "sandbox";
  recipient: string;
  purpose: string;
  appName: string;
  codeLength: number;
  status: string;
  attempts: number;
  maxAttempts: number;
  providerMessageId: string | null;
  expiresAt: string;
  verifiedAt: string | null;
  createdAt: string;
}

export interface OtpTemplateItem {
  id: string;
  name: string;
  purpose: OtpPurpose;
  appName: string;
  phoneNumberId: string;
  codeLength: number;
  expiryMinutes: number;
  maxAttempts: number;
  messageTemplate: string;
  createdAt: string;
}

function deriveOtpSecret(): Buffer {
  const material =
    process.env["WEBHOOK_ENCRYPTION_KEY"]?.trim() ||
    process.env["WHATSAPP_SERVICE_SECRET"]?.trim() ||
    process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
  if (!material) {
    throw new Error("Server signing secret is not configured for OTP verification.");
  }
  return createHash("sha256").update(`relay-otp-v1:${material}`).digest();
}

export function generateNumericOtp(length = 6): string {
  const clamped = Math.min(8, Math.max(4, Math.floor(length)));
  const max = 10 ** clamped;
  return randomInt(0, max).toString().padStart(clamped, "0");
}

export function hashOtpCode(otpId: string, code: string): string {
  return createHmac("sha256", deriveOtpSecret()).update(`${otpId}:${code.trim()}`).digest("hex");
}

export function renderOtpMessage(input: {
  code: string;
  appName: string;
  purpose: OtpPurpose;
  expiryMinutes: number;
  template?: string | undefined;
}): string {
  if (input.template && input.template.trim()) {
    return input.template
      .replaceAll("{{code}}", input.code)
      .replaceAll("{{app_name}}", input.appName)
      .replaceAll("{{expiry_minutes}}", String(input.expiryMinutes));
  }
  const actionLabel: Record<OtpPurpose, string> = {
    auth: "verification code",
    login: "sign-in code",
    signup: "account signup code",
    reset_password: "password reset code",
    transaction: "confirmation code",
    custom: "verification code",
  };
  const label = actionLabel[input.purpose] ?? "verification code";
  return `Your ${input.appName} ${label} is: ${input.code}\n\nExpires in ${input.expiryMinutes} minute${input.expiryMinutes === 1 ? "" : "s"}. Never share this code with anyone.`;
}

export async function sendOtpChallenge(input: {
  userId: string;
  templateId?: string;
  phoneNumberId?: string;
  to: string;
  code?: string;
  purpose?: OtpPurpose;
  appName?: string;
  codeLength?: number;
  expiryMinutes?: number;
  maxAttempts?: number;
  template?: string;
  metadata?: Record<string, unknown>;
  allowSandbox?: boolean;
  allowedSessionIds?: string[] | null;
}): Promise<
  | {
      ok: true;
      otpId: string;
      to: string;
      purpose: OtpPurpose;
      appName: string;
      expiresAt: string;
      maxAttempts: number;
      codeLength: number;
      messageId: string;
      senderKind: "connected" | "sandbox";
      senderPhone: string | null;
      sessionId: string;
    }
  | { ok: false; status: number; code: string; error: string }
> {
  const jid = normalizeRecipientJid(input.to);
  if (!jid) {
    return {
      ok: false,
      status: 400,
      code: "invalid_recipient",
      error: "Provide a valid recipient phone number including country code.",
    };
  }
  const normalizedPhone = `+${jid.split("@")[0]}`;

  const recipientLimit = checkSlidingRateLimit(`otp-send:${input.userId}:${jid}`, 5, 10 * 60_000);
  if (!recipientLimit.allowed) {
    return {
      ok: false,
      status: 429,
      code: "otp_rate_limited",
      error: `Too many verification codes sent to this number. Wait ${recipientLimit.retryAfterSeconds}s and try again.`,
    };
  }

  let savedTpl: Record<string, unknown> | null = null;
  if (input.templateId) {
    const { data, error } = await devDb()
      .from("otp_templates")
      .select("*")
      .eq("user_id", input.userId)
      .eq("id", input.templateId)
      .maybeSingle();
    if (error) {
      if (isMissingDeveloperSchemaError(error)) {
        return {
          ok: false,
          status: 503,
          code: "developer_schema_missing",
          error:
            "OTP template tables have not been created yet. Run supabase/developer_portal_schema.sql in Supabase.",
        };
      }
      throw new Error(error.message);
    }
    if (!data) {
      return {
        ok: false,
        status: 404,
        code: "otp_template_not_found",
        error: "OTP template not found for this account.",
      };
    }
    savedTpl = data as Record<string, unknown>;
  }

  const rawPurpose =
    input.purpose ??
    (savedTpl && typeof savedTpl["purpose"] === "string"
      ? (savedTpl["purpose"] as OtpPurpose)
      : "auth");
  const purpose: OtpPurpose = rawPurpose;
  const appName =
    input.appName?.trim().slice(0, 60) ||
    (savedTpl && typeof savedTpl["app_name"] === "string" && savedTpl["app_name"].trim()) ||
    "Relay";
  const codeLength = Math.min(
    8,
    Math.max(4, input.codeLength ?? Number(savedTpl?.["code_length"] ?? 6)),
  );
  const expiryMinutes = Math.min(
    30,
    Math.max(1, input.expiryMinutes ?? Number(savedTpl?.["expiry_minutes"] ?? 10)),
  );
  const maxAttempts = Math.min(
    10,
    Math.max(1, input.maxAttempts ?? Number(savedTpl?.["max_attempts"] ?? 5)),
  );
  const resolvedPhoneNumberId =
    (input.phoneNumberId ??
      (savedTpl &&
        typeof savedTpl["phone_number_id"] === "string" &&
        savedTpl["phone_number_id"].trim())) ||
    SANDBOX_NUMBER_ALIAS;
  const resolvedTemplate =
    input.template ??
    (savedTpl &&
    typeof savedTpl["message_template"] === "string" &&
    savedTpl["message_template"].trim()
      ? savedTpl["message_template"].trim()
      : undefined);

  if (resolvedTemplate && !resolvedTemplate.includes("{{code}}")) {
    return {
      ok: false,
      status: 400,
      code: "invalid_template",
      error: "Custom OTP template must include the {{code}} placeholder.",
    };
  }

  const useSandbox = isSandboxReference(resolvedPhoneNumberId);
  if (useSandbox && input.allowSandbox === false) {
    return {
      ok: false,
      status: 403,
      code: "insufficient_scope",
      error: "This API key lacks the sandbox.send permission required to use the Test Number.",
    };
  }
  if (
    !useSandbox &&
    input.allowedSessionIds &&
    input.allowedSessionIds.length > 0 &&
    !input.allowedSessionIds.includes(resolvedPhoneNumberId)
  ) {
    return {
      ok: false,
      status: 404,
      code: "connection_not_found",
      error: "Connected WhatsApp number not found or not accessible with this API key.",
    };
  }

  let connectionPhone: string | null = null;
  let sessionId = SANDBOX_SESSION_UUID;
  const otpId = randomUUID();
  const suppliedCode = input.code?.trim();
  const code =
    suppliedCode && suppliedCode.length >= 4 ? suppliedCode : generateNumericOtp(codeLength);
  const actualCodeLength = code.length;
  const codeHash = hashOtpCode(otpId, code);
  const text = renderOtpMessage({
    code,
    appName,
    purpose,
    expiryMinutes,
    template: resolvedTemplate,
  });

  let sentResult: { ok: true; id: string } | { ok: false; status: number; error: string };

  if (useSandbox) {
    const sandboxRes = await sendViaSandbox({
      userId: input.userId,
      to: normalizedPhone,
      text,
      kind: "otp",
    });
    if (!sandboxRes.ok) {
      return {
        ok: false,
        status: sandboxRes.status,
        code: sandboxRes.status === 429 ? "rate_limited" : "sandbox_unavailable",
        error: sandboxRes.error,
      };
    }
    connectionPhone = sandboxRes.senderPhone;
    sentResult = { ok: true, id: sandboxRes.id };
  } else {
    const connection = await getOwnedConnection(input.userId, resolvedPhoneNumberId);
    if (!connection) {
      return {
        ok: false,
        status: 404,
        code: "connection_not_found",
        error: "Connected WhatsApp number not found.",
      };
    }
    sessionId = connection.id;
    connectionPhone = connection.phone_number ? `+${connection.phone_number}` : null;
    sentResult = await sendProviderText({
      userId: input.userId,
      connection,
      jid,
      text,
    });
    if (!sentResult.ok) {
      return {
        ok: false,
        status: sentResult.status === 429 ? 429 : sentResult.status === 409 ? 409 : 502,
        code:
          sentResult.status === 429
            ? "provider_rate_limited"
            : sentResult.status === 409
              ? "connection_unavailable"
              : "send_failed",
        error: sentResult.error,
      };
    }
  }

  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + expiryMinutes * 60_000).toISOString();
  const messageId = sentResult.id || `otp_${otpId.slice(0, 12)}`;

  // Supersede prior pending challenges for the same recipient + purpose.
  await devDb()
    .from("otp_verifications")
    .update({ status: "cancelled", updated_at: nowIso })
    .eq("user_id", input.userId)
    .eq("recipient_jid", jid)
    .eq("purpose", purpose)
    .eq("status", "pending");

  const { error: insertError } = await devDb()
    .from("otp_verifications")
    .insert({
      id: otpId,
      user_id: input.userId,
      session_id: useSandbox ? null : sessionId,
      sender_kind: useSandbox ? SANDBOX_NUMBER_ALIAS : "connected",
      recipient: normalizedPhone,
      recipient_jid: jid,
      purpose,
      app_name: appName,
      code_hash: codeHash,
      code_length: actualCodeLength,
      status: "pending",
      attempts: 0,
      max_attempts: maxAttempts,
      provider_message_id: messageId,
      metadata: input.metadata ?? null,
      expires_at: expiresAt,
    });

  if (insertError && !isMissingDeveloperSchemaError(insertError)) {
    return {
      ok: false,
      status: 500,
      code: "otp_store_failed",
      error: insertError.message,
    };
  }

  await dispatchWebhookEvent({
    userId: input.userId,
    eventType: "otp.sent",
    sessionId: useSandbox ? SANDBOX_SESSION_UUID : sessionId,
    eventId: `evt_otp_sent_${otpId}`,
    data: {
      otp_id: otpId,
      to: normalizedPhone,
      purpose,
      app_name: appName,
      sender_kind: useSandbox ? "sandbox" : "connected",
      expires_at: expiresAt,
    },
  });

  return {
    ok: true,
    otpId,
    to: normalizedPhone,
    purpose,
    appName,
    expiresAt,
    maxAttempts,
    codeLength: actualCodeLength,
    messageId,
    senderKind: useSandbox ? "sandbox" : "connected",
    senderPhone: connectionPhone,
    sessionId,
  };
}

export async function verifyOtpChallenge(input: {
  userId: string;
  otpId?: string;
  to?: string;
  purpose?: OtpPurpose;
  code: string;
}): Promise<
  | {
      ok: true;
      verified: true;
      otpId: string;
      to: string;
      purpose: string;
      verifiedAt: string;
    }
  | {
      ok: false;
      verified: false;
      status: number;
      code: string;
      error: string;
      attemptsRemaining?: number;
    }
> {
  const cleanCode = input.code.trim();
  if (!/^\d{4,8}$/.test(cleanCode)) {
    return {
      ok: false,
      verified: false,
      status: 400,
      code: "invalid_code_format",
      error: "Verification code must be 4 to 8 digits.",
    };
  }

  let row: Record<string, unknown> | null = null;
  if (input.otpId) {
    const { data, error } = await devDb()
      .from("otp_verifications")
      .select("*")
      .eq("user_id", input.userId)
      .eq("id", input.otpId)
      .maybeSingle();
    if (error) {
      if (isMissingDeveloperSchemaError(error)) {
        return {
          ok: false,
          verified: false,
          status: 503,
          code: "developer_schema_missing",
          error:
            "OTP database tables have not been created yet. Run supabase/developer_portal_schema.sql in Supabase.",
        };
      }
      throw new Error(error.message);
    }
    row = (data as Record<string, unknown> | null) ?? null;
  } else if (input.to) {
    const jid = normalizeRecipientJid(input.to);
    if (!jid) {
      return {
        ok: false,
        verified: false,
        status: 400,
        code: "invalid_recipient",
        error: "Provide a valid phone number including country code.",
      };
    }
    let q = devDb()
      .from("otp_verifications")
      .select("*")
      .eq("user_id", input.userId)
      .eq("recipient_jid", jid)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1);
    if (input.purpose) q = q.eq("purpose", input.purpose);
    const { data, error } = await q.maybeSingle();
    if (error) {
      if (isMissingDeveloperSchemaError(error)) {
        return {
          ok: false,
          verified: false,
          status: 503,
          code: "developer_schema_missing",
          error:
            "OTP database tables have not been created yet. Run supabase/developer_portal_schema.sql in Supabase.",
        };
      }
      throw new Error(error.message);
    }
    row = (data as Record<string, unknown> | null) ?? null;
  } else {
    return {
      ok: false,
      verified: false,
      status: 400,
      code: "missing_identifier",
      error: "Provide either otp_id or recipient phone number (to).",
    };
  }

  if (!row) {
    return {
      ok: false,
      verified: false,
      status: 404,
      code: "otp_not_found",
      error: "No active verification challenge found for this request.",
    };
  }

  const otpId = String(row["id"]);
  const status = String(row["status"] ?? "pending");
  const attempts = Number(row["attempts"] ?? 0);
  const maxAttempts = Number(row["max_attempts"] ?? 5);
  const expiresAt = String(row["expires_at"] ?? "");
  const purpose = String(row["purpose"] ?? "auth");
  const recipient = String(row["recipient"] ?? "");
  const nowIso = new Date().toISOString();

  if (status === "verified") {
    return {
      ok: false,
      verified: false,
      status: 409,
      code: "otp_already_used",
      error: "This verification code has already been used.",
    };
  }
  if (status === "cancelled") {
    return {
      ok: false,
      verified: false,
      status: 409,
      code: "otp_superseded",
      error: "A newer verification code was sent. Use the latest code.",
    };
  }
  if (status === "locked" || attempts >= maxAttempts) {
    if (status !== "locked") {
      await devDb()
        .from("otp_verifications")
        .update({ status: "locked", updated_at: nowIso })
        .eq("id", otpId);
    }
    return {
      ok: false,
      verified: false,
      status: 429,
      code: "otp_locked",
      error: "Maximum verification attempts exceeded. Request a new code.",
      attemptsRemaining: 0,
    };
  }
  if (status === "expired" || new Date(expiresAt).getTime() <= Date.now()) {
    await devDb()
      .from("otp_verifications")
      .update({ status: "expired", updated_at: nowIso })
      .eq("id", otpId);
    return {
      ok: false,
      verified: false,
      status: 410,
      code: "otp_expired",
      error: "This verification code has expired. Request a new code.",
    };
  }

  const expectedHash = hashOtpCode(otpId, cleanCode);
  const storedHash = String(row["code_hash"] ?? "");
  const matched =
    storedHash.length === expectedHash.length && timingSafeHexEqual(expectedHash, storedHash);
  const nextAttempts = attempts + 1;

  if (!matched) {
    const locked = nextAttempts >= maxAttempts;
    await devDb()
      .from("otp_verifications")
      .update({
        attempts: nextAttempts,
        status: locked ? "locked" : "pending",
        updated_at: nowIso,
      })
      .eq("id", otpId);

    return {
      ok: false,
      verified: false,
      status: locked ? 429 : 400,
      code: locked ? "otp_locked" : "invalid_otp_code",
      error: locked
        ? "Incorrect code. Maximum attempts reached; request a new code."
        : "Incorrect verification code.",
      attemptsRemaining: Math.max(0, maxAttempts - nextAttempts),
    };
  }

  await devDb()
    .from("otp_verifications")
    .update({
      attempts: nextAttempts,
      status: "verified",
      verified_at: nowIso,
      updated_at: nowIso,
    })
    .eq("id", otpId);

  const sessionId =
    typeof row["session_id"] === "string" ? row["session_id"] : SANDBOX_SESSION_UUID;
  await dispatchWebhookEvent({
    userId: input.userId,
    eventType: "otp.verified",
    sessionId,
    eventId: `evt_otp_verified_${otpId}`,
    data: {
      otp_id: otpId,
      to: recipient,
      purpose,
      verified_at: nowIso,
    },
  });

  return {
    ok: true,
    verified: true,
    otpId,
    to: recipient,
    purpose,
    verifiedAt: nowIso,
  };
}

export async function listOtpChallenges(userId: string): Promise<{
  schemaReady: boolean;
  otps: OtpLogItem[];
}> {
  const { data, error } = await devDb()
    .from("otp_verifications")
    .select(
      "id, sender_kind, recipient, purpose, app_name, code_length, status, attempts, max_attempts, provider_message_id, expires_at, verified_at, created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) {
    if (isMissingDeveloperSchemaError(error)) {
      return { schemaReady: false, otps: [] };
    }
    throw new Error(error.message);
  }
  return {
    schemaReady: true,
    otps: ((data ?? []) as Record<string, unknown>[]).map((r) => ({
      id: String(r["id"] ?? ""),
      senderKind: r["sender_kind"] === "sandbox" ? "sandbox" : "connected",
      recipient: String(r["recipient"] ?? ""),
      purpose: String(r["purpose"] ?? "auth"),
      appName: String(r["app_name"] ?? "Relay"),
      codeLength: Number(r["code_length"] ?? 6),
      status: String(r["status"] ?? "pending"),
      attempts: Number(r["attempts"] ?? 0),
      maxAttempts: Number(r["max_attempts"] ?? 5),
      providerMessageId:
        typeof r["provider_message_id"] === "string" ? r["provider_message_id"] : null,
      expiresAt: String(r["expires_at"] ?? ""),
      verifiedAt: typeof r["verified_at"] === "string" ? r["verified_at"] : null,
      createdAt: String(r["created_at"] ?? ""),
    })),
  };
}

export async function listOtpTemplates(userId: string): Promise<{
  schemaReady: boolean;
  templates: OtpTemplateItem[];
}> {
  const { data, error } = await devDb()
    .from("otp_templates")
    .select(
      "id, name, purpose, app_name, phone_number_id, code_length, expiry_minutes, max_attempts, message_template, created_at",
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    if (isMissingDeveloperSchemaError(error)) {
      return { schemaReady: false, templates: [] };
    }
    throw new Error(error.message);
  }
  return {
    schemaReady: true,
    templates: ((data ?? []) as Record<string, unknown>[]).map((r) => ({
      id: String(r["id"] ?? ""),
      name: String(r["name"] ?? ""),
      purpose: (String(r["purpose"] ?? "auth") as OtpPurpose) || "auth",
      appName: String(r["app_name"] ?? "My App"),
      phoneNumberId: String(r["phone_number_id"] ?? "sandbox"),
      codeLength: Number(r["code_length"] ?? 6),
      expiryMinutes: Number(r["expiry_minutes"] ?? 10),
      maxAttempts: Number(r["max_attempts"] ?? 5),
      messageTemplate: String(r["message_template"] ?? ""),
      createdAt: String(r["created_at"] ?? ""),
    })),
  };
}

export async function createOtpTemplate(input: {
  userId: string;
  name: string;
  purpose: OtpPurpose;
  appName: string;
  phoneNumberId: string;
  codeLength: number;
  expiryMinutes: number;
  maxAttempts: number;
  messageTemplate?: string;
}): Promise<OtpTemplateItem> {
  const trimmedTpl = input.messageTemplate?.trim() ?? "";
  if (trimmedTpl && !trimmedTpl.includes("{{code}}")) {
    throw new Error("Custom message template must include {{code}}.");
  }

  const { data, error } = await devDb()
    .from("otp_templates")
    .insert({
      user_id: input.userId,
      name: input.name.trim(),
      purpose: input.purpose,
      app_name: input.appName.trim() || "My App",
      phone_number_id: input.phoneNumberId,
      code_length: input.codeLength,
      expiry_minutes: input.expiryMinutes,
      max_attempts: input.maxAttempts,
      message_template: trimmedTpl,
    })
    .select(
      "id, name, purpose, app_name, phone_number_id, code_length, expiry_minutes, max_attempts, message_template, created_at",
    )
    .single();

  if (error || !data) {
    if (error && isMissingDeveloperSchemaError(error)) {
      throw new Error(
        "Database setup required: run supabase/developer_portal_schema.sql in Supabase first.",
      );
    }
    throw new Error(error?.message ?? "Could not create OTP configuration.");
  }

  return {
    id: String(data.id),
    name: String(data.name),
    purpose: data.purpose as OtpPurpose,
    appName: String(data.app_name),
    phoneNumberId: String(data.phone_number_id),
    codeLength: Number(data.code_length),
    expiryMinutes: Number(data.expiry_minutes),
    maxAttempts: Number(data.max_attempts),
    messageTemplate: String(data.message_template ?? ""),
    createdAt: String(data.created_at),
  };
}

export async function deleteOtpTemplate(userId: string, templateId: string): Promise<void> {
  const { error } = await devDb()
    .from("otp_templates")
    .delete()
    .eq("user_id", userId)
    .eq("id", templateId);
  if (error) throw new Error(error.message);
}
