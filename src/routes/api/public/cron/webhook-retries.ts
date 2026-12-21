import { createFileRoute } from "@tanstack/react-router";

import { timingSafeHexEqual } from "@/lib/developer/crypto.server";

// Called by a scheduler (e.g. Supabase pg_cron + pg_net) using CRON_SECRET.
export const Route = createFileRoute("/api/public/cron/webhook-retries")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = process.env["CRON_SECRET"]?.trim();
        if (!expected) return new Response("CRON_SECRET not configured", { status: 503 });
        const provided =
          request.headers.get("x-cron-secret")?.trim() ||
          request.headers
            .get("authorization")
            ?.replace(/^Bearer\s+/i, "")
            .trim() ||
          "";
        if (!provided || !timingSafeHexEqual(provided, expected)) {
          return new Response("Unauthorized", { status: 401 });
        }
        const { retryDueWebhookDeliveries } = await import("@/lib/developer/webhooks.server");
        const result = await retryDueWebhookDeliveries(25);
        return Response.json({ ok: true, ...result });
      },
    },
  },
});
