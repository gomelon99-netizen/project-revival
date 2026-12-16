import { useQuery } from "@tanstack/react-query";
import { MessageSquarePlus, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { StateChip } from "@/components/agent/handling-menu";
import { ContactAvatar } from "@/components/inbox/contact-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useNow } from "@/hooks/use-now";
import {
  agentSettingsQuery,
  chatState,
  matchesFilter,
  type InboxFilter,
} from "@/lib/agent/queries";
import { displayName, listTime, previewText } from "@/lib/format";
import { conversationsQuery } from "@/lib/inbox-queries";
import { cn } from "@/lib/utils";

const FILTERS: { key: InboxFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "needs_you", label: "Needs you" },
  { key: "ai", label: "AI" },
  { key: "done", label: "Done" },
];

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
  const [filter, setFilter] = useState<InboxFilter>("all");
  const now = useNow();

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(text), 250);
    return () => window.clearTimeout(timer);
  }, [text]);

  const conversations = useQuery(conversationsQuery(search));
  const settings = useQuery(agentSettingsQuery());
  const mode = settings.data?.mode ?? "hybrid";

  const counts = useMemo(() => {
    const rows = conversations.data ?? [];
    return {
      needs_you: rows.filter((row) => matchesFilter(row, "needs_you", mode)).length,
    };
  }, [conversations.data, mode]);

  const visible = useMemo(
    () => (conversations.data ?? []).filter((row) => matchesFilter(row, filter, mode)),
    [conversations.data, filter, mode],
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-2 px-4 pt-4">
        <h1 className="text-xl text-foreground">Conversations</h1>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Start a new chat"
          onClick={onNewChat}
          disabled={!canStartChat}
          className="rounded-full"
        >
          <MessageSquarePlus />
        </Button>
      </div>

      <div className="px-4 pb-2 pt-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search conversations"
            placeholder="Search by name or number"
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="rounded-full border-transparent bg-muted pl-9 shadow-none"
          />
        </div>
      </div>

      <div
        className="flex gap-1 overflow-x-auto px-4 pb-2 pt-1 [scrollbar-width:none]"
        role="tablist"
        aria-label="Filter conversations"
      >
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={filter === item.key}
            onClick={() => setFilter(item.key)}
            className={cn(
              "shrink-0 rounded-full px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
              filter === item.key &&
                "bg-foreground text-background hover:bg-foreground hover:text-background",
            )}
          >
            {item.label}
            {item.key === "needs_you" && counts.needs_you > 0 && (
              <span
                className={cn("ml-1.5", filter === item.key ? "text-background/70" : "text-clay")}
              >
                {counts.needs_you}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {conversations.isPending && (
          <div className="space-y-1 px-2">
            {[0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center gap-3 py-2.5">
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
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => conversations.refetch()}
            >
              Try again
            </Button>
          </div>
        )}

        {conversations.isSuccess && visible.length === 0 && (
          <p className="px-4 py-10 text-center text-sm leading-relaxed text-muted-foreground">
            {search
              ? "No conversations match your search."
              : filter === "needs_you"
                ? "Nothing needs you right now. Nice."
                : filter === "ai"
                  ? "No chat is set to AI handling yet."
                  : filter === "done"
                    ? "No resolved conversations yet."
                    : "No conversations yet. New and recent chats appear here as WhatsApp syncs them."}
          </p>
        )}

        <ul className="space-y-0.5">
          {visible.map((conversation) => {
            const name = displayName(conversation);
            const state = chatState(conversation.handling, mode);
            const selected = conversation.id === selectedId;
            return (
              <li key={conversation.id}>
                <button
                  type="button"
                  onClick={() => onSelect(conversation.id)}
                  aria-current={selected ? "true" : undefined}
                  className={cn(
                    "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted/70",
                    selected && "bg-card shadow-soft hover:bg-card",
                  )}
                >
                  <ContactAvatar
                    name={name}
                    jid={conversation.whatsapp_jid}
                    pictureUrl={conversation.profile_picture_url}
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-foreground">{name}</span>
                      {state !== "you" && (
                        <StateChip state={state} className="hidden shrink-0 sm:inline-flex" />
                      )}
                    </span>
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
                      {conversation.last_message_at && now
                        ? listTime(conversation.last_message_at, now)
                        : ""}
                    </span>
                    {conversation.unread_count > 0 ? (
                      <span
                        aria-label={`${conversation.unread_count} unread`}
                        className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground"
                      >
                        {conversation.unread_count > 99 ? "99+" : conversation.unread_count}
                      </span>
                    ) : (
                      state !== "you" && <StateChip state={state} className="sm:hidden" />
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
