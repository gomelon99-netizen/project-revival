import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Check, Loader2, MessagesSquare } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { AiReplyCard, SentimentDot } from "@/components/agent/ai-cards";
import { HandlingMenu, StateChip } from "@/components/agent/handling-menu";
import { SummarySheet } from "@/components/agent/summary-sheet";
import { ChatOrderSheet } from "@/components/inbox/chat-order-sheet";
import { Composer, type InsertedText } from "@/components/inbox/composer";
import { ContactAvatar } from "@/components/inbox/contact-avatar";
import { ContactDetailsSheet } from "@/components/inbox/contact-details-sheet";
import { InternalNoteBubble } from "@/components/inbox/internal-note-bubble";
import { Bubble, DeliveryTicks, MessageBubble } from "@/components/inbox/message-bubble";
import { Button } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import { useWhatsApp } from "@/hooks/use-whatsapp";
import {
  askForSuggestion,
  deleteInternalNote,
  saveInternalNote,
  setConversationHandling,
} from "@/lib/agent/functions";
import {
  AGENT_SETTINGS_KEY,
  agentSettingsQuery,
  aiSentIdsQuery,
  chatState,
  openRepliesQuery,
} from "@/lib/agent/queries";
import type { Handling } from "@/lib/agent/types";
import { dayLabel, displayName, isGroupJid } from "@/lib/format";
import { conversationQuery, markConversationRead, messagesQuery } from "@/lib/inbox-queries";
import {
  getConversationAttributions,
  getWorkspaceTeamOverview,
  recordMessageAttribution,
} from "@/lib/team/functions";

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
      <p className="mt-4 font-display text-lg text-foreground">Pick a conversation</p>
      <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted-foreground">
        Choose a chat on the left to read it and write back.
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
  const askAi = useServerFn(askForSuggestion);
  const setHandling = useServerFn(setConversationHandling);
  const saveNoteFn = useServerFn(saveInternalNote);
  const deleteNoteFn = useServerFn(deleteInternalNote);
  const loadTeamOverview = useServerFn(getWorkspaceTeamOverview);
  const loadAttributions = useServerFn(getConversationAttributions);
  const saveAttribution = useServerFn(recordMessageAttribution);
  const conversation = useQuery(conversationQuery(conversationId));
  const history = useInfiniteQuery(messagesQuery(conversationId));
  const openReplies = useQuery(openRepliesQuery(conversationId));
  const aiSent = useQuery(aiSentIdsQuery(conversationId));
  const settings = useQuery(agentSettingsQuery());
  const teamOverview = useQuery({
    queryKey: ["workspace-team-overview"],
    queryFn: () => loadTeamOverview(),
    staleTime: 60_000,
  });
  const attributions = useQuery({
    queryKey: ["message-attributions", conversationId],
    queryFn: () => loadAttributions({ data: { conversationId } }),
  });
  const [pending, setPending] = useState<PendingMessage[]>([]);
  const [inserted, setInserted] = useState<InsertedText | null>(null);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);
  const nextKey = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);
  const myDisplayName = teamOverview.data?.me.displayName ?? null;
  const conversationNotes = useMemo(
    () =>
      (settings.data?.knowledge.internalNotes ?? []).filter(
        (n) => n.conversationId === conversationId,
      ),
    [settings.data?.knowledge.internalNotes, conversationId],
  );
  const teamMemberNames = useMemo(() => {
    const names = new Set<string>();
    for (const m of teamOverview.data?.members ?? []) {
      if (m.displayName?.trim()) names.add(m.displayName.trim());
    }
    for (const m of settings.data?.assignment.members ?? []) {
      if (m.name?.trim()) names.add(m.name.trim());
    }
    return Array.from(names);
  }, [teamOverview.data?.members, settings.data?.assignment.members]);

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
  }, [newestId, pending.length, conversationId, openReplies.data?.length]);

  const deliver = (key: number, text: string, recipient: string) => {
    whatsapp
      .sendMessage(recipient, text)
      .then(async (whatsappMessageId) => {
        if (whatsappMessageId) {
          await saveAttribution({
            data: { conversationId, whatsappMessageId, source: "human" },
          }).catch(() => undefined);
          void queryClient.invalidateQueries({
            queryKey: ["message-attributions", conversationId],
          });
        }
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
    // Open suggestions are stale once you answer yourself; refresh them.
    void queryClient.invalidateQueries({ queryKey: ["ai-replies"] });
  };

  const sendMedia = (media: {
    type: "image" | "audio" | "document";
    data: string;
    mimeType: string;
    fileName?: string;
    caption?: string;
  }) => {
    if (!jid) return;
    whatsapp
      .sendMedia(jid, media)
      .then(async (whatsappMessageId) => {
        if (whatsappMessageId) {
          await saveAttribution({
            data: { conversationId, whatsappMessageId, source: "human" },
          }).catch(() => undefined);
          void queryClient.invalidateQueries({
            queryKey: ["message-attributions", conversationId],
          });
        }
        return Promise.all([
          queryClient.invalidateQueries({ queryKey: ["messages", conversationId] }),
          queryClient.invalidateQueries({ queryKey: ["conversations"] }),
        ]);
      })
      .catch((error: unknown) =>
        toast.error(error instanceof Error ? error.message : "The media could not be sent."),
      );
  };

  const retry = (item: PendingMessage) => {
    if (!jid) return;
    setPending((current) =>
      current.map((entry) => (entry.key === item.key ? { ...entry, failed: false } : entry)),
    );
    deliver(item.key, item.text, jid);
  };

  const changeHandling = async (handling: Handling) => {
    const result = await setHandling({ data: { conversationId, handling } });
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: conversationQuery(conversationId).queryKey });
    void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    toast.success(handling === "resolved" ? "Marked as resolved." : "Updated.");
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

  const data = conversation.data;
  const name = displayName(data);
  const group = isGroupJid(data.whatsapp_jid);
  const mode = settings.data?.mode ?? "hybrid";
  const handling = (data.handling as Handling) ?? "default";
  const state = chatState(handling, mode);
  const waiting = state === "waiting";
  const followUpPending = state === "follow_up";
  const cards = openReplies.data ?? [];

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col overflow-hidden bg-chat">
      <header className="flex w-full min-w-0 shrink-0 items-center gap-1.5 border-b border-border bg-card px-2 py-2 sm:gap-3 sm:px-3 sm:py-2.5">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Back to conversations"
          onClick={onBack}
          className="size-8 shrink-0 rounded-full sm:size-9 md:hidden"
        >
          <ArrowLeft />
        </Button>
        <ContactAvatar
          name={name}
          jid={data.whatsapp_jid}
          pictureUrl={data.profile_picture_url}
          className="size-9 shrink-0 sm:size-10"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-sm font-semibold text-foreground">{name}</h2>
            {data.sentiment === "negative" && <SentimentDot sentiment="negative" />}
          </div>
          <p className="truncate text-xs text-muted-foreground">
            {waiting && data.assigned_to
              ? `Waiting for ${data.assigned_to}`
              : group
                ? "Group chat"
                : "Business Account"}
          </p>
        </div>
        {!group && (
          <div className="shrink-0">
            <ChatOrderSheet
              conversation={data}
              contactName={name}
              settings={settings.data}
              onInsertText={(text) => setInserted({ key: Date.now(), text })}
            />
          </div>
        )}
        <div className="shrink-0">
          <ContactDetailsSheet
            conversation={data}
            name={name}
            mode={mode}
            messages={messages}
            connected={connected}
            onRefreshContact={refreshContact}
          />
        </div>
        {!group && (
          <div className="shrink-0">
            <SummarySheet conversation={data} name={name} />
          </div>
        )}
        <div className="shrink-0">
          <HandlingMenu conversation={data} />
        </div>
      </header>

      {waiting && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-warning/15 px-2.5 py-2 text-sm text-foreground sm:gap-3 sm:px-4 sm:py-2.5">
          <StateChip state="waiting" />
          <p className="hidden min-w-0 flex-1 text-sm leading-snug sm:block">
            The AI has stepped back. A person needs to pick this chat up.
          </p>
          <div className="ml-auto flex gap-1.5 sm:gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs sm:h-8 sm:px-3"
              onClick={() => void changeHandling("default")}
            >
              Let the AI continue
            </Button>
            <Button
              size="sm"
              className="h-7 px-2 text-xs sm:h-8 sm:px-3"
              onClick={() => void changeHandling("resolved")}
            >
              <Check /> Resolved
            </Button>
          </div>
        </div>
      )}

      {followUpPending && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-primary/10 px-2.5 py-2 text-sm text-foreground sm:gap-3 sm:px-4 sm:py-2.5">
          <StateChip state="follow_up" />
          <p className="hidden min-w-0 flex-1 text-sm leading-snug sm:block">
            The AI promised to check something and follow up with this customer.
          </p>
          <div className="ml-auto flex gap-1.5 sm:gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-7 px-2 text-xs sm:h-8 sm:px-3"
              onClick={() => toast.success("The AI will follow up on schedule.")}
            >
              Let AI follow up
            </Button>
            <Button
              size="sm"
              className="h-7 px-2 text-xs sm:h-8 sm:px-3"
              onClick={() => void changeHandling("human")}
            >
              Take over
            </Button>
          </div>
        </div>
      )}

      <div className="min-h-0 w-full min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-2.5 py-3 sm:px-6 sm:py-4">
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

        <div className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-1.5">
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
                    <span className="rounded-full bg-card px-3 py-1 text-xs text-muted-foreground">
                      {dayLabel(message.sent_at, now)}
                    </span>
                  </div>
                )}
                {(() => {
                  const attr = attributions.data?.[message.whatsapp_message_id];
                  const isApprovedAi = attr?.source === "ai_approved";
                  return (
                    <MessageBubble
                      message={message}
                      showSender={group}
                      byAi={aiSent.data?.has(message.whatsapp_message_id) ?? false}
                      senderName={attr?.senderName ?? null}
                      approvedBy={isApprovedAi ? attr.senderName : null}
                    />
                  );
                })()}
              </Fragment>
            );
          })}
          {conversationNotes.map((note) => (
            <InternalNoteBubble
              key={note.id}
              note={note}
              deleting={deletingNoteId === note.id}
              onDelete={(noteId) => {
                setDeletingNoteId(noteId);
                void deleteNoteFn({ data: { noteId } })
                  .then(async (res) => {
                    if (!res.ok) {
                      toast.error(res.error);
                      return;
                    }
                    await queryClient.invalidateQueries({ queryKey: AGENT_SETTINGS_KEY });
                  })
                  .finally(() => setDeletingNoteId(null));
              }}
            />
          ))}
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
                  <>
                    {myDisplayName && (
                      <span className="mr-0.5 font-medium text-foreground/75">
                        {myDisplayName} ·
                      </span>
                    )}
                    <DeliveryTicks status="pending" />
                  </>
                )
              }
            >
              {item.text}
            </Bubble>
          ))}
        </div>
        <div ref={bottom} />
      </div>

      {cards.length > 0 && (
        <div className="space-y-2 px-2.5 pb-1 pt-2 sm:px-6 sm:pt-3">
          {cards.map((reply) => (
            <AiReplyCard
              key={reply.id}
              reply={reply}
              onUse={(text) => setInserted({ key: Date.now(), text })}
            />
          ))}
        </div>
      )}

      <Composer
        disabled={!connected}
        disabledReason={
          connected ? null : "WhatsApp isn't connected, so messages can't be sent right now."
        }
        inserted={inserted}
        cannedReplies={settings.data?.knowledge.cannedReplies ?? []}
        teamMembers={teamMemberNames}
        onSend={send}
        onSendMedia={sendMedia}
        onAddNote={async (text, mentions) => {
          const res = await saveNoteFn({ data: { conversationId, text, mentions } });
          if (!res.ok) {
            toast.error(res.error);
            return;
          }
          await queryClient.invalidateQueries({ queryKey: AGENT_SETTINGS_KEY });
          toast.success("Internal note saved.");
        }}
        onDraft={async (instructions) => {
          const result = await askAi({ data: { conversationId, instructions, store: false } });
          if (result.error !== null || !result.text)
            throw new Error(result.error ?? "The assistant couldn't write a reply.");
          return result.text;
        }}
      />
    </div>
  );
}
