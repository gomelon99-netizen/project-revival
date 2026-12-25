import { ArrowRightLeft, CheckCheck, Mic, Paperclip, Search } from "lucide-react";
import { useState } from "react";

import {
  DayDivider,
  DocumentBubble,
  Incoming,
  Outgoing,
  VoiceNote,
} from "@/components/marketing/chat";
import { cn } from "@/lib/utils";

type ChatId = "amina" | "tomas" | "fatuma" | "kelvin";

interface MockThread {
  id: ChatId;
  name: string;
  phone: string;
  initials: string;
  preview: string;
  time: string;
  handling: string;
  handlingTone: "primary" | "clay" | "muted";
  assignee: string;
  tone: string;
  since: string;
  summary: string;
  unread?: number;
  suggestion?: {
    kind: "copilot" | "approval" | "escalated";
    label: string;
    status: string;
    text: string;
    primaryCta?: string;
    secondaryCta?: string;
  };
}

const THREADS: MockThread[] = [
  {
    id: "amina",
    name: "Amina Yusuf",
    phone: "+1 (415) 555-0142",
    initials: "AY",
    preview: "Would same-day delivery suit you?",
    time: "09:41",
    handling: "AI assisted",
    handlingTone: "primary",
    assignee: "Sam K.",
    tone: "Positive",
    since: "Mar 2026",
    unread: 2,
    summary:
      "Asking about Saturday delivery before the weekend. Order copy #1042 sent; waiting on a Saturday time window.",
    suggestion: {
      kind: "copilot",
      label: "Drafted reply · Copilot",
      status: "Not sent",
      text: "Would 2:00 pm on Saturday suit you? I can hold that dispatch slot for you now.",
      primaryCta: "Use",
      secondaryCta: "Edit",
    },
  },
  {
    id: "tomas",
    name: "Tomas Reyes",
    phone: "+1 (415) 555-0189",
    initials: "TR",
    preview: "Can I get a refund instead?",
    time: "10:06",
    handling: "Waiting for human",
    handlingTone: "clay",
    assignee: "Sam K.",
    tone: "Concerned",
    since: "Jan 2026",
    unread: 1,
    summary:
      "Desk arrived with a surface scratch. Keyword 'refund' paused automation and assigned the chat to Sam K.",
    suggestion: {
      kind: "approval",
      label: "Approval required · Refund policy",
      status: "Paused for team",
      text: "We can arrange a full refund or send a replacement tomorrow morning—which would you prefer?",
      primaryCta: "Approve & send",
      secondaryCta: "Take over",
    },
  },
  {
    id: "fatuma",
    name: "Fatuma Ali",
    phone: "+1 (415) 555-0164",
    initials: "FA",
    preview: "Yes, 4 walnut sofas are in stock at $890.",
    time: "Sun",
    handling: "AI handling",
    handlingTone: "primary",
    assignee: "Unassigned",
    tone: "Neutral",
    since: "Feb 2026",
    summary:
      "Checked stock and pricing for the walnut 3-seater sofa. Agent answered from catalog and quoted $890.",
  },
  {
    id: "kelvin",
    name: "Kelvin Brooks",
    phone: "+1 (415) 555-0197",
    initials: "KB",
    preview: "I’ll come by the showroom on Thursday.",
    time: "Sat",
    handling: "Human handling",
    handlingTone: "muted",
    assignee: "Wanjiku M.",
    tone: "Positive",
    since: "Nov 2025",
    summary: "Visiting showroom on Thursday to inspect timber finishes. AI paused for this thread.",
  },
];

