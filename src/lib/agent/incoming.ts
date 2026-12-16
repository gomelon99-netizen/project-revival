export interface IncomingCandidate {
  jid: string;
  whatsappMessageId: string;
  type: string;
  content: string;
  sentAtMs: number;
}

interface MessagesEvent {
  type: string;
  /** Legacy inbox flag; AI uses the engine's timestamp guard instead of trusting this field. */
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

/** Picks recent incoming text messages. The engine rejects stale history by timestamp. */
export function liveIncomingTexts(events: MessagesEvent[]): IncomingCandidate[] {
  return events.flatMap((event) =>
    event.type === "messages" && event.messages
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
