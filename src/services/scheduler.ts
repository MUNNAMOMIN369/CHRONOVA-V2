import { useAlarms } from "@/store/alarms";
import { PHASE_NAMES, useFocus } from "@/store/focus";
import { useSettings } from "@/store/settings";
import { useTimers } from "@/store/timers";
import { useUi } from "@/store/ui";
import { triggerAt } from "@/utils/alarms";
import { humanDuration } from "@/utils/format";
import { formatHourMinute, formatTime, MINUTE, resolveTimeZone } from "@/utils/time";
import { sounds, type Playback } from "./audio/engine";
import { electLeader } from "./leader";
import { reconcileSleep } from "./monotonic";
import { closeNotification, notify } from "./notifications";
import { startServiceWorker } from "./serviceWorker";
import { createWakeup } from "./wakeup";

/** A finished timer keeps sounding for this long unless it is stopped. */
const TIMER_SOUND_LIMIT = MINUTE;

const alarmName = (label: string) => label || "Alarm";
const timerName = (label: string) => label || "Timer";

/** The next moment anything needs to happen. */
function nextDeadline(): number {
  let next = Infinity;
  for (const alarm of useAlarms.getState().alarms) next = Math.min(next, triggerAt(alarm) ?? Infinity);
  for (const timer of useTimers.getState().timers) {
    if (timer.status === "running") next = Math.min(next, timer.endAt ?? Infinity);
  }
  const focus = useFocus.getState();
  if (focus.status === "running") next = Math.min(next, focus.endAt ?? Infinity);
  return next;
}

/**
 * The one place where time turns into events.
 *
 * It compares absolute deadlines with the wall clock, so it does not matter how
 * late it is woken. Only the leading tab acts; the others mirror its state
 * through localStorage.
 */
