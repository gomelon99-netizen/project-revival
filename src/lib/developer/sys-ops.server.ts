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
}) {
  const supabaseUrl = process.env["SUPABASE_URL"]?.trim().replace(/\/+$/, "");
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
  if (!supabaseUrl || !serviceKey) {
    return { sent: false, ok: false, error: "Supabase environment variables missing." };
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

    const data = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    if (!response.ok) {
      return {
        sent: false,
        ok: false,
        error:
          typeof data?.["error"] === "string"
            ? data["error"]
            : `Edge function returned HTTP ${response.status}`,
      };
    }
    return data;
  } catch (err) {
    return {
      sent: false,
      ok: false,
      error: err instanceof Error ? err.message : "Could not reach admin-otp edge function.",
    };
  }
}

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

  const result = await callAdminOtpEdgeFunction({
    userId,
    userEmail: adminEmail,
    action: "send",
  });

  return {
    sent: Boolean(result.sent),
    error: typeof result.error === "string" ? result.error : null,
    email: adminEmail,
    devCode: typeof result.devCode === "string" ? result.devCode : undefined,
  };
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

  const result = await callAdminOtpEdgeFunction({
    userId,
    userEmail: adminEmail,
    action: "verify",
    code: code.trim(),
  });

  return {
    ok: Boolean(result.ok),
    error: typeof result.error === "string" ? result.error : null,
  };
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
