import { createServer } from "node:http";
import express, { type Request, type RequestHandler } from "express";
import { Server } from "socket.io";
import { AppClient } from "./app-client.ts";
import { loadConfig } from "./config.ts";
import { isSendableJid, PhoneNumberError } from "./phone.ts";
import { RateLimiter } from "./rate-limit.ts";
import { SessionError } from "./session.ts";
import { SessionManager } from "./session-manager.ts";
import { isUuid, verifyAppRequest, verifyTicket } from "./signing.ts";

const config = loadConfig();
const log = (message: string) => console.log(`${new Date().toISOString()} ${message}`);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: config.allowedOrigins === "*" ? true : config.allowedOrigins },
});

const sessions = new SessionManager({
  app: new AppClient(config.appUrl, config.serviceSecret),
  dataDir: config.dataDir,
  encryptionKey: config.encryptionKey,
  emit: (userId, event, payload) => io.to(`user:${userId}`).emit(event, payload),
  log,
});

// 20 messages a minute per person: plenty for a conversation, useless for bulk sending.
const sendLimiter = new RateLimiter(20, 60_000);
// Messages the app sends for a user who is away (AI replies and nudges) get a tighter limit.
const appSendLimiter = new RateLimiter(10, 60_000);
const lookupLimiter = new RateLimiter(10, 60_000);
const connectLimiter = new RateLimiter(6, 60_000);

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function userFromHeader(header: string | undefined): string | null {
  if (!header?.startsWith("Bearer ")) return null;
  return verifyTicket(header.slice("Bearer ".length), config.serviceSecret);
}

function field(body: unknown, key: string): unknown {
  if (typeof body !== "object" || body === null) return undefined;
  return new Map<string, unknown>(Object.entries(body)).get(key);
}

/** Every route runs as the signed-in user named by the access ticket, and only as them. */
function route(handler: (userId: string, req: Request) => Promise<unknown>): RequestHandler {
  return (req, res) => {
    const userId = userFromHeader(req.header("authorization"));
    if (!userId) {
      res.status(401).json({
        error: "unauthorized",
        message: "Your session has expired. Please sign in again.",
      });
      return;
    }
    handler(userId, req)
      .then((body) => res.json(body ?? { ok: true }))
      .catch((error: unknown) => {
        if (error instanceof HttpError) {
          res.status(error.status).json({ error: error.code, message: error.message });
        } else if (error instanceof SessionError) {
          res
            .status(error.code === "send_failed" ? 502 : 409)
            .json({ error: error.code, message: error.message });
        } else if (error instanceof PhoneNumberError) {
          res.status(400).json({ error: "invalid_phone", message: error.message });
        } else {
          log(`request failed: ${error instanceof Error ? error.message : "unknown error"}`);
          res
            .status(500)
            .json({ error: "server_error", message: "Something went wrong. Please try again." });
        }
      });
  };
}

app.disable("x-powered-by");
app.use((req, res, next) => {
  const origin = req.header("origin");
  if (origin && (config.allowedOrigins === "*" || config.allowedOrigins.includes(origin))) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Headers", "authorization, content-type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Max-Age", "600");
  }
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  next();
});
// Called only by the app's server, for messages it sends on a user's behalf (AI replies and nudges).
// It carries no user ticket, so the whole body must be signed with the shared key.
app.post("/api/internal/send-message", express.text({ type: "*/*", limit: "12mb" }), (req, res) => {
  const raw: unknown = req.body;
  const body = typeof raw === "string" ? raw : "";
  const genuine = verifyAppRequest({
    body,
    timestamp: req.header("x-relay-timestamp") ?? "",
    signature: req.header("x-relay-signature") ?? "",
    secret: config.serviceSecret,
  });
  if (!genuine) {
    res.status(401).json({ error: "unauthorized", message: "Invalid signature." });
    return;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    parsed = null;
  }
  const userId = field(parsed, "userId");
  const jid = field(parsed, "jid");
  const text = field(parsed, "text");
  const mediaType = field(parsed, "type");
  const data = field(parsed, "data");
  const mimeType = field(parsed, "mimeType");
  const fileName = field(parsed, "fileName");
  const caption = field(parsed, "caption");
  const isMedia = mediaType === "image" || mediaType === "audio" || mediaType === "document";
  if (
    typeof userId !== "string" ||
    !isUuid(userId) ||
    typeof jid !== "string" ||
    !isSendableJid(jid) ||
    (!isMedia && (typeof text !== "string" || text.trim().length === 0 || text.length > 4096)) ||
    (isMedia &&
      (typeof data !== "string" || data.length > 8_000_000 || typeof mimeType !== "string"))
  ) {
    res.status(400).json({ error: "invalid_request", message: "Invalid message." });
    return;
  }
  if (!appSendLimiter.allow(userId)) {
    res
      .status(429)
      .json({ error: "rate_limited", message: "Too many automatic messages. Try again shortly." });
    return;
  }
  Promise.resolve()
    .then(() =>
      isMedia
        ? sessions.get(userId).sendMedia(jid, {
            type: mediaType as "image" | "audio" | "document",
            data: data as string,
            mimeType: mimeType as string,
            fileName: typeof fileName === "string" ? fileName : undefined,
            caption: typeof caption === "string" ? caption : undefined,
          })
        : sessions.get(userId).sendText(jid, text as string),
    )
    .then((sent) => res.json(sent))
    .catch((error: unknown) => {
      if (error instanceof SessionError) {
        res
          .status(error.code === "send_failed" ? 502 : 409)
          .json({ error: error.code, message: error.message });
      } else {
        log(`automatic send failed: ${error instanceof Error ? error.message : "unknown error"}`);
        res.status(500).json({ error: "server_error", message: "Something went wrong." });
      }
    });
});

