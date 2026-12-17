import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";

import { createTicket, verifyIngestSignature } from "@/lib/relay-signing.server";

const SECRET = "test-secret-test-secret-test-secret-1234";
const NOW = 1_800_000_000_000;

function sign(body: string, timestamp: number, secret = SECRET): string {
  return createHmac("sha256", secret).update(`ingest:${timestamp}.${body}`).digest("hex");
}

describe("data from the WhatsApp link service", () => {
  const body = JSON.stringify({ userId: "u", events: [] });

  it("is accepted when signed with the shared key", () => {
    expect(
      verifyIngestSignature({
        body,
        timestamp: String(NOW),
        signature: sign(body, NOW),
        secret: SECRET,
        now: NOW,
      }),
    ).toBe(true);
  });

  it("is refused when the content was changed after signing", () => {
    expect(
      verifyIngestSignature({
        body: body.replace('"u"', '"someone-else"'),
        timestamp: String(NOW),
        signature: sign(body, NOW),
        secret: SECRET,
        now: NOW,
      }),
    ).toBe(false);
  });

  it("is refused when signed with a different key", () => {
    expect(
      verifyIngestSignature({
        body,
        timestamp: String(NOW),
        signature: sign(body, NOW, "another-secret-another-secret-123456"),
        secret: SECRET,
        now: NOW,
      }),
    ).toBe(false);
  });

  it("is refused when it is more than five minutes old", () => {
    const old = NOW - 6 * 60 * 1000;
    expect(
      verifyIngestSignature({
        body,
        timestamp: String(old),
        signature: sign(body, old),
        secret: SECRET,
        now: NOW,
      }),
    ).toBe(false);
  });
});

describe("access tickets", () => {
  it("name the user and expire after one hour", () => {
    const { ticket, expiresAt } = createTicket("3f1c2a9e-6b1d-4c0a-9f55-0f3c1d2e4a6b", SECRET, NOW);
    expect(expiresAt).toBe(NOW + 60 * 60 * 1000);
    expect(ticket.split(".").slice(0, 2)).toEqual([
      "3f1c2a9e-6b1d-4c0a-9f55-0f3c1d2e4a6b",
      String(expiresAt),
    ]);
  });
});
