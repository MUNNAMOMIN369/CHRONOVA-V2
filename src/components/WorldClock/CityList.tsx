import { AnimatePresence, motion } from "framer-motion";
import { Moon, Sun, X } from "lucide-react";
import { IconButton } from "@/components/ui/Button";
import { EmptyNote } from "@/components/ui/Page";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import { useWorld } from "@/store/world";
import type { City } from "@/types";
import { humanDuration } from "@/utils/format";
import {
  formatDate,
  formatOffset,
  getClockText,
  getHandAngles,
  getZonedParts,
  MINUTE,
  offsetMinutes,
  timeZoneName,
} from "@/utils/time";

export const isDaytime = (ts: number, timeZone: string) => {
  const { hour } = getZonedParts(ts, timeZone);
  return hour >= 6 && hour < 18;
};

/** "3h 30m ahead", "5h behind" or "same time", measured against home. */
export function describeDifference(ts: number, timeZone: string, homeZone: string): string {
  const minutes = offsetMinutes(ts, timeZone) - offsetMinutes(ts, homeZone);
  if (minutes === 0) return "same time as home";
  return `${humanDuration(Math.abs(minutes) * MINUTE)} ${minutes > 0 ? "ahead" : "behind"}`;
}

/** A small clock whose face is light by day and dark by night. */
export function MiniClock({ ts, timeZone }: { ts: number; timeZone: string }) {
  const { hour, minute } = getHandAngles(ts, timeZone);
  const day = isDaytime(ts, timeZone);
  const ink = day ? "var(--day-ink)" : "var(--night-ink)";
  return (
    <svg viewBox="0 0 60 60" className="size-11 shrink-0 sm:size-14" aria-hidden="true">
      <circle cx={30} cy={30} r={29} fill={day ? "var(--day)" : "var(--night)"} stroke="var(--line-strong)" />
      {[0, 90, 180, 270].map((angle) => (
        <path key={angle} d="M30 5V9" stroke={ink} strokeWidth={2} transform={`rotate(${angle} 30 30)`} />
      ))}
      <path d="M30 32V16.5" stroke={ink} strokeWidth={3.4} strokeLinecap="round" transform={`rotate(${hour} 30 30)`} />
      <path d="M30 33V10" stroke={ink} strokeWidth={2.2} strokeLinecap="round" transform={`rotate(${minute} 30 30)`} />
      <circle cx={30} cy={30} r={2.6} fill="var(--accent)" />
    </svg>
  );
}

function CityRow({ city, ts, homeZone }: { city: City; ts: number; homeZone: string }) {
  const hourFormat = useSettings((state) => state.hourFormat);
  const toast = useUi((state) => state.toast);
  const { remove, restore } = useWorld.getState();
  const { hour, minute, period } = getClockText(ts, city.timeZone, hourFormat);
  const day = isDaytime(ts, city.timeZone);
  const DayIcon = day ? Sun : Moon;

  const onRemove = () => {
    const removed = remove(city.id);
    if (removed) {
      toast({
        message: `Removed ${city.name}`,
        action: { label: "Undo", run: () => restore(removed.city, removed.index) },
      });
    }
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
      className="group flex items-center gap-3 border-b sm:gap-4 border-line py-3.5 first:border-t"
    >
      <MiniClock ts={ts} timeZone={city.timeZone} />
      <div className="min-w-0 flex-1">
        <h2 className="flex items-center gap-2 font-semibold">
          <span className="truncate">{city.name}</span>
          <DayIcon
            role="img"
            aria-label={day ? "Daytime" : "Night-time"}
            className="size-4 shrink-0 text-ink-mute"
            strokeWidth={1.9}
          />
        </h2>
        <p className="truncate text-sm text-ink-soft max-sm:text-[0.8125rem] max-sm:[font-stretch:86%]">
          {timeZoneName(ts, city.timeZone)}
        </p>
        <p className="truncate text-sm text-ink-mute max-sm:text-[0.8125rem] max-sm:[font-stretch:86%]">
          {formatOffset(offsetMinutes(ts, city.timeZone))}, {describeDifference(ts, city.timeZone, homeZone)}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="digits text-[1.5rem] font-[320] sm:text-[1.75rem]">
          {hour}:{minute}
          {period && (
            <span className="ml-1 text-[0.46em] font-medium tracking-normal text-ink-soft [font-stretch:106%]">
              {" "}
              {period}
            </span>
          )}
        </p>
        <p className="mt-1.5 text-sm text-ink-mute">
          {formatDate(ts, city.timeZone, { weekday: "short", day: "numeric", month: "short" })}
        </p>
      </div>
      <IconButton
        icon={X}
        size="sm"
        label={`Remove ${city.name}`}
        className="-mr-2 -ml-2 text-ink-mute opacity-70 group-hover:opacity-100 focus-visible:opacity-100"
        onClick={onRemove}
      />
    </motion.li>
  );
}

export function CityList({ cities, ts, homeZone }: { cities: City[]; ts: number; homeZone: string }) {
  if (cities.length === 0) {
    return (
      <EmptyNote title="No cities yet">
        Add the places you work with to see their time next to yours.
      </EmptyNote>
    );
  }
  return (
    <ul>
      <AnimatePresence initial={false} mode="popLayout">
        {cities.map((city) => (
          <CityRow key={city.id} city={city} ts={ts} homeZone={homeZone} />
        ))}
      </AnimatePresence>
    </ul>
  );
}
