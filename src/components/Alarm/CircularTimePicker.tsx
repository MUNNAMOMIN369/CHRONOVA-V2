import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { Segmented } from "@/components/ui/Controls";
import { TimeInput } from "@/components/ui/TimeInput";
import type { HourFormat } from "@/types";
import { angleFromCenter, polar, radiusFromCenter, ticksPath } from "@/utils/geometry";
import { formatHourMinute, toDisplayHour } from "@/utils/time";

type Unit = "hour" | "minute";

const OUTER = 392;
const INNER = 258;
const TWELVE = Array.from({ length: 12 }, (_, i) => i);

interface CircularTimePickerProps {
  hour: number;
  minute: number;
  format: HourFormat;
  onChange: (time: { hour: number; minute: number }) => void;
}

/** Hour from a pointer on the dial. In 24 hour mode the inner ring holds 13 to 00. */
export function hourFromDial(angle: number, inner: boolean, format: HourFormat, current: number): number {
  const position = Math.round(angle / 30) % 12;
  if (format === "12") return position + (current >= 12 ? 12 : 0);
  if (inner) return position === 0 ? 0 : position + 12;
  return position === 0 ? 12 : position;
}

/**
 * Set a time by turning a dial: hours first, then minutes. The figures above it
 * are also real inputs, so the same time can be typed.
 */
