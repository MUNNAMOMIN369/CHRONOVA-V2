import { ChevronDown, Download, Trash2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button, IconButton } from "@/components/ui/Button";
import { EmptyNote, SectionTitle } from "@/components/ui/Page";
import { useNow } from "@/hooks/useNow";
import { useStopwatch } from "@/store/stopwatch";
import type { Lap, StopwatchSession } from "@/types";
import { cn } from "@/utils/cn";
import { downloadText, findLapExtremes, lapsToCsv } from "@/utils/csv";
import { formatLap, formatStopwatch, plural } from "@/utils/format";
import { dayKey, formatTime, relativeDay } from "@/utils/time";
import { useSettings } from "@/store/settings";
import { CurrentLap, CurrentTotal } from "./Readout";

const stamp = (ts: number, timeZone: string, format: "12" | "24") =>
  `${dayKey(ts, timeZone)}-${formatTime(ts, timeZone, format).replace(/[: ]/g, "")}`;

function LapTable({ laps, live }: { laps: Lap[]; live?: ReactNode }) {
  const { fastest, slowest } = findLapExtremes(laps);
  const longest = Math.max(...laps.map((lap) => lap.lapMs), 1);
  return (
    <table className="tnum w-full text-[0.9375rem]">
      <thead>
        <tr className="text-left text-[0.8125rem] text-ink-mute">
          <th scope="col" className="w-24 pb-2 font-medium">Lap</th>
          <th scope="col" className="pb-2 font-medium">Lap time</th>
          <th scope="col" className="pb-2 text-right font-medium">Total</th>
        </tr>
      </thead>
      <tbody>
        {live}
        {[...laps].reverse().map((lap) => {
          const tag = lap.id === fastest ? "Fastest" : lap.id === slowest ? "Slowest" : null;
          return (
            <tr key={lap.id} className="border-t border-line">
              <td className="py-3 text-ink-soft">{lap.index}</td>
              <td className="py-3">
                <span className="flex items-center gap-3">
                  <span className={cn("w-[5.4rem] font-medium", tag === "Fastest" && "text-good", tag === "Slowest" && "text-danger")}>
                    {formatLap(lap.lapMs)}
                  </span>
                  {/* Bar length is this lap against the longest one. */}
                  <span aria-hidden className="h-1 max-w-24 flex-1 overflow-hidden rounded-full bg-track">
                    <span
                      className={cn("block h-full rounded-full", tag === "Fastest" ? "bg-good" : tag === "Slowest" ? "bg-danger" : "bg-ink-mute")}
                      style={{ width: `${(lap.lapMs / longest) * 100}%` }}
                    />
                  </span>
                  {tag && <span className={cn("text-xs", tag === "Fastest" ? "text-good" : "text-danger")}>{tag}</span>}
                </span>
              </td>
              <td className="py-3 text-right text-ink-soft">{formatLap(lap.totalMs)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function LapPanel({ timeZone }: { timeZone: string }) {
  const laps = useStopwatch((state) => state.laps);
  const status = useStopwatch((state) => state.status);
  const hourFormat = useSettings((state) => state.hourFormat);

  if (status === "idle") {
    return (
      <EmptyNote title="Laps appear here">
        Start the stopwatch and press Lap to split the time without stopping it.
      </EmptyNote>
    );
  }

  return (
    <section>
      <SectionTitle
        aside={
          <Button
            size="sm"
            icon={Download}
            disabled={laps.length === 0}
            onClick={() => downloadText(`chronova-laps-${stamp(Date.now(), timeZone, hourFormat)}.csv`, lapsToCsv(laps))}
          >
            Export CSV
          </Button>
        }
      >
        Laps
      </SectionTitle>
      <div className="max-h-[24rem] overflow-y-auto pr-1">
        <LapTable
          laps={laps}
          live={
            <tr className="border-t border-line">
              <td className="py-3 text-accent-text">{laps.length + 1}</td>
              <td className="py-3 font-medium text-accent-text">
                <CurrentLap />
              </td>
              <td className="py-3 text-right text-ink-soft">
                <CurrentTotal />
              </td>
            </tr>
          }
        />
      </div>
    </section>
  );
}

function SessionRow({ session, timeZone }: { session: StopwatchSession; timeZone: string }) {
  const [open, setOpen] = useState(false);
  const now = useNow("minute");
  const hourFormat = useSettings((state) => state.hourFormat);
  const removeSession = useStopwatch((state) => state.removeSession);
  const hasLaps = session.laps.length > 0;
  const when = `${relativeDay(session.endedAt, now, timeZone)}, ${formatTime(session.endedAt, timeZone, hourFormat)}`;

  return (
    <li className="py-1.5">
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={!hasLaps}
          aria-expanded={hasLaps ? open : undefined}
          onClick={() => setOpen((value) => !value)}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-1.5 text-left disabled:cursor-default"
        >
          <span className="min-w-0 flex-1">
            <span className="tnum block font-medium">{formatStopwatch(session.totalMs)}</span>
            <span className="block truncate text-sm text-ink-mute">
              {when}
              {hasLaps && `, ${plural(session.laps.length, "lap")}`}
            </span>
          </span>
          {hasLaps && (
            <ChevronDown aria-hidden className={cn("size-4 text-ink-mute transition-transform", open && "rotate-180")} />
          )}
        </button>
        <IconButton
          icon={Download}
          size="sm"
          label={`Export session from ${when}`}
          disabled={!hasLaps}
          onClick={() =>
            downloadText(`chronova-laps-${stamp(session.endedAt, timeZone, hourFormat)}.csv`, lapsToCsv(session.laps))
          }
        />
        <IconButton
          icon={Trash2}
          size="sm"
          label={`Delete session from ${when}`}
          className="hover:text-danger"
          onClick={() => removeSession(session.id)}
        />
      </div>
      {open && (
        <div className="pt-2 pb-3">
          <LapTable laps={session.laps} />
        </div>
      )}
    </li>
  );
}

export function RecentSessions({ timeZone }: { timeZone: string }) {
  const sessions = useStopwatch((state) => state.sessions);
  const clear = useStopwatch((state) => state.clearSessions);
  if (sessions.length === 0) return null;
  return (
    <section>
      <SectionTitle
        aside={
          <button
            type="button"
            onClick={clear}
            className="-mr-2 rounded-full px-3 py-1.5 text-sm text-ink-mute transition-colors hover:bg-glass-strong hover:text-ink"
          >
            Clear
          </button>
        }
      >
        Recent sessions
      </SectionTitle>
      <ul className="divide-y divide-line border-y border-line">
        {sessions.slice(0, 8).map((session) => (
          <SessionRow key={session.id} session={session} timeZone={timeZone} />
        ))}
      </ul>
    </section>
  );
}
