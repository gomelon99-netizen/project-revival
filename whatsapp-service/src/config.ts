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

export function loadConfig(): Config {
  const serviceSecret = required("SERVICE_SECRET");
  if (serviceSecret.length < 32) {
    throw new Error("SERVICE_SECRET must be at least 32 characters long.");
  }
  const keyHex = required("SESSION_ENCRYPTION_KEY");
  if (!/^[0-9a-fA-F]{64}$/.test(keyHex)) {
    throw new Error("SESSION_ENCRYPTION_KEY must be 64 hexadecimal characters (32 bytes).");
  }
  const origins = process.env["ALLOWED_ORIGINS"]?.trim();
  return {
    port: Number(process.env["PORT"] ?? 8787),
    appUrl: required("APP_URL").replace(/\/+$/, ""),
    serviceSecret,
    encryptionKey: Buffer.from(keyHex, "hex"),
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
