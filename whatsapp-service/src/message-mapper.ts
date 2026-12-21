import {
  downloadContentFromMessage,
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
type MediaInfo = { dataUrl: string; mimeType: string; fileName?: string };

export async function chatJidForKey(
  key: WAMessageKey,
  resolveLid: LidResolver,
): Promise<string | null> {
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

async function downloadMedia(
  message: WAMessage,
  kind: "image" | "audio" | "document",
): Promise<MediaInfo | undefined> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const content = normalizeMessageContent(message.message) as any;
    const mediaMessage = content?.[`${kind}Message`];
    if (!mediaMessage) return undefined;
    const stream = await downloadContentFromMessage(mediaMessage, kind);
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of stream) {
      size += chunk.length;
      if (size > 6 * 1024 * 1024) return undefined;
      chunks.push(chunk);
    }
    const bytes = Buffer.concat(chunks);
    const mimeType =
      typeof mediaMessage.mimetype === "string"
        ? mediaMessage.mimetype
        : kind === "audio"
          ? "audio/ogg"
          : "application/octet-stream";
    return {
      dataUrl: `data:${mimeType};base64,${bytes.toString("base64")}`,
      mimeType,
      ...(typeof mediaMessage.fileName === "string" ? { fileName: mediaMessage.fileName } : {}),
    };
  } catch {
    return undefined;
  }
}

