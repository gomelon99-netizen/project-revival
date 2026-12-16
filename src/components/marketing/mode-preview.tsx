import { ArrowRightLeft, Lock, Sparkles, UserRound } from "lucide-react";

import { DayDivider, Incoming, Outgoing, PhoneFrame } from "@/components/marketing/chat";
import type { AgentMode } from "@/lib/agent/types";

const HEAD = {
  copilot: { title: "Amina Yusuf", subtitle: "Delivery question", initials: "AY" },
  hybrid: { title: "Tomas Reyes", subtitle: "Order and refund", initials: "TR" },
  autonomous: { title: "Grace Njeri", subtitle: "Stock and quote", initials: "GN" },
} as const;

/** The three conversations are examples of what each mode looks like in the inbox. */
export function ModePhone({ mode }: { mode: AgentMode }) {
  const head = HEAD[mode];

  return (
    <PhoneFrame title={head.title} subtitle={head.subtitle} initials={head.initials}>
      <DayDivider>Today</DayDivider>

      {mode === "copilot" && (
        <>
          <Incoming time="09:12">
            Hi, do you deliver to Westlands? Need it before the weekend.
          </Incoming>
          <div className="mt-1 rounded-xl border border-border bg-background p-3 shadow-[var(--shadow-soft)]">
            <div className="flex items-center gap-2">
              <Sparkles className="size-3.5 text-primary" />
              <span className="text-[11px] font-medium text-primary">Suggested reply</span>
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-foreground">
              Yes, we deliver within Nairobi, same day if you order before 4pm. Would that suit you?
            </p>
            <div className="mt-3 flex gap-1.5">
              <span className="inline-flex h-7 items-center rounded-full bg-primary px-3 text-[11px] font-medium text-primary-foreground">
                Use
              </span>
              <span className="inline-flex h-7 items-center rounded-full border border-border px-3 text-[11px] font-medium">
                Edit
              </span>
              <span className="ml-auto self-center text-[10px] text-muted-foreground">
                Not sent
              </span>
            </div>
          </div>
        </>
      )}

      {mode === "hybrid" && (
        <>
          <Incoming time="10:04">I ordered a desk last week and it arrived scratched.</Incoming>
          <Outgoing time="10:04">
            I’m sorry about that, Tomas. I’m passing this to the team who handles replacements.
          </Outgoing>
          <div className="mx-auto mt-1 flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-[11px] text-muted-foreground">
            <ArrowRightLeft className="size-3.5 shrink-0 text-primary" />
            <span>
              Handed to <span className="font-medium text-foreground">Sam</span> · waiting for a
              person
            </span>
          </div>
          <Incoming time="10:06">Thank you. Can I get a refund instead?</Incoming>
        </>
      )}

      {mode === "autonomous" && (
        <>
          <Incoming time="14:20">Do you have the 60cm tiles in stock?</Incoming>
          <Outgoing time="14:20">Yes, 120 in stock at KSh 950 each. How many do you need?</Outgoing>
          <Incoming time="14:21">40. Can you deliver on Saturday?</Incoming>
          <Outgoing time="14:21">
            We can, before 2pm in Nairobi. The total is KSh 38,000. Shall I put the order together?
          </Outgoing>
          <div className="mx-auto mt-1 flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-[11px] text-muted-foreground">
            <Lock className="size-3.5 shrink-0 text-primary" />
            <span>Stock and quotes allowed · delivery verified only</span>
          </div>
        </>
      )}
    </PhoneFrame>
  );
}
