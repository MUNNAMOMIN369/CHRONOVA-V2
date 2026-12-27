import type { HourFormat, SecondMotion, Weekday } from "@/types";

export const SECOND = 1_000;
export const MINUTE = 60_000;
export const HOUR = 3_600_000;
export const DAY = 86_400_000;

/** The interface is English, so dates stay English while respecting en-GB, en-IN and so on. */
export const LOCALE =
  typeof navigator !== "undefined" && navigator.language?.startsWith("en")
    ? navigator.language
    : "en-US";

/* ------------------------------------------------------------ time zones */

export function systemTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function resolveTimeZone(setting: string): string {
  return setting === "auto" || !isValidTimeZone(setting) ? systemTimeZone() : setting;
}

const offsetFormatters = new Map<string, Intl.DateTimeFormat>();
const offsetCache = new Map<string, number>();

/** Every modern zone transition lands on a quarter hour, so offsets are cached per quarter. */
const OFFSET_BUCKET = 15 * MINUTE;

function offsetFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = offsetFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    offsetFormatters.set(timeZone, formatter);
  }
  return formatter;
}

/**
 * Milliseconds to add to a UTC timestamp to get wall time in `timeZone`.
 * Cached, so animation frames can call it without touching Intl.
 */
export function getOffsetMs(ts: number, timeZone: string): number {
  const bucket = Math.floor(ts / OFFSET_BUCKET);
  const key = `${timeZone}|${bucket}`;
  const cached = offsetCache.get(key);
  if (cached !== undefined) return cached;

  const at = bucket * OFFSET_BUCKET;
  const parts: Record<string, number> = {};
  for (const part of offsetFormatter(timeZone).formatToParts(at)) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  const wallAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const offset = wallAsUtc - at;
  if (offsetCache.size > 4_000) offsetCache.clear();
  offsetCache.set(key, offset);
  return offset;
}

export interface ZonedParts {
  year: number;
  /** 1–12 */
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
  weekday: Weekday;
}

export function getZonedParts(ts: number, timeZone: string): ZonedParts {
  const wall = new Date(ts + getOffsetMs(ts, timeZone));
  return {
    year: wall.getUTCFullYear(),
    month: wall.getUTCMonth() + 1,
    day: wall.getUTCDate(),
    hour: wall.getUTCHours(),
    minute: wall.getUTCMinutes(),
    second: wall.getUTCSeconds(),
    millisecond: wall.getUTCMilliseconds(),
    weekday: wall.getUTCDay() as Weekday,
  };
}

export interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second?: number;
}

/**
 * Convert wall time in a zone to a UTC timestamp.
 *
 * - Clocks going back: a time that happens twice resolves to the first one.
 * - Clocks going forward: a skipped time moves ahead by the size of the gap,
 *   so a 02:30 alarm rings at 03:30 instead of never.
 */
export function zonedTimeToUtc(wall: WallTime, timeZone: string): number {
  const asUtc = Date.UTC(
    wall.year,
    wall.month - 1,
    wall.day,
    wall.hour,
    wall.minute,
    wall.second ?? 0,
  );
  const before = getOffsetMs(asUtc - DAY, timeZone);
  const after = getOffsetMs(asUtc + DAY, timeZone);
  const valid = [asUtc - before, asUtc - after].filter(
    (ts) => getOffsetMs(ts, timeZone) === asUtc - ts,
  );
  return valid.length > 0 ? Math.min(...valid) : asUtc - before;
}

export function offsetMinutes(ts: number, timeZone: string): number {
  return Math.round(getOffsetMs(ts, timeZone) / MINUTE);
}

export function formatOffset(minutes: number): string {
  if (minutes === 0) return "UTC";
  const sign = minutes < 0 ? "\u2212" : "+";
  const abs = Math.abs(minutes);
  const rest = abs % 60;
  return `UTC${sign}${Math.floor(abs / 60)}${rest ? `:${String(rest).padStart(2, "0")}` : ""}`;
}

/** Browsers still report some zones under names their cities no longer use. */
const MODERN_NAMES: Record<string, string> = {
  "Asia/Calcutta": "Kolkata",
  "Asia/Katmandu": "Kathmandu",
  "Asia/Rangoon": "Yangon",
  "Asia/Saigon": "Ho Chi Minh City",
  "Europe/Kiev": "Kyiv",
  "America/Godthab": "Nuuk",
  "Atlantic/Faeroe": "Faroe Islands",
  "Pacific/Truk": "Chuuk",
  "Pacific/Ponape": "Pohnpei",
  "Pacific/Enderbury": "Kanton",
};

/** "Asia/Kolkata" -> "Kolkata", "America/Argentina/Salta" -> "Salta, Argentina". */
export function zoneCity(timeZone: string): string {
  if (MODERN_NAMES[timeZone]) return MODERN_NAMES[timeZone];
  const [, ...rest] = timeZone.split("/");
  return (rest.length > 0 ? rest.reverse().join(", ") : timeZone).replace(/_/g, " ");
}

