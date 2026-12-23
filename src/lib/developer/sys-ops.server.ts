import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { teamDb } from "@/lib/team/workspace.server";
import { getSandboxLiveStatus, isPlatformAdmin } from "./sandbox.server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;
const SYS_OPS_TOKEN_TTL_MS = 30 * 60 * 1000;

const EPHEMERAL_SESSION_SECRET = randomBytes(32).toString("hex");
const localOtpCache = new Map<string, { hashedCode: string; expiresAt: number }>();
const localFailedAttempts = new Map<string, { count: number; resetAt: number }>();

function getSessionSigningSecret(): string {
  return (
    process.env["WHATSAPP_SERVICE_SECRET"]?.trim() ||
    process.env["WEBHOOK_ENCRYPTION_KEY"]?.trim() ||
    process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim() ||
    EPHEMERAL_SESSION_SECRET
  );
}

function timingSafeStrEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

function hashOtpCode(code: string, saltHex?: string): string {
  const salt = saltHex ?? randomBytes(16).toString("hex");
  const digest = createHash("sha256").update(`${salt}:${code}`).digest("hex");
  return `h:${salt}:${digest}`;
}

function verifyOtpHash(stored: string, inputCode: string): boolean {
  if (stored.startsWith("h:")) {
    const parts = stored.split(":");
    if (parts.length !== 3 || !parts[1] || !parts[2]) return false;
    return timingSafeStrEqual(stored, hashOtpCode(inputCode, parts[1]));
  }
  return timingSafeStrEqual(stored, inputCode);
}

function signSysOpsSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, exp: Date.now() + SYS_OPS_TOKEN_TTL_MS }),
  ).toString("base64url");
  const sig = createHmac("sha256", getSessionSigningSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifySysOpsSessionToken(token: string | undefined, userId: string): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return false;
  const [payload, sig] = parts;
  const expectedSig = createHmac("sha256", getSessionSigningSecret())
    .update(payload)
    .digest("base64url");
  if (!timingSafeStrEqual(sig, expectedSig)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      sub?: unknown;
      exp?: unknown;
    };
    if (parsed.sub !== userId) return false;
    if (typeof parsed.exp !== "number" || Date.now() > parsed.exp) return false;
    return true;
  } catch {
    return false;
  }
}

function checkAttemptLimit(key: string): boolean {
  const now = Date.now();
  const entry = localFailedAttempts.get(key);
  if (!entry || now > entry.resetAt) return true;
  return entry.count < MAX_VERIFY_ATTEMPTS;
}

function recordFailedAttempt(key: string): number {
  const now = Date.now();
  const current = localFailedAttempts.get(key);
  if (!current || now > current.resetAt) {
    localFailedAttempts.set(key, { count: 1, resetAt: now + OTP_TTL_MS });
    return 1;
  }
  current.count += 1;
  return current.count;
}

async function findPlatformAdminRow(
  userId: string,
  adminEmail: string,
): Promise<{ id: string; otp_code?: string | null; otp_expires_at?: string | null } | null> {
  if (adminEmail) {
    const byEmail = await teamDb
      .from("platform_admins")
      .select("id, otp_code, otp_expires_at")
      .ilike("email", adminEmail)
      .maybeSingle();
    if (!byEmail.error && byEmail.data) {
      return byEmail.data as {
        id: string;
        otp_code?: string | null;
        otp_expires_at?: string | null;
      };
    }
  }
  if (userId && UUID_RE.test(userId)) {
    const byId = await teamDb
      .from("platform_admins")
      .select("id, otp_code, otp_expires_at")
      .eq("user_id", userId)
      .maybeSingle();
    if (!byId.error && byId.data) {
      return byId.data as {
        id: string;
        otp_code?: string | null;
        otp_expires_at?: string | null;
      };
    }
  }
  return null;
}

export async function getAdminEmailForUser(userId: string, claimsEmail?: unknown): Promise<string> {
  if (typeof claimsEmail === "string" && claimsEmail.includes("@")) {
    return claimsEmail.trim().toLowerCase();
  }
  try {
    const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (data?.user?.email) return data.user.email.trim().toLowerCase();
  } catch {
    // Ignore missing env or transient admin API errors.
  }
  return "";
}

