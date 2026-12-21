import { format, isSameDay, isSameYear, subDays } from "date-fns";

/** `447911123456@s.whatsapp.net` -> `+447911123456`; null for groups and hidden ids. */
export function jidPhone(jid: string): string | null {
  const match = /^(\d+)@s\.whatsapp\.net$/.exec(jid);
  return match?.[1] ? `+${match[1]}` : null;
}

export function isGroupJid(jid: string): boolean {
  return jid.endsWith("@g.us");
}

export function displayName(conversation: {
  contact_name: string | null;
  whatsapp_jid: string;
}): string {
  if (conversation.contact_name) return conversation.contact_name;
  return (
    jidPhone(conversation.whatsapp_jid) ??
    (isGroupJid(conversation.whatsapp_jid) ? "Group" : "WhatsApp contact")
  );
}

export function initials(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, "").charAt(0))
    .filter((letter) => letter.length > 0);
  return (letters.slice(0, 2).join("") || "#").toUpperCase();
}

/** Time for today, "Yesterday", weekday within a week, otherwise the date. */
export function listTime(iso: string, now: Date): string {
  const date = new Date(iso);
  if (isSameDay(date, now)) return format(date, "HH:mm");
  if (isSameDay(date, subDays(now, 1))) return "Yesterday";
  if (date > subDays(now, 6)) return format(date, "EEE");
  return format(date, isSameYear(date, now) ? "d MMM" : "d MMM yyyy");
}

export function dayLabel(iso: string, now: Date): string {
  const date = new Date(iso);
  if (isSameDay(date, now)) return "Today";
  if (isSameDay(date, subDays(now, 1))) return "Yesterday";
  return format(date, isSameYear(date, now) ? "EEEE, d MMMM" : "d MMMM yyyy");
}

export function clockTime(iso: string): string {
  return format(new Date(iso), "HH:mm");
}

export const MESSAGE_TYPE_LABELS: Record<string, string> = {
  image: "Photo",
  video: "Video",
  video_note: "Video note",
  audio: "Voice message",
  document: "Document",
  sticker: "Sticker",
  location: "Location",
  contact: "Contact card",
  poll: "Poll",
  event: "Event",
  order: "Order",
  invite: "Group invite",
  call: "Call",
  unsupported: "Message type not shown here yet",
};

/** Turns the stored preview (`[image]`) into words for the conversation list. */
export function previewText(lastMessage: string | null): string {
  if (!lastMessage) return "";
  const match = /^\[([a-z]+)\]$/.exec(lastMessage);
  const label = match?.[1] ? MESSAGE_TYPE_LABELS[match[1]] : undefined;
  return label ?? lastMessage;
}