// Text messages are small, but media is sent as bounded base64 JSON from the dashboard.
app.use(express.json({ limit: "12mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.post(
  "/api/whatsapp/connect",
  route(async (userId) => {
    if (!connectLimiter.allow(userId)) {
      throw new HttpError(429, "rate_limited", "Too many attempts. Wait a minute and try again.");
    }
    const session = sessions.get(userId);
    await session.start();
    return session.snapshot();
  }),
);

app.get(
  "/api/whatsapp/status",
  route(async (userId) => sessions.get(userId).snapshot()),
);

app.get(
  "/api/whatsapp/connection-info",
  route(async (userId) => {
    const { status, phoneNumber, lastConnectedAt } = sessions.get(userId).snapshot();
    return { status, phoneNumber, lastConnectedAt };
  }),
);

app.post(
  "/api/whatsapp/send-message",
  route(async (userId, req) => {
    const jid = field(req.body, "jid");
    const text = field(req.body, "text");
    const type = field(req.body, "type");
    const data = field(req.body, "data");
    const mimeType = field(req.body, "mimeType");
    const fileName = field(req.body, "fileName");
    const caption = field(req.body, "caption");
    if (typeof jid !== "string" || !isSendableJid(jid))
      throw new HttpError(400, "invalid_recipient", "That conversation can't receive messages.");
    if (!sendLimiter.allow(userId))
      throw new HttpError(
        429,
        "rate_limited",
        "You're sending messages too quickly. Wait a moment and try again.",
      );
    if (type === "image" || type === "audio" || type === "document") {
      if (typeof data !== "string" || data.length > 8_000_000 || typeof mimeType !== "string")
        throw new HttpError(400, "invalid_media", "That media file is too large or unsupported.");
      return sessions.get(userId).sendMedia(jid, {
        type,
        data,
        mimeType,
        fileName: typeof fileName === "string" ? fileName : undefined,
        caption: typeof caption === "string" ? caption : undefined,
      });
    }
    if (typeof text !== "string" || text.trim().length === 0 || text.length > 4096)
      throw new HttpError(
        400,
        "invalid_message",
        "Messages must be between 1 and 4096 characters.",
      );
    return sessions.get(userId).sendText(jid, text);
  }),
);

app.post(
  "/api/whatsapp/start-chat",
  route(async (userId, req) => {
    const phone = field(req.body, "phone");
    if (typeof phone !== "string" || phone.length > 40) {
      throw new HttpError(400, "invalid_phone", "Enter a phone number with its country code.");
    }
    if (!lookupLimiter.allow(userId)) {
      throw new HttpError(429, "rate_limited", "Too many lookups. Wait a minute and try again.");
    }
    return sessions.get(userId).startChat(phone);
  }),
);

app.post(
  "/api/whatsapp/refresh-contact",
  route(async (userId, req) => {
    const jid = field(req.body, "jid");
    if (typeof jid !== "string" || !isSendableJid(jid)) {
      throw new HttpError(400, "invalid_recipient", "Unknown conversation.");
    }
    if (!lookupLimiter.allow(`${userId}:contact`)) return { ok: true };
    await sessions.get(userId).refreshContact(jid);
    return { ok: true };
  }),
);

app.post(
  "/api/whatsapp/disconnect",
  route(async (userId) => {
    const session = sessions.get(userId);
    await session.logout();
    return session.snapshot();
  }),
);

function socketUser(token: unknown): string | null {
  return typeof token === "string" ? verifyTicket(token, config.serviceSecret) : null;
}

io.use((socket, next) => {
  if (socketUser(socket.handshake.auth["token"])) next();
  else next(new Error("unauthorized"));
});

io.on("connection", (socket) => {
  const userId = socketUser(socket.handshake.auth["token"]);
  if (!userId) {
    socket.disconnect(true);
    return;
  }
  // Each user only ever joins their own room, so live updates never cross accounts.
  void socket.join(`user:${userId}`);
  socket.emit("status", sessions.get(userId).snapshot());
});

httpServer.listen(config.port, () => {
  log(`WhatsApp link service listening on port ${config.port}`);
  sessions.restoreAll().catch((error: unknown) => {
    log(
      `could not restore saved links: ${error instanceof Error ? error.message : "unknown error"}`,
    );
  });
});

function shutdown(): void {
  log("shutting down");
  sessions
    .pauseAll()
    .catch(() => undefined)
    .finally(() => process.exit(0));
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