export async function isSysOpsAdmin(userId: string, claimsEmail?: unknown): Promise<boolean> {
  const email = await getAdminEmailForUser(userId, claimsEmail);
  return isPlatformAdmin({ userId, userEmail: email });
}

export async function getSysOpsAdminDetails(userId: string, claimsEmail?: unknown) {
  const email = await getAdminEmailForUser(userId, claimsEmail);
  const admin = await isPlatformAdmin({ userId, userEmail: email });
  return { admin, email };
}

async function callAdminOtpEdgeFunction(input: {
  userId: string;
  userEmail: string;
  action: "send" | "verify";
  code?: string | undefined;
  challenge?: string | undefined;
  userAccessToken?: string | undefined;
}): Promise<{
  attempted: boolean;
  status?: number;
  sent?: boolean;
  ok?: boolean;
  error?: string | null;
  challenge?: string | undefined;
}> {
  const supabaseUrl = process.env["SUPABASE_URL"]?.trim().replace(/\/+$/, "");
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
  const publishableKey = process.env["SUPABASE_PUBLISHABLE_KEY"]?.trim();
  if (!supabaseUrl || (!serviceKey && !input.userAccessToken)) {
    return { attempted: false };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (serviceKey) {
    headers["Authorization"] = `Bearer ${serviceKey}`;
    headers["apikey"] = serviceKey;
  } else if (input.userAccessToken) {
    headers["Authorization"] = `Bearer ${input.userAccessToken}`;
    if (publishableKey) headers["apikey"] = publishableKey;
  }

  try {
    const body: Record<string, string> = {
      userId: input.userId,
      userEmail: input.userEmail,
      action: input.action,
    };
    if (input.code !== undefined) body["code"] = input.code;
    if (input.challenge !== undefined) body["challenge"] = input.challenge;

    const response = await fetch(`${supabaseUrl}/functions/v1/admin-otp`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
    });

    if (response.status === 404) {
      return { attempted: false };
    }

    const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    const errText =
      typeof data?.["error"] === "string"
        ? data["error"]
        : typeof data?.["message"] === "string"
          ? data["message"]
          : null;

    // Return real 4xx/5xx edge function errors so verify never silently falls back to an empty cache.
    if (!response.ok) {
      return {
        attempted: true,
        status: response.status,
        sent: false,
        ok: false,
        error: errText ?? `Verification service returned HTTP ${response.status}.`,
      };
    }

    return {
      attempted: true,
      status: response.status,
      sent: Boolean(data?.["sent"]),
      ok: Boolean(data?.["ok"]),
      error: errText,
      challenge: typeof data?.["challenge"] === "string" ? data["challenge"] : undefined,
    };
  } catch {
    // Network / timeout failure reaching edge function
    return { attempted: false };
  }
}

