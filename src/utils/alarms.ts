import type { Alarm, AlarmDraft, Weekday } from "@/types";
import { DAY, getZonedParts, zonedTimeToUtc } from "./time";

/** Monday first, the order used throughout the interface. */
export const WEEK: readonly { day: Weekday; short: string; long: string; letter: string }[] = [
  { day: 1, short: "Mon", long: "Monday", letter: "M" },
  { day: 2, short: "Tue", long: "Tuesday", letter: "T" },
  { day: 3, short: "Wed", long: "Wednesday", letter: "W" },
  { day: 4, short: "Thu", long: "Thursday", letter: "T" },
  { day: 5, short: "Fri", long: "Friday", letter: "F" },
  { day: 6, short: "Sat", long: "Saturday", letter: "S" },
  { day: 0, short: "Sun", long: "Sunday", letter: "S" },
];

export const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5];
export const WEEKENDS: Weekday[] = [6, 0];
export const EVERY_DAY: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

type Schedule = Pick<AlarmDraft, "hour" | "minute" | "repeat">;

/**
 * The first moment strictly after `from` when the wall clock in `timeZone`
 * matches the alarm. Walks calendar days, not 24 hour steps, so it stays right
 * across daylight saving changes.
 */
export function nextOccurrence(schedule: Schedule, from: number, timeZone: string): number {
  const today = getZonedParts(from, timeZone);
  for (let offset = 0; offset <= 8; offset += 1) {
    const date = new Date(Date.UTC(today.year, today.month - 1, today.day + offset));
    const weekday = date.getUTCDay() as Weekday;
    if (schedule.repeat.length > 0 && !schedule.repeat.includes(weekday)) continue;
    const ts = zonedTimeToUtc(
      {
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
        day: date.getUTCDate(),
        hour: schedule.hour,
        minute: schedule.minute,
      },
      timeZone,
    );
    if (ts > from) return ts;
  }
  return from + DAY;
}

/** When an alarm will next ring: its schedule or a pending snooze, whichever is first. */
export function triggerAt(alarm: Alarm): number | null {
  if (!alarm.enabled) return null;
  const { nextAt, snoozedUntil } = alarm;
  if (nextAt === null) return snoozedUntil;
  if (snoozedUntil === null) return nextAt;
  return Math.min(nextAt, snoozedUntil);
}

export interface UpcomingAlarm {
  alarm: Alarm;
  at: number;
}

export function findNextAlarm(alarms: Alarm[]): UpcomingAlarm | null {
  let next: UpcomingAlarm | null = null;
  for (const alarm of alarms) {
    const at = triggerAt(alarm);
    if (at !== null && (next === null || at < next.at)) next = { alarm, at };
  }
  return next;
}

const sameDays = (a: Weekday[], b: Weekday[]) =>
  a.length === b.length && b.every((day) => a.includes(day));

export function describeRepeat(repeat: Weekday[]): string {
  if (repeat.length === 0) return "Once";
  if (repeat.length === 7) return "Every day";
  if (sameDays(repeat, WEEKDAYS)) return "Weekdays";
  if (sameDays(repeat, WEEKENDS)) return "Weekends";
  return WEEK.filter(({ day }) => repeat.includes(day))
    .map(({ short }) => short)
    .join(", ");
}

export function sortAlarms(alarms: Alarm[]): Alarm[] {
  return [...alarms].sort(
    (a, b) => a.hour * 60 + a.minute - (b.hour * 60 + b.minute) || a.createdAt - b.createdAt,
  );
}
