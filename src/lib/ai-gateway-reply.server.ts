export type WriteReplyResult = { text: string; error: null } | { text: null; error: string };

/**
 * Asks the model on Lovable's AI gateway for one WhatsApp reply. Server only: the key must never
 * reach the browser. Used by the draft button and by automatic replies.
 */
export async function writeReply(input: {
  system: string;
  prompt: string;
}): Promise<WriteReplyResult> {
  const { GatewayError, streamResponse } = await import("@lovable.dev/ai-gateway");
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: input.system,
      input: input.prompt,
      reasoning: { effort: "low" },
    });
    let text = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") text += event.delta;
    }
    text = text.trim();
    if (!text) return { text: null, error: "The assistant didn't write anything. Try again." };
    return { text: text.slice(0, 4096), error: null };
  } catch (error) {
    if (!(error instanceof GatewayError)) throw error;
    console.error(
      `AI gateway reply failed [${error.code} ${error.httpStatus ?? ""}]`,
      JSON.stringify(error.ids ?? {}),
    );
    if (error.code === "payment_required") {
      return {
        text: null,
        error: "AI credits have run out. Add credits in Lovable, then try again.",
      };
    }
    if (error.code === "rate_limited") {
      return { text: null, error: "The assistant is busy right now. Wait a moment and try again." };
    }
    return { text: null, error: "The assistant couldn't write a reply. Please try again." };
  }
}
