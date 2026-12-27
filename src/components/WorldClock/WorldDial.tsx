import { useRef, type ReactNode } from "react";
import { useDialDrag } from "@/hooks/useDialDrag";
import { useElementWidth } from "@/hooks/useMedia";
import type { City } from "@/types";
import { arcPath, clamp, normalizeAngle, polar } from "@/utils/geometry";
import { DAY, dayAngle, offsetMinutes } from "@/utils/time";

interface CityGroup {
  key: number;
  angle: number;
  label: string;
  home: boolean;
}

/** Cities on the same offset share one label, as they do on a worldtimer's city ring. */
function groupCities(cities: City[], homeZone: string, ts: number): CityGroup[] {
  const homeOffset = offsetMinutes(ts, homeZone);
  const groups = new Map<number, City[]>();
  for (const city of cities) {
    const offset = offsetMinutes(ts, city.timeZone);
    groups.set(offset, [...(groups.get(offset) ?? []), city]);
  }
  return [...groups].map(([offset, members]) => {
    const codes = members.map((city) => city.code);
    return {
      key: offset,
      angle: normalizeAngle(dayAngle(ts, members[0].timeZone)),
      label: codes.length > 2 ? `${codes[0]} +${codes.length - 1}` : codes.join(" "),
      home: offset === homeOffset,
    };
  });
}

interface WorldDialProps {
  cities: City[];
  homeZone: string;
  ts: number;
  offsetMs: number;
  onScrub: (offsetMs: number) => void;
  children: ReactNode;
}

/**
 * A worldtimer. The inner ring is a fixed 24 hours, light from 6 to 18. The
 * outer ring carries the cities, so each one points at its own local hour.
 * Drawn in real pixels to keep the lettering one size on every screen.
 */
export function WorldDial({ cities, homeZone, ts, offsetMs, onScrub, children }: WorldDialProps) {
  const root = useRef<HTMLDivElement>(null);
  const size = useElementWidth(root, 440);
  const drag = useDialDrag(root, {
    begin: () => (offsetMs / DAY) * 360,
    turn: (total) => onScrub((total / 360) * DAY),
  });

  const c = size / 2;
  const bezel = Math.max(30, size * 0.082);
  const cityR = c - bezel / 2;
  const bandWidth = Math.max(26, size * 0.078);
  const bandR = c - bezel - size * 0.034 - bandWidth / 2;
  const cityText = clamp(size * 0.027, 11, 13);
  const hourText = clamp(size * 0.027, 10.5, 13);
  const everyHour = size >= 400;
  const homeAngle = dayAngle(ts, homeZone);

  return (
    <div ref={root} className="dial">
      <div className="dial-bezel" />
      <div className="dial-plate" style={{ inset: bezel }} />
      <svg viewBox={`0 0 ${size} ${size}`} className="dial-print">
        <g aria-hidden="true">
          <circle cx={c} cy={c} r={bandR} fill="none" stroke="var(--night)" strokeWidth={bandWidth} />
          <path
            d={arcPath(c, c, bandR, 270, 450)}
            fill="none"
            stroke="var(--day)"
            strokeWidth={bandWidth}
          />
          {Array.from({ length: 24 }, (_, hour) => {
            const angle = (hour / 24) * 360 + 180;
            const day = hour >= 6 && hour <= 18;
            const ink = day ? "var(--day-ink)" : "var(--night-ink)";
            const { x, y } = polar(c, c, bandR, angle);
            // The two hours on the boundary sit half on each colour, so they become marks.
            if (hour === 6 || hour === 18 || (!everyHour && hour % 2 === 1)) {
              return hour === 6 || hour === 18 ? null : (
                <circle key={hour} cx={x} cy={y} r={1.5} fill={ink} opacity={0.6} />
              );
            }
            return (
              <text
                key={hour}
                x={x}
                y={y}
                dy="0.345em"
                textAnchor="middle"
                fill={ink}
                style={{ fontSize: hourText, fontWeight: 560, fontStretch: "104%" }}
              >
                {hour === 0 ? 24 : hour}
              </text>
            );
          })}

          {groupCities(cities, homeZone, ts).map(({ key, angle, label, home }) => {
            const { x, y } = polar(c, c, cityR, angle);
            const inner = polar(c, c, c - bezel - 1, angle);
            const outer = polar(c, c, bandR + bandWidth / 2 + 2, angle);
            // Lettering on the lower half is turned round so it never reads upside down.
            const flip = angle > 95 && angle < 265;
            const color = home ? "var(--accent)" : "var(--dial-ink)";
            return (
              <g key={key}>
                <path d={`M${inner.x} ${inner.y}L${outer.x} ${outer.y}`} stroke={color} strokeWidth={2} strokeLinecap="round" />
                <text
                  x={x}
                  y={y}
                  dy="0.345em"
                  textAnchor="middle"
                  transform={`rotate(${flip ? angle + 180 : angle} ${x} ${y})`}
                  fill={home ? "var(--accent-text)" : "var(--dial-ink)"}
                  style={{ fontSize: cityText, fontWeight: 620, fontStretch: "104%", letterSpacing: "0.03em" }}
                >
                  {label}
                </text>
              </g>
            );
          })}

          {/* Home: a pointer on the inside of the 24 hour ring. */}
          <path
            d={`M0 ${-(bandR - bandWidth / 2 - 4)}l-6.5 11h13z`}
            fill="var(--accent)"
            transform={`translate(${c} ${c}) rotate(${homeAngle})`}
          />
        </g>
        <circle
          cx={c}
          cy={c}
          r={cityR}
          fill="none"
          stroke="transparent"
          strokeWidth={bezel + 6}
          className="bezel-hit"
          // Sideways drags turn the ring; up and down still scrolls the page.
          style={{ touchAction: "pan-y" }}
          data-testid="city-ring"
          {...drag}
        />
      </svg>
      <div className="pointer-events-none inset-[25%] flex flex-col items-center justify-center text-center text-(--dial-ink)">
        {children}
      </div>
      <div className="dial-crystal" style={{ inset: bezel }} />
    </div>
  );
}
