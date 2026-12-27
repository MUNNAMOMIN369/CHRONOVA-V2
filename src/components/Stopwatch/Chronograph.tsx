import { memo, useLayoutEffect, useRef } from "react";
import { useFrame } from "@/hooks/useNow";
import { monotonicNow } from "@/services/monotonic";
import { getElapsed, useStopwatch } from "@/store/stopwatch";
import { findLapExtremes } from "@/utils/csv";
import { polar, ticksPath } from "@/utils/geometry";

const FIVES = Array.from({ length: 12 }, (_, i) => i * 5);
const RING = 474;

const ChronographPrint = memo(function ChronographPrint() {
  return (
    <svg viewBox="0 0 1000 1000" className="dial-print" aria-hidden="true">
      <path
        className="dial-fine"
        d={ticksPath(500, 500, 424, 436, 300, (i) => i % 5 === 0)}
        stroke="var(--dial-ink-soft)"
        strokeWidth={1.2}
        opacity={0.6}
      />
      <path d={ticksPath(500, 500, 414, 436, 60, (i) => i % 5 === 0)} stroke="var(--dial-ink-soft)" strokeWidth={2.6} />
      <path d={ticksPath(500, 500, 400, 436, 12)} stroke="var(--dial-ink)" strokeWidth={5} />
      {FIVES.map((value) => {
        const { x, y } = polar(500, 500, 362, value * 6);
        return (
          <text
            key={value}
            x={x}
            y={y}
            dy="0.345em"
            textAnchor="middle"
            fill="var(--dial-ink)"
            style={{ fontSize: 40, fontWeight: 460, fontStretch: "114%" }}
          >
            {value || 60}
          </text>
        );
      })}
    </svg>
  );
});

/** A counter set into the dial, with its own hand. */
function SubDial({ cx, cy, marks, labels, name, hand }: {
  cx: number;
  cy: number;
  marks: number;
  labels: number[];
  name: string;
  hand: string;
}) {
  const R = 116;
  const max = labels[labels.length - 1];
  return (
    <g>
      <circle cx={cx} cy={cy} r={R} fill="var(--dial-lo)" stroke="var(--line-strong)" strokeWidth={1.6} />
      <path d={ticksPath(cx, cy, R - 13, R - 4, marks)} stroke="var(--dial-ink-soft)" strokeWidth={1.8} />
      {labels.map((value) => {
        const { x, y } = polar(cx, cy, R - 32, (value / max) * 360);
        return (
          <text
            key={value}
            x={x}
            y={y}
            dy="0.345em"
            textAnchor="middle"
            fill="var(--dial-ink)"
            style={{ fontSize: 25, fontWeight: 500 }}
          >
            {value}
          </text>
        );
      })}
      <text x={cx} y={cy + 74} textAnchor="middle" fill="var(--dial-ink-soft)" style={{ fontSize: 22, fontWeight: 500 }}>
        {name}
      </text>
      <g data-counter={hand} data-origin={`${cx} ${cy}`}>
        <path d={`M${cx} ${cy + 20}V${cy - 86}`} stroke="var(--dial-ink)" strokeWidth={5} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={8} fill="var(--dial-ink)" />
      </g>
    </g>
  );
}

/**
 * A two-counter chronograph. The centre hand turns once a minute, the counters
 * keep minutes and hours, and once a lap is taken a second hand splits off to
 * time the lap in progress.
 */
export function Chronograph() {
  const root = useRef<HTMLDivElement>(null);
  const laps = useStopwatch((state) => state.laps);
  const running = useStopwatch((state) => state.status === "running");
  const { fastest, slowest } = findLapExtremes(laps);

  const paint = () => {
    const element = root.current;
    if (!element) return;
    const state = useStopwatch.getState();
    const elapsed = getElapsed(state, monotonicNow());
    const lapStart = state.laps.length > 0 ? state.laps[state.laps.length - 1].totalMs : 0;
    const seconds = ((elapsed / 1_000) % 60) * 6;

    element.querySelectorAll<HTMLElement>('[data-hand="total"]').forEach((hand) => {
      hand.style.transform = `rotate(${seconds.toFixed(3)}deg)`;
    });
    element.querySelectorAll<HTMLElement>('[data-hand="lap"]').forEach((hand) => {
      hand.style.transform = `rotate(${((((elapsed - lapStart) / 1_000) % 60) * 6).toFixed(3)}deg)`;
    });
    element.querySelector('[data-arc="minute"]')?.setAttribute("stroke-dasharray", `${(seconds / 360).toFixed(5)} 1`);
    const counters = { minutes: ((elapsed / 60_000) % 30) * 12, hours: ((elapsed / 3_600_000) % 12) * 30 };
    for (const [name, degrees] of Object.entries(counters)) {
      const counter = element.querySelector<SVGGElement>(`[data-counter="${name}"]`);
      counter?.setAttribute("transform", `rotate(${degrees.toFixed(3)} ${counter.dataset.origin})`);
    }
  };
  useLayoutEffect(paint);
  useFrame(paint, running);

  const totalHand = (
    <div className="hand" data-hand="total">
      <svg viewBox="-60 -500 120 1000">
        <path d="M-1.4 -430 L1.4 -430 L3.4 0 L4 96 L-4 96 L-3.4 0Z" fill="var(--accent)" />
        <circle cy={110} r={13} fill="none" stroke="var(--accent)" strokeWidth={6} />
        <circle r={15} fill="var(--accent)" />
      </svg>
    </div>
  );

  return (
    <div ref={root} className="dial" aria-hidden="true">
      <div className="dial-bezel" />
      <div className="dial-plate" />
      <ChronographPrint />
      <svg viewBox="0 0 1000 1000" className="dial-print">
        <circle
          data-arc="minute"
          cx={500}
          cy={500}
          r={RING}
          fill="none"
          pathLength={1}
          strokeDasharray="0 1"
          stroke="var(--accent)"
          strokeWidth={11}
          transform="rotate(-90 500 500)"
        />
        {laps.map((lap) => {
          const { x, y } = polar(500, 500, RING, ((lap.totalMs / 1_000) % 60) * 6);
          return (
            <circle
              key={lap.id}
              cx={x}
              cy={y}
              r={10}
              fill={lap.id === fastest ? "var(--good)" : lap.id === slowest ? "var(--danger)" : "#ffffff"}
              stroke="var(--dial-lo)"
              strokeWidth={5}
            />
          );
        })}
        <SubDial cx={326} cy={500} marks={30} labels={[10, 20, 30]} name="min" hand="minutes" />
        <SubDial cx={674} cy={500} marks={12} labels={[4, 8, 12]} name="hours" hand="hours" />
      </svg>
      <div className="dial-hands">
        <div className="dial-shadows">{totalHand}</div>
        {laps.length > 0 && (
          <div className="hand" data-hand="lap">
            <svg viewBox="-60 -500 120 1000">
              <path d="M0 60V-404" stroke="var(--dial-ink)" strokeWidth={4} strokeLinecap="round" />
              <circle r={17} fill="var(--dial-ink)" />
            </svg>
          </div>
        )}
        {totalHand}
        <svg className="absolute inset-0 size-full" viewBox="-500 -500 1000 1000">
          <circle r={5} fill="var(--dial-lo)" />
        </svg>
      </div>
      <div className="dial-crystal" />
    </div>
  );
}
