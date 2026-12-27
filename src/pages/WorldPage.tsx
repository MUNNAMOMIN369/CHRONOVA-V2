import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Segmented, Slider } from "@/components/ui/Controls";
import { InstrumentLayout, PageHeader } from "@/components/ui/Page";
import { CityList } from "@/components/WorldClock/CityList";
import { CitySearch } from "@/components/WorldClock/CitySearch";
import { WorldDial } from "@/components/WorldClock/WorldDial";
import { useNow } from "@/hooks/useNow";
import { useTimeZone } from "@/hooks/usePreferences";
import { useSettings } from "@/store/settings";
import { useWorld } from "@/store/world";
import { humanDuration } from "@/utils/format";
import { clamp } from "@/utils/geometry";
import { DAY, formatDate, getClockText, HOUR, MINUTE } from "@/utils/time";

const SNAP = 15 * MINUTE;

export function WorldPage() {
  const homeZone = useTimeZone();
  const now = useNow("minute");
  const cities = useWorld((state) => state.cities);
  const hourFormat = useSettings((state) => state.hourFormat);
  const set = useSettings((state) => state.set);
  const [offset, setOffset] = useState(0);
  const [searching, setSearching] = useState(false);

  const ts = now + offset;
  const { hour, minute, period } = getClockText(ts, homeZone, hourFormat);
  const scrub = (ms: number) => setOffset(clamp(Math.round(ms / SNAP) * SNAP, -DAY, DAY));
  const shift = offset === 0 ? "Now" : `${humanDuration(Math.abs(offset))} ${offset > 0 ? "from now" : "ago"}`;

  return (
    <>
      <PageHeader title="World clock">
        <Segmented
          label="Time format"
          size="sm"
          className="hidden sm:block"
          options={[
            { value: "12", label: "12h" },
            { value: "24", label: "24h" },
          ]}
          value={hourFormat}
          onChange={(value) => set("hourFormat", value)}
        />
        <Button data-shortcut="N" variant="primary" icon={Plus} onClick={() => setSearching(true)}>
          Add city
        </Button>
      </PageHeader>

      <InstrumentLayout
        instrument={
          <div className="flex w-[min(100%,33rem,max(18rem,100dvh-17rem))] flex-col items-center">
            <WorldDial cities={cities} homeZone={homeZone} ts={ts} offsetMs={offset} onScrub={scrub}>
              <p className="text-sm text-(--dial-ink-soft)">Home</p>
              <p className="digits mt-[1.6cqi] text-[11.5cqi] whitespace-nowrap">
                {hour}:{minute}
                {period && (
                  <span className="ml-[0.25em] text-[0.36em] font-medium tracking-normal text-(--dial-ink-soft) [font-stretch:106%]">
                    {period}
                  </span>
                )}
              </p>
              <p className="mt-[2cqi] text-sm">
                {formatDate(ts, homeZone, { weekday: "long", day: "numeric", month: "short" })}
              </p>
              <p className={offset === 0 ? "text-sm text-(--dial-ink-soft)" : "text-sm text-accent-text"}>{shift}</p>
            </WorldDial>

            <div className="mt-7 w-full max-w-md">
              <div className="flex min-h-9 items-center justify-between">
                <p className="text-sm font-medium text-ink-soft">Compare another time</p>
                {offset !== 0 && (
                  <Button size="sm" onClick={() => setOffset(0)}>
                    Back to now
                  </Button>
                )}
              </div>
              <Slider
                label="Compare another time"
                min={-24}
                max={24}
                step={0.25}
                value={offset / HOUR}
                aria-valuetext={shift}
                onChange={(hours) => scrub(hours * HOUR)}
                className="range-centered mt-1"
              />
              <div className="tnum flex justify-between text-[0.8125rem] text-ink-mute" aria-hidden="true">
                <span>24h ago</span>
                <span>Now</span>
                <span>In 24h</span>
              </div>
            </div>
          </div>
        }
      >
        <CityList cities={cities} ts={ts} homeZone={homeZone} />
      </InstrumentLayout>
      <CitySearch open={searching} onClose={() => setSearching(false)} />
    </>
  );
}
