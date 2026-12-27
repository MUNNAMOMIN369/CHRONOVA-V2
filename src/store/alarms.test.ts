import { beforeEach, describe, expect, it } from "vitest";
import type { AlarmDraft } from "@/types";
import { EVERY_DAY, WEEKDAYS } from "@/utils/alarms";
import { DAY, getZonedParts, MINUTE } from "@/utils/time";
import { LATE_LIMIT, RING_LIMIT, useAlarms } from "./alarms";

const ZONE = "Asia/Kolkata";
/** Tuesday 22 December 2026, 06:00 in Kolkata. */
const NOW = Date.parse("2026-12-22T00:30:00Z");
const SEVEN = NOW + 60 * MINUTE;

const draft = (change: Partial<AlarmDraft> = {}): AlarmDraft => ({
  label: "Wake up",
  hour: 7,
  minute: 0,
  repeat: [],
  sound: "repeater",
  volume: 0.8,
  snoozeMinutes: 9,
  ...change,
});

const store = () => useAlarms.getState();
const first = () => store().alarms[0];

beforeEach(() => useAlarms.setState({ alarms: [], ringing: [], history: [] }));

describe("managing alarms", () => {
  it("adds, edits, switches off and deletes", () => {
    const alarm = store().add(draft(), ZONE, NOW);
    expect(alarm).toMatchObject({ enabled: true, nextAt: SEVEN });

    store().update(alarm.id, draft({ hour: 8, minute: 15, label: "  Later " }), ZONE, NOW);
    expect(first()).toMatchObject({ hour: 8, minute: 15, label: "Later", nextAt: SEVEN + 75 * MINUTE });

    store().setEnabled(alarm.id, false, ZONE, NOW);
    expect(first()).toMatchObject({ enabled: false, nextAt: null });
    store().setEnabled(alarm.id, true, ZONE, NOW);
    expect(first().nextAt).toBe(SEVEN + 75 * MINUTE);

    const removed = store().remove(alarm.id);
    expect(store().alarms).toHaveLength(0);
    store().restore(removed!, ZONE, NOW);
    expect(first().id).toBe(alarm.id);
  });

  it("rejects impossible values", () => {
    const alarm = store().add(draft({ hour: 99, minute: -4, volume: 7, snoozeMinutes: 0 }), ZONE, NOW);
    expect(alarm).toMatchObject({ hour: 23, minute: 0, volume: 1, snoozeMinutes: 1 });
  });
});

describe("ringing", () => {
  it("stays quiet before its time and rings once at it", () => {
    store().add(draft(), ZONE, NOW);
    expect(store().processDue(ZONE, SEVEN - 1).rang).toHaveLength(0);
    expect(store().processDue(ZONE, SEVEN).rang).toHaveLength(1);
    expect(store().processDue(ZONE, SEVEN + 200).rang).toHaveLength(0);
    expect(store().processDue(ZONE, SEVEN + 30_000).rang).toHaveLength(0);
    expect(store().ringing).toHaveLength(1);
  });

  it("switches a one-time alarm off and moves a repeating one on", () => {
    store().add(draft(), ZONE, NOW);
    store().add(draft({ repeat: EVERY_DAY }), ZONE, NOW);
    store().processDue(ZONE, SEVEN);
    const [once, daily] = store().alarms;
    expect(once).toMatchObject({ enabled: false, nextAt: null });
    expect(daily).toMatchObject({ enabled: true, nextAt: SEVEN + DAY });
  });

  it("queues alarms set for the same minute", () => {
    store().add(draft({ label: "One" }), ZONE, NOW);
    store().add(draft({ label: "Two" }), ZONE, NOW);
    store().processDue(ZONE, SEVEN);
    expect(store().ringing.map((ring) => ring.label)).toEqual(["One", "Two"]);
    store().dismiss(store().ringing[0].id, SEVEN + 1);
    expect(store().ringing.map((ring) => ring.label)).toEqual(["Two"]);
  });

  it("follows the repeat schedule over a weekend", () => {
    const friday = Date.parse("2026-12-25T01:30:00Z"); // 07:00 IST
    store().add(draft({ repeat: WEEKDAYS }), ZONE, friday - MINUTE);
    store().processDue(ZONE, friday);
    expect(getZonedParts(first().nextAt!, ZONE)).toMatchObject({ weekday: 1, day: 28, hour: 7 });
  });

  it("reports an alarm as missed when the app was away", () => {
    store().add(draft({ repeat: EVERY_DAY }), ZONE, NOW);
    const { rang, missed } = store().processDue(ZONE, SEVEN + LATE_LIMIT + 1);
    expect(rang).toHaveLength(0);
    expect(missed).toHaveLength(1);
    expect(store().ringing).toHaveLength(0);
    expect(store().history[0].outcome).toBe("missed");
    expect(first().nextAt).toBe(SEVEN + DAY);
  });

  it("falls silent when nobody answers", () => {
    store().add(draft(), ZONE, NOW);
    store().processDue(ZONE, SEVEN);
    store().processDue(ZONE, SEVEN + RING_LIMIT + 1);
    expect(store().ringing).toHaveLength(0);
    expect(store().history[0].outcome).toBe("unanswered");
  });
});

