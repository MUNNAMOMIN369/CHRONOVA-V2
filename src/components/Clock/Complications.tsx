import { Bell, BellRing, Hourglass, Pause, Play, Plus } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { IconButton } from "@/components/ui/Button";
import { useCountdown } from "@/hooks/useCountdown";
import { useFrame, useNow } from "@/hooks/useNow";
import { hrefFor, navigate } from "@/hooks/useRoute";
import { monotonicNow } from "@/services/monotonic";
import { useAlarms } from "@/store/alarms";
import { useSettings } from "@/store/settings";
import { getElapsed, useStopwatch } from "@/store/stopwatch";
import { getRemaining, useTimers } from "@/store/timers";
import { useUi } from "@/store/ui";
import type { PageId } from "@/types";
import { cn } from "@/utils/cn";
import { findNextAlarm } from "@/utils/alarms";
import { formatCountdown, plural, splitStopwatch, untilLabel } from "@/utils/format";
import { arcPath, polar, ticksPath } from "@/utils/geometry";
import { formatTime, getHandAngles, HOUR, MINUTE, relativeDay } from "@/utils/time";

/**
 * On a watch, any function beyond the time is a complication and gets its own
 * small dial. These three show the live state of the other tools.
 */

interface ComplicationProps {
  page: PageId;
  title: string;
  gauge: ReactNode;
  value: ReactNode;
  detail: ReactNode;
  action: ReactNode;
}

function Complication({ page, title, gauge, value, detail, action }: ComplicationProps) {
  return (
    <section className="glass group relative flex items-center gap-4 rounded-card p-4 transition-colors duration-200 hover:border-line-strong">
      <div className="size-[4.75rem] shrink-0">{gauge}</div>
      <div className="min-w-0 flex-1">
        <h2 className="text-[0.8125rem] leading-tight font-medium text-ink-mute">
          <a href={hrefFor(page)} className="after:absolute after:inset-0 after:rounded-card">
            {title}
          </a>
        </h2>
        <p className="digits mt-1 truncate py-0.5 text-[1.625rem] leading-[1.15] font-[320]">{value}</p>
        <div className="mt-1 min-h-5 truncate text-[0.8125rem] leading-tight text-ink-soft">{detail}</div>
      </div>
      <div className="relative z-10 self-center">{action}</div>
    </section>
  );
}

const Gauge = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 100 100" className="size-full" aria-hidden="true">
    <circle cx={50} cy={50} r={49} fill="var(--dial-mid)" stroke="var(--line)" />
    {children}
  </svg>
);

function AlarmComplication({ timeZone }: { timeZone: string }) {
  const now = useNow("minute");
  const alarms = useAlarms((state) => state.alarms);
  const hourFormat = useSettings((state) => state.hourFormat);
  const openEditor = useUi((state) => state.openAlarmEditor);
  const next = findNextAlarm(alarms);

  const from = getHandAngles(now, timeZone).hour;
  const wait = next ? next.at - now : 0;
  const to = from + (wait / HOUR) * 30;
  const day = next ? relativeDay(next.at, now, timeZone) : "";

  return (
    <Complication
      page="alarms"
      title="Next alarm"
      gauge={
        <Gauge>
          <path d={ticksPath(50, 50, 41, 45, 12)} stroke="var(--dial-ink-soft)" strokeWidth={1.4} />
          {next && wait <= 12 * HOUR && (
            <>
              <path
                d={arcPath(50, 50, 34, from, to)}
                fill="none"
                stroke="var(--accent)"
                strokeWidth={4}
                strokeLinecap="round"
              />
              <circle
                cx={polar(50, 50, 34, to).x}
                cy={polar(50, 50, 34, to).y}
                r={4.5}
                fill="var(--dial-ink)"
              />
            </>
          )}
          <foreignObject x={38} y={38} width={24} height={24}>
            {next ? (
              <BellRing className="size-6 text-accent-text" strokeWidth={1.7} />
            ) : (
              <Bell className="size-6 text-ink-mute" strokeWidth={1.7} />
            )}
          </foreignObject>
        </Gauge>
      }
      value={next ? formatTime(next.at, timeZone, hourFormat) : "None set"}
      detail={
        next
          ? `${day}, ${untilLabel(next.at - now)}`
          : alarms.length > 0
            ? `${plural(alarms.length, "alarm")} switched off`
            : "Add one to see it here"
      }
      action={
        <IconButton
          icon={Plus}
          label="New alarm"
          variant="glass"
          onClick={() => {
            navigate("alarms");
            openEditor();
          }}
        />
      }
    />
  );
}

