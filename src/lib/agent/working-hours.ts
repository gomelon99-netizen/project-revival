import type { AgentSettings } from "./types";

type Hours = AgentSettings["workingHours"];

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function minutesOf(hhmm: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function localParts(now: Date, timeZone: string): { day: number; minutes: number } | null {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
    const day = WEEKDAYS.indexOf(get("weekday"));
    const hour = Number(get("hour"));
    const minute = Number(get("minute"));
    if (day < 0 || !Number.isFinite(hour) || !Number.isFinite(minute)) return null;
    return { day, minutes: (hour % 24) * 60 + minute };
  } catch {
    return null;
  }
}

/**
 * Whether the AI may answer now. Working hours that are off mean "always".
 * A window that ends before it starts runs overnight, e.g. 22:00 to 02:00.
 * An unknown time zone is treated as UTC so a typo can't switch the AI off forever.
 */
export function isWithinWorkingHours(hours: Hours, now: Date): boolean {
  if (!hours.enabled) return true;
  const start = minutesOf(hours.start);
  const end = minutesOf(hours.end);
  if (start === null || end === null || start === end) return true;

  const local = localParts(now, hours.timezone || "UTC") ?? localParts(now, "UTC");
  if (!local) return true;
  const days = hours.days.length > 0 ? hours.days : [0, 1, 2, 3, 4, 5, 6];

  if (start < end) {
    return days.includes(local.day) && local.minutes >= start && local.minutes < end;
  }
  // Overnight: the window started yesterday evening, or started today.
  const startedYesterday = days.includes((local.day + 6) % 7) && local.minutes < end;
  const startedToday = days.includes(local.day) && local.minutes >= start;
  return startedYesterday || startedToday;
}

/** The browser's own time zone, used when the person has not chosen one. */
export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}
