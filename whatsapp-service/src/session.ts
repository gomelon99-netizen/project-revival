import { join } from "node:path";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { Boom } from "@hapi/boom";
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  isJidGroup,
  isLidUser,
  jidNormalizedUser,
  makeCacheableSignalKeyStore,
  type ConnectionState,
  type Contact,
  type WAMessage,
  type WASocket,
} from "baileys";
import pino from "pino";
import type { AppClient, ConnectionStatus, IngestContact, IngestEvent } from "./app-client.ts";
import { deleteAuthState, deriveUserKey, openEncryptedAuthState } from "./encrypted-auth-state.ts";
import { deliveryStatus, toIngestMessage } from "./message-mapper.ts";
import { jidToPhone, normalizePhoneNumber } from "./phone.ts";

// The WhatsApp library logs key material at debug levels, so its logger stays silent.
const silentLogger = pino({ level: "silent" });
const runFile = promisify(execFile);

async function convertVoiceNote(
  data: Buffer,
  mimeType: string,
): Promise<{ data: Buffer; mimeType: string }> {
  if (mimeType.toLowerCase().includes("ogg")) return { data, mimeType: "audio/ogg; codecs=opus" };
  const folder = await mkdtemp(join(tmpdir(), "relay-voice-"));
  const input = join(folder, "input.webm");
  const output = join(folder, "output.ogg");
  try {
    await writeFile(input, data);
    await runFile("ffmpeg", ["-y", "-i", input, "-vn", "-c:a", "libopus", "-b:a", "32k", output], {
      timeout: 30_000,
    });
    return { data: await readFile(output), mimeType: "audio/ogg; codecs=opus" };
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

export interface SessionSnapshot {
  status: ConnectionStatus;
  phoneNumber: string | null;
  qr: string | null;
  detail: string | null;
  lastConnectedAt: string | null;
}

export class SessionError extends Error {
  constructor(
    readonly code: "not_connected" | "send_failed" | "not_on_whatsapp",
    message: string,
  ) {
    super(message);
  }
}

export interface SessionDeps {
  app: AppClient;
  dataDir: string;
  encryptionKey: Buffer;
  /** Pushes a live update to this user's open dashboards. */
  emit: (event: "status" | "messages" | "conversations", payload: unknown) => void;
  log: (message: string) => void;
}

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "unknown error";
}

/** One user's link to WhatsApp. Sessions never share credentials, keys or folders. */
export class WhatsAppSession {
  private socket: WASocket | null = null;
  private status: ConnectionStatus = "not_connected";
  private phoneNumber: string | null = null;
  private qr: string | null = null;
  private detail: string | null = null;
  private lastConnectedAt: string | null = null;
  private starting: Promise<void> | null = null;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private retries = 0;
  /** Bumped whenever a socket is replaced, so late events from an old socket are ignored. */
  private generation = 0;
  private outbox: Promise<void> = Promise.resolve();
  private readonly described = new Set<string>();
  private readonly folder: string;
  private readonly key: Buffer;

  constructor(
    readonly userId: string,
    private readonly deps: SessionDeps,
  ) {
    this.folder = join(deps.dataDir, "sessions", userId);
    this.key = deriveUserKey(deps.encryptionKey, userId);
  }

  snapshot(): SessionSnapshot {
    return {
      status: this.status,
      phoneNumber: this.phoneNumber,
      qr: this.qr,
      detail: this.detail,
      lastConnectedAt: this.lastConnectedAt,
    };
  }

  /** Starts linking, or resumes a saved link. Safe to call repeatedly. */
  async start(): Promise<void> {
    if (this.socket) return;
    this.starting ??= this.open().finally(() => {
      this.starting = null;
    });
    await this.starting;
  }

  /** Resumes a saved link after a restart; leftovers from an unfinished pairing are removed. */
  async restore(): Promise<void> {
    const auth = await openEncryptedAuthState(this.folder, this.key);
    if (!auth.isLinked()) {
      await deleteAuthState(this.folder);
      return;
    }
    await this.start();
  }

  private async open(): Promise<void> {
    this.clearReconnectTimer();
    try {
      const auth = await openEncryptedAuthState(this.folder, this.key);
      if (this.status !== "reconnecting") {
        this.setStatus(auth.isLinked() ? "connecting" : "initializing");
      }

      let version: [number, number, number] | undefined;
      try {
        version = (await fetchLatestBaileysVersion()).version;
      } catch {
        // Fall back to the version bundled with the library.
      }

      this.generation += 1;
      const generation = this.generation;
      const socket = makeWASocket({
        auth: { creds: auth.creds, keys: makeCacheableSignalKeyStore(auth.keys, silentLogger) },
        logger: silentLogger,
        browser: Browsers.ubuntu("Relay"),
        // Keeps notifications arriving on the phone as usual.
        markOnlineOnConnect: false,
        syncFullHistory: false,
        ...(version ? { version } : {}),
      });
      this.socket = socket;

      const run = (label: string, task: () => Promise<void>) => {
        if (generation !== this.generation) return;
        task().catch((error: unknown) => this.deps.log(`${label} failed: ${errorText(error)}`));
      };

      socket.ev.on("creds.update", () => run("saving credentials", () => auth.saveCreds()));
      socket.ev.on("connection.update", (update) =>
        run("connection update", () => this.onConnectionUpdate(update, auth.isLinked())),
      );
      socket.ev.on("messages.upsert", ({ messages, type }) =>
        run("incoming messages", () => this.ingestMessages(messages, type === "notify")),
      );
      socket.ev.on("messaging-history.set", ({ contacts, messages }) =>
        run("history", async () => {
          this.ingestContacts(contacts);
          await this.ingestMessages(messages, false);
        }),
      );
      socket.ev.on("messages.update", (updates) =>
        run("delivery updates", async () => {
          const statuses = updates.flatMap((update) => {
            const status = deliveryStatus(update.update.status);
            return update.key.id && status ? [{ id: update.key.id, status }] : [];
          });
          for (const batch of chunk(statuses, 500)) {
            this.enqueue([{ type: "statuses", updates: batch }], () =>
              this.deps.emit("messages", {}),
            );
          }
        }),
      );
      socket.ev.on("contacts.upsert", (contacts) =>
        run("contacts", async () => this.ingestContacts(contacts)),
      );
      socket.ev.on("contacts.update", (contacts) =>
        run("contacts", async () => this.ingestContacts(contacts)),
      );
      const onGroups = (groups: { id?: string; subject?: string }[]) =>
        run("groups", async () => {
          const named = groups.flatMap((group) =>
            group.id && group.subject ? [{ jid: group.id, name: group.subject.slice(0, 120) }] : [],
          );
          this.sendContacts(named);
        });
      socket.ev.on("groups.upsert", onGroups);
      socket.ev.on("groups.update", onGroups);
    } catch (error) {
      this.socket = null;
      this.deps.log(`could not start session: ${errorText(error)}`);
      this.setStatus("disconnected", "The WhatsApp link could not be started. Please try again.");
    }
  }

  private async onConnectionUpdate(
    update: Partial<ConnectionState>,
    wasLinked: boolean,
  ): Promise<void> {
    if (update.qr) {
      this.qr = update.qr;
      this.setStatus("waiting_qr");
    }

    if (update.connection === "open") {
      this.retries = 0;
      this.phoneNumber = jidToPhone(this.socket?.user?.id);
      this.lastConnectedAt = new Date().toISOString();
      this.setStatus("connected");
      return;
    }

    if (update.connection !== "close") return;

    const error = update.lastDisconnect?.error;
    const code = error instanceof Boom ? error.output.statusCode : undefined;
    this.socket = null;
    this.generation += 1;

    if (code === DisconnectReason.restartRequired) {
      // WhatsApp asks for one restart right after the QR code is scanned.
      this.setStatus("connecting");
      await this.start();
      return;
    }
    if (
      code === DisconnectReason.loggedOut ||
      code === DisconnectReason.badSession ||
      code === DisconnectReason.forbidden ||
      code === DisconnectReason.multideviceMismatch
    ) {
      await deleteAuthState(this.folder);
      this.phoneNumber = null;
      this.setStatus(
        "auth_expired",
        code === DisconnectReason.forbidden
          ? "WhatsApp refused this link. Check the account on your phone, then connect again."
          : "This device was unlinked from WhatsApp. Scan a new QR code to reconnect.",
      );
      return;
    }
    if (code === DisconnectReason.connectionReplaced) {
      this.setStatus(
        "disconnected",
        "This link was opened somewhere else. Connect again to use it here.",
      );
      return;
    }
    if (!wasLinked) {
      // Nobody scanned the code in time; do not keep generating codes forever.
      await deleteAuthState(this.folder);
      this.setStatus(
        "not_connected",
        "The QR code expired before it was scanned. Connect again for a new one.",
      );
      return;
    }

    this.retries += 1;
    const delay = Math.min(30_000, 1_000 * 2 ** Math.min(this.retries - 1, 5));
    this.setStatus("reconnecting", "Connection to WhatsApp dropped. Trying again…");
    this.reconnectTimer = setTimeout(() => {
      this.start().catch((startError: unknown) =>
        this.deps.log(`reconnect failed: ${errorText(startError)}`),
      );
    }, delay);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  private setStatus(status: ConnectionStatus, detail: string | null = null): void {
    const changed = status !== this.status || detail !== this.detail;
    this.status = status;
    this.detail = detail;
    if (status !== "waiting_qr") this.qr = null;
    this.deps.emit("status", this.snapshot());
    if (changed) {
      this.enqueue([{ type: "session", status, phoneNumber: this.phoneNumber, detail }]);
    }
  }

  /** Events reach the app in the order they happened. */
  private enqueue(events: IngestEvent[], afterSaved?: () => void): void {
    this.outbox = this.outbox
      .then(() => this.deps.app.post(this.userId, events))
      .then(() => afterSaved?.())
      .catch((error: unknown) => this.deps.log(`saving events failed: ${errorText(error)}`));
  }

  private readonly resolveLid = async (lid: string): Promise<string | null> => {
    try {
      return (await this.socket?.signalRepository.lidMapping.getPNForLID(lid)) ?? null;
    } catch {
      return null;
    }
  };

  private ownJid(): string | null {
    const id = this.socket?.user?.id;
    return id ? jidNormalizedUser(id) : null;
  }

  private async ingestMessages(messages: WAMessage[], live: boolean): Promise<void> {
    const ownJid = this.ownJid();
    const mapped = (
      await Promise.all(
        messages.map((message) => toIngestMessage(message, ownJid, this.resolveLid)),
      )
    ).flatMap((message) => (message ? [message] : []));
    if (mapped.length === 0) return;

    for (const batch of chunk(mapped, 200)) {
      this.enqueue([{ type: "messages", countUnread: live, messages: batch }], () =>
        this.deps.emit("messages", { jids: [...new Set(batch.map((message) => message.jid))] }),
      );
    }
    if (live) {
      for (const jid of new Set(mapped.map((message) => message.jid))) {
        void this.describeChat(jid);
      }
    }
  }

  private ingestContacts(contacts: Partial<Contact>[]): void {
    const named = contacts.flatMap((contact) => {
      const name = contact.name ?? contact.verifiedName;
      const id =
        contact.id && isLidUser(contact.id) && contact.phoneNumber
          ? contact.phoneNumber
          : contact.id;
      if (!id || !name) return [];
      const jid = jidNormalizedUser(id);
      return /@(s\.whatsapp\.net|lid)$/.test(jid) ? [{ jid, name: name.slice(0, 120) }] : [];
    });
    this.sendContacts(named);
  }

  private sendContacts(contacts: IngestContact[]): void {
    for (const batch of chunk(contacts, 500)) {
      this.enqueue([{ type: "contacts", contacts: batch }], () =>
        this.deps.emit("conversations", {}),
      );
    }
  }

  /** Looks up a chat's group name and picture once per run. */
  private async describeChat(jid: string): Promise<void> {
    const socket = this.socket;
    if (!socket || this.described.has(jid)) return;
    this.described.add(jid);
    const contact: IngestContact = { jid };
    if (isJidGroup(jid)) {
      try {
        contact.name = (await socket.groupMetadata(jid)).subject.slice(0, 120);
      } catch {
        // The group name stays unknown until WhatsApp sends it.
      }
    }
    try {
      const url = await socket.profilePictureUrl(jid, "preview");
      if (url) contact.profilePictureUrl = url;
    } catch {
      // No picture, or the contact hides it.
    }
    if (contact.name || contact.profilePictureUrl) this.sendContacts([contact]);
  }

  async refreshContact(jid: string): Promise<void> {
    this.described.delete(jid);
    await this.describeChat(jid);
  }

  private connectedSocket(): WASocket {
    if (!this.socket || this.status !== "connected") {
      throw new SessionError("not_connected", "WhatsApp is not connected right now.");
    }
    return this.socket;
  }

  async sendText(jid: string, text: string): Promise<{ id: string; timestamp: number }> {
    const socket = this.connectedSocket();
    let sent: WAMessage | undefined;
    try {
      sent = await socket.sendMessage(jid, { text });
    } catch (error) {
      this.deps.log(`send failed: ${errorText(error)}`);
      throw new SessionError(
        "send_failed",
        "WhatsApp did not accept the message. Please try again.",
      );
    }
    const id = sent?.key.id;
    if (!sent || !id) {
      throw new SessionError(
        "send_failed",
        "WhatsApp did not accept the message. Please try again.",
      );
    }
    const mapped = await toIngestMessage(sent, this.ownJid(), this.resolveLid);
    const timestamp = mapped?.timestamp ?? Math.floor(Date.now() / 1000);
    try {
      await this.deps.app.post(this.userId, [
        {
          type: "messages",
          countUnread: false,
          messages: [
            {
              // Filed under the address the user wrote to, so it lands in the open conversation.
              jid,
              id,
              fromMe: true,
              senderJid: this.ownJid(),
              type: "text",
              content: text,
              timestamp,
              status: mapped?.status === "pending" ? "sent" : (mapped?.status ?? "sent"),
              contactName: null,
            },
          ],
        },
      ]);
    } catch (error) {
      // The message is on its way; WhatsApp echoes it back and it is saved then.
      this.deps.log(`recording sent message failed: ${errorText(error)}`);
    }
    this.deps.emit("messages", { jids: [jid] });
    return { id, timestamp };
  }

  async sendMedia(
    jid: string,
    input: {
      type: "image" | "audio" | "document";
      data: string;
      mimeType: string;
      fileName?: string;
      caption?: string;
    },
  ): Promise<{ id: string; timestamp: number }> {
    const socket = this.connectedSocket();
    let buffer: Buffer<ArrayBufferLike> = Buffer.from(input.data, "base64");
    let mimeType = input.mimeType;
    if (input.type === "audio") {
      try {
        const converted = await convertVoiceNote(buffer, mimeType);
        buffer = converted.data;
        mimeType = converted.mimeType;
      } catch (error) {
        this.deps.log(`voice note conversion failed: ${errorText(error)}`);
        throw new SessionError(
          "send_failed",
          "The voice note could not be converted for WhatsApp. Please try again.",
        );
      }
    }
    const content =
      input.type === "image"
        ? { image: buffer, mimetype: mimeType, caption: input.caption?.slice(0, 1024) }
        : input.type === "audio"
          ? { audio: buffer, mimetype: mimeType, ptt: true }
          : {
              document: buffer,
              mimetype: mimeType,
              fileName: (input.fileName || "document").slice(0, 180),
              caption: input.caption?.slice(0, 1024),
            };
    let sent: WAMessage | undefined;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      sent = await socket.sendMessage(jid, content as any);
    } catch (error) {
      this.deps.log(`media send failed: ${errorText(error)}`);
      throw new SessionError(
        "send_failed",
        "WhatsApp did not accept the media message. Please try again.",
      );
    }
    const id = sent?.key.id;
    if (!sent || !id)
      throw new SessionError(
        "send_failed",
        "WhatsApp did not accept the media message. Please try again.",
      );
    const mapped = await toIngestMessage(sent, this.ownJid(), this.resolveLid);
    const timestamp = mapped?.timestamp ?? Math.floor(Date.now() / 1000);
    try {
      await this.deps.app.post(this.userId, [
        {
          type: "messages",
          countUnread: false,
          messages: [
            {
              jid,
              id,
              fromMe: true,
              senderJid: this.ownJid(),
              type: input.type,
              content: input.caption?.slice(0, 1024) ?? "",
              media: {
                dataUrl: `data:${mimeType};base64,${buffer.toString("base64")}`,
                mimeType,
                ...(input.fileName ? { fileName: input.fileName } : {}),
              },
              timestamp,
              status: mapped?.status ?? "sent",
              contactName: null,
            },
          ],
        },
      ]);
    } catch (error) {
      this.deps.log(`recording sent media failed: ${errorText(error)}`);
    }
    this.deps.emit("messages", { jids: [jid] });
    return { id, timestamp };
  }

  /** Checks a phone number is on WhatsApp and opens a conversation with it. */
  async startChat(phone: string): Promise<{ jid: string }> {
    const socket = this.connectedSocket();
    const digits = normalizePhoneNumber(phone);
    const [result] = (await socket.onWhatsApp(digits)) ?? [];
    if (!result?.exists) {
      throw new SessionError("not_on_whatsapp", `+${digits} is not on WhatsApp.`);
    }
    const jid = jidNormalizedUser(result.jid);
    await this.deps.app.post(this.userId, [{ type: "contacts", contacts: [{ jid }] }]);
    void this.describeChat(jid);
    return { jid };
  }

  /** Unlinks this device from WhatsApp and destroys its saved credentials. */
  async logout(): Promise<void> {
    this.clearReconnectTimer();
    this.generation += 1;
    const socket = this.socket;
    this.socket = null;
    if (socket) {
      try {
        await socket.logout();
      } catch {
        await socket.end(undefined).catch(() => undefined);
      }
    }
    await deleteAuthState(this.folder);
    this.described.clear();
    this.phoneNumber = null;
    this.retries = 0;
    this.setStatus("not_connected");
  }

  /** Closes the connection but keeps the saved link, for a clean shutdown. */
  async pause(): Promise<void> {
    this.clearReconnectTimer();
    this.generation += 1;
    const socket = this.socket;
    this.socket = null;
    await socket?.end(undefined).catch(() => undefined);
    await this.outbox;
  }
}
