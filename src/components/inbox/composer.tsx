import {
  FileUp,
  Loader2,
  Lock,
  MessageSquare,
  Mic,
  PenLine,
  SendHorizontal,
  Settings2,
  Smile,
  Square,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { ManageCannedRepliesDialog } from "@/components/inbox/manage-canned-replies-dialog";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import type { CannedReply } from "@/lib/agent/types";
import { cn } from "@/lib/utils";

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
  onAddNote,
  cannedReplies = [],
  teamMembers = [],
  inserted,
  placeholder = "Write a message — type / for templates",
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
  /** Saves a private internal team note (never sent to WhatsApp). */
  onAddNote?: ((text: string, mentions: string[]) => Promise<void>) | undefined;
  /** Saved slash-command templates. */
  cannedReplies?: CannedReply[] | undefined;
  /** Display names available for @mentions in internal notes. */
  teamMembers?: string[] | undefined;
  /** Text placed into the box from outside (a used suggestion or drafted quote). */
  inserted?: InsertedText | null;
  placeholder?: string;
}) {
  const [composerMode, setComposerMode] = useState<"reply" | "note">("reply");
  const [text, setText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [templatesDialogOpen, setTemplatesDialogOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [instructions, setInstructions] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingError, setRecordingError] = useState<string | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);
  const [mentionIndex, setMentionIndex] = useState(0);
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

  const isNote = composerMode === "note";
  const canSubmit = isNote
    ? !savingNote && text.trim().length > 0 && text.length <= 2000
    : !disabled && text.trim().length > 0 && text.length <= 4096;

  // Detect active /slash query at end of input (Reply mode only).
  const slashMatch = useMemo(() => {
    if (isNote) return null;
    const match = /(?:^|\s)\/([a-zA-Z0-9_-]*)$/.exec(text);
    return match ? (match[1] ?? "").toLowerCase() : null;
  }, [text, isNote]);

  const filteredTemplates = useMemo(() => {
    if (slashMatch === null) return [];
    return cannedReplies.filter(
      (item) =>
        item.shortcut.toLowerCase().includes(slashMatch) ||
        item.title.toLowerCase().includes(slashMatch) ||
        item.body.toLowerCase().includes(slashMatch),
    );
  }, [cannedReplies, slashMatch]);

  // Detect active @mention query at end of input (Note mode only).
  const mentionMatch = useMemo(() => {
    if (!isNote) return null;
    const match = /(?:^|\s)@([a-zA-Z0-9_.-]*)$/.exec(text);
    return match ? (match[1] ?? "").toLowerCase() : null;
  }, [text, isNote]);

  const filteredMentions = useMemo(() => {
    if (mentionMatch === null) return [];
    return teamMembers.filter((name) => name.toLowerCase().includes(mentionMatch));
  }, [teamMembers, mentionMatch]);

  useEffect(() => {
    setSlashIndex(0);
  }, [slashMatch]);

  useEffect(() => {
    setMentionIndex(0);
  }, [mentionMatch]);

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
    setComposerMode("reply");
    setText(inserted.text);
    input.current?.focus();
  }, [inserted]);

  const applyTemplate = (template: CannedReply) => {
    setText((current) => current.replace(/(^|\s)\/[a-zA-Z0-9_-]*$/, `$1${template.body}`));
    input.current?.focus();
  };

  const applyMention = (name: string) => {
    const clean = name.replace(/\s+/g, ".");
    setText((current) => current.replace(/(^|\s)@[a-zA-Z0-9_.-]*$/, `$1@${clean} `));
    input.current?.focus();
  };

  const submit = async () => {
    if (!canSubmit) return;
    const value = text.trim();
    if (isNote && onAddNote) {
      const mentions = Array.from(value.matchAll(/@([A-Za-z0-9_.-]+)/g))
        .map((m) => m[1] ?? "")
        .filter(Boolean);
      setSavingNote(true);
      try {
        await onAddNote(value, mentions);
        setText("");
      } finally {
        setSavingNote(false);
      }
      input.current?.focus();
      return;
    }
    onSend(value);
    setText("");
    input.current?.focus();
  };

  const draft = () => {
    if (drafting) return;
    setDrafting(true);
    setDraftError(null);
    onDraft(instructions.trim())
      .then((reply) => {
        setComposerMode("reply");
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
    <div className="relative w-full min-w-0 shrink-0 overflow-visible border-t border-border bg-chat px-2 pb-2.5 pt-1.5 sm:px-3 sm:pb-3 sm:pt-2">
      {/* Subtle Reply / Internal Note mode switcher */}
      {onAddNote && (
        <div className="mx-auto mb-1.5 flex max-w-3xl items-center justify-between gap-2 px-1">
          <div className="inline-flex items-center gap-4 text-[11.5px]">
            <button
              type="button"
              onClick={() => setComposerMode("reply")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-0.5 transition-colors",
                !isNote
                  ? "border-primary font-medium text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <MessageSquare className="size-3" />
              Reply
            </button>
            <button
              type="button"
              onClick={() => setComposerMode("note")}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 border-b-2 pb-0.5 transition-colors",
                isNote
                  ? "border-warning font-medium text-warning"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <Lock className="size-3" />
              Internal note
            </button>
          </div>
          {!isNote ? (
            <button
              type="button"
              onClick={() => setTemplatesDialogOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
            >
              <Settings2 className="size-3" />
              Templates
            </button>
          ) : (
            <span className="text-[11px] text-warning/85">Only visible to your team</span>
          )}
        </div>
      )}

      {/* Floating /slash templates menu */}
      {slashMatch !== null && (
        <div className="absolute bottom-full left-2 right-2 z-30 mx-auto mb-1.5 max-w-3xl overflow-hidden rounded-xl border border-border bg-popover shadow-lift sm:left-3 sm:right-3">
          <div className="flex items-center justify-between border-b border-border px-3 py-1.5 text-[11px] text-muted-foreground">
            <span>Slash-command templates</span>
            <button
              type="button"
              onClick={() => setTemplatesDialogOpen(true)}
              className="cursor-pointer font-medium text-primary-ink hover:underline"
            >
              Manage
            </button>
          </div>
          {filteredTemplates.length === 0 ? (
            <div className="flex items-center justify-between px-3 py-2.5 text-xs text-muted-foreground">
              <span>No templates match “/{slashMatch}”.</span>
              <button
                type="button"
                onClick={() => setTemplatesDialogOpen(true)}
                className="cursor-pointer font-medium text-foreground underline"
              >
                Create one
              </button>
            </div>
          ) : (
            <ul className="max-h-52 divide-y divide-border/60 overflow-y-auto">
              {filteredTemplates.map((tpl, idx) => (
                <li key={tpl.id}>
                  <button
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className={cn(
                      "flex w-full cursor-pointer items-baseline justify-between gap-3 px-3 py-2 text-left text-xs transition-colors",
                      idx === slashIndex ? "bg-accent text-accent-foreground" : "hover:bg-muted/60",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-mono font-semibold text-primary-ink">
                        /{tpl.shortcut}
                      </span>
                      <span className="ml-2 font-medium text-foreground">{tpl.title}</span>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {tpl.body}
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Floating @mention menu inside Internal Note mode */}
      {mentionMatch !== null && filteredMentions.length > 0 && (
        <div className="absolute bottom-full left-2 right-2 z-30 mx-auto mb-1.5 max-w-xs overflow-hidden rounded-xl border border-warning/30 bg-popover shadow-lift sm:left-3">
          <div className="border-b border-border px-3 py-1.5 text-[11px] text-muted-foreground">
            Mention a teammate
          </div>
          <ul className="max-h-44 divide-y divide-border/50 overflow-y-auto">
            {filteredMentions.map((name, idx) => (
              <li key={name}>
                <button
                  type="button"
                  onClick={() => applyMention(name)}
                  className={cn(
                    "flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-xs transition-colors",
                    idx === mentionIndex ? "bg-warning/15 text-foreground" : "hover:bg-muted/60",
                  )}
                >
                  <span className="font-medium text-warning">@</span>
                  <span className="truncate font-medium text-foreground">{name}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {disabledReason && !isNote && (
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
        className={cn(
          "mx-auto flex w-full min-w-0 max-w-3xl items-end gap-0.5 overflow-hidden rounded-[20px] border bg-card py-1 pl-1 pr-1.5 shadow-soft transition-colors sm:gap-1 sm:rounded-[22px] sm:py-1.5 sm:pl-1.5 sm:pr-2",
          isNote
            ? "border-warning/40 bg-warning/5 focus-within:border-warning"
            : "border-border focus-within:border-primary/40",
        )}
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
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
        {!isNote && (
          <>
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
          </>
        )}

        <Textarea
          ref={input}
          aria-label={isNote ? "Internal note" : "Message"}
          placeholder={isNote ? "Write a private note… type @ to mention a teammate" : placeholder}
          rows={1}
          value={text}
          disabled={!isNote && disabled}
          maxLength={isNote ? 2000 : 4096}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (filteredTemplates.length > 0 && slashMatch !== null) {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setSlashIndex((i) => (i + 1) % filteredTemplates.length);
                return;
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                setSlashIndex((i) => (i - 1 + filteredTemplates.length) % filteredTemplates.length);
                return;
              }
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                const picked = filteredTemplates[slashIndex];
                if (picked) applyTemplate(picked);
                return;
              }
            }
            if (filteredMentions.length > 0 && mentionMatch !== null) {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setMentionIndex((i) => (i + 1) % filteredMentions.length);
                return;
              }
              if (event.key === "ArrowUp") {
                event.preventDefault();
                setMentionIndex((i) => (i - 1 + filteredMentions.length) % filteredMentions.length);
                return;
              }
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                const picked = filteredMentions[mentionIndex];
                if (picked) applyMention(picked);
                return;
              }
            }
            // Enter sends; Shift + Enter starts a new line.
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void submit();
            }
          }}
          className={cn(
            "max-h-40 min-h-9 w-0 min-w-0 flex-1 resize-none border-0 bg-transparent px-1 py-2 shadow-none focus-visible:ring-0 [field-sizing:content]",
            isNote && "pl-2.5",
          )}
        />

        {!isNote && (
          <>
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
                <Button
                  type="button"
                  size="sm"
                  className="w-full"
                  disabled={drafting}
                  onClick={draft}
                >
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
          </>
        )}

        <Button
          type="submit"
          size="icon"
          aria-label={isNote ? "Save internal note" : "Send"}
          disabled={!canSubmit || (!isNote && Boolean(mediaDraft))}
          className={cn(
            "size-8 shrink-0 rounded-full sm:size-9",
            isNote && "bg-warning text-white hover:bg-warning/90",
          )}
        >
          {savingNote ? (
            <Loader2 className="size-4 animate-spin" />
          ) : isNote ? (
            <Lock className="size-4" />
          ) : (
            <SendHorizontal />
          )}
        </Button>
      </form>

      <ManageCannedRepliesDialog
        open={templatesDialogOpen}
        onOpenChange={setTemplatesDialogOpen}
        templates={cannedReplies}
      />
    </div>
  );
}
