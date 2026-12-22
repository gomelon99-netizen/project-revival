import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { BulkSendDialog } from "@/components/inbox/bulk-send-dialog";
import { ChatWindow, EmptyChat } from "@/components/inbox/chat-window";
import { ConnectPanel } from "@/components/inbox/connect-panel";
import { ConversationList } from "@/components/inbox/conversation-list";
import { NewChatDialog } from "@/components/inbox/new-chat-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useWhatsApp } from "@/hooks/use-whatsapp";
import { cn } from "@/lib/utils";

function InboxSkeleton() {
  return (
    <div className="grid min-h-0 w-full flex-1 grid-cols-[minmax(0,1fr)] overflow-hidden p-0 md:grid-cols-[17rem_minmax(0,1fr)] md:gap-3 md:p-3 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="flex min-h-0 min-w-0 flex-col gap-3 bg-card p-4 md:rounded-2xl md:border md:border-border">
        <div className="flex items-center justify-between gap-2">
          <Skeleton className="h-6 w-32" />
          <div className="flex gap-1.5">
            <Skeleton className="size-8 rounded-md" />
            <Skeleton className="size-8 rounded-md" />
          </div>
        </div>
        <Skeleton className="h-9 w-full rounded-lg" />
        <div className="flex gap-1.5 overflow-hidden">
          <Skeleton className="h-7 w-12 shrink-0 rounded-full" />
          <Skeleton className="h-7 w-16 shrink-0 rounded-full" />
          <Skeleton className="h-7 w-20 shrink-0 rounded-full" />
        </div>
        <div className="space-y-3 pt-2">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-10 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex justify-between gap-2">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-10" />
                </div>
                <Skeleton className="h-3 w-4/5" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="hidden min-h-0 min-w-0 flex-col rounded-2xl border border-border bg-chat p-4 md:flex">
        <div className="flex items-center gap-3 border-b border-border pb-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <div className="flex-1 space-y-3 py-6">
          <Skeleton className="h-10 w-52 rounded-2xl" />
          <Skeleton className="ml-auto h-10 w-60 rounded-2xl" />
          <Skeleton className="h-14 w-64 rounded-2xl" />
        </div>
        <Skeleton className="h-11 w-full rounded-full" />
      </div>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/inbox")({
  validateSearch: (search: Record<string, unknown>): { chat?: string } => {
    const chat = search["chat"];
    return typeof chat === "string" && /^[0-9a-f-]{36}$/i.test(chat) ? { chat } : {};
  },
  head: () => ({
    meta: [
      { title: "Conversations — Relay" },
      { name: "description", content: "Read and answer your WhatsApp conversations." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: InboxPage,
});

function InboxPage() {
  const whatsapp = useWhatsApp();
  const { chat } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [bulkSendOpen, setBulkSendOpen] = useState(false);
  const [visibleChat, setVisibleChat] = useState<string | null>(chat ?? null);

  useEffect(() => {
    setVisibleChat(chat ?? null);
  }, [chat]);

  if (whatsapp.phase === "loading") return <InboxSkeleton />;

  const status = whatsapp.phase === "ready" ? whatsapp.snapshot?.status : undefined;
  // The inbox stays on screen through a brief connection drop; anything else shows the connection screen.
  if (status !== "connected" && status !== "reconnecting") return <ConnectPanel />;

  const openChat = (id: string) => {
    setVisibleChat(id);
    void navigate({ search: { chat: id } });
  };
  const closeChat = () => {
    setVisibleChat(null);
    void navigate({ search: {} });
  };

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-x-hidden">
      {status === "reconnecting" && (
        <p
          role="status"
          className="border-b border-border bg-warning/15 px-4 py-2 text-center text-sm text-foreground"
        >
          Connection to WhatsApp dropped. Reconnecting…
        </p>
      )}
      <div className="grid min-h-0 w-full min-w-0 flex-1 grid-cols-[minmax(0,1fr)] md:grid-cols-[17rem_minmax(0,1fr)] md:gap-3 md:p-3 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <section
          aria-label="Conversations"
          className={cn(
            "min-h-0 min-w-0 overflow-hidden bg-card md:block md:rounded-2xl md:border md:border-border",
            visibleChat && "hidden",
          )}
        >
          <ConversationList
            selectedId={visibleChat}
            onSelect={openChat}
            onNewChat={() => setNewChatOpen(true)}
            onBulkSend={() => setBulkSendOpen(true)}
            canStartChat={status === "connected"}
          />
        </section>
        <section
          aria-label="Chat"
          className={cn(
            "min-h-0 min-w-0 overflow-hidden md:block md:rounded-2xl md:border md:border-border",
            !visibleChat && "hidden",
          )}
        >
          {visibleChat ? (
            <ChatWindow key={visibleChat} conversationId={visibleChat} onBack={closeChat} />
          ) : (
            <EmptyChat />
          )}
        </section>
      </div>
      <NewChatDialog open={newChatOpen} onOpenChange={setNewChatOpen} onOpened={openChat} />
      <BulkSendDialog open={bulkSendOpen} onOpenChange={setBulkSendOpen} />
    </div>
  );
}
