import { describe, expect, it } from "vitest";
import type { Weekday } from "@/types";
import { describeRepeat, EVERY_DAY, nextOccurrence, WEEKDAYS } from "./alarms";
import { getZonedParts, HOUR } from "./time";

const NY = "America/New_York";
const iso = (ts: number) => new Date(ts).toISOString();
const at = (hour: number, minute: number, repeat: Weekday[] = []) => ({ hour, minute, repeat });

describe("nextOccurrence", () => {
  const thursday = Date.parse("2026-01-15T15:00:00Z"); // Thu 10:00 in New York

  it("picks later today when the time is still ahead", () => {
    expect(iso(nextOccurrence(at(18, 30), thursday, NY))).toBe("2026-01-15T23:30:00.000Z");
  });

  it("rolls to tomorrow once the time has passed", () => {
    expect(iso(nextOccurrence(at(7, 0), thursday, NY))).toBe("2026-01-16T12:00:00.000Z");
  });

  it("is strictly in the future, so an alarm cannot retrigger on its own minute", () => {
    const due = nextOccurrence(at(7, 0, EVERY_DAY), thursday, NY);
    expect(nextOccurrence(at(7, 0, EVERY_DAY), due, NY)).toBeGreaterThan(due);
  });

  it("skips to the next selected weekday", () => {
    const friday = Date.parse("2026-01-16T15:00:00Z");
    const next = nextOccurrence(at(7, 0, WEEKDAYS), friday, NY);
    expect(getZonedParts(next, NY)).toMatchObject({ weekday: 1, day: 19, hour: 7 });
  });

  it("waits a full week when only today is selected and has passed", () => {
    const next = nextOccurrence(at(7, 0, [4]), thursday, NY);
    expect(getZonedParts(next, NY)).toMatchObject({ weekday: 4, day: 22, hour: 7 });
  });

  it("keeps wall time steady across daylight saving changes", () => {
    const saturday = Date.parse("2026-03-07T12:30:00Z"); // 07:30 EST, day before the change
    const next = nextOccurrence(at(7, 0, EVERY_DAY), saturday, NY);
    expect(getZonedParts(next, NY)).toMatchObject({ day: 8, hour: 7, minute: 0 });
    // Only 23 hours separate the two rings.
    const previous = nextOccurrence(at(7, 0, EVERY_DAY), saturday - 24 * HOUR, NY);
    expect((next - previous) / HOUR).toBe(23);
  });

  it("rings once when clocks go back and the time happens twice", () => {
    const before = Date.parse("2026-11-01T04:00:00Z"); // 00:00 EDT
    const first = nextOccurrence(at(1, 30, EVERY_DAY), before, NY);
    expect(iso(first)).toBe("2026-11-01T05:30:00.000Z");
    expect(getZonedParts(nextOccurrence(at(1, 30, EVERY_DAY), first, NY), NY).day).toBe(2);
  });

  it("follows the zone it is given", () => {
    const next = nextOccurrence(at(7, 0), thursday, "Asia/Kolkata");
    expect(getZonedParts(next, "Asia/Kolkata")).toMatchObject({ hour: 7, minute: 0 });
  });
});

describe("describeRepeat", () => {
  it.each([
    [[], "Once"],
    [[1, 2, 3, 4, 5], "Weekdays"],
    [[0, 6], "Weekends"],
    [[0, 1, 2, 3, 4, 5, 6], "Every day"],
    [[5, 1, 3], "Mon, Wed, Fri"],
    [[0], "Sun"],
  ] as [Weekday[], string][])("%j -> %s", (days, label) => {
    expect(describeRepeat(days)).toBe(label);
  });
});