/** "India Standard Time", or "Almaty time" when the browser has no name for the zone. */
export function timeZoneName(ts: number, timeZone: string): string {
  const part = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "long" })
    .formatToParts(ts)
    .find((p) => p.type === "timeZoneName");
  if (part && !/^GMT/.test(part.value)) return part.value;
  if (part && /^GMT([+-]00:00)?$/.test(part.value)) return "Greenwich Mean Time";
  return `${zoneCity(timeZone)} time`;
}

/* ------------------------------------------------------------- dial math */

export interface HandAngles {
  hour: number;
  minute: number;
  second: number;
}

/** Hand angles in degrees clockwise from 12. Every hand moves continuously. */
export function getHandAngles(ts: number, timeZone: string): HandAngles {
  const wall = ts + getOffsetMs(ts, timeZone);
  const msOfDay = ((wall % DAY) + DAY) % DAY;
  return {
    hour: ((msOfDay / HOUR) % 12) * 30,
    minute: ((msOfDay % HOUR) / MINUTE) * 6,
    second: ((msOfDay % MINUTE) / SECOND) * 6,
  };
}

/** Position on a 24 hour dial: noon at the top, midnight at the bottom, morning on the left. */
export function dayAngle(ts: number, timeZone: string): number {
  const wall = ts + getOffsetMs(ts, timeZone);
  const msOfDay = ((wall % DAY) + DAY) % DAY;
  return (msOfDay / DAY) * 360 + 180;
}

const TICK_MS = 150;

/** Angle of the second hand for a given movement style. */
export function secondHandAngle(ts: number, motion: SecondMotion): number {
  const ms = ((ts % MINUTE) + MINUTE) % MINUTE;
  if (motion === "sweep") return (ms / SECOND) * 6;
  // Eight beats a second, the rate of a 28,800 vph mechanical movement.
  if (motion === "mechanical") return Math.floor(ms / 125) * 0.75;

  const whole = Math.floor(ms / SECOND);
  const into = ms % SECOND;
  if (into >= TICK_MS) return whole * 6;
  // A quartz step overshoots slightly before it settles.
  const t = into / TICK_MS - 1;
  const eased = 1 + 2.5 * t ** 3 + 1.5 * t ** 2;
  return (whole - 1 + eased) * 6;
}

/* ------------------------------------------------------------ formatting */

export interface ClockText {
  hour: string;
  minute: string;
  second: string;
  period: "AM" | "PM" | null;
}

export function toDisplayHour(hour24: number, format: HourFormat): number {
  return format === "24" ? hour24 : hour24 % 12 || 12;
}

export function getClockText(ts: number, timeZone: string, format: HourFormat): ClockText {
  const { hour, minute, second } = getZonedParts(ts, timeZone);
  const shown = toDisplayHour(hour, format);
  return {
    hour: format === "24" ? String(shown).padStart(2, "0") : String(shown),
    minute: String(minute).padStart(2, "0"),
    second: String(second).padStart(2, "0"),
    period: format === "24" ? null : hour < 12 ? "AM" : "PM",
  };
}

export function formatHourMinute(hour: number, minute: number, format: HourFormat): string {
  const mm = String(minute).padStart(2, "0");
  if (format === "24") return `${String(hour).padStart(2, "0")}:${mm}`;
  return `${toDisplayHour(hour, "12")}:${mm} ${hour < 12 ? "AM" : "PM"}`;
}

export function formatTime(ts: number, timeZone: string, format: HourFormat): string {
  const { hour, minute } = getZonedParts(ts, timeZone);
  return formatHourMinute(hour, minute, format);
}

const dateFormatters = new Map<string, Intl.DateTimeFormat>();

export function formatDate(
  ts: number,
  timeZone: string,
  options: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" },
): string {
  const key = `${timeZone}|${JSON.stringify(options)}`;
  let formatter = dateFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(LOCALE, { timeZone, ...options });
    dateFormatters.set(key, formatter);
  }
  return formatter.format(ts);
}

/* --------------------------------------------------------- calendar days */

/** Whole days between two calendar dates, each read in its own zone. */
export function calendarDayDiff(a: number, zoneA: string, b: number, zoneB: string): number {
  const pa = getZonedParts(a, zoneA);
  const pb = getZonedParts(b, zoneB);
  return Math.round(
    (Date.UTC(pa.year, pa.month - 1, pa.day) - Date.UTC(pb.year, pb.month - 1, pb.day)) / DAY,
  );
}

export function dayKey(ts: number, timeZone: string): string {
  const { year, month, day } = getZonedParts(ts, timeZone);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** "Today", "Tomorrow", "Yesterday", a weekday within a week, or a short date. */
export function relativeDay(ts: number, now: number, timeZone: string): string {
  const diff = calendarDayDiff(ts, timeZone, now, timeZone);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1 && diff < 7) return formatDate(ts, timeZone, { weekday: "long" });
  return formatDate(ts, timeZone, { weekday: "short", day: "numeric", month: "short" });
}