export function InboxMock() {
  const [selectedId, setSelectedId] = useState<ChatId>("amina");
  const [usedIds, setUsedIds] = useState<Record<string, boolean>>({});
  const active = THREADS.find((t) => t.id === selectedId) ?? THREADS[0]!;
  const isSentDemo = Boolean(usedIds[active.id]);

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-lift)]">
      {/* Workspace bar — clean product chrome */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-secondary px-3 py-2 text-xs sm:gap-3 sm:px-4 sm:py-2.5">
        <div className="flex items-center gap-2 sm:gap-3">
          <span className="font-display font-semibold tracking-tight text-foreground">relay</span>
          <span className="text-border">/</span>
          <span className="text-muted-foreground">Inbox</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] tabular-nums text-muted-foreground sm:gap-3 sm:text-[11px]">
          <span className="hidden sm:inline">+1 (415) 555-0100</span>
          <span className="hidden text-border sm:inline">·</span>
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <span className="size-1.5 rounded-full bg-foreground" aria-hidden="true" />
            WhatsApp linked
          </span>
        </div>
      </div>

      {/* Mobile conversation switcher */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border bg-background px-3 py-2 [scrollbar-width:none] md:hidden">
        {THREADS.map((t) => {
          const selected = t.id === active.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedId(t.id)}
              className={cn(
                "inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11.5px] font-medium transition-colors",
                selected
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-secondary/50 text-foreground hover:bg-secondary",
              )}
            >
              <span>{t.name.split(" ")[0]}</span>
              {t.unread && !usedIds[t.id] && (
                <span
                  className={cn(
                    "font-mono text-[10px]",
                    selected ? "text-background/80" : "text-muted-foreground",
                  )}
                >
                  {t.unread}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:min-h-[34rem] md:grid-cols-[15.5rem_1fr] lg:grid-cols-[16rem_1fr_14.5rem]">
        {/* Conversation list */}
        <div className="hidden flex-col border-r border-border bg-background md:flex">
          <div className="border-b border-border px-3 py-2.5">
            <div className="flex h-8 items-center gap-2 rounded-md border border-border bg-secondary/60 px-2.5 text-xs text-muted-foreground">
              <Search className="size-3.5 shrink-0" />
              <span>Filter conversations</span>
            </div>
          </div>
          <ul className="flex-1 divide-y divide-border/70">
            {THREADS.map((t) => {
              const selected = t.id === active.id;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={cn(
                      "flex w-full items-start gap-2.5 px-3 py-3 text-left transition-colors",
                      selected ? "bg-secondary" : "hover:bg-secondary/60",
                    )}
                  >
                    <span className="grid size-8 shrink-0 place-items-center rounded-md border border-border bg-secondary text-[11px] font-medium text-foreground">
                      {t.initials}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-[13px] font-medium text-foreground">
                          {t.name}
                        </span>
                        <span className="shrink-0 font-mono text-[10.5px] tabular-nums text-muted-foreground">
                          {t.time}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-[12px] text-muted-foreground">
                        {t.preview}
                      </span>
                      <span className="mt-1 flex items-center justify-between gap-2 text-[10.5px]">
                        <span
                          className={cn(
                            t.handlingTone === "clay" || t.handlingTone === "primary"
                              ? "font-medium text-foreground"
                              : "text-muted-foreground",
                          )}
                        >
                          {t.handling}
                        </span>
                        {t.unread && !usedIds[t.id] && (
                          <span className="font-mono text-[10px] font-semibold tabular-nums text-foreground">
                            {t.unread} new
                          </span>
                        )}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Active thread */}
        <div className="dotted flex min-h-0 min-w-0 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-3 py-2.5 sm:px-4 sm:py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-md border border-border bg-secondary text-[11px] font-medium text-foreground">
                {active.initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-medium text-foreground">{active.name}</p>
                <p className="truncate font-mono text-[11px] tabular-nums text-muted-foreground">
                  {active.phone}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground sm:gap-3 sm:text-xs">
              <span className="font-medium text-foreground">{active.handling}</span>
              <span aria-hidden="true">·</span>
              <span>Owner: {active.assignee}</span>
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-2 overflow-hidden px-3 py-3 sm:px-4 sm:py-4">
            <div className="rounded-lg border border-border bg-background px-3 py-2 sm:px-3.5 sm:py-2.5">
              <p className="text-[11px] font-medium text-muted-foreground">Thread summary</p>
              <p className="mt-1 text-[12px] leading-relaxed text-foreground">{active.summary}</p>
            </div>

            <DayDivider>Today</DayDivider>

            {active.id === "amina" && (
              <>
                <Incoming time="09:12">Hi, do you offer same-day courier delivery?</Incoming>
                <Outgoing time="09:14" tick="read">
                  Yes—same-day if ordered before 4pm. Your order copy is attached.
                </Outgoing>
                <Incoming className="mt-0.5">
                  <VoiceNote seconds="0:12" time="09:40" />
                </Incoming>
                <Outgoing time="09:41" tick="delivered">
                  <DocumentBubble name="Order-1042.pdf" size="182 KB" />
                </Outgoing>
              </>
            )}

            {active.id === "tomas" && (
              <>
                <Incoming time="10:04">
                  I ordered the oak desk last week and it arrived scratched on one corner.
                </Incoming>
                <Outgoing time="10:04" tick="read">
                  I’m sorry about that, Tomas. Passing this straight to Sam on our team.
                </Outgoing>
                <div className="mx-auto my-1 flex items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-[11px] text-muted-foreground">
                  <ArrowRightLeft className="size-3.5 shrink-0 text-clay" />
                  <span>Escalated on keyword “refund” · assigned to Sam K.</span>
                </div>
                <Incoming time="10:06">Thank you. Can I get a refund instead?</Incoming>
              </>
            )}

            {active.id === "fatuma" && (
              <>
                <Incoming time="11:18">Is the walnut 3-seater sofa still in stock?</Incoming>
                <Outgoing time="11:18" tick="read">
                  Yes, we have 4 in stock at $890. Standard local delivery takes 1–2 days.
                </Outgoing>
              </>
            )}

            {active.id === "kelvin" && (
              <>
                <Incoming time="16:02">Are you open on Thursday afternoon?</Incoming>
                <Outgoing time="16:05" tick="read">
                  Yes, 9:00 am to 6:00 pm. Ask for Maya at the front counter.
                </Outgoing>
                <Incoming time="16:06">Great, I’ll come by the showroom on Thursday.</Incoming>
              </>
            )}

            {isSentDemo && active.suggestion && (
              <Outgoing time="09:42" tick="sent">
                {active.suggestion.text}
              </Outgoing>
            )}
          </div>

          <div className="border-t border-border bg-background p-3">
            {active.suggestion && !isSentDemo && (
              <div className="mb-2.5 rounded-lg border border-border bg-secondary/70 p-3">
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px]">
                  <span className="font-semibold text-foreground">{active.suggestion.label}</span>
                  <span className="text-muted-foreground">{active.suggestion.status}</span>
                </div>
                <p className="mt-1.5 text-[12px] leading-relaxed text-foreground">
                  {active.suggestion.text}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setUsedIds((prev) => ({ ...prev, [active.id]: true }))}
                    className="inline-flex h-7 items-center rounded-md bg-foreground px-3 text-[11px] font-medium text-background transition-colors hover:bg-foreground/90"
                  >
                    {active.suggestion.primaryCta}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedId(active.id === "amina" ? "tomas" : "amina")}
                    className="inline-flex h-7 items-center rounded-md border border-border bg-background px-3 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary"
                  >
                    {active.suggestion.secondaryCta}
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs text-muted-foreground sm:gap-2.5">
              <span className="min-w-0 flex-1 truncate">Reply to {active.name}…</span>
              <Paperclip className="size-3.5 shrink-0" />
              <Mic className="size-3.5 shrink-0" />
            </div>
          </div>
        </div>

        {/* Context panel */}
        <div className="hidden flex-col gap-5 border-l border-border bg-background px-4 py-4 lg:flex">
          <div>
            <p className="text-[11px] font-medium text-muted-foreground">Contact</p>
            <p className="mt-1.5 text-[13px] font-medium text-foreground">{active.name}</p>
            <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
              {active.phone}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">Customer since {active.since}</p>
          </div>
          <div className="border-t border-border pt-4">
            <p className="text-[11px] font-medium text-muted-foreground">Handling</p>
            <div className="mt-2 grid gap-1.5 text-[12px] text-foreground">
              <div className="flex items-center justify-between rounded-md border border-border px-2.5 py-1.5">
                <span>{active.handling}</span>
                <CheckCheck className="size-3.5 text-foreground" />
              </div>
              <div className="flex items-center justify-between rounded-md border border-border px-2.5 py-1.5 text-muted-foreground">
                <span>Assignee</span>
                <span className="font-medium text-foreground">{active.assignee}</span>
              </div>
            </div>
          </div>
          <div className="border-t border-border pt-4">
            <p className="text-[11px] font-medium text-muted-foreground">Sentiment</p>
            <p className="mt-1.5 text-[12px] font-medium text-foreground">{active.tone}</p>
          </div>
          <div className="border-t border-border pt-4">
            <p className="text-[11px] font-medium text-muted-foreground">Active rules</p>
            <ul className="mt-2 grid gap-2 text-[11.5px] text-muted-foreground">
              <li className="flex justify-between gap-2">
                <span>Delivery</span>
                <span className="font-medium text-foreground">Verified only</span>
              </li>
              <li className="flex justify-between gap-2">
                <span>Discounts</span>
                <span className="font-medium text-foreground">Approval</span>
              </li>
              <li className="flex justify-between gap-2">
                <span>Refunds</span>
                <span className="font-medium text-foreground">Approval</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
