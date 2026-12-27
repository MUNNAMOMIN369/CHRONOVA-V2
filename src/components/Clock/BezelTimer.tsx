import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import { useDialDrag } from "@/hooks/useDialDrag";
import { useNow } from "@/hooks/useNow";
import { useAlarms } from "@/store/alarms";
import { useSettings } from "@/store/settings";
import { getRemaining, useTimers } from "@/store/timers";
import { triggerAt } from "@/utils/alarms";
import { arcPath, clamp, normalizeAngle, polar, ticksPath } from "@/utils/geometry";
import { formatTime, getHandAngles, HOUR, MINUTE } from "@/utils/time";

const MAX_MINUTES = 60;
const RING = 474;
const FIVES = Array.from({ length: 12 }, (_, i) => i * 5);

/**
 * The bezel works like the one on a dive watch. Its zero lines up with the
 * minute hand; turning it marks how long to wait. A running timer stays on the
 * ring as an arc that the minute hand closes, at exactly the speed time passes.
 */
export function BezelTimer({ timeZone }: { timeZone: string }) {
  const now = useNow("second");
  const hourFormat = useSettings((state) => state.hourFormat);
  const timers = useTimers((state) => state.timers);
  const createTimer = useTimers((state) => state.create);
  const alarms = useAlarms((state) => state.alarms);

  const ring = useRef<HTMLDivElement>(null);
  const before = useRef(0);
  const [minutes, setMinutes] = useState(0);
  const [dragging, setDragging] = useState(false);

  const zero = getHandAngles(now, timeZone).minute;
  const engaged = dragging || minutes > 0;
  const endsAt = formatTime(now + minutes * MINUTE, timeZone, hourFormat);

  const start = () => {
    if (minutes === 0) return;
    createTimer({ durationMs: minutes * MINUTE });
    setMinutes(0);
  };

  /* ------------------------------------------------------------ pointer */

  const turn = (total: number, event: PointerEvent) => {
    const next = clamp(Math.round(total / 6), 0, MAX_MINUTES);
    if (next === minutes) return;
    setMinutes(next);
    if (event.pointerType === "touch") navigator.vibrate?.(4);
  };
  const finish = () => setDragging(false);
  const begin = () => {
    before.current = minutes;
    setDragging(true);
  };
  const shared = {
    turn,
    finish,
    // The browser took the gesture for scrolling, so undo what it did here.
    cancel: () => {
      setMinutes(before.current);
      setDragging(false);
    },
  };

  /** Pressing the ring jumps to that spot; the handle carries on from where it is. */
  const ringDrag = useDialDrag(ring, {
    ...shared,
    begin: (angle) => {
      begin();
      const total = normalizeAngle(angle - zero);
      setMinutes(clamp(Math.round(total / 6), 1, MAX_MINUTES));
      return total;
    },
  });
  const gripDrag = useDialDrag(ring, {
    ...shared,
    begin: () => {
      begin();
      return minutes * 6;
    },
  });

  const onKeyDown = (event: KeyboardEvent) => {
    const steps: Record<string, number> = {
      ArrowUp: minutes + 1,
      ArrowRight: minutes + 1,
      ArrowDown: minutes - 1,
      ArrowLeft: minutes - 1,
      PageUp: minutes + 5,
      PageDown: minutes - 5,
      Home: 0,
      End: MAX_MINUTES,
      Escape: 0,
    };
    if (event.key in steps) {
      event.preventDefault();
      setMinutes(clamp(steps[event.key], 0, MAX_MINUTES));
    } else if (event.key === "Enter" && minutes > 0) {
      event.preventDefault();
      start();
    }
  };

  /* ------------------------------------------------------- what to draw */

  const running = timers
    .filter((timer) => timer.status === "running")
    .map((timer) => getRemaining(timer, now))
    .filter((remaining) => remaining > 0 && remaining <= HOUR)
    .sort((a, b) => a - b)[0];

  const upcoming = alarms
    .map((alarm) => ({ alarm, at: triggerAt(alarm) }))
    .filter((item): item is { alarm: (typeof alarms)[number]; at: number } =>
      item.at !== null && item.at > now && item.at - now < 12 * HOUR,
    );

  const target = zero + minutes * 6;

  return (
    <>
      <div
        ref={ring}
        className="bezel pointer-events-none inset-0 rounded-full"
        data-engaged={engaged}
        role="slider"
        tabIndex={0}
        aria-label="Bezel timer"
        aria-valuemin={0}
        aria-valuemax={MAX_MINUTES}
        aria-valuenow={minutes}
        aria-valuetext={
          minutes === 0
            ? "Not set. Use the arrow keys to choose minutes."
            : `${minutes} minutes, ends at ${endsAt}. Press Enter to start.`
        }
        onKeyDown={onKeyDown}
      >
        <svg viewBox="0 0 1000 1000" className="absolute inset-0 size-full overflow-visible">
          {running !== undefined && !engaged && (
            <>
              <path
                d={arcPath(500, 500, RING, zero, zero + (running / MINUTE) * 6)}
                fill="none"
                stroke="var(--accent)"
                strokeWidth={13}
                strokeLinecap="round"
              />
              <circle
                {...toCircle(polar(500, 500, RING, zero + (running / MINUTE) * 6))}
                r={12}
                fill="var(--accent)"
              />
            </>
          )}

          {engaged && (
            <path
              d={arcPath(500, 500, RING, zero, target)}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={42}
            />
          )}

          <g className="bezel-scale" transform={`rotate(${zero} 500 500)`}>
            <path
              d={ticksPath(500, 500, 466, 482, 60, (i) => i % 5 === 0)}
              stroke="var(--dial-ink)"
              strokeWidth={2.4}
              opacity={0.55}
            />
            {FIVES.slice(1).map((value) => (
              <text
                key={value}
                x={500}
                y={500 - RING}
                dy="0.345em"
                textAnchor="middle"
                transform={`rotate(${value * 6} 500 500)`}
                fill={value <= minutes ? "var(--accent-on)" : "var(--dial-ink)"}
                style={{ fontSize: 27, fontWeight: 620, fontStretch: "108%" }}
              >
                {value}
              </text>
            ))}
          </g>

          {upcoming.map(({ alarm, at }) => (
            <circle
              key={alarm.id}
              {...toCircle(polar(500, 500, 447, getHandAngles(at, timeZone).hour))}
              r={9}
              fill="var(--accent)"
              stroke="var(--dial-lo)"
              strokeWidth={5}
            />
          ))}

          <circle
            className="bezel-hit"
            cx={500}
            cy={500}
            r={RING}
            fill="none"
            stroke="transparent"
            strokeWidth={58}
            {...ringDrag}
          />

          <g transform={`rotate(${target} 500 500)`}>
            {engaged ? (
              <circle cx={500} cy={500 - RING} r={20} fill="#ffffff" stroke="var(--accent-on)" strokeWidth={7} />
            ) : (
              <path d="M500 49 L484.5 20 H515.5 Z" fill="var(--accent)" />
            )}
            <circle
              className="bezel-grip"
              data-testid="bezel-grip"
              cx={500}
              cy={500 - RING}
              r={62}
              fill="transparent"
              {...gripDrag}
            />
          </g>
        </svg>
      </div>

      <AnimatePresence>
        {minutes > 0 && (
          <motion.div
            className="inset-x-0 bottom-[17%] flex justify-center"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
          >
            <div className="flex items-center gap-3 rounded-full border border-line-strong bg-solid/75 py-1.5 pr-1.5 pl-5 shadow-[var(--shade-high)] backdrop-blur-xl">
              <p className="tnum py-1 leading-tight whitespace-nowrap">
                <span className="block text-base font-semibold">{minutes} min</span>
                <span className="block text-xs text-ink-soft">ends {endsAt}</span>
              </p>
              <Button variant="primary" size="sm" onClick={start} disabled={dragging}>
                Start
              </Button>
              <IconButton
                icon={X}
                label="Clear bezel timer"
                size="sm"
                variant="ghost"
                className="-ml-1.5"
                onClick={() => setMinutes(0)}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const toCircle = ({ x, y }: { x: number; y: number }) => ({ cx: x, cy: y });
