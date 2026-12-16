import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  FileText,
  Image as ImageIcon,
  MapPin,
  Mic,
  Smile,
  UserRound,
  Video,
  type LucideIcon,
} from "lucide-react";

import { clockTime, jidPhone, MESSAGE_TYPE_LABELS } from "@/lib/format";
import type { Message } from "@/lib/inbox-queries";
import { cn } from "@/lib/utils";

const TYPE_ICONS: Record<string, LucideIcon> = {
  image: ImageIcon,
  video: Video,
  audio: Mic,
  document: FileText,
  sticker: Smile,
  location: MapPin,
  contact: UserRound,
};

export function DeliveryTicks({ status }: { status: string }) {
  switch (status) {
    case "pending":
      return <Clock className="size-3.5" aria-label="Sending" />;
    case "delivered":
      return <CheckCheck className="size-3.5" aria-label="Delivered" />;
    case "read":
      return <CheckCheck className="size-3.5 text-primary" aria-label="Read" />;
    case "failed":
      return <AlertCircle className="size-3.5 text-destructive" aria-label="Not sent" />;
    default:
      return <Check className="size-3.5" aria-label="Sent" />;
  }
}

export function Bubble({
  outgoing,
  children,
  footer,
  sender,
}: {
  outgoing: boolean;
  children: React.ReactNode;
  footer: React.ReactNode;
  sender?: string | null;
}) {
  return (
    <div className={cn("flex", outgoing ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[90%] rounded-2xl px-3 py-1.5 text-[13px] shadow-soft sm:max-w-[70%] sm:px-3.5 sm:py-2 sm:text-sm",
          outgoing
            ? "rounded-br-md bg-bubble-out text-foreground"
            : "rounded-bl-md bg-bubble-in text-foreground",
        )}
      >
        {sender && <p className="mb-0.5 text-xs font-medium text-primary">{sender}</p>}
        <div className="whitespace-pre-wrap break-words leading-relaxed">{children}</div>
        <div className="mt-1 flex items-center justify-end gap-1 text-[11px] leading-none text-muted-foreground">
          {footer}
        </div>
      </div>
    </div>
  );
}

export function MessageBubble({
  message,
  showSender,
  byAi = false,
}: {
  message: Message;
  showSender: boolean;
  /** True when the AI sent this message, so the owner can tell. */
  byAi?: boolean;
}) {
  const outgoing = message.direction === "outgoing";
  const Icon = TYPE_ICONS[message.message_type];
  const isText = message.message_type === "text";
  const label = MESSAGE_TYPE_LABELS[message.message_type] ?? MESSAGE_TYPE_LABELS["unsupported"];
  const sender =
    showSender && !outgoing && message.sender_jid
      ? (jidPhone(message.sender_jid) ?? "Member")
      : null;

  return (
    <Bubble
      outgoing={outgoing}
      sender={sender}
      footer={
        <>
          {byAi && (
            <span className="mr-0.5 rounded-full bg-primary/10 px-1.5 py-0.5 font-semibold text-primary">
              AI sent
            </span>
          )}
          <time dateTime={message.sent_at}>{clockTime(message.sent_at)}</time>
          {outgoing && <DeliveryTicks status={message.delivery_status} />}
        </>
      }
    >
      {!isText && (
        <span className="flex items-center gap-1.5 text-muted-foreground">
          {Icon && <Icon className="size-4 shrink-0" />}
          <span className="italic">{label}</span>
        </span>
      )}
      {message.message_content && <span>{message.message_content}</span>}
    </Bubble>
  );
}
