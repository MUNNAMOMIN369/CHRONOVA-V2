import { AnimatePresence, motion } from "framer-motion";
import { VolumeX } from "lucide-react";
import { useEffect } from "react";
import { useNow } from "@/hooks/useNow";
import { useWakeLock } from "@/hooks/useWakeLock";
import { useAlarms } from "@/store/alarms";
import { getFocusRemaining, PHASE_NAMES, useFocus } from "@/store/focus";
import { useSettings } from "@/store/settings";
import { getRemaining, useTimers } from "@/store/timers";
import { useUi } from "@/store/ui";
import type { PageId } from "@/types";
import { formatCountdown } from "@/utils/format";
import { NAV_ITEMS } from "./items";

/** Puts whatever is running in the tab title, so it can be followed from another tab. */
export function DocumentTitle({ page }: { page: PageId }) {
  const now = useNow("second");
  const ringing = useAlarms((state) => state.ringing[0]);
  const timers = useTimers((state) => state.timers);
  const focus = useFocus();

  const timer = timers
    .filter((item) => item.status === "running")
    .sort((a, b) => getRemaining(a, now) - getRemaining(b, now))[0];

  let title = "Chronova: Every Second, Perfectly Managed";
  if (ringing) title = `${ringing.label || "Alarm"} is ringing`;
  else if (timer) title = `${formatCountdown(getRemaining(timer, now))} ${timer.label || "Timer"}`;
  else if (focus.status === "running") {
    title = `${formatCountdown(getFocusRemaining(focus, now))} ${PHASE_NAMES[focus.phase]}`;
  } else if (page !== "clock") {
    title = `${NAV_ITEMS.find((item) => item.id === page)?.label} | Chronova`;
  }

  useEffect(() => {
    document.title = title;
  }, [title]);
  return null;
}

export function ScreenLock() {
  const keepAwake = useSettings((state) => state.keepAwake);
  const fullscreen = useUi((state) => state.fullscreen);
  useWakeLock(keepAwake === "always" || (keepAwake === "fullscreen" && fullscreen));
  return null;
}

/** Shown only when something is due to make a sound and the browser would still block it. */
export function SoundLockedNotice({ page }: { page: PageId }) {
  const audio = useUi((state) => state.audio);
  const hasAlarm = useAlarms((state) => state.alarms.some((alarm) => alarm.enabled) && state.ringing.length === 0);
  const hasTimer = useTimers((state) => state.timers.some((timer) => timer.status === "running"));
  const show = audio === "locked" && page !== "alarms" && (hasAlarm || hasTimer);
  return (
    <AnimatePresence>
      {show && (
        <motion.p
          role="status"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0, transition: { delay: 1.4 } }}
          exit={{ opacity: 0 }}
          className="pointer-events-none fixed inset-x-0 top-4 z-20 mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-2.5 rounded-full border border-line-strong bg-solid/85 px-4 py-2 text-sm text-ink-soft shadow-[var(--shade)] backdrop-blur-xl max-md:top-16 md:translate-x-12"
        >
          <VolumeX aria-hidden className="size-4 text-accent-text" />
          Click anywhere once so alarms can make sound
        </motion.p>
      )}
    </AnimatePresence>
  );
}
