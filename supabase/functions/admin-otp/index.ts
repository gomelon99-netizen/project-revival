import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-admin-secret",
  "Content-Type": "application/json",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}

type AdminOtpPayload = {
  action?: string;
  code?: string;
  challenge?: string;
  userId?: string;
  userEmail?: string;
};

type StoredOtpMeta = {
  nonce: string;
  mac: string;
  exp: number;
  attempts: number;
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_VERIFY_ATTEMPTS = 5;

const failedAttempts = new Map<string, { count: number; resetAt: number }>();
const consumedNonces = new Map<string, number>();

function timingSafeEqualStr(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const bufA = enc.encode(a);
  const bufB = enc.encode(b);
  if (bufA.length !== bufB.length) return false;
  let diff = 0;
  for (let i = 0; i < bufA.length; i += 1) {
    diff |= bufA[i]! ^ bufB[i]!;
  }
  return diff === 0;
}

function generateSixDigitOtp(): string {
  const limit = 900_000;
  const maxValid = Math.floor(0x100000000 / limit) * limit;
  const buf = new Uint32Array(1);
  let value = 0;
  do {
    crypto.getRandomValues(buf);
    value = buf[0]!;
  } while (value >= maxValid);
  return String(100_000 + (value % limit));
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function toBase64Url(input: string | Uint8Array): string {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + "=".repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return toHex(new Uint8Array(sig));
}

async function computeOtpMac(input: {
  secret: string;
  nonce: string;
  userEmail: string;
  expiresAtMs: number;
  code: string;
}): Promise<string> {
  return hmacSha256Hex(
    input.secret,
    `otp:${input.nonce}:${input.userEmail}:${input.expiresAtMs}:${input.code}`,
  );
}

async function hashOtpCode(code: string, saltHex?: string): Promise<string> {
  const salt = saltHex ?? toHex(crypto.getRandomValues(new Uint8Array(16)));
  const data = new TextEncoder().encode(`${salt}:${code}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return `h:${salt}:${toHex(new Uint8Array(digest))}`;
}

async function verifyOtpHash(stored: string, inputCode: string): Promise<boolean> {
  if (stored.startsWith("h:")) {
    const parts = stored.split(":");
    if (parts.length !== 3 || !parts[1] || !parts[2]) return false;
    const expected = await hashOtpCode(inputCode, parts[1]);
    return timingSafeEqualStr(stored, expected);
  }
  return timingSafeEqualStr(stored, inputCode);
}

async function createStatelessChallenge(input: {
  secret: string;
  userId: string;
  userEmail: string;
  nonce: string;
  mac: string;
  expiresAtMs: number;
}): Promise<string> {
  const payload = toBase64Url(
    JSON.stringify({
      sub: input.userId,
      email: input.userEmail,
      exp: input.expiresAtMs,
      nonce: input.nonce,
      mac: input.mac,
    }),
  );
  const sig = await hmacSha256Hex(input.secret, `chal:${payload}`);
  return `${payload}.${sig}`;
}

async function verifyStatelessChallenge(input: {
  secret: string;
  challenge: string;
  userId: string;
  userEmail: string;
  code: string;
}): Promise<{ ok: boolean; error?: string; expired?: boolean; nonce?: string }> {
  const parts = input.challenge.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { ok: false, error: "No active verification code found. Request a new one." };
  }
  const [payloadB64, sig] = parts;
  const expectedSig = await hmacSha256Hex(input.secret, `chal:${payloadB64}`);
  if (!timingSafeEqualStr(sig, expectedSig)) {
    return { ok: false, error: "Invalid verification session. Request a new code." };
  }

  let parsed: { sub?: unknown; email?: unknown; exp?: unknown; nonce?: unknown; mac?: unknown };
  try {
    parsed = JSON.parse(fromBase64Url(payloadB64));
  } catch {
    return { ok: false, error: "Invalid verification session. Request a new code." };
  }

  if (
    typeof parsed.email !== "string" ||
    parsed.email !== input.userEmail ||
    (parsed.sub && input.userId && parsed.sub !== input.userId) ||
    typeof parsed.exp !== "number" ||
    typeof parsed.nonce !== "string" ||
    typeof parsed.mac !== "string"
  ) {
    return { ok: false, error: "Invalid verification session. Request a new code." };
  }

  if (Date.now() > parsed.exp) {
    return {
      ok: false,
      expired: true,
      error: "Verification code has expired. Request a new one.",
    };
  }

  const now = Date.now();
  for (const [k, exp] of consumedNonces) {
    if (now > exp) consumedNonces.delete(k);
  }
  if (consumedNonces.has(parsed.nonce)) {
    return { ok: false, error: "Verification code has already been used. Request a new one." };
  }

  const expectedMac = await computeOtpMac({
    secret: input.secret,
    nonce: parsed.nonce,
    userEmail: input.userEmail,
    expiresAtMs: parsed.exp,
    code: input.code,
  });
  if (!timingSafeEqualStr(parsed.mac, expectedMac)) {
    return { ok: false, error: "Incorrect verification code." };
  }

  return { ok: true, nonce: parsed.nonce };
}

function isEmailInEnvAllowlist(email: string): boolean {
  if (!email) return false;
  const rawAllowList = [Deno.env.get("SANDBOX_ADMIN_EMAIL"), Deno.env.get("PLATFORM_ADMIN_EMAIL")]
    .filter(Boolean)
    .join(",");
  if (!rawAllowList.trim()) return false;
  return rawAllowList
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean)
    .includes(email);
}

function checkAttemptLimit(key: string): boolean {
  const now = Date.now();
  const entry = failedAttempts.get(key);
  if (!entry || now > entry.resetAt) return true;
  return entry.count < MAX_VERIFY_ATTEMPTS;
}

function recordFailedAttempt(key: string): number {
  const now = Date.now();
  const current = failedAttempts.get(key);
  if (!current || now > current.resetAt) {
    failedAttempts.set(key, { count: 1, resetAt: now + OTP_TTL_MS });
    return 1;
  }
  current.count += 1;
  return current.count;
}

function parseStoredOtpMeta(raw: unknown): StoredOtpMeta | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj["nonce"] !== "string" ||
    typeof obj["mac"] !== "string" ||
    typeof obj["exp"] !== "number"
  ) {
    return null;
  }
  return {
    nonce: obj["nonce"],
    mac: obj["mac"],
    exp: obj["exp"],
    attempts: typeof obj["attempts"] === "number" ? obj["attempts"] : 0,
  };
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim().replace(/\/+$/, "");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();
  if (!supabaseUrl || !serviceKey) {
    return json({ error: "Supabase environment variables missing." }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let body: AdminOtpPayload = {};
  try {
    const raw = await request.text();
    if (raw && raw.trim().length > 0) {
      body = JSON.parse(raw) as AdminOtpPayload;
    }
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const authHeader = request.headers.get("authorization")?.trim() ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  const apiKeyHeader = request.headers.get("apikey")?.trim() ?? "";
  if (!token && !apiKeyHeader) {
    return json({ error: "Unauthorized" }, 401);
  }

  let userId = "";
  let userEmail = "";
  const isServiceCall =
    (Boolean(token) && timingSafeEqualStr(token, serviceKey)) ||
    (Boolean(apiKeyHeader) && timingSafeEqualStr(apiKeyHeader, serviceKey));

  if (isServiceCall) {
    userId = typeof body.userId === "string" ? body.userId.trim() : "";
    userEmail = typeof body.userEmail === "string" ? body.userEmail.trim().toLowerCase() : "";
  } else {
    if (!token) return json({ error: "Unauthorized" }, 401);
    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !userData?.user) {
      return json({ error: "Invalid or expired session token." }, 401);
    }
    userId = userData.user.id;
    userEmail = (userData.user.email ?? "").trim().toLowerCase();
  }

  // Check if user is an authorized platform admin (env allowlist, app_metadata, or platform_admins)
  let isAdmin = isEmailInEnvAllowlist(userEmail);
  let adminRowId: string | null = null;
  let adminRowUserId: string | null = null;
  let authAppMeta: Record<string, unknown> = {};

  try {
    if (userEmail) {
      const byEmail = await supabaseAdmin
        .from("platform_admins")
        .select("id, email, user_id")
        .ilike("email", userEmail)
        .maybeSingle();
      if (!byEmail.error && byEmail.data) {
        isAdmin = true;
        adminRowId = String(byEmail.data.id);
        if (typeof byEmail.data.user_id === "string") adminRowUserId = byEmail.data.user_id;
      }
    }

    if (!adminRowId && userId && UUID_REGEX.test(userId)) {
      const byId = await supabaseAdmin
        .from("platform_admins")
        .select("id, email, user_id")
        .eq("user_id", userId)
        .maybeSingle();
      if (!byId.error && byId.data) {
        isAdmin = true;
        adminRowId = String(byId.data.id);
        if (typeof byId.data.user_id === "string") adminRowUserId = byId.data.user_id;
        if (!userEmail && byId.data.email) {
          userEmail = byId.data.email.trim().toLowerCase();
        }
      }
    }

    const effectiveUserId = userId && UUID_REGEX.test(userId) ? userId : (adminRowUserId ?? "");
    if (effectiveUserId) {
      userId = effectiveUserId;
      const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(effectiveUserId);
      authAppMeta = { ...((authUser?.user?.app_metadata ?? {}) as Record<string, unknown>) };
      if (!userEmail && authUser?.user?.email) {
        userEmail = authUser.user.email.trim().toLowerCase();
      }
      if (
        authAppMeta["platform_admin"] === true ||
        authAppMeta["is_platform_admin"] === true ||
        authAppMeta["role"] === "platform_admin" ||
        authAppMeta["role"] === "super_admin"
      ) {
        isAdmin = true;
      }
    }
  } catch (err) {
    console.error("Error verifying admin permissions:", err);
  }

  if (!isAdmin || !userEmail) {
    return json({ error: "Unauthorized access to system console." }, 403);
  }

  const action = typeof body.action === "string" ? body.action.trim().toLowerCase() : "send";

  if (action === "send") {
    const apiKey = Deno.env.get("RESEND_API_KEY")?.trim();
    const fromEmail = Deno.env.get("RESEND_SENDER_EMAIL")?.trim();
    if (!apiKey || !fromEmail) {
      return json(
        {
          sent: false,
          error:
            "Email delivery is not configured. Set RESEND_API_KEY and RESEND_SENDER_EMAIL in Supabase Edge Function secrets.",
        },
        503,
      );
    }

    const code = generateSixDigitOtp();
    const hashedCode = await hashOtpCode(code);
    const nonce = toHex(crypto.getRandomValues(new Uint8Array(16)));
    const expiresAtMs = Date.now() + OTP_TTL_MS;
    const expiresAt = new Date(expiresAtMs).toISOString();
    const mac = await computeOtpMac({ secret: serviceKey, nonce, userEmail, expiresAtMs, code });

    // Persist keyed HMAC OTP in auth.users.app_metadata so verification works reliably
    // across all edge isolates even without platform_admins OTP columns or a challenge round-trip.
    let savedToAuthMeta = false;
    if (userId && UUID_REGEX.test(userId)) {
      const otpMeta: StoredOtpMeta = { nonce, mac, exp: expiresAtMs, attempts: 0 };
      const { error: metaErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
        app_metadata: {
          ...authAppMeta,
          sys_ops_otp: otpMeta,
        },
      });
      if (!metaErr) {
        savedToAuthMeta = true;
      } else {
        console.warn("Could not save sys_ops_otp to app_metadata:", metaErr.message);
      }
    }

    // Also try persisting in platform_admins when those columns exist (without overwriting user_id).
    let savedToDb = false;
    try {
      if (adminRowId) {
        const { error } = await supabaseAdmin
          .from("platform_admins")
          .update({
            otp_code: hashedCode,
            otp_expires_at: expiresAt,
          })
          .eq("id", adminRowId);
        if (!error) {
          savedToDb = true;
        } else {
          console.warn("Could not update OTP in platform_admins:", error.message);
        }
      } else {
        const insertPayload: Record<string, unknown> = {
          email: userEmail,
          otp_code: hashedCode,
          otp_expires_at: expiresAt,
        };
        if (userId && UUID_REGEX.test(userId)) {
          insertPayload["user_id"] = userId;
        }
        const firstInsert = await supabaseAdmin.from("platform_admins").insert(insertPayload);
        if (!firstInsert.error) {
          savedToDb = true;
        } else if (insertPayload["user_id"]) {
          const retryInsert = await supabaseAdmin.from("platform_admins").insert({
            email: userEmail,
            otp_code: hashedCode,
            otp_expires_at: expiresAt,
          });
          if (!retryInsert.error) {
            savedToDb = true;
          } else {
            console.warn("Could not insert OTP in platform_admins:", retryInsert.error.message);
          }
        } else {
          console.warn("Could not insert OTP in platform_admins:", firstInsert.error.message);
        }
      }
    } catch (err) {
      console.warn(
        "Unexpected error saving OTP in platform_admins:",
        err instanceof Error ? err.message : "unknown",
      );
    }

    const challenge =
      savedToDb && savedToAuthMeta
        ? undefined
        : await createStatelessChallenge({
            secret: serviceKey,
            userId,
            userEmail,
            nonce,
            mac,
            expiresAtMs,
          });

    failedAttempts.delete(userEmail);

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
          to: [userEmail],
          subject,
          html,
          text,
        }),
      });

      const resendData = (await resendRes.json().catch(() => null)) as Record<
        string,
        unknown
      > | null;
      if (!resendRes.ok) {
        return json(
          {
            sent: false,
            error:
              typeof resendData?.["message"] === "string"
                ? resendData["message"]
                : "Failed to send email via Resend.",
          },
          502,
        );
      }

      return json({ sent: true, error: null, ...(challenge ? { challenge } : {}) });
    } catch (e) {
      return json(
        {
          sent: false,
          error: e instanceof Error ? e.message : "Failed to reach email service.",
        },
        502,
      );
    }
  }

  if (action === "verify") {
    const inputCode = typeof body.code === "string" ? body.code.replace(/\s+/g, "") : "";
    if (!/^\d{6}$/.test(inputCode)) {
      return json({ ok: false, error: "Enter the 6-digit verification code." }, 400);
    }

    if (!checkAttemptLimit(userEmail)) {
      return json(
        { ok: false, error: "Too many incorrect attempts. Request a new verification code." },
        429,
      );
    }

    const clearAuthOtp = async () => {
      if (userId && UUID_REGEX.test(userId) && authAppMeta["sys_ops_otp"]) {
        const nextMeta = { ...authAppMeta, sys_ops_otp: null };
        await supabaseAdmin.auth.admin.updateUserById(userId, { app_metadata: nextMeta });
      }
    };

    // 1. Check auth.users.app_metadata.sys_ops_otp (works across all isolates without challenge)
    const metaOtp = parseStoredOtpMeta(authAppMeta["sys_ops_otp"]);
    if (metaOtp) {
      if (Date.now() > metaOtp.exp) {
        await clearAuthOtp();
        return json({ ok: false, error: "Verification code has expired. Request a new one." }, 400);
      }
      if (metaOtp.attempts >= MAX_VERIFY_ATTEMPTS) {
        await clearAuthOtp();
        return json(
          { ok: false, error: "Too many incorrect attempts. Request a new verification code." },
          429,
        );
      }

      const expectedMac = await computeOtpMac({
        secret: serviceKey,
        nonce: metaOtp.nonce,
        userEmail,
        expiresAtMs: metaOtp.exp,
        code: inputCode,
      });

      if (!timingSafeEqualStr(metaOtp.mac, expectedMac)) {
        const nextAttempts = metaOtp.attempts + 1;
        recordFailedAttempt(userEmail);
        if (nextAttempts >= MAX_VERIFY_ATTEMPTS) {
          await clearAuthOtp();
          return json(
            { ok: false, error: "Too many incorrect attempts. Request a new verification code." },
            429,
          );
        }
        await supabaseAdmin.auth.admin.updateUserById(userId, {
          app_metadata: {
            ...authAppMeta,
            sys_ops_otp: { ...metaOtp, attempts: nextAttempts },
          },
        });
        return json({ ok: false, error: "Incorrect verification code." }, 400);
      }

      failedAttempts.delete(userEmail);
      await clearAuthOtp();
      if (adminRowId) {
        await supabaseAdmin
          .from("platform_admins")
          .update({ otp_code: null, otp_expires_at: null })
          .eq("id", adminRowId);
      }
      return json({ ok: true, error: null });
    }

    // 2. Check platform_admins DB storage if available
    if (adminRowId) {
      const byPk = await supabaseAdmin
        .from("platform_admins")
        .select("id, otp_code, otp_expires_at")
        .eq("id", adminRowId)
        .maybeSingle();

      if (!byPk.error && byPk.data && byPk.data.otp_code) {
        const storedCode = String(byPk.data.otp_code);
        const expiresAt = byPk.data.otp_expires_at
          ? new Date(String(byPk.data.otp_expires_at)).getTime()
          : 0;

        if (Date.now() > expiresAt) {
          return json(
            { ok: false, error: "Verification code has expired. Request a new one." },
            400,
          );
        }

        const matched = await verifyOtpHash(storedCode, inputCode);
        if (!matched) {
          const count = recordFailedAttempt(userEmail);
          if (count >= MAX_VERIFY_ATTEMPTS) {
            await supabaseAdmin
              .from("platform_admins")
              .update({ otp_code: null, otp_expires_at: null })
              .eq("id", adminRowId);
            return json(
              { ok: false, error: "Too many incorrect attempts. Request a new verification code." },
              429,
            );
          }
          return json({ ok: false, error: "Incorrect verification code." }, 400);
        }

        failedAttempts.delete(userEmail);
        await supabaseAdmin
          .from("platform_admins")
          .update({ otp_code: null, otp_expires_at: null })
          .eq("id", adminRowId);

        return json({ ok: true, error: null });
      }
    }

    // 3. Fallback: verify signed stateless HMAC challenge when provided
    const challenge = typeof body.challenge === "string" ? body.challenge.trim() : "";
    if (!challenge) {
      return json(
        { ok: false, error: "No active verification code found. Request a new one." },
        400,
      );
    }

    const check = await verifyStatelessChallenge({
      secret: serviceKey,
      challenge,
      userId,
      userEmail,
      code: inputCode,
    });

    if (!check.ok) {
      if (!check.expired) {
        const count = recordFailedAttempt(userEmail);
        if (count >= MAX_VERIFY_ATTEMPTS) {
          return json(
            { ok: false, error: "Too many incorrect attempts. Request a new verification code." },
            429,
          );
        }
      }
      return json({ ok: false, error: check.error ?? "Incorrect verification code." }, 400);
    }

    failedAttempts.delete(userEmail);
    if (check.nonce) consumedNonces.set(check.nonce, Date.now() + OTP_TTL_MS);
    return json({ ok: true, error: null });
  }

  return json({ error: "Invalid action" }, 400);
});
