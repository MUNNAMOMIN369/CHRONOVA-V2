import { useNow } from "@/hooks/useNow";
import { useSettings } from "@/store/settings";
import type { Alarm } from "@/types";
import { findNextAlarm, triggerAt } from "@/utils/alarms";
import { untilLabel } from "@/utils/format";
import { arcPath, polar, ticksPath } from "@/utils/geometry";
import { DAY, dayAngle, formatTime, relativeDay } from "@/utils/time";

const BAND = 404;

/** The whole day on one dial: noon at the top, midnight below, and the wait until the next ring. */
export function AlarmDial({ alarms, timeZone }: { alarms: Alarm[]; timeZone: string }) {
  const now = useNow("minute");
  const hourFormat = useSettings((state) => state.hourFormat);
  const next = findNextAlarm(alarms);
  const from = dayAngle(now, timeZone);
  const wait = next ? next.at - now : 0;
  const to = from + (wait / DAY) * 360;

  const labels =
    hourFormat === "24"
      ? ["12", "15", "18", "21", "00", "03", "06", "09"]
      : ["12 PM", "3", "6 PM", "9", "12 AM", "3", "6 AM", "9"];

  return (
    <div className="dial">
      <div className="dial-bezel" />
      <div className="dial-plate" />
      <svg
        viewBox="0 0 1000 1000"
        className="dial-print"
        role="img"
        aria-label={
          next
            ? `24 hour dial. Next alarm ${formatTime(next.at, timeZone, hourFormat)}, ${untilLabel(wait)}.`
            : "24 hour dial with no alarms switched on."
        }
      >
        {/* Night on the lower half, daylight on the upper. */}
        <circle cx={500} cy={500} r={BAND} fill="none" stroke="var(--track)" strokeWidth={34} />
        <path
          d={arcPath(500, 500, BAND, 270, 450)}
          fill="none"
          stroke="var(--track)"
          strokeWidth={34}
        />
        <path d={ticksPath(500, 500, 364, 374, 24, (i) => i % 3 === 0)} stroke="var(--dial-ink-soft)" strokeWidth={3} />
        {labels.map((label, i) => {
          const { x, y } = polar(500, 500, label.length > 2 ? 326 : 340, i * 45);
          return (
            <text
              key={i}
              x={x}
              y={y}
              dy="0.345em"
              textAnchor="middle"
              fill={i % 2 ? "var(--dial-ink-soft)" : "var(--dial-ink)"}
              style={{ fontSize: 30, fontWeight: 500, fontStretch: "100%" }}
            >
              {label}
            </text>
          );
        })}

        {next && wait < DAY && (
          <path
            d={arcPath(500, 500, BAND, from, to)}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={14}
            strokeLinecap="round"
          />
        )}

        {alarms.map((alarm) => {
          const at = triggerAt(alarm);
          if (at === null || alarm.id === next?.alarm.id) return null;
          const { x, y } = polar(500, 500, BAND, dayAngle(at, timeZone));
          return <circle key={alarm.id} cx={x} cy={y} r={11} fill="var(--dial-ink-soft)" />;
        })}

        {next && (
          <circle
            cx={polar(500, 500, BAND, to).x}
            cy={polar(500, 500, BAND, to).y}
            r={22}
            fill="var(--accent)"
            stroke="var(--dial-lo)"
            strokeWidth={6}
          />
        )}

        {/* Now */}
        <g transform={`rotate(${from} 500 500)`}>
          <path d="M500 76V116" stroke="var(--dial-ink)" strokeWidth={8} strokeLinecap="round" />
        </g>
      </svg>

      <div className="inset-[24%] flex flex-col items-center justify-center text-center text-(--dial-ink)">
        {next ? (
          <>
            <p className="text-sm text-(--dial-ink-soft)">{relativeDay(next.at, now, timeZone)}</p>
            <p className="digits mt-[2cqi] text-[12.5cqi] whitespace-nowrap">
              {formatTime(next.at, timeZone, hourFormat).replace(/ .*/, "")}
              {hourFormat === "12" && (
                <span className="ml-[0.25em] text-[0.36em] font-medium tracking-normal text-(--dial-ink-soft) [font-stretch:106%]">
                  {formatTime(next.at, timeZone, "12").split(" ")[1]}
                </span>
              )}
            </p>
            <p className="mt-[2.4cqi] max-w-full truncate font-medium">{next.alarm.label || "Alarm"}</p>
            <p className="mt-0.5 text-sm text-accent-text">{untilLabel(wait)}</p>
          </>
        ) : (
          <>
            <p className="text-lg font-medium">No alarms on</p>
            <p className="mt-1.5 text-sm text-balance text-(--dial-ink-soft)">
              Your next alarm will show here with the time left.
            </p>
          </>
        )}
      </div>
      <div className="dial-crystal" />
    </div>
  );
}
