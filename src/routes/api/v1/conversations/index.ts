import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/conversations/")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { apiJson, authenticateApiRequest, canAccessSession, recordApiLog } =
          await import("@/lib/developer/auth.server");
        const auth = await authenticateApiRequest(request, ["conversations.read"]);
        if (!auth.ok) return auth.response;

        const url = new URL(request.url);
        const phoneNumberId = url.searchParams.get("phone_number_id")?.trim() || null;
        const handling = url.searchParams.get("handling")?.trim() || null;
        const limit = Math.min(
          100,
          Math.max(1, Number(url.searchParams.get("limit") ?? "25") || 25),
        );
        const offset = Math.max(0, Number(url.searchParams.get("offset") ?? "0") || 0);

        if (phoneNumberId && !canAccessSession(auth.key, phoneNumberId)) {
          return apiJson(
            {
              success: false,
              error: {
                code: "forbidden",
                message: "API key cannot access this WhatsApp number.",
                request_id: auth.key.requestId,
              },
            },
            403,
            auth.headers,
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        let query = supabaseAdmin
          .from("conversations")
          .select(
            "id, session_id, whatsapp_jid, contact_name, handling, assigned_to, sentiment, unread_count, last_message, last_message_at, resolved_at, created_at",
            { count: "exact" },
          )
          .eq("user_id", auth.key.userId)
          .order("last_message_at", { ascending: false, nullsFirst: false })
          .range(offset, offset + limit - 1);
        if (phoneNumberId) query = query.eq("session_id", phoneNumberId);
        if (handling) query = query.eq("handling", handling);

        const { data, count, error } = await query;
        if (error) {
          await recordApiLog({
            key: auth.key,
            method: "GET",
            endpoint: "/api/v1/conversations",
            statusCode: 500,
            errorMessage: error.message,
          });
          return apiJson(
            {
              success: false,
              error: {
                code: "query_error",
                message: "Could not load conversations.",
                request_id: auth.key.requestId,
              },
            },
            500,
            auth.headers,
          );
        }

        const items = (data ?? [])
          .filter((c) => canAccessSession(auth.key, c.session_id))
          .map((c) => ({
            id: c.id,
            phone_number_id: c.session_id,
            jid: c.whatsapp_jid,
            contact_name: c.contact_name,
            handling: c.handling,
            assigned_to: c.assigned_to,
            sentiment: c.sentiment,
            unread_count: c.unread_count,
            last_message: c.last_message,
            last_message_at: c.last_message_at,
            resolved_at: c.resolved_at,
            created_at: c.created_at,
          }));

        await recordApiLog({
          key: auth.key,
          method: "GET",
          endpoint: "/api/v1/conversations",
          statusCode: 200,
        });
        return apiJson(
          {
            success: true,
            data: items,
            pagination: { limit, offset, total: count ?? items.length },
          },
          200,
          auth.headers,
        );
      },
    },
  },
});
