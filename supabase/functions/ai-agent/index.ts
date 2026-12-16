import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type RequestBody = {
  system: string;
  prompt: string;
  model?: string;
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Content-Type": "application/json",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const apiKey = Deno.env.get("OPENROUTER_API_KEY");
  if (!apiKey) return json({ error: "OPENROUTER_API_KEY is not configured in Supabase" }, 503);

  let body: RequestBody;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  if (!body.system?.trim() || !body.prompt?.trim()) {
    return json({ error: "system and prompt are required" }, 400);
  }

  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": Deno.env.get("OPENROUTER_SITE_URL") ?? "https://relay.app",
      "X-Title": Deno.env.get("OPENROUTER_APP_NAME") ?? "Relay AI agent",
    },
    body: JSON.stringify({
      model: body.model ?? Deno.env.get("OPENROUTER_MODEL") ?? "openai/gpt-4o-mini",
      messages: [
        { role: "system", content: body.system },
        { role: "user", content: body.prompt },
      ],
      temperature: 0.3,
      response_format: { type: "json_object" },
    }),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    console.error("OpenRouter request failed", response.status, payload);
    return json(
      { error: "OpenRouter request failed", status: response.status },
      response.status >= 500 ? 502 : response.status,
    );
  }

  const text = payload?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim())
    return json({ error: "OpenRouter returned no text" }, 502);
  return json({ text: text.slice(0, 4096) });
});
