import { Check, Plus, Search } from "lucide-react";
import { useDeferredValue, useRef, useState, type KeyboardEvent } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { TextInput } from "@/components/ui/Controls";
import { searchCities } from "@/data/cities";
import { useNow } from "@/hooks/useNow";
import { useSettings } from "@/store/settings";
import { useWorld } from "@/store/world";
import { cn } from "@/utils/cn";
import { formatOffset, formatTime, offsetMinutes } from "@/utils/time";

export function CitySearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Add a city" className="md:w-[30rem]">
      <SearchPanel />
    </Dialog>
  );
}

function SearchPanel() {
  const [query, setQuery] = useState("");
  const deferred = useDeferredValue(query);
  const now = useNow("minute");
  const hourFormat = useSettings((state) => state.hourFormat);
  const chosen = useWorld((state) => state.cities);
  const { add, remove } = useWorld.getState();
  const list = useRef<HTMLUListElement>(null);
  const results = searchCities(deferred);
  const has = (id: string) => chosen.some((city) => city.id === id);

  /** Arrow keys walk from the field into the results and back. */
  const move = (event: KeyboardEvent, from: number) => {
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const buttons = [...(list.current?.querySelectorAll("button") ?? [])];
    const next = buttons[from + step];
    if (next) next.focus();
    else if (from + step < 0) document.getElementById("city-query")?.focus();
  };

  return (
    <div className="px-6 pt-4 pb-6 md:px-7">
      <div className="relative">
        <Search aria-hidden className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-ink-mute" />
        <TextInput
          id="city-query"
          data-autofocus
          type="search"
          aria-label="Search cities"
          placeholder="City, country or time zone"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && results[0] && !has(results[0].id)) add(results[0]);
            move(event, -1);
          }}
          className="pl-11"
        />
      </div>
      <p className="mt-4 mb-1 text-sm text-ink-mute" aria-live="polite">
        {query.trim() === ""
          ? "Popular cities"
          : results.length === 0
            ? `Nothing matches \u201c${query.trim()}\u201d. Try the nearest large city.`
            : `${results.length} ${results.length === 1 ? "match" : "matches"}`}
      </p>
      <ul ref={list} className="-mx-2 h-[min(22rem,48dvh)] overflow-y-auto overscroll-contain">
        {results.map((city, i) => {
          const added = has(city.id);
          return (
            <li key={city.id}>
              <button
                type="button"
                aria-pressed={added}
                onClick={() => (added ? remove(city.id) : add(city))}
                onKeyDown={(event) => move(event, i)}
                className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition-colors hover:bg-glass-strong focus-visible:-outline-offset-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{city.name}</span>
                  <span className="block truncate text-sm text-ink-mute">{city.country}</span>
                </span>
                <span className="tnum text-right text-sm">
                  <span className="block">{formatTime(now, city.timeZone, hourFormat)}</span>
                  <span className="block text-ink-mute">{formatOffset(offsetMinutes(now, city.timeZone))}</span>
                </span>
                <span
                  className={cn(
                    "grid size-8 place-items-center rounded-full",
                    added ? "bg-accent text-accent-on" : "border border-line text-ink-soft",
                  )}
                >
                  {added ? <Check aria-hidden className="size-4" /> : <Plus aria-hidden className="size-4" />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
