import { describe, expect, it } from "vitest";
import { isSendableJid, jidToPhone, normalizePhoneNumber, PhoneNumberError } from "./phone.ts";

describe("normalizePhoneNumber", () => {
  it("keeps the country code and drops the plus, spaces and punctuation", () => {
    expect(normalizePhoneNumber("+44 7911 123456")).toBe("447911123456");
    expect(normalizePhoneNumber("+1 (415) 555-0132")).toBe("14155550132");
  });

  it("treats a leading 00 as the international prefix", () => {
    expect(normalizePhoneNumber("0044 7911 123456")).toBe("447911123456");
  });

  it("rejects a national number with no country code instead of guessing one", () => {
    expect(() => normalizePhoneNumber("07911 123456")).toThrow(PhoneNumberError);
  });

  it("rejects text and numbers that are too short or too long", () => {
    expect(() => normalizePhoneNumber("call me")).toThrow(PhoneNumberError);
    expect(() => normalizePhoneNumber("+12345")).toThrow(PhoneNumberError);
    expect(() => normalizePhoneNumber("+1234567890123456")).toThrow(PhoneNumberError);
  });
});

describe("WhatsApp addresses", () => {
  it("accepts person and group addresses and nothing else", () => {
    expect(isSendableJid("447911123456@s.whatsapp.net")).toBe(true);
    expect(isSendableJid("120363025246125486@g.us")).toBe(true);
    expect(isSendableJid("status@broadcast")).toBe(false);
    expect(isSendableJid("447911123456")).toBe(false);
  });

  it("reads the phone number out of a linked-device address", () => {
    expect(jidToPhone("447911123456:12@s.whatsapp.net")).toBe("447911123456");
    expect(jidToPhone("120363025246125486@g.us")).toBeNull();
  });
});
