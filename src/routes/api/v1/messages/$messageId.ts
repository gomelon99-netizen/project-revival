import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/messages/$messageId")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { apiJson, authenticateApiRequest, canAccessSession, recordApiLog } =
          await import("@/lib/developer/auth.server");
        const auth = await authenticateApiRequest(request, ["messages.read"]);
        if (!auth.ok) return auth.response;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          params.messageId,
        );
        const query = supabaseAdmin
          .from("messages")
          .select(
            "id, whatsapp_message_id, conversation_id, sender_jid, message_type, message_content, direction, delivery_status, sent_at, created_at, conversations(session_id, whatsapp_jid, contact_name)",
          )
          .eq("user_id", auth.key.userId);
        const { data: row, error } = await (
          isUuid
            ? query.or(`id.eq.${params.messageId},whatsapp_message_id.eq.${params.messageId}`)
            : query.eq("whatsapp_message_id", params.messageId)
        ).maybeSingle();

        if (error || !row) {
          await recordApiLog({
            key: auth.key,
            method: "GET",
            endpoint: `/api/v1/messages/${params.messageId}`,
            statusCode: 404,
          });
          return apiJson(
            {
              success: false,
              error: {
                code: "not_found",
                message: "Message not found.",
                request_id: auth.key.requestId,
              },
            },
            404,
            auth.headers,
          );
        }

        const conv = Array.isArray(row.conversations) ? row.conversations[0] : row.conversations;
        if (conv?.session_id && !canAccessSession(auth.key, conv.session_id)) {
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
          endpoint: "/api/v1/messages/:id",
          statusCode: 200,
          messageId: row.whatsapp_message_id,
        });
        return apiJson(
          {
            success: true,
            data: {
              id: row.id,
              message_id: row.whatsapp_message_id,
              conversation_id: row.conversation_id,
              phone_number_id: conv?.session_id ?? null,
              chat_jid: conv?.whatsapp_jid ?? null,
              contact_name: conv?.contact_name ?? null,
              direction: row.direction,
              type: row.message_type,
              content: row.message_type === "text" ? row.message_content : `[${row.message_type}]`,
              status: row.delivery_status,
              sent_at: row.sent_at,
              created_at: row.created_at,
            },
          },
          200,
          auth.headers,
        );
      },
    },
  },
});
