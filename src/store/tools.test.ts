import { beforeEach, describe, expect, it } from "vitest";
import { MINUTE, SECOND } from "@/utils/time";
import { DEFAULT_FOCUS, getFocusRemaining, useFocus } from "./focus";
import { DEFAULT_SETTINGS, sanitizeSettings, useSettings } from "./settings";
import { getElapsed, useStopwatch } from "./stopwatch";
import { getRemaining, MAX_TIMER_MS, useTimers } from "./timers";

const T0 = 1_800_000_000_000;

describe("timers", () => {
  const store = () => useTimers.getState();
  beforeEach(() => useTimers.setState({ timers: [], activeId: null, customPresets: [], history: [] }));

  it("counts down against an absolute end time", () => {
    const timer = store().create({ label: "Tea", durationMs: 4 * MINUTE }, T0);
    expect(timer).toMatchObject({ status: "running", endAt: T0 + 4 * MINUTE });
    expect(getRemaining(timer, T0 + 90 * SECOND)).toBe(150 * SECOND);
    // No ticks happened in between, as in a throttled background tab.
    expect(getRemaining(timer, T0 + 239 * SECOND)).toBe(SECOND);
    expect(getRemaining(timer, T0 + 10 * MINUTE)).toBe(0);
  });

  it("pauses, resumes, resets and restarts", () => {
    const { id } = store().create({ durationMs: 60 * SECOND }, T0);
    const timer = () => store().timers[0];
    store().pause(id, T0 + 20 * SECOND);
    expect(timer()).toMatchObject({ status: "paused", remainingMs: 40 * SECOND, endAt: null });
    expect(getRemaining(timer(), T0 + 999 * SECOND)).toBe(40 * SECOND);

    store().start(id, T0 + 100 * SECOND);
    expect(timer()).toMatchObject({ status: "running", endAt: T0 + 140 * SECOND });

    store().reset(id);
    expect(timer()).toMatchObject({ status: "idle", remainingMs: 60 * SECOND, endAt: null });
    store().restart(id, T0);
    expect(timer()).toMatchObject({ status: "running", endAt: T0 + 60 * SECOND });
  });

  it("runs several timers independently", () => {
    const a = store().create({ label: "A", durationMs: 10 * SECOND }, T0);
    const b = store().create({ label: "B", durationMs: 30 * SECOND }, T0);
    store().pause(a.id, T0 + 5 * SECOND);
    expect(store().processDue(T0 + 30 * SECOND).map(({ timer }) => timer.id)).toEqual([b.id]);
    expect(store().timers.find((timer) => timer.id === a.id)).toMatchObject({ status: "paused" });
    expect(store().history).toHaveLength(1);
    expect(store().processDue(T0 + 31 * SECOND)).toEqual([]);
  });

  it("asks for attention only if it finished while the app was open", () => {
    store().create({ durationMs: 10 * SECOND }, T0);
    expect(store().processDue(T0 + 10 * SECOND)[0].late).toBe(false);
    expect(store().timers[0]).toMatchObject({ status: "finished", acknowledged: false });

    store().create({ durationMs: 10 * SECOND }, T0);
    expect(store().processDue(T0 + 20 * MINUTE)[0].late).toBe(true);
    expect(store().timers[0]).toMatchObject({ acknowledged: true, finishedAt: T0 + 10 * SECOND });
  });

  it("extends a running timer and keeps durations in range", () => {
    const { id } = store().create({ durationMs: 60 * SECOND }, T0);
    store().extend(id, MINUTE, T0);
    expect(store().timers[0]).toMatchObject({ durationMs: 2 * MINUTE, endAt: T0 + 2 * MINUTE });
    expect(store().create({ durationMs: 0 }, T0).durationMs).toBe(SECOND);
    expect(store().create({ durationMs: 1e12 }, T0).durationMs).toBe(MAX_TIMER_MS);
  });

  it("restores a running timer after a reload", async () => {
    store().create({ label: "Rice", durationMs: 12 * MINUTE }, T0);
    const saved = localStorage.getItem("chronova:timers")!;
    useTimers.setState({ timers: [], activeId: null });
    localStorage.setItem("chronova:timers", saved);
    await useTimers.persist.rehydrate();
    expect(getRemaining(store().timers[0], T0 + 2 * MINUTE)).toBe(10 * MINUTE);
  });
});

