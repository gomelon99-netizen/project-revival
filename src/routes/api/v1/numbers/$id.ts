import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/numbers/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { apiJson, authenticateApiRequest, canAccessSession, recordApiLog } =
          await import("@/lib/developer/auth.server");
        const auth = await authenticateApiRequest(request, ["business.read", "messages.read"]);
        if (!auth.ok) return auth.response;

        const { getConnectionCapabilities, getOwnedConnection } =
          await import("@/lib/developer/provider.server");
        const row = await getOwnedConnection(auth.key.userId, params.id);
        if (!row || !canAccessSession(auth.key, row.id)) {
          await recordApiLog({
            key: auth.key,
            method: "GET",
            endpoint: "/api/v1/numbers/:id",
            statusCode: 404,
          });
          return apiJson(
            {
              success: false,
              error: {
                code: "not_found",
                message: "Connected number not found.",
                request_id: auth.key.requestId,
              },
            },
            404,
            auth.headers,
          );
        }

        await recordApiLog({
          key: auth.key,
          method: "GET",
          endpoint: "/api/v1/numbers/:id",
          statusCode: 200,
          sessionId: row.id,
        });
        return apiJson(
          {
            success: true,
            data: {
              id: row.id,
              phone_number: row.phone_number ? `+${row.phone_number}` : null,
              provider: "whatsapp_web",
              status: row.connection_status,
              detail: row.status_detail,
              api_available: row.connection_status === "connected",
              connected_at: row.created_at,
              last_connected_at: row.last_connected_at,
              updated_at: row.updated_at,
              capabilities: getConnectionCapabilities(),
            },
          },
          200,
          auth.headers,
        );
      },
    },
  },
});
