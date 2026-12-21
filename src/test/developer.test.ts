import { describe, expect, it } from "vitest";

import { checkSlidingRateLimit, sanitizeSummary } from "@/lib/developer/auth.server";
import {
  generateApiKey,
  generateWebhookSecret,
  hashApiKey,
  signWebhookPayload,
  verifyWebhookSignature,
} from "@/lib/developer/crypto.server";
import { isBlockedHostname, validateExternalUrl } from "@/lib/developer/ssrf.server";

describe("Developer API security helpers", () => {
  it("generates live/test API keys and hashes them deterministically", () => {
    const live = generateApiKey("live");
    expect(live.rawKey.startsWith("cc_live_")).toBe(true);
    expect(live.keyPrefix.startsWith("cc_live_")).toBe(true);
    expect(live.keyHash).toBe(hashApiKey(live.rawKey));
    expect(live.keyHash).not.toBe(live.rawKey);

    const test = generateApiKey("test");
    expect(test.rawKey.startsWith("cc_test_")).toBe(true);
  });

  it("signs and verifies webhook payloads with HMAC-SHA256", () => {
    const { rawSecret } = generateWebhookSecret();
    expect(rawSecret.startsWith("whsec_")).toBe(true);
    const body = JSON.stringify({ id: "evt_1", type: "message.received" });
    const ts = 1797850000;
    const sig = signWebhookPayload({ secret: rawSecret, timestamp: ts, body });
    expect(sig.startsWith("sha256=")).toBe(true);

    expect(
      verifyWebhookSignature({
        secret: rawSecret,
        timestamp: String(ts),
        signature: sig,
        body,
        nowMs: (ts + 10) * 1000,
      }),
    ).toBe(true);

    // Tampered body fails
    expect(
      verifyWebhookSignature({
        secret: rawSecret,
        timestamp: String(ts),
        signature: sig,
        body: body + " ",
        nowMs: (ts + 10) * 1000,
      }),
    ).toBe(false);

    // Expired timestamp fails
    expect(
      verifyWebhookSignature({
        secret: rawSecret,
        timestamp: String(ts),
        signature: sig,
        body,
        nowMs: (ts + 600) * 1000,
      }),
    ).toBe(false);
  });

  it("blocks private, loopback, link-local, and metadata hosts for SSRF protection", async () => {
    expect(isBlockedHostname("localhost")).toBe(true);
    expect(isBlockedHostname("127.0.0.1")).toBe(true);
    expect(isBlockedHostname("169.254.169.254")).toBe(true);
    expect(isBlockedHostname("10.0.0.5")).toBe(true);
    expect(isBlockedHostname("192.168.1.10")).toBe(true);
    expect(isBlockedHostname("172.16.0.1")).toBe(true);
    expect(isBlockedHostname("::1")).toBe(true);
    expect(isBlockedHostname("metadata.google.internal")).toBe(true);
    expect(isBlockedHostname("webhooks.example.com")).toBe(false);

    const httpCheck = await validateExternalUrl("http://webhooks.example.com/hook", {
      requireHttps: true,
      skipDns: true,
    });
    expect(httpCheck.ok).toBe(false);

    const localCheck = await validateExternalUrl("https://127.0.0.1/hook", {
      requireHttps: true,
      skipDns: true,
    });
    expect(localCheck.ok).toBe(false);

    const okCheck = await validateExternalUrl("https://webhooks.example.com/hook", {
      requireHttps: true,
      skipDns: true,
    });
    expect(okCheck.ok).toBe(true);
  });

  it("enforces sliding-window rate limits", () => {
    const k = `test-bucket-${Date.now()}`;
    const r1 = checkSlidingRateLimit(k, 2, 60_000, 1000);
    const r2 = checkSlidingRateLimit(k, 2, 60_000, 1500);
    const r3 = checkSlidingRateLimit(k, 2, 60_000, 2000);
    expect(r1.allowed).toBe(true);
    expect(r1.remaining).toBe(1);
    expect(r2.allowed).toBe(true);
    expect(r2.remaining).toBe(0);
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("redacts sensitive fields from request/response log summaries", () => {
    const clean = sanitizeSummary({
      phone_number_id: "abc",
      authorization: "Bearer cc_live_secret",
      message: "Confidential OTP 123456",
      to: "+254712345678",
    });
    expect(clean?.["phone_number_id"]).toBe("abc");
    expect(clean?.["to"]).toBe("+254712345678");
    expect(String(clean?.["authorization"])).toContain("redacted");
    expect(String(clean?.["message"])).toContain("redacted");
  });
});
