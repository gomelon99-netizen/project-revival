import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { ChatWindow, EmptyChat } from "@/components/inbox/chat-window";
import { ConnectPanel } from "@/components/inbox/connect-panel";
import { ConversationList } from "@/components/inbox/conversation-list";
import { NewChatDialog } from "@/components/inbox/new-chat-dialog";
import { useWhatsApp } from "@/hooks/use-whatsapp";
import { cn } from "@/lib/utils";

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

  const status = whatsapp.phase === "ready" ? whatsapp.snapshot?.status : undefined;
  // The inbox stays on screen through a brief connection drop; anything else shows the connection screen.
  if (status !== "connected" && status !== "reconnecting") return <ConnectPanel />;

  const openChat = (id: string) => navigate({ search: { chat: id } });
  const closeChat = () => navigate({ search: {} });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {status === "reconnecting" && (
        <p role="status" className="border-b border-border bg-warning/15 px-4 py-2 text-center text-sm text-foreground">
          Connection to WhatsApp dropped. Reconnecting…
        </p>
      )}
      <div className="grid min-h-0 flex-1 md:grid-cols-[20rem_minmax(0,1fr)] md:gap-3 md:p-3">
        <section
          aria-label="Conversations"
          className={cn(
            "min-h-0 bg-card md:block md:overflow-hidden md:rounded-2xl md:border md:border-border",
            chat && "hidden",
          )}
        >
          <ConversationList
            selectedId={chat ?? null}
            onSelect={openChat}
            onNewChat={() => setNewChatOpen(true)}
            canStartChat={status === "connected"}
          />
        </section>
        <section
          aria-label="Chat"
          className={cn(
            "min-h-0 md:block md:overflow-hidden md:rounded-2xl md:border md:border-border",
            !chat && "hidden",
          )}
        >
          {chat ? <ChatWindow key={chat} conversationId={chat} onBack={closeChat} /> : <EmptyChat />}
        </section>
      </div>
      <NewChatDialog open={newChatOpen} onOpenChange={setNewChatOpen} onOpened={openChat} />
    </div>
  );
}
