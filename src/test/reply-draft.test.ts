import { describe, expect, it } from "vitest";

import {
  buildDraftInput,
  buildTranscript,
  DRAFT_CONTEXT_MESSAGES,
  type DraftMessage,
} from "@/lib/reply-draft";

function message(
  minute: number,
  direction: string,
  text: string | null,
  type = "text",
): DraftMessage {
  return {
    direction,
    message_type: type,
    message_content: text,
    sent_at: `2026-12-15T10:${String(minute).padStart(2, "0")}:00+00:00`,
  };
}

describe("the conversation given to the reply assistant", () => {
  it("reads oldest first and says who wrote each message", () => {
    const transcript = buildTranscript([
      message(2, "outgoing", "Sure, at 5"),
      message(1, "incoming", "Can we meet?"),
    ]);
    expect(transcript).toBe("Contact: Can we meet?\nMe: Sure, at 5");
  });

  it("keeps only the most recent messages", () => {
    const many = Array.from({ length: DRAFT_CONTEXT_MESSAGES + 5 }, (_, index) =>
      message(index, "incoming", `m${index}`),
    );
    const lines = buildTranscript(many).split("\n");
    expect(lines).toHaveLength(DRAFT_CONTEXT_MESSAGES);
    expect(lines[0]).toBe("Contact: m5");
    expect(lines.at(-1)).toBe(`Contact: m${DRAFT_CONTEXT_MESSAGES + 4}`);
  });

  it("marks photos and other non-text messages instead of dropping them", () => {
    expect(
      buildTranscript([
        message(1, "incoming", "the invoice", "image"),
        message(2, "incoming", null, "audio"),
      ]),
    ).toBe("Contact: [image: the invoice]\nContact: [audio]");
  });

  it("carries the user's instructions for the reply", () => {
    const input = buildDraftInput({
      contactName: "Asha",
      transcript: "Contact: Hi",
      instructions: "  Decline politely ",
    });
    expect(input).toContain("Contact's name: Asha");
    expect(input).toContain("Me's instructions for this reply: Decline politely");
  });
});
