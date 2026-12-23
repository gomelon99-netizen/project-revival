import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const FEEDBACK_TYPES = ["feedback", "bug", "feature", "other"] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const FEEDBACK_SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type FeedbackSeverity = (typeof FEEDBACK_SEVERITIES)[number];

export interface FeedbackSubmissionItem {
  id: string;
  type: FeedbackType;
  subject: string;
  message: string;
  stepsToReproduce: string | null;
  severity: FeedbackSeverity | null;
  area: string | null;
  rating: number | null;
  status: string;
  createdAt: string;
}

const submitFeedbackSchema = z.object({
  type: z.enum(FEEDBACK_TYPES),
  subject: z
    .string()
    .trim()
    .min(3, "Add a short summary (at least 3 characters).")
    .max(120, "Keep the subject under 120 characters."),
  message: z
    .string()
    .trim()
    .min(10, "Please share a few more details (at least 10 characters).")
    .max(2500, "Keep your message under 2,500 characters."),
  stepsToReproduce: z.string().trim().max(1500).optional(),
  area: z.string().trim().max(80).optional(),
  severity: z.enum(FEEDBACK_SEVERITIES).optional(),
  rating: z.number().int().min(1).max(5).optional(),
  includeContext: z.boolean().optional(),
  context: z
    .object({
      path: z.string().trim().max(300).optional(),
      userAgent: z.string().trim().max(400).optional(),
      viewport: z.string().trim().max(60).optional(),
      timestamp: z.string().trim().max(80).optional(),
    })
    .optional(),
});

const TYPE_LABELS: Record<FeedbackType, string> = {
  feedback: "General feedback",
  bug: "Bug report",
  feature: "Feature request",
  other: "Other",
};

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isMissingTableError(
  error: { code?: string; message?: string } | null | undefined,
): boolean {
  if (!error) return false;
  const code = String(error.code ?? "");
  const msg = String(error.message ?? "").toLowerCase();
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("could not find the table")
  );
}

