import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyTicket } from "./signing.ts";

const SECRET = "test-secret-test-secret-test-secret-1234";
const USER = "3f1c2a9e-6b1d-4c0a-9f55-0f3c1d2e4a6b";

function ticket(userId: string, expires: number, secret = SECRET): string {
  const sig = createHmac("sha256", secret).update(`ticket:${userId}.${expires}`).digest("hex");
  return `${userId}.${expires}.${sig}`;
}

describe("verifyTicket", () => {
  it("accepts a genuine ticket that has not expired", () => {
    expect(verifyTicket(ticket(USER, 2_000), SECRET, 1_000)).toBe(USER);
  });

  it("rejects an expired ticket", () => {
    expect(verifyTicket(ticket(USER, 1_000), SECRET, 1_000)).toBeNull();
  });

  it("rejects a ticket signed with another key or altered to name another user", () => {
    expect(verifyTicket(ticket(USER, 2_000, "another-secret-another-secret-123456"), SECRET, 1_000)).toBeNull();
    const other = "9a8b7c6d-1111-4222-8333-444455556666";
    const forged = ticket(USER, 2_000).replace(USER, other);
    expect(verifyTicket(forged, SECRET, 1_000)).toBeNull();
  });
});