export function CircularTimePicker({ hour, minute, format, onChange }: CircularTimePickerProps) {
  const [unit, setUnit] = useState<Unit>("hour");
  const dial = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const setHour = (next: number) => onChange({ hour: ((next % 24) + 24) % 24, minute });
  const setMinute = (next: number) => onChange({ hour, minute: ((next % 60) + 60) % 60 });

  const read = (event: PointerEvent) => {
    const rect = dial.current!.getBoundingClientRect();
    const angle = angleFromCenter(event.clientX, event.clientY, rect);
    if (unit === "minute") {
      const next = Math.round(angle / 6) % 60;
      if (next !== minute) {
        setMinute(next);
        if (event.pointerType === "touch") navigator.vibrate?.(3);
      }
      return;
    }
    const inner = radiusFromCenter(event.clientX, event.clientY, rect) < (OUTER + INNER) / 2 / 500;
    const next = hourFromDial(angle, inner, format, hour);
    if (next !== hour) {
      setHour(next);
      if (event.pointerType === "touch") navigator.vibrate?.(6);
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const nudge = unit === "hour" ? (n: number) => setHour(hour + n) : (n: number) => setMinute(minute + n);
    const big = unit === "hour" ? 3 : 5;
    const steps: Record<string, number> = {
      ArrowUp: 1,
      ArrowRight: 1,
      ArrowDown: -1,
      ArrowLeft: -1,
      PageUp: big,
      PageDown: -big,
    };
    if (event.key in steps) {
      event.preventDefault();
      nudge(steps[event.key]);
    }
  };

  const onInnerRing = unit === "hour" && format === "24" && (hour === 0 || hour > 12);
  const angle = unit === "hour" ? (hour % 12) * 30 : minute * 6;
  const radius = onInnerRing ? INNER : OUTER;
  const knob = polar(500, 500, radius, angle);
  const knobText =
    unit === "hour"
      ? format === "24"
        ? String(hour).padStart(2, "0")
        : String(toDisplayHour(hour, "12"))
      : String(minute).padStart(2, "0");

  return (
    <div className="flex flex-col items-center">
      <div className="flex items-center gap-4">
        <div className="digits flex items-center text-[3.25rem] font-[300]">
          <TimeInput
            label="Hour"
            value={toDisplayHour(hour, format)}
            pad={format === "24"}
            active={unit === "hour"}
            min={format === "24" ? 0 : 1}
            max={format === "24" ? 23 : 12}
            onActivate={() => setUnit("hour")}
            onChange={(next) =>
              setHour(format === "24" ? next : (next % 12) + (hour >= 12 ? 12 : 0))
            }
          />
          <span className="colon px-0.5 text-ink-mute">:</span>
          <TimeInput
            label="Minute"
            value={minute}
            pad
            active={unit === "minute"}
            min={0}
            max={59}
            onActivate={() => setUnit("minute")}
            onChange={setMinute}
          />
        </div>
        {format === "12" && (
          <Segmented
            label="AM or PM"
            options={[
              { value: "AM", label: "AM" },
              { value: "PM", label: "PM" },
            ]}
            value={hour < 12 ? "AM" : "PM"}
            onChange={(period) => setHour((hour % 12) + (period === "PM" ? 12 : 0))}
          />
        )}
      </div>

      <div
        ref={dial}
        role="slider"
        tabIndex={0}
        aria-label={unit === "hour" ? "Hour dial" : "Minute dial"}
        aria-valuemin={0}
        aria-valuemax={unit === "hour" ? 23 : 59}
        aria-valuenow={unit === "hour" ? hour : minute}
        aria-valuetext={formatHourMinute(hour, minute, format)}
        data-testid="time-dial"
        onKeyDown={onKeyDown}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragging.current = true;
          read(event);
        }}
        onPointerMove={(event) => dragging.current && read(event)}
        onPointerUp={() => {
          if (!dragging.current) return;
          dragging.current = false;
          if (unit === "hour") setUnit("minute");
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
        className="dial mt-5 w-[min(100%,18.5rem)] cursor-grab touch-none active:cursor-grabbing"
      >
        <div className="dial-plate !inset-0" />
        <svg viewBox="0 0 1000 1000" className="dial-print" aria-hidden="true">
          <path
            d={unit === "minute" ? ticksPath(500, 500, 468, 482, 60) : ticksPath(500, 500, 462, 482, 12)}
            stroke="var(--dial-ink-soft)"
            strokeWidth={unit === "minute" ? 3.4 : 5}
            opacity={0.75}
          />
          <path
            d={`M500 500L${knob.x} ${knob.y}`}
            stroke="var(--accent)"
            strokeWidth={7}
            strokeLinecap="round"
          />
          <circle cx={500} cy={500} r={15} fill="var(--accent)" />
          {TWELVE.map((i) => {
            const value = unit === "minute" ? String(i * 5).padStart(2, "0") : String(i || 12);
            return <DialLabel key={`outer-${i}`} radius={OUTER} angle={i * 30} text={value} size={66} />;
          })}
          {unit === "hour" &&
            format === "24" &&
            TWELVE.map((i) => (
              <DialLabel
                key={`inner-${i}`}
                radius={INNER}
                angle={i * 30}
                text={i === 0 ? "00" : String(i + 12)}
                size={50}
                soft
              />
            ))}
          <circle cx={knob.x} cy={knob.y} r={onInnerRing ? 58 : 68} fill="var(--accent)" />
          <text
            x={knob.x}
            y={knob.y}
            dy="0.345em"
            textAnchor="middle"
            fill="var(--accent-on)"
            style={{ fontSize: onInnerRing ? 54 : 66, fontWeight: 620, fontStretch: "104%" }}
          >
            {knobText}
          </text>
        </svg>
      </div>
      <p className="mt-3 text-sm text-ink-mute">
        {unit === "hour" ? "Turn to the hour" : "Turn to the minute"}
      </p>
    </div>
  );
}

function DialLabel({
  radius,
  angle,
  text,
  size,
  soft = false,
}: {
  radius: number;
  angle: number;
  text: string;
  size: number;
  soft?: boolean;
}) {
  const { x, y } = polar(500, 500, radius, angle);
  return (
    <text
      x={x}
      y={y}
      dy="0.345em"
      textAnchor="middle"
      fill={soft ? "var(--dial-ink-soft)" : "var(--dial-ink)"}
      style={{ fontSize: size, fontWeight: 460, fontStretch: "108%" }}
    >
      {text}
    </text>
  );
}
