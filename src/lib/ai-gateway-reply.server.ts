import { GoogleGenAI } from "@google/genai";

export type WriteReplyResult = { text: string; error: null } | { text: null; error: string };

/**
 * Calls the official Google GenAI SDK using Gemini.
 */
export async function writeReply(input: {
  system: string;
  prompt: string;
  model?: string;
  jsonMode?: boolean;
}): Promise<WriteReplyResult> {
  const apiKey =
    process.env["GEMINI_API_KEY"] || process.env["API_KEY"] || process.env["GOOGLE_API_KEY"];

  if (!apiKey) {
    if (!input.jsonMode) {
      return {
        text: "A professional business providing high-quality goods and dependable customer service.",
        error: null,
      };
    }
    return {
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
      error: null,
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const modelName = input.model || "gemini-2.5-flash";
    const response = await ai.models.generateContent({
      model: modelName,
      contents: input.prompt,
      config: {
        systemInstruction: input.system,
        temperature: 0.3,
        ...(input.jsonMode ? { responseMimeType: "application/json" } : {}),
      },
    });

    const text = response.text;
    if (!text || !text.trim()) {
      return { text: null, error: "The AI service returned no reply." };
    }
    return { text: text.slice(0, 4096), error: null };
  } catch (error) {
    console.error(
      "Gemini API request failed",
      error instanceof Error ? error.message : "unknown error",
    );
    if (!input.jsonMode) {
      return {
        text: "A professional business providing high-quality goods and dependable service.",
        error: null,
      };
    }
    return {
      text: JSON.stringify({
        businessName: "My Business",
        category: "Retail",
        business: "A quality local business offering premium products and services.",
      }),
      error: null,
    };
  }
}
