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
    phone: "+254 712 000 214",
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
      "Asking about delivery to Westlands before the weekend. Order copy #1042 sent; waiting on a Saturday time window.",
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
    phone: "+254 720 441 809",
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
    phone: "+254 733 190 442",
    initials: "FA",
    preview: "Yes, 4 walnut sofas are in stock at KSh 64,000.",
    time: "Sun",
    handling: "AI handling",
    handlingTone: "primary",
    assignee: "Unassigned",
    tone: "Neutral",
    since: "Feb 2026",
    summary:
      "Checked stock and pricing for the walnut 3-seater sofa. Agent answered from catalog and quoted KSh 64,000.",
  },
  {
    id: "kelvin",
    name: "Kelvin Mwangi",
    phone: "+254 718 902 117",
    initials: "KM",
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary px-4 py-2.5 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-display font-semibold tracking-tight text-foreground">relay</span>
          <span className="text-border">/</span>
          <span className="text-muted-foreground">Inbox</span>
        </div>
        <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-muted-foreground">
          <span>+254 700 812 300</span>
          <span className="text-border">·</span>
          <span className="inline-flex items-center gap-1.5 text-primary">
            <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
            WhatsApp linked
          </span>
        </div>
      </div>

      <div className="grid min-h-[34rem] grid-cols-1 md:grid-cols-[15.5rem_1fr] lg:grid-cols-[16rem_1fr_14.5rem]">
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
                      selected ? "bg-accent/65" : "hover:bg-secondary/70",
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
                            t.handlingTone === "clay"
                              ? "font-medium text-clay"
                              : t.handlingTone === "primary"
                                ? "font-medium text-primary"
                                : "text-muted-foreground",
                          )}
                        >
                          {t.handling}
                        </span>
                        {t.unread && !usedIds[t.id] && (
                          <span className="font-mono text-[10px] font-medium tabular-nums text-primary">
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
        <div className="dotted flex min-h-0 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-8 place-items-center rounded-md border border-border bg-secondary text-[11px] font-medium text-foreground">
                {active.initials}
              </span>
              <div>
                <p className="text-[13px] font-medium text-foreground">{active.name}</p>
                <p className="font-mono text-[11px] tabular-nums text-muted-foreground">
                  {active.phone}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{active.handling}</span>
              <span aria-hidden="true">·</span>
              <span>Owner: {active.assignee}</span>
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-2 overflow-hidden px-4 py-4">
            <div className="rounded-lg border border-border bg-background px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-muted-foreground">Thread summary</p>
              <p className="mt-1 text-[12px] leading-relaxed text-foreground">{active.summary}</p>
            </div>

            <DayDivider>Today</DayDivider>

            {active.id === "amina" && (
              <>
                <Incoming time="09:12">Hi, do you deliver to Westlands?</Incoming>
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
                  Yes, we have 4 in stock at KSh 64,000. Delivery within Nairobi takes 1–2 days.
                </Outgoing>
              </>
            )}

            {active.id === "kelvin" && (
              <>
                <Incoming time="16:02">Are you open on Thursday afternoon?</Incoming>
                <Outgoing time="16:05" tick="read">
                  Yes, 9:00 am to 6:00 pm. Ask for Wanjiku at the front counter.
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
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-primary">{active.suggestion.label}</span>
                  <span className="text-muted-foreground">{active.suggestion.status}</span>
                </div>
                <p className="mt-1.5 text-[12px] leading-relaxed text-foreground">
                  {active.suggestion.text}
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setUsedIds((prev) => ({ ...prev, [active.id]: true }))}
                    className="inline-flex h-7 items-center rounded-md bg-primary px-3 text-[11px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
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

            <div className="flex items-center gap-2.5 rounded-lg border border-border bg-background px-3 py-2 text-xs text-muted-foreground">
              <span className="flex-1">Reply to {active.name}…</span>
              <Paperclip className="size-3.5" />
              <Mic className="size-3.5" />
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
                <CheckCheck className="size-3.5 text-primary" />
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