function TimerComplication({ timeZone }: { timeZone: string }) {
  const now = useNow("second");
  const timers = useTimers((state) => state.timers);
  const { create, start, pause } = useTimers.getState();
  const hourFormat = useSettings((state) => state.hourFormat);

  const active = timers
    .filter((timer) => timer.status === "running" || timer.status === "paused")
    .sort(
      (a, b) =>
        Number(b.status === "running") - Number(a.status === "running") ||
        getRemaining(a, now) - getRemaining(b, now),
    )[0];

  const remaining = useCountdown(active);
  const portion = active ? Math.min(1, remaining / active.durationMs) : 0;
  const others = timers.filter((timer) => timer.status === "running" && timer !== active).length;

  return (
    <Complication
      page="timer"
      title={active ? active.label || "Timer" : "Timer"}
      gauge={
        <Gauge>
          <circle cx={50} cy={50} r={38} fill="none" stroke="var(--track)" strokeWidth={5} />
          {active && (
            <path
              d={arcPath(50, 50, 38, 0, portion * 360)}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={5}
              strokeLinecap="round"
              opacity={active.status === "paused" ? 0.5 : 1}
            />
          )}
          <foreignObject x={38} y={38} width={24} height={24}>
            <Hourglass
              className={cn("size-6", active ? "text-accent-text" : "text-ink-mute")}
              strokeWidth={1.7}
            />
          </foreignObject>
        </Gauge>
      }
      value={active ? formatCountdown(remaining) : "Ready"}
      detail={
        active ? (
          active.status === "paused" ? (
            "Paused"
          ) : (
            `Ends ${formatTime(active.endAt ?? now, timeZone, hourFormat)}${others ? `, ${others} more running` : ""}`
          )
        ) : (
          <span className="relative z-10 flex gap-1.5">
            {[5, 10, 25].map((minutes) => (
              <button
                key={minutes}
                type="button"
                aria-label={`Start a ${minutes} minute timer`}
                onClick={() => create({ durationMs: minutes * MINUTE })}
                className="rounded-full border border-line bg-glass-strong px-2 py-1 text-xs xl:px-2.5 font-medium text-ink-soft transition-colors hover:border-accent hover:text-ink"
              >
                {minutes}m
              </button>
            ))}
          </span>
        )
      }
      action={
        active ? (
          <IconButton
            icon={active.status === "running" ? Pause : Play}
            label={active.status === "running" ? "Pause timer" : "Resume timer"}
            variant={active.status === "running" ? "glass" : "primary"}
            onClick={() => (active.status === "running" ? pause(active.id) : start(active.id))}
          />
        ) : (
          <IconButton
            icon={Plus}
            label="New timer"
            variant="glass"
            onClick={() => {
              useTimers.getState().select(null);
              navigate("timer");
            }}
          />
        )
      }
    />
  );
}

function StopwatchComplication() {
  const status = useStopwatch((state) => state.status);
  const laps = useStopwatch((state) => state.laps.length);
  const { start, pause } = useStopwatch.getState();
  const hand = useRef<SVGPathElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const running = status === "running";

  const paint = () => {
    const elapsed = getElapsed(useStopwatch.getState(), monotonicNow());
    hand.current?.setAttribute("transform", `rotate(${((elapsed / 1_000) * 6) % 360} 50 50)`);
    const { hours, minutes, seconds } = splitStopwatch(elapsed);
    const value = `${hours}:${minutes}:${seconds}`;
    if (text.current && text.current.textContent !== value) text.current.textContent = value;
  };
  useFrame(paint);

  return (
    <Complication
      page="stopwatch"
      title="Stopwatch"
      gauge={
        <Gauge>
          <path d={ticksPath(50, 50, 40, 45, 12)} stroke="var(--dial-ink-soft)" strokeWidth={1.6} />
          <path d={ticksPath(50, 50, 42.5, 45, 60)} stroke="var(--dial-ink-soft)" strokeWidth={0.7} opacity={0.7} />
          <path
            ref={hand}
            d="M50 60V11"
            stroke={status === "idle" ? "var(--dial-ink-soft)" : "var(--accent)"}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
          <circle cx={50} cy={50} r={4} fill={status === "idle" ? "var(--dial-ink-soft)" : "var(--accent)"} />
        </Gauge>
      }
      value={<span ref={text}>00:00:00</span>}
      detail={
        status === "idle"
          ? "Ready"
          : `${running ? "Running" : "Paused"}${laps ? `, ${plural(laps, "lap")}` : ""}`
      }
      action={
        <IconButton
          icon={running ? Pause : Play}
          label={running ? "Pause stopwatch" : status === "paused" ? "Resume stopwatch" : "Start stopwatch"}
          variant={status === "paused" ? "primary" : "glass"}
          onClick={() => (running ? pause() : start())}
        />
      }
    />
  );
}

export function Complications({ timeZone }: { timeZone: string }) {
  return (
    <>
      <AlarmComplication timeZone={timeZone} />
      <TimerComplication timeZone={timeZone} />
      <StopwatchComplication />
    </>
  );
}