export async function sendSysOpsOtp(
  userId: string,
  claimsEmail?: unknown,
  userAccessToken?: string,
): Promise<{
  sent: boolean;
  error: string | null;
  challenge?: string | undefined;
}> {
  const adminEmail = await getAdminEmailForUser(userId, claimsEmail);
  const allowed = await isPlatformAdmin({ userId, userEmail: adminEmail });
  if (!allowed) {
    return { sent: false, error: "Unauthorized access. Your account is not a platform admin." };
  }
  if (!adminEmail) {
    return { sent: false, error: "Admin email not found for this account." };
  }

  // 1. Try deployed Supabase Edge Function first
  const edgeRes = await callAdminOtpEdgeFunction({
    userId,
    userEmail: adminEmail,
    action: "send",
    userAccessToken,
  });

  if (edgeRes.attempted) {
    return {
      sent: Boolean(edgeRes.sent),
      error: edgeRes.error ?? null,
      ...(edgeRes.challenge ? { challenge: edgeRes.challenge } : {}),
    };
  }

  // 2. Direct server handler fallback (only when edge function is undeployed/unreachable)
  const apiKey = process.env["RESEND_API_KEY"]?.trim();
  const fromEmail = process.env["RESEND_SENDER_EMAIL"]?.trim();
  if (!apiKey || !fromEmail) {
    return {
      sent: false,
      error:
        "Email delivery is not configured. Set RESEND_API_KEY and RESEND_SENDER_EMAIL in server secrets (or Supabase Edge Function secrets).",
    };
  }

  const code = String(randomInt(100_000, 1_000_000));
  const hashedCode = hashOtpCode(code);
  const expiresAtMs = Date.now() + OTP_TTL_MS;
  const expiresAt = new Date(expiresAtMs).toISOString();

  try {
    const existing = await findPlatformAdminRow(userId, adminEmail);
    if (existing) {
      const { error } = await teamDb
        .from("platform_admins")
        .update({
          otp_code: hashedCode,
          otp_expires_at: expiresAt,
        })
        .eq("id", existing.id);
      if (error) {
        localOtpCache.set(adminEmail, { hashedCode, expiresAt: expiresAtMs });
      }
    } else {
      const insertPayload: Record<string, unknown> = {
        email: adminEmail,
        otp_code: hashedCode,
        otp_expires_at: expiresAt,
      };
      if (UUID_RE.test(userId)) insertPayload["user_id"] = userId;
      const firstInsert = await teamDb.from("platform_admins").insert(insertPayload);
      if (firstInsert.error) {
        const retryInsert = await teamDb.from("platform_admins").insert({
          email: adminEmail,
          otp_code: hashedCode,
          otp_expires_at: expiresAt,
        });
        if (retryInsert.error) {
          localOtpCache.set(adminEmail, { hashedCode, expiresAt: expiresAtMs });
        }
      }
    }
  } catch {
    localOtpCache.set(adminEmail, { hashedCode, expiresAt: expiresAtMs });
  }

  localFailedAttempts.delete(adminEmail);

  const subject = "System Console Security Verification Code";
  const text = `Your security verification code for the System Operations Console is: ${code}\n\nThis code expires in 10 minutes.`;
  const html = `<!doctype html><html><body style="font-family:sans-serif;padding:24px;"><h2>System Console Verification</h2><p>Your security verification code is:</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px;color:#111;">${code}</p><p style="color:#666;font-size:12px;margin-top:20px;">This code expires in 10 minutes.</p></body></html>`;

  try {
    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `Relay <${fromEmail}>`,
        to: [adminEmail],
        subject,
        html,
        text,
      }),
    });

    const resendData = (await resendRes.json().catch(() => null)) as Record<string, unknown> | null;
    if (!resendRes.ok) {
      return {
        sent: false,
        error:
          typeof resendData?.["message"] === "string"
            ? resendData["message"]
            : "Failed to send email via Resend.",
      };
    }

    return { sent: true, error: null };
  } catch (e) {
    return {
      sent: false,
      error: e instanceof Error ? e.message : "Failed to reach email service.",
    };
  }
}

