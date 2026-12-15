import { createHash } from "node:crypto";

export interface Config {
  port: number;
  appUrl: string;
  serviceSecret: string;
  encryptionKey: Buffer;
  dataDir: string;
  allowedOrigins: string[] | "*";
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required setting ${name}. See whatsapp-service/README.md.`);
  }
  return value;
}

/**
 * 64 hexadecimal characters are used as the key itself. Any other value of at
 * least 32 characters is turned into a key with SHA-256, so a value from any
 * password generator works.
 */
export function parseEncryptionKey(value: string): Buffer {
  if (/^[0-9a-fA-F]{64}$/.test(value)) return Buffer.from(value, "hex");
  if (value.length < 32) {
    throw new Error("SESSION_ENCRYPTION_KEY must be at least 32 characters long.");
  }
  return createHash("sha256").update(value, "utf8").digest();
}

export function loadConfig(): Config {
  const serviceSecret = required("SERVICE_SECRET");
  if (serviceSecret.length < 32) {
    throw new Error("SERVICE_SECRET must be at least 32 characters long.");
  }
  const encryptionKey = parseEncryptionKey(required("SESSION_ENCRYPTION_KEY").trim());
  const origins = process.env["ALLOWED_ORIGINS"]?.trim();
  return {
    port: Number(process.env["PORT"] ?? 8787),
    appUrl: required("APP_URL").replace(/\/+$/, ""),
    serviceSecret,
    encryptionKey,
    dataDir: process.env["DATA_DIR"] ?? "/data",
    allowedOrigins:
      !origins || origins === "*"
        ? "*"
        : origins
            .split(",")
            .map((origin) => origin.trim())
            .filter((origin) => origin.length > 0),
  };
}
