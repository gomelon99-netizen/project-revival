import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/conversations/$id/messages")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { apiJson, authenticateApiRequest, canAccessSession, recordApiLog } =
          await import("@/lib/developer/auth.server");
        const auth = await authenticateApiRequest(request, ["conversations.read", "messages.read"]);
        if (!auth.ok) return auth.response;

        const url = new URL(request.url);
        const limit = Math.min(
          100,
          Math.max(1, Number(url.searchParams.get("limit") ?? "50") || 50),
        );
        const offset = Math.max(0, Number(url.searchParams.get("offset") ?? "0") || 0);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: conv } = await supabaseAdmin
          .from("conversations")
          .select("id, session_id")
          .eq("user_id", auth.key.userId)
          .eq("id", params.id)
          .maybeSingle();

        if (!conv) {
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
        if (!canAccessSession(auth.key, conv.session_id)) {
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

        const { data, count, error } = await supabaseAdmin
          .from("messages")
          .select(
            "id, whatsapp_message_id, sender_jid, message_type, message_content, direction, delivery_status, sent_at",
            {
              count: "exact",
            },
          )
          .eq("user_id", auth.key.userId)
          .eq("conversation_id", params.id)
          .order("sent_at", { ascending: false })
          .range(offset, offset + limit - 1);

        if (error) {
          await recordApiLog({
            key: auth.key,
            method: "GET",
            endpoint: "/api/v1/conversations/:id/messages",
            statusCode: 500,
            errorMessage: error.message,
          });
          return apiJson(
            {
              success: false,
              error: {
                code: "query_error",
                message: "Could not load messages.",
                request_id: auth.key.requestId,
              },
            },
            500,
            auth.headers,
          );
        }

        const items = (data ?? []).map((m) => ({
          id: m.id,
          message_id: m.whatsapp_message_id,
          direction: m.direction,
          sender_jid: m.sender_jid,
          type: m.message_type,
          content: m.message_type === "text" ? m.message_content : `[${m.message_type}]`,
          status: m.delivery_status,
          sent_at: m.sent_at,
        }));

        await recordApiLog({
          key: auth.key,
          method: "GET",
          endpoint: "/api/v1/conversations/:id/messages",
          statusCode: 200,
          sessionId: conv.session_id,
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
