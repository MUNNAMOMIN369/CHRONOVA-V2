import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { useReducedMotion } from "@/hooks/useMedia";
import { useFrame, useNow, useSecondTick } from "@/hooks/useNow";
import { useSettings } from "@/store/settings";
import { cn } from "@/utils/cn";
import { ticksPath } from "@/utils/geometry";
import { formatDate, getClockText, secondHandAngle } from "@/utils/time";
import { Digits } from "./DigitalTime";

/** The digital-only display. The digits take the dial; the seconds run round the track. */
export function DigitalDial({ timeZone, className }: { timeZone: string; className?: string }) {
  const now = useNow("second");
  const reduced = useReducedMotion();
  const { hourFormat, showSeconds, secondMotion } = useSettings();
  const trail = useRef<HTMLDivElement>(null);
  const { hour, minute, second, period } = getClockText(now, timeZone, hourFormat);

  const paint = (ts: number) => {
    if (trail.current) {
      const angle = secondHandAngle(ts, reduced ? "tick" : secondMotion);
      trail.current.style.transform = `rotate(${angle.toFixed(3)}deg)`;
    }
  };
  useLayoutEffect(() => paint(Date.now()));
  useFrame(() => paint(Date.now()), !reduced && showSeconds);
  useSecondTick((ts) => paint(ts), reduced && showSeconds);

  return (
    <div className={cn("dial", className)} style={{ "--second": "var(--accent)" } as CSSProperties}>
      <div className="dial-bezel" />
      <div className="dial-plate" />
      <svg className="dial-print" viewBox="0 0 1000 1000" aria-hidden="true">
        <path
          d={ticksPath(500, 500, 408, 436, 60, (i) => i % 5 === 0)}
          stroke="var(--dial-ink-soft)"
          strokeWidth={4}
          opacity={0.6}
        />
        <path d={ticksPath(500, 500, 400, 436, 12)} stroke="var(--dial-ink)" strokeWidth={7} />
      </svg>
      {showSeconds && (
        <div className="dial-trail" style={{ "--in": "89.2%", "--out": "97.4%" } as CSSProperties}>
          <div ref={trail} />
        </div>
      )}
      <time
        dateTime={new Date(now).toISOString()}
        className="inset-0 flex flex-col items-center justify-center text-(--dial-ink)"
      >
        <span className="digits text-[19.5cqi]">
          <Digits value={`${hour}:${minute}`} />
        </span>
        <span className="digits mt-[3.5cqi] flex items-baseline gap-[2.4cqi] text-[6.4cqi] font-[340]">
          {showSeconds && (
            <span className="text-accent">
              <Digits value={second} />
            </span>
          )}
          <span className="text-[4.4cqi] font-medium tracking-normal text-(--dial-ink-soft) [font-stretch:106%]">
            {[period, formatDate(now, timeZone, { weekday: "short", day: "numeric", month: "short" })]
              .filter(Boolean)
              .join("  ")}
          </span>
        </span>
      </time>
      <div className="dial-crystal" />
    </div>
  );
}
