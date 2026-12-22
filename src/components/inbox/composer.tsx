import { FileUp, Loader2, Mic, PenLine, SendHorizontal, Smile, Square, X } from "lucide-react";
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
  onSendMedia,
  onDraft,
  inserted,
  placeholder = "Write a message",
}: {
  disabled: boolean;
  disabledReason: string | null;
  onSend: (text: string) => void;
  onSendMedia: (media: {
    type: "image" | "audio" | "document";
    data: string;
    mimeType: string;
    fileName?: string;
    caption?: string;
  }) => void;
  /** Asks the assistant for a reply; the result lands in the message box, nothing is sent. */
  onDraft: (instructions: string) => Promise<string>;
  /** Text placed into the box from outside (a used suggestion). */
  inserted?: InsertedText | null;
  placeholder?: string;
}) {
  const [text, setText] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [mediaDraft, setMediaDraft] = useState<{
    type: "image" | "document";
    data: string;
    mimeType: string;
    fileName?: string;
  } | null>(null);
  const [mediaCaption, setMediaCaption] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const recordingStream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const canSend = !disabled && text.trim().length > 0 && text.length <= 4096;

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setRecordingSeconds((seconds) => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(
    () => () => {
      recordingStream.current?.getTracks().forEach((track) => track.stop());
    },
    [],
  );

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

  const readFile = (file: File, type: "image" | "document") => {
    if (file.size > 6 * 1024 * 1024) return;
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result ?? "");
      const comma = value.indexOf(",");
      if (comma >= 0) {
        setMediaDraft({
          type,
          data: value.slice(comma + 1),
          mimeType: file.type || "application/octet-stream",
          fileName: file.name,
        });
        setMediaCaption("");
      }
    };
    reader.readAsDataURL(file);
  };

  const sendMedia = () => {
    if (!mediaDraft || disabled) return;
    onSendMedia({
      ...mediaDraft,
      ...(mediaCaption.trim() ? { caption: mediaCaption.trim() } : {}),
    });
    setMediaDraft(null);
    setMediaCaption("");
  };

  const toggleRecording = async () => {
    if (recording && recorder.current) {
      recorder.current.stop();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setRecordingError("Voice recording is not supported in this browser.");
      return;
    }
    try {
      setRecordingError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const next = new MediaRecorder(stream);
      chunks.current = [];
      next.ondataavailable = (event) => {
        if (event.data.size) chunks.current.push(event.data);
      };
      next.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        recordingStream.current = null;
        const blob = new Blob(chunks.current, { type: next.mimeType || "audio/ogg" });
        const reader = new FileReader();
        reader.onload = () => {
          const value = String(reader.result ?? "");
          onSendMedia({
            type: "audio",
            data: value.slice(value.indexOf(",") + 1),
            mimeType: blob.type,
          });
        };
        reader.readAsDataURL(blob);
        setRecording(false);
        setRecordingSeconds(0);
        recorder.current = null;
      };
      recorder.current = next;
      next.start();
      setRecordingSeconds(0);
      setRecording(true);
      recordingStream.current = stream;
    } catch (error) {
      setRecordingError(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Allow microphone access in your browser to record a voice note."
          : "Could not start voice recording.",
      );
    }
  };

  const cancelRecording = () => {
    const current = recorder.current;
    if (!current) return;
    current.onstop = null;
    recordingStream.current?.getTracks().forEach((track) => track.stop());
    recordingStream.current = null;
    current.stop();
    recorder.current = null;
    chunks.current = [];
    setRecording(false);
    setRecordingSeconds(0);
  };

  const recordingTime = `${String(Math.floor(recordingSeconds / 60)).padStart(2, "0")}:${String(recordingSeconds % 60).padStart(2, "0")}`;

  return (
    <div className="w-full min-w-0 shrink-0 overflow-hidden border-t border-border bg-chat px-2 pb-2.5 pt-2 sm:px-3 sm:pb-3 sm:pt-2.5">
      {disabledReason && (
        <p className="mx-auto mb-2 max-w-3xl px-2 text-xs text-muted-foreground">
          {disabledReason}
        </p>
      )}
      {mediaDraft && (
        <div className="mx-auto mb-2 flex max-w-3xl items-end gap-2 rounded-xl border border-border bg-card p-2 shadow-soft">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">
              {mediaDraft.fileName || (mediaDraft.type === "image" ? "Image" : "Document")}
            </p>
            <Textarea
              aria-label="Media caption"
              placeholder="Add a caption…"
              rows={1}
              maxLength={1024}
              value={mediaCaption}
              onChange={(event) => setMediaCaption(event.target.value)}
              className="mt-1 min-h-8 resize-none border-0 bg-transparent px-0 py-1 text-sm shadow-none focus-visible:ring-0"
            />
          </div>
          <Button type="button" size="sm" onClick={sendMedia}>
            Send
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Remove attachment"
            onClick={() => {
              setMediaDraft(null);
              setMediaCaption("");
            }}
          >
            <span aria-hidden>×</span>
          </Button>
        </div>
      )}
      {recordingError && (
        <p role="alert" className="mx-auto mb-2 max-w-3xl px-2 text-xs text-destructive">
          {recordingError}
        </p>
      )}
      {recording && (
        <div className="mx-auto mb-2 flex max-w-3xl items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm">
          <span className="size-2 animate-pulse rounded-full bg-destructive" aria-hidden />
          <span className="font-medium text-foreground">Recording voice note</span>
          <span className="font-mono text-xs text-muted-foreground" aria-live="polite">
            {recordingTime}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Cancel recording"
            className="ml-auto size-8 rounded-full"
            onClick={cancelRecording}
          >
            <X />
          </Button>
          <Button type="button" size="sm" onClick={() => recorder.current?.stop()}>
            <Square /> Stop & send
          </Button>
        </div>
      )}
      <form
        className="mx-auto flex w-full min-w-0 max-w-3xl items-end gap-0.5 overflow-hidden rounded-[20px] border border-border bg-card py-1 pl-1 pr-1.5 shadow-soft transition-colors focus-within:border-primary/40 sm:gap-1 sm:rounded-[22px] sm:py-1.5 sm:pl-1.5 sm:pr-2"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) readFile(file, "image");
            event.currentTarget.value = "";
          }}
        />
        <input
          id="document-upload"
          type="file"
          accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) readFile(file, "document");
            event.currentTarget.value = "";
          }}
        />
        <Popover open={attachOpen} onOpenChange={setAttachOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Attach file"
              disabled={disabled || recording}
              className="size-8 shrink-0 rounded-full text-muted-foreground sm:size-9"
            >
              <FileUp />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" side="top" className="w-44 p-1">
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
              onClick={() => {
                setAttachOpen(false);
                fileInput.current?.click();
              }}
            >
              {" "}
              <span aria-hidden>▧</span> Image
            </button>
            <label
              htmlFor="document-upload"
              onClick={() => setAttachOpen(false)}
              className="flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
            >
              <span aria-hidden>▤</span> Document
            </label>
          </PopoverContent>
        </Popover>
        <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Add an emoji"
              disabled={disabled}
              className="size-8 shrink-0 rounded-full text-muted-foreground sm:size-9"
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
          className="max-h-40 min-h-9 w-0 min-w-0 flex-1 resize-none border-0 bg-transparent px-1 py-2 shadow-none focus-visible:ring-0 [field-sizing:content]"
        />

        <Popover open={askOpen} onOpenChange={setAskOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Ask the AI for a reply"
              className="size-8 shrink-0 rounded-full text-muted-foreground sm:size-9"
            >
              <PenLine />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            side="top"
            className="w-[calc(100vw-1.5rem)] max-w-80 space-y-3"
          >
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
          type="button"
          variant={recording ? "secondary" : "ghost"}
          size="icon"
          aria-label={recording ? "Stop recording" : "Record voice note"}
          disabled={disabled}
          className="size-8 shrink-0 rounded-full text-muted-foreground sm:size-9"
          onClick={() => void toggleRecording()}
        >
          {recording ? <Square /> : <Mic />}
        </Button>

        <Button
          type="submit"
          size="icon"
          aria-label="Send"
          disabled={!canSend || Boolean(mediaDraft)}
          className="size-8 shrink-0 rounded-full sm:size-9"
        >
          <SendHorizontal />
        </Button>
      </form>
    </div>
  );
}
