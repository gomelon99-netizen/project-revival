import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/conversations/$id/")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { apiJson, authenticateApiRequest, canAccessSession, recordApiLog } =
          await import("@/lib/developer/auth.server");
        const auth = await authenticateApiRequest(request, ["conversations.read"]);
        if (!auth.ok) return auth.response;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: c, error } = await supabaseAdmin
          .from("conversations")
          .select(
            "id, session_id, whatsapp_jid, contact_name, handling, assigned_to, sentiment, ai_summary, unread_count, last_message, last_message_at, resolved_at, created_at",
          )
          .eq("user_id", auth.key.userId)
          .eq("id", params.id)
          .maybeSingle();

        if (error || !c) {
          await recordApiLog({
            key: auth.key,
            method: "GET",
            endpoint: "/api/v1/conversations/:id",
            statusCode: 404,
          });
          return apiJson(
            {
              success: false,
              error: {
                code: "not_found",
                message: "Conversation not found.",
                request_id: auth.key.requestId,
              },
            },
            404,
            auth.headers,
          );
        }
        if (!canAccessSession(auth.key, c.session_id)) {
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

        await recordApiLog({
          key: auth.key,
          method: "GET",
          endpoint: "/api/v1/conversations/:id",
          statusCode: 200,
          sessionId: c.session_id,
        });
        return apiJson(
          {
            success: true,
            data: {
              id: c.id,
              phone_number_id: c.session_id,
              jid: c.whatsapp_jid,
              contact_name: c.contact_name,
              handling: c.handling,
              assigned_to: c.assigned_to,
              sentiment: c.sentiment,
              ai_summary: c.ai_summary,
              unread_count: c.unread_count,
              last_message: c.last_message,
              last_message_at: c.last_message_at,
              resolved_at: c.resolved_at,
              created_at: c.created_at,
            },
          },
          200,
          auth.headers,
        );
      },
    },
  },
});
