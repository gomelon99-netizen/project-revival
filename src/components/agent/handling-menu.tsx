import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Loader2, MoreVertical, SlidersHorizontal } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { setConversationHandling, saveConversationInstructions } from "@/lib/agent/functions";
import {
  agentSettingsQuery,
  CHAT_STATE_LABEL,
  chatState,
  type ChatState,
} from "@/lib/agent/queries";
import { HANDLING_INFO, HANDLINGS, MODES, type Handling } from "@/lib/agent/types";
import { isGroupJid } from "@/lib/format";
import { conversationQuery, type Conversation } from "@/lib/inbox-queries";
import { cn } from "@/lib/utils";

export const STATE_STYLES: Record<ChatState, { dot: string; chip: string }> = {
  ai: { dot: "bg-primary", chip: "bg-accent text-accent-foreground" },
  assisted: { dot: "bg-clay", chip: "bg-clay/15 text-foreground" },
  you: { dot: "bg-muted-foreground/50", chip: "bg-muted text-muted-foreground" },
  waiting: { dot: "bg-warning", chip: "bg-warning/20 text-foreground" },
  follow_up: { dot: "bg-primary", chip: "bg-primary/15 text-foreground" },
  done: { dot: "bg-muted-foreground/30", chip: "bg-muted text-muted-foreground" },
};

export function StateChip({ state, className }: { state: ChatState; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
        STATE_STYLES[state].chip,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", STATE_STYLES[state].dot)} aria-hidden />
      {CHAT_STATE_LABEL[state]}
    </span>
  );
}

const GROUP_BLOCKED: Handling[] = ["ai", "ai_assisted"];

/** The small chip in a chat's header that shows, and changes, who handles this conversation. */
export function HandlingMenu({ conversation }: { conversation: Conversation }) {
  const queryClient = useQueryClient();
  const settings = useQuery(agentSettingsQuery());
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editingInstructions, setEditingInstructions] = useState(false);
  const [instructions, setInstructions] = useState(conversation.ai_instructions ?? "");
  const setHandling = useHandlingSetter();
  const setInstructionsFn = useInstructionsSetter();

  useEffect(() => {
    if (!open) {
      setInstructions(conversation.ai_instructions ?? "");
      setEditingInstructions(false);
    }
  }, [open, conversation.ai_instructions]);

  const mode = settings.data?.mode ?? "hybrid";
  const handling = (conversation.handling as Handling) ?? "default";
  const group = isGroupJid(conversation.whatsapp_jid);
  const modeLabel = MODES.find((item) => item.key === mode)?.label ?? "Hybrid";
  const instructionsDirty = instructions.trim() !== (conversation.ai_instructions ?? "");

  const choose = async (next: Handling) => {
    if (next === handling) return;
    setBusy(true);
    const result = await setHandling({ conversationId: conversation.id, handling: next });
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: conversationQuery(conversation.id).queryKey });
    void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    toast.success(
      next === "default"
        ? `This chat follows your ${modeLabel} mode again.`
        : next === "resolved"
          ? "Marked as resolved. A new message will open it again."
          : `${HANDLING_INFO[next].label} is on for this chat.`,
    );
  };

  const saveInstructions = async () => {
    setBusy(true);
    const result = await setInstructionsFn({ conversationId: conversation.id, instructions });
    setBusy(false);
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: conversationQuery(conversation.id).queryKey });
    toast.success("Saved for this chat.");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex size-9 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Chat actions"
        >
          <MoreVertical className="size-5 text-foreground" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[22rem] space-y-4 p-4">
        <div>
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-base text-foreground">Chat actions</p>
            <StateChip state={chatState(handling, mode)} />
          </div>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            A choice here wins over your account-wide mode. It only affects this conversation.
          </p>
        </div>

        {chatState(handling, mode) === "ai" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            disabled={busy}
            onClick={() => void choose("human")}
          >
            Loop me in
          </Button>
        )}

        <div className="space-y-1.5">
          <label htmlFor="chat-handling" className="text-xs font-medium text-foreground">
            Who handles this chat?
          </label>
          <select
            id="chat-handling"
            value={handling}
            disabled={busy}
            onChange={(event) => void choose(event.target.value as Handling)}
            className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="default">Follow my mode ({modeLabel})</option>
            {HANDLINGS.filter((item) => !(group && GROUP_BLOCKED.includes(item))).map((item) => (
              <option key={item} value={item}>
                {HANDLING_INFO[item].label}
              </option>
            ))}
          </select>
          {group && <p className="text-xs text-muted-foreground">AI handling is unavailable for group chats.</p>}
        </div>

        {!group && (
          <div className="space-y-1.5 border-t border-border pt-3">
            <label htmlFor="chat-instructions" className="text-xs font-medium text-foreground">
              Instructions for this chat
            </label>
              <Textarea
                id="chat-instructions"
              rows={3}
              maxLength={1000}
              value={instructions}
                disabled={busy || !editingInstructions}
              placeholder="Leave empty to use your agent's personality, e.g. “This is my wholesaler, keep it short.”"
              onChange={(event) => setInstructions(event.target.value)}
              className="resize-none text-sm"
            />
            <div className="flex items-center justify-between">
              <Link
                to="/agent"
                className="text-xs text-muted-foreground underline-offset-4 hover:underline"
              >
                Open AI agent settings
              </Link>
              {editingInstructions ? (
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      setInstructions(conversation.ai_instructions ?? "");
                      setEditingInstructions(false);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!instructionsDirty || busy}
                    onClick={async () => {
                      await saveInstructions();
                      setEditingInstructions(false);
                    }}
                  >
                    {busy && <Loader2 className="animate-spin" />}
                    Save
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setEditingInstructions(true)}
                >
                  Edit
                </Button>
              )}
            </div>
          </div>
        )}

        {group && (
          <p className="flex items-center gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
            <SlidersHorizontal className="size-3.5" /> Groups can still be marked human or resolved.
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}

// The server functions are created once per render tree by TanStack; these tiny wrappers keep the
// component above readable while still calling them the supported way.
function useHandlingSetter() {
  const fn = useServerFn(setConversationHandling);
  return (input: { conversationId: string; handling: Handling }) => fn({ data: input });
}

function useInstructionsSetter() {
  const fn = useServerFn(saveConversationInstructions);
  return (input: { conversationId: string; instructions: string }) => fn({ data: input });
}
