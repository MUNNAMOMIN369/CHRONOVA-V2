import { useLayoutEffect, useRef } from "react";
import { useFrame, useNow, useSecondTick } from "@/hooks/useNow";
import { useSettings } from "@/store/settings";
import type { SecondMotion } from "@/types";
import { ticksPath } from "@/utils/geometry";
import {
  formatDate,
  getClockText,
  getHandAngles,
  getZonedParts,
  secondHandAngle,
  type HandAngles,
} from "@/utils/time";

const RINGS = [
  { kind: "second", radius: 404, width: 7, color: "var(--second)" },
  { kind: "minute", radius: 352, width: 22, color: "var(--dial-ink)" },
  { kind: "hour", radius: 288, width: 36, color: "var(--accent)" },
] as const;

interface OrbitDialProps {
  timeZone: string;
  frozen?: HandAngles;
  showSeconds: boolean;
  secondMotion: SecondMotion;
  /** Move once a second instead of on every frame. */
  still: boolean;
  plain: boolean;
}

/** A face without hands: three tracks fill as the hour, minute and second advance. */
export function OrbitDial({ timeZone, frozen, showSeconds, secondMotion, still, plain }: OrbitDialProps) {
  const root = useRef<SVGSVGElement>(null);
  const now = useNow("minute");
  const hourFormat = useSettings((state) => state.hourFormat);
  const text = getClockText(now, timeZone, hourFormat);

  const paint = (ts: number) => {
    const live = getHandAngles(ts, timeZone);
    const angles = frozen ?? { ...live, second: secondHandAngle(ts, secondMotion) };
    for (const { kind, radius } of RINGS) {
      const length = 2 * Math.PI * radius;
      const degrees = Math.max(0, angles[kind]);
      const arc = root.current?.querySelector<SVGCircleElement>(`[data-arc="${kind}"]`);
      const bead = root.current?.querySelector<SVGGElement>(`[data-bead="${kind}"]`);
      arc?.setAttribute("stroke-dasharray", `${((degrees / 360) * length).toFixed(2)} ${length}`);
      bead?.setAttribute("transform", `rotate(${degrees.toFixed(3)})`);
    }
  };

  useLayoutEffect(() => paint(Date.now()));
  useFrame(() => paint(Date.now()), !frozen && !still);
  useSecondTick((ts) => paint(ts), !frozen && still);

  return (
    <svg ref={root} className="dial-print" viewBox="-500 -500 1000 1000" aria-hidden="true">
      <path
        className="dial-track"
        d={ticksPath(0, 0, 424, 436, 60)}
        stroke="var(--dial-ink-soft)"
        strokeWidth={2.4}
      />
      {RINGS.map(({ kind, radius, width, color }) => {
        if (kind === "second" && !showSeconds) return null;
        return (
          <g key={kind}>
            <circle r={radius} fill="none" stroke="var(--track)" strokeWidth={width} />
            <circle
              data-arc={kind}
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth={width}
              strokeLinecap="round"
              transform="rotate(-90)"
            />
            <g data-bead={kind}>
              <circle
                cy={-radius}
                r={kind === "second" ? 13 : width * 0.3}
                fill={kind === "second" ? color : "var(--dial-lo)"}
              />
            </g>
          </g>
        );
      })}
      {!plain && (
        <g className="dial-detail" textAnchor="middle">
          <text
            dy="0.345em"
            fill="var(--dial-ink)"
            style={{ fontSize: 142, fontWeight: 280, fontStretch: "118%", letterSpacing: "-0.03em" }}
          >
            {text.hour}:{text.minute}
          </text>
          <text
            y={112}
            fill="var(--dial-ink-soft)"
            style={{ fontSize: 34, fontWeight: 480, fontStretch: "100%" }}
          >
            {[text.period, formatDate(now, timeZone, { weekday: "short" }), getZonedParts(now, timeZone).day]
              .filter(Boolean)
              .join("  ")}
          </text>
        </g>
      )}
    </svg>
  );
}
