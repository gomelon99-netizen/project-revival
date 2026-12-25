import { ArrowRightLeft, Bot, CheckCheck, Paperclip, Search, Send, UserCheck } from "lucide-react";
import { useState } from "react";

import type { AgentMode } from "@/lib/agent/types";
import { cn } from "@/lib/utils";

interface ModeThreadRow {
  initials: string;
  name: string;
  preview: string;
  time: string;
  state: string;
  active?: boolean;
  tone?: "amber" | "emerald" | "muted";
}

interface ModePreviewSpec {
  contactName: string;
  contactInitials: string;
  contactSub: string;
  handlingLabel: string;
  banner?: {
    kind: "handoff" | "auto" | "draft";
    text: string;
    actionLabel: string;
  };
  threads: ModeThreadRow[];
  messages: { from: "in" | "out"; text: string; time: string }[];
  suggestionCard?: {
    badge: string;
    status: string;
    draft: string;
    primaryBtn: string;
    secondaryBtn: string;
  };
}

const MODE_DATA: Record<AgentMode, ModePreviewSpec> = {
  copilot: {
    contactName: "Amina Yusuf",
    contactInitials: "AY",
    contactSub: "Copilot · Drafts only",
    handlingLabel: "AI assisted",
    threads: [
      {
        initials: "AY",
        name: "Amina Yusuf",
        preview: "Would Saturday delivery work?",
        time: "11:40",
        state: "Draft ready",
        active: true,
        tone: "emerald",
      },
      {
        initials: "TR",
        name: "Tomas Reyes",
        preview: "Can I get a refund instead?",
        time: "10:15",
        state: "Needs you",
        tone: "amber",
      },
      {
        initials: "FA",
        name: "Fatuma Ali",
        preview: "Are walnut sofas in stock?",
        time: "09:50",
        state: "Draft ready",
        tone: "emerald",
      },
      {
        initials: "KB",
        name: "Kelvin Brooks",
        preview: "Order #1042 received!",
        time: "Yesterday",
        state: "Resolved",
        tone: "muted",
      },
    ],
    messages: [
      {
        from: "in",
        text: "Hi, can my order #1048 be delivered this Saturday afternoon?",
        time: "11:40",
      },
    ],
    suggestionCard: {
      badge: "Suggested reply · Copilot",
      status: "Waiting for you",
      draft: "Yes, we deliver Saturdays 1:00–5:00 pm. Shall I book order #1048 for that window?",
      primaryBtn: "Use this reply",
      secondaryBtn: "Edit",
    },
  },
  hybrid: {
    contactName: "Tomas Reyes",
    contactInitials: "TR",
    contactSub: "Waiting for Sam",
    handlingLabel: "Handoff active",
    banner: {
      kind: "handoff",
      text: "The AI stepped back on keyword “refund”. Assigned to Sam.",
      actionLabel: "Take over",
    },
    threads: [
      {
        initials: "AY",
        name: "Amina Yusuf",
        preview: "Would Saturday delivery work?",
        time: "11:40",
        state: "AI answered",
        tone: "emerald",
      },
      {
        initials: "TR",
        name: "Tomas Reyes",
        preview: "Can I request a refund instead?",
        time: "Yesterday",
        state: "Needs you",
        active: true,
        tone: "amber",
      },
      {
        initials: "FA",
        name: "Fatuma Ali",
        preview: "Yes, 4 walnut sofas are in stock.",
        time: "2 Dec",
        state: "AI answered",
        tone: "emerald",
      },
      {
        initials: "KB",
        name: "Kelvin Brooks",
        preview: "Thank you, order #1042 received!",
        time: "15 Nov",
        state: "AI answered",
        tone: "emerald",
      },
    ],
    messages: [
      {
        from: "in",
        text: "I ordered a desk last week and it arrived scratched.",
        time: "10:02",
      },
      {
        from: "out",
        text: "I’m sorry about that, Tomas. Passing this straight to Sam on our team.",
        time: "10:02",
      },
      {
        from: "in",
        text: "Thank you. Can I get a refund instead?",
        time: "10:05",
      },
    ],
    suggestionCard: {
      badge: "Approval required · Refund policy",
      status: "Paused for human",
      draft:
        "We can issue a full refund to your original payment method or arrange a free pickup tomorrow—what works best?",
      primaryBtn: "Approve & send",
      secondaryBtn: "Edit",
    },
  },
  autonomous: {
    contactName: "Grace Njeri",
    contactInitials: "GN",
    contactSub: "Autonomous · Within rules",
    handlingLabel: "AI handling",
    banner: {
      kind: "auto",
      text: "Answered automatically using your verified catalog and stock counts.",
      actionLabel: "Pause AI",
    },
    threads: [
      {
        initials: "GN",
        name: "Grace Njeri",
        preview: "Total is $915 with Saturday courier.",
        time: "12:04",
        state: "AI handling",
        active: true,
        tone: "emerald",
      },
      {
        initials: "AY",
        name: "Amina Yusuf",
        preview: "We open 9 am to 6 pm Mon–Sat.",
        time: "11:22",
        state: "AI handling",
        tone: "emerald",
      },
      {
        initials: "TR",
        name: "Tomas Reyes",
        preview: "Passed to Sam for refund review.",
        time: "Yesterday",
        state: "Needs you",
        tone: "amber",
      },
      {
        initials: "FA",
        name: "Fatuma Ali",
        preview: "4 units left at $890 each.",
        time: "2 Dec",
        state: "AI handling",
        tone: "emerald",
      },
    ],
    messages: [
      {
        from: "in",
        text: "Is the Walnut 3-Seater Sofa in stock, and how much is Saturday delivery?",
        time: "12:03",
      },
      {
        from: "out",
        text: "Yes, 4 Walnut 3-Seater Sofas are in stock at $890. Saturday courier delivery is $25, bringing the total to $915. Want me to log your order?",
        time: "12:04",
      },
      {
        from: "in",
        text: "Yes please, book Saturday afternoon!",
        time: "12:05",
      },
    ],
  },
};

