import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Loader2, Pause, Play, Search, Send, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useWhatsApp } from "@/hooks/use-whatsapp";
import { displayName, isGroupJid, jidPhone } from "@/lib/format";
import { conversationsQuery } from "@/lib/inbox-queries";
import { cn } from "@/lib/utils";

// Paced below the link service's 20 msg/min cap to reduce ban risk and avoid 429s.
const SEND_DELAY_MS = 3500;

interface RecipientResult {
  id: string;
  label: string;
  jid?: string | undefined;
  phone?: string | undefined;
  status: "pending" | "sending" | "sent" | "failed";
  error?: string | undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function parseExtraNumbers(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((line) => line.trim())
    .filter((line) => line.length >= 6);
}

export function BulkSendDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const whatsapp = useWhatsApp();
  const queryClient = useQueryClient();
  const conversations = useQuery(conversationsQuery(""));

  const [filterText, setFilterText] = useState("");
  const [includeGroups, setIncludeGroups] = useState(false);
  const [selectedJids, setSelectedJids] = useState<Set<string>>(() => new Set());
  const [extraNumbers, setExtraNumbers] = useState("");
  const [template, setTemplate] = useState("");

  const [sending, setSending] = useState(false);
  const [paused, setPaused] = useState(false);
  const [queue, setQueue] = useState<RecipientResult[]>([]);

  const pausedRef = useRef(false);
  const cancelledRef = useRef(false);

  const available = useMemo(() => {
    const rows = conversations.data ?? [];
    const term = filterText.trim().toLowerCase();
    return rows.filter((c) => {
      if (!includeGroups && isGroupJid(c.whatsapp_jid)) return false;
      if (!term) return true;
      return (
        displayName(c).toLowerCase().includes(term) || c.whatsapp_jid.toLowerCase().includes(term)
      );
    });
  }, [conversations.data, filterText, includeGroups]);

  const parsedExtras = useMemo(() => parseExtraNumbers(extraNumbers), [extraNumbers]);
  const totalRecipients = selectedJids.size + parsedExtras.length;
  const estSeconds = Math.max(0, (totalRecipients - 1) * Math.round(SEND_DELAY_MS / 1000));

  const firstPreview = useMemo(() => {
    if (!template.trim()) return "";
    const firstJid = [...selectedJids][0];
    const match = (conversations.data ?? []).find((c) => c.whatsapp_jid === firstJid);
    const name = match ? displayName(match) : "there";
    return template.replace(/\{name\}/gi, name);
  }, [template, selectedJids, conversations.data]);

