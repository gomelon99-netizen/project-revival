import { Loader2, SendHorizontal, Smile, Sparkles } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";

const EMOJIS = [
  "😀",
  "😂",
  "🥲",
  "😊",
  "😍",
  "😘",
  "😎",
  "🤔",
  "😅",
  "😭",
  "😡",
  "🥳",
  "👍",
  "👎",
  "🙏",
  "👏",
  "💪",
  "🤝",
  "👋",
  "✌️",
  "🙌",
  "🤞",
  "👀",
  "💯",
  "❤️",
  "🔥",
  "✨",
  "🎉",
  "✅",
  "❌",
  "⭐",
  "⏰",
  "📍",
  "📞",
  "📎",
  "☕",
];

export function Composer({
  disabled,
  disabledReason,
  onSend,
  onDraft,
}: {
  disabled: boolean;
  disabledReason: string | null;
  onSend: (text: string) => void;
  /** Asks the assistant for a reply that follows the given instructions; the result lands in the message box. */
  onDraft: (instructions: string) => Promise<string>;
}) {
  const [text, setText] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const canSend = !disabled && text.trim().length > 0 && text.length <= 4096;

  const send = () => {
    if (!canSend) return;
    onSend(text.trim());
    setText("");
    input.current?.focus();
  };

  const draft = () => {
    if (drafting) return;
    setDrafting(true);
    setDraftError(null);
    onDraft(instructions.trim())
      .then((reply) => {
        setText(reply);
        setDraftOpen(false);
        input.current?.focus();
      })
      .catch((error: unknown) => {
        setDraftError(
          error instanceof Error ? error.message : "The assistant couldn't draft a reply.",
        );
      })
      .finally(() => setDrafting(false));
  };

  return (
    <div className="border-t border-border bg-card px-3 py-3">
      {disabledReason && (
        <p className="mb-2 px-1 text-xs text-muted-foreground">{disabledReason}</p>
      )}
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Add emoji"
              disabled={disabled}
              className="shrink-0"
            >
              <Smile />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" side="top" className="w-72 p-2">
            <div className="grid grid-cols-9 gap-0.5">
              {EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="flex size-7 items-center justify-center rounded-md text-lg hover:bg-muted"
                  onClick={() => {
                    setText((current) => current + emoji);
                    setEmojiOpen(false);
                    input.current?.focus();
                  }}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
        <Popover open={draftOpen} onOpenChange={setDraftOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Draft a reply with AI"
              className="shrink-0"
            >
              <Sparkles />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" side="top" className="w-80 space-y-3">
            <div>
              <p className="text-sm font-medium text-foreground">Draft a reply with AI</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                The assistant reads this conversation and writes a reply for you to check. Nothing
                is sent until you press Send.
              </p>
            </div>
            <Textarea
              aria-label="Reply instructions"
              placeholder="Optional: say what the reply should do, e.g. “Confirm Friday at 3pm, keep it friendly”"
              rows={3}
              maxLength={1000}
              value={instructions}
              disabled={drafting}
              onChange={(event) => setInstructions(event.target.value)}
              className="resize-none"
            />
            {draftError && (
              <p role="alert" className="text-xs text-destructive">
                {draftError}
              </p>
            )}
            {text.trim().length > 0 && !drafting && (
              <p className="text-xs text-muted-foreground">
                This replaces what's in the message box.
              </p>
            )}
            <Button type="button" size="sm" className="w-full" disabled={drafting} onClick={draft}>
              {drafting ? <Loader2 className="animate-spin" /> : <Sparkles />}
              {drafting ? "Writing…" : "Write draft"}
            </Button>
          </PopoverContent>
        </Popover>
        <Textarea
          ref={input}
          aria-label="Message"
          placeholder="Type a message"
          rows={1}
          value={text}
          disabled={disabled}
          maxLength={4096}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // Enter sends; Shift + Enter starts a new line. Enter while composing accented text is left alone.
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              send();
            }
          }}
          className="max-h-40 min-h-9 flex-1 resize-none rounded-2xl bg-muted [field-sizing:content]"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Send"
          disabled={!canSend}
          className="shrink-0 rounded-full"
        >
          <SendHorizontal />
        </Button>
      </form>
    </div>
  );
}