async function sendFeedbackEmail(params: {
  id: string;
  userId: string;
  userEmail: string;
  type: FeedbackType;
  subject: string;
  message: string;
  stepsToReproduce: string | null;
  area: string | null;
  severity: FeedbackSeverity | null;
  rating: number | null;
  contextInfo: Record<string, string> | null;
}): Promise<{ sent: boolean; error: string | null }> {
  const apiKey = process.env["RESEND_API_KEY"]?.trim();
  const sender = process.env["RESEND_SENDER_EMAIL"]?.trim();
  const recipient = (
    process.env["FEEDBACK_ADMIN_EMAIL"] ??
    process.env["PLATFORM_ADMIN_EMAIL"] ??
    process.env["SANDBOX_ADMIN_EMAIL"] ??
    ""
  ).trim();

  if (!apiKey || !sender || !recipient) {
    return { sent: false, error: "Email delivery is not configured." };
  }

  const label = TYPE_LABELS[params.type];
  const emailSubject = `[Relay ${label}] ${params.subject}`.slice(0, 180);

  const metaRows: Array<[string, string]> = [
    ["Reference", params.id],
    ["Type", label],
    ["From", `${params.userEmail || "Unknown"} (${params.userId})`],
  ];
  if (params.area) metaRows.push(["Area", params.area]);
  if (params.severity) metaRows.push(["Severity", params.severity.toUpperCase()]);
  if (typeof params.rating === "number") metaRows.push(["Rating", `${params.rating} / 5`]);

  const contextRows = params.contextInfo ? Object.entries(params.contextInfo) : [];

  const textLines = [
    `New ${label} from Relay`,
    "",
    ...metaRows.map(([k, v]) => `${k}: ${v}`),
    "",
    "Message:",
    params.message,
  ];
  if (params.stepsToReproduce) {
    textLines.push("", "Steps to reproduce:", params.stepsToReproduce);
  }
  if (contextRows.length > 0) {
    textLines.push("", "Client context:", ...contextRows.map(([k, v]) => `${k}: ${v}`));
  }

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #18181b; max-width: 600px; line-height: 1.5;">
      <h2 style="margin: 0 0 12px; font-size: 18px;">${escapeHtml(label)}: ${escapeHtml(params.subject)}</h2>
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 13px;">
        ${metaRows
          .map(
            ([k, v]) => `
              <tr>
                <td style="padding: 4px 8px 4px 0; color: #71717a; width: 110px; vertical-align: top;">${escapeHtml(k)}</td>
                <td style="padding: 4px 0; color: #18181b;">${escapeHtml(v)}</td>
              </tr>`,
          )
          .join("")}
      </table>
      <div style="padding: 12px 14px; background: #f4f4f5; border-radius: 8px; white-space: pre-wrap; font-size: 14px;">${escapeHtml(params.message)}</div>
      ${
        params.stepsToReproduce
          ? `<h3 style="margin: 16px 0 6px; font-size: 14px;">Steps to reproduce</h3><div style="padding: 12px 14px; background: #f4f4f5; border-radius: 8px; white-space: pre-wrap; font-size: 13px;">${escapeHtml(params.stepsToReproduce)}</div>`
          : ""
      }
      ${
        contextRows.length > 0
          ? `<h3 style="margin: 16px 0 6px; font-size: 13px; color: #71717a;">Client context</h3><pre style="padding: 10px 12px; background: #fafafa; border: 1px solid #e4e4e7; border-radius: 8px; font-size: 12px; overflow-x: auto;">${escapeHtml(contextRows.map(([k, v]) => `${k}: ${v}`).join("\n"))}</pre>`
          : ""
      }
    </div>
  `.trim();

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: sender,
        to: [recipient],
        reply_to: params.userEmail || undefined,
        subject: emailSubject,
        text: textLines.join("\n"),
        html,
      }),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("[Feedback] Resend delivery failed:", res.status, detail.slice(0, 300));
      return { sent: false, error: "Could not deliver feedback email right now." };
    }
    return { sent: true, error: null };
  } catch (err) {
    console.error("[Feedback] Resend network error:", err instanceof Error ? err.message : err);
    return { sent: false, error: "Network error sending feedback email." };
  }
}

export const submitUserFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => submitFeedbackSchema.parse(data))
  .handler(
    async ({
      data,
      context,
    }): Promise<
      | {
          ok: true;
          id: string;
          createdAt: string;
          deliveredBy: "database" | "email" | "database_and_email";
        }
      | { ok: false; error: string }
    > => {
      const { randomUUID } = await import("node:crypto");
      const { getAuthUserEmail, teamDb } = await import("./team/workspace.server");

      const userId = context.userId;
      if (!userId) {
        return { ok: false, error: "Sign in to submit feedback." };
      }

      const userEmail = await getAuthUserEmail(userId, context.claims["email"]);
      const id = randomUUID();
      const createdAt = new Date().toISOString();

      const stepsToReproduce =
        data.type === "bug" && data.stepsToReproduce?.trim() ? data.stepsToReproduce.trim() : null;
      const area = data.area?.trim() ? data.area.trim() : null;
      const severity = data.type === "bug" ? (data.severity ?? "medium") : null;
      const rating =
        data.type === "feedback" && typeof data.rating === "number" ? data.rating : null;

      let contextInfo: Record<string, string> | null = null;
      if (data.includeContext && data.context) {
        const entries: Record<string, string> = {};
        if (data.context.path) entries["path"] = data.context.path;
        if (data.context.viewport) entries["viewport"] = data.context.viewport;
        if (data.context.userAgent) entries["userAgent"] = data.context.userAgent;
        if (data.context.timestamp) entries["timestamp"] = data.context.timestamp;
        if (Object.keys(entries).length > 0) contextInfo = entries;
      }

      let savedToDb = false;
      const dbRes = await teamDb.from("user_feedback").insert({
        id,
        user_id: userId,
        user_email: userEmail,
        type: data.type,
        subject: data.subject,
        message: data.message,
        steps_to_reproduce: stepsToReproduce,
        area,
        severity,
        rating,
        client_context: contextInfo,
        status: "open",
        created_at: createdAt,
      });

      if (!dbRes.error) {
        savedToDb = true;
      } else if (!isMissingTableError(dbRes.error)) {
        console.error("[Feedback] Database insert failed:", dbRes.error.message);
      }

      const emailRes = await sendFeedbackEmail({
        id,
        userId,
        userEmail,
        type: data.type,
        subject: data.subject,
        message: data.message,
        stepsToReproduce,
        area,
        severity,
        rating,
        contextInfo,
      });

      if (!savedToDb && !emailRes.sent) {
        return {
          ok: false,
          error:
            "Feedback couldn't be delivered yet. Ask your administrator to set up the user_feedback table or email delivery (RESEND_API_KEY, RESEND_SENDER_EMAIL, and PLATFORM_ADMIN_EMAIL).",
        };
      }

      return {
        ok: true,
        id,
        createdAt,
        deliveredBy:
          savedToDb && emailRes.sent ? "database_and_email" : savedToDb ? "database" : "email",
      };
    },
  );

const updateFeedbackSchema = z.object({
  id: z.string().uuid("Invalid feedback ID."),
  type: z.enum(FEEDBACK_TYPES),
  subject: z
    .string()
    .trim()
    .min(3, "Add a short summary (at least 3 characters).")
    .max(120, "Keep the subject under 120 characters."),
  message: z
    .string()
    .trim()
    .min(10, "Please share a few more details (at least 10 characters).")
    .max(2500, "Keep your message under 2,500 characters."),
  stepsToReproduce: z.string().trim().max(1500).optional(),
  area: z.string().trim().max(80).optional(),
  severity: z.enum(FEEDBACK_SEVERITIES).optional(),
  rating: z.number().int().min(1).max(5).optional(),
});

export const updateUserFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => updateFeedbackSchema.parse(data))
  .handler(async ({ data, context }): Promise<{ ok: true } | { ok: false; error: string }> => {
    const { teamDb } = await import("./team/workspace.server");

    const stepsToReproduce =
      data.type === "bug" && data.stepsToReproduce?.trim() ? data.stepsToReproduce.trim() : null;
    const area = data.area?.trim() ? data.area.trim() : null;
    const severity = data.type === "bug" ? (data.severity ?? "medium") : null;
    const rating = data.type === "feedback" && typeof data.rating === "number" ? data.rating : null;

    const existing = await teamDb
      .from("user_feedback")
      .select("id, status")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();

    if (existing.error) {
      if (isMissingTableError(existing.error)) {
        return {
          ok: false,
          error: "Run supabase/user_feedback_schema.sql in Supabase first to edit submissions.",
        };
      }
      return { ok: false, error: "Could not load this submission." };
    }
    if (!existing.data) {
      return { ok: false, error: "Submission not found." };
    }
    if (String(existing.data["status"] ?? "") !== "open") {
      return { ok: false, error: "Only open submissions can be edited." };
    }

    const res = await teamDb
      .from("user_feedback")
      .update({
        type: data.type,
        subject: data.subject,
        message: data.message,
        steps_to_reproduce: stepsToReproduce,
        area,
        severity,
        rating,
      })
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .eq("status", "open");

    if (res.error) {
      console.error("[Feedback] Update failed:", res.error.message);
      return { ok: false, error: "Could not save changes right now." };
    }

    return { ok: true };
  });

export const listMyFeedback = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(
    async ({ context }): Promise<{ available: boolean; items: FeedbackSubmissionItem[] }> => {
      const { teamDb } = await import("./team/workspace.server");

      const res = await teamDb
        .from("user_feedback")
        .select(
          "id, type, subject, message, steps_to_reproduce, severity, area, rating, status, created_at",
        )
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(50);

      if (res.error) {
        if (!isMissingTableError(res.error)) {
          console.error("[Feedback] Failed loading history:", res.error.message);
        }
        return { available: false, items: [] };
      }

      const rows = Array.isArray(res.data) ? res.data : [];
      const items: FeedbackSubmissionItem[] = rows.map((row) => {
        const r = row as Record<string, unknown>;
        const rawType = String(r["type"] ?? "feedback");
        const type: FeedbackType = (FEEDBACK_TYPES as readonly string[]).includes(rawType)
          ? (rawType as FeedbackType)
          : "feedback";
        const rawSev = typeof r["severity"] === "string" ? r["severity"] : null;
        const severity: FeedbackSeverity | null =
          rawSev && (FEEDBACK_SEVERITIES as readonly string[]).includes(rawSev)
            ? (rawSev as FeedbackSeverity)
            : null;

        return {
          id: String(r["id"] ?? ""),
          type,
          subject: String(r["subject"] ?? ""),
          message: String(r["message"] ?? ""),
          stepsToReproduce:
            typeof r["steps_to_reproduce"] === "string" ? r["steps_to_reproduce"] : null,
          severity,
          area: typeof r["area"] === "string" ? r["area"] : null,
          rating: typeof r["rating"] === "number" ? r["rating"] : null,
          status: typeof r["status"] === "string" ? r["status"] : "open",
          createdAt: String(r["created_at"] ?? ""),
        };
      });

      return { available: true, items };
    },
  );
