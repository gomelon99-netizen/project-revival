import { format } from "date-fns";
import { Check, Copy, Loader2, RefreshCw, User } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { SentimentDot } from "@/components/agent/ai-cards";
import { StateChip } from "@/components/agent/handling-menu";
import { ContactAvatar } from "@/components/inbox/contact-avatar";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { chatState } from "@/lib/agent/queries";
import type { AgentMode, Handling } from "@/lib/agent/types";
import { isGroupJid, jidPhone } from "@/lib/format";
import type { Conversation, Message } from "@/lib/inbox-queries";

const SENTIMENT_LABEL: Record<string, string> = {
  positive: "Positive",
  negative: "Needs care",
  neutral: "Neutral",
};

const HANDLING_LABEL: Record<Handling, string> = {
  default: "Account default",
  ai: "AI answering",
  ai_assisted: "AI assisted (drafts)",
  human: "Human only",
  waiting_human: "Waiting for human",
  follow_up_pending: "Follow-up pending",
  resolved: "Resolved",
};

export function ContactDetailsSheet({
  conversation,
  name,
  mode,
  messages,
  connected,
  onRefreshContact,
}: {
  conversation: Conversation;
  name: string;
  mode: AgentMode;
  messages: Message[];
  connected: boolean;
  onRefreshContact: (jid: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<"phone" | "jid" | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const group = isGroupJid(conversation.whatsapp_jid);
  const phone = jidPhone(conversation.whatsapp_jid);
  const handling = (conversation.handling as Handling) ?? "default";
  const state = chatState(handling, mode);

  const incomingCount = messages.filter((m) => m.direction === "incoming").length;
  const outgoingCount = messages.filter((m) => m.direction === "outgoing").length;
  const mediaCount = messages.filter((m) =>
    ["image", "audio", "video", "video_note", "document", "sticker"].includes(m.message_type),
  ).length;

  const copyValue = async (field: "phone" | "jid", value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      toast.success(field === "phone" ? "Phone number copied." : "WhatsApp ID copied.");
      window.setTimeout(() => setCopiedField(null), 1500);
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshContact(conversation.whatsapp_jid);
      toast.success("Contact profile refreshed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not refresh contact details.");
    } finally {
      setRefreshing(false);
    }
  };

  const formatDate = (iso: string | null) => {
    if (!iso) return "—";
    try {
      return format(new Date(iso), "d MMM yyyy, HH:mm");
    } catch {
      return "—";
    }
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Contact details"
          title="Contact details"
          className="rounded-full"
        >
          <User />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader className="border-b border-border pb-5">
          <div className="flex items-center gap-3.5 pr-6">
            <ContactAvatar
              name={name}
              jid={conversation.whatsapp_jid}
              pictureUrl={conversation.profile_picture_url}
              className="size-14 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <SheetTitle className="truncate font-display text-lg font-semibold text-foreground">
                {name}
              </SheetTitle>
              <SheetDescription className="mt-0.5 truncate text-xs text-muted-foreground">
                {group ? "WhatsApp group chat" : (phone ?? "WhatsApp contact")}
              </SheetDescription>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StateChip state={state} />
                {conversation.unread_count > 0 && (
                  <span className="text-xs font-medium tabular-nums text-muted-foreground">
                    · {conversation.unread_count} unread
                  </span>
                )}
              </div>
            </div>
          </div>
        </SheetHeader>

        <div className="space-y-6 px-4 pb-8 pt-2">
          {/* Contact Information */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-muted-foreground">Contact details</h3>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!connected || refreshing}
                onClick={handleRefresh}
                className="h-7 gap-1.5 rounded-full px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                {refreshing ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="size-3.5" />
                )}
                Refresh
              </Button>
            </div>

            <dl className="divide-y divide-border rounded-lg border border-border bg-card">
              {phone && !group && (
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <dt className="text-[11px] text-muted-foreground">Phone number</dt>
                    <dd className="truncate text-sm font-medium tabular-nums text-foreground">
                      {phone}
                    </dd>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Copy phone number"
                    onClick={() => void copyValue("phone", phone)}
                    className="size-8 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
                  >
                    {copiedField === "phone" ? (
                      <Check className="size-3.5 text-success" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                  </Button>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <dt className="text-[11px] text-muted-foreground">WhatsApp ID</dt>
                  <dd className="truncate font-mono text-xs text-foreground">
                    {conversation.whatsapp_jid}
                  </dd>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Copy WhatsApp ID"
                  onClick={() => void copyValue("jid", conversation.whatsapp_jid)}
                  className="size-8 shrink-0 rounded-full text-muted-foreground hover:text-foreground"
                >
                  {copiedField === "jid" ? (
                    <Check className="size-3.5 text-success" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                </Button>
              </div>

              <div className="px-3.5 py-2.5">
                <dt className="text-[11px] text-muted-foreground">First recorded</dt>
                <dd className="text-sm tabular-nums text-foreground">
                  {formatDate(conversation.created_at)}
                </dd>
              </div>

              <div className="px-3.5 py-2.5">
                <dt className="text-[11px] text-muted-foreground">Last activity</dt>
                <dd className="text-sm tabular-nums text-foreground">
                  {formatDate(conversation.last_message_at)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Conversation Activity */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-muted-foreground">Loaded thread activity</h3>
            <div className="grid grid-cols-3 divide-x divide-border rounded-lg border border-border bg-card">
              <div className="px-3 py-2.5 text-center">
                <p className="font-display text-base font-semibold tabular-nums text-foreground">
                  {incomingCount}
                </p>
                <p className="text-[11px] text-muted-foreground">Received</p>
              </div>
              <div className="px-3 py-2.5 text-center">
                <p className="font-display text-base font-semibold tabular-nums text-foreground">
                  {outgoingCount}
                </p>
                <p className="text-[11px] text-muted-foreground">Sent</p>
              </div>
              <div className="px-3 py-2.5 text-center">
                <p className="font-display text-base font-semibold tabular-nums text-foreground">
                  {mediaCount}
                </p>
                <p className="text-[11px] text-muted-foreground">Media</p>
              </div>
            </div>
          </section>

          {/* Handling & Context */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold text-muted-foreground">Handling & context</h3>
            <dl className="divide-y divide-border rounded-lg border border-border bg-card">
              <div className="px-3.5 py-2.5">
                <dt className="text-[11px] text-muted-foreground">Reply setting</dt>
                <dd className="text-sm text-foreground">{HANDLING_LABEL[handling]}</dd>
              </div>

              {conversation.assigned_to && (
                <div className="px-3.5 py-2.5">
                  <dt className="text-[11px] text-muted-foreground">Assigned to</dt>
                  <dd className="text-sm text-foreground">{conversation.assigned_to}</dd>
                </div>
              )}

              {conversation.sentiment && (
                <div className="px-3.5 py-2.5">
                  <dt className="text-[11px] text-muted-foreground">Sentiment</dt>
                  <dd className="mt-0.5 flex items-center gap-2 text-sm text-foreground">
                    <SentimentDot sentiment={conversation.sentiment} />
                    <span>{SENTIMENT_LABEL[conversation.sentiment] ?? conversation.sentiment}</span>
                  </dd>
                </div>
              )}

              {conversation.resolved_at && (
                <div className="px-3.5 py-2.5">
                  <dt className="text-[11px] text-muted-foreground">Resolved</dt>
                  <dd className="text-sm tabular-nums text-foreground">
                    {formatDate(conversation.resolved_at)}
                  </dd>
                </div>
              )}

              {conversation.ai_instructions && (
                <div className="px-3.5 py-2.5">
                  <dt className="text-[11px] text-muted-foreground">Chat AI instructions</dt>
                  <dd className="mt-0.5 text-sm leading-relaxed text-foreground">
                    {conversation.ai_instructions}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          {/* Saved AI Summary */}
          {conversation.ai_summary && (
            <section className="space-y-2">
              <h3 className="text-xs font-semibold text-muted-foreground">Latest summary</h3>
              <div className="rounded-lg border border-border bg-card px-3.5 py-3">
                <p className="text-sm leading-relaxed text-foreground">{conversation.ai_summary}</p>
                {conversation.ai_summary_at && (
                  <p className="mt-2 text-[11px] tabular-nums text-muted-foreground">
                    Updated {formatDate(conversation.ai_summary_at)}
                  </p>
                )}
              </div>
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
