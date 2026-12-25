import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveCannedReplies } from "@/lib/agent/functions";
import { AGENT_SETTINGS_KEY } from "@/lib/agent/queries";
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

export function ManageCannedRepliesDialog({
  open,
  onOpenChange,
  templates,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templates: CannedReply[];
}) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveCannedReplies);
  const [rows, setRows] = useState<CannedReply[]>(templates);
  const [saving, setSaving] = useState(false);

  const handleOpenChange = (next: boolean) => {
    if (next) setRows(templates);
    onOpenChange(next);
  };

  const addRow = () => {
    setRows((curr) => [
      ...curr,
      { id: `tpl_${crypto.randomUUID().slice(0, 8)}`, shortcut: "", title: "", body: "" },
    ]);
  };

  const addStarters = () => {
    setRows((curr) => [
      ...curr,
      ...STARTER_TEMPLATES.filter(
        (s) => !curr.some((r) => r.shortcut.toLowerCase() === s.shortcut),
      ).map((s) => ({ ...s, id: `tpl_${crypto.randomUUID().slice(0, 8)}` })),
    ]);
  };

  const updateRow = (id: string, patch: Partial<CannedReply>) => {
    setRows((curr) => curr.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleSave = async () => {
    const cleaned = rows
      .map((r) => ({
        ...r,
        shortcut: r.shortcut.replace(/^\//, "").replace(/\s+/g, "-").toLowerCase().trim(),
        title: r.title.trim(),
        body: r.body.trim(),
      }))
      .filter((r) => r.shortcut && r.title && r.body);
    setSaving(true);
    const res = await save({ data: { cannedReplies: cleaned } });
    setSaving(false);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    await queryClient.invalidateQueries({ queryKey: AGENT_SETTINGS_KEY });
    toast.success("Templates saved.");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Slash-command templates</DialogTitle>
          <DialogDescription>
            Type <span className="font-mono text-foreground">/</span> in the message box to insert
            any saved reply in one keystroke.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {rows.length === 0 ? (
            <div className="border-y border-dashed border-border py-8 text-center">
              <p className="text-sm font-medium text-foreground">No templates yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Create your own shortcuts or start with three common replies.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={addStarters}>
                  Add starter templates
                </Button>
                <Button type="button" size="sm" onClick={addRow}>
                  <Plus className="size-3.5" /> New template
                </Button>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-border border-y border-border">
              {rows.map((row) => (
                <div key={row.id} className="space-y-2 py-3.5">
                  <div className="grid grid-cols-[8rem_1fr_auto] gap-2">
                    <Input
                      placeholder="/shortcut"
                      aria-label="Shortcut"
                      value={row.shortcut}
                      onChange={(e) =>
                        updateRow(row.id, { shortcut: e.target.value.replace(/^\//, "") })
                      }
                      className="h-8 font-mono text-xs"
                    />
                    <Input
                      placeholder="Label"
                      aria-label="Template label"
                      value={row.title}
                      onChange={(e) => updateRow(row.id, { title: e.target.value })}
                      className="h-8 text-xs"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remove template"
                      className="size-8 text-muted-foreground hover:text-destructive"
                      onClick={() => setRows((curr) => curr.filter((item) => item.id !== row.id))}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                  <Textarea
                    rows={2}
                    placeholder="Reply text inserted when picked..."
                    aria-label="Template reply text"
                    value={row.body}
                    onChange={(e) => updateRow(row.id, { body: e.target.value })}
                    className="resize-none text-sm"
                  />
                </div>
              ))}
            </div>
          )}

          {rows.length > 0 && (
            <Button type="button" variant="ghost" size="sm" onClick={addRow} className="gap-1.5">
              <Plus className="size-3.5" /> Add template
            </Button>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" size="sm" disabled={saving} onClick={() => void handleSave()}>
            {saving && <Loader2 className="size-3.5 animate-spin" />}
            Save templates
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
