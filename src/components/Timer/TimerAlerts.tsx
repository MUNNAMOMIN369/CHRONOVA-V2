import { AnimatePresence, motion } from "framer-motion";
import { BellRing } from "lucide-react";
import { createPortal } from "react-dom";
import { useShallow } from "zustand/react/shallow";
import { Button } from "@/components/ui/Button";
import { useTimers } from "@/store/timers";
import { humanDuration } from "@/utils/format";

/** Finished timers ask for attention at the top of whatever page is open. */
export function TimerAlerts() {
  const finished = useTimers(
    useShallow((state) =>
      state.timers.filter((timer) => timer.status === "finished" && !timer.acknowledged),
    ),
  );
  const { acknowledge, restart } = useTimers.getState();

  return createPortal(
    <div
      role="alert"
      className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-50 flex flex-col items-center gap-2 px-4 md:pl-28"
    >
      <AnimatePresence>
        {finished.map((timer) => (
          <motion.div
            key={timer.id}
            layout
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-full border border-accent bg-solid/90 py-2 pr-2 pl-5 shadow-[var(--shade-high)] backdrop-blur-xl"
          >
            <BellRing aria-hidden className="size-5 shrink-0 text-accent-text" strokeWidth={1.9} />
            <p className="min-w-0 flex-1 truncate">
              <span className="font-semibold">
                {timer.label || `${humanDuration(timer.durationMs)} timer`} finished
              </span>
              {timer.label && <span className="text-ink-soft"> after {humanDuration(timer.durationMs)}</span>}
            </p>
            <Button size="sm" onClick={() => restart(timer.id)}>
              Restart
            </Button>
            <Button size="sm" variant="primary" onClick={() => acknowledge(timer.id)}>
              Stop
            </Button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    document.body,
  );
}
