import { supabaseAdmin } from "@/integrations/supabase/client.server";

import { defaultDisplayName } from "./team/types";
import { callEmailEdgeFunction, sanitizeOrigin } from "./team/workspace.server";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function buildWelcomeEmailContent(input: {
  displayName: string;
  businessName?: string | undefined;
  dashboardUrl: string;
}): { subject: string; text: string; html: string } {
  const greetingName = input.displayName.trim();
  const greetingHtml = greetingName ? `Hi ${escapeHtml(greetingName)},` : "Hi there,";
  const greetingText = greetingName ? `Hi ${greetingName},` : "Hi there,";
  const cleanBusiness = input.businessName?.trim() || "";
  const safeBusiness = escapeHtml(cleanBusiness);
  const safeUrl = escapeHtml(input.dashboardUrl);

  const subject = cleanBusiness ? `Welcome to Relay, ${cleanBusiness}` : "Welcome to Relay";

  const text = [
    greetingText,
    "",
    cleanBusiness
      ? `Welcome to Relay! Your workspace for ${cleanBusiness} is ready.`
      : "Welcome to Relay! Your WhatsApp AI agent and shared inbox workspace is ready.",
    "",
    "Here is how to get started whenever you are ready:",
    "1. Open your dashboard to preview your shared WhatsApp inbox.",
    "2. Link your WhatsApp number via QR code or test messages in Developers.",
    "3. Customize your AI agent mode (Copilot, Hybrid, or Autonomous) and business answers in Settings.",
    "",
    `Open your dashboard: ${input.dashboardUrl}`,
    "",
    "---",
    "Powered by Gomelon (https://gomelon.shop)",
  ].join("\n");

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#111827;-webkit-font-smoothing:antialiased;">
    <div style="max-width:520px;margin:0;padding:40px 24px 32px 24px;">
      <p style="margin:0 0 28px 0;font-size:15px;font-weight:700;letter-spacing:-0.01em;color:#111827;">Relay</p>

      <p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;color:#374151;">${greetingHtml}</p>

      <p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;color:#374151;">
        ${
          cleanBusiness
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
      </p>

      <div style="border-top:1px solid #e5e7eb;padding-top:16px;">
        <p style="margin:0;font-size:12px;line-height:1.5;color:#6b7280;">
          Powered by <a href="https://gomelon.shop" target="_blank" rel="noopener noreferrer" style="color:#111827;text-decoration:underline;font-weight:500;">Gomelon</a>
        </p>
      </div>
    </div>
  </body>
</html>`;

  return { subject, text, html };
}

async function sendDirectViaResendIfConfigured(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ attempted: boolean; sent: boolean; error: string | null }> {
  const apiKey = process.env["RESEND_API_KEY"]?.trim();
  const fromEmail = process.env["RESEND_SENDER_EMAIL"]?.trim();
  const replyTo = process.env["RESEND_REPLY_TO"]?.trim() || undefined;
  if (!apiKey || !fromEmail) {
    return { attempted: false, sent: false, error: null };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `Relay <${fromEmail}>`,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
      signal: AbortSignal.timeout(12_000),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { message?: string } | null;
      return {
        attempted: true,
        sent: false,
        error: payload?.message ?? `Resend returned HTTP ${response.status}.`,
      };
    }
    return { attempted: true, sent: true, error: null };
  } catch (err) {
    return {
      attempted: true,
      sent: false,
      error: err instanceof Error ? err.message : "Resend request failed.",
    };
  }
}

export async function maybeSendWelcomeEmail(input: {
  userId: string;
  claimsEmail?: unknown;
  businessName?: string | undefined;
  origin?: string | undefined;
}): Promise<{ sent: boolean; alreadySent: boolean; error: string | null }> {
  const { data: userRes, error: userErr } = await supabaseAdmin.auth.admin.getUserById(
    input.userId,
  );
  if (userErr || !userRes.user) {
    return { sent: false, alreadySent: false, error: userErr?.message ?? "User not found." };
  }

  const user = userRes.user;
  const appMeta = ((user.app_metadata ?? {}) as Record<string, unknown>) || {};
  if (
    typeof appMeta["welcome_email_sent_at"] === "string" &&
    appMeta["welcome_email_sent_at"].trim().length > 0
  ) {
    return { sent: false, alreadySent: true, error: null };
  }

  const rawEmail =
    (typeof user.email === "string" && user.email) ||
    (typeof input.claimsEmail === "string" && input.claimsEmail) ||
    "";
  const to = rawEmail.trim().toLowerCase();
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return { sent: false, alreadySent: false, error: "Valid user email not found." };
  }

  const userMeta = ((user.user_metadata ?? {}) as Record<string, unknown>) || {};
  const metaName =
    (typeof userMeta["full_name"] === "string" && userMeta["full_name"].trim()) ||
    (typeof userMeta["name"] === "string" && userMeta["name"].trim()) ||
    defaultDisplayName(to);

  const cleanBusinessName = input.businessName?.trim() || undefined;
  const dashboardUrl = `${sanitizeOrigin(input.origin)}/inbox`;

  const directContent = buildWelcomeEmailContent({
    displayName: metaName,
    businessName: cleanBusinessName,
    dashboardUrl,
  });

  const directResult = await sendDirectViaResendIfConfigured({
    to,
    ...directContent,
  });

  let sent = directResult.sent;
  let error = directResult.error;

  if (!directResult.sent) {
    const edgeRes = await callEmailEdgeFunction({
      kind: "welcome",
      to,
      displayName: metaName,
      ...(cleanBusinessName ? { businessName: cleanBusinessName } : {}),
      dashboardUrl,
    });
    sent = edgeRes.sent;
    error = edgeRes.error ?? directResult.error;
  }

  if (!sent) {
    if (error) {
      console.warn("[WelcomeEmail] Welcome email not sent:", error);
    }
    return { sent: false, alreadySent: false, error };
  }

  await supabaseAdmin.auth.admin.updateUserById(input.userId, {
    app_metadata: {
      ...appMeta,
      welcome_email_sent_at: new Date().toISOString(),
    },
  });

  return { sent: true, alreadySent: false, error: null };
}
