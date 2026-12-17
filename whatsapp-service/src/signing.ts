import { createHmac, timingSafeEqual } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function hmac(secret: string, payload: string): string {
  return createHmac("sha256", secret).update(payload).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Access tickets are issued by the app to a signed-in user: `<userId>.<expiresAtMs>.<signature>`.
 * Returns the user id when the ticket is genuine and not expired, otherwise null.
 */
export function verifyTicket(
  ticket: string,
  secret: string,
  now: number = Date.now(),
): string | null {
  const parts = ticket.split(".");
  const [userId, expires, signature] = parts;
  if (parts.length !== 3 || !userId || !expires || !signature) return null;
  if (!UUID.test(userId) || !/^\d+$/.test(expires)) return null;
  if (!safeEqual(signature, hmac(secret, `ticket:${userId}.${expires}`))) return null;
  if (Number(expires) <= now) return null;
  return userId;
}

/** Signature the app checks before it accepts data from this service. */
export function signIngest(body: string, secret: string, timestamp: number): string {
  return hmac(secret, `ingest:${timestamp}.${body}`);
}

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** Requests the app itself makes (not a signed-in user) are refused when older than this. */
export const APP_REQUEST_MAX_SKEW_MS = 5 * 60 * 1000;

/**
 * Checks a request the app's server signed with the shared key: `app:<timestampMs>.<body>`.
 * Used for messages the app sends on a user's behalf while they are not at the screen.
 */
export function verifyAppRequest(input: {
  body: string;
  timestamp: string;
  signature: string;
  secret: string;
  now?: number;
}): boolean {
  if (!/^\d{10,16}$/.test(input.timestamp)) return false;
  if (Math.abs((input.now ?? Date.now()) - Number(input.timestamp)) > APP_REQUEST_MAX_SKEW_MS)
    return false;
  return safeEqual(input.signature, hmac(input.secret, `app:${input.timestamp}.${input.body}`));
}
