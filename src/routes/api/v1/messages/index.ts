import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/messages/")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { apiJson, authenticateApiRequest, canAccessSession, recordApiLog } =
          await import("@/lib/developer/auth.server");
        const auth = await authenticateApiRequest(request, ["messages.read"]);
        if (!auth.ok) return auth.response;

        const url = new URL(request.url);
        const phoneNumberId = url.searchParams.get("phone_number_id")?.trim() || null;
        const recipient = url.searchParams.get("recipient")?.replace(/[^\d]/g, "") || null;
        const messageId = url.searchParams.get("message_id")?.trim() || null;
        const status = url.searchParams.get("status")?.trim() || null;
        const from = url.searchParams.get("from")?.trim() || null;
        const to = url.searchParams.get("to")?.trim() || null;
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
          .from("messages")
          .select(
            "id, whatsapp_message_id, conversation_id, sender_jid, message_type, message_content, direction, delivery_status, sent_at, conversations!inner(session_id, whatsapp_jid, contact_name)",
            { count: "exact" },
          )
          .eq("user_id", auth.key.userId)
          .order("sent_at", { ascending: false })
          .range(offset, offset + limit - 1);

        if (phoneNumberId) query = query.eq("conversations.session_id", phoneNumberId);
        if (recipient) query = query.ilike("conversations.whatsapp_jid", `%${recipient}%`);
        if (messageId) query = query.eq("whatsapp_message_id", messageId);
        if (status) query = query.eq("delivery_status", status);
        if (from) query = query.gte("sent_at", from);
        if (to) query = query.lte("sent_at", to);

        const { data, count, error } = await query;
        if (error) {
          await recordApiLog({
            key: auth.key,
            method: "GET",
            endpoint: "/api/v1/messages",
            statusCode: 500,
            errorMessage: error.message,
          });
          return apiJson(
            {
              success: false,
              error: {
                code: "query_error",
                message: "Could not retrieve messages.",
                request_id: auth.key.requestId,
              },
            },
            500,
            auth.headers,
          );
        }

        const items = (data ?? [])
          .filter((row) => {
            const conv = Array.isArray(row.conversations)
              ? row.conversations[0]
              : row.conversations;
            return !conv?.session_id || canAccessSession(auth.key, conv.session_id);
          })
          .map((row) => {
            const conv = Array.isArray(row.conversations)
              ? row.conversations[0]
              : row.conversations;
            return {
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
            };
          });

        const responseBody = {
          success: true,
          data: items,
          pagination: { limit, offset, total: count ?? items.length },
        };
        await recordApiLog({
          key: auth.key,
          method: "GET",
          endpoint: "/api/v1/messages",
          statusCode: 200,
        });
        return apiJson(responseBody, 200, auth.headers);
      },
    },
  },
});
