import { Maximize } from "lucide-react";
import { AnalogClock } from "@/components/Clock/AnalogClock";
import { BezelTimer } from "@/components/Clock/BezelTimer";
import { Complications } from "@/components/Clock/Complications";
import { DigitalDial } from "@/components/Clock/DigitalDial";
import { DigitalTime } from "@/components/Clock/DigitalTime";
import { TickSound } from "@/components/Clock/TickSound";
import { IconButton } from "@/components/ui/Button";
import { useNow } from "@/hooks/useNow";
import { useClockAppearance, useTimeZone } from "@/hooks/usePreferences";
import { useSettings } from "@/store/settings";
import { openFullscreen } from "@/services/fullscreen";
import { formatDate, formatOffset, formatTime, offsetMinutes, timeZoneName } from "@/utils/time";

function DateLine({ timeZone }: { timeZone: string }) {
  const now = useNow("minute");
  return (
    <div className="text-center">
      <p className="text-lg font-medium">
        {formatDate(now, timeZone, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
      </p>
      <p className="mt-1 text-sm text-ink-mute">
        {timeZoneName(now, timeZone)}, {formatOffset(offsetMinutes(now, timeZone))}
      </p>
    </div>
  );
}

export function ClockPage() {
  const timeZone = useTimeZone();
  const appearance = useClockAppearance();
  const now = useNow("minute");
  const display = useSettings((state) => state.display);
  const hourFormat = useSettings((state) => state.hourFormat);

  return (
    <div className="my-auto grid min-w-0 grid-cols-[minmax(0,1fr)] items-center gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem] xl:gap-x-12 xl:grid-cols-[minmax(0,1fr)_21.5rem]">
      <h1 className="sr-only">Clock</h1>
      <TickSound />

      <section aria-label="Current time" className="relative flex min-w-0 flex-col items-center">
        <IconButton
          icon={Maximize}
          label="Full screen clock"
          onClick={() => void openFullscreen()}
          className="absolute -top-2 right-0 z-10 md:top-0"
        />
        <div className="w-[min(100%,40rem,max(17rem,100dvh-21rem))]">
          {display === "digital" ? (
            <DigitalDial timeZone={timeZone} />
          ) : (
            <AnalogClock
              appearance={appearance}
              timeZone={timeZone}
              intro
              reactive
              label={`Analog clock showing ${formatTime(now, timeZone, hourFormat)}`}
            />
          )}
          {/* The bezel is interactive, so it sits beside the image instead of inside it. */}
          <div className="dial-stack @container pointer-events-none absolute inset-x-0 top-0 mx-auto aspect-square w-[min(100%,40rem,max(17rem,100dvh-21rem))] *:pointer-events-auto">
            <BezelTimer timeZone={timeZone} />
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center gap-4">
          {display === "both" && (
            <DigitalTime timeZone={timeZone} className="text-[clamp(3.1rem,8.6vw,4.75rem)]" />
          )}
          <DateLine timeZone={timeZone} />
        </div>
      </section>

      <aside
        aria-label="At a glance"
        className="mx-auto grid min-w-0 w-full max-w-md grid-cols-[minmax(0,1fr)] gap-3.5"
      >
        <Complications timeZone={timeZone} />
      </aside>
    </div>
  );
}
