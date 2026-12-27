import { memo } from "react";
import { ROMAN, type FaceSpec } from "@/data/appearance";
import { useNow } from "@/hooks/useNow";
import type { NumeralStyle } from "@/types";
import { polar, ticksPath } from "@/utils/geometry";
import { formatDate, getZonedParts } from "@/utils/time";

/** Everything printed on or applied to the dial. Units are thousandths of its width. */

const C = 500;
const HOURS = Array.from({ length: 12 }, (_, i) => i);
/** Direction the light comes from: upper left. */
const LIGHT = 325;

/** Shade a facet by how squarely it faces the light. */
function facetTone(normal: number): string {
  const lit = Math.round(50 + 50 * Math.cos(((normal - LIGHT) * Math.PI) / 180));
  return `color-mix(in oklab, var(--marker-lit) ${lit}%, var(--marker-shade))`;
}

interface BatonProps {
  angle: number;
  offset?: number;
  outer: number;
  inner: number;
  width: number;
}

/** An applied marker with a ridge down its middle, so its two sides catch light differently. */
function Baton({ angle, offset = 0, outer, inner, width }: BatonProps) {
  const x = C + offset;
  const half = width / 2;
  const height = outer - inner;
  return (
    <g transform={`rotate(${angle} ${C} ${C})`}>
      <rect x={x - half} y={C - outer} width={half} height={height} fill={facetTone(angle - 90)} />
      <rect x={x} y={C - outer} width={half} height={height} fill={facetTone(angle + 90)} />
    </g>
  );
}

function Markers({ face }: { face: FaceSpec }) {
  switch (face.markers) {
    case "baton":
      return HOURS.map((hour) => {
        const quarter = hour % 3 === 0;
        const shape = { angle: hour * 30, outer: 404, inner: quarter ? 350 : 362, width: quarter ? 13 : 9 };
        return hour === 0 ? (
          <g key={hour}>
            <Baton {...shape} offset={-10} />
            <Baton {...shape} offset={10} />
          </g>
        ) : (
          <Baton key={hour} {...shape} />
        );
      });

    case "wedge":
      return (
        <>
          <path
            d={ticksPath(C, C, 398, 436, 12, (i) => i === 0)}
            stroke="var(--dial-ink)"
            strokeWidth={10}
          />
          <path d={`M${C} 134 L${C - 32} 78 H${C + 32} Z`} fill="var(--dial-ink)" />
          <circle cx={C - 54} cy={92} r={9} fill="var(--dial-ink)" />
          <circle cx={C + 54} cy={92} r={9} fill="var(--dial-ink)" />
        </>
      );

    case "dot":
      return HOURS.map((hour) => {
        const angle = hour * 30;
        const surround = { fill: "var(--lume)", stroke: "var(--marker-shade)", strokeWidth: 4 };
        if (hour === 0) {
          return <path key={hour} d="M500 162 L466 100 H534 Z" strokeLinejoin="round" {...surround} />;
        }
        if (hour % 3 === 0) {
          return (
            <rect
              key={hour}
              x={C - 13}
              y={98}
              width={26}
              height={62}
              rx={4}
              transform={`rotate(${angle} ${C} ${C})`}
              {...surround}
            />
          );
        }
        const { x, y } = polar(C, C, 376, angle);
        return <circle key={hour} cx={x} cy={y} r={19} {...surround} />;
      });

    case "bar":
      return (
        <path d={ticksPath(C, C, 340, 436, 12)} stroke="var(--dial-ink)" strokeWidth={25} />
      );

    case "none":
      return null;
  }
}

