import { CheckCheck, Mic, Paperclip, Search, Smile, Sparkles, Star } from "lucide-react";

import {
  DayDivider,
  DocumentBubble,
  Incoming,
  Outgoing,
  VoiceNote,
} from "@/components/marketing/chat";
import { cn } from "@/lib/utils";

type Badge = "ai" | "you" | "waiting" | "done";

const BADGE: Record<Badge, { label: string; className: string }> = {
  ai: { label: "AI", className: "bg-accent text-accent-foreground" },
  you: { label: "You", className: "bg-secondary text-secondary-foreground" },
  waiting: { label: "Waiting", className: "bg-clay/15 text-clay" },
  done: { label: "Done", className: "bg-muted text-muted-foreground" },
};

const CONVERSATIONS: {
  name: string;
  initials: string;
  preview: string;
  time: string;
  badge: Badge;
  unread?: number;
  active?: boolean;
}[] = [
  {
    name: "Amina Yusuf",
    initials: "AY",
    preview: "Would same-day delivery suit you?",
    time: "09:41",
    badge: "ai",
    unread: 2,
    active: true,
  },
  {
    name: "Tomas Reyes",
    initials: "TR",
    preview: "Can I get a refund instead?",
    time: "10:06",
    badge: "waiting",
  },
  {
    name: "Daniel Otieno",
    initials: "DO",
    preview: "Thanks, received!",
    time: "Mon",
    badge: "done",
  },
  {
    name: "Fatuma Ali",
    initials: "FA",
    preview: "Is the walnut sofa still in stock?",
    time: "Sun",
    badge: "ai",
  },
  {
    name: "Kelvin Mwangi",
    initials: "KM",
    preview: "I’ll come in on Thursday",
    time: "Sat",
    badge: "you",
  },
];

function PanelLabel({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
      {children}
    </p>
  );
}

