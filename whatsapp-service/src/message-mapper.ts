import {
  getContentType,
  isJidGroup,
  isLidUser,
  jidNormalizedUser,
  normalizeMessageContent,
  toNumber,
  type WAMessage,
  type WAMessageKey,
} from "baileys";
import type { DeliveryStatus, IngestMessage } from "./app-client.ts";

const CHAT_ADDRESS = /@(s\.whatsapp\.net|g\.us|lid)$/;

export type LidResolver = (lid: string) => Promise<string | null>;

/** The conversation a message belongs to, preferring the phone-number address over the hidden id. */
export async function chatJidForKey(key: WAMessageKey, resolveLid: LidResolver): Promise<string | null> {
  const remote = key.remoteJid;
  if (!remote) return null;
  let jid = jidNormalizedUser(remote);
  if (isLidUser(jid)) {
    const phoneJid = key.remoteJidAlt ?? (await resolveLid(jid));
    if (phoneJid) jid = jidNormalizedUser(phoneJid);
  }
  return CHAT_ADDRESS.test(jid) ? jid : null;
}

export function deliveryStatus(status: number | null | undefined): DeliveryStatus | null {
  switch (status) {
    case 0:
      return "failed";
    case 1:
      return "pending";
    case 2:
      return "sent";
    case 3:
      return "delivered";
    case 4:
    case 5:
      return "read";
    default:
      return null;
  }
}

function describe(message: WAMessage): { type: string; content: string } | null {
  const content = normalizeMessageContent(message.message);
  const kind = getContentType(content);
  if (!content || !kind) return null;
  switch (kind) {
    case "conversation":
      return { type: "text", content: content.conversation ?? "" };
    case "extendedTextMessage":
      return { type: "text", content: content.extendedTextMessage?.text ?? "" };
    case "imageMessage":
      return { type: "image", content: content.imageMessage?.caption ?? "" };
    case "videoMessage":
      return { type: "video", content: content.videoMessage?.caption ?? "" };
    case "audioMessage":
      return { type: "audio", content: "" };
    case "documentMessage":
      return {
        type: "document",
        content: content.documentMessage?.fileName ?? content.documentMessage?.caption ?? "",
      };
    case "stickerMessage":
      return { type: "sticker", content: "" };
    case "locationMessage": {
      const location = content.locationMessage;
      const coords =
        typeof location?.degreesLatitude === "number" && typeof location.degreesLongitude === "number"
          ? `${location.degreesLatitude},${location.degreesLongitude}`
          : "";
      return { type: "location", content: [location?.name, coords].filter(Boolean).join(" · ") };
    }
    case "liveLocationMessage":
      return { type: "location", content: "" };
    case "contactMessage":
      return { type: "contact", content: content.contactMessage?.displayName ?? "" };
    case "contactsArrayMessage":
      return { type: "contact", content: "" };
    // Housekeeping WhatsApp sends alongside real messages; nothing to show.
    case "protocolMessage":
    case "reactionMessage":
    case "senderKeyDistributionMessage":
    case "messageContextInfo":
    case "pollUpdateMessage":
    case "keepInChatMessage":
    case "encReactionMessage":
      return null;
    default:
      return { type: "unsupported", content: "" };
  }
}

/** Turns a WhatsApp message into the plain record the app stores, or null when there is nothing to show. */
export async function toIngestMessage(
  message: WAMessage,
  ownJid: string | null,
  resolveLid: LidResolver,
): Promise<IngestMessage | null> {
  const id = message.key.id;
  if (!id) return null;
  const jid = await chatJidForKey(message.key, resolveLid);
  if (!jid) return null;
  const described = describe(message);
  if (!described) return null;

  const fromMe = Boolean(message.key.fromMe);
  const group = Boolean(isJidGroup(jid));
  const participant = message.key.participantAlt ?? message.key.participant;
  const senderJid = fromMe ? ownJid : group ? (participant ? jidNormalizedUser(participant) : null) : jid;
  const timestamp = toNumber(message.messageTimestamp);

  return {
    jid,
    id,
    fromMe,
    senderJid,
    type: described.type,
    content: described.content.slice(0, 8000),
    timestamp: timestamp > 0 ? timestamp : Math.floor(Date.now() / 1000),
    status: deliveryStatus(message.status) ?? "sent",
    // Only a person's own chat is named after them; group names come from the group itself.
    contactName: !fromMe && !group && message.pushName ? message.pushName.slice(0, 120) : null,
  };
}
