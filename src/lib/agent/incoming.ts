export interface IncomingCandidate {
  jid: string;
  whatsappMessageId: string;
  type: string;
  content: string;
  sentAtMs: number;
}

interface MessagesEvent {
  type: string;
  /** True only for messages that just arrived live; false for a history sync. */
  countUnread?: boolean;
  messages?: {
    jid: string;
    id: string;
    fromMe: boolean;
    type: string;
    content: string;
    timestamp: number;
  }[];
}

/** Picks the live incoming text messages out of a batch of ingest events. */
export function liveIncomingTexts(events: MessagesEvent[]): IncomingCandidate[] {
  return events.flatMap((event) =>
    event.type === "messages" && event.countUnread && event.messages
      ? event.messages
          .filter((message) => !message.fromMe && message.type === "text")
          .map((message) => ({
            jid: message.jid,
            whatsappMessageId: message.id,
            type: message.type,
            content: message.content,
            sentAtMs: message.timestamp * 1000,
          }))
      : [],
  );
}
