import { format } from "date-fns";
import { Lock, Trash2 } from "lucide-react";

import type { InternalChatNote } from "@/lib/agent/types";

function renderWithMentions(text: string) {
  const parts = text.split(/(@[A-Za-z0-9_.-]+)/g);
  return parts.map((part, idx) =>
    part.startsWith("@") && part.length > 1 ? (
      <span key={idx} className="rounded bg-warning/15 px-1 font-medium text-warning">
        {part}
      </span>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

export function InternalNoteBubble({
  note,
  onDelete,
  deleting,
}: {
  note: InternalChatNote;
  onDelete: (id: string) => void;
  deleting: boolean;
}) {
  let timeLabel = "";
  try {
    timeLabel = format(new Date(note.createdAt), "HH:mm");
  } catch {
    timeLabel = "";
  }

  return (
    <div className="my-1.5 flex justify-center">
      <div className="group relative w-full max-w-xl rounded-xl border border-warning/25 bg-warning/8 px-3.5 py-2.5 text-sm text-foreground">
        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
          <div className="flex min-w-0 items-center gap-1.5">
            <Lock className="size-3 shrink-0 text-warning" />
            <span className="font-medium text-foreground">Internal note</span>
            <span>·</span>
            <span className="truncate">{note.authorName}</span>
            {timeLabel && <span className="tabular-nums">{timeLabel}</span>}
          </div>
          <button
            type="button"
            aria-label="Delete internal note"
            disabled={deleting}
            onClick={() => onDelete(note.id)}
            className="cursor-pointer rounded p-1 text-muted-foreground opacity-70 transition-opacity hover:bg-warning/15 hover:text-destructive sm:opacity-0 sm:group-hover:opacity-100"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
        <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-relaxed text-foreground">
          {renderWithMentions(note.text)}
        </p>
      </div>
    </div>
  );
}
