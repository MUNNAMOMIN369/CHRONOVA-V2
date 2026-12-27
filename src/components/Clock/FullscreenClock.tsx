import { AnimatePresence, motion } from "framer-motion";
import { Minimize, Moon, Sun } from "lucide-react";
import { useEffect, useEffectEvent, useState } from "react";
import { createPortal } from "react-dom";
import { IconButton } from "@/components/ui/Button";
import { useNow } from "@/hooks/useNow";
import { useClockAppearance, useTimeZone } from "@/hooks/usePreferences";
import { closeFullscreen } from "@/services/fullscreen";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import { cn } from "@/utils/cn";
import { formatDate, formatTime } from "@/utils/time";
import { AmbientClock } from "./AmbientClock";
import { AnalogClock } from "./AnalogClock";
import { DigitalDial } from "./DigitalDial";
import { DigitalTime } from "./DigitalTime";
import { TickSound } from "./TickSound";

const HIDE_CONTROLS_MS = 3_000;
const DIM_MS = 12_000;

export function FullscreenClock() {
  const open = useUi((state) => state.fullscreen);
  return createPortal(<AnimatePresence>{open && <Stage key="stage" />}</AnimatePresence>, document.body);
}

function Stage() {
  const timeZone = useTimeZone();
  const appearance = useClockAppearance();
  const now = useNow("minute");
  const display = useSettings((state) => state.display);
  const hourFormat = useSettings((state) => state.hourFormat);
  const dimWhenIdle = useSettings((state) => state.ambientWhenIdle);
  const [active, setActive] = useState(true);
  /** "idle" wakes on any movement; "pinned" was chosen, so it stays until clicked away. */
  const [dimmed, setDimmed] = useState<"no" | "idle" | "pinned">("no");
  const ambient = dimmed !== "no";
  const [activity, setActivity] = useState(0);

  // Leaving with the browser's own Escape key closes the clock too.
  useEffect(() => {
    const onChange = () => {
      if (!document.fullscreenElement) closeFullscreen();
    };
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const wake = useEffectEvent((event: Event) => {
    if (event instanceof KeyboardEvent && event.key === "Escape") {
      closeFullscreen();
      return;
    }
    setActive(true);
    const onControl = event.target instanceof Element && event.target.closest("button") !== null;
    if (dimmed === "idle" || (event.type === "pointerdown" && !onControl)) setDimmed("no");
    setActivity((count) => count + 1);
  });

  useEffect(() => {
    const events = ["pointermove", "pointerdown", "keydown"] as const;
    for (const event of events) window.addEventListener(event, wake);
    return () => {
      for (const event of events) window.removeEventListener(event, wake);
    };
  }, []);

  // Restarted by every movement; runs out when the clock is left alone.
  useEffect(() => {
    const hide = window.setTimeout(() => setActive(false), HIDE_CONTROLS_MS);
    const dim = dimWhenIdle
      ? window.setTimeout(() => setDimmed((now) => (now === "no" ? "idle" : now)), DIM_MS)
      : 0;
    return () => {
      window.clearTimeout(hide);
      window.clearTimeout(dim);
    };
  }, [activity, dimWhenIdle]);

  return (
    <motion.div
      role="region"
      aria-label="Full screen clock"
      data-ambient={ambient}
      className={cn(
        "fixed inset-0 z-30 grid place-items-center overflow-hidden transition-colors duration-1000",
        ambient ? "bg-black" : "bg-bg",
        !active && "cursor-none",
      )}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      {!ambient && <TickSound />}
      <AnimatePresence initial={false}>
        {ambient ? (
          <motion.div
            key="ambient"
            className="col-start-1 row-start-1"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.9 }}
          >
            <AmbientClock timeZone={timeZone} />
          </motion.div>
        ) : (
          <motion.div
            key="full"
            className="col-start-1 row-start-1 flex w-screen flex-col items-center px-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className={display === "both" ? "w-[min(88vw,70dvh)]" : "w-[min(90vw,82dvh)]"}>
              {display === "digital" ? (
                <DigitalDial timeZone={timeZone} />
              ) : (
                <AnalogClock
                  appearance={appearance}
                  timeZone={timeZone}
                  reactive
                  label={`Analog clock showing ${formatTime(now, timeZone, hourFormat)}`}
                />
              )}
            </div>
            {display === "both" && (
              <>
                <DigitalTime timeZone={timeZone} className="mt-[3.4dvh] text-[clamp(2.75rem,9dvh,6rem)]" />
                <p className="mt-[1.6dvh] text-ink-soft">
                  {formatDate(now, timeZone, { weekday: "long", day: "numeric", month: "long" })}
                </p>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className={cn(
          "absolute top-[max(1rem,env(safe-area-inset-top))] right-4 flex gap-1 transition-opacity duration-500 focus-within:opacity-100",
          !active && "opacity-0",
        )}
      >
        <IconButton
          icon={ambient ? Sun : Moon}
          label={ambient ? "Leave always-on display" : "Always-on display"}
          className={ambient ? "text-white/70 hover:bg-white/10 hover:text-white" : undefined}
          onClick={() => setDimmed(ambient ? "no" : "pinned")}
        />
        <IconButton
          icon={Minimize}
          label="Exit full screen"
          className={ambient ? "text-white/70 hover:bg-white/10 hover:text-white" : undefined}
          onClick={() => closeFullscreen()}
        />
      </div>
    </motion.div>
  );
}
