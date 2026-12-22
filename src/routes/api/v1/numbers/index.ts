import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/v1/numbers/")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { apiJson, authenticateApiRequest, canAccessSession, recordApiLog } =
          await import("@/lib/developer/auth.server");
        const auth = await authenticateApiRequest(request, ["business.read", "messages.read"]);
        if (!auth.ok) return auth.response;

        const { getConnectionCapabilities, listOwnedConnections } =
          await import("@/lib/developer/provider.server");
        const rows = await listOwnedConnections(auth.key.userId);
        const capabilities = getConnectionCapabilities();
        const data = rows
          .filter((r) => canAccessSession(auth.key, r.id))
          .map((r) => ({
            id: r.id,
            phone_number: r.phone_number ? `+${r.phone_number}` : null,
            provider: "whatsapp_web",
            status: r.connection_status,
            api_available: r.connection_status === "connected",
            last_connected_at: r.last_connected_at,
            updated_at: r.updated_at,
            capabilities,
          }));

        await recordApiLog({
          key: auth.key,
          method: "GET",
          endpoint: "/api/v1/numbers",
          statusCode: 200,
        });
        return apiJson({ success: true, data }, 200, auth.headers);
      },
    },
  },
});
