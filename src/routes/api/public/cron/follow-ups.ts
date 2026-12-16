import { createFileRoute } from "@tanstack/react-router";

// Scheduled by the database (pg_cron + pg_net) or any external scheduler. It needs the shared
// CRON_SECRET in the x-cron-secret header; without it nothing runs.
export const Route = createFileRoute("/api/public/cron/follow-ups")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = process.env["CRON_SECRET"]?.trim();
        const given = request.headers.get("x-cron-secret") ?? "";
        if (!expected) return new Response("Cron is not set up", { status: 503 });
        const { timingSafeEqual } = await import("node:crypto");
        const a = Buffer.from(expected);
        const b = Buffer.from(given);
        if (a.length !== b.length || !timingSafeEqual(a, b))
          return new Response("Forbidden", { status: 401 });
        try {
          const { runFollowUpSweep } = await import("@/lib/agent/engine.server");
          const result = await runFollowUpSweep();
          return Response.json({ ok: true, ...result });
        } catch (error) {
          console.error(
            "follow-up sweep failed:",
            error instanceof Error ? error.message : "unknown error",
          );
          return new Response("Sweep failed", { status: 500 });
        }
      },
    },
  },
});
