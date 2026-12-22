import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendThroughLinkService, type RelaySendResult } from "../relay-send.server";
import { validateExternalUrl } from "./ssrf.server";
import { PROVIDER_CAPABILITIES } from "./types";

const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

export interface ConnectedNumberRow {
  id: string;
  user_id: string;
  phone_number: string | null;
  connection_status: string;
  status_detail: string | null;
  last_connected_at: string | null;
  created_at: string;
  updated_at: string;
}

export function normalizeRecipientJid(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\d{7,20}@(s\.whatsapp\.net|g\.us)$/.test(trimmed)) return trimmed;
  const digits = trimmed.replace(/[^\d]/g, "");
  if (digits.length < 7 || digits.length > 16) return null;
  return `${digits}@s.whatsapp.net`;
}

export async function getOwnedConnection(
  userId: string,
  phoneNumberId: string,
): Promise<ConnectedNumberRow | null> {
  const { data, error } = await supabaseAdmin
    .from("whatsapp_sessions")
    .select("*")
    .eq("user_id", userId)
    .eq("id", phoneNumberId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as ConnectedNumberRow | null) ?? null;
}

export async function listOwnedConnections(userId: string): Promise<ConnectedNumberRow[]> {
  const { data, error } = await supabaseAdmin
    .from("whatsapp_sessions")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data as ConnectedNumberRow[] | null) ?? [];
}

export function getConnectionCapabilities() {
  return PROVIDER_CAPABILITIES.whatsapp_web;
}

/** Provider-independent text send backed by the existing WhatsApp link service. */
export async function sendProviderText(input: {
  userId: string;
  connection: ConnectedNumberRow;
  jid: string;
  text: string;
}): Promise<RelaySendResult> {
  if (input.connection.connection_status !== "connected") {
    return {
      ok: false,
      status: 409,
      error: `WhatsApp connection is currently "${input.connection.connection_status}". Reconnect the number before sending.`,
    };
  }
  return sendThroughLinkService({ userId: input.userId, jid: input.jid, text: input.text });
}

/** Downloads a validated external media URL (with SSRF guard & byte limit) and returns base64. */
export async function fetchValidatedMedia(
  rawUrl: string,
): Promise<
  | { ok: true; data: string; mimeType: string; fileName: string | undefined }
  | { ok: false; status: number; error: string }
> {
  const check = await validateExternalUrl(rawUrl, { requireHttps: true });
  if (!check.ok) {
    return { ok: false, status: 400, error: check.reason };
  }
  try {
    const res = await fetch(check.url.toString(), {
      redirect: "manual",
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status >= 300 && res.status < 400) {
      return { ok: false, status: 400, error: "Media URL redirects are not allowed." };
    }
    if (!res.ok) {
      return { ok: false, status: 400, error: `Could not download media (HTTP ${res.status}).` };
    }
    const contentLength = Number(res.headers.get("content-length") ?? "0");
    if (contentLength > MAX_MEDIA_BYTES) {
      return { ok: false, status: 413, error: "Media file exceeds the 5 MB limit." };
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_MEDIA_BYTES) {
      return { ok: false, status: 413, error: "Media file must be between 1 byte and 5 MB." };
    }
    const mimeType =
      res.headers.get("content-type")?.split(";")[0]?.trim() || "application/octet-stream";
    const pathName = check.url.pathname.split("/").pop() || undefined;
    return {
      ok: true,
      data: buffer.toString("base64"),
      mimeType,
      fileName: pathName && pathName.includes(".") ? pathName.slice(0, 120) : undefined,
    };
  } catch {
    return { ok: false, status: 400, error: "Failed to fetch media URL." };
  }
}

/** Provider-independent media send backed by the existing WhatsApp link service. */
export async function sendProviderMedia(input: {
  userId: string;
  connection: ConnectedNumberRow;
  jid: string;
  type: "image" | "audio" | "document";
  data: string;
  mimeType: string;
  fileName?: string | undefined;
  caption?: string | undefined;
}): Promise<RelaySendResult> {
  if (input.connection.connection_status !== "connected") {
    return {
      ok: false,
      status: 409,
      error: `WhatsApp connection is currently "${input.connection.connection_status}". Reconnect the number before sending.`,
    };
  }
  return sendThroughLinkService({
    userId: input.userId,
    jid: input.jid,
    type: input.type,
    data: input.data,
    mimeType: input.mimeType,
    fileName: input.fileName,
    caption: input.caption,
  });
}
