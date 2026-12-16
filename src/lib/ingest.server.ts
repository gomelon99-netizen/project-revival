import { z } from "zod";

import { supabaseAdmin } from "@/integrations/supabase/client.server";

const connectionStatus = z.enum([
  "not_connected",
  "initializing",
  "waiting_qr",
  "connecting",
  "connected",
  "disconnected",
  "reconnecting",
  "auth_expired",
]);
const deliveryStatus = z.enum(["failed", "pending", "sent", "delivered", "read"]);
const jid = z.string().min(3).max(120);

const message = z.object({
  jid,
  id: z.string().min(1).max(200),
  fromMe: z.boolean(),
  senderJid: z.string().max(120).nullable(),
  type: z.string().min(1).max(40),
  content: z.string().max(8000),
  timestamp: z.number().positive(),
  status: deliveryStatus,
  contactName: z.string().max(120).nullable(),
  media: z.object({ dataUrl: z.string().max(8_000_000), mimeType: z.string().max(120), fileName: z.string().max(180).optional() }).optional(),
});

const event = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("session"),
    status: connectionStatus,
    phoneNumber: z.string().regex(/^\d{5,20}$/).nullable(),
    detail: z.string().max(300).nullable(),
  }),
  z.object({ type: z.literal("messages"), countUnread: z.boolean(), messages: z.array(message).max(500) }),
  z.object({
    type: z.literal("statuses"),
    updates: z.array(z.object({ id: z.string().min(1).max(200), status: deliveryStatus })).max(1000),
  }),
  z.object({
    type: z.literal("contacts"),
    contacts: z
      .array(
        z.object({
          jid,
          name: z.string().max(120).optional(),
          profilePictureUrl: z.string().url().max(2000).optional(),
        }),
      )
      .max(1000),
  }),
]);

export const ingestPayload = z.object({ userId: z.string().uuid(), events: z.array(event).max(50) });
export type IngestPayload = z.infer<typeof ingestPayload>;

async function applySession(
  userId: string,
  session: Extract<IngestPayload["events"][number], { type: "session" }>,
): Promise<void> {
  const { data: existing, error: readError } = await supabaseAdmin
    .from("whatsapp_sessions")
    .select("phone_number")
    .eq("user_id", userId)
    .maybeSingle();
  if (readError) throw new Error(readError.message);

  // A different WhatsApp number means a different inbox: the old one's chats are removed.
  if (existing?.phone_number && session.phoneNumber && existing.phone_number !== session.phoneNumber) {
    const { error } = await supabaseAdmin.from("conversations").delete().eq("user_id", userId);
    if (error) throw new Error(error.message);
  }

  const now = new Date().toISOString();
  const { error } = await supabaseAdmin.from("whatsapp_sessions").upsert(
    {
      user_id: userId,
      connection_status: session.status,
      status_detail: session.detail,
      updated_at: now,
      ...(session.phoneNumber ? { phone_number: session.phoneNumber } : {}),
      ...(session.status === "connected" ? { last_connected_at: now } : {}),
    },
    { onConflict: "user_id" },
  );
  if (error) throw new Error(error.message);
}

/** Saves a verified batch from the WhatsApp link service for one user. */
export async function applyIngest(payload: IngestPayload): Promise<void> {
  for (const item of payload.events) {
    if (item.type === "session") {
      await applySession(payload.userId, item);
      continue;
    }
    const { error } =
      item.type === "messages"
        ? await supabaseAdmin.rpc("ingest_whatsapp_messages", {
            p_user_id: payload.userId,
            p_messages: item.messages.map((message) => message.media
              ? { ...message, content: JSON.stringify({ media: message.media, caption: message.content }) }
              : message),
            p_count_unread: item.countUnread,
          })
        : item.type === "statuses"
          ? await supabaseAdmin.rpc("apply_whatsapp_statuses", { p_user_id: payload.userId, p_updates: item.updates })
          : await supabaseAdmin.rpc("apply_whatsapp_contacts", {
              p_user_id: payload.userId,
              p_contacts: item.contacts.map((contact) => ({
                jid: contact.jid,
                name: contact.name ?? null,
                profilePictureUrl: contact.profilePictureUrl ?? null,
              })),
            });
    if (error) throw new Error(error.message);
  }
}
