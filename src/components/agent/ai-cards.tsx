import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, PencilLine, RefreshCw, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { approveAiReply, askForSuggestion, dismissAiReply } from "@/lib/agent/functions";
import { openRepliesQuery, type AiReply } from "@/lib/agent/queries";
import { ACTIONS, type Sentiment } from "@/lib/agent/types";

export function SentimentDot({
  sentiment,
  className = "",
}: {
  sentiment: Sentiment | string | null;
  className?: string;
}) {
  const colour =
    sentiment === "positive"
      ? "bg-primary"
      : sentiment === "negative"
        ? "bg-clay"
        : "bg-muted-foreground/40";
  const label =
    sentiment === "positive"
      ? "Customer seems happy"
      : sentiment === "negative"
        ? "Customer seems upset"
        : "Neutral mood";
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={`inline-block size-2 rounded-full ${colour} ${className}`}
    />
  );
}

const actionLabel = (key: string | null) =>
  ACTIONS.find((action) => action.key === key)?.label ?? null;

/** One suggestion or approval waiting in the chat. Copilot writes suggestions; approvals need a yes. */
export function AiReplyCard({ reply, onUse }: { reply: AiReply; onUse: (text: string) => void }) {
  const queryClient = useQueryClient();
  const approve = useServerFn(approveAiReply);
  const dismiss = useServerFn(dismissAiReply);
  const suggest = useServerFn(askForSuggestion);
  const [busy, setBusy] = useState<"approve" | "discard" | "again" | null>(null);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["ai-replies"] });
    await queryClient.invalidateQueries({ queryKey: ["message-attributions"] });
    await queryClient.invalidateQueries({ queryKey: ["messages"] });
    await queryClient.invalidateQueries({ queryKey: ["conversations"] });
  };

  const text = reply.reply_text ?? "";
  const approval = reply.status === "awaiting_approval";
  const action = actionLabel(reply.action);

  const onApprove = async () => {
    setBusy("approve");
    const result = await approve({ data: { replyId: reply.id } });
    setBusy(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    toast.success("Sent to WhatsApp.");
    await refresh();
  };
  const onDiscard = async (takeOver: boolean) => {
    setBusy("discard");
    const result = await dismiss({ data: { replyId: reply.id, takeOver } });
    setBusy(null);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    await refresh();
  };
  const onAgain = async () => {
    setBusy("again");
    await dismiss({ data: { replyId: reply.id } });
    const result = await suggest({
      data: { conversationId: reply.conversation_id, instructions: "" },
    });
    setBusy(null);
    if (result.error) toast.error(result.error);
    await refresh();
  };

  return (
    <div className="rise mx-auto w-full max-w-3xl">
      <div className="rounded-xl border border-border bg-card px-4 py-3 shadow-soft">
        <div className="flex items-center gap-2">
          <SentimentDot sentiment={reply.sentiment} />
          <p className="text-xs font-medium text-foreground">
            {approval ? "Needs your approval" : "Suggested reply"}
          </p>
          {action && (
            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
              {action}
            </span>
          )}
          {reply.detail && (
            <span className="truncate text-[11px] text-muted-foreground">· {reply.detail}</span>
          )}
        </div>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground">{text}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {approval ? (
            <Button size="sm" onClick={onApprove} disabled={busy !== null}>
              {busy === "approve" ? <Loader2 className="animate-spin" /> : <Check />} Approve and
              send
            </Button>
          ) : (
            <Button size="sm" onClick={() => onUse(text)} disabled={busy !== null}>
              Use this reply
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => onUse(text)}
            disabled={busy !== null || approval}
          >
            <PencilLine /> Edit first
          </Button>
          {!approval && (
            <Button size="sm" variant="ghost" onClick={onAgain} disabled={busy !== null}>
              {busy === "again" ? <Loader2 className="animate-spin" /> : <RefreshCw />} Another
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            className="text-muted-foreground"
            onClick={() => onDiscard(approval)}
            disabled={busy !== null}
          >
            {busy === "discard" ? <Loader2 className="animate-spin" /> : <X />}{" "}
            {approval ? "Discard, I'll reply" : "Dismiss"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function openRepliesKey(conversationId: string) {
  return openRepliesQuery(conversationId).queryKey;
}
