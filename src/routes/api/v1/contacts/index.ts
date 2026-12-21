import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

const createContactSchema = z.object({
  phone_number_id: z.string().uuid().optional(),
  phone: z.string().min(7).max(40),
  name: z.string().min(1).max(120),
});

export const Route = createFileRoute("/api/v1/contacts/")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { apiJson, authenticateApiRequest, canAccessSession, recordApiLog } =
          await import("@/lib/developer/auth.server");
        const auth = await authenticateApiRequest(request, ["contacts.read"]);
        if (!auth.ok) return auth.response;

        const url = new URL(request.url);
        const search = (url.searchParams.get("search") ?? "").replace(/[%,()*\\"]/g, " ").trim();
        const limit = Math.min(
          100,
          Math.max(1, Number(url.searchParams.get("limit") ?? "50") || 50),
        );
        const offset = Math.max(0, Number(url.searchParams.get("offset") ?? "0") || 0);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        let query = supabaseAdmin
          .from("conversations")
          .select(
            "id, session_id, whatsapp_jid, contact_name, profile_picture_url, last_message_at, created_at",
            {
              count: "exact",
            },
          )
          .eq("user_id", auth.key.userId)
          .not("whatsapp_jid", "ilike", "%@g.us")
          .order("last_message_at", { ascending: false, nullsFirst: false })
          .range(offset, offset + limit - 1);
        if (search) {
          query = query.or(
            `contact_name.ilike.%${search}%,whatsapp_jid.ilike.%${search.replace(/^\+/, "")}%`,
          );
        }

        const { data, count, error } = await query;
        if (error) {
          await recordApiLog({
            key: auth.key,
            method: "GET",
            endpoint: "/api/v1/contacts",
            statusCode: 500,
            errorMessage: error.message,
          });
          return apiJson(
            {
              success: false,
              error: {
                code: "query_error",
                message: "Could not load contacts.",
                request_id: auth.key.requestId,
              },
            },
            500,
            auth.headers,
          );
        }

        const contacts = (data ?? [])
          .filter((c) => canAccessSession(auth.key, c.session_id))
          .map((c) => ({
            id: c.id,
            phone_number_id: c.session_id,
            jid: c.whatsapp_jid,
            phone: /^\d+@s\.whatsapp\.net$/.test(c.whatsapp_jid)
              ? `+${c.whatsapp_jid.split("@")[0]}`
              : null,
            name: c.contact_name,
            profile_picture_url: c.profile_picture_url,
            last_activity_at: c.last_message_at ?? c.created_at,
          }));

        await recordApiLog({
          key: auth.key,
          method: "GET",
          endpoint: "/api/v1/contacts",
          statusCode: 200,
        });
        return apiJson(
          {
            success: true,
            data: contacts,
            pagination: { limit, offset, total: count ?? contacts.length },
          },
          200,
          auth.headers,
        );
      },

      POST: async ({ request }) => {
        const { apiJson, authenticateApiRequest, canAccessSession, recordApiLog } =
          await import("@/lib/developer/auth.server");
        const auth = await authenticateApiRequest(request, ["contacts.write"]);
        if (!auth.ok) return auth.response;

        let raw: unknown;
        try {
          raw = await request.json();
        } catch {
          return apiJson(
            {
              success: false,
              error: {
                code: "invalid_json",
                message: "Invalid JSON body.",
                request_id: auth.key.requestId,
              },
            },
            400,
            auth.headers,
          );
        }
        const parsed = createContactSchema.safeParse(raw);
        if (!parsed.success) {
          return apiJson(
            {
              success: false,
              error: {
                code: "validation_error",
                message: parsed.error.issues[0]?.message ?? "Invalid contact fields.",
                request_id: auth.key.requestId,
              },
            },
            400,
            auth.headers,
          );
        }

        const { getOwnedConnection, listOwnedConnections, normalizeRecipientJid } =
          await import("@/lib/developer/provider.server");
        const jid = normalizeRecipientJid(parsed.data.phone);
        if (!jid) {
          return apiJson(
            {
              success: false,
              error: {
                code: "invalid_phone",
                message: "Provide a valid phone number with country code.",
                request_id: auth.key.requestId,
              },
            },
            400,
            auth.headers,
          );
        }

        const connection = parsed.data.phone_number_id
          ? await getOwnedConnection(auth.key.userId, parsed.data.phone_number_id)
          : ((await listOwnedConnections(auth.key.userId))[0] ?? null);

        if (!connection || !canAccessSession(auth.key, connection.id)) {
          return apiJson(
            {
              success: false,
              error: {
                code: "connection_not_found",
                message: "Connected WhatsApp number not found or inaccessible.",
                request_id: auth.key.requestId,
              },
            },
            404,
            auth.headers,
          );
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.rpc("apply_whatsapp_contacts", {
          p_user_id: auth.key.userId,
          p_contacts: [{ jid, name: parsed.data.name, profilePictureUrl: null }],
        });
        if (error) {
          await recordApiLog({
            key: auth.key,
            method: "POST",
            endpoint: "/api/v1/contacts",
            statusCode: 500,
            errorMessage: error.message,
          });
          return apiJson(
            {
              success: false,
              error: {
                code: "save_error",
                message: "Could not save contact.",
                request_id: auth.key.requestId,
              },
            },
            500,
            auth.headers,
          );
        }

        const { data: saved } = await supabaseAdmin
          .from("conversations")
          .select("id, session_id, whatsapp_jid, contact_name")
          .eq("user_id", auth.key.userId)
          .eq("whatsapp_jid", jid)
          .maybeSingle();

        await recordApiLog({
          key: auth.key,
          method: "POST",
          endpoint: "/api/v1/contacts",
          statusCode: 201,
          sessionId: connection.id,
        });
        return apiJson(
          {
            success: true,
            data: {
              id: saved?.id ?? null,
              phone_number_id: saved?.session_id ?? connection.id,
              jid,
              phone: `+${jid.split("@")[0]}`,
              name: parsed.data.name,
            },
          },
          201,
          auth.headers,
        );
      },
    },
  },
});
