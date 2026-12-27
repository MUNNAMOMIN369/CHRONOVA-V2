import { describe, expect, it } from "vitest";
import { ACCENTS } from "@/data/appearance";
import { CITIES, POPULAR_CITIES, searchCities } from "@/data/cities";
import type { Lap } from "@/types";
import { findLapExtremes, lapsToCsv } from "./csv";
import { formatCountdown, formatLap, formatStopwatch, humanDuration, untilLabel } from "./format";
import { angleFromCenter, arcPath, polar, shortestDelta } from "./geometry";
import { buildDailyStats } from "./stats";
import { DAY, HOUR, isValidTimeZone, MINUTE } from "./time";

describe("durations", () => {
  it("rounds countdown digits up", () => {
    expect(formatCountdown(5_000)).toBe("00:05");
    expect(formatCountdown(4_001)).toBe("00:05");
    expect(formatCountdown(4_000)).toBe("00:04");
    expect(formatCountdown(1)).toBe("00:01");
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(-50)).toBe("00:00");
    expect(formatCountdown(HOUR + 61_000)).toBe("1:01:01");
  });
  it("formats the stopwatch as HH:MM:SS:MS", () => {
    expect(formatStopwatch(0)).toBe("00:00:00:000");
    expect(formatStopwatch(3_723_045.9)).toBe("01:02:03:045");
  });
  it("formats laps compactly", () => {
    expect(formatLap(12_340)).toBe("12.340");
    expect(formatLap(72_005)).toBe("1:12.005");
  });
  it("describes durations", () => {
    expect(humanDuration(9 * HOUR + 12 * MINUTE)).toBe("9h 12m");
    expect(humanDuration(26 * HOUR)).toBe("1d 2h");
    expect(untilLabel(30_000)).toBe("in under a minute");
    expect(untilLabel(DAY)).toBe("in 24h");
    expect(untilLabel(9 * HOUR + 11 * MINUTE + 1)).toBe("in 9h 12m");
  });
});

describe("geometry", () => {
  it("measures clockwise from 12", () => {
    const rect = { left: 0, top: 0, width: 100, height: 100 };
    expect(angleFromCenter(50, 0, rect)).toBeCloseTo(0);
    expect(angleFromCenter(100, 50, rect)).toBeCloseTo(90);
    expect(angleFromCenter(50, 100, rect)).toBeCloseTo(180);
    expect(angleFromCenter(0, 50, rect)).toBeCloseTo(270);
    expect(polar(50, 50, 50, 90)).toEqual({ x: 100, y: 50 });
  });
  it("takes the short way round", () => {
    expect(shortestDelta(350, 10)).toBe(20);
    expect(shortestDelta(10, 350)).toBe(-20);
  });
  it("draws nothing for an empty arc and closes a full one", () => {
    expect(arcPath(0, 0, 10, 0, 0)).toBe("");
    expect(arcPath(0, 0, 10, 0, 360).match(/A/g)).toHaveLength(2);
  });
});

describe("laps", () => {
  const laps: Lap[] = [
    { id: "a", index: 1, lapMs: 1_000, totalMs: 1_000 },
    { id: "b", index: 2, lapMs: 800, totalMs: 1_800 },
    { id: "c", index: 3, lapMs: 1_500, totalMs: 3_300 },
  ];
  it("finds the fastest and slowest", () => {
    expect(findLapExtremes(laps)).toEqual({ fastest: "b", slowest: "c" });
    expect(findLapExtremes(laps.slice(0, 1))).toEqual({ fastest: null, slowest: null });
  });
  it("exports CSV in lap order", () => {
    const rows = lapsToCsv([...laps].reverse()).split("\r\n");
    expect(rows).toHaveLength(4);
    expect(rows[1]).toBe("1,00:00:01:000,00:00:01:000,1000,1000,");
    expect(rows[2]).toContain("fastest");
    expect(rows[3]).toContain("slowest");
  });
});

describe("cities", () => {
  it("uses only valid zones and unique ids", () => {
    expect(CITIES.filter((city) => !isValidTimeZone(city.timeZone))).toEqual([]);
    expect(new Set(CITIES.map((city) => city.id)).size).toBe(CITIES.length);
    expect(POPULAR_CITIES).toHaveLength(10);
  });
  it("ranks exact names first and ignores accents", () => {
    expect(searchCities("tokyo")[0].name).toBe("Tokyo");
    expect(searchCities("sao pau")[0].name).toBe("São Paulo");
    expect(searchCities("blr")[0].name).toBe("Bengaluru");
    expect(searchCities("india").map((c) => c.name)).toContain("Mumbai");
    expect(searchCities("zzzz")).toEqual([]);
  });
});

describe("daily stats", () => {
  it("groups by calendar day in the chosen zone", () => {
    const now = Date.parse("2026-01-15T20:00:00Z"); // already the 16th in Kolkata
    const stats = buildDailyStats(
      {
        focusLog: [
          { id: "1", phase: "work", durationMs: 25 * MINUTE, completedAt: now },
          { id: "2", phase: "short", durationMs: 5 * MINUTE, completedAt: now },
          { id: "3", phase: "work", durationMs: 25 * MINUTE, completedAt: now - 3 * HOUR },
        ],
        timerHistory: [{ id: "t", label: "", durationMs: MINUTE, completedAt: now }],
        stopwatchSessions: [],
      },
      now,
      "Asia/Kolkata",
    );
    expect(stats).toHaveLength(7);
    expect(stats[6]).toMatchObject({ key: "2026-01-16", focusSessions: 1, focusMs: 25 * MINUTE, timerMs: MINUTE });
    expect(stats[5]).toMatchObject({ key: "2026-01-15", focusSessions: 1 });
  });
});

/** WCAG relative luminance contrast. */
function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("accent contrast", () => {
  const page = { dark: "#0b0b0d", light: "#e9ebee" } as const;
  it.each(ACCENTS)("$name is readable in both themes", (accent) => {
    for (const theme of ["dark", "light"] as const) {
      const shade = accent[theme];
      expect(contrast(shade.fill, page[theme])).toBeGreaterThanOrEqual(3);
      expect(contrast(shade.text, page[theme])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(shade.on, shade.fill)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
