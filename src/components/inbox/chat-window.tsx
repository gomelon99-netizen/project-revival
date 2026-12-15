import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Loader2, MessagesSquare } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Composer } from "@/components/inbox/composer";
import { ContactAvatar } from "@/components/inbox/contact-avatar";
import { Bubble, DeliveryTicks, MessageBubble } from "@/components/inbox/message-bubble";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { useWhatsApp } from "@/hooks/use-whatsapp";
import { dayLabel, displayName, isGroupJid, jidPhone } from "@/lib/format";
import { conversationQuery, markConversationRead, messagesQuery } from "@/lib/inbox-queries";
import { draftReply } from "@/lib/reply-draft.functions";

interface PendingMessage {
  key: number;
  text: string;
  failed: boolean;
}

export function EmptyChat() {
  return (
    <div className="flex h-full flex-col items-center justify-center bg-chat px-6 text-center">
      <div className="flex size-14 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        <MessagesSquare className="size-6" />
      </div>
      <p className="mt-4 text-base font-medium text-foreground">Select a conversation</p>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">
        Pick a chat on the left to read it and reply from here.
      </p>
    </div>
  );
}

export function ChatWindow({
  conversationId,
  onBack,
}: {
  conversationId: string;
  onBack: () => void;
}) {
  const whatsapp = useWhatsApp();
  const queryClient = useQueryClient();
  const now = useNow();
  const requestDraft = useServerFn(draftReply);
  const conversation = useQuery(conversationQuery(conversationId));
  const history = useInfiniteQuery(messagesQuery(conversationId));
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const nextKey = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);

  const messages = useMemo(() => (history.data?.pages.flat() ?? []).toReversed(), [history.data]);
  const newestId = messages.at(-1)?.id;
  const connected = whatsapp.phase === "ready" && whatsapp.snapshot?.status === "connected";
  const jid = conversation.data?.whatsapp_jid;
  const unread = conversation.data?.unread_count ?? 0;
  const hasPicture = Boolean(conversation.data?.profile_picture_url);
  const { refreshContact } = whatsapp;

  // Opening a conversation, or receiving a message while it is open, marks it as read.
  useEffect(() => {
    if (unread === 0) return;
    markConversationRead(conversationId)
      .then(() => queryClient.invalidateQueries({ queryKey: ["conversations"] }))
      .catch(() => undefined);
  }, [conversationId, unread, queryClient]);

  // Asks WhatsApp once per conversation for the contact's picture when none is saved.
  const askedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!jid || hasPicture || !connected || askedFor.current === jid) return;
    askedFor.current = jid;
    refreshContact(jid).catch(() => undefined);
  }, [jid, hasPicture, connected, refreshContact]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [newestId, pending.length, conversationId]);

  const deliver = (key: number, text: string, recipient: string) => {
    whatsapp
      .sendMessage(recipient, text)
      .then(async () => {
        await queryClient.invalidateQueries({ queryKey: ["messages", conversationId] });
        void queryClient.invalidateQueries({ queryKey: ["conversations"] });
        setPending((current) => current.filter((item) => item.key !== key));
      })
      .catch((error: unknown) => {
        setPending((current) =>
          current.map((item) => (item.key === key ? { ...item, failed: true } : item)),
        );
        toast.error(error instanceof Error ? error.message : "The message could not be sent.");
      });
  };

  const send = (text: string) => {
    if (!jid) return;
    nextKey.current += 1;
    const key = nextKey.current;
    setPending((current) => [...current, { key, text, failed: false }]);
    deliver(key, text, jid);
  };

  const retry = (item: PendingMessage) => {
    if (!jid) return;
    setPending((current) =>
      current.map((entry) => (entry.key === item.key ? { ...entry, failed: false } : entry)),
    );
    deliver(item.key, item.text, jid);
  };

  if (conversation.isPending) {
    return (
      <div className="flex h-full items-center justify-center bg-chat">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (conversation.isError || !conversation.data) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-chat px-6 text-center">
        <p className="text-sm text-muted-foreground">
          {conversation.isError
            ? "This conversation couldn't be loaded."
            : "This conversation no longer exists."}
        </p>
        <Button variant="outline" size="sm" onClick={onBack}>
          Back to conversations
        </Button>
      </div>
    );
  }

  const name = displayName(conversation.data);
  const phone = jidPhone(conversation.data.whatsapp_jid);
  const group = isGroupJid(conversation.data.whatsapp_jid);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 border-b border-border bg-card px-3 py-2.5">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Back to conversations"
          onClick={onBack}
          className="md:hidden"
        >
          <ArrowLeft />
        </Button>
        <ContactAvatar
          name={name}
          jid={conversation.data.whatsapp_jid}
          pictureUrl={conversation.data.profile_picture_url}
          className="size-10 md:col-start-1"
        />
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-foreground">{name}</h2>
          <p className="truncate text-xs text-muted-foreground">
            {phone ?? (group ? "Group chat" : "WhatsApp contact")}
          </p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto bg-chat px-3 py-4 sm:px-6">
        {history.isPending && (
          <div className="flex justify-center py-10">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        )}
        {history.isError && (
          <div className="py-10 text-center text-sm text-muted-foreground">
            <p>Messages couldn't be loaded.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => history.refetch()}>
              Try again
            </Button>
          </div>
        )}
        {history.hasNextPage && (
          <div className="mb-3 flex justify-center">
            <Button
              variant="outline"
              size="sm"
              disabled={history.isFetchingNextPage}
              onClick={() => history.fetchNextPage()}
            >
              {history.isFetchingNextPage && <Loader2 className="animate-spin" />} Load earlier
              messages
            </Button>
          </div>
        )}
        {history.isSuccess && messages.length === 0 && pending.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No messages here yet. Say hello.
          </p>
        )}

        <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
          {messages.map((message, index) => {
            const previous = messages[index - 1];
            const newDay =
              !previous ||
              new Date(previous.sent_at).toDateString() !==
                new Date(message.sent_at).toDateString();
            return (
              <Fragment key={message.id}>
                {newDay && now && (
                  <div className="my-2 flex justify-center">
                    <span className="rounded-full bg-card px-3 py-1 text-xs text-muted-foreground shadow-xs">
                      {dayLabel(message.sent_at, now)}
                    </span>
                  </div>
                )}
                <MessageBubble message={message} showSender={group} />
              </Fragment>
            );
          })}
          {pending.map((item) => (
            <Bubble
              key={item.key}
              outgoing
              footer={
                item.failed ? (
                  <button
                    type="button"
                    className="font-medium text-destructive underline"
                    onClick={() => retry(item)}
                  >
                    Not sent · Try again
                  </button>
                ) : (
                  <DeliveryTicks status="pending" />
                )
              }
            >
              {item.text}
            </Bubble>
          ))}
        </div>
        <div ref={bottom} />
      </div>

      <Composer
        disabled={!connected}
        disabledReason={
          connected ? null : "WhatsApp isn't connected, so messages can't be sent right now."
        }
        onSend={send}
        onDraft={async (instructions) => {
          const result = await requestDraft({ data: { conversationId, instructions } });
          if (result.error !== null) throw new Error(result.error);
          return result.draft;
        }}
      />
    </div>
  );
}
