import { mkdir, readdir } from "node:fs/promises";
import { join } from "node:path";
import { isUuid } from "./signing.ts";
import { WhatsAppSession, type SessionDeps } from "./session.ts";

type ManagerDeps = Omit<SessionDeps, "emit" | "log"> & {
  emit: (userId: string, event: "status" | "messages" | "conversations", payload: unknown) => void;
  log: (message: string) => void;
};

/** Keeps exactly one WhatsApp session per app user. */
export class SessionManager {
  private readonly sessions = new Map<string, WhatsAppSession>();

  constructor(private readonly deps: ManagerDeps) {}

  get(userId: string): WhatsAppSession {
    if (!isUuid(userId)) throw new Error("Invalid user id");
    let session = this.sessions.get(userId);
    if (!session) {
      session = new WhatsAppSession(userId, {
        app: this.deps.app,
        dataDir: this.deps.dataDir,
        encryptionKey: this.deps.encryptionKey,
        emit: (event, payload) => this.deps.emit(userId, event, payload),
        // User ids are shortened in logs; message contents and credentials are never logged.
        log: (message) => this.deps.log(`[${userId.slice(0, 8)}] ${message}`),
      });
      this.sessions.set(userId, session);
    }
    return session;
  }

  /** Brings saved links back after a restart, without asking anyone to scan again. */
  async restoreAll(): Promise<void> {
    const root = join(this.deps.dataDir, "sessions");
    await mkdir(root, { recursive: true });
    const entries = await readdir(root, { withFileTypes: true });
    const userIds = entries
      .filter((entry) => entry.isDirectory() && isUuid(entry.name))
      .map((entry) => entry.name);
    await Promise.all(
      userIds.map((userId) =>
        this.get(userId)
          .restore()
          .catch((error: unknown) =>
            this.deps.log(
              `restore failed: ${error instanceof Error ? error.message : "unknown error"}`,
            ),
          ),
      ),
    );
    this.deps.log(`restored ${userIds.length} saved link(s)`);
  }

  async pauseAll(): Promise<void> {
    await Promise.all([...this.sessions.values()].map((session) => session.pause()));
  }
}
