import { FileText, Mic, Pause, Phone, Video, MoreVertical } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export type TickState = "sent" | "delivered" | "read";

/** WhatsApp's single and double ticks, in the familiar blue-grey / read-blue. */
export function Ticks({ state = "read", className }: { state?: TickState; className?: string }) {
  if (state === "sent") {
    return (
      <svg viewBox="0 0 16 11" className={cn("h-3 w-4", className)} aria-label="Sent">
        <path
          d="M2 6.2 5.2 9.3 12.8 2"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  const color = state === "read" ? "text-tick" : "text-muted-foreground";
  return (
    <svg
      viewBox="0 0 20 11"
      className={cn("h-3 w-5", color, className)}
      aria-label={state === "read" ? "Read" : "Delivered"}
    >
      <path
        d="M1 6.2 4.2 9.3 11.8 2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6.8 6.4 9.6 9.3 17.6 1.6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Meta({ time, tick = "read" }: { time: string; tick?: TickState }) {
  return (
    <span className="bubble-meta">
      {time}
      <Ticks state={tick} />
    </span>
  );
}

export function Incoming({
  children,
  time,
  className,
}: {
  children: ReactNode;
  time?: string;
  className?: string | undefined;
}) {
  return (
    <div className={cn("flex justify-start", className)}>
      <div className="bubble bubble-in text-foreground">
        {children}
        {time && <Meta time={time} tick="sent" />}
      </div>
    </div>
  );
}

export function Outgoing({
  children,
  time,
  tick = "read",
  className,
}: {
  children: ReactNode;
  time?: string;
  tick?: TickState;
  className?: string | undefined;
}) {
  return (
    <div className={cn("flex justify-end", className)}>
      <div className="bubble bubble-out text-foreground">
        {children}
        {time && <Meta time={time} tick={tick} />}
      </div>
    </div>
  );
}

export function DayDivider({ children }: { children: ReactNode }) {
  return (
    <p className="py-1 text-center">
      <span className="rounded-md bg-background/80 px-2 py-0.5 text-[10px] font-medium text-muted-foreground shadow-sm">
        {children}
      </span>
    </p>
  );
}

export function VoiceNote({ seconds = "0:12", time }: { seconds?: string; time?: string }) {
  const bars = [6, 11, 8, 14, 9, 16, 7, 12, 10, 15, 6, 9, 13, 7, 10, 5, 8, 12, 6];
  return (
    <div className="flex min-w-[9.5rem] items-center gap-2.5">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground/85 text-background">
        <Pause className="size-3.5" fill="currentColor" />
      </span>
      <span className="wave flex h-5 flex-1 items-center gap-[3px] text-foreground">
        {bars.map((h, i) => (
          <span key={i} style={{ height: `${h}px` }} className={i < 7 ? "!opacity-90" : ""} />
        ))}
      </span>
      <span className="text-[10px] tabular-nums text-muted-foreground">{seconds}</span>
      {time && (
        <span className="bubble-meta !m-0">
          {time}
          <Ticks state="read" />
        </span>
      )}
    </div>
  );
}

export function DocumentBubble({
  name,
  size,
  time,
}: {
  name: string;
  size: string;
  time?: string;
}) {
  return (
    <div className="flex min-w-[11rem] items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-destructive/10 text-destructive">
        <FileText className="size-4" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[0.8rem] font-medium">{name}</span>
        <span className="block text-[10px] text-muted-foreground">{size} · PDF</span>
      </span>
      {time && (
        <span className="bubble-meta !m-0 ml-auto">
          {time}
          <Ticks state="read" />
        </span>
      )}
    </div>
  );
}

export function Typing({ label = "relay is typing" }: { label?: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="bubble bubble-in flex items-center gap-1 py-3">
        <span className="typing flex gap-1">
          <span />
          <span />
          <span />
        </span>
      </div>
      <span className="text-[10px] text-muted-foreground">{label}</span>
    </div>
  );
}

export function PhoneFrame({
  title,
  subtitle,
  initials,
  children,
  className,
  footer,
}: {
  title: string;
  subtitle?: string;
  initials: string;
  children: ReactNode;
  className?: string | undefined;
  footer?: ReactNode;
}) {
  return (
    <div className={cn("phone", className)}>
      <div className="phone-screen">
        <div className="phone-notch" />
        <div className="flex items-center gap-2.5 bg-primary px-4 pb-3 pt-8 text-primary-foreground">
          <span className="grid size-8 place-items-center rounded-full bg-primary-foreground/15 text-[11px] font-semibold">
            {initials}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold leading-tight">{title}</span>
            {subtitle && (
              <span className="block truncate text-[10.5px] text-primary-foreground/75">
                {subtitle}
              </span>
            )}
          </span>
          <Video className="size-4 opacity-85" />
          <Phone className="size-4 opacity-85" />
          <MoreVertical className="size-4 opacity-85" />
        </div>
        <div className="dotted flex min-h-[23rem] flex-col gap-1.5 px-3 py-4">{children}</div>
        {footer}
        <div className="flex items-center gap-2 border-t border-border bg-background px-3 py-2.5">
          <span className="h-8 flex-1 rounded-full border border-border px-3 text-[11px] leading-8 text-muted-foreground">
            Message
          </span>
          <span className="grid size-8 place-items-center rounded-full bg-primary text-primary-foreground">
            <Mic className="size-3.5" />
          </span>
        </div>
      </div>
    </div>
  );
}

/** A small "relay decided X" strip that sits under a mock chat. */
export function DecisionNote({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 border-l-2 border-primary bg-accent/50 px-3 py-2 text-[11.5px] leading-snug",
        className,
      )}
    >
      <span className="font-semibold uppercase tracking-[0.12em] text-primary">{label}</span>
      <span className="text-foreground">{children}</span>
    </div>
  );
}
