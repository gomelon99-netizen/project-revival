import { useQuery } from "@tanstack/react-query";
import { Check, Copy, KeyRound, MessageSquarePlus, Search, Send } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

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
import { displayName, isGroupJid, jidPhone, listTime, previewText } from "@/lib/format";
import { conversationsQuery, otpMessagesQuery } from "@/lib/inbox-queries";
import { extractOtpCode } from "@/lib/otp";
import { cn } from "@/lib/utils";

const FILTERS: { key: InboxFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "needs_you", label: "Needs you" },
  { key: "otp", label: "OTP" },
  { key: "ai", label: "AI" },
  { key: "groups", label: "Groups" },
  { key: "done", label: "Done" },
];

export function ConversationList({
  selectedId,
  onSelect,
  onNewChat,
  onBulkSend,
  canStartChat,
  canBulkSend,
}: {
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onBulkSend: () => void;
  canStartChat: boolean;
  canBulkSend?: boolean | undefined;
}) {
  const [text, setText] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const now = useNow();

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(text), 250);
    return () => window.clearTimeout(timer);
  }, [text]);

  const conversations = useQuery(conversationsQuery(search));
  const otpMessages = useQuery(otpMessagesQuery());
  const settings = useQuery(agentSettingsQuery());
  const mode = settings.data?.mode ?? "hybrid";

  const filteredOtp = useMemo(() => {
    const items = otpMessages.data ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return items;
    return items.filter((item) => {
      const code = extractOtpCode(item.content) ?? "";
      return (
        (item.contactName ?? "").toLowerCase().includes(term) ||
        item.whatsappJid.toLowerCase().includes(term) ||
        item.content.toLowerCase().includes(term) ||
        code.toLowerCase().includes(term)
      );
    });
  }, [otpMessages.data, search]);

  const counts = useMemo(() => {
    const rows = conversations.data ?? [];
    return {
      unread: rows.filter((row) => row.unread_count > 0).length,
      needs_you: rows.filter((row) => matchesFilter(row, "needs_you", mode)).length,
      otp: filteredOtp.length,
    };
  }, [conversations.data, mode, filteredOtp.length]);

  const visible = useMemo(
    () => (conversations.data ?? []).filter((row) => matchesFilter(row, filter, mode)),
    [conversations.data, filter, mode],
  );

  const handleCopyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      toast.success(`Copied ${code}`);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 1800);
    } catch {
      toast.error("Couldn't copy code to clipboard.");
    }
  };

  const bulkAllowed = canBulkSend ?? canStartChat;

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col">
      <div className="flex items-center justify-between gap-2 px-4 pt-4">
        <h1 className="text-lg font-semibold tracking-tight text-foreground">Conversations</h1>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            title="Bulk send"
            aria-label="Bulk send messages"
            onClick={onBulkSend}
            disabled={!bulkAllowed}
            className="size-8 rounded-md"
          >
            <Send className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            title="New chat"
            aria-label="Start a new chat"
            onClick={onNewChat}
            disabled={!canStartChat}
            className="size-8 rounded-md"
          >
            <MessageSquarePlus className="size-4" />
          </Button>
        </div>
      </div>

      <div className="px-4 pb-2 pt-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="Search conversations"
            placeholder={filter === "otp" ? "Search codes or sender" : "Search by name or number"}
            value={text}
            onChange={(event) => setText(event.target.value)}
            className="h-9 rounded-md border-border bg-background pl-8 text-sm shadow-none"
          />
        </div>
      </div>

      <div
        className="flex gap-1 overflow-x-auto border-b border-border px-3 pb-2 pt-1 [scrollbar-width:none]"
        role="tablist"
        aria-label="Filter conversations"
      >
        {FILTERS.map((item) => {
          const count =
            item.key === "unread"
              ? counts.unread
              : item.key === "needs_you"
                ? counts.needs_you
                : item.key === "otp"
                  ? counts.otp
                  : 0;
          const active = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(item.key)}
              className={cn(
                "shrink-0 rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                active && "bg-foreground text-background hover:bg-foreground hover:text-background",
              )}
            >
              {item.label}
              {count > 0 && (
                <span
                  className={cn(
                    "ml-1.5 font-mono text-[10.5px] tabular-nums",
                    active
                      ? "text-background/75"
                      : item.key === "needs_you"
                        ? "text-clay"
                        : "text-muted-foreground",
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {filter === "otp" ? (
          <>
            {otpMessages.isPending && (
              <div className="space-y-2 px-2">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="space-y-2 rounded-lg border border-border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <Skeleton className="h-3.5 w-2/5" />
                      <Skeleton className="h-3 w-12" />
                    </div>
                    <Skeleton className="h-7 w-28" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                ))}
              </div>
            )}

            {otpMessages.isError && (
              <div className="px-3 py-8 text-center text-sm text-muted-foreground">
                <p>Verification codes couldn't be loaded.</p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 rounded-md"
                  onClick={() => otpMessages.refetch()}
                >
                  Try again
                </Button>
              </div>
            )}

            {otpMessages.isSuccess && filteredOtp.length === 0 && (
              <div className="flex flex-col items-center px-4 py-10 text-center">
                <KeyRound className="mb-2 size-5 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">
                  {search ? "No matching codes" : "No OTP codes yet"}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {search
                    ? "Try a different sender name, number, or code."
                    : "Incoming verification and one-time passcode messages appear here with one-click copy."}
                </p>
              </div>
            )}

            <ul className="space-y-1.5">
              {filteredOtp.map((item) => {
                const code = extractOtpCode(item.content);
                const label =
                  item.contactName?.trim() ||
                  (isGroupJid(item.whatsappJid)
                    ? "Group chat"
                    : jidPhone(item.whatsappJid) || "Unknown sender");
                const selected = item.conversationId === selectedId;
                const copied = copiedId === item.id;
                return (
                  <li key={item.id}>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelect(item.conversationId)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          onSelect(item.conversationId);
                        }
                      }}
                      className={cn(
                        "cursor-pointer rounded-lg border border-border bg-card p-3 text-left transition-colors hover:bg-muted/50",
                        selected && "border-foreground/40 bg-muted/40",
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <ContactAvatar
                          name={label}
                          jid={item.whatsappJid}
                          pictureUrl={item.profilePictureUrl}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-sm font-medium text-foreground">
                              {label}
                            </span>
                            <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                              {now ? listTime(item.sentAt, now) : ""}
                            </span>
                          </div>
                          {code && (
                            <div className="mt-1.5 flex items-center gap-2">
                              <span className="rounded border border-border bg-background px-2 py-0.5 font-mono text-sm font-semibold tracking-wider text-foreground">
                                {code}
                              </span>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 rounded-md px-2 text-xs"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void handleCopyCode(item.id, code);
                                }}
                              >
                                {copied ? (
                                  <>
                                    <Check className="size-3" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="size-3" />
                                    Copy
                                  </>
                                )}
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                        {item.content}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <>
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
                  className="mt-3 rounded-md"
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
                  : filter === "unread"
                    ? "You're all caught up. No unread messages."
                    : filter === "needs_you"
                      ? "Nothing needs you right now. Nice."
                      : filter === "ai"
                        ? "No chat is set to AI handling yet."
                        : filter === "groups"
                          ? "No group conversations synced yet."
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
                        "grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-muted/70",
                        selected && "bg-muted hover:bg-muted",
                      )}
                    >
                      <ContactAvatar
                        name={name}
                        jid={conversation.whatsapp_jid}
                        pictureUrl={conversation.profile_picture_url}
                      />
                      <span className="min-w-0">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-foreground">
                            {name}
                          </span>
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
                        {state !== "you" && (
                          <StateChip state={state} className="hidden sm:inline-flex" />
                        )}
                        <span className="text-xs text-muted-foreground">
                          {conversation.last_message_at && now
                            ? listTime(conversation.last_message_at, now)
                            : ""}
                        </span>
                        {conversation.unread_count > 0 ? (
                          <span
                            aria-label={`${conversation.unread_count} unread`}
                            className="flex h-5 min-w-5 items-center justify-center rounded-md bg-foreground px-1.5 font-mono text-[11px] font-semibold text-background"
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
          </>
        )}
      </div>
    </div>
  );
}
