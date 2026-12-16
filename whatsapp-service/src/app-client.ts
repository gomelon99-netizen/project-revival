import { signIngest } from "./signing.ts";

export type ConnectionStatus =
  | "not_connected"
  | "initializing"
  | "waiting_qr"
  | "connecting"
  | "connected"
  | "disconnected"
  | "reconnecting"
  | "auth_expired";

export type DeliveryStatus = "failed" | "pending" | "sent" | "delivered" | "read";

export interface IngestMessage {
  jid: string;
  id: string;
  fromMe: boolean;
  senderJid: string | null;
  type: string;
  content: string;
  timestamp: number;
  status: DeliveryStatus;
  contactName: string | null;
  /** Optional compact data URL for media previews. Kept bounded by the bridge. */
  media?: { dataUrl: string; mimeType: string; fileName?: string };
}

export interface IngestContact {
  jid: string;
  name?: string;
  profilePictureUrl?: string;
}

export type IngestEvent =
  | { type: "session"; status: ConnectionStatus; phoneNumber: string | null; detail: string | null }
  | { type: "messages"; countUnread: boolean; messages: IngestMessage[] }
  | { type: "statuses"; updates: { id: string; status: DeliveryStatus }[] }
  | { type: "contacts"; contacts: IngestContact[] };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Sends what happened on WhatsApp to the app, which saves it for the right user. */
export class AppClient {
  constructor(
    private readonly appUrl: string,
    private readonly secret: string,
  ) {}

  async post(userId: string, events: IngestEvent[]): Promise<void> {
    if (events.length === 0) return;
    const body = JSON.stringify({ userId, events });
    let lastError = "unknown error";
    for (let attempt = 0; attempt < 4; attempt += 1) {
      if (attempt > 0) await sleep(500 * 2 ** attempt);
      const timestamp = Date.now();
      try {
        const response = await fetch(`${this.appUrl}/api/public/whatsapp/ingest`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-relay-timestamp": String(timestamp),
            "x-relay-signature": signIngest(body, this.secret, timestamp),
          },
          body,
          signal: AbortSignal.timeout(20_000),
        });
        if (response.ok) return;
        lastError = `app answered ${response.status}`;
        // A rejected signature or malformed batch will not succeed on retry.
        if (response.status >= 400 && response.status < 500 && response.status !== 429) break;
      } catch (error) {
        lastError = error instanceof Error ? error.message : "request failed";
      }
    }
    throw new Error(`Could not deliver events to the app: ${lastError}`);
  }
}
