import { useState } from "react";
import { Stepper, Switch } from "@/components/ui/Controls";
import { SectionTitle } from "@/components/ui/Page";
import { useNow } from "@/hooks/useNow";
import { FOCUS_LIMITS, useFocus } from "@/store/focus";
import { useStopwatch } from "@/store/stopwatch";
import { useTimers } from "@/store/timers";
import { cn } from "@/utils/cn";
import { humanDuration, plural } from "@/utils/format";
import { buildDailyStats, type DayStat } from "@/utils/stats";
import { MINUTE } from "@/utils/time";

const minutesLabel = (ms: number) => (ms < MINUTE ? (ms > 0 ? "under 1m" : "0m") : humanDuration(ms, false));

/** Today's sessions against the goal, then the last seven days. Tap a day for its detail. */
export function FocusStats({ timeZone }: { timeZone: string }) {
  const now = useNow("minute");
  const focusLog = useFocus((state) => state.log);
  const goal = useFocus((state) => state.config.dailyGoal);
  const timerHistory = useTimers((state) => state.history);
  const stopwatchSessions = useStopwatch((state) => state.sessions);
  const days = buildDailyStats({ focusLog, timerHistory, stopwatchSessions }, now, timeZone);
  const today = days[days.length - 1];
  const [picked, setPicked] = useState<string | null>(null);
  const selected = days.find((day) => day.key === picked) ?? today;
  const peak = Math.max(...days.map((day) => day.focusMs), 25 * MINUTE);

  return (
    <>
      <section>
        <SectionTitle aside={<span className="text-sm text-ink-mute">{minutesLabel(today.focusMs)} focused</span>}>
          Today
        </SectionTitle>
        <div className="flex items-end justify-between gap-6">
          <p className="digits text-[2.75rem]">
            {today.focusSessions}
            <span className="text-[0.5em] font-[380] tracking-normal text-ink-mute"> of {goal}</span>
          </p>
          <div
            role="img"
            aria-label={`${today.focusSessions} of ${plural(goal, "session")} done today`}
            className="flex max-w-52 flex-wrap justify-end gap-1.5 pb-1.5"
          >
            {Array.from({ length: Math.max(goal, today.focusSessions) }, (_, i) => (
              <span
                key={i}
                className={cn("size-3.5 rounded-full", i < today.focusSessions ? "bg-accent" : "border border-line-strong")}
              />
            ))}
          </div>
        </div>
      </section>

      <section>
        <SectionTitle>Last seven days</SectionTitle>
        <div className="grid grid-cols-7 gap-2" role="group" aria-label="Focus time by day">
          {days.map((day) => {
            const isSelected = day.key === selected.key;
            return (
              <button
                key={day.key}
                type="button"
                aria-pressed={isSelected}
                aria-label={`${day.fullLabel}: ${minutesLabel(day.focusMs)} focused`}
                onClick={() => setPicked(day.key)}
                className="group flex flex-col items-center gap-2 rounded-xl py-1"
              >
                <span className="flex h-24 w-full max-w-9 items-end overflow-hidden rounded-lg bg-glass-strong">
                  <span
                    className={cn(
                      "block w-full rounded-lg transition-[height,background-color] duration-300 ease-settle",
                      isSelected ? "bg-accent" : "bg-ink-mute group-hover:bg-ink-soft",
                    )}
                    style={{ height: `${(day.focusMs / peak) * 100}%` }}
                  />
                </span>
                <span className={cn("text-xs", isSelected ? "font-semibold text-ink" : "text-ink-mute")}>
                  {day.key === today.key ? "Today" : day.label}
                </span>
              </button>
            );
          })}
        </div>
        <DayDetail day={selected} />
      </section>
    </>
  );
}

function DayDetail({ day }: { day: DayStat }) {
  const rows = [
    ["Focus", day.focusMs],
    ["Timers", day.timerMs],
    ["Stopwatch", day.stopwatchMs],
  ] as const;
  return (
    <dl className="mt-4 grid grid-cols-3 border-y border-line" aria-live="polite">
      {rows.map(([name, ms]) => (
        <div key={name} className="border-l border-line py-3 pl-4 first:border-l-0 first:pl-0">
          <dt className="text-sm text-ink-mute">{name}</dt>
          <dd className="tnum mt-0.5 font-medium">{minutesLabel(ms)}</dd>
        </div>
      ))}
    </dl>
  );
}

const LENGTHS = [
  ["workMinutes", "Focus", "min"],
  ["shortMinutes", "Short break", "min"],
  ["longMinutes", "Long break", "min"],
  ["rounds", "Sessions before a long break", undefined],
  ["dailyGoal", "Daily goal", undefined],
] as const;

export function FocusConfigPanel() {
  const config = useFocus((state) => state.config);
  const configure = useFocus((state) => state.configure);
  return (
    <section>
      <SectionTitle>Session lengths</SectionTitle>
      <ul className="divide-y divide-line border-y border-line">
        {LENGTHS.map(([key, label, unit]) => (
          <li key={key} className="flex items-center justify-between gap-4 py-2.5">
            <span className="text-sm">{label}</span>
            <Stepper
              label={label.toLowerCase()}
              value={config[key]}
              min={FOCUS_LIMITS[key][0]}
              max={FOCUS_LIMITS[key][1]}
              unit={unit}
              onChange={(value) => configure({ [key]: value })}
            />
          </li>
        ))}
        <li className="flex items-center justify-between gap-4 py-3.5">
          <span className="text-sm">Start the next session automatically</span>
          <Switch
            checked={config.autoStart}
            label="Start the next session automatically"
            onChange={(autoStart) => configure({ autoStart })}
          />
        </li>
      </ul>
    </section>
  );
}
