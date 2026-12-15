import { describe, expect, it } from "vitest";
import { parseEncryptionKey } from "./config.ts";

describe("parseEncryptionKey", () => {
  it("uses 64 hexadecimal characters as the key itself", () => {
    const hex = "0f".repeat(32);
    expect(parseEncryptionKey(hex).toString("hex")).toBe(hex);
  });

  it("turns any other value of 32+ characters into a 32-byte key", () => {
    const key = parseEncryptionKey("Zk7!pQ2xLm9vRt4wYb6nHc8dJf3gSa5e-extra");
    expect(key.length).toBe(32);
    expect(key.equals(parseEncryptionKey("Zk7!pQ2xLm9vRt4wYb6nHc8dJf3gSa5e-extra"))).toBe(true);
  });

  it("refuses values shorter than 32 characters", () => {
    expect(() => parseEncryptionKey("too-short")).toThrow(/at least 32 characters/);
  });
});
