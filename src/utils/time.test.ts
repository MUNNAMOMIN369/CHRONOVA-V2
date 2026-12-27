import { describe, expect, it } from "vitest";
import {
  calendarDayDiff,
  formatHourMinute,
  formatOffset,
  getClockText,
  getHandAngles,
  getZonedParts,
  HOUR,
  MINUTE,
  offsetMinutes,
  relativeDay,
  secondHandAngle,
  zonedTimeToUtc,
} from "./time";

const utc = (iso: string) => Date.parse(iso);

describe("hand angles", () => {
  it("places the hands at the classic reference times", () => {
    expect(getHandAngles(utc("2026-01-01T00:00:00Z"), "UTC")).toEqual({ hour: 0, minute: 0, second: 0 });
    expect(getHandAngles(utc("2026-01-01T03:00:00Z"), "UTC")).toEqual({ hour: 90, minute: 0, second: 0 });
    expect(getHandAngles(utc("2026-01-01T18:00:00Z"), "UTC").hour).toBe(180);
    expect(getHandAngles(utc("2026-01-01T06:30:00Z"), "UTC")).toEqual({ hour: 195, minute: 180, second: 0 });
  });

  it("moves the hour and minute hands continuously", () => {
    const a = getHandAngles(utc("2026-01-01T10:10:30.500Z"), "UTC");
    expect(a.minute).toBeCloseTo(10.5083 * 6, 2);
    expect(a.hour).toBeCloseTo((10 + 10.5083 / 60) * 30, 2);
    expect(a.second).toBeCloseTo(183, 5);
  });

  it("agrees with Intl for a zone with a half hour offset", () => {
    const a = getHandAngles(utc("2026-06-01T06:30:00Z"), "Asia/Kolkata"); // 12:00 IST
    expect(a).toEqual({ hour: 0, minute: 0, second: 0 });
  });
});

describe("second hand motion", () => {
  const base = utc("2026-01-01T00:00:10Z");
  it("sweeps continuously", () => {
    expect(secondHandAngle(base + 500, "sweep")).toBeCloseTo(63);
  });
  it("beats eight times a second in mechanical mode", () => {
    const seen = new Set<number>();
    for (let ms = 0; ms < 1_000; ms += 1) seen.add(secondHandAngle(base + ms, "mechanical"));
    expect(seen.size).toBe(8);
  });
  it("rests on whole seconds in tick mode and eases between them", () => {
    expect(secondHandAngle(base + 500, "tick")).toBe(60);
    expect(secondHandAngle(base, "tick")).toBeCloseTo(54);
    expect(secondHandAngle(base + 149, "tick")).toBeCloseTo(60, 0);
  });
});

describe("time zones", () => {
  it("reads offsets, including half hours and daylight saving", () => {
    const winter = utc("2026-01-15T12:00:00Z");
    const summer = utc("2026-07-15T12:00:00Z");
    expect(offsetMinutes(winter, "Asia/Kolkata")).toBe(330);
    expect(offsetMinutes(winter, "Asia/Kathmandu")).toBe(345);
    expect(offsetMinutes(winter, "America/New_York")).toBe(-300);
    expect(offsetMinutes(summer, "America/New_York")).toBe(-240);
    expect(offsetMinutes(winter, "Europe/London")).toBe(0);
    expect(offsetMinutes(summer, "Europe/London")).toBe(60);
    expect(offsetMinutes(winter, "Australia/Sydney")).toBe(660);
  });

  it("switches offset at the exact moment clocks change", () => {
    const change = utc("2026-03-08T07:00:00Z"); // 02:00 EST -> 03:00 EDT
    expect(getZonedParts(change - 1, "America/New_York")).toMatchObject({ hour: 1, minute: 59, second: 59 });
    expect(getZonedParts(change, "America/New_York")).toMatchObject({ hour: 3, minute: 0, second: 0 });
  });

  it("formats offsets", () => {
    expect(formatOffset(330)).toBe("UTC+5:30");
    expect(formatOffset(-300)).toBe("UTC\u22125");
    expect(formatOffset(0)).toBe("UTC");
  });
});

describe("zonedTimeToUtc", () => {
  it("round-trips ordinary wall times", () => {
    for (const zone of ["Asia/Tokyo", "America/Los_Angeles", "Europe/Paris", "Asia/Kolkata", "UTC"]) {
      const ts = zonedTimeToUtc({ year: 2026, month: 5, day: 20, hour: 7, minute: 45 }, zone);
      expect(getZonedParts(ts, zone)).toMatchObject({ year: 2026, month: 5, day: 20, hour: 7, minute: 45 });
    }
  });

  it("moves a skipped time forward by the gap", () => {
    const ts = zonedTimeToUtc({ year: 2026, month: 3, day: 8, hour: 2, minute: 30 }, "America/New_York");
    expect(new Date(ts).toISOString()).toBe("2026-03-08T07:30:00.000Z"); // 03:30 EDT
  });

  it("uses the first of two repeated times, west and east of Greenwich", () => {
    const newYork = zonedTimeToUtc({ year: 2026, month: 11, day: 1, hour: 1, minute: 30 }, "America/New_York");
    expect(new Date(newYork).toISOString()).toBe("2026-11-01T05:30:00.000Z");
    const london = zonedTimeToUtc({ year: 2026, month: 10, day: 25, hour: 1, minute: 30 }, "Europe/London");
    expect(new Date(london).toISOString()).toBe("2026-10-25T00:30:00.000Z");
  });
});

describe("formatting", () => {
  it("handles midnight and noon in both formats", () => {
    expect(formatHourMinute(0, 5, "12")).toBe("12:05 AM");
    expect(formatHourMinute(12, 0, "12")).toBe("12:00 PM");
    expect(formatHourMinute(0, 5, "24")).toBe("00:05");
    expect(formatHourMinute(23, 59, "12")).toBe("11:59 PM");
  });

  it("splits clock text", () => {
    expect(getClockText(utc("2026-01-01T17:04:09Z"), "UTC", "12")).toEqual({
      hour: "5",
      minute: "04",
      second: "09",
      period: "PM",
    });
    expect(getClockText(utc("2026-01-01T05:04:09Z"), "UTC", "24")).toMatchObject({ hour: "05", period: null });
  });

  it("compares calendar days across zones", () => {
    const ts = utc("2026-01-15T20:00:00Z"); // 05:00 on the 16th in Tokyo
    expect(calendarDayDiff(ts, "Asia/Tokyo", ts, "UTC")).toBe(1);
    expect(calendarDayDiff(ts, "America/New_York", ts, "Asia/Tokyo")).toBe(-1);
  });

  it("names nearby days", () => {
    const now = utc("2026-01-15T20:00:00Z");
    expect(relativeDay(now + MINUTE, now, "UTC")).toBe("Today");
    expect(relativeDay(now + 5 * HOUR, now, "UTC")).toBe("Tomorrow");
    expect(relativeDay(now + 72 * HOUR, now, "UTC")).toBe("Sunday");
  });
});
