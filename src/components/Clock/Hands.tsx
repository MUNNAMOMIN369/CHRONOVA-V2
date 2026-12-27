import type { ReactNode } from "react";
import type { HandStyle } from "@/data/appearance";

/**
 * Hand shapes, drawn pointing at 12 with the pivot at 0,0.
 * Hour and minute hands have two facets, so they read as metal, not paint.
 */

interface Tones {
  lit: string;
  shade: string;
}

type Shape = (tones: Tones) => ReactNode;
type HandSet = { hour: Shape; minute: Shape; second: () => ReactNode; hub: number };

const SECOND = "var(--second)";

/** Two mirrored halves from one outline given as the right-hand side, top to bottom. */
function faceted(points: [number, number][], { lit, shade }: Tones) {
  const side = (sign: 1 | -1) =>
    `M0 ${points[0][1]} ${points.map(([x, y]) => `L${x * sign} ${y}`).join(" ")} L0 ${points[points.length - 1][1]}Z`;
  return (
    <>
      <path d={side(-1)} fill={lit} />
      <path d={side(1)} fill={shade} />
    </>
  );
}

/** A thin glow made of wide, faint strokes. Much cheaper than a blur filter. */
function Glow({ from, to }: { from: number; to: number }) {
  return (
    <g stroke={SECOND} strokeLinecap="round" opacity="var(--glow)">
      <path d={`M0 ${from}V${to}`} strokeWidth={26} opacity={0.07} />
      <path d={`M0 ${from}V${to}`} strokeWidth={15} opacity={0.12} />
    </g>
  );
}

const HANDS: Record<Exclude<HandStyle, "orbit">, HandSet> = {
  baton: {
    hub: 21,
    hour: (tones) => (
      <>
        {faceted([[0, -248], [10, -236], [12, 46]], tones)}
        <path d="M0 -216V-104" stroke="var(--dial-lo)" strokeWidth={7} strokeLinecap="round" />
      </>
    ),
    minute: (tones) => (
      <>
        {faceted([[0, -404], [6.5, -392], [9, 58]], tones)}
        <path d="M0 -372V-206" stroke="var(--dial-lo)" strokeWidth={5} strokeLinecap="round" />
      </>
    ),
    second: () => (
      <>
        <Glow from={-428} to={0} />
        <path d="M-1.3 -432 L1.3 -432 L3 0 L3.4 92 L-3.4 92 L-3 0Z" fill={SECOND} />
        <circle cy={106} r={13} fill="none" stroke={SECOND} strokeWidth={6} />
        <circle r={13} fill={SECOND} />
      </>
    ),
  },

  sword: {
    hub: 24,
    hour: (tones) => (
      <>
        {faceted([[0, -262], [25, -206], [9, -34], [9, 50]], tones)}
        <path d="M0 -240 L16 -202 L6 -78 L-6 -78 L-16 -202Z" fill="var(--lume)" />
      </>
    ),
    minute: (tones) => (
      <>
        {faceted([[0, -408], [18, -340], [8, -34], [8, 60]], tones)}
        <path d="M0 -382 L11 -336 L5 -96 L-5 -96 L-11 -336Z" fill="var(--lume)" />
      </>
    ),
    second: () => (
      <>
        <Glow from={-420} to={0} />
        <path d="M-1.6 -426 L1.6 -426 L3.4 0 L6 96 L-6 96 L-3.4 0Z" fill={SECOND} />
        <circle r={14} fill={SECOND} />
      </>
    ),
  },

  plongeur: {
    hub: 25,
    hour: (tones) => (
      <>
        {faceted([[0, -248], [20, -214], [20, -150], [8, -132], [8, 46]], tones)}
        <path d="M0 -234 L13 -210 V-156 H-13 V-210Z" fill="var(--lume)" />
      </>
    ),
    minute: (tones) => (
      <>
        {faceted([[0, -408], [24, -368], [24, -120], [9, -92], [9, 58]], tones)}
        <path d="M0 -392 L16 -364 V-126 H-16 V-364Z" fill="var(--lume)" />
      </>
    ),
    second: () => (
      <>
        <Glow from={-420} to={0} />
        <path d="M-1.6 -426 L1.6 -426 L3.4 0 L3.4 104 L-3.4 104 L-3.4 0Z" fill={SECOND} />
        <circle cy={-292} r={15} fill="var(--lume)" stroke={SECOND} strokeWidth={6} />
        <circle r={14} fill={SECOND} />
      </>
    ),
  },

  station: {
    hub: 18,
    hour: ({ lit }) => <path d="M-14 -282 H14 L17 78 H-17Z" fill={lit} />,
    minute: ({ lit }) => <path d="M-10 -412 H10 L14 84 H-14Z" fill={lit} />,
    second: () => (
      <>
        <Glow from={-296} to={0} />
        <path d="M-3.4 -292 H3.4 L6 112 H-6Z" fill={SECOND} />
        <circle cy={-318} r={26} fill="none" stroke={SECOND} strokeWidth={11} />
        <circle r={15} fill={SECOND} />
      </>
    ),
  },

  leaf: {
    hub: 17,
    hour: ({ lit, shade }) => (
      <>
        <path d="M0 -270 C-20 -200 -22 -136 -4.5 -56 L-4.5 48 H0Z" fill={lit} />
        <path d="M0 -270 C20 -200 22 -136 4.5 -56 L4.5 48 H0Z" fill={shade} />
      </>
    ),
    minute: ({ lit, shade }) => (
      <>
        <path d="M0 -412 C-15 -310 -16 -204 -3.8 -70 L-3.8 62 H0Z" fill={lit} />
        <path d="M0 -412 C15 -310 16 -204 3.8 -70 L3.8 62 H0Z" fill={shade} />
      </>
    ),
    second: () => (
      <>
        <Glow from={-424} to={0} />
        <path d="M-1 -430 L1 -430 L2.4 0 L2.4 78 L-2.4 78 L-2.4 0Z" fill={SECOND} />
        <circle cy={92} r={14} fill="none" stroke={SECOND} strokeWidth={4.5} />
        <circle r={10} fill={SECOND} />
      </>
    ),
  },
};

function Hand({ kind, children }: { kind: "hour" | "minute" | "second"; children: ReactNode }) {
  return (
    <div className="hand" data-hand={kind}>
      <svg viewBox="-60 -500 120 1000">{children}</svg>
    </div>
  );
}

interface HandsProps extends Tones {
  style: Exclude<HandStyle, "orbit">;
  showSeconds: boolean;
}

export function Hands({ style, showSeconds, lit, shade }: HandsProps) {
  const set = HANDS[style];
  const tones = { lit, shade };
  const hour = <Hand kind="hour">{set.hour(tones)}</Hand>;
  const minute = <Hand kind="minute">{set.minute(tones)}</Hand>;
  const second = showSeconds && <Hand kind="second">{set.second()}</Hand>;
  return (
    <div className="dial-hands" aria-hidden="true">
      <div className="dial-shadows">
        {hour}
        {minute}
        {second}
      </div>
      {hour}
      {minute}
      <svg className="absolute inset-0 size-full" viewBox="-500 -500 1000 1000">
        <circle r={set.hub} fill={shade} />
        <circle r={set.hub - 3} fill={lit} />
      </svg>
      {second}
      <svg className="absolute inset-0 size-full" viewBox="-500 -500 1000 1000">
        <circle r={5} fill="var(--dial-lo)" />
      </svg>
    </div>
  );
}
