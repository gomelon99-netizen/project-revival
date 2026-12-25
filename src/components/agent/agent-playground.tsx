import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Loader2,
  RotateCcw,
  SendHorizontal,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { testAgentReply } from "@/lib/agent/functions";
import type { AgentSettings } from "@/lib/agent/types";
import { cn } from "@/lib/utils";

interface SimMessage {
  id: number;
  direction: "incoming" | "outgoing";
  text: string;
  meta?: {
    decision: string;
    reasonLabel: string;
    followUpRequired: boolean;
    hasOrderDraft: boolean;
  };
}

const SAMPLE_PROMPTS = [
  "Hi, what are your prices and opening hours?",
  "I want a refund right now, this order is wrong!",
  "Can I place a bulk order for 50 units?",
];

function decisionBadge(decision: string) {
  switch (decision) {
    case "send":
      return {
        label: "Sends automatically",
        icon: CheckCircle2,
        className: "text-success",
      };
    case "suggest":
      return {
        label: "Drafts reply for you",
        icon: Sparkles,
        className: "text-primary-ink",
      };
    case "approve":
      return {
        label: "Asks your approval first",
        icon: ShieldAlert,
        className: "text-warning",
      };
    default:
      return {
        label: "Hands over to a person",
        icon: AlertTriangle,
        className: "text-destructive",
      };
  }
}

export function AgentPlayground({ draft }: { draft: AgentSettings }) {
  const runTest = useServerFn(testAgentReply);
  const [messages, setMessages] = useState<SimMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [contactName, setContactName] = useState("Sarah");
  const [simulateAfterHours, setSimulateAfterHours] = useState(false);
  const [testing, setTesting] = useState(false);
  const nextId = useRef(1);

  const sendTest = async (customText?: string) => {
    const value = (customText ?? inputText).trim();
    if (!value || testing) return;

    const userMsg: SimMessage = {
      id: nextId.current++,
      direction: "incoming",
      text: value,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputText("");
    setTesting(true);

    const { assignmentCursor: _cursor, ...settingsInput } = draft;
    void _cursor;

    try {
      const res = await runTest({
        data: {
          settings: settingsInput,
          contactName: contactName.trim() || "Test customer",
          messages: nextHistory.map((m) => ({ direction: m.direction, text: m.text })),
          simulateAfterHours,
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setMessages((curr) => [
        ...curr,
        {
          id: nextId.current++,
          direction: "outgoing",
          text: res.reply || "(no reply sent)",
          meta: {
            decision: res.decision,
            reasonLabel: res.reasonLabel,
            followUpRequired: res.followUpRequired,
            hasOrderDraft: Boolean(res.orderDraft),
          },
        },
      ]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Test failed.");
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-col items-stretch gap-3 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <span className="shrink-0 text-xs text-muted-foreground">Customer</span>
          <Input
            value={contactName}
            aria-label="Test customer name"
            onChange={(e) => setContactName(e.target.value)}
            className="h-8 w-full min-w-0 text-xs sm:w-36"
          />
        </div>
        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <Clock3 className="size-3.5 shrink-0" />
            <span>After hours</span>
            <Switch
              checked={simulateAfterHours}
              onCheckedChange={setSimulateAfterHours}
              aria-label="Test outside opening hours"
            />
          </label>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs text-muted-foreground"
            onClick={() => setMessages([])}
            disabled={messages.length === 0 || testing}
          >
            <RotateCcw className="size-3" /> Clear
          </Button>
        </div>
      </div>

      {/* Chat preview */}
      <div className="flex min-h-[16rem] max-h-[50dvh] flex-col justify-between overflow-y-auto">
        <div className="space-y-3.5 py-2">
          {messages.length === 0 ? (
            <div className="space-y-3 py-6 text-center">
              <p className="text-xs font-medium text-foreground sm:text-sm">
                Try sending a sample customer message
              </p>
              <div className="mx-auto flex max-w-md flex-wrap justify-center gap-2">
                {SAMPLE_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => void sendTest(sample)}
                    className="cursor-pointer rounded-xl border border-border px-3 py-1.5 text-center text-xs leading-snug text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted/40 hover:text-foreground"
                  >
                    “{sample}”
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const incoming = msg.direction === "incoming";
              const badge = msg.meta ? decisionBadge(msg.meta.decision) : null;
              const BadgeIcon = badge?.icon;
              return (
                <div
                  key={msg.id}
                  className={cn("flex flex-col", incoming ? "items-start" : "items-end")}
                >
                  <div
                    className={cn(
                      "max-w-[90%] break-words rounded-2xl px-3.5 py-2 text-xs leading-relaxed sm:max-w-[85%] sm:px-4 sm:text-sm",
                      incoming ? "bg-muted/70 text-foreground" : "bg-bubble-out text-foreground",
                    )}
                  >
                    {msg.text}
                  </div>
                  {msg.meta && badge && BadgeIcon && (
                    <div className="mt-1 flex max-w-[92%] flex-wrap items-center justify-end gap-x-2 gap-y-1 text-[11px] text-muted-foreground sm:max-w-[85%]">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 font-medium",
                          badge.className,
                        )}
                      >
                        <BadgeIcon className="size-3" />
                        {badge.label}
                      </span>
                      <span>· {msg.meta.reasonLabel}</span>
                      {msg.meta.hasOrderDraft && (
                        <span className="font-medium text-primary-ink">· order details saved</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
          {testing && (
            <div className="flex justify-end">
              <span className="inline-flex items-center gap-2 rounded-2xl bg-muted/60 px-4 py-2 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" /> Writing a sample reply…
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Input row */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendTest();
        }}
        className="flex items-center gap-2 border-t border-border pt-3"
      >
        <Input
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Type a message as a customer…"
          disabled={testing}
          className="h-9 min-w-0 flex-1 text-xs sm:text-sm"
        />
        <Button
          type="submit"
          size="sm"
          disabled={!inputText.trim() || testing}
          className="h-9 shrink-0 gap-1.5 px-3.5"
        >
          {testing ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <SendHorizontal className="size-3.5" />
          )}
          Test
        </Button>
      </form>
    </div>
  );
}
