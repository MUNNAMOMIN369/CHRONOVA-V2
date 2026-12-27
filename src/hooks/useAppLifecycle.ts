import { useEffect, useLayoutEffect } from "react";
import { applyAppearance } from "@/services/appearance";
import { sounds } from "@/services/audio/engine";
import { refreshNotificationState } from "@/services/notifications";
import { startScheduler } from "@/services/scheduler";
import { useAlarms } from "@/store/alarms";
import { useFocus } from "@/store/focus";
import { syncAcrossTabs } from "@/store/persist";
import { useSettings } from "@/store/settings";
import { useStopwatch } from "@/store/stopwatch";
import { useTimers } from "@/store/timers";
import { useUi } from "@/store/ui";
import { useWorld } from "@/store/world";
import { useReducedMotion, useResolvedTheme } from "./useMedia";

/** Everything that runs for as long as the app is open, started and cleaned up in one place. */
export function useAppLifecycle(): void {
  const theme = useResolvedTheme();
  const reduced = useReducedMotion();
  const accent = useSettings((state) => state.accent);

  useLayoutEffect(() => applyAppearance(theme, accent, reduced), [theme, accent, reduced]);

  useEffect(() => startScheduler(), []);

  useEffect(
    () => syncAcrossTabs([useSettings, useAlarms, useTimers, useStopwatch, useWorld, useFocus]),
    [],
  );

  // Browsers only allow sound after the person has interacted with the page.
  useEffect(() => {
    const unsubscribe = sounds.subscribe(useUi.getState().setAudio);
    const unlock = () => {
      if (sounds.status === "locked") void sounds.unlock();
    };
    const events = ["pointerdown", "pointerup", "keydown"] as const;
    for (const event of events) window.addEventListener(event, unlock, true);
    return () => {
      unsubscribe();
      for (const event of events) window.removeEventListener(event, unlock, true);
    };
  }, []);

  // Permission can also be changed from the browser's own settings.
  useEffect(() => {
    refreshNotificationState();
    window.addEventListener("focus", refreshNotificationState);
    return () => window.removeEventListener("focus", refreshNotificationState);
  }, []);
}