function joinParts(...parts: unknown[]): string {
  return parts
    .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
    .map((part) => part.trim())
    .join("\n");
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

function readString(obj: Record<string, unknown> | null, key: string): string | undefined {
  const value = obj?.[key];
  return typeof value === "string" ? value : undefined;
}

function extractNativeFlowCodes(interactive: Record<string, unknown> | null): string[] {
  const nativeFlow = asRecord(interactive?.["nativeFlowMessage"]);
  const buttons = nativeFlow?.["buttons"];
  if (!Array.isArray(buttons)) return [];
  const codes: string[] = [];
  for (const btn of buttons) {
    const paramsRaw = readString(asRecord(btn), "buttonParamsJson");
    if (!paramsRaw) continue;
    try {
      const parsed = asRecord(JSON.parse(paramsRaw));
      const copyCode = readString(parsed, "copy_code");
      if (copyCode && copyCode.trim()) codes.push(`Code: ${copyCode.trim()}`);
    } catch {
      // Ignore malformed button params JSON.
    }
  }
  return codes;
}

function extractHydratedButtonCodes(hydrated: Record<string, unknown> | null): string[] {
  const buttons = hydrated?.["hydratedButtons"];
  if (!Array.isArray(buttons)) return [];
  const codes: string[] = [];
  for (const btn of buttons) {
    const urlBtn = asRecord(asRecord(btn)?.["urlButton"]);
    const url = readString(urlBtn, "url");
    if (url && url.startsWith("https://www.whatsapp.com/otp/code/?")) {
      const match = /[?&]code=([^&]+)/.exec(url);
      if (match?.[1]) codes.push(`Code: ${decodeURIComponent(match[1])}`);
    }
  }
  return codes;
}

function extractFallbackText(value: unknown, depth = 0): string[] {
  if (depth > 4 || !value || typeof value !== "object") return [];
  if (Array.isArray(value)) {
    return value.flatMap((item) => extractFallbackText(item, depth + 1));
  }
  const obj = value as Record<string, unknown>;
  const safeKeys = [
    "hydratedTitleText",
    "hydratedContentText",
    "hydratedFooterText",
    "contentText",
    "footerText",
    "selectedDisplayText",
    "text",
    "body",
    "title",
    "description",
    "caption",
    "copy_code",
  ];
  const out: string[] = [];
  for (const key of safeKeys) {
    const v = obj[key];
    if (typeof v === "string" && v.trim()) {
      out.push(key === "copy_code" ? `Code: ${v.trim()}` : v.trim());
    } else if (v && typeof v === "object") {
      out.push(...extractFallbackText(v, depth + 1));
    }
  }
  if (out.length === 0) {
    const params = obj["buttonParamsJson"];
    if (typeof params === "string") {
      try {
        out.push(...extractFallbackText(JSON.parse(params), depth + 1));
      } catch {
        // Ignore non-JSON strings.
      }
    }
  }
  return out;
}

async function describe(
  message: WAMessage,
): Promise<{ type: string; content: string; media?: MediaInfo } | null> {
  const content = normalizeMessageContent(message.message);
  const kind = getContentType(content);
  if (!content || !kind) return null;
  const raw = content as unknown as Record<string, unknown>;
  switch (kind as string) {
    case "conversation":
      return { type: "text", content: content.conversation ?? "" };
    case "extendedTextMessage":
      return { type: "text", content: content.extendedTextMessage?.text ?? "" };
    case "imageMessage":
      return {
        type: "image",
        content: content.imageMessage?.caption ?? "",
        media: await downloadMedia(message, "image"),
      };
    case "videoMessage":
      return { type: "video", content: content.videoMessage?.caption ?? "" };
    case "ptvMessage": {
      const ptv = asRecord(raw["ptvMessage"]);
      return { type: "video_note", content: readString(ptv, "caption") ?? "" };
    }
    case "audioMessage":
      return { type: "audio", content: "", media: await downloadMedia(message, "audio") };
    case "documentMessage":
      return {
        type: "document",
        content: content.documentMessage?.fileName ?? content.documentMessage?.caption ?? "",
        media: await downloadMedia(message, "document"),
      };
    case "stickerMessage":
      return { type: "sticker", content: "" };
    case "locationMessage": {
      const location = content.locationMessage;
      const coords =
        typeof location?.degreesLatitude === "number" &&
        typeof location.degreesLongitude === "number"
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
    case "templateMessage": {
      const tpl = asRecord(raw["templateMessage"]);
      const hydrated =
        asRecord(tpl?.["hydratedTemplate"]) ?? asRecord(tpl?.["hydratedFourRowTemplate"]);
      const text = joinParts(
        readString(hydrated, "hydratedTitleText"),
        readString(hydrated, "hydratedContentText"),
        readString(hydrated, "hydratedFooterText"),
        ...extractHydratedButtonCodes(hydrated),
      );
      if (text) return { type: "text", content: text };
      const interactive = asRecord(tpl?.["interactiveMessageTemplate"]);
      const interactiveText = joinParts(
        readString(asRecord(interactive?.["header"]), "title"),
        readString(asRecord(interactive?.["body"]), "text"),
        readString(asRecord(interactive?.["footer"]), "text"),
        ...extractNativeFlowCodes(interactive),
      );
      if (interactiveText) return { type: "text", content: interactiveText };
      const hsm = asRecord(tpl?.["fourRowTemplate"]);
      const hsmText = joinParts(
        readString(asRecord(hsm?.["title"]), "text"),
        readString(asRecord(hsm?.["content"]), "text"),
        readString(asRecord(hsm?.["footer"]), "text"),
      );
      if (hsmText) return { type: "text", content: hsmText };
      const fallback = joinParts(...new Set(extractFallbackText(tpl)));
      if (fallback) return { type: "text", content: fallback };
      return { type: "unsupported", content: "" };
    }
    case "highlyStructuredMessage": {
      const hsm = asRecord(raw["highlyStructuredMessage"]);
      const hydratedHsm = asRecord(hsm?.["hydratedHsm"]);
      const hydrated =
        asRecord(hydratedHsm?.["hydratedTemplate"]) ??
        asRecord(hydratedHsm?.["hydratedFourRowTemplate"]);
      const text = joinParts(
        readString(hydrated, "hydratedTitleText"),
        readString(hydrated, "hydratedContentText"),
        readString(hydrated, "hydratedFooterText"),
        ...extractHydratedButtonCodes(hydrated),
      );
      if (text) return { type: "text", content: text };
      const fallback = joinParts(...new Set(extractFallbackText(hsm)));
      if (fallback) return { type: "text", content: fallback };
      return { type: "unsupported", content: "" };
    }
    case "interactiveMessage": {
      const interactive = asRecord(raw["interactiveMessage"]);
      const text = joinParts(
        readString(asRecord(interactive?.["header"]), "title"),
        readString(asRecord(interactive?.["body"]), "text"),
        readString(asRecord(interactive?.["footer"]), "text"),
        ...extractNativeFlowCodes(interactive),
      );
      if (text) return { type: "text", content: text };
      const fallback = joinParts(...new Set(extractFallbackText(interactive)));
      if (fallback) return { type: "text", content: fallback };
      return { type: "unsupported", content: "" };
    }
    case "buttonsMessage": {
      const buttons = asRecord(raw["buttonsMessage"]);
      const text = joinParts(readString(buttons, "contentText"), readString(buttons, "footerText"));
      if (text) return { type: "text", content: text };
      return { type: "unsupported", content: "" };
    }
    case "listMessage": {
      const list = asRecord(raw["listMessage"]);
      const text = joinParts(
        readString(list, "title"),
        readString(list, "description"),
        readString(list, "footerText"),
      );
      if (text) return { type: "text", content: text };
      return { type: "unsupported", content: "" };
    }
    case "buttonsResponseMessage": {
      const reply = asRecord(raw["buttonsResponseMessage"]);
      const text =
        readString(reply, "selectedDisplayText") ?? readString(reply, "selectedButtonId");
      return text ? { type: "text", content: text } : { type: "unsupported", content: "" };
    }
    case "listResponseMessage": {
      const reply = asRecord(raw["listResponseMessage"]);
      const text = joinParts(readString(reply, "title"), readString(reply, "description"));
      return text ? { type: "text", content: text } : { type: "unsupported", content: "" };
    }
    case "templateButtonReplyMessage": {
      const reply = asRecord(raw["templateButtonReplyMessage"]);
      const text = readString(reply, "selectedDisplayText") ?? readString(reply, "selectedId");
      return text ? { type: "text", content: text } : { type: "unsupported", content: "" };
    }
    case "interactiveResponseMessage": {
      const reply = asRecord(raw["interactiveResponseMessage"]);
      const text = readString(asRecord(reply?.["body"]), "text");
      return text ? { type: "text", content: text } : { type: "unsupported", content: "" };
    }
    case "pollCreationMessage":
    case "pollCreationMessageV2":
    case "pollCreationMessageV3": {
      const poll = asRecord(raw[kind]);
      const name = readString(poll, "name");
      const rawOptions = poll?.["options"];
      const options = Array.isArray(rawOptions)
        ? rawOptions
            .map((opt) => readString(asRecord(opt), "optionName"))
            .filter((opt): opt is string => Boolean(opt && opt.trim()))
        : [];
      const text = joinParts(
        name,
        options.length > 0 ? options.map((o) => `• ${o}`).join("\n") : "",
      );
      return { type: "poll", content: text };
    }
    case "eventMessage": {
      const event = asRecord(raw["eventMessage"]);
      return {
        type: "event",
        content: joinParts(readString(event, "name"), readString(event, "description")),
      };
    }
    case "orderMessage": {
      const order = asRecord(raw["orderMessage"]);
      return {
        type: "order",
        content: joinParts(readString(order, "orderTitle"), readString(order, "message")),
      };
    }
    case "productMessage": {
      const productMsg = asRecord(raw["productMessage"]);
      const product = asRecord(productMsg?.["product"]);
      return {
        type: "order",
        content: joinParts(
          readString(product, "title"),
          readString(product, "description"),
          readString(productMsg, "body"),
        ),
      };
    }
    case "groupInviteMessage": {
      const invite = asRecord(raw["groupInviteMessage"]);
      return {
        type: "invite",
        content: joinParts(readString(invite, "groupName"), readString(invite, "caption")),
      };
    }
    case "call":
    case "callLogMesssage":
      return { type: "call", content: "" };
    case "protocolMessage":
    case "reactionMessage":
    case "senderKeyDistributionMessage":
    case "messageContextInfo":
    case "pollUpdateMessage":
    case "keepInChatMessage":
    case "encReactionMessage":
    case "pinInChatMessage":
      return null;
    default: {
      const fallback = joinParts(...new Set(extractFallbackText(raw[kind])));
      if (fallback) return { type: "text", content: fallback };
      return { type: "unsupported", content: "" };
    }
  }
}

export async function toIngestMessage(
  message: WAMessage,
  ownJid: string | null,
  resolveLid: LidResolver,
): Promise<IngestMessage | null> {
  const id = message.key.id;
  if (!id) return null;
  const jid = await chatJidForKey(message.key, resolveLid);
  if (!jid) return null;
  const described = await describe(message);
  if (!described) return null;
  const fromMe = Boolean(message.key.fromMe);
  const group = Boolean(isJidGroup(jid));
  const participant = message.key.participantAlt ?? message.key.participant;
  const senderJid = fromMe
    ? ownJid
    : group
      ? participant
        ? jidNormalizedUser(participant)
        : null
      : jid;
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
    contactName: !fromMe && !group && message.pushName ? message.pushName.slice(0, 120) : null,
    ...(described.media ? { media: described.media } : {}),
  };
}