export function InboxMock() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-lift)]">
      {/* Browser chrome */}
      <div className="flex items-center gap-3 border-b border-border bg-muted/50 px-4 py-2.5">
        <div className="flex gap-1.5">
          <span className="size-2.5 rounded-full bg-[oklch(0.75_0.11_25)]" />
          <span className="size-2.5 rounded-full bg-[oklch(0.82_0.11_85)]" />
          <span className="size-2.5 rounded-full bg-[oklch(0.72_0.1_150)]" />
        </div>
        <div className="mx-auto w-full max-w-xs truncate rounded-md bg-background px-3 py-1 text-center text-[11px] text-muted-foreground">
          relay.app/inbox
        </div>
        <div className="w-12" />
      </div>

      <div className="grid h-[28rem] grid-cols-1 sm:h-[36rem] md:grid-cols-[minmax(0,14.5rem)_1fr] lg:grid-cols-[minmax(0,15rem)_1fr_minmax(0,13rem)]">
        {/* Conversation list */}
        <div className="hidden min-h-0 flex-col border-r border-border md:flex">
          <div className="flex items-center gap-2 px-3 py-3">
            <div className="flex h-8 flex-1 items-center gap-2 rounded-md bg-muted px-2.5 text-[11px] text-muted-foreground">
              <Search className="size-3.5" />
              Search chats
            </div>
          </div>
          <ul className="min-h-0 flex-1 overflow-hidden">
            {CONVERSATIONS.map((c) => (
              <li
                key={c.name}
                className={cn(
                  "flex items-start gap-2.5 border-t border-border/70 px-3 py-3",
                  c.active && "bg-accent/50",
                )}
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-[10.5px] font-semibold text-secondary-foreground">
                  {c.initials}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[12.5px] font-medium text-foreground">
                      {c.name}
                    </span>
                    <span
                      className={cn(
                        "rounded px-1 py-px text-[9px] font-semibold",
                        BADGE[c.badge].className,
                      )}
                    >
                      {BADGE[c.badge].label}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-[11.5px] text-muted-foreground">
                    {c.preview}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <span className="text-[10px] text-muted-foreground">{c.time}</span>
                  {c.unread && (
                    <span className="grid size-4 place-items-center rounded-full bg-primary text-[9px] font-semibold text-primary-foreground">
                      {c.unread}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Thread */}
        <div className="dotted flex min-h-0 flex-col">
          <div className="flex items-center gap-2.5 border-b border-border bg-background px-4 py-3">
            <span className="grid size-8 place-items-center rounded-full bg-accent text-[10.5px] font-semibold text-accent-foreground">
              AY
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-medium text-foreground">Amina Yusuf</span>
              <span className="block text-[10.5px] text-muted-foreground">+254 712 000 214</span>
            </span>
            <span className="hidden items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-[10.5px] font-medium text-foreground sm:inline-flex">
              AI assisted
            </span>
            <span className="hidden items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-[10.5px] text-muted-foreground sm:inline-flex">
              <Star className="size-3" /> Sam K.
            </span>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-hidden px-4 py-3">
            <div className="rounded-xl border border-border bg-background/90 p-3">
              <div className="flex items-center gap-1.5">
                <Sparkles className="size-3 text-primary" />
                <PanelLabel>AI summary</PanelLabel>
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-foreground">
                Asking about delivery to Westlands before the weekend. Friendly tone. Sent an order
                copy. Waiting on a preferred time.
              </p>
            </div>
            <DayDivider>Today</DayDivider>
            <Incoming time="09:12">Hi, do you deliver to Westlands?</Incoming>
            <Outgoing time="09:14" tick="read">
              We do. Same-day if you order before 4pm. Your order copy is attached.
            </Outgoing>
            <Incoming className="mt-0.5">
              <VoiceNote seconds="0:12" time="09:40" />
            </Incoming>
            <Outgoing time="09:41" tick="delivered">
              <DocumentBubble name="Order-1042.pdf" size="182 KB" />
            </Outgoing>
          </div>

          <div className="border-t border-border bg-background p-3">
            <div className="rounded-xl border border-primary/25 bg-accent/40 p-2.5">
              <div className="flex items-center justify-between">
                <PanelLabel>relay suggests · Copilot</PanelLabel>
                <span className="text-[10px] text-muted-foreground">Not sent</span>
              </div>
              <p className="mt-1.5 text-[12px] leading-relaxed text-foreground">
                Would 2 pm on Saturday suit you? I’ll keep the slot open.
              </p>
              <div className="mt-2 flex gap-1.5">
                <span className="inline-flex h-6 items-center rounded-full bg-primary px-3 text-[10.5px] font-medium text-primary-foreground">
                  Use
                </span>
                <span className="inline-flex h-6 items-center rounded-full border border-border px-3 text-[10.5px] font-medium text-foreground">
                  Edit
                </span>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-[11px] text-muted-foreground">
              <Smile className="size-3.5" />
              <span className="flex-1">Message</span>
              <Paperclip className="size-3.5" />
              <Mic className="size-3.5" />
            </div>
          </div>
        </div>

        {/* Context */}
        <div className="hidden min-h-0 flex-col gap-5 border-l border-border px-4 py-4 lg:flex">
          <div>
            <PanelLabel>Contact</PanelLabel>
            <p className="mt-2 text-[12.5px] font-medium text-foreground">Amina Yusuf</p>
            <p className="text-[11px] text-muted-foreground">+254 712 000 214</p>
            <p className="mt-1 text-[11px] text-muted-foreground">First chat · Mar 2026</p>
          </div>
          <div>
            <PanelLabel>Handling</PanelLabel>
            <div className="mt-2 grid gap-1.5 text-[11.5px] text-foreground">
              <span className="flex items-center justify-between rounded-md border border-border px-2 py-1.5">
                AI assisted <CheckCheck className="size-3.5 text-primary" />
              </span>
              <span className="flex items-center justify-between rounded-md border border-border px-2 py-1.5">
                Assigned to Sam K. <span className="size-1.5 rounded-full bg-clay" />
              </span>
            </div>
          </div>
          <div>
            <PanelLabel>Tone</PanelLabel>
            <p className="mt-2 flex items-center gap-2 text-[12px] text-foreground">
              <span className="size-2 rounded-full bg-success" /> Positive
            </p>
          </div>
          <div>
            <PanelLabel>Rules for this chat</PanelLabel>
            <ul className="mt-2 grid gap-1.5 text-[11px] text-muted-foreground">
              <li className="flex justify-between gap-2">
                Delivery <span className="text-foreground">Verified only</span>
              </li>
              <li className="flex justify-between gap-2">
                Discounts <span className="text-foreground">Your approval</span>
              </li>
              <li className="flex justify-between gap-2">
                Refunds <span className="text-foreground">Your approval</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
