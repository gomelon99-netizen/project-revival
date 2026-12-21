import { MessagesSquare } from "lucide-react";
import { useState } from "react";

import autonomousInboxImg from "@/assets/images/inbox_mode_autonomous_1797853012473.jpg";
import copilotInboxImg from "@/assets/images/inbox_mode_copilot_1797853012990.jpg";
import hybridInboxImg from "@/assets/images/inbox_mode_hybrid_1797853013139.jpg";
import type { AgentMode } from "@/lib/agent/types";

const MODE_SCREENSHOTS: Record<
  AgentMode,
  { src: string; alt: string; fallbackTitle: string; fallbackNote: string }
> = {
  copilot: {
    src: copilotInboxImg,
    alt: "Relay shared inbox in Copilot mode showing Amina Yusuf selected with a suggested reply card ready for review above the message composer",
    fallbackTitle: "Relay Inbox · Copilot mode",
    fallbackNote: "Suggested reply drafts wait for you to click Use this reply or Edit first.",
  },
  hybrid: {
    src: hybridInboxImg,
    alt: "Relay shared inbox in Hybrid mode showing Tomas Reyes selected, Waiting for Sam in the header, and the Needs you handoff notice bar above the chat",
    fallbackTitle: "Relay Inbox · Hybrid mode",
    fallbackNote: "Routine chats answer automatically while sensitive threads pause for your team.",
  },
  autonomous: {
    src: autonomousInboxImg,
    alt: "Relay shared inbox in Autonomous mode showing Grace Njeri with automatic AI answers for stock availability and Saturday delivery pricing",
    fallbackTitle: "Relay Inbox · Autonomous mode",
    fallbackNote: "Answers stock and delivery questions automatically within your rules.",
  },
};

/** Real Relay inbox screenshots tailored to each agent operating mode. */
export function ModePreview({ mode }: { mode: AgentMode }) {
  const [failed, setFailed] = useState<Partial<Record<AgentMode, boolean>>>({});
  const item = MODE_SCREENSHOTS[mode];
  const isFailed = Boolean(failed[mode]);

  return (
    <div className="mx-auto w-full max-w-[29rem] overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--shadow-lift)] lg:ml-auto lg:mr-0">
      {isFailed ? (
        <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2.5 bg-secondary p-8 text-center">
          <MessagesSquare className="size-6 text-muted-foreground" />
          <p className="text-sm font-medium text-foreground">{item.fallbackTitle}</p>
          <p className="max-w-xs text-xs text-muted-foreground">{item.fallbackNote}</p>
        </div>
      ) : (
        <img
          src={item.src}
          alt={item.alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed((prev) => ({ ...prev, [mode]: true }))}
          className="block aspect-[4/3] w-full select-none object-cover object-left-top"
        />
      )}
    </div>
  );
}