describe("stopwatch", () => {
  const store = () => useStopwatch.getState();
  beforeEach(() =>
    useStopwatch.setState({
      status: "idle",
      startedAt: null,
      wallStartedAt: null,
      accumulatedMs: 0,
      laps: [],
      sessions: [],
    }),
  );

  it("adds up time across pauses to the millisecond", () => {
    store().start(1_000.25);
    expect(getElapsed(store(), 4_000.75)).toBeCloseTo(3_000.5);
    store().pause(4_000.75);
    expect(getElapsed(store(), 99_999)).toBeCloseTo(3_000.5);
    store().start(50_000);
    expect(getElapsed(store(), 50_250)).toBeCloseTo(3_250.5);
  });

  it("splits laps without losing time", () => {
    store().start(0);
    store().lap(1_200);
    store().lap(2_000);
    store().pause(2_500);
    store().start(10_000);
    store().lap(10_700);
    expect(store().laps.map((lap) => [lap.index, lap.lapMs, lap.totalMs])).toEqual([
      [1, 1_200, 1_200],
      [2, 800, 2_000],
      [3, 1_200, 3_200],
    ]);
  });

  it("keeps a session on reset, with the open lap included", () => {
    store().start(0);
    store().lap(1_000);
    store().reset(1_600, T0);
    expect(store()).toMatchObject({ status: "idle", accumulatedMs: 0, laps: [] });
    expect(store().sessions[0]).toMatchObject({ totalMs: 1_600, endedAt: T0 });
    expect(store().sessions[0].laps.map((lap) => lap.lapMs)).toEqual([1_000, 600]);
    store().reset(0, T0);
    expect(store().sessions).toHaveLength(1);
  });
});

describe("focus", () => {
  const store = () => useFocus.getState();
  beforeEach(() => {
    useFocus.setState({ config: DEFAULT_FOCUS, log: [] });
    store().resetCycle();
  });

  it("runs 25 / 5 four times, then takes the long break", () => {
    let now = T0;
    store().start(now);
    const seen: string[] = [];
    for (let i = 0; i < 9; i += 1) {
      seen.push(`${store().phase}${store().round}`);
      now = store().endAt!;
      expect(store().processDue(now - 1)).toBeNull();
      expect(store().processDue(now)).toMatchObject({ autoStarted: true });
    }
    expect(seen).toEqual(["work1", "short1", "work2", "short2", "work3", "short3", "work4", "long4", "work1"]);
    expect(store().log.filter((entry) => entry.phase === "work")).toHaveLength(5);
  });

  it("chains sessions from the exact end time, however late it is noticed", () => {
    store().start(T0);
    store().processDue(T0 + 25 * MINUTE + 900);
    expect(store().endAt).toBe(T0 + 30 * MINUTE);
  });

  it("waits when automatic start is off, or after a long absence", () => {
    store().configure({ autoStart: false });
    store().start(T0);
    expect(store().processDue(T0 + 25 * MINUTE)).toMatchObject({ autoStarted: false, next: "short" });
    expect(store().status).toBe("idle");

    store().configure({ autoStart: true });
    store().start(T0);
    expect(store().processDue(T0 + 3 * 60 * MINUTE)).toMatchObject({ autoStarted: false, late: true });
  });

  it("pauses, resumes, resets and skips", () => {
    store().start(T0);
    store().pause(T0 + 10 * MINUTE);
    expect(getFocusRemaining(store(), T0 + 99 * MINUTE)).toBe(15 * MINUTE);
    store().start(T0 + 20 * MINUTE);
    expect(store().endAt).toBe(T0 + 35 * MINUTE);
    store().reset();
    expect(store()).toMatchObject({ status: "idle", remainingMs: 25 * MINUTE });
    store().skip();
    expect(store()).toMatchObject({ phase: "short", remainingMs: 5 * MINUTE });
    expect(store().log).toHaveLength(0);
  });

  it("applies new lengths at once when idle, but not to a session in progress", () => {
    store().configure({ workMinutes: 50 });
    expect(store().remainingMs).toBe(50 * MINUTE);
    store().start(T0);
    store().configure({ workMinutes: 10, rounds: 999 });
    expect(store()).toMatchObject({ durationMs: 50 * MINUTE, endAt: T0 + 50 * MINUTE });
    expect(store().config).toMatchObject({ workMinutes: 10, rounds: 8 });
  });
});

describe("settings", () => {
  beforeEach(() => useSettings.setState(DEFAULT_SETTINGS));

  it("saves changes and reads them back", async () => {
    useSettings.getState().set("theme", "light");
    useSettings.getState().setFace("regent");
    const saved = localStorage.getItem("chronova:settings")!;
    useSettings.setState(DEFAULT_SETTINGS);
    localStorage.setItem("chronova:settings", saved);
    await useSettings.persist.rehydrate();
    expect(useSettings.getState()).toMatchObject({ theme: "light", face: "regent", numerals: "roman" });
  });

  it("falls back field by field when stored data is damaged", () => {
    expect(sanitizeSettings("nonsense")).toEqual(DEFAULT_SETTINGS);
    expect(
      sanitizeSettings({ theme: "neon", alarmVolume: 9, timeZone: "Mars/Olympus", hourFormat: "24", snoozeMinutes: "x" }),
    ).toEqual({ ...DEFAULT_SETTINGS, alarmVolume: 1, hourFormat: "24" });
  });

  it("keeps uploaded sounds when settings are reset", () => {
    useSettings.setState({ theme: "light", customSounds: [{ id: "custom:1", name: "Birds" }] });
    useSettings.getState().reset();
    expect(useSettings.getState()).toMatchObject({ theme: "dark", customSounds: [{ name: "Birds" }] });
  });
});
