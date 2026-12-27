import type { FocusLogEntry, StopwatchSession, TimerHistoryEntry } from "@/types";
import { dayKey, formatDate, getZonedParts, zonedTimeToUtc } from "./time";

export interface DayStat {
  key: string;
  /** Short weekday, e.g. "Mon". */
  label: string;
  fullLabel: string;
  focusMs: number;
  timerMs: number;
  stopwatchMs: number;
  focusSessions: number;
}

export interface StatsInput {
  focusLog: FocusLogEntry[];
  timerHistory: TimerHistoryEntry[];
  stopwatchSessions: StopwatchSession[];
}

/** One entry per calendar day, oldest first, ending today. */
export function buildDailyStats(
  { focusLog, timerHistory, stopwatchSessions }: StatsInput,
  now: number,
  timeZone: string,
  days = 7,
): DayStat[] {
  const today = getZonedParts(now, timeZone);
  const stats: DayStat[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const noon = zonedTimeToUtc({ ...today, day: today.day - i, hour: 12, minute: 0, second: 0 }, timeZone);
    stats.push({
      key: dayKey(noon, timeZone),
      label: formatDate(noon, timeZone, { weekday: "short" }),
      fullLabel: formatDate(noon, timeZone, { weekday: "long", day: "numeric", month: "long" }),
      focusMs: 0,
      timerMs: 0,
      stopwatchMs: 0,
      focusSessions: 0,
    });
  }

  const byKey = new Map(stats.map((day) => [day.key, day]));
  for (const entry of focusLog) {
    const day = byKey.get(dayKey(entry.completedAt, timeZone));
    if (day && entry.phase === "work") {
      day.focusMs += entry.durationMs;
      day.focusSessions += 1;
    }
  }
  for (const entry of timerHistory) {
    const day = byKey.get(dayKey(entry.completedAt, timeZone));
    if (day) day.timerMs += entry.durationMs;
  }
  for (const session of stopwatchSessions) {
    const day = byKey.get(dayKey(session.endedAt, timeZone));
    if (day) day.stopwatchMs += session.totalMs;
  }
  return stats;
}