/** Crisp live React preview of Relay's shared inbox tailored to each operating mode. */
export function ModePreview({ mode }: { mode: AgentMode }) {
  const [approvedModes, setApprovedModes] = useState<Partial<Record<AgentMode, boolean>>>({});
  const spec = MODE_DATA[mode];
  const isApproved = Boolean(approvedModes[mode]);

  return (
    <div className="mx-auto w-full max-w-[33rem] overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-lift)] lg:ml-auto lg:mr-0">
      {/* Clean top bar */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/60 px-3.5 py-2 text-[11px] text-muted-foreground">
        <span className="font-display font-semibold text-foreground">Conversations</span>
        <span className="font-mono text-[10.5px]">{spec.handlingLabel}</span>
      </div>

      <div className="grid min-h-[22rem] grid-cols-1 sm:grid-cols-[12rem_1fr]">
        {/* Left thread list */}
        <div className="hidden flex-col border-r border-border bg-background sm:flex">
          <div className="border-b border-border p-2">
            <div className="flex h-7 items-center gap-1.5 rounded-md border border-border bg-secondary/50 px-2 text-[11px] text-muted-foreground">
              <Search className="size-3 shrink-0" />
              <span className="truncate">Search chats…</span>
            </div>
            <div className="mt-2 flex items-center gap-1 text-[10px]">
              <span className="rounded bg-foreground px-1.5 py-0.5 font-medium text-background">
                All
              </span>
              <span className="px-1.5 py-0.5 text-muted-foreground">Unread</span>
              <span className="px-1.5 py-0.5 font-medium text-foreground">Needs you</span>
              <span className="px-1.5 py-0.5 text-muted-foreground">AI</span>
            </div>
          </div>

          <ul className="divide-y divide-border/70">
            {spec.threads.map((row) => (
              <li
                key={row.name}
                className={cn(
                  "flex items-start gap-2 px-2.5 py-2.5 text-left",
                  row.active ? "bg-secondary" : "bg-background",
                )}
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-md border border-border bg-secondary text-[10px] font-medium text-foreground">
                  {row.initials}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="truncate text-[11.5px] font-medium text-foreground">
                      {row.name}
                    </span>
                    <span className="shrink-0 font-mono text-[9.5px] tabular-nums text-muted-foreground">
                      {row.time}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[10.5px] text-muted-foreground">
                    {row.preview}
                  </p>
                  <p
                    className={cn(
                      "mt-0.5 text-[10px] font-medium",
                      row.tone === "amber"
                        ? "text-amber-700 dark:text-amber-400"
                        : row.tone === "emerald"
                          ? "text-emerald-700 dark:text-emerald-400"
                          : "text-muted-foreground",
                    )}
                  >
                    {row.state}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Right active thread */}
        <div className="dotted flex min-w-0 flex-col">
          {/* Contact header */}
          <div className="flex items-center justify-between gap-2 border-b border-border bg-background px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <span className="grid size-7 shrink-0 place-items-center rounded-md border border-border bg-secondary text-[10px] font-medium text-foreground">
                {spec.contactInitials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">{spec.contactName}</p>
                <p className="truncate text-[10.5px] text-muted-foreground">{spec.contactSub}</p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-secondary/70 px-2 py-0.5 text-[10.5px] font-medium text-foreground">
              {mode === "hybrid" ? <UserCheck className="size-3" /> : <Bot className="size-3" />}
              {mode === "copilot" ? "Copilot" : mode === "hybrid" ? "Hybrid" : "Auto"}
            </span>
          </div>

          {/* Optional escalation / auto notice */}
          {spec.banner && (
            <div
              className={cn(
                "flex items-center justify-between gap-2 border-b px-3.5 py-2 text-[11px]",
                spec.banner.kind === "handoff"
                  ? "border-amber-300/70 bg-amber-50/90 text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                  : "border-emerald-300/60 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/35 dark:text-emerald-200",
              )}
            >
              <span className="flex items-center gap-1.5 leading-snug">
                <ArrowRightLeft className="size-3 shrink-0" />
                {spec.banner.text}
              </span>
              <span className="shrink-0 rounded-md border border-border bg-background px-2 py-0.5 text-[10px] font-medium text-foreground">
                {spec.banner.actionLabel}
              </span>
            </div>
          )}

          {/* Chat bubbles */}
          <div className="flex flex-1 flex-col gap-2 px-3.5 py-3 text-[11.5px] leading-relaxed">
            {spec.messages.map((msg, i) => (
              <div
                key={i}
                className={cn(
                  "max-w-[88%] rounded-xl px-3 py-2",
                  msg.from === "in"
                    ? "rounded-tl-sm border border-border bg-background text-foreground"
                    : "ml-auto rounded-tr-sm border border-emerald-200/80 bg-[#e7f8ec] text-foreground dark:border-emerald-900/70 dark:bg-emerald-950/50",
                )}
              >
                <p>{msg.text}</p>
                <span className="mt-1 flex items-center justify-end gap-1 font-mono text-[9.5px] tabular-nums text-muted-foreground">
                  {msg.time}
                  {msg.from === "out" && (
                    <CheckCheck className="size-3 text-emerald-600 dark:text-emerald-400" />
                  )}
                </span>
              </div>
            ))}

            {isApproved && spec.suggestionCard && (
              <div className="ml-auto max-w-[88%] rounded-xl rounded-tr-sm border border-emerald-200/80 bg-[#e7f8ec] px-3 py-2 text-foreground dark:border-emerald-900/70 dark:bg-emerald-950/50">
                <p>{spec.suggestionCard.draft}</p>
                <span className="mt-1 flex items-center justify-end gap-1 font-mono text-[9.5px] tabular-nums text-muted-foreground">
                  Sent now <CheckCheck className="size-3 text-emerald-600 dark:text-emerald-400" />
                </span>
              </div>
            )}
          </div>

          {/* Suggestion / approval box + composer */}
          <div className="border-t border-border bg-background p-2.5">
            {spec.suggestionCard && !isApproved && (
              <div className="mb-2 rounded-lg border border-border bg-secondary/70 p-2.5">
                <div className="flex items-center justify-between gap-2 text-[10.5px]">
                  <span className="font-semibold text-foreground">{spec.suggestionCard.badge}</span>
                  <span className="text-muted-foreground">{spec.suggestionCard.status}</span>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-foreground">
                  {spec.suggestionCard.draft}
                </p>
                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setApprovedModes((prev) => ({ ...prev, [mode]: true }))}
                    className="inline-flex h-6 cursor-pointer items-center rounded-md bg-foreground px-2.5 text-[10.5px] font-medium text-background transition-colors hover:bg-foreground/90"
                  >
                    {spec.suggestionCard.primaryBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setApprovedModes((prev) => ({ ...prev, [mode]: false }))}
                    className="inline-flex h-6 cursor-pointer items-center rounded-md border border-border bg-background px-2.5 text-[10.5px] font-medium text-foreground"
                  >
                    {spec.suggestionCard.secondaryBtn}
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5 text-[11px] text-muted-foreground">
              <Paperclip className="size-3 shrink-0" />
              <span className="flex-1 truncate">Write a message…</span>
              <span className="grid size-6 shrink-0 place-items-center rounded-md bg-foreground text-background">
                <Send className="size-3" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
