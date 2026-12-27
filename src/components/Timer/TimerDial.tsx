import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useCountdown } from "@/hooks/useCountdown";
import { useNow, useFrame } from "@/hooks/useNow";
import { useSettings } from "@/store/settings";
import { getRemaining } from "@/store/timers";
import type { CountdownTimer, TimerStatus } from "@/types";
import { cn } from "@/utils/cn";
import { pad, splitCountdown } from "@/utils/format";
import { ticksPath } from "@/utils/geometry";
import { formatTime } from "@/utils/time";

export const TIMER_RING = 404;

const STATUS: Record<TimerStatus, string> = {
  idle: "Ready",
  running: "Running",
  paused: "Paused",
  finished: "Finished",
};

/** Hours, minutes and seconds, laid out the same whether they are being set or counting down. */
export function TimeGroups({ children }: { children: [ReactNode, ReactNode, ReactNode] }) {
  return (
    <div className="digits flex items-start text-[12.2cqi] [font-stretch:112%]">
      {children.map((group, i) => (
        <div key={i} className="flex items-start">
          {i > 0 && <span className="colon px-[0.02em] text-(--dial-ink-soft)">:</span>}
          <div className="flex flex-col items-center">
            {group}
            <span className="mt-[1.6cqi] text-[max(0.75rem,2.6cqi)] font-medium tracking-normal text-(--dial-ink-soft) [font-stretch:100%]">
              {["hours", "min", "sec"][i]}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function TimerDial({ timer, timeZone }: { timer: CountdownTimer; timeZone: string }) {
  const hourFormat = useSettings((state) => state.hourFormat);
  const arc = useRef<SVGCircleElement>(null);
  const head = useRef<SVGGElement>(null);
  const remaining = useCountdown(timer);
  const now = useNow("minute");
  const { hours, minutes, seconds } = splitCountdown(remaining);
  const done = Math.round((1 - Math.min(1, remaining / timer.durationMs)) * 100);
  const finished = timer.status === "finished";

  const paint = () => {
    const portion = Math.min(1, getRemaining(timer, Date.now()) / timer.durationMs);
    arc.current?.setAttribute("stroke-dasharray", `${portion.toFixed(5)} 1`);
    arc.current?.setAttribute("opacity", portion > 0 ? "1" : "0");
    head.current?.setAttribute("transform", `rotate(${(portion * 360).toFixed(3)} 500 500)`);
  };
  useLayoutEffect(paint);
  useFrame(paint, timer.status === "running");

  return (
    <div className="dial">
      <div className="dial-bezel" />
      <div className="dial-plate" />
      <svg viewBox="0 0 1000 1000" className="dial-print" aria-hidden="true">
        <path d={ticksPath(500, 500, 356, 366, 60, (i) => i % 5 === 0)} stroke="var(--dial-ink-soft)" strokeWidth={2.4} opacity={0.7} />
        <path d={ticksPath(500, 500, 348, 366, 12)} stroke="var(--dial-ink-soft)" strokeWidth={4} />
        <circle cx={500} cy={500} r={TIMER_RING} fill="none" stroke="var(--track)" strokeWidth={26} />
        <circle
          ref={arc}
          cx={500}
          cy={500}
          r={TIMER_RING}
          fill="none"
          pathLength={1}
          stroke="var(--accent)"
          strokeWidth={26}
          strokeLinecap="round"
          transform="rotate(-90 500 500)"
          className={cn("transition-[stroke] duration-300", timer.status === "paused" && "opacity-55")}
        />
        <g ref={head} className={finished ? "opacity-0" : undefined}>
          <circle cx={500} cy={500 - TIMER_RING} r={7} fill="var(--accent-on)" />
        </g>
      </svg>

      <div
        className="inset-0 flex flex-col items-center justify-center text-(--dial-ink)"
        role="timer"
        aria-label={`${timer.label || "Timer"}: ${hours} hours, ${minutes} minutes, ${seconds} seconds left. ${STATUS[timer.status]}.`}
      >
        <p className="mb-[3.2cqi] max-w-[56cqi] truncate text-[max(0.9375rem,3.4cqi)] font-medium">
          {timer.label || "Timer"}
        </p>
        <div className={cn("transition-colors duration-300", finished && "text-accent")}>
          <TimeGroups>
            {[hours, minutes, seconds].map((value, i) => (
              <span key={i} className={i === 0 && hours === 0 && !finished ? "text-(--dial-ink-soft)" : undefined}>
                {pad(value)}
              </span>
            )) as [ReactNode, ReactNode, ReactNode]}
          </TimeGroups>
        </div>
        <p className="tnum mt-[4cqi] text-[max(0.875rem,3cqi)] text-(--dial-ink-soft)">
          <span className={timer.status === "running" || finished ? "text-accent-text" : undefined}>
            {STATUS[timer.status]}
          </span>
          , {done}% done
        </p>
        <p className="mt-0.5 min-h-[1.45em] text-[max(0.8125rem,2.7cqi)] text-(--dial-ink-soft)">
          {timer.status === "running" && `Ends ${formatTime(timer.endAt ?? now, timeZone, hourFormat)}`}
          {finished && timer.finishedAt && `Ended ${formatTime(timer.finishedAt, timeZone, hourFormat)}`}
        </p>
      </div>
      <div className="dial-crystal" />
    </div>
  );
}
