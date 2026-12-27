import { useLayoutEffect, useRef } from "react";
import { Digits } from "@/components/Clock/DigitalTime";
import { useFocusCountdown } from "@/hooks/useCountdown";
import { useFrame } from "@/hooks/useNow";
import { getFocusRemaining, PHASE_NAMES, phaseDuration, useFocus } from "@/store/focus";
import type { FocusConfig, FocusPhase } from "@/types";
import { formatCountdown } from "@/utils/format";
import { arcPath, polar, ticksPath } from "@/utils/geometry";

const RING = 404;
const CYCLE = 474;
const GAP = 2.6;

interface Segment {
  phase: FocusPhase;
  round: number;
  from: number;
  to: number;
}

/** Lay one full cycle round the bezel, each session as long as its share of the time. */
export function buildCycle(config: FocusConfig): Segment[] {
  const steps: { phase: FocusPhase; round: number }[] = [];
  for (let round = 1; round <= config.rounds; round += 1) {
    steps.push({ phase: "work", round });
    steps.push({ phase: round === config.rounds ? "long" : "short", round });
  }
  const total = steps.reduce((sum, { phase }) => sum + phaseDuration(phase, config), 0);
  let angle = 0;
  return steps.map((step) => {
    const from = angle;
    angle += (phaseDuration(step.phase, config) / total) * 360;
    return { ...step, from, to: angle };
  });
}

export function FocusDial() {
  const { config, phase, status, round, durationMs } = useFocus();
  const remaining = useFocusCountdown();
  const arc = useRef<SVGCircleElement>(null);
  const head = useRef<SVGGElement>(null);
  const marker = useRef<SVGPathElement>(null);

  const cycle = buildCycle(config);
  const current = cycle.findIndex((segment) => segment.phase === phase && segment.round === round);
  const segment = cycle[current] ?? cycle[0];
  const isWork = phase === "work";
  const color = isWork ? "var(--accent)" : "var(--dial-ink)";

  const paint = () => {
    const left = getFocusRemaining(useFocus.getState(), Date.now());
    const done = Math.min(1, Math.max(0, 1 - left / durationMs));
    arc.current?.setAttribute("stroke-dasharray", `${done.toFixed(5)} 1`);
    arc.current?.setAttribute("opacity", done > 0 ? "1" : "0");
    head.current?.setAttribute("transform", `rotate(${(done * 360).toFixed(3)} 500 500)`);
    marker.current?.setAttribute(
      "d",
      arcPath(500, 500, CYCLE, segment.from + GAP / 2, segment.from + GAP / 2 + (segment.to - segment.from - GAP) * done),
    );
  };
  useLayoutEffect(paint);
  useFrame(paint, status === "running");

  const { x, y } = polar(500, 500, RING, 0);

  return (
    <div className="dial">
      <div className="dial-bezel" />
      <div className="dial-plate" />
      <svg viewBox="0 0 1000 1000" className="dial-print" aria-hidden="true">
        {cycle.map((item, i) => {
          const work = item.phase === "work";
          const past = i < current;
          return (
            <path
              key={i}
              d={arcPath(500, 500, CYCLE, item.from + GAP / 2, item.to - GAP / 2)}
              fill="none"
              stroke={work ? "var(--accent)" : "var(--dial-ink)"}
              strokeWidth={13}
              opacity={past ? (work ? 0.9 : 0.6) : work ? 0.26 : 0.18}
            />
          );
        })}
        <path ref={marker} fill="none" stroke={color} strokeWidth={13} />

        <path d={ticksPath(500, 500, 356, 366, 60, (i) => i % 5 === 0)} stroke="var(--dial-ink-soft)" strokeWidth={2.4} opacity={0.7} />
        <path d={ticksPath(500, 500, 348, 366, 12)} stroke="var(--dial-ink-soft)" strokeWidth={4} />
        <circle cx={500} cy={500} r={RING} fill="none" stroke="var(--track)" strokeWidth={26} />
        <circle
          ref={arc}
          cx={500}
          cy={500}
          r={RING}
          fill="none"
          pathLength={1}
          stroke={color}
          strokeWidth={26}
          strokeLinecap="round"
          transform="rotate(-90 500 500)"
        />
        <g ref={head}>
          <circle cx={x} cy={y} r={19} fill="#ffffff" stroke="var(--dial-lo)" strokeWidth={6} />
        </g>
      </svg>
      <div
        className="inset-0 flex flex-col items-center justify-center text-(--dial-ink)"
        role="timer"
        aria-label={`${PHASE_NAMES[phase]}, ${formatCountdown(remaining)} left`}
      >
        <p className={isWork ? "text-lg font-medium text-accent-text" : "text-lg font-medium"}>{PHASE_NAMES[phase]}</p>
        <p className="digits mt-[2.4cqi] text-[17.5cqi]">
          <Digits value={formatCountdown(remaining)} />
        </p>
        <p className="mt-[2.8cqi] text-(--dial-ink-soft)">
          Session {round} of {config.rounds}
        </p>
        <p className="text-sm text-(--dial-ink-soft)">
          {status === "idle" ? "Ready" : status === "paused" ? "Paused" : "In progress"}
        </p>
      </div>
      <div className="dial-crystal" />
    </div>
  );
}
