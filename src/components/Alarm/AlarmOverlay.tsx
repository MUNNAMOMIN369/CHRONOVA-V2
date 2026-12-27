import { motion } from "framer-motion";
import { VolumeX } from "lucide-react";
import { useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/Button";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { useNow } from "@/hooks/useNow";
import { useTimeZone } from "@/hooks/usePreferences";
import { useAlarms } from "@/store/alarms";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import type { RingEvent } from "@/types";
import { ticksPath } from "@/utils/geometry";
import { formatTime, getClockText } from "@/utils/time";

/** Covers everything while an alarm rings. Queued alarms follow one at a time. */
export function AlarmOverlay() {
  const ring = useAlarms((state) => state.ringing[0]);
  return createPortal(ring ? <Ringing key={ring.id} ring={ring} /> : null, document.body);
}

function Ringing({ ring }: { ring: RingEvent }) {
  const root = useRef<HTMLDivElement>(null);
  const timeZone = useTimeZone();
  const now = useNow("second");
  const hourFormat = useSettings((state) => state.hourFormat);
  const audio = useUi((state) => state.audio);
  const toast = useUi((state) => state.toast);
  const { snooze, dismiss, silence } = useAlarms.getState();
  const { hour, minute, period } = getClockText(now, timeZone, hourFormat);
  const title = ring.label || "Alarm";
  const setFor = formatTime(ring.scheduledFor, timeZone, hourFormat);

  const onSnooze = () => {
    const until = snooze(ring.id);
    if (until) toast({ message: `Snoozed until ${formatTime(until, timeZone, hourFormat)}` });
  };

  // Escape does nothing on purpose: a half-asleep key press should not end an alarm.
  useFocusTrap(root);

  return (
    <motion.div
      ref={root}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="ringing-title"
      aria-describedby="ringing-detail"
      tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key.toLowerCase() === "s") onSnooze();
        if (event.key.toLowerCase() === "d") dismiss(ring.id);
      }}
      className="fixed inset-0 z-60 flex flex-col items-center justify-center overflow-y-auto bg-bg/85 px-6 py-8 text-center outline-none backdrop-blur-2xl"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="relative w-[min(78vw,24rem,52dvh)]">
        {!ring.silenced &&
          [0, 0.8, 1.6].map((delay) => (
            <span
              key={delay}
              aria-hidden
              className="absolute inset-0 rounded-full border-2 border-accent opacity-0"
              style={{ animation: `pulse-ring 2.4s cubic-bezier(0.2, 0.6, 0.35, 1) ${delay}s infinite` }}
            />
          ))}
        <motion.div
          className="dial"
          initial={{ scale: 0.92 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 20 }}
        >
          <div className="dial-bezel !bg-accent !bg-none" />
          <div className="dial-plate" />
          <svg viewBox="0 0 1000 1000" className="dial-print" aria-hidden="true">
            <path d={ticksPath(500, 500, 418, 436, 60)} stroke="var(--dial-ink-soft)" strokeWidth={3} />
            <path d={ticksPath(500, 500, 404, 436, 12)} stroke="var(--dial-ink)" strokeWidth={7} />
          </svg>
          <div className="inset-0 flex flex-col items-center justify-center text-(--dial-ink)">
            <p className="digits text-[20cqi]">
              {hour}
              <span className="colon">:</span>
              {minute}
            </p>
            {period && <p className="mt-[2cqi] font-medium text-(--dial-ink-soft)">{period}</p>}
          </div>
          <div className="dial-crystal" />
        </motion.div>
      </div>

      <h2 id="ringing-title" className="mt-10 max-w-lg text-3xl font-semibold tracking-tight text-balance">
        {title}
      </h2>
      <p id="ringing-detail" className="mt-2 text-ink-soft">
        {audio !== "ready" && !ring.silenced
          ? "Your browser is blocking sound. Click anywhere to hear the alarm."
          : `Set for ${setFor}`}
      </p>

      <div className="mt-9 flex w-full max-w-sm gap-3">
        <Button data-autofocus variant="primary" size="lg" className="flex-1" onClick={onSnooze}>
          Snooze {ring.snoozeMinutes} min
        </Button>
        <Button size="lg" className="flex-1" onClick={() => dismiss(ring.id)}>
          Dismiss
        </Button>
      </div>
      <Button
        variant="ghost"
        icon={VolumeX}
        className="mt-3"
        disabled={ring.silenced}
        onClick={() => silence(ring.id)}
      >
        {ring.silenced ? "Sound stopped" : "Stop the sound"}
      </Button>
    </motion.div>
  );
}
