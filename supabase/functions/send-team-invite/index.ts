import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type InviteEmailPayload = {
  kind?: "team_invite";
  to: string;
  inviteeName?: string;
  inviterName: string;
  workspaceName: string;
  role: "admin" | "member";
  inviteUrl: string;
  expiresAt: string;
};

type AccountDeletionEmailPayload = {
  kind: "account_deletion";
  to: string;
  displayName?: string;
  scheduledFor: string;
  restoreUrl: string;
};

type AccountRestorationEmailPayload = {
  kind: "account_restoration";
  to: string;
  displayName?: string;
  scheduledFor: string;
  restoreUrl: string;
};

type WelcomeEmailPayload = {
  kind: "welcome";
  to: string;
  displayName?: string;
  businessName?: string;
  dashboardUrl: string;
};

type EmailPayload =
  | InviteEmailPayload
  | AccountDeletionEmailPayload
  | AccountRestorationEmailPayload
  | WelcomeEmailPayload;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function formatShortDate(raw: string, fallback: string): string {
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return fallback;
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function isAuthorized(request: Request): boolean {
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();
  const authHeader = request.headers.get("authorization")?.trim() ?? "";
  if (serviceKey && authHeader === `Bearer ${serviceKey}`) return true;
  const shared = Deno.env.get("INVITE_FUNCTION_SECRET")?.trim();
  const headerSecret = request.headers.get("x-invite-secret")?.trim();
  if (shared && headerSecret && headerSecret === shared) return true;
  return false;
}

function wrapCardlessEmail(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;-webkit-font-smoothing:antialiased;">
    <div style="max-width:520px;margin:0;padding:40px 24px 32px 24px;">
      ${bodyHtml}
      <div style="border-top:1px solid #e5e7eb;padding-top:16px;">
        <p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280;">
          Powered by <a href="https://gomelon.shop" target="_blank" rel="noopener noreferrer" style="color:#111827;text-decoration:underline;font-weight:500;">Gomelon</a>
        </p>
      </div>
    </div>
  </body>
</html>`;
}

async function sendViaResend(params: {
  apiKey: string;
  fromHeader: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}) {
  try {
    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: params.fromHeader,
        to: [params.to],
        subject: params.subject,
        html: params.html,
        text: params.text,
        ...(params.replyTo ? { reply_to: params.replyTo } : {}),
      }),
    });

    const data = await resendResponse.json().catch(() => null);
    if (!resendResponse.ok) {
      const errorMsg =
        typeof data?.message === "string"
          ? data.message
          : `Resend rejected request (${resendResponse.status}).`;
      console.error("Resend email send failed", resendResponse.status, errorMsg);
      return json({ sent: false, configured: true, error: errorMsg }, 200);
    }

    return json({
      sent: true,
      configured: true,
      id: typeof data?.id === "string" ? data.id : null,
    });
  } catch (err) {
    console.error("Resend request error", err instanceof Error ? err.message : "unknown");
    return json({ sent: false, configured: true, error: "Could not reach Resend right now." }, 200);
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ sent: false, error: "Method not allowed" }, 405);

  if (!isAuthorized(request)) {
    return json({ sent: false, error: "Unauthorized" }, 401);
  }

  let body: EmailPayload;
  try {
    body = await request.json();
  } catch {
    return json({ sent: false, error: "Invalid JSON body" }, 400);
  }

  const to = typeof body.to === "string" ? body.to.trim().toLowerCase() : "";
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return json({ sent: false, error: "A valid recipient email is required." }, 400);
  }

  const apiKey = Deno.env.get("RESEND_API_KEY")?.trim();
  const fromEmail = Deno.env.get("RESEND_SENDER_EMAIL")?.trim();
  const replyTo = Deno.env.get("RESEND_REPLY_TO")?.trim() || undefined;

  if (!apiKey || !fromEmail) {
    return json(
      {
        sent: false,
        configured: false,
        error: "Set RESEND_API_KEY and RESEND_SENDER_EMAIL in Supabase Edge Function secrets.",
      },
      200,
    );
  }

  if (body.kind === "account_deletion") {
    const restoreUrl = typeof body.restoreUrl === "string" ? body.restoreUrl.trim() : "";
    if (!restoreUrl || !isSafeHttpUrl(restoreUrl)) {
      return json({ sent: false, error: "A valid restore URL is required." }, 400);
    }

    const displayName =
      typeof body.displayName === "string" ? body.displayName.trim().slice(0, 80) : "";
    const scheduledDate = formatShortDate(body.scheduledFor, "in 7 days");
    const greeting = displayName ? `Hi ${escapeHtml(displayName)},` : "Hi there,";
    const safeEmail = escapeHtml(to);
    const safeDate = escapeHtml(scheduledDate);
    const safeUrl = escapeHtml(restoreUrl);
    const subject = "Your account deletion is scheduled";

    const text = [
      displayName ? `Hi ${displayName},` : "Hi there,",
      "",
      `We received your request to delete your Relay account (${to}).`,
      "",
      `Your deletion will be processed within 7 days (on ${scheduledDate}). Once completed, all of your data — including your conversations, contacts, WhatsApp connection, team memberships, and settings — will be permanently wiped out.`,
      "",
      "Sign-in to this account has been paused while deletion is scheduled.",
      "",
      `If you change your mind, you can restore your account within 7 days here: ${restoreUrl}`,
      "",
      "---",
      "Powered by Gomelon (https://gomelon.shop)",
    ].join("\n");

    const html = wrapCardlessEmail(
      subject,
      `<p style="margin:0 0 28px 0;font-size:15px;font-weight:700;letter-spacing:-0.01em;color:#111827;">Relay</p>

      <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#374151;">${greeting}</p>

      <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#374151;">
        We received your request to delete your Relay account (<strong style="color:#111827;font-weight:600;">${safeEmail}</strong>).
      </p>

      <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#374151;">
        Your deletion will be processed within <strong style="color:#111827;font-weight:600;">7 days</strong> (on <strong style="color:#111827;font-weight:600;">${safeDate}</strong>). Once processed, all of your data — including conversations, contacts, WhatsApp connection, team memberships, and settings — will be permanently wiped out.
      </p>

      <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#374151;">
        Changed your mind? You can restore your account at any time within 7 days before deletion completes.
      </p>

      <p style="margin:0 0 28px 0;">
        <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;background-color:#111827;color:#ffffff;text-decoration:none;border-radius:6px;font-size:14px;font-weight:600;">Restore my account</a>
      </p>

      <p style="margin:0 0 32px 0;font-size:13px;line-height:1.55;color:#6b7280;">
        Or open this link in your browser:<br />
        <a href="${safeUrl}" style="color:#111827;text-decoration:underline;word-break:break-all;">${safeUrl}</a>
      </p>`,
    );

    return sendViaResend({
      apiKey,
      fromHeader: `Relay <${fromEmail}>`,
      to,
      subject,
      html,
      text,
      replyTo,
    });
  }

  if (body.kind === "account_restoration") {
    const restoreUrl = typeof body.restoreUrl === "string" ? body.restoreUrl.trim() : "";
    if (!restoreUrl || !isSafeHttpUrl(restoreUrl)) {
      return json({ sent: false, error: "A valid restore URL is required." }, 400);
    }

    const displayName =
      typeof body.displayName === "string" ? body.displayName.trim().slice(0, 80) : "";
    const scheduledDate = formatShortDate(body.scheduledFor, "within 7 days");
    const greeting = displayName ? `Hi ${escapeHtml(displayName)},` : "Hi there,";
    const safeEmail = escapeHtml(to);
    const safeDate = escapeHtml(scheduledDate);
    const safeUrl = escapeHtml(restoreUrl);
    const subject = "Restore your Relay account";

    const text = [
      displayName ? `Hi ${displayName},` : "Hi there,",
      "",
      `We received your request to restore your Relay account (${to}), which was scheduled for deletion on ${scheduledDate}.`,
      "",
      `Confirm and restore your account here: ${restoreUrl}`,
      "",
      "If you did not request this, you can ignore this email and the scheduled deletion will proceed.",
      "",
      "---",
      "Powered by Gomelon (https://gomelon.shop)",
    ].join("\n");

    const html = wrapCardlessEmail(
      subject,
      `<p style="margin:0 0 28px 0;font-size:15px;font-weight:700;letter-spacing:-0.01em;color:#111827;">Relay</p>

      <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#374151;">${greeting}</p>

      <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#374151;">
        We received your request to restore <strong style="color:#111827;font-weight:600;">${safeEmail}</strong> and cancel the deletion scheduled for <strong style="color:#111827;font-weight:600;">${safeDate}</strong>.
      </p>

      <p style="margin:0 0 28px 0;">
        <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;background-color:#111827;color:#ffffff;text-decoration:none;border-radius:6px;font-size:14px;font-weight:600;">Restore account</a>
      </p>

      <p style="margin:0 0 14px 0;font-size:13px;line-height:1.55;color:#6b7280;">
        Or open this link in your browser:<br />
        <a href="${safeUrl}" style="color:#111827;text-decoration:underline;word-break:break-all;">${safeUrl}</a>
      </p>

      <p style="margin:0 0 32px 0;font-size:13px;line-height:1.55;color:#6b7280;">
        If you did not request restoration, you can safely ignore this email.
      </p>`,
    );

    return sendViaResend({
      apiKey,
      fromHeader: `Relay <${fromEmail}>`,
      to,
      subject,
      html,
      text,
      replyTo,
    });
  }

  if (body.kind === "welcome") {
    const dashboardUrl = typeof body.dashboardUrl === "string" ? body.dashboardUrl.trim() : "";
    if (!dashboardUrl || !isSafeHttpUrl(dashboardUrl)) {
      return json({ sent: false, error: "A valid dashboard URL is required." }, 400);
    }

    const displayName =
      typeof body.displayName === "string" ? body.displayName.trim().slice(0, 80) : "";
    const businessName =
      typeof body.businessName === "string" ? body.businessName.trim().slice(0, 120) : "";
    const greeting = displayName ? `Hi ${escapeHtml(displayName)},` : "Hi there,";
    const safeBusiness = escapeHtml(businessName);
    const safeUrl = escapeHtml(dashboardUrl);
    const subject = businessName ? `Welcome to Relay, ${businessName}` : "Welcome to Relay";

    const text = [
      displayName ? `Hi ${displayName},` : "Hi there,",
      "",
      businessName
        ? `Welcome to Relay! Your workspace for ${businessName} is ready.`
        : "Welcome to Relay! Your WhatsApp AI agent and shared inbox workspace is ready.",
      "",
      "Here is how to get started whenever you are ready:",
      "1. Open your dashboard to preview your shared WhatsApp inbox.",
      "2. Link your WhatsApp number via QR code or test messages in Developers.",
      "3. Customize your AI agent mode (Copilot, Hybrid, or Autonomous) and business answers in Settings.",
      "",
      `Open your dashboard: ${dashboardUrl}`,
      "",
      "---",
      "Powered by Gomelon (https://gomelon.shop)",
    ].join("\n");

    const html = wrapCardlessEmail(
      subject,
      `<p style="margin:0 0 28px 0;font-size:15px;font-weight:700;letter-spacing:-0.01em;color:#111827;">Relay</p>

      <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#374151;">${greeting}</p>

      <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#374151;">
        ${
          businessName
            ? `Welcome to Relay! Your workspace for <strong style="color:#111827;font-weight:600;">${safeBusiness}</strong> is set up and ready.`
            : "Welcome to Relay! Your WhatsApp AI agent and shared inbox workspace is set up and ready."
        }
      </p>

      <ul style="margin:0 0 24px 0;padding-left:20px;font-size:14px;line-height:1.7;color:#374151;">
        <li>Explore your shared WhatsApp inbox and dashboard.</li>
        <li>Pair your WhatsApp Business number anytime via QR code.</li>
        <li>Tune your AI agent replies, catalog, or Developer API keys whenever you need.</li>
      </ul>

      <p style="margin:0 0 28px 0;">
        <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;background-color:#111827;color:#ffffff;text-decoration:none;border-radius:6px;font-size:14px;font-weight:600;">Go to dashboard</a>
      </p>

      <p style="margin:0 0 32px 0;font-size:13px;line-height:1.55;color:#6b7280;">
        Or open this link in your browser:<br />
        <a href="${safeUrl}" style="color:#111827;text-decoration:underline;word-break:break-all;">${safeUrl}</a>
      </p>`,
    );

    return sendViaResend({
      apiKey,
      fromHeader: `Relay <${fromEmail}>`,
      to,
      subject,
      html,
      text,
      replyTo,
    });
  }

  // Default: team workspace invitation
  const inviteUrl = typeof body.inviteUrl === "string" ? body.inviteUrl.trim() : "";
  if (!inviteUrl || !isSafeHttpUrl(inviteUrl)) {
    return json({ sent: false, error: "A valid invite URL is required." }, 400);
  }

  const workspaceName =
    typeof body.workspaceName === "string" && body.workspaceName.trim()
      ? body.workspaceName.trim().slice(0, 120)
      : "Relay Workspace";
  const inviterName =
    typeof body.inviterName === "string" && body.inviterName.trim()
      ? body.inviterName.trim().slice(0, 120)
      : "A teammate";
  const inviteeName =
    typeof body.inviteeName === "string" ? body.inviteeName.trim().slice(0, 120) : "";
  const roleLabel = body.role === "admin" ? "Admin" : "Team member";
  const expiresDate = formatShortDate(body.expiresAt, "in 7 days");

  // Sanitize display name for email From header to prevent header injection.
  const safeFromName =
    inviterName
      .replace(/[\r\n<>"]/g, "")
      .trim()
      .slice(0, 80) || "Relay";
  const fromHeader = `${safeFromName} <${fromEmail}>`;

  const greeting = inviteeName ? `Hi ${escapeHtml(inviteeName)},` : "Hi there,";
  const safeWorkspace = escapeHtml(workspaceName);
  const safeInviter = escapeHtml(inviterName);
  const safeRole = escapeHtml(roleLabel);
  const safeUrl = escapeHtml(inviteUrl);
  const safeExpires = escapeHtml(expiresDate);

  const subject = `Join me on ${workspaceName}`;
  const text = [
    inviteeName ? `Hi ${inviteeName},` : "Hi there,",
    "",
    `I'd like to invite you to join ${workspaceName} as a ${roleLabel} so we can handle messages together.`,
    "",
    `You can accept the invite here: ${inviteUrl}`,
    "",
    `The link expires ${expiresDate}. If this wasn't meant for you, you can ignore this email.`,
    "",
    "Best,",
    inviterName,
    "",
    "---",
    "Powered by Gomelon (https://gomelon.shop)",
  ].join("\n");

  const html = wrapCardlessEmail(
    subject,
    `<p style="margin:0 0 28px 0;font-size:15px;font-weight:700;letter-spacing:-0.01em;color:#111827;">${safeWorkspace}</p>

      <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#374151;">${greeting}</p>

      <p style="margin:0 0 24px 0;font-size:15px;line-height:1.6;color:#374151;">
        I'd like to invite you to join <strong style="color:#111827;font-weight:600;">${safeWorkspace}</strong> as a <strong style="color:#111827;font-weight:600;">${safeRole}</strong> so we can handle messages together.
      </p>

      <p style="margin:0 0 28px 0;">
        <a href="${safeUrl}" style="display:inline-block;padding:12px 22px;background-color:#111827;color:#ffffff;text-decoration:none;border-radius:6px;font-size:14px;font-weight:600;">Accept invitation</a>
      </p>

      <p style="margin:0 0 14px 0;font-size:13px;line-height:1.55;color:#6b7280;">
        Or open this link in your browser:<br />
        <a href="${safeUrl}" style="color:#111827;text-decoration:underline;word-break:break-all;">${safeUrl}</a>
      </p>

      <p style="margin:0 0 24px 0;font-size:13px;line-height:1.55;color:#6b7280;">
        This link expires ${safeExpires}. If this wasn't meant for you, you can ignore this email.
      </p>

      <p style="margin:0 0 32px 0;font-size:15px;line-height:1.6;color:#374151;">
        Best,<br />
        <span style="color:#111827;font-weight:600;">${safeInviter}</span>
      </p>`,
  );

  return sendViaResend({
    apiKey,
    fromHeader,
    to,
    subject,
    html,
    text,
    replyTo,
  });
});
