import { useQuery } from "@tanstack/react-query";
import { MessageSquarePlus, Search } from "lucide-react";
import { useEffect, useState } from "react";

import { ContactAvatar } from "@/components/inbox/contact-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useNow } from "@/hooks/use-now";
import { displayName, listTime, previewText } from "@/lib/format";
import { conversationsQuery } from "@/lib/inbox-queries";
import { cn } from "@/lib/utils";

export function ConversationList({
  selectedId,
  onSelect,
  onNewChat,
  canStartChat,
}: {
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  canStartChat: boolean;
}) {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const now = useNow();

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(text), 250);
    return () => window.clearTimeout(timer);
  }, [text]);

  const conversations = useQuery(conversationsQuery(search));

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 px-4 pt-4">
        <h1 className="text-lg font-semibold tracking-tight text-foreground">Conversations</h1>
        <Button variant="ghost" size="icon" aria-label="New chat" onClick={onNewChat} disabled={!canStartChat}>
          <MessageSquarePlus />
        </Button>
      </div>
      <div className="relative px-4 py-3">
        <Search className="pointer-events-none absolute left-7 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          aria-label="Search conversations"
          placeholder="Search by name or number"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className="rounded-full bg-muted pl-9"
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {conversations.isPending && (
          <div className="space-y-2 px-2">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center gap-3 py-2">
                <Skeleton className="size-11 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-1/2" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              </div>
            ))}
          </div>
        )}

        {conversations.isError && (
          <div className="px-3 py-8 text-center text-sm text-muted-foreground">
            <p>Your conversations couldn't be loaded.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => conversations.refetch()}>
              Try again
            </Button>
          </div>
        )}

        {conversations.data?.length === 0 && (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            {search
              ? "No conversations match your search."
              : "No conversations yet. New and recent chats appear here as WhatsApp syncs them."}
          </p>
        )}

        <ul className="space-y-0.5">
          {conversations.data?.map((conversation) => {
            const name = displayName(conversation);
            return (
              <li key={conversation.id}>
                <button
                  type="button"
                  onClick={() => onSelect(conversation.id)}
                  aria-current={conversation.id === selectedId ? "true" : undefined}
                  className={cn(
                    "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted",
                    conversation.id === selectedId && "bg-accent hover:bg-accent",
                  )}
                >
                  <ContactAvatar name={name} jid={conversation.whatsapp_jid} pictureUrl={conversation.profile_picture_url} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-foreground">{name}</span>
                    <span
                      className={cn(
                        "block truncate text-sm text-muted-foreground",
                        conversation.unread_count > 0 && "font-medium text-foreground",
                      )}
                    >
                      {previewText(conversation.last_message)}
                    </span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-xs text-muted-foreground">
                      {conversation.last_message_at && now ? listTime(conversation.last_message_at, now) : ""}
                    </span>
                    {conversation.unread_count > 0 && (
                      <span
                        aria-label={`${conversation.unread_count} unread`}
                        className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground"
                      >
                        {conversation.unread_count > 99 ? "99+" : conversation.unread_count}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
