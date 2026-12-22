import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { teamDb } from "@/lib/team/workspace.server";
import { getSandboxLiveStatus } from "./sandbox.server";

export async function getAdminEmailForUser(userId: string, claimsEmail?: unknown): Promise<string> {
  const email = (
    typeof claimsEmail === "string" && claimsEmail.includes("@")
      ? claimsEmail
      : ((await supabaseAdmin.auth.admin.getUserById(userId)).data.user?.email ?? "")
  )
    .trim()
    .toLowerCase();
  if (email) return email;

  try {
    const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
    if (data?.user?.email) return data.user.email.trim().toLowerCase();
  } catch {
    // Ignore
  }
  return "";
}

export async function isSysOpsAdmin(userId: string, claimsEmail?: unknown): Promise<boolean> {
  const email = await getAdminEmailForUser(userId, claimsEmail);

  try {
    const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
    const meta = (data?.user?.app_metadata ?? {}) as Record<string, unknown>;
    if (
      meta["platform_admin"] === true ||
      meta["is_platform_admin"] === true ||
      meta["role"] === "platform_admin" ||
      meta["role"] === "super_admin"
    ) {
      return true;
    }

    const byId = await teamDb
      .from("platform_admins")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    if (!byId.error && byId.data) return true;

    if (email) {
      const byEmail = await teamDb
        .from("platform_admins")
        .select("id")
        .ilike("email", email)
        .maybeSingle();
      if (!byEmail.error && byEmail.data) return true;
    }
  } catch {
    // Ignore
  }
  return false;
}

export async function getSysOpsAdminDetails(userId: string, claimsEmail?: unknown) {
  const admin = await isSysOpsAdmin(userId, claimsEmail);
  const email = await getAdminEmailForUser(userId, claimsEmail);
  return { admin, email };
}

async function callAdminOtpEdgeFunction(input: {
  userId: string;
  userEmail: string;
  action: "send" | "verify";
  code?: string;
}): Promise<{
  attempted: boolean;
  sent?: boolean;
  ok?: boolean;
  error?: string | null;
  devCode?: string;
}> {
  const supabaseUrl = process.env["SUPABASE_URL"]?.trim().replace(/\/+$/, "");
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
  if (!supabaseUrl || !serviceKey) {
    return { attempted: false };
  }

  try {
    const response = await fetch(`${supabaseUrl}/functions/v1/admin-otp`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(12_000),
    });

    if (response.status === 404) {
      // Function not yet deployed on Supabase project
      return { attempted: false };
    }

    const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (!response.ok) {
      console.warn(
        `[AdminOtpEdgeFn] HTTP ${response.status}: ${data?.["error"] ?? "Failed"}, falling back to direct DB.`,
      );
      return { attempted: false };
    }

    return {
      attempted: true,
      sent: Boolean(data?.["sent"]),
      ok: Boolean(data?.["ok"]),
      error: typeof data?.["error"] === "string" ? data["error"] : null,
      devCode: typeof data?.["devCode"] === "string" ? data["devCode"] : undefined,
    };
  } catch {
    // Network / timeout failure reaching edge function
    return { attempted: false };
  }
}

// In-memory fallback if platform_admins table column is not migrated yet
const localOtpCache = new Map<string, { code: string; expiresAt: number }>();

