import { useNow } from "@/hooks/useNow";
import { useSettings } from "@/store/settings";
import { cn } from "@/utils/cn";
import { getClockText } from "@/utils/time";

/** Digits keyed by value, so only the ones that change animate in. */
export function Digits({ value, animate = true }: { value: string; animate?: boolean }) {
  return [...value].map((character, position) =>
    character === ":" ? (
      <span key={position} className="colon">
        :
      </span>
    ) : (
      <span key={`${position}${animate ? character : ""}`} className={animate ? "digit" : undefined}>
        {character}
      </span>
    ),
  );
}

interface DigitalTimeProps {
  timeZone: string;
  className?: string;
  /** Leave the seconds out regardless of the setting. */
  hideSeconds?: boolean;
}

export function DigitalTime({ timeZone, className, hideSeconds = false }: DigitalTimeProps) {
  const now = useNow("second");
  const hourFormat = useSettings((state) => state.hourFormat);
  const showSeconds = useSettings((state) => state.showSeconds) && !hideSeconds;
  const { hour, minute, second, period } = getClockText(now, timeZone, hourFormat);

  return (
    <time
      className={cn("digits inline-flex items-baseline whitespace-nowrap", className)}
      dateTime={new Date(now).toISOString()}
    >
      <Digits value={`${hour}:${minute}`} />
      {showSeconds && (
        <span className="text-accent">
          <Digits value={`:${second}`} />
        </span>
      )}
      {period && (
        <span className="ml-[0.45em] text-[0.32em] font-medium tracking-normal text-ink-soft [font-stretch:106%]">
          {period}
        </span>
      )}
    </time>
  );
}
