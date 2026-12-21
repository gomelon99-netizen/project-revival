import { signServiceRequest } from "./relay-signing.server";

export type RelaySendResult =
  { ok: true; id: string } | { ok: false; status: number; error: string };

export type RelaySendInput =
  | { userId: string; jid: string; text: string }
  | {
      userId: string;
      jid: string;
      type: "image" | "audio" | "document";
      data: string;
      mimeType: string;
      fileName?: string | undefined;
      caption?: string | undefined;
    };

/**
 * Sends a WhatsApp text or media message for a user through the link service's
 * signed app-only route. One attempt only: a retry could send twice.
 */
export async function sendThroughLinkService(input: RelaySendInput): Promise<RelaySendResult> {
  const url = process.env["WHATSAPP_SERVICE_URL"]?.trim().replace(/\/+$/, "");
  const secret = process.env["WHATSAPP_SERVICE_SECRET"]?.trim();
  if (!url || !secret || !/^https?:\/\//.test(url)) {
    return { ok: false, status: 503, error: "Link service is not set up" };
  }
  const body = JSON.stringify(input);
  const timestamp = Date.now();
  const response = await fetch(`${url}/api/internal/send-message`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-relay-timestamp": String(timestamp),
      "x-relay-signature": signServiceRequest(body, secret, timestamp),
    },
    body,
    signal: AbortSignal.timeout(30_000),
  });
  const text = await response.text();
  if (!response.ok) {
    console.error(`link service send failed [${response.status}]: ${text.slice(0, 300)}`);
    return { ok: false, status: response.status, error: text.slice(0, 300) };
  }
  let id = "";
  try {
    const parsed: unknown = JSON.parse(text);
    id =
      typeof parsed === "object" &&
      parsed !== null &&
      "id" in parsed &&
      typeof parsed.id === "string"
        ? parsed.id
        : "";
  } catch {
    id = "";
  }
  return { ok: true, id };
}
