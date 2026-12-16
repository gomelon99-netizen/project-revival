export type WriteReplyResult = { text: string; error: null } | { text: null; error: string };

/**
 * Calls the portable Supabase Edge Function. The OpenRouter key is held by Supabase,
 * never by Lovable or the browser. Keeping this adapter's name avoids coupling the
 * agent engine to a particular provider.
 */
export async function writeReply(input: {
  system: string;
  prompt: string;
}): Promise<WriteReplyResult> {
  const url = process.env["SUPABASE_URL"];
  const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !serviceKey) {
    return { text: null, error: "Supabase server configuration is incomplete." };
  }

  try {
    const response = await fetch(`${url.replace(/\/$/, "")}/functions/v1/ai-agent`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ system: input.system, prompt: input.prompt }),
      signal: AbortSignal.timeout(45_000),
    });
    const payload = (await response.json().catch(() => null)) as {
      text?: unknown;
      error?: unknown;
    } | null;
    if (!response.ok) {
      console.error(
        "Supabase AI agent function failed",
        response.status,
        payload?.error ?? "unknown error",
      );
      return {
        text: null,
        error:
          typeof payload?.error === "string"
            ? payload.error
            : "The AI service could not write a reply.",
      };
    }
    if (typeof payload?.text !== "string" || !payload.text.trim()) {
      return { text: null, error: "The AI service returned no reply." };
    }
    return { text: payload.text.slice(0, 4096), error: null };
  } catch (error) {
    console.error(
      "Supabase AI agent function request failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return { text: null, error: "The AI service could not be reached." };
  }
}
