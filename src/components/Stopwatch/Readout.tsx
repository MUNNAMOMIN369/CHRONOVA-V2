import { useLayoutEffect, useRef } from "react";
import { useFrame } from "@/hooks/useNow";
import { monotonicNow } from "@/services/monotonic";
import { getElapsed, useStopwatch } from "@/store/stopwatch";
import { cn } from "@/utils/cn";
import { formatLap, splitStopwatch } from "@/utils/format";

/** Writes text straight to the DOM on each frame, so 60 updates a second cost React nothing. */
function useLiveText(read: (elapsed: number, lapElapsed: number) => string[]) {
  const nodes = useRef<(HTMLElement | null)[]>([]);
  const running = useStopwatch((state) => state.status === "running");
  // Subscribe so that a lap, pause or reset repaints immediately.
  useStopwatch((state) => state.accumulatedMs + state.laps.length);

  const paint = () => {
    const state = useStopwatch.getState();
    const elapsed = getElapsed(state, monotonicNow());
    const lapStart = state.laps.length > 0 ? state.laps[state.laps.length - 1].totalMs : 0;
    read(elapsed, elapsed - lapStart).forEach((text, i) => {
      const node = nodes.current[i];
      if (node && node.textContent !== text) node.textContent = text;
    });
  };
  useLayoutEffect(paint);
  useFrame(paint, running);
  return (index: number) => (node: HTMLElement | null) => {
    nodes.current[index] = node;
  };
}

/** HH:MM:SS:MS */
export function StopwatchReadout({ className }: { className?: string }) {
  const at = useLiveText((elapsed) => {
    const { hours, minutes, seconds, millis } = splitStopwatch(elapsed);
    return [hours, minutes, seconds, millis];
  });
  return (
    <p className={cn("digits flex items-baseline whitespace-nowrap", className)} role="timer" aria-label="Elapsed time">
      <span ref={at(0)}>00</span>
      <span className="colon">:</span>
      <span ref={at(1)}>00</span>
      <span className="colon">:</span>
      <span ref={at(2)}>00</span>
      <span className="text-[0.62em] text-accent">
        <span className="colon">:</span>
        <span ref={at(3)}>000</span>
      </span>
    </p>
  );
}

/** Time in the lap that has not been recorded yet. */
export function CurrentLap() {
  const at = useLiveText((_, lapElapsed) => [formatLap(lapElapsed)]);
  return <span ref={at(0)}>0.000</span>;
}

export function CurrentTotal() {
  const at = useLiveText((elapsed) => [formatLap(elapsed)]);
  return <span ref={at(0)}>0.000</span>;
}
