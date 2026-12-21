const OTP_KEYWORDS =
  /(?:\b(?:otp|one[- ]?time(?:\s+(?:password|passcode|code|pin))?|verification\s+(?:code|pin)|verify(?:\s+your)?(?:\s+account|\s+phone|\s+number|\s+email)?|security\s+code|login\s+(?:code|pin)|sign[- ]?in\s+code|auth(?:entication)?\s+code|passcode|2fa|confirmation\s+code|is\s+your\s+(?:code|pin)|your\s+(?:code|pin)\s+is)\b|\b(?:code|pin)\s*:)/i;

const CODE_PATTERN = /\b(?:G-)?(\d{4,8}|\d{3}[-\s]\d{3})\b/;

/** Extracts a likely 4-8 digit OTP/verification code when the message contains OTP context. */
export function extractOtpCode(text: string | null | undefined): string | null {
  if (!text) return null;
  if (!OTP_KEYWORDS.test(text)) return null;
  const match = CODE_PATTERN.exec(text);
  if (!match?.[1]) return null;
  return match[1].replace(/\s+/g, "");
}

/** True when a message looks like a verification or one-time passcode message. */
export function isOtpMessage(text: string | null | undefined): boolean {
  if (!text) return false;
  return OTP_KEYWORDS.test(text) && CODE_PATTERN.test(text);
}
