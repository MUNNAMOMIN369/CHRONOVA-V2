import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { CircularTimePicker, hourFromDial } from "./components/Alarm/CircularTimePicker";
import { DEFAULT_CITIES } from "./data/cities";
import { useAlarms } from "./store/alarms";
import { DEFAULT_SETTINGS, useSettings } from "./store/settings";
import { useStopwatch } from "./store/stopwatch";
import { useTimers } from "./store/timers";
import { useUi } from "./store/ui";
import { useWorld } from "./store/world";

beforeEach(() => {
  window.location.hash = "#/";
  useSettings.setState({ ...DEFAULT_SETTINGS, timeZone: "Asia/Kolkata" });
  useAlarms.setState({ alarms: [], ringing: [], history: [] });
  useTimers.setState({ timers: [], activeId: null, customPresets: [], history: [] });
  useStopwatch.setState({ status: "idle", startedAt: null, accumulatedMs: 0, laps: [], sessions: [] });
  useWorld.setState({ cities: DEFAULT_CITIES });
  useUi.setState({ toasts: [], fullscreen: false, shortcutsOpen: false, alarmEditor: { open: false, alarmId: null } });
});

const open = async (page: string, heading: string) => {
  const user = userEvent.setup();
  render(<App />);
  act(() => {
    window.location.hash = `#/${page}`;
  });
  await screen.findByRole("heading", { level: 1, name: heading });
  return user;
};

describe("navigation", () => {
  it("opens on the clock and reaches every page", async () => {
    render(<App />);
    expect(screen.getByRole("img", { name: /analog clock showing/i })).toBeInTheDocument();
    for (const [page, heading] of [
      ["alarms", "Alarms"],
      ["timer", "Timer"],
      ["stopwatch", "Stopwatch"],
      ["world", "World clock"],
      ["focus", "Focus"],
      ["settings", "Settings"],
    ]) {
      act(() => {
        window.location.hash = `#/${page}`;
      });
      expect(await screen.findByRole("heading", { level: 1, name: heading })).toBeInTheDocument();
    }
  });

  it("answers to keyboard shortcuts, but not while typing", async () => {
    const user = await open("timer", "Timer");
    await user.click(screen.getByRole("textbox", { name: "Timer name" }));
    await user.keyboard("4");
    expect(window.location.hash).toBe("#/timer");
    act(() => (document.activeElement as HTMLElement).blur());
    await user.keyboard("4");
    expect(await screen.findByRole("heading", { level: 1, name: "Stopwatch" })).toBeInTheDocument();
    await user.keyboard(" ");
    expect(useStopwatch.getState().status).toBe("running");
    await user.keyboard("l");
    expect(useStopwatch.getState().laps).toHaveLength(1);
    await user.keyboard("?");
    expect(await screen.findByRole("dialog", { name: "Keyboard shortcuts" })).toBeInTheDocument();
  });
});

