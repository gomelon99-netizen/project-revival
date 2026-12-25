import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  Copy,
  FileText,
  Image as ImageIcon,
  MapPin,
  Mic,
  Smile,
  UserRound,
  Video,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";

import { clockTime, jidPhone, MESSAGE_TYPE_LABELS } from "@/lib/format";
import type { Message } from "@/lib/inbox-queries";
import { extractOtpCode } from "@/lib/otp";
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
      return <CheckCheck className="size-3.5 text-primary-ink" aria-label="Read" />;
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
    <div className={cn("flex min-w-0", outgoing ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "min-w-0 max-w-[85%] rounded-2xl px-3 py-1.5 text-[13px] shadow-soft sm:max-w-[70%] sm:px-3.5 sm:py-2 sm:text-sm",
          outgoing
            ? "rounded-br-md bg-bubble-out text-foreground"
            : "rounded-bl-md bg-bubble-in text-foreground",
        )}
      >
        {sender && <p className="mb-0.5 text-xs font-medium text-primary-ink">{sender}</p>}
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
  senderName = null,
  approvedBy = null,
}: {
  message: Message;
  showSender: boolean;
  /** True when the AI sent this message, so the owner can tell. */
  byAi?: boolean;
  /** Name of the owner or teammate who sent this outgoing reply. */
  senderName?: string | null;
  /** Name of the person who approved and sent an AI-drafted reply. */
  approvedBy?: string | null;
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const outgoing = message.direction === "outgoing";
  const Icon = TYPE_ICONS[message.message_type];
  const isText = message.message_type === "text";
  const label = MESSAGE_TYPE_LABELS[message.message_type] ?? MESSAGE_TYPE_LABELS["unsupported"];
  type MediaPreview = { dataUrl: string; mimeType?: string; fileName?: string; caption?: string };
  let media: MediaPreview | null = null;
  try {
    const parsed = JSON.parse(message.message_content || "null") as {
      media?: Omit<MediaPreview, "caption">;
      caption?: string;
    };
    if (parsed?.media?.dataUrl)
      media = { ...parsed.media, ...(parsed.caption ? { caption: parsed.caption } : {}) };
  } catch {
    // Older records use plain text labels.
  }
  const mediaSource = media?.dataUrl?.startsWith("http")
    ? `/api/media/proxy?url=${encodeURIComponent(media.dataUrl)}`
    : media?.dataUrl;
  const sender =
    showSender && !outgoing && message.sender_jid
      ? (jidPhone(message.sender_jid) ?? "Member")
      : null;
  const isJsonMedia = Boolean(media?.dataUrl);
  const plainText = !isJsonMedia && message.message_content ? message.message_content : "";
  const isUnsupported =
    message.message_type === "unsupported" || !MESSAGE_TYPE_LABELS[message.message_type];
  const otpCode =
    !outgoing && (isText || (!isJsonMedia && Boolean(plainText)))
      ? extractOtpCode(plainText)
      : null;

  const copyOtp = () => {
    if (!otpCode) return;
    void navigator.clipboard.writeText(otpCode).then(() => {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    });
  };

  return (
    <Bubble
      outgoing={outgoing}
      sender={sender}
      footer={
        <>
          {approvedBy ? (
            <span className="mr-0.5 rounded-full bg-primary/10 px-1.5 py-0.5 font-semibold text-primary-ink">
              {approvedBy} · AI
            </span>
          ) : byAi ? (
            <span className="mr-0.5 rounded-full bg-primary/10 px-1.5 py-0.5 font-semibold text-primary-ink">
              AI sent
            </span>
          ) : outgoing && senderName ? (
            <span className="mr-0.5 font-medium text-foreground/75">{senderName} ·</span>
          ) : null}
          <time dateTime={message.sent_at}>{clockTime(message.sent_at)}</time>
          {outgoing && <DeliveryTicks status={message.delivery_status} />}
        </>
      }
    >
      {!isText && media?.dataUrl && message.message_type === "image" && (
        <img
          src={mediaSource}
          alt={media.caption || "Image attachment"}
          className="mb-1 max-h-64 max-w-full rounded-xl object-contain"
        />
      )}
      {!isText && media?.dataUrl && message.message_type === "audio" && (
        <audio controls src={mediaSource} className="max-w-full" aria-label="Voice note" />
      )}
      {!isText && media?.dataUrl && message.message_type === "document" && (
        <div className="mb-1 min-w-0 max-w-full space-y-2 sm:min-w-56">
          {media.mimeType === "application/pdf" && (
            <iframe
              title={media.fileName || "Document preview"}
              src={mediaSource}
              className="h-64 w-full rounded-lg border border-black/10 bg-white"
            />
          )}
          <a
            href={mediaSource}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-lg bg-black/5 px-2 py-2 text-sm hover:bg-black/10 hover:underline"
          >
            <FileText className="size-4 shrink-0" />{" "}
            <span className="truncate">Open or download {media.fileName || "document"}</span>
          </a>
        </div>
      )}
      {!isText && !isJsonMedia && !(isUnsupported && plainText) && (
        <span className="flex items-center gap-1.5 text-muted-foreground">
          {Icon && <Icon className="size-4 shrink-0" />}
          <span className="italic">{label}</span>
        </span>
      )}
      {(plainText || media?.caption) && (
        <span className={cn(!isText && !isJsonMedia && !isUnsupported && "mt-0.5 block")}>
          {media?.caption || plainText}
        </span>
      )}
      {otpCode && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-md border border-border bg-secondary px-2.5 py-1.5">
          <span className="font-mono text-sm font-semibold tracking-wider text-foreground">
            {otpCode}
          </span>
          <button
            type="button"
            onClick={copyOtp}
            className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-xs font-medium text-foreground hover:bg-background"
          >
            {copiedCode ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
            {copiedCode ? "Copied" : "Copy code"}
          </button>
        </div>
      )}
    </Bubble>
  );
}
