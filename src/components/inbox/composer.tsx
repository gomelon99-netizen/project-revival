import { SendHorizontal, Smile } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";

const EMOJIS = [
  "😀", "😂", "🥲", "😊", "😍", "😘", "😎", "🤔", "😅", "😭", "😡", "🥳",
  "👍", "👎", "🙏", "👏", "💪", "🤝", "👋", "✌️", "🙌", "🤞", "👀", "💯",
  "❤️", "🔥", "✨", "🎉", "✅", "❌", "⭐", "⏰", "📍", "📞", "📎", "☕",
];

export function Composer({
  disabled,
  disabledReason,
  onSend,
}: {
  disabled: boolean;
  disabledReason: string | null;
  onSend: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const canSend = !disabled && text.trim().length > 0 && text.length <= 4096;

  const send = () => {
    if (!canSend) return;
    onSend(text.trim());
    setText("");
    input.current?.focus();
  };

  return (
    <div className="border-t border-border bg-card px-3 py-3">
      {disabledReason && <p className="mb-2 px-1 text-xs text-muted-foreground">{disabledReason}</p>}
      <form
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" size="icon" aria-label="Add emoji" disabled={disabled} className="shrink-0">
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
        <Button type="submit" size="icon" aria-label="Send" disabled={!canSend} className="shrink-0 rounded-full">
          <SendHorizontal />
        </Button>
      </form>
    </div>
  );
}