  const toggleJid = (jid: string) => {
    setSelectedJids((prev) => {
      const next = new Set(prev);
      if (next.has(jid)) next.delete(jid);
      else next.add(jid);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedJids((prev) => {
      const next = new Set(prev);
      for (const c of available) next.add(c.whatsapp_jid);
      return next;
    });
  };

  const selectUnread = () => {
    setSelectedJids((prev) => {
      const next = new Set(prev);
      for (const c of available) {
        if (c.unread_count > 0) next.add(c.whatsapp_jid);
      }
      return next;
    });
  };

  const resetAndClose = (nextOpen: boolean) => {
    if (!nextOpen && sending) {
      cancelledRef.current = true;
      pausedRef.current = false;
      setPaused(false);
    }
    if (!nextOpen && !sending) {
      setQueue([]);
    }
    onOpenChange(nextOpen);
  };

  const startBulkSend = async () => {
    const message = template.trim();
    if (!message || totalRecipients === 0) return;

    const convByJid = new Map((conversations.data ?? []).map((c) => [c.whatsapp_jid, c]));
    const items: RecipientResult[] = [
      ...[...selectedJids].map((jid) => {
        const conv = convByJid.get(jid);
        return {
          id: `jid:${jid}`,
          jid,
          label: conv ? displayName(conv) : (jidPhone(jid) ?? jid),
          status: "pending" as const,
        };
      }),
      ...parsedExtras.map((phone, idx) => ({
        id: `phone:${idx}:${phone}`,
        phone,
        label: phone,
        status: "pending" as const,
      })),
    ];

    setQueue(items);
    setSending(true);
    setPaused(false);
    pausedRef.current = false;
    cancelledRef.current = false;

    let sentCount = 0;
    let failedCount = 0;

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!item || cancelledRef.current) break;

      while (pausedRef.current && !cancelledRef.current) {
        await sleep(300);
      }
      if (cancelledRef.current) break;

      setQueue((prev) => prev.map((r) => (r.id === item.id ? { ...r, status: "sending" } : r)));

      try {
        const targetJid = item.jid ?? (await whatsapp.startChat(item.phone ?? ""));
        const personalized = message.replace(/\{name\}/gi, item.phone ? "there" : item.label);
        await whatsapp.sendMessage(targetJid, personalized);
        sentCount += 1;
        setQueue((prev) => prev.map((r) => (r.id === item.id ? { ...r, status: "sent" } : r)));
      } catch (err) {
        failedCount += 1;
        const msg = err instanceof Error ? err.message : "Send failed";
        setQueue((prev) =>
          prev.map((r) => (r.id === item.id ? { ...r, status: "failed", error: msg } : r)),
        );
      }

      if (i < items.length - 1 && !cancelledRef.current) {
        await sleep(SEND_DELAY_MS);
      }
    }

    setSending(false);
    pausedRef.current = false;
    setPaused(false);
    void queryClient.invalidateQueries({ queryKey: ["conversations"] });
    void queryClient.invalidateQueries({ queryKey: ["messages"] });

    if (cancelledRef.current) {
      toast.info(`Bulk send stopped. Sent ${sentCount}, failed ${failedCount}.`);
    } else if (failedCount === 0) {
      toast.success(`Sent ${sentCount} message${sentCount === 1 ? "" : "s"}.`);
    } else {
      toast.warning(`Finished: ${sentCount} sent, ${failedCount} failed.`);
    }
  };

  const sentCount = queue.filter((q) => q.status === "sent").length;
  const failedCount = queue.filter((q) => q.status === "failed").length;
  const doneCount = sentCount + failedCount;
  const pct = queue.length > 0 ? Math.round((doneCount / queue.length) * 100) : 0;