export async function verifySysOpsOtp(
  userId: string,
  code: string,
  claimsEmail?: unknown,
  userAccessToken?: string,
  challenge?: string,
): Promise<{ ok: boolean; error: string | null; sessionToken?: string | undefined }> {
  const adminEmail = await getAdminEmailForUser(userId, claimsEmail);
  const allowed = await isPlatformAdmin({ userId, userEmail: adminEmail });
  if (!allowed) return { ok: false, error: "Unauthorized." };
  if (!adminEmail) return { ok: false, error: "Admin email not found." };

  const normalizedCode = code.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalizedCode)) {
    return { ok: false, error: "Enter the 6-digit verification code." };
  }

  // 1. Try deployed Supabase Edge Function first
  const edgeRes = await callAdminOtpEdgeFunction({
    userId,
    userEmail: adminEmail,
    action: "verify",
    code: normalizedCode,
    challenge,
    userAccessToken,
  });

  if (edgeRes.attempted) {
    if (!edgeRes.ok) {
      return { ok: false, error: edgeRes.error ?? "Incorrect verification code." };
    }
    return { ok: true, error: null, sessionToken: signSysOpsSessionToken(userId) };
  }

  // 2. Direct database / cache verification fallback
  if (!checkAttemptLimit(adminEmail)) {
    return {
      ok: false,
      error: "Too many incorrect attempts. Request a new verification code.",
    };
  }

  try {
    const adminRow = await findPlatformAdminRow(userId, adminEmail);
    if (adminRow && adminRow.otp_code) {
      const expiresAt = adminRow.otp_expires_at
        ? new Date(String(adminRow.otp_expires_at)).getTime()
        : 0;
      if (Date.now() > expiresAt) {
        return { ok: false, error: "Verification code has expired. Request a new one." };
      }
      if (!verifyOtpHash(adminRow.otp_code, normalizedCode)) {
        const count = recordFailedAttempt(adminEmail);
        if (count >= MAX_VERIFY_ATTEMPTS) {
          await teamDb
            .from("platform_admins")
            .update({ otp_code: null, otp_expires_at: null })
            .eq("id", adminRow.id);
          return {
            ok: false,
            error: "Too many incorrect attempts. Request a new verification code.",
          };
        }
        return { ok: false, error: "Incorrect verification code." };
      }

      localFailedAttempts.delete(adminEmail);
      await teamDb
        .from("platform_admins")
        .update({ otp_code: null, otp_expires_at: null })
        .eq("id", adminRow.id);

      return { ok: true, error: null, sessionToken: signSysOpsSessionToken(userId) };
    }
  } catch {
    // fallback to in-memory cache
  }

  const cached = localOtpCache.get(adminEmail);
  if (!cached || Date.now() > cached.expiresAt) {
    return { ok: false, error: "Verification code has expired. Request a new one." };
  }
  if (!verifyOtpHash(cached.hashedCode, normalizedCode)) {
    const count = recordFailedAttempt(adminEmail);
    if (count >= MAX_VERIFY_ATTEMPTS) {
      localOtpCache.delete(adminEmail);
      return {
        ok: false,
        error: "Too many incorrect attempts. Request a new verification code.",
      };
    }
    return { ok: false, error: "Incorrect verification code." };
  }

  localFailedAttempts.delete(adminEmail);
  localOtpCache.delete(adminEmail);
  return { ok: true, error: null, sessionToken: signSysOpsSessionToken(userId) };
}

export async function getSysOpsOverview(
  userId: string,
  claimsEmail?: unknown,
  sessionToken?: string,
) {
  const adminEmail = await getAdminEmailForUser(userId, claimsEmail);
  const allowed = await isPlatformAdmin({ userId, userEmail: adminEmail });
  if (!allowed || !verifySysOpsSessionToken(sessionToken, userId)) {
    return { authorized: false as const };
  }

  const [usersRes, sessionsRes, deletionsRes, sandboxStatus, messagesRes] = await Promise.all([
    supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 100 }),
    teamDb
      .from("whatsapp_sessions")
      .select("id, user_id, phone_number, connection_status, status_detail, updated_at"),
    teamDb
      .from("account_deletion_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
    getSandboxLiveStatus({ userId, userEmail: adminEmail, includeAdminQr: true }),
    teamDb
      .from("sandbox_test_messages")
      .select("id, recipient, kind, status, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const users = (usersRes.data?.users ?? []).map((u) => ({
    id: u.id,
    email: u.email ?? "",
    createdAt: u.created_at,
    lastSignInAt: u.last_sign_in_at ?? null,
  }));

  const sessions = (sessionsRes.data ?? []) as Array<Record<string, unknown>>;
  const deletions = (deletionsRes.data ?? []) as Array<Record<string, unknown>>;
  const sandboxMessages = (messagesRes.data ?? []) as Array<Record<string, unknown>>;

  return {
    authorized: true as const,
    users,
    sessions,
    deletions,
    sandboxStatus,
    sandboxMessages,
  };
}

export async function adminRestoreAccount(
  userId: string,
  targetUserId: string,
  claimsEmail?: unknown,
  sessionToken?: string,
) {
  const adminEmail = await getAdminEmailForUser(userId, claimsEmail);
  const allowed = await isPlatformAdmin({ userId, userEmail: adminEmail });
  if (!allowed || !verifySysOpsSessionToken(sessionToken, userId)) {
    throw new Error("Unauthorized.");
  }

  const { error: authErr } = await supabaseAdmin.auth.admin.updateUserById(targetUserId, {
    app_metadata: { deletion_status: null, deletion_scheduled_for: null },
  });
  if (authErr) throw new Error(authErr.message);

  const nowIso = new Date().toISOString();
  await teamDb
    .from("account_deletion_requests")
    .update({ status: "restored", restored_at: nowIso, updated_at: nowIso })
    .eq("user_id", targetUserId);

  return { ok: true };
}
