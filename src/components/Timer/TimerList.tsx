import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play, RotateCcw, Trash2 } from "lucide-react";
import { IconButton } from "@/components/ui/Button";
import { EmptyNote } from "@/components/ui/Page";
import { useCountdown } from "@/hooks/useCountdown";
import { useTimers } from "@/store/timers";
import { useUi } from "@/store/ui";
import type { CountdownTimer } from "@/types";
import { cn } from "@/utils/cn";
import { formatCountdown, humanDuration } from "@/utils/format";
import { arcPath } from "@/utils/geometry";

function TimerCard({ timer, selected }: { timer: CountdownTimer; selected: boolean }) {
  const remaining = useCountdown(timer);
  const { select, start, pause, restart, remove, restore } = useTimers.getState();
  const toast = useUi((state) => state.toast);
  const name = timer.label || "Timer";
  const portion = Math.min(1, remaining / timer.durationMs);
  const running = timer.status === "running";
  const finished = timer.status === "finished";

  const onRemove = () => {
    const removed = remove(timer.id);
    if (removed) {
      toast({ message: `Deleted ${name}`, action: { label: "Undo", run: () => restore(removed) } });
    }
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
      className={cn(
        "glass group relative flex items-center gap-4 rounded-card py-3.5 pr-4 pl-4 transition-colors",
        selected ? "!border-line-strong" : "hover:border-line-strong",
      )}
    >
      <svg viewBox="0 0 60 60" className="size-14 shrink-0" aria-hidden="true">
        <circle cx={30} cy={30} r={25} fill="none" stroke="var(--track)" strokeWidth={5} />
        <path
          d={arcPath(30, 30, 25, 0, portion * 360)}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={5}
          strokeLinecap="round"
          opacity={running ? 1 : 0.5}
        />
      </svg>
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => select(timer.id)}
          aria-current={selected ? "true" : undefined}
          className="block max-w-full truncate text-left text-sm text-ink-soft after:absolute after:inset-0 after:rounded-card"
        >
          {name}
          <span className="text-ink-mute">, {humanDuration(timer.durationMs)}</span>
        </button>
        <p className={cn("digits mt-1.5 text-[1.75rem] font-[320]", finished && "text-accent")}>
          {finished ? "Finished" : formatCountdown(remaining)}
        </p>
      </div>
      <div className="relative z-10 flex items-center gap-1">
        <IconButton
          icon={Trash2}
          size="sm"
          label={`Delete ${name}`}
          className="text-ink-mute opacity-70 hover:text-danger group-hover:opacity-100 focus-visible:opacity-100"
          onClick={onRemove}
        />
        <IconButton
          icon={finished ? RotateCcw : running ? Pause : Play}
          label={`${finished ? "Restart" : running ? "Pause" : timer.status === "paused" ? "Resume" : "Start"} ${name}`}
          variant="glass"
          onClick={() => (finished ? restart(timer.id) : running ? pause(timer.id) : start(timer.id))}
        />
      </div>
    </motion.li>
  );
}

export function TimerList() {
  const timers = useTimers((state) => state.timers);
  const activeId = useTimers((state) => state.activeId);
  if (timers.length === 0) {
    return (
      <EmptyNote title="No timers yet">
        Start one on the dial. You can run as many as you like at the same time.
      </EmptyNote>
    );
  }
  return (
    <ul className="space-y-3">
      <AnimatePresence initial={false} mode="popLayout">
        {timers.map((timer) => (
          <TimerCard key={timer.id} timer={timer} selected={timer.id === activeId} />
        ))}
      </AnimatePresence>
    </ul>
  );
}