  return (
    <Dialog open={open} onOpenChange={resetAndClose}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle className="text-base font-semibold">Bulk send</DialogTitle>
          <DialogDescription className="text-xs">
            Sends one by one (~17/min) to stay within the link service's 20 msg/min safety cap.
          </DialogDescription>
        </DialogHeader>

        {queue.length > 0 ? (
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-foreground">
                  {sending
                    ? paused
                      ? "Paused"
                      : "Sending messages…"
                    : cancelledRef.current
                      ? "Stopped"
                      : "Complete"}
                </span>
                <span className="font-mono tabular-nums text-muted-foreground">
                  {doneCount} / {queue.length} · {sentCount} sent
                  {failedCount > 0 ? `, ${failedCount} failed` : ""}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full bg-foreground transition-[width] duration-300"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {queue.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{item.label}</p>
                    {item.error && (
                      <p className="truncate text-[11px] text-destructive">{item.error}</p>
                    )}
                  </div>
                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 font-mono text-[11px] capitalize",
                      item.status === "sent"
                        ? "text-emerald-700 dark:text-emerald-400"
                        : item.status === "failed"
                          ? "text-destructive"
                          : "text-muted-foreground",
                    )}
                  >
                    {item.status === "sending" && <Loader2 className="size-3 animate-spin" />}
                    {item.status === "sent" && <Check className="size-3" />}
                    {item.status === "failed" && <X className="size-3" />}
                    {item.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="grid flex-1 gap-4 overflow-y-auto px-5 py-4 md:grid-cols-2">
            {/* Recipients */}
            <div className="flex min-h-0 flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-medium">Recipients ({totalRecipients})</Label>
                <div className="flex items-center gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={selectAllVisible}
                    className="cursor-pointer text-muted-foreground hover:text-foreground hover:underline"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={selectUnread}
                    className="cursor-pointer text-muted-foreground hover:text-foreground hover:underline"
                  >
                    Unread
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedJids(new Set())}
                    className="cursor-pointer text-muted-foreground hover:text-foreground hover:underline"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filter chats…"
                  className="h-8 rounded-md pl-8 text-xs"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={includeGroups}
                  onChange={(e) => setIncludeGroups(e.target.checked)}
                  className="size-3.5 accent-foreground"
                />
                Include group chats
              </label>

              <div className="max-h-48 overflow-y-auto rounded-md border border-border bg-card">
                {available.length === 0 ? (
                  <p className="px-3 py-6 text-center text-xs text-muted-foreground">
                    No matching chats.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {available.map((conv) => {
                      const checked = selectedJids.has(conv.whatsapp_jid);
                      return (
                        <li key={conv.id}>
                          <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-xs hover:bg-muted/40">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleJid(conv.whatsapp_jid)}
                              className="size-3.5 shrink-0 accent-foreground"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium text-foreground">
                                {displayName(conv)}
                              </span>
                              <span className="block truncate font-mono text-[10.5px] text-muted-foreground">
                                {jidPhone(conv.whatsapp_jid) ?? conv.whatsapp_jid}
                              </span>
                            </span>
                            {conv.unread_count > 0 && (
                              <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                                {conv.unread_count}
                              </span>
                            )}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="bulk-extra-numbers" className="text-xs text-muted-foreground">
                  Extra numbers (optional, comma or newline separated)
                </Label>
                <Textarea
                  id="bulk-extra-numbers"
                  rows={2}
                  value={extraNumbers}
                  onChange={(e) => setExtraNumbers(e.target.value)}
                  placeholder="+14155550123, +14155550124"
                  className="rounded-md font-mono text-xs"
                />
              </div>
            </div>

            {/* Composer */}
            <div className="flex flex-col gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="bulk-message-text" className="text-xs font-medium">
                  Message
                </Label>
                <Textarea
                  id="bulk-message-text"
                  rows={6}
                  value={template}
                  onChange={(e) => setTemplate(e.target.value)}
                  placeholder="Hi {name}, quick update from our team…"
                  className="rounded-md text-sm"
                />
                <p className="text-[11px] text-muted-foreground">
                  Use <code className="font-mono text-foreground">{"{name}"}</code> to personalize
                  each message.
                </p>
              </div>

              {firstPreview && (
                <div className="space-y-1 rounded-md border border-border bg-secondary/40 p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">Preview</p>
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-foreground">
                    {firstPreview}
                  </p>
                </div>
              )}

              {totalRecipients > 0 && (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Estimated time: ~{estSeconds}s for {totalRecipients} recipient
                  {totalRecipients === 1 ? "" : "s"}.
                </p>
              )}
            </div>
          </div>
        )}

        <DialogFooter className="border-t border-border px-5 py-3">
          {sending ? (
            <div className="flex w-full items-center justify-between gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 rounded-md px-3 text-xs"
                onClick={() => {
                  pausedRef.current = !pausedRef.current;
                  setPaused(pausedRef.current);
                }}
              >
                {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
                {paused ? "Resume" : "Pause"}
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="h-8 rounded-md px-3 text-xs"
                onClick={() => {
                  cancelledRef.current = true;
                  pausedRef.current = false;
                }}
              >
                Stop sending
              </Button>
            </div>
          ) : queue.length > 0 ? (
            <div className="flex w-full items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 rounded-md px-3 text-xs"
                onClick={() => setQueue([])}
              >
                New batch
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-8 rounded-md px-3 text-xs"
                onClick={() => resetAndClose(false)}
              >
                Done
              </Button>
            </div>
          ) : (
            <div className="flex w-full items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 rounded-md px-3 text-xs"
                onClick={() => resetAndClose(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                className="h-8 rounded-md px-4 text-xs"
                disabled={totalRecipients === 0 || !template.trim()}
                onClick={() => void startBulkSend()}
              >
                <Send className="size-3.5" /> Send to {totalRecipients}
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
