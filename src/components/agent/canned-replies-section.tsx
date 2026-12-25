import { Plus, Trash2 } from "lucide-react";

import { SectionBlock } from "@/components/agent/agent-sections";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { CannedReply } from "@/lib/agent/types";

const STARTER_TEMPLATES: Omit<CannedReply, "id">[] = [
  {
    shortcut: "hours",
    title: "Opening hours",
    body: "We're open Monday to Saturday from 9am to 6pm. Feel free to leave a message anytime!",
  },
  {
    shortcut: "delivery",
    title: "Delivery info",
    body: "Same-day delivery is available for orders confirmed before 2pm. Share your location and I'll confirm the fee.",
  },
  {
    shortcut: "thanks",
    title: "Warm thank you",
    body: "Thank you for your order! We'll keep you updated as soon as it's on the way.",
  },
];

export function CannedRepliesSection({
  templates,
  onChange,
  onUseStarters,
  disabled,
}: {
  templates: CannedReply[];
  onChange: (next: CannedReply[]) => void;
  onUseStarters?: () => void;
  disabled: boolean;
}) {
  const addTemplate = () => {
    onChange([
      ...templates,
      { id: `tpl_${crypto.randomUUID().slice(0, 8)}`, shortcut: "", title: "", body: "" },
    ]);
  };

  const addStarters = () => {
    const existing = new Set(templates.map((t) => t.shortcut.toLowerCase()));
    const fresh = STARTER_TEMPLATES.filter((s) => !existing.has(s.shortcut)).map((s) => ({
      ...s,
      id: `tpl_${crypto.randomUUID().slice(0, 8)}`,
    }));
    onChange([...templates, ...fresh]);
    onUseStarters?.();
  };

  const updateRow = (id: string, patch: Partial<CannedReply>) => {
    onChange(templates.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  if (disabled) {
    return (
      <SectionBlock>
        {templates.length === 0 ? (
          <div className="border-y border-dashed border-border py-10 text-center">
            <p className="text-sm font-medium text-foreground">No canned replies yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add your first /slash shortcut above or load starter replies.
            </p>
            <div className="mt-4 flex justify-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={addStarters}
              >
                Add starter templates
              </Button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-border border-y border-border">
            {templates.map((tpl) => (
              <div key={tpl.id} className="space-y-1 py-3.5">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <span className="font-mono text-xs font-medium text-foreground">
                    /{tpl.shortcut || "shortcut"}
                  </span>
                  {tpl.title && (
                    <span className="text-xs font-medium text-muted-foreground">{tpl.title}</span>
                  )}
                </div>
                <p className="max-w-xl whitespace-pre-wrap break-words text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  {tpl.body || "Empty template"}
                </p>
              </div>
            ))}
          </div>
        )}
      </SectionBlock>
    );
  }

  return (
    <SectionBlock
      action={
        templates.length > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 rounded-md text-xs"
            onClick={addTemplate}
          >
            <Plus className="size-3.5" /> Add template
          </Button>
        ) : undefined
      }
    >
      {templates.length === 0 ? (
        <div className="border-y border-dashed border-border py-10 text-center">
          <p className="text-sm font-medium text-foreground">No canned replies yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Speed up replies to common questions with reusable /shortcuts.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={addStarters}
            >
              Add starter templates
            </Button>
            <Button type="button" size="sm" className="h-8 text-xs" onClick={addTemplate}>
              <Plus className="size-3.5" /> New template
            </Button>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-border border-y border-border">
          {templates.map((tpl) => (
            <div key={tpl.id} className="space-y-2.5 py-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[9rem_minmax(0,1fr)_auto] sm:items-center">
                <Input
                  value={tpl.shortcut}
                  aria-label="Template shortcut"
                  placeholder="shortcut"
                  onChange={(e) =>
                    updateRow(tpl.id, {
                      shortcut: e.target.value
                        .replace(/^\//, "")
                        .replace(/\s+/g, "-")
                        .toLowerCase(),
                    })
                  }
                  className="order-1 h-9 font-mono text-xs"
                />
                <Input
                  value={tpl.title}
                  aria-label="Template title"
                  placeholder="Short label (e.g. Delivery info)"
                  onChange={(e) => updateRow(tpl.id, { title: e.target.value })}
                  className="order-3 col-span-2 h-9 text-xs sm:order-2 sm:col-span-1 sm:text-sm"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Delete template"
                  className="order-2 size-9 shrink-0 text-muted-foreground hover:text-destructive sm:order-3"
                  onClick={() => onChange(templates.filter((row) => row.id !== tpl.id))}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <Textarea
                rows={2}
                value={tpl.body}
                aria-label="Template body"
                placeholder="Write the exact message inserted when picked..."
                onChange={(e) => updateRow(tpl.id, { body: e.target.value })}
                className="resize-none text-xs sm:text-sm"
              />
            </div>
          ))}
        </div>
      )}
    </SectionBlock>
  );
}
