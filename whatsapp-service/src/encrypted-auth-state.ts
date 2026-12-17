import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  BufferJSON,
  initAuthCreds,
  proto,
  type AuthenticationCreds,
  type SignalDataSet,
  type SignalDataTypeMap,
  type SignalKeyStore,
} from "baileys";

const FORMAT_VERSION = 1;

/** Each user's files are encrypted with their own key, derived from the master key. */
export function deriveUserKey(masterKey: Buffer, userId: string): Buffer {
  return Buffer.from(hkdfSync("sha256", masterKey, Buffer.alloc(0), `relay-session:${userId}`, 32));
}

function encrypt(plaintext: string, key: Buffer): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return Buffer.concat([Buffer.from([FORMAT_VERSION]), iv, cipher.getAuthTag(), body]);
}

function decrypt(data: Buffer, key: Buffer): string {
  if (data[0] !== FORMAT_VERSION) throw new Error("Unknown session file format");
  const decipher = createDecipheriv("aes-256-gcm", key, data.subarray(1, 13));
  decipher.setAuthTag(data.subarray(13, 29));
  return Buffer.concat([decipher.update(data.subarray(29)), decipher.final()]).toString("utf8");
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

export interface EncryptedAuthState {
  creds: AuthenticationCreds;
  keys: SignalKeyStore;
  saveCreds: () => Promise<void>;
  /** True once a phone has been linked with these credentials. */
  isLinked: () => boolean;
}

/**
 * WhatsApp linked-device credentials stored as one AES-256-GCM encrypted file per record.
 * Nothing is ever written in plain text and nothing leaves this service.
 */
export async function openEncryptedAuthState(
  folder: string,
  key: Buffer,
): Promise<EncryptedAuthState> {
  await mkdir(folder, { recursive: true });
  const pending = new Map<string, Promise<void>>();

  const pathFor = (name: string) =>
    join(folder, `${encodeURIComponent(name).replaceAll("*", "%2A")}.enc`);

  // Writes to the same file run one after another so a slow write never overwrites a newer one.
  const enqueue = (name: string, task: () => Promise<void>): Promise<void> => {
    const previous = pending.get(name) ?? Promise.resolve();
    const next = previous.catch(() => undefined).then(task);
    pending.set(name, next);
    void next
      .catch(() => undefined)
      .finally(() => {
        if (pending.get(name) === next) pending.delete(name);
      });
    return next;
  };

  const write = (name: string, value: unknown): Promise<void> =>
    enqueue(name, async () => {
      const path = pathFor(name);
      const temporary = `${path}.${randomBytes(4).toString("hex")}.tmp`;
      await writeFile(temporary, encrypt(JSON.stringify(value, BufferJSON.replacer), key), {
        mode: 0o600,
      });
      await rename(temporary, path);
    });

  const remove = (name: string): Promise<void> =>
    enqueue(name, () => rm(pathFor(name), { force: true }));

  const read = async (name: string) => {
    await pending.get(name)?.catch(() => undefined);
    let raw: Buffer;
    try {
      raw = await readFile(pathFor(name));
    } catch (error) {
      if (isMissingFile(error)) return null;
      throw error;
    }
    return JSON.parse(decrypt(raw, key), BufferJSON.reviver);
  };

  const creds: AuthenticationCreds = (await read("creds")) ?? initAuthCreds();

  const keys: SignalKeyStore = {
    get: async (type, ids) => {
      const found: { [id: string]: SignalDataTypeMap[typeof type] } = {};
      await Promise.all(
        ids.map(async (id) => {
          let value = await read(`${type}-${id}`);
          if (type === "app-state-sync-key" && value) {
            value = proto.Message.AppStateSyncKeyData.fromObject(value);
          }
          if (value !== null && value !== undefined) found[id] = value;
        }),
      );
      return found;
    },
    set: async (data: SignalDataSet) => {
      const tasks: Promise<void>[] = [];
      for (const [type, records] of Object.entries(data)) {
        for (const [id, value] of Object.entries(records)) {
          const name = `${type}-${id}`;
          tasks.push(value ? write(name, value) : remove(name));
        }
      }
      await Promise.all(tasks);
    },
  };

  return {
    creds,
    keys,
    saveCreds: () => write("creds", creds),
    isLinked: () => Boolean(creds.me?.id),
  };
}

export async function deleteAuthState(folder: string): Promise<void> {
  await rm(folder, { recursive: true, force: true });
}
