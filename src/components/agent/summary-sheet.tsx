import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { format } from "date-fns";
import { AlignLeft, ChevronRight, Loader2 } from "lucide-react";
import { useState } from "react";

import { SentimentDot } from "@/components/agent/ai-cards";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { summariseConversation } from "@/lib/agent/functions";
import type { Conversation } from "@/lib/inbox-queries";

/** "What happened here?" in plain words, for chats with long histories. */
export function SummarySheet({ conversation, name }: { conversation: Conversation; name: string }) {
  const queryClient = useQueryClient();
  const summarise = useServerFn(summariseConversation);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    summary: string;
    sentiment: string;
    needsAttention: boolean;
    nextSteps: string[];
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const saved = conversation.ai_summary
    ? {
        summary: conversation.ai_summary,
        at: conversation.ai_summary_at,
        sentiment: conversation.sentiment ?? "neutral",
      }
    : null;

  const run = async () => {
    setBusy(true);
    setError(null);
    const response = await summarise({ data: { conversationId: conversation.id } });
    setBusy(false);
    if (response.error || !response.summary) {
      setError(response.error ?? "Couldn't summarise this conversation.");
      return;
    }
    setResult(response.summary);
    await queryClient.invalidateQueries({ queryKey: ["conversations"] });
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Summarise this conversation"
          className="rounded-full"
        >
          <AlignLeft />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle className="font-display text-xl font-normal">About this chat</SheetTitle>
          <SheetDescription>
            A short, plain-English recap of the conversation with {name}.
          </SheetDescription>
        </SheetHeader>

        <div className="space-y-5 px-4 pb-6">
          {result ? (
            <div className="rise space-y-4">
              <p className="text-sm leading-relaxed text-foreground">{result.summary}</p>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <SentimentDot sentiment={result.sentiment} />{" "}
                {result.sentiment === "negative"
                  ? "The customer seems upset"
                  : result.sentiment === "positive"
                    ? "Things are going well"
                    : "A calm conversation"}
              </div>
              {result.needsAttention && (
                <p className="rounded-lg bg-warning/15 px-3 py-2 text-sm text-foreground">
                  This one probably needs your attention soon.
                </p>
              )}
              {result.nextSteps.length > 0 && (
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Next steps
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {result.nextSteps.map((step) => (
                      <li key={step} className="flex gap-2 text-sm leading-snug text-foreground">
                        <ChevronRight className="mt-0.5 size-3.5 shrink-0 text-clay" aria-hidden />{" "}
                        {step}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : saved ? (
            <div className="space-y-3">
              <p className="text-sm leading-relaxed text-foreground">{saved.summary}</p>
              {saved.at && (
                <p className="text-xs text-muted-foreground">
                  Written {format(new Date(saved.at), "d MMM, HH:mm")}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm leading-relaxed text-muted-foreground">
              Nothing written yet. The AI reads the last messages and tells you what the customer
              wants.
            </p>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button onClick={run} disabled={busy} variant={result || saved ? "outline" : "default"}>
            {busy ? <Loader2 className="animate-spin" /> : null}
            {result || saved ? "Write it again" : "Summarise this chat"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
