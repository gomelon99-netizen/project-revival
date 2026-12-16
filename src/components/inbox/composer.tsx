import { Loader2, PenLine, SendHorizontal, Smile } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";

const EMOJIS = [
  "😀",
  "🙂",
  "😊",
  "😍",
  "😎",
  "🤔",
  "😅",
  "😢",
  "🥳",
  "👍",
  "🙏",
  "👏",
  "💪",
  "🤝",
  "👋",
  "✌️",
  "👀",
  "💯",
  "❤️",
  "🔥",
  "✨",
  "🎉",
  "✅",
  "⭐",
  "⏰",
  "📍",
  "📞",
];

export interface InsertedText {
  key: number;
  text: string;
}

export function Composer({
  disabled,
  disabledReason,
  onSend,
  onDraft,
  inserted,
  placeholder = "Write a message",
}: {
  disabled: boolean;
  disabledReason: string | null;
  onSend: (text: string) => void;
  /** Asks the assistant for a reply; the result lands in the message box, nothing is sent. */
  onDraft: (instructions: string) => Promise<string>;
  /** Text placed into the box from outside (a used suggestion). */
  inserted?: InsertedText | null;
  placeholder?: string;
}) {
  const [text, setText] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const canSend = !disabled && text.trim().length > 0 && text.length <= 4096;

  useEffect(() => {
    if (!inserted) return;
    setText(inserted.text);
    input.current?.focus();
  }, [inserted]);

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
        setAskOpen(false);
        input.current?.focus();
      })
      .catch((error: unknown) => {
        setDraftError(
          error instanceof Error ? error.message : "The assistant couldn't write a reply.",
        );
      })
      .finally(() => setDrafting(false));
  };

  return (
    <div className="border-t border-border bg-chat px-2 pb-2.5 pt-2 sm:px-3 sm:pb-3 sm:pt-2.5">
      {disabledReason && (
        <p className="mx-auto mb-2 max-w-3xl px-2 text-xs text-muted-foreground">
          {disabledReason}
        </p>
      )}
      <form
        className="mx-auto flex max-w-3xl items-end gap-0.5 rounded-[20px] border border-border bg-card py-1 pl-1 pr-1.5 shadow-soft transition-colors focus-within:border-primary/40 sm:gap-1 sm:rounded-[22px] sm:py-1.5 sm:pl-1.5 sm:pr-2"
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
              aria-label="Add an emoji"
              disabled={disabled}
              className="shrink-0 rounded-full text-muted-foreground"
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

        <Textarea
          ref={input}
          aria-label="Message"
          placeholder={placeholder}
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
          className="max-h-40 min-h-9 flex-1 resize-none border-0 bg-transparent px-1 py-2 shadow-none focus-visible:ring-0 [field-sizing:content]"
        />

        <Popover open={askOpen} onOpenChange={setAskOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Ask the AI for a reply"
              className="shrink-0 rounded-full text-muted-foreground"
            >
              <PenLine />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" side="top" className="w-[calc(100vw-1.5rem)] max-w-80 space-y-3">
            <div>
              <p className="font-display text-base text-foreground">Ask the AI for a reply</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                It reads this conversation and writes a reply for you to check. Nothing is sent
                until you press send.
              </p>
            </div>
            <Textarea
              aria-label="What should the reply do"
              placeholder="Optional: e.g. “Confirm Friday at 3pm and keep it friendly”"
              rows={3}
              maxLength={500}
              value={instructions}
              disabled={drafting}
              onChange={(event) => setInstructions(event.target.value)}
              className="resize-none text-sm"
            />
            {draftError && (
              <p role="alert" className="text-xs text-destructive">
                {draftError}
              </p>
            )}
            <Button type="button" size="sm" className="w-full" disabled={drafting} onClick={draft}>
              {drafting && <Loader2 className="animate-spin" />}
              {drafting ? "Writing…" : "Write a reply"}
            </Button>
          </PopoverContent>
        </Popover>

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