export function startScheduler(): () => void {
  let leading = false;
  let zone = "";
  let alarmSound: { id: string; playback: Playback } | null = null;
  let timerSound: Playback | null = null;
  let running = false;

  const wakeup = createWakeup(() => run());
  const settings = () => useSettings.getState();
  const toast = useUi.getState().toast;

  /* ---------------------------------------------------------- sound */

  function syncAlarmSound() {
    const ring = leading ? useAlarms.getState().ringing.find((item) => !item.silenced) : undefined;
    if (alarmSound?.id === ring?.id) return;
    alarmSound?.playback.stop();
    alarmSound = ring
      ? { id: ring.id, playback: sounds.play(ring.sound, { volume: ring.volume, loop: true }) }
      : null;
  }

  function syncTimerSound() {
    const now = Date.now();
    const wanted =
      leading &&
      useAlarms.getState().ringing.length === 0 &&
      useTimers
        .getState()
        .timers.some(
          (timer) =>
            timer.status === "finished" &&
            !timer.acknowledged &&
            now - (timer.finishedAt ?? 0) < TIMER_SOUND_LIMIT,
        );
    if (wanted && !timerSound) {
      timerSound = sounds.play(settings().timerSound, { volume: settings().timerVolume, loop: true });
    } else if (!wanted && timerSound) {
      timerSound.stop();
      timerSound = null;
    }
  }

  /* --------------------------------------------------------- events */

  function handleAlarms(now: number) {
    const { hourFormat } = settings();
    const { rang, missed, unanswered } = useAlarms.getState().processDue(zone, now);
    for (const ring of rang) {
      void notify({
        title: alarmName(ring.label),
        body: `${formatTime(ring.scheduledFor, zone, hourFormat)}. Open Chronova to stop it.`,
        tag: ring.id,
        sticky: true,
        actions: [
          { action: "snooze", title: `Snooze ${ring.snoozeMinutes} min` },
          { action: "dismiss", title: "Dismiss" },
        ],
        data: { ringId: ring.id },
      });
    }
    for (const entry of missed) {
      toast({
        tone: "warning",
        message: `Missed ${formatHourMinute(entry.hour, entry.minute, hourFormat)} alarm${entry.label ? `, ${entry.label}` : ""}`,
        detail: "Chronova was closed or the device was asleep.",
        durationMs: 12_000,
      });
    }
    for (const entry of unanswered) void closeNotification(entry.ringId);
  }

  function handleTimers(now: number) {
    for (const { timer, late } of useTimers.getState().processDue(now)) {
      const name = timerName(timer.label);
      if (late) {
        toast({
          message: `${name} finished ${humanDuration(now - (timer.finishedAt ?? now), false)} ago`,
          detail: "Chronova was closed or the device was asleep.",
          durationMs: 10_000,
        });
        continue;
      }
      void notify({
        title: `${name} finished`,
        body: `${humanDuration(timer.durationMs)} is up.`,
        tag: `timer:${timer.id}`,
      });
    }
  }

  function handleFocus(now: number) {
    const change = useFocus.getState().processDue(now);
    if (!change) return;
    const title = `${PHASE_NAMES[change.finished]} session complete`;
    const next = PHASE_NAMES[change.next].toLowerCase();
    const detail = change.autoStarted ? `Your ${next} has started.` : `Next up: ${next}.`;
    toast({ message: title, detail, tone: "success", durationMs: 7_000 });
    if (change.late) return;
    sounds.play(settings().timerSound, { volume: settings().timerVolume });
    void notify({ title, body: detail, tag: "focus" });
  }

  /* ----------------------------------------------------------- loop */

  function run() {
    if (!leading || running) return;
    running = true;
    try {
      reconcileSleep();
      const now = Date.now();
      const current = resolveTimeZone(settings().timeZone);
      if (current !== zone) {
        zone = current;
        useAlarms.getState().reschedule(zone, now);
      }
      handleAlarms(now);
      handleTimers(now);
      handleFocus(now);
    } finally {
      running = false;
    }
    syncAlarmSound();
    syncTimerSound();
    plan();
  }

  /** Sleep until the next deadline, with a heartbeat to notice clock and zone changes. */
  function plan() {
    if (!leading) return;
    const wait = nextDeadline() - Date.now();
    wakeup.schedule(Math.max(4, Math.min(wait, wait < MINUTE ? 1_000 : 5_000)));
  }

  const onStoreChange = () => {
    if (running) return;
    syncAlarmSound();
    syncTimerSound();
    plan();
  };

  const onSettingsChange = () => {
    if (!running && leading && resolveTimeZone(settings().timeZone) !== zone) run();
  };

  const onReturn = () => {
    if (document.visibilityState !== "visible") return;
    // Clocks may have been changed while the page was away.
    if (leading && zone) useAlarms.getState().reschedule(zone);
    run();
  };

  const stopLeading = electLeader((isLeader) => {
    leading = isLeader;
    if (isLeader) run();
    else {
      syncAlarmSound();
      syncTimerSound();
    }
  });

  const stopWorker = startServiceWorker(({ action, ringId }) => {
    if (action === "snooze") useAlarms.getState().snooze(ringId);
    else useAlarms.getState().dismiss(ringId);
  });

  const unsubscribe = [
    useAlarms.subscribe(onStoreChange),
    useTimers.subscribe(onStoreChange),
    useFocus.subscribe(onStoreChange),
    useSettings.subscribe(onSettingsChange),
    useAlarms.subscribe((state, previous) => {
      for (const ring of previous.ringing) {
        if (!state.ringing.some((item) => item.id === ring.id)) void closeNotification(ring.id);
      }
    }),
  ];

  document.addEventListener("visibilitychange", onReturn);
  window.addEventListener("focus", onReturn);
  window.addEventListener("pageshow", onReturn);

  return () => {
    document.removeEventListener("visibilitychange", onReturn);
    window.removeEventListener("focus", onReturn);
    window.removeEventListener("pageshow", onReturn);
    unsubscribe.forEach((stop) => stop());
    stopLeading();
    stopWorker();
    wakeup.dispose();
    alarmSound?.playback.stop();
    timerSound?.stop();
    alarmSound = null;
    timerSound = null;
  };
}
