import { DAY, HOUR, MINUTE, SECOND } from "./time";

export const pad = (n: number, width = 2) => String(n).padStart(width, "0");

export interface DurationParts {
  hours: number;
  minutes: number;
  seconds: number;
}

export function splitDuration(ms: number): DurationParts {
  const total = Math.max(0, Math.floor(ms / SECOND));
  return {
    hours: Math.floor(total / 3_600),
    minutes: Math.floor((total % 3_600) / 60),
    seconds: total % 60,
  };
}

/**
 * Countdown digits round up: a 5 second timer opens on 00:05 and reaches 00:00
 * exactly when it ends, instead of sitting on zero for its last second.
 */
export function splitCountdown(ms: number): DurationParts {
  return splitDuration(Math.ceil(Math.max(0, ms) / SECOND) * SECOND);
}

/** "04:32", or "1:04:32" once hours are involved. */
export function formatCountdown(ms: number): string {
  const { hours, minutes, seconds } = splitCountdown(ms);
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}

export interface StopwatchText {
  hours: string;
  minutes: string;
  seconds: string;
  millis: string;
}

export function splitStopwatch(ms: number): StopwatchText {
  const safe = Math.max(0, Math.floor(ms));
  const { hours, minutes, seconds } = splitDuration(safe);
  return {
    hours: pad(hours),
    minutes: pad(minutes),
    seconds: pad(seconds),
    millis: pad(safe % 1_000, 3),
  };
}

/** HH:MM:SS:MS */
export function formatStopwatch(ms: number): string {
  const t = splitStopwatch(ms);
  return `${t.hours}:${t.minutes}:${t.seconds}:${t.millis}`;
}

/** Compact lap time: "12.340", "1:12.340" or "1:01:12.340". */
export function formatLap(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const { hours, minutes, seconds } = splitDuration(safe);
  const millis = pad(safe % 1_000, 3);
  if (hours > 0) return `${hours}:${pad(minutes)}:${pad(seconds)}.${millis}`;
  if (minutes > 0) return `${minutes}:${pad(seconds)}.${millis}`;
  return `${seconds}.${millis}`;
}

/** "2d 4h", "9h 12m", "12m 30s", "45s". Two units at most. */
export function humanDuration(ms: number, includeSeconds = true): string {
  const safe = Math.max(0, ms);
  const days = Math.floor(safe / DAY);
  const hours = Math.floor((safe % DAY) / HOUR);
  const minutes = Math.floor((safe % HOUR) / MINUTE);
  const seconds = Math.floor((safe % MINUTE) / SECOND);
  if (days > 0) return hours ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return minutes ? `${hours}h ${minutes}m` : `${hours}h`;
  if (minutes > 0) return seconds && includeSeconds ? `${minutes}m ${seconds}s` : `${minutes}m`;
  return includeSeconds ? `${seconds}s` : "under 1m";
}

/** Time until an event, rounded up so "in 1m" never means "in 3 seconds from two". */
export function untilLabel(ms: number): string {
  if (ms <= MINUTE) return "in under a minute";
  const rounded = Math.ceil(ms / MINUTE) * MINUTE;
  return `in ${rounded === DAY ? "24h" : humanDuration(rounded, false)}`;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