function MinuteTrack({ face }: { face: FaceSpec }) {
  if (face.markers === "bar") {
    return (
      <path
        d={ticksPath(C, C, 406, 436, 60, (i) => i % 5 === 0)}
        stroke="var(--dial-ink)"
        strokeWidth={8}
      />
    );
  }
  if (face.id === "regent") {
    return (
      <g stroke="var(--dial-ink-soft)" fill="none">
        <circle cx={C} cy={C} r={436} strokeWidth={1.6} />
        <circle cx={C} cy={C} r={418} strokeWidth={1.6} />
        <path d={ticksPath(C, C, 418, 436, 60, (i) => i % 5 === 0)} strokeWidth={1.8} />
        <path d={ticksPath(C, C, 418, 436, 12)} stroke="var(--dial-ink)" strokeWidth={6} />
      </g>
    );
  }
  return (
    <>
      {face.fineTrack && (
        <path
          className="dial-fine"
          d={ticksPath(C, C, 430, 436, 300, (i) => i % 5 === 0)}
          stroke="var(--dial-ink-soft)"
          strokeWidth={1.1}
          opacity={0.55}
        />
      )}
      <path
        className="dial-track"
        d={ticksPath(C, C, 419, 436, 60, (i) => face.markers === "wedge" && i % 5 === 0)}
        stroke="var(--dial-ink-soft)"
        strokeWidth={face.fineTrack ? 2.6 : 3.4}
      />
    </>
  );
}

function Numerals({ face, numerals }: { face: FaceSpec; numerals: NumeralStyle }) {
  if (numerals === "none" || face.hands === "orbit") return null;
  const roman = numerals === "roman";
  const { radius, weight, stretch } = face.numerals;
  const size = roman && face.id !== "regent" ? face.numerals.size * 0.74 : face.numerals.size;
  return HOURS.map((hour) => {
    // The pilot's triangle takes the place of the 12.
    if (face.markers === "wedge" && hour === 0) return null;
    const angle = hour * 30;
    const { x, y } = polar(C, C, radius, angle);
    return (
      <text
        key={hour}
        x={x}
        y={y}
        dy="0.345em"
        textAnchor="middle"
        // Roman numerals stand with their feet to the centre, as on a printed dial.
        transform={roman ? `rotate(${angle} ${x} ${y})` : undefined}
        fill="var(--dial-ink)"
        style={{
          fontSize: size,
          fontWeight: weight,
          fontStretch: `${stretch}%`,
          fontVariantNumeric: "normal",
          letterSpacing: roman ? "-0.02em" : "-0.03em",
        }}
      >
        {roman ? ROMAN[hour] : hour || 12}
      </text>
    );
  });
}

export const DialPrint = memo(function DialPrint({
  face,
  numerals,
}: {
  face: FaceSpec;
  numerals: NumeralStyle;
}) {
  return (
    <svg className="dial-print" viewBox="0 0 1000 1000" aria-hidden="true">
      <MinuteTrack face={face} />
      <Markers face={face} />
      <Numerals face={face} numerals={numerals} />
    </svg>
  );
});

/** The parts that change with the date: maker's name, day and date window, AM/PM. */
export function DialDetails({ timeZone, bare = false }: { timeZone: string; bare?: boolean }) {
  const now = useNow("minute");
  const { day, hour } = getZonedParts(now, timeZone);
  const weekday = formatDate(now, timeZone, { weekday: "short" }).slice(0, 3).toUpperCase();
  return (
    <svg className="dial-print dial-detail" viewBox="0 0 1000 1000" aria-hidden="true">
      {!bare && (
        <g className="dial-brand" transform="translate(500 306)">
          <text
            textAnchor="middle"
            fill="var(--dial-ink)"
            opacity={0.85}
            dx="0.17em"
            style={{ fontSize: 22, fontWeight: 560, fontStretch: "122%", letterSpacing: "0.34em" }}
          >
            CHRONOVA
          </text>
        </g>
      )}
      <g transform="translate(690 500)">
        <rect
          x={-74}
          y={-26}
          width={148}
          height={52}
          rx={9}
          fill="var(--window)"
          stroke="var(--window-line)"
          strokeWidth={2}
        />
        <text
          x={2}
          dy="0.345em"
          textAnchor="end"
          fill="var(--dial-ink-soft)"
          style={{ fontSize: 27, fontWeight: 520, fontStretch: "92%" }}
        >
          {weekday}
        </text>
        <text
          x={17}
          dy="0.345em"
          fill="var(--dial-ink)"
          style={{ fontSize: 31, fontWeight: 560, fontStretch: "106%" }}
        >
          {day}
        </text>
      </g>
      <text
        x={500}
        y={704}
        textAnchor="middle"
        dx="0.07em"
        fill="var(--dial-ink-soft)"
        style={{ fontSize: 27, fontWeight: 560, fontStretch: "112%", letterSpacing: "0.14em" }}
      >
        {hour < 12 ? "AM" : "PM"}
      </text>
    </svg>
  );
}