export async function sendSysOpsOtp(
  userId: string,
  claimsEmail?: unknown,
): Promise<{ sent: boolean; error: string | null; email?: string; devCode?: string }> {
  const allowed = await isSysOpsAdmin(userId, claimsEmail);
  if (!allowed) {
    return { sent: false, error: "Unauthorized access.", email: undefined };
  }

  const adminEmail = await getAdminEmailForUser(userId, claimsEmail);
  if (!adminEmail) {
    return { sent: false, error: "Admin email not found in database.", email: undefined };
  }

  // 1. Try edge function first
  const edgeRes = await callAdminOtpEdgeFunction({
    userId,
    userEmail: adminEmail,
    action: "send",
  });

  if (edgeRes.attempted) {
    return {
      sent: Boolean(edgeRes.sent),
      error: edgeRes.error ?? null,
      email: adminEmail,
      devCode: edgeRes.devCode,
    };
  }

  // 2. Direct database handler fallback
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  // Save OTP to DB
  try {
    await teamDb
      .from("platform_admins")
      .update({ otp_code: code, otp_expires_at: expiresAt })
      .or(`user_id.eq.${userId},email.ilike.${adminEmail}`);
  } catch {
    // fallback to memory
  }
  localOtpCache.set(adminEmail, {
    code,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });

  const subject = "System Console Security Verification Code";
  const text = `Your security verification code for the System Operations Console is: ${code}\n\nThis code expires in 10 minutes.`;
  const html = `<!doctype html><html><body style="font-family:sans-serif;padding:24px;"><h2>System Console Verification</h2><p>Your security verification code is:</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px;color:#111;">${code}</p><p style="color:#666;font-size:12px;margin-top:20px;">This code expires in 10 minutes.</p></body></html>`;

  const apiKey = process.env["RESEND_API_KEY"]?.trim();
  const fromEmail = process.env["RESEND_SENDER_EMAIL"]?.trim();

  if (!apiKey || !fromEmail) {
    console.log(`[SYS_OPS_OTP_DB] Admin: ${adminEmail}, Code: ${code}`);
    return { sent: true, error: null, email: adminEmail, devCode: code };
  }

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
        email: adminEmail,
        devCode: code,
      };
    }

    return { sent: true, error: null, email: adminEmail };
  } catch (e) {
    return {
      sent: false,
      error: e instanceof Error ? e.message : "Failed to reach email service.",
      email: adminEmail,
      devCode: code,
    };
  }
}

export async function verifySysOpsOtp(
  userId: string,
  code: string,
  claimsEmail?: unknown,
): Promise<{ ok: boolean; error: string | null }> {
  const allowed = await isSysOpsAdmin(userId, claimsEmail);
  if (!allowed) return { ok: false, error: "Unauthorized." };

  const adminEmail = await getAdminEmailForUser(userId, claimsEmail);
  if (!adminEmail) return { ok: false, error: "Admin email not found." };

  // 1. Try edge function first
  const edgeRes = await callAdminOtpEdgeFunction({
    userId,
    userEmail: adminEmail,
    action: "verify",
    code: code.trim(),
  });

  if (edgeRes.attempted) {
    return {
      ok: Boolean(edgeRes.ok),
      error: edgeRes.error ?? null,
    };
  }

  // 2. Direct database verification
  try {
    const { data: adminRow } = await teamDb
      .from("platform_admins")
      .select("otp_code, otp_expires_at")
      .or(`user_id.eq.${userId},email.ilike.${adminEmail}`)
      .maybeSingle();

    if (adminRow && adminRow.otp_code) {
      const expiresAt = adminRow.otp_expires_at
        ? new Date(String(adminRow.otp_expires_at)).getTime()
        : 0;
      if (Date.now() > expiresAt) {
        return { ok: false, error: "Verification code has expired. Request a new one." };
      }
      if (adminRow.otp_code !== code.trim()) {
        return { ok: false, error: "Incorrect verification code." };
      }

      // Clear from DB
      await teamDb
        .from("platform_admins")
        .update({ otp_code: null, otp_expires_at: null })
        .or(`user_id.eq.${userId},email.ilike.${adminEmail}`);

      return { ok: true, error: null };
    }
  } catch {
    // fallback to cache
  }

  const cached = localOtpCache.get(adminEmail);
  if (!cached || Date.now() > cached.expiresAt) {
    return { ok: false, error: "Verification code has expired. Request a new one." };
  }
  if (cached.code !== code.trim()) {
    return { ok: false, error: "Incorrect verification code." };
  }

  localOtpCache.delete(adminEmail);
  return { ok: true, error: null };
}

export async function getSysOpsOverview(userId: string, claimsEmail?: unknown) {
  const allowed = await isSysOpsAdmin(userId, claimsEmail);
  if (!allowed) {
    return { authorized: false };
  }

  const adminEmail = await getAdminEmailForUser(userId, claimsEmail);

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
    authorized: true,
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
) {
  const allowed = await isSysOpsAdmin(userId, claimsEmail);
  if (!allowed) throw new Error("Unauthorized.");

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
