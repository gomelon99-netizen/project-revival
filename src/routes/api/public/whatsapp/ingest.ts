import { createFileRoute } from "@tanstack/react-router";

// Called only by the WhatsApp link service. Every request must carry a fresh signature made
// with the shared key; nothing is read or written before that check passes.
export const Route = createFileRoute("/api/public/whatsapp/ingest")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["WHATSAPP_SERVICE_SECRET"]?.trim();
        if (!secret) return new Response("Link service is not set up", { status: 503 });

        const body = await request.text();
        const { verifyIngestSignature } = await import("@/lib/relay-signing.server");
        const genuine = verifyIngestSignature({
          body,
          timestamp: request.headers.get("x-relay-timestamp") ?? "",
          signature: request.headers.get("x-relay-signature") ?? "",
          secret,
          now: Date.now(),
        });
        if (!genuine) return new Response("Invalid signature", { status: 401 });

        const { ingestPayload, applyIngest } = await import("@/lib/ingest.server");
        const { liveIncomingTexts } = await import("@/lib/agent/incoming");
        let json: unknown;
        try {
          json = JSON.parse(body);
        } catch {
          return new Response("Invalid JSON", { status: 400 });
        }
        const parsed = ingestPayload.safeParse(json);
        if (!parsed.success) return new Response("Invalid payload", { status: 400 });

        try {
          await applyIngest(parsed.data);
        } catch (error) {
          console.error(
            "whatsapp ingest failed:",
            error instanceof Error ? error.message : "unknown error",
          );
          return new Response("Could not save", { status: 500 });
        }

        // The AI agent runs after the service gets its answer, so saving is never held up by a
        // model call. It reads only what was just saved, and a failure here is logged, never
        // returned to the service (the message is already saved either way).
        const live = liveIncomingTexts(parsed.data.events);
        if (live.length > 0) {
          const userId = parsed.data.userId;
          void import("@/lib/agent/engine.server")
            .then(({ answerIncoming }) => answerIncoming(userId, live))
            .catch((error: unknown) =>
              console.error(
                "AI agent run failed:",
                error instanceof Error ? error.message : "unknown error",
              ),
            );
        }
        return Response.json({ ok: true });
      },
    },
  },
});
