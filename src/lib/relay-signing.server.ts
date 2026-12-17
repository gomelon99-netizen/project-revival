import { createHmac, timingSafeEqual } from "node:crypto";

/** How long a signed-in user's access ticket for the WhatsApp link service stays valid. */
export const TICKET_TTL_MS = 60 * 60 * 1000;
/** Data from the link service is refused when its timestamp is further than this from now. */
export const INGEST_MAX_SKEW_MS = 5 * 60 * 1000;

function hmac(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

/** A short-lived proof of identity the link service can check without calling back. */
export function createTicket(
  userId: string,
  secret: string,
  now: number,
): { ticket: string; expiresAt: number } {
  const expiresAt = now + TICKET_TTL_MS;
  return {
    ticket: `${userId}.${expiresAt}.${hmac(secret, `ticket:${userId}.${expiresAt}`)}`,
    expiresAt,
  };
}

export function verifyIngestSignature(input: {
  body: string;
  timestamp: string;
  signature: string;
  secret: string;
  now: number;
}): boolean {
  if (!/^\d{10,16}$/.test(input.timestamp)) return false;
  if (Math.abs(input.now - Number(input.timestamp)) > INGEST_MAX_SKEW_MS) return false;
  const expected = Buffer.from(hmac(input.secret, `ingest:${input.timestamp}.${input.body}`));
  const given = Buffer.from(input.signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Signs a request the app's server makes to the link service on a user's behalf (no user ticket). */
export function signServiceRequest(body: string, secret: string, timestamp: number): string {
  return hmac(secret, `app:${timestamp}.${body}`);
}