describe("alarms", () => {
  it("creates, edits, toggles, deletes and restores an alarm", async () => {
    const user = await open("alarms", "Alarms");
    await user.click(screen.getByRole("button", { name: "New alarm" }));
    const dialog = await screen.findByRole("dialog", { name: "New alarm" });
    const hour = within(dialog).getByRole("textbox", { name: "Hour" });
    await user.clear(hour);
    await user.type(hour, "6");
    const minute = within(dialog).getByRole("textbox", { name: "Minute" });
    await user.clear(minute);
    await user.type(minute, "45");
    await user.click(within(dialog).getByRole("radio", { name: "PM" }));
    await user.type(within(dialog).getByLabelText("Name"), "Swim");
    await user.click(within(dialog).getByRole("button", { name: "Weekdays" }));
    await user.click(within(dialog).getByRole("button", { name: "Save alarm" }));

    expect(useAlarms.getState().alarms[0]).toMatchObject({
      hour: 18,
      minute: 45,
      label: "Swim",
      repeat: [1, 2, 3, 4, 5],
      enabled: true,
    });

    await user.click(await screen.findByRole("button", { name: /edit 6:45 pm alarm, swim, weekdays/i }));
    const edit = await screen.findByRole("dialog", { name: "Edit alarm" });
    await user.click(within(edit).getByRole("button", { name: "Wednesday" }));
    await user.click(within(edit).getByRole("button", { name: "Save alarm" }));
    expect(useAlarms.getState().alarms).toHaveLength(1);
    expect(useAlarms.getState().alarms[0].repeat).toEqual([1, 2, 4, 5]);

    await user.click(screen.getByRole("switch", { name: /6:45 pm alarm, swim/i }));
    expect(useAlarms.getState().alarms[0]).toMatchObject({ enabled: false, nextAt: null });

    await user.click(screen.getByRole("button", { name: "Delete 6:45 PM alarm" }));
    expect(useAlarms.getState().alarms).toHaveLength(0);
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    expect(useAlarms.getState().alarms).toHaveLength(1);
  });

  it("takes over the screen when ringing, and can be silenced, snoozed or dismissed", async () => {
    const user = await open("clock", "Clock");
    const ring = {
      id: "a:1",
      alarmId: "a",
      label: "Medicine",
      hour: 9,
      minute: 0,
      scheduledFor: Date.now(),
      firedAt: Date.now(),
      sound: "glass",
      volume: 0.5,
      snoozeMinutes: 9,
      silenced: false,
    };
    act(() => useAlarms.setState({ ringing: [ring] }));
    const overlay = await screen.findByRole("alertdialog", { name: "Medicine" });
    expect(within(overlay).getByRole("button", { name: "Snooze 9 min" })).toHaveFocus();
    await user.click(within(overlay).getByRole("button", { name: "Stop the sound" }));
    expect(useAlarms.getState().ringing[0].silenced).toBe(true);
    await user.click(within(overlay).getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(useAlarms.getState().history[0].outcome).toBe("dismissed");
  });

  it("removes the overlay after snoozing", async () => {
    const user = await open("clock", "Clock");
    const ring = {
      id: "a:1",
      alarmId: "a",
      label: "Medicine",
      hour: 9,
      minute: 0,
      scheduledFor: Date.now(),
      firedAt: Date.now(),
      sound: "glass",
      volume: 0.5,
      snoozeMinutes: 9,
      silenced: false,
    };
    act(() =>
      useAlarms.setState({
        alarms: [
          {
            id: "a",
            label: "Medicine",
            hour: 9,
            minute: 0,
            repeat: [],
            sound: "glass",
            volume: 0.5,
            snoozeMinutes: 9,
            enabled: true,
            createdAt: 1,
            nextAt: null,
            snoozedUntil: null,
            lastFiredFor: null,
          },
        ],
        ringing: [ring],
      }),
    );
    const overlay = await screen.findByRole("alertdialog", { name: "Medicine" });
    await user.click(within(overlay).getByRole("button", { name: "Snooze 9 min" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(useAlarms.getState().history[0].outcome).toBe("snoozed");
  });
});

describe("circular time picker", () => {
  it("maps dial positions to hours in both formats", () => {
    expect(hourFromDial(90, false, "12", 9)).toBe(3);
    expect(hourFromDial(90, false, "12", 21)).toBe(15);
    expect(hourFromDial(359, false, "12", 1)).toBe(0);
    expect(hourFromDial(0, false, "24", 1)).toBe(12);
    expect(hourFromDial(0, true, "24", 1)).toBe(0);
    expect(hourFromDial(150, true, "24", 1)).toBe(17);
  });

  it("sets the hour, moves on to minutes, and answers to arrow keys", () => {
    let time = { hour: 7, minute: 0 };
    const view = () => <CircularTimePicker {...time} format="12" onChange={(next) => { time = next; }} />;
    const { rerender } = render(view());
    const dial = screen.getByTestId("time-dial");
    dial.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200 }) as DOMRect;

    fireEvent.pointerDown(dial, { button: 0, clientX: 180, clientY: 100 });
    fireEvent.pointerUp(dial);
    expect(time.hour).toBe(3);
    rerender(view());
    fireEvent.pointerDown(dial, { button: 0, clientX: 100, clientY: 180 });
    fireEvent.pointerUp(dial);
    expect(time).toEqual({ hour: 3, minute: 30 });
    rerender(view());
    fireEvent.keyDown(dial, { key: "ArrowUp" });
    expect(time.minute).toBe(31);
  });
});

describe("timer", () => {
  it("starts from typed values, pauses, resumes and resets", async () => {
    const user = await open("timer", "Timer");
    const minutes = screen.getByRole("textbox", { name: "Minutes" });
    await user.clear(minutes);
    await user.type(minutes, "99");
    await user.tab();
    expect(minutes).toHaveValue("59");
    await user.clear(minutes);
    await user.type(minutes, "12");
    await user.type(screen.getByRole("textbox", { name: "Timer name" }), "Bread");
    await user.click(screen.getByRole("button", { name: "Start" }));
    const timer = () => useTimers.getState().timers[0];
    expect(timer()).toMatchObject({ label: "Bread", durationMs: 12 * 60_000, status: "running" });
    expect(screen.getByRole("timer", { name: /bread: 0 hours, 1[12] minutes/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Pause" }));
    expect(timer().status).toBe("paused");
    await user.click(screen.getByRole("button", { name: "Resume" }));
    expect(timer().status).toBe("running");
    await user.click(screen.getByRole("button", { name: "Reset" }));
    expect(timer()).toMatchObject({ status: "idle", remainingMs: 12 * 60_000 });
  });

  it("cannot start at zero, and can save a preset", async () => {
    const user = await open("timer", "Timer");
    const minutes = screen.getByRole("textbox", { name: "Minutes" });
    await user.clear(minutes);
    await user.type(minutes, "0");
    expect(screen.getByRole("button", { name: "Start" })).toBeDisabled();
    await user.clear(minutes);
    await user.type(minutes, "7");
    await user.click(screen.getByRole("button", { name: "Save preset" }));
    expect(useTimers.getState().customPresets[0].durationMs).toBe(7 * 60_000);
    await user.click(screen.getByRole("button", { name: "Remove preset 7m" }));
    expect(useTimers.getState().customPresets).toHaveLength(0);
  });

  it("starts from the bezel on the clock page with the keyboard", async () => {
    const user = await open("clock", "Clock");
    act(() => screen.getByRole("slider", { name: "Bezel timer" }).focus());
    await user.keyboard("{PageUp}{PageUp}{ArrowUp}");
    expect(screen.getByRole("slider", { name: "Bezel timer" })).toHaveAttribute("aria-valuenow", "11");
    await user.keyboard("{Enter}");
    expect(useTimers.getState().timers[0]).toMatchObject({ durationMs: 11 * 60_000, status: "running" });
  });
});

describe("world clock", () => {
  it("finds, adds, removes and restores cities", async () => {
    const user = await open("world", "World clock");
    await user.click(screen.getByRole("button", { name: "Add city" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a city" });
    await user.type(within(dialog).getByRole("searchbox"), "reyk");
    await user.click(await within(dialog).findByRole("button", { name: /reykjavík/i }));
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(await screen.findByRole("heading", { name: /reykjavík/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove Reykjavík" }));
    expect(useWorld.getState().cities).toHaveLength(DEFAULT_CITIES.length);
    await user.click(await screen.findByRole("button", { name: "Undo" }));
    expect(useWorld.getState().cities).toHaveLength(DEFAULT_CITIES.length + 1);
  });
});

describe("settings", () => {
  it("applies the theme, accent and format straight away", async () => {
    const user = await open("settings", "Settings");
    await user.click(screen.getByRole("radio", { name: "Light" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    await user.click(within(screen.getByRole("group", { name: "Accent color" })).getByRole("button", { name: "Glacier" }));
    expect(document.documentElement.style.getPropertyValue("--accent")).toBe("#1473c4");
    await user.click(screen.getByRole("radio", { name: "24 hour" }));
    expect(useSettings.getState().hourFormat).toBe("24");
    await user.click(screen.getByRole("button", { name: /^regent/i }));
    expect(useSettings.getState()).toMatchObject({ face: "regent", numerals: "roman" });
    await user.click(screen.getByRole("switch", { name: "Show seconds" }));
    expect(useSettings.getState().showSeconds).toBe(false);
  });
});
