export class PhoneNumberError extends Error {}

/**
 * Turns what a person types into the digits WhatsApp expects: country code first,
 * no plus sign, spaces or punctuation. Numbers without a country code are rejected
 * instead of guessed, because a wrong guess would message a stranger.
 */
export function normalizePhoneNumber(input: string): string {
  const trimmed = input.trim();
  if (!/^[+\d][\d\s().-]*$/.test(trimmed)) {
    throw new PhoneNumberError(
      "Enter a phone number using digits only, for example +44 7911 123456.",
    );
  }
  let digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) {
    // already international
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    throw new PhoneNumberError("Include the country code, for example +44 7911 123456.");
  }
  if (digits.startsWith("0") || digits.length < 8 || digits.length > 15) {
    throw new PhoneNumberError("That doesn't look like a full international phone number.");
  }
  return digits;
}

const SENDABLE_JID = /^(\d{5,20}@s\.whatsapp\.net|\d{5,20}@lid|\d{5,30}(-\d{5,20})?@g\.us)$/;

export function isSendableJid(jid: string): boolean {
  return SENDABLE_JID.test(jid);
}

/** `447911123456:12@s.whatsapp.net` -> `447911123456`; null for anything that is not a phone address. */
export function jidToPhone(jid: string | undefined): string | null {
  if (!jid) return null;
  const match = /^(\d+)(?::\d+)?@s\.whatsapp\.net$/.exec(jid);
  return match?.[1] ?? null;
}
