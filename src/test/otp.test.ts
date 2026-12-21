import { describe, expect, it } from "vitest";

import { extractOtpCode, isOtpMessage } from "@/lib/otp";

describe("OTP detection and extraction", () => {
  it("extracts standard numeric OTP codes", () => {
    expect(extractOtpCode("Your OTP is 482910. Do not share it.")).toBe("482910");
    expect(isOtpMessage("Your OTP is 482910. Do not share it.")).toBe(true);
  });

  it("extracts G-prefixed, hyphenated, copy-code, and PIN verification codes", () => {
    expect(extractOtpCode("G-123456 is your verification code.")).toBe("123456");
    expect(extractOtpCode("Use 123-456 to sign in with your login code")).toBe("123-456");
    expect(extractOtpCode("2FA code: 994 102")).toBe("994102");
    expect(extractOtpCode("482910 is your code.")).toBe("482910");
    expect(extractOtpCode("Code: 771829")).toBe("771829");
    expect(extractOtpCode("Your login PIN is 5920")).toBe("5920");
  });

  it("ignores regular messages containing phone numbers or prices", () => {
    expect(extractOtpCode("Call me at 0712345678 when ready")).toBeNull();
    expect(isOtpMessage("Call me at 0712345678 when ready")).toBe(false);
    expect(extractOtpCode("Total price is 4500 KES")).toBeNull();
    expect(extractOtpCode("")).toBeNull();
    expect(extractOtpCode(null)).toBeNull();
  });
});
