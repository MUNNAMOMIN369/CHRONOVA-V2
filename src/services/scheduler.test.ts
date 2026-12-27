import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAlarms } from "@/store/alarms";
import { DEFAULT_FOCUS, useFocus } from "@/store/focus";
import { DEFAULT_SETTINGS, useSettings } from "@/store/settings";
import { useTimers } from "@/store/timers";
import { useUi } from "@/store/ui";
import { MINUTE, SECOND } from "@/utils/time";
import { sounds } from "./audio/engine";
import { startScheduler } from "./scheduler";

const ZONE = "Asia/Kolkata";
/** 06:58:00 in Kolkata. */
const START = Date.parse("2026-12-22T01:28:00Z");

const stopSound = vi.fn();
let play: ReturnType<typeof vi.spyOn>;
let stop: () => void;

beforeEach(() => {
  vi.useFakeTimers({ now: START });
  stopSound.mockClear();
  play = vi.spyOn(sounds, "play").mockReturnValue({ stop: stopSound });
  useSettings.setState({ ...DEFAULT_SETTINGS, timeZone: ZONE });
  useAlarms.setState({ alarms: [], ringing: [], history: [] });
  useTimers.setState({ timers: [], activeId: null, history: [] });
  useFocus.setState({ config: DEFAULT_FOCUS, log: [] });
  useFocus.getState().resetCycle();
  useUi.setState({ toasts: [] });
  stop = startScheduler();
});

afterEach(() => {
  stop();
  vi.useRealTimers();
});

const addAlarm = (sound = "glass") =>
  useAlarms.getState().add(
    { label: "Gym", hour: 7, minute: 0, repeat: [], sound, volume: 0.5, snoozeMinutes: 5 },
    ZONE,
  );

describe("scheduler", () => {
  it("rings at the set second with the chosen sound, once", () => {
    addAlarm();
    vi.advanceTimersByTime(2 * MINUTE - 10);
    expect(useAlarms.getState().ringing).toHaveLength(0);
    vi.advanceTimersByTime(10);
    expect(useAlarms.getState().ringing).toHaveLength(1);
    expect(useAlarms.getState().ringing[0].firedAt - (START + 2 * MINUTE)).toBeLessThan(10);
    vi.advanceTimersByTime(2 * MINUTE);
    expect(play).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledWith("glass", { volume: 0.5, loop: true });
  });

  it("stops the sound on dismiss, on silence and on snooze, then rings again", () => {
    addAlarm();
    vi.advanceTimersByTime(2 * MINUTE);
    const ring = () => useAlarms.getState().ringing[0];

    useAlarms.getState().silence(ring().id);
    expect(stopSound).toHaveBeenCalledTimes(1);
    expect(useAlarms.getState().ringing).toHaveLength(1);

    useAlarms.getState().snooze(ring().id);
    vi.advanceTimersByTime(5 * MINUTE);
    expect(play).toHaveBeenCalledTimes(2);
    useAlarms.getState().dismiss(ring().id);
    expect(stopSound).toHaveBeenCalledTimes(2);
  });

  it("finishes a timer on time, sounds for a minute, and stops when acknowledged", () => {
    const { id } = useTimers.getState().create({ label: "Tea", durationMs: 90 * SECOND });
    vi.advanceTimersByTime(90 * SECOND);
    expect(useTimers.getState().timers[0]).toMatchObject({ status: "finished", acknowledged: false });
    expect(play).toHaveBeenCalledWith("marimba", expect.objectContaining({ loop: true }));
    useTimers.getState().acknowledge(id);
    expect(stopSound).toHaveBeenCalledTimes(1);

    useTimers.getState().restart(id);
    vi.advanceTimersByTime(90 * SECOND + 65 * SECOND);
    expect(stopSound).toHaveBeenCalledTimes(2);
  });

  it("catches up after sleep: a recent alarm rings, an old one is reported", () => {
    addAlarm();
    vi.setSystemTime(START + 4 * MINUTE);
    vi.advanceTimersByTime(5 * SECOND);
    expect(useAlarms.getState().ringing).toHaveLength(1);
    useAlarms.getState().dismiss(useAlarms.getState().ringing[0].id);

    useAlarms.getState().add(
      { label: "Train", hour: 7, minute: 30, repeat: [], sound: "glass", volume: 1, snoozeMinutes: 5 },
      ZONE,
    );
    vi.setSystemTime(START + 120 * MINUTE);
    vi.advanceTimersByTime(5 * SECOND);
    expect(useAlarms.getState().ringing).toHaveLength(0);
    expect(useUi.getState().toasts.map((toast) => toast.message)).toContain("Missed 7:30 AM alarm, Train");
  });

  it("moves through focus sessions by itself", () => {
    useFocus.getState().start();
    vi.advanceTimersByTime(25 * MINUTE);
    expect(useFocus.getState()).toMatchObject({ phase: "short", status: "running" });
    vi.advanceTimersByTime(5 * MINUTE);
    expect(useFocus.getState()).toMatchObject({ phase: "work", round: 2, status: "running" });
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("does nothing after it is stopped", () => {
    addAlarm();
    stop();
    vi.advanceTimersByTime(5 * MINUTE);
    expect(useAlarms.getState().ringing).toHaveLength(0);
    expect(play).not.toHaveBeenCalled();
  });
});
