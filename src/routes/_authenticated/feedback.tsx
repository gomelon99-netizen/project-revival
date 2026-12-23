import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import {
  Bug,
  HelpCircle,
  Lightbulb,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  Star,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  listMyFeedback,
  submitUserFeedback,
  updateUserFeedback,
  type FeedbackSeverity,
  type FeedbackSubmissionItem,
  type FeedbackType,
} from "@/lib/feedback.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/feedback")({
  head: () => ({
    meta: [
      { title: "Feedback — Relay" },
      { name: "description", content: "Share feedback, report a bug, or request a feature." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: FeedbackPage,
});

const TYPE_OPTIONS: Array<{
  id: FeedbackType;
  label: string;
  short: string;
  icon: typeof MessageSquare;
  subjectHint: string;
  messageHint: string;
}> = [
  {
    id: "feedback",
    label: "Feedback",
    short: "Feedback",
    icon: MessageSquare,
    subjectHint: "Short summary",
    messageHint: "What's working well or could be better?",
  },
  {
    id: "bug",
    label: "Bug",
    short: "Bug",
    icon: Bug,
    subjectHint: "What went wrong?",
    messageHint: "Describe what happened and what you expected.",
  },
  {
    id: "feature",
    label: "Feature",
    short: "Feature",
    icon: Lightbulb,
    subjectHint: "Feature idea",
    messageHint: "What would you like to see added?",
  },
  {
    id: "other",
    label: "Other",
    short: "Other",
    icon: HelpCircle,
    subjectHint: "Topic",
    messageHint: "How can we help?",
  },
];

const APP_AREAS = [
  "Inbox",
  "AI agent",
  "Products & orders / Services",
  "Business profile",
  "Developers",
  "WhatsApp connection",
  "Settings & team",
  "Other",
] as const;

const SEVERITY_OPTIONS: Array<{ id: FeedbackSeverity; label: string }> = [
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
  { id: "critical", label: "Critical" },
];

type FilterTab = "all" | FeedbackType;

const FILTER_TABS: Array<{ id: FilterTab; label: string }> = [
  { id: "all", label: "All" },
  { id: "feedback", label: "Feedback" },
  { id: "bug", label: "Bugs" },
  { id: "feature", label: "Features" },
  { id: "other", label: "Other" },
];

function FeedbackPage() {
  const queryClient = useQueryClient();
  const submitFn = useServerFn(submitUserFeedback);
  const updateFn = useServerFn(updateUserFeedback);
  const listFn = useServerFn(listMyFeedback);

  const [filter, setFilter] = useState<FilterTab>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [type, setType] = useState<FeedbackType>("feedback");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [stepsToReproduce, setStepsToReproduce] = useState("");
  const [area, setArea] = useState("");
  const [severity, setSeverity] = useState<FeedbackSeverity>("medium");
  const [rating, setRating] = useState<number | null>(null);
  const [includeContext, setIncludeContext] = useState(true);
  const [showSteps, setShowSteps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const historyQuery = useQuery({
    queryKey: ["my-feedback"],
    queryFn: () => listFn(),
    staleTime: 30_000,
  });

  const isEditing = editingId !== null;
  const activeOption = TYPE_OPTIONS.find((opt) => opt.id === type) ?? TYPE_OPTIONS[0]!;

  const openCreateModal = () => {
    setEditingId(null);
    setType("feedback");
    setSubject("");
    setMessage("");
    setStepsToReproduce("");
    setArea("");
    setSeverity("medium");
    setRating(null);
    setIncludeContext(true);
    setShowSteps(false);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: FeedbackSubmissionItem) => {
    setEditingId(item.id);
    setType(item.type);
    setSubject(item.subject);
    setMessage(item.message);
    setStepsToReproduce(item.stepsToReproduce ?? "");
    setArea(item.area ?? "");
    setSeverity(item.severity ?? "medium");
    setRating(item.rating);
    setShowSteps(Boolean(item.stepsToReproduce));
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (subject.trim().length < 3) {
      setFormError("Add a short summary (at least 3 characters).");
      return;
    }
    if (message.trim().length < 10) {
      setFormError("Please share a few more details (at least 10 characters).");
      return;
    }

    setSaving(true);
    try {
      if (isEditing && editingId) {
        const res = await updateFn({
          data: {
            id: editingId,
            type,
            subject: subject.trim(),
            message: message.trim(),
            ...(type === "bug" && stepsToReproduce.trim()
              ? { stepsToReproduce: stepsToReproduce.trim() }
              : {}),
            ...(area ? { area } : {}),
            ...(type === "bug" ? { severity } : {}),
            ...(type === "feedback" && rating !== null ? { rating } : {}),
          },
        });
        if (!res.ok) {
          setFormError(res.error);
          toast.error(res.error);
          return;
        }
        toast.success("Feedback updated.");
      } else {
        const clientContext =
          includeContext && typeof window !== "undefined"
            ? {
                path: window.location.pathname,
                viewport: `${window.innerWidth}×${window.innerHeight}`,
                userAgent: navigator.userAgent.slice(0, 350),
                timestamp: new Date().toISOString(),
              }
            : undefined;

        const res = await submitFn({
          data: {
            type,
            subject: subject.trim(),
            message: message.trim(),
            ...(type === "bug" && stepsToReproduce.trim()
              ? { stepsToReproduce: stepsToReproduce.trim() }
              : {}),
            ...(area ? { area } : {}),
            ...(type === "bug" ? { severity } : {}),
            ...(type === "feedback" && rating !== null ? { rating } : {}),
            includeContext,
            ...(clientContext ? { context: clientContext } : {}),
          },
        });
        if (!res.ok) {
          setFormError(res.error);
          toast.error(res.error);
          return;
        }
        toast.success("Feedback sent. Thanks!");
      }

      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["my-feedback"] });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not save feedback right now.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const items = historyQuery.data?.items ?? [];
  const filteredItems = filter === "all" ? items : items.filter((item) => item.type === filter);

  return (
    <div className="paper flex-1 overflow-y-auto px-4 py-8 sm:px-8 sm:py-10">
      <div className="rise mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl text-foreground sm:text-3xl">Feedback</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Send feedback, report a bug, or request a feature.
            </p>
          </div>
          <Button size="sm" onClick={openCreateModal} className="shrink-0">
            <Plus className="size-4" /> New feedback
          </Button>
        </div>

        {/* Filter bar */}
        <div
          role="tablist"
          aria-label="Filter feedback"
          className="flex items-center gap-1 overflow-x-auto rounded-lg border border-border bg-muted/40 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {FILTER_TABS.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={cn(
                  "shrink-0 cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors sm:flex-1",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Submissions list */}
        <section className="card-soft overflow-hidden">
          {historyQuery.isPending ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
            </div>
          ) : !historyQuery.data?.available ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-foreground">Send us your thoughts</p>
              <p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">
                Use the button below to share feedback, report an issue, or suggest a feature.
              </p>
              <Button size="sm" className="mt-4" onClick={openCreateModal}>
                <Plus className="size-4" /> Send feedback
              </Button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm font-medium text-foreground">
                {filter === "all" ? "No feedback yet" : `No ${filter} items yet`}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Submissions you send will show up here, and you can edit them while open.
              </p>
              <Button size="sm" variant="outline" className="mt-4" onClick={openCreateModal}>
                <Plus className="size-4" /> New feedback
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {filteredItems.map((item) => {
                const meta = TYPE_OPTIONS.find((opt) => opt.id === item.type) ?? TYPE_OPTIONS[0]!;
                const Icon = meta.icon;
                const canEdit = item.status === "open";
                return (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-secondary text-muted-foreground">
                        <Icon className="size-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-medium text-foreground">
                            {item.subject}
                          </p>
                          <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {meta.short}
                          </span>
                          <span className="rounded bg-secondary/70 px-1.5 py-0.5 font-mono text-[10px] capitalize text-foreground">
                            {item.status}
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                          {item.message}
                        </p>
                        <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
                          {format(new Date(item.createdAt), "d MMM yyyy")}
                          {item.area ? ` · ${item.area}` : ""}
                          {item.severity ? ` · ${item.severity}` : ""}
                          {typeof item.rating === "number" ? ` · ${item.rating}/5` : ""}
                        </p>
                      </div>
                    </div>

                    {canEdit && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 shrink-0 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                        onClick={() => openEditModal(item)}
                      >
                        <Pencil className="size-3" /> Edit
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Create / Edit modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="gap-3 p-5 sm:max-w-md">
          <DialogHeader className="space-y-0">
            <DialogTitle className="text-base">
              {isEditing ? "Edit feedback" : "New feedback"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              {isEditing
                ? "Update your open submission."
                : "Share feedback, report a bug, or request a feature."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-3">
            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-1.5 text-xs text-destructive"
              >
                {formError}
              </div>
            )}

            <div className="grid grid-cols-4 gap-1 rounded-lg border border-border bg-muted/40 p-1">
              {TYPE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = type === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setType(opt.id)}
                    aria-pressed={active}
                    className={cn(
                      "flex cursor-pointer items-center justify-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                      active
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="size-3.5 shrink-0" />
                    <span className="truncate">{opt.short}</span>
                  </button>
                );
              })}
            </div>

            <Input
              id="fb-subject"
              aria-label="Summary"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={activeOption.subjectHint}
              maxLength={120}
              className="h-9 text-sm"
              required
            />

            <Textarea
              id="fb-message"
              aria-label="Details"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={activeOption.messageHint}
              rows={3}
              maxLength={2500}
              className="min-h-[76px] resize-none text-sm"
              required
            />

            <div
              className={cn(
                "grid items-center gap-2",
                type === "feedback" || type === "bug" ? "grid-cols-2" : "grid-cols-1",
              )}
            >
              <Select value={area} onValueChange={setArea}>
                <SelectTrigger id="fb-area" aria-label="Area" className="h-8 text-xs">
                  <SelectValue placeholder="Area (optional)" />
                </SelectTrigger>
                <SelectContent>
                  {APP_AREAS.map((item) => (
                    <SelectItem key={item} value={item} className="text-xs">
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {type === "feedback" && (
                <div className="flex items-center justify-end gap-1">
                  {[1, 2, 3, 4, 5].map((value) => {
                    const active = rating !== null && value <= rating;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setRating((prev) => (prev === value ? null : value))}
                        aria-label={`Rate ${value} out of 5`}
                        aria-pressed={rating === value}
                        className={cn(
                          "grid size-7 cursor-pointer place-items-center rounded-md border transition-colors",
                          active
                            ? "border-amber-400/60 bg-amber-400/15 text-amber-600 dark:text-amber-400"
                            : "border-border bg-background text-muted-foreground hover:text-foreground",
                        )}
                      >
                        <Star className={cn("size-3.5", active && "fill-current")} />
                      </button>
                    );
                  })}
                </div>
              )}

              {type === "bug" && (
                <Select
                  value={severity}
                  onValueChange={(value) => setSeverity(value as FeedbackSeverity)}
                >
                  <SelectTrigger id="fb-severity" aria-label="Severity" className="h-8 text-xs">
                    <SelectValue placeholder="Severity" />
                  </SelectTrigger>
                  <SelectContent>
                    {SEVERITY_OPTIONS.map((opt) => (
                      <SelectItem key={opt.id} value={opt.id} className="text-xs">
                        {opt.label} severity
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {type === "bug" &&
              (showSteps ? (
                <Textarea
                  id="fb-steps"
                  aria-label="Steps to reproduce"
                  value={stepsToReproduce}
                  onChange={(e) => setStepsToReproduce(e.target.value)}
                  placeholder="Steps to reproduce (optional)"
                  rows={2}
                  maxLength={1500}
                  className="min-h-[56px] resize-none text-xs"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSteps(true)}
                  className="cursor-pointer text-xs text-muted-foreground hover:text-foreground"
                >
                  + Add steps to reproduce
                </button>
              ))}

            <DialogFooter className="flex-row items-center justify-between gap-2 border-t border-border pt-3 sm:justify-between">
              {!isEditing ? (
                <div className="flex items-center gap-1.5">
                  <Checkbox
                    id="fb-context"
                    checked={includeContext}
                    onCheckedChange={(checked) => setIncludeContext(checked === true)}
                  />
                  <Label
                    htmlFor="fb-context"
                    className="cursor-pointer text-[11px] font-normal text-muted-foreground"
                  >
                    Attach browser info
                  </Label>
                </div>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8"
                  disabled={saving}
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" className="h-8" disabled={saving}>
                  {saving && <Loader2 className="size-3.5 animate-spin" />}
                  {isEditing ? "Save" : "Send"}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
