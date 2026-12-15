import { z } from "zod";

export const CONNECTION_STATUSES = [
  "not_connected",
  "initializing",
  "waiting_qr",
  "connecting",
  "connected",
  "disconnected",
  "reconnecting",
  "auth_expired",
] as const;
export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number];

const snapshotSchema = z.object({
  status: z.enum(CONNECTION_STATUSES),
  phoneNumber: z.string().nullable(),
  qr: z.string().nullable(),
  detail: z.string().nullable(),
  lastConnectedAt: z.string().nullable(),
});
export type ConnectionSnapshot = z.infer<typeof snapshotSchema>;

export function parseSnapshot(value: unknown): ConnectionSnapshot | null {
  const parsed = snapshotSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export const STATUS_LABELS: Record<ConnectionStatus, string> = {
  not_connected: "Not connected",
  initializing: "Starting…",
  waiting_qr: "Waiting for QR scan",
  connecting: "Connecting…",
  connected: "Connected",
  disconnected: "Disconnected",
  reconnecting: "Reconnecting…",
  auth_expired: "Link expired",
};

export class RelayError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const errorSchema = z.object({ error: z.string(), message: z.string() });

/** Calls the WhatsApp link service as the signed-in user. */
export async function relayRequest(
  access: { url: string; ticket: string },
  path: string,
  body?: Record<string, string>,
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${access.url}${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${access.ticket}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new RelayError("unreachable", "The WhatsApp link service can't be reached right now.");
  }
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const parsed = errorSchema.safeParse(json);
    throw new RelayError(
      parsed.success ? parsed.data.error : "server_error",
      parsed.success ? parsed.data.message : "Something went wrong. Please try again.",
    );
  }
  return json;
}
