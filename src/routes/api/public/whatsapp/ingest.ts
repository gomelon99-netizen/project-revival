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

        const live = liveIncomingTexts(parsed.data.events);
        try {
          const { dispatchWebhookEvent } = await import("@/lib/developer/webhooks.server");
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: sessionRow } = await supabaseAdmin
            .from("whatsapp_sessions")
            .select("id, phone_number")
            .eq("user_id", parsed.data.userId)
            .maybeSingle();
          const sessionId = sessionRow?.id ?? null;

          for (const evt of parsed.data.events) {
            if (evt.type === "session") {
              if (evt.status === "connected") {
                await dispatchWebhookEvent({
                  userId: parsed.data.userId,
                  eventType: "whatsapp.connected",
                  sessionId,
                  data: {
                    phone_number_id: sessionId,
                    phone_number: evt.phoneNumber,
                    status: evt.status,
                  },
                });
              } else if (evt.status === "disconnected" || evt.status === "auth_expired") {
                await dispatchWebhookEvent({
                  userId: parsed.data.userId,
                  eventType: "whatsapp.disconnected",
                  sessionId,
                  data: {
                    phone_number_id: sessionId,
                    phone_number: evt.phoneNumber,
                    status: evt.status,
                    detail: evt.detail,
                  },
                });
              }
            } else if (evt.type === "messages" && evt.countUnread) {
              for (const msg of evt.messages) {
                if (msg.fromMe) continue;
                await dispatchWebhookEvent({
                  userId: parsed.data.userId,
                  eventType: "message.received",
                  sessionId,
                  eventId: `evt_msg_${msg.id}`,
                  data: {
                    message_id: msg.id,
                    phone_number_id: sessionId,
                    from: msg.jid.replace(/@s\.whatsapp\.net$/, "").replace(/^(\d+)$/, "+$1"),
                    contact_name: msg.contactName,
                    message_type: msg.type,
                    message: msg.type === "text" ? msg.content : `[${msg.type}]`,
                    timestamp: new Date(msg.timestamp * 1000).toISOString(),
                  },
                });
              }
            } else if (evt.type === "statuses") {
              for (const upd of evt.updates.slice(0, 20)) {
                const map = {
                  sent: "message.sent",
                  delivered: "message.delivered",
                  read: "message.read",
                  failed: "message.failed",
                } as const;
                const mappedType = upd.status === "pending" ? null : map[upd.status];
                if (!mappedType) continue;
                await dispatchWebhookEvent({
                  userId: parsed.data.userId,
                  eventType: mappedType,
                  sessionId,
                  eventId: `evt_st_${upd.id}_${upd.status}`,
                  data: {
                    message_id: upd.id,
                    phone_number_id: sessionId,
                    status: upd.status,
                  },
                });
              }
            }
          }
        } catch (error: unknown) {
          console.error(
            "webhook dispatch error:",
            error instanceof Error ? error.message : "unknown error",
          );
        }

        // Await the agent run. Serverless hosts may stop a request as soon as its response is
        // returned, so fire-and-forget work here is not reliable. The unique ai_replies claim
        // makes retries safe if the link service times out and retries the event.
        if (live.length > 0) {
          try {
            const { answerIncoming } = await import("@/lib/agent/engine.server");
            await answerIncoming(parsed.data.userId, live);
          } catch (error: unknown) {
            console.error(
              "AI agent run failed:",
              error instanceof Error ? error.message : "unknown error",
            );
          }
        }
        return Response.json({ ok: true });
      },
    },
  },
});