describe("snoozing", () => {
  it("rings again after the chosen time, then finishes", () => {
    store().add(draft({ snoozeMinutes: 5 }), ZONE, NOW);
    store().processDue(ZONE, SEVEN);
    const until = store().snooze(store().ringing[0].id, undefined, SEVEN + 10_000);
    expect(until).toBe(SEVEN + 10_000 + 5 * MINUTE);
    expect(first()).toMatchObject({ enabled: true, snoozedUntil: until });

    expect(store().processDue(ZONE, until! - 1).rang).toHaveLength(0);
    expect(store().processDue(ZONE, until!).rang).toHaveLength(1);
    store().dismiss(store().ringing[0].id, until! + 1);
    expect(first()).toMatchObject({ enabled: false, snoozedUntil: null });
    expect(store().history.map((entry) => entry.outcome)).toEqual(["dismissed", "snoozed"]);
  });

  it("leaves the regular schedule of a repeating alarm alone", () => {
    store().add(draft({ repeat: EVERY_DAY }), ZONE, NOW);
    store().processDue(ZONE, SEVEN);
    store().snooze(store().ringing[0].id, 9, SEVEN);
    expect(first()).toMatchObject({ nextAt: SEVEN + DAY, snoozedUntil: SEVEN + 9 * MINUTE });
    store().cancelSnooze(first().id);
    expect(first()).toMatchObject({ enabled: true, nextAt: SEVEN + DAY, snoozedUntil: null });
  });

  it("does not forget a snoozed one-time alarm when schedules are rechecked", () => {
    store().add(draft(), ZONE, NOW);
    store().processDue(ZONE, SEVEN);
    store().snooze(store().ringing[0].id, 9, SEVEN);
    store().reschedule(ZONE, SEVEN + MINUTE);
    expect(first()).toMatchObject({ nextAt: null, snoozedUntil: SEVEN + 9 * MINUTE });
  });
});

describe("clock and zone changes", () => {
  it("moves alarms when the time zone changes", () => {
    store().add(draft(), ZONE, NOW);
    store().reschedule("Asia/Tokyo", NOW);
    expect(getZonedParts(first().nextAt!, "Asia/Tokyo")).toMatchObject({ hour: 7, minute: 0 });
  });

  it("does not ring again when the clock is set back past an alarm that rang", () => {
    store().add(draft({ repeat: EVERY_DAY }), ZONE, NOW);
    store().processDue(ZONE, SEVEN);
    store().dismiss(store().ringing[0].id, SEVEN);
    store().reschedule(ZONE, SEVEN - 10 * MINUTE);
    expect(first().nextAt).toBe(SEVEN + DAY);
  });
});

describe("persistence", () => {
  it("survives a reload, dropping anything unreadable", async () => {
    store().add(draft({ label: "Kept" }), ZONE, NOW);
    const saved = JSON.parse(localStorage.getItem("chronova:alarms")!);
    saved.state.alarms.push(null, { id: 5 }, { id: "odd", hour: "x", minute: 90 });
    localStorage.setItem("chronova:alarms", JSON.stringify(saved));
    await useAlarms.persist.rehydrate();
    expect(store().alarms.map((alarm) => alarm.id)).toEqual([saved.state.alarms[0].id, "odd"]);
    expect(store().alarms[1]).toMatchObject({ hour: 7, minute: 59, enabled: false });
  });
});
