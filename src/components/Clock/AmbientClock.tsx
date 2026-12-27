import { useNow } from "@/hooks/useNow";
import { useSettings } from "@/store/settings";
import { ticksPath } from "@/utils/geometry";
import { formatDate, getClockText, getHandAngles, MINUTE } from "@/utils/time";

/** Small steps around the centre, one a minute, so no pixel stays lit for long. */
const DRIFT = [
  [0, 0],
  [6, -4],
  [10, 3],
  [5, 9],
  [-3, 10],
  [-9, 5],
  [-10, -3],
  [-4, -9],
] as const;

/**
 * The always-on look: outlines on pure black, no seconds, one update a minute.
 * On an OLED screen nearly every pixel is off.
 */
export function AmbientClock({ timeZone }: { timeZone: string }) {
  const now = useNow("minute");
  const hourFormat = useSettings((state) => state.hourFormat);
  const { hour, minute } = getHandAngles(now, timeZone);
  const text = getClockText(now, timeZone, hourFormat);
  const [x, y] = DRIFT[Math.floor(now / MINUTE) % DRIFT.length];

  return (
    <div
      className="flex flex-col items-center text-white/60 transition-transform duration-1000"
      style={{ transform: `translate(${x}px, ${y}px)` }}
    >
      <svg viewBox="-500 -500 1000 1000" className="w-[min(72vw,58dvh)]" aria-hidden="true" fill="none" stroke="currentColor">
        <path d={ticksPath(0, 0, 424, 470, 12)} strokeWidth={5} strokeLinecap="round" />
        <rect x={-13} y={-270} width={26} height={232} rx={13} strokeWidth={5} transform={`rotate(${hour})`} />
        <rect x={-10} y={-410} width={20} height={372} rx={10} strokeWidth={5} transform={`rotate(${minute})`} />
        <circle r={12} fill="var(--accent)" stroke="none" />
      </svg>
      <p className="digits mt-9 text-[clamp(2.5rem,7vmin,4rem)] font-[200]">
        {text.hour}
        <span className="colon">:</span>
        {text.minute}
        {text.period && <span className="ml-2 text-[0.34em] font-normal tracking-normal">{text.period}</span>}
      </p>
      <p className="mt-3 text-sm text-white/45">
        {formatDate(now, timeZone, { weekday: "long", day: "numeric", month: "long" })}
      </p>
    </div>
  );
}
