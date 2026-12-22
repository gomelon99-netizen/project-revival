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

  // Verify authorization (Bearer token of authenticated user or service role)
  const authHeader = request.headers.get("authorization")?.trim() ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) {
    return json({ error: "Unauthorized" }, 401);
  }

  let userId = "";
  let userEmail = "";

  if (token === serviceKey) {
    // Service role call from backend
    const bodyInit = await request.json().catch(() => ({}));
    userId = typeof bodyInit.userId === "string" ? bodyInit.userId : "";
    userEmail = typeof bodyInit.userEmail === "string" ? bodyInit.userEmail : "";
  } else {
    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(token);
    if (userErr || !userData?.user) {
      return json({ error: "Invalid or expired session token." }, 401);
    }
    userId = userData.user.id;
    userEmail = userData.user.email ?? "";
  }

  // Check if user is in platform_admins or app_metadata
  let isAdmin = false;
  try {
    const { data: adminRow } = await supabaseAdmin
      .from("platform_admins")
      .select("id, email")
      .or(`user_id.eq.${userId},email.ilike.${userEmail}`)
      .maybeSingle();

    if (adminRow) {
      isAdmin = true;
      if (!userEmail && adminRow.email) userEmail = adminRow.email;
    } else {
      const { data: authUser } = await supabaseAdmin.auth.admin.getUserById(userId);
      const meta = (authUser?.user?.app_metadata ?? {}) as Record<string, unknown>;
      if (
        meta["platform_admin"] === true ||
        meta["is_platform_admin"] === true ||
        meta["role"] === "platform_admin" ||
        meta["role"] === "super_admin"
      ) {
        isAdmin = true;
        if (authUser?.user?.email) userEmail = authUser.user.email;
      }
    }
  } catch {
    // ignore
  }

  if (!isAdmin || !userEmail) {
    return json({ error: "Unauthorized access to system console." }, 403);
  }

  let body: { action?: string; code?: string; userId?: string; userEmail?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const action = typeof body.action === "string" ? body.action.trim() : "send";

  if (action === "send") {
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    // Store OTP in database (platform_admins table)
    const { error: updateErr } = await supabaseAdmin
      .from("platform_admins")
      .update({ otp_code: code, otp_expires_at: expiresAt })
      .or(`user_id.eq.${userId},email.ilike.${userEmail}`);

    if (updateErr) {
      // If table doesn't have otp_code columns yet, upsert or try fallback
      console.error("Failed to store OTP in platform_admins:", updateErr.message);
    }

    const apiKey = Deno.env.get("RESEND_API_KEY")?.trim();
    const fromEmail = Deno.env.get("RESEND_SENDER_EMAIL")?.trim();

    if (!apiKey || !fromEmail) {
      console.log(`[SYS_OPS_OTP_DB] Admin: ${userEmail}, Code: ${code}`);
      return json({ sent: true, devCode: code, message: "OTP generated (Dev Mode)." });
    }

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

      const resendData = await resendRes.json().catch(() => null);
      if (!resendRes.ok) {
        return json({
          sent: false,
          error:
            typeof resendData?.message === "string"
              ? resendData.message
              : "Failed to send email via Resend.",
          devCode: code, // Fallback return for testing
        });
      }

      return json({ sent: true, error: null });
    } catch (e) {
      return json({
        sent: false,
        error: e instanceof Error ? e.message : "Failed to reach email service.",
        devCode: code,
      });
    }
  }

  if (action === "verify") {
    const inputCode = typeof body.code === "string" ? body.code.trim() : "";
    if (!inputCode) {
      return json({ ok: false, error: "Verification code is required." }, 400);
    }

    const { data: adminRow, error: fetchErr } = await supabaseAdmin
      .from("platform_admins")
      .select("otp_code, otp_expires_at")
      .or(`user_id.eq.${userId},email.ilike.${userEmail}`)
      .maybeSingle();

    if (fetchErr || !adminRow) {
      return json({ ok: false, error: "Admin verification record not found." }, 400);
    }

    const storedCode = adminRow.otp_code;
    const expiresAt = adminRow.otp_expires_at ? new Date(adminRow.otp_expires_at).getTime() : 0;

    if (!storedCode || Date.now() > expiresAt) {
      return json({ ok: false, error: "Verification code has expired. Request a new one." }, 400);
    }

    if (storedCode !== inputCode) {
      return json({ ok: false, error: "Incorrect verification code." }, 400);
    }

    // Clear OTP after successful verification
    await supabaseAdmin
      .from("platform_admins")
      .update({ otp_code: null, otp_expires_at: null })
      .or(`user_id.eq.${userId},email.ilike.${userEmail}`);

    return json({ ok: true, error: null });
  }

  return json({ error: "Invalid action" }, 400);
});
