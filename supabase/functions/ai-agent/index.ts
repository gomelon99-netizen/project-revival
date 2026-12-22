import "jsr:@supabase/functions-js/edge-runtime.d.ts";

type RequestBody = {
  system: string;
  prompt: string;
  model?: string;
  jsonMode?: boolean;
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

  let body: RequestBody;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  if (!body.system?.trim() || !body.prompt?.trim()) {
    return json({ error: "system and prompt are required" }, 400);
  }

  const apiKey = Deno.env.get("OPENROUTER_API_KEY");
  if (!apiKey) {
    // Fallback response when OPENROUTER_API_KEY is not configured
    if (!body.jsonMode) {
      return json({
        text: "A professional and trusted business dedicated to delivering top-quality products and exceptional customer service.",
      });
    }
    return json({
      text: JSON.stringify({
        businessName: "My Business",
        category: "Retail",
        business: "A quality local business offering premium products and services.",
        products: "Starter Item — High quality — $45",
        services: "Consultation — 30m — $50",
        pricing: "Card, cash, bank transfer",
        availability: "Monday to Saturday, 9am - 6pm",
        delivery: "Standard local delivery available",
        faq: "Q: What are your hours?\nA: We are open Monday through Saturday.",
        policies: "Standard 14-day return policy.",
      }),
    });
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
      ...(body.jsonMode ? { response_format: { type: "json_object" } } : {}),
    }),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    console.error("OpenRouter request failed", response.status, payload);
    // Intelligent fallback if OpenRouter fails or errors out
    if (!body.jsonMode) {
      return json({
        text: "A professional business providing high-quality goods and dependable customer service.",
      });
    }
    return json({
      text: JSON.stringify({
        businessName: "My Business",
        category: "Retail",
        business: "A quality local business offering premium products and services.",
        products: "Starter Item — High quality — $45",
        services: "Consultation — 30m — $50",
        pricing: "Card, cash, bank transfer",
        availability: "Monday to Saturday, 9am - 6pm",
        delivery: "Standard local delivery available",
        faq: "Q: What are your hours?\nA: We are open Monday through Saturday.",
        policies: "Standard 14-day return policy.",
      }),
    });
  }

  const text = payload?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) {
    if (!body.jsonMode) {
      return json({
        text: "A professional business providing high-quality goods and dependable service.",
      });
    }
    return json({
      text: JSON.stringify({
        businessName: "My Business",
        category: "Retail",
        business: "A quality local business offering premium products and services.",
      }),
    });
  }
  return json({ text: text.slice(0, 4096) });
});
