import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

const API_KEY_PREFIX_LIVE = "cc_live_";
const API_KEY_PREFIX_TEST = "cc_test_";
const WEBHOOK_SECRET_PREFIX = "whsec_";

export function generateApiKey(environment: "live" | "test" = "live"): {
  rawKey: string;
  keyPrefix: string;
  keyHash: string;
} {
  const prefixBase = environment === "test" ? API_KEY_PREFIX_TEST : API_KEY_PREFIX_LIVE;
  const randomPart = randomBytes(24).toString("base64url");
  const rawKey = `${prefixBase}${randomPart}`;
  const keyPrefix = `${prefixBase}${randomPart.slice(0, 8)}`;
  return { rawKey, keyPrefix, keyHash: hashApiKey(rawKey) };
}

export function hashApiKey(rawKey: string): string {
  return createHash("sha256").update(rawKey).digest("hex");
}

export function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export function generateWebhookSecret(): { rawSecret: string; secretPrefix: string } {
  const body = randomBytes(24).toString("base64url");
  const rawSecret = `${WEBHOOK_SECRET_PREFIX}${body}`;
  return { rawSecret, secretPrefix: `${WEBHOOK_SECRET_PREFIX}${body.slice(0, 6)}` };
}

function deriveEncryptionKey(): Buffer {
  const material =
    process.env["WEBHOOK_ENCRYPTION_KEY"]?.trim() ||
    process.env["WHATSAPP_SERVICE_SECRET"]?.trim() ||
    process.env["SUPABASE_SERVICE_ROLE_KEY"]?.trim();
  if (!material) {
    throw new Error("Server encryption key is not configured.");
  }
  return createHash("sha256").update(`cc-webhook-secret:${material}`).digest();
}

export function encryptSecret(plaintext: string): string {
  const key = deriveEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}.${tag.toString("hex")}.${ciphertext.toString("hex")}`;
}

export function decryptSecret(encoded: string): string {
  const parts = encoded.split(".");
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    throw new Error("Invalid encrypted secret format.");
  }
  const key = deriveEncryptionKey();
  const iv = Buffer.from(parts[0], "hex");
  const tag = Buffer.from(parts[1], "hex");
  const ciphertext = Buffer.from(parts[2], "hex");
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export function signWebhookPayload(input: {
  secret: string;
  timestamp: number;
  body: string;
}): string {
  const mac = createHmac("sha256", input.secret)
    .update(`${input.timestamp}.${input.body}`)
    .digest("hex");
  return `sha256=${mac}`;
}

export function verifyWebhookSignature(input: {
  secret: string;
  timestamp: string;
  signature: string;
  body: string;
  nowMs?: number;
  maxSkewSeconds?: number;
}): boolean {
  if (!/^\d{9,16}$/.test(input.timestamp)) return false;
  const maxSkew = input.maxSkewSeconds ?? 300;
  const nowSec = Math.floor((input.nowMs ?? Date.now()) / 1000);
  const tsNum = Number(input.timestamp);
  if (Math.abs(nowSec - tsNum) > maxSkew) return false;
  const expected = signWebhookPayload({ secret: input.secret, timestamp: tsNum, body: input.body });
  return timingSafeHexEqual(expected, input.signature);
}
