import type { Lap } from "@/types";
import { formatStopwatch } from "./format";

export interface LapExtremes {
  fastest: string | null;
  slowest: string | null;
}

/** Fastest and slowest laps. Needs two laps with different times to mean anything. */
export function findLapExtremes(laps: Lap[]): LapExtremes {
  if (laps.length < 2) return { fastest: null, slowest: null };
  let fastest = laps[0];
  let slowest = laps[0];
  for (const lap of laps) {
    if (lap.lapMs < fastest.lapMs) fastest = lap;
    if (lap.lapMs > slowest.lapMs) slowest = lap;
  }
  if (fastest.lapMs === slowest.lapMs) return { fastest: null, slowest: null };
  return { fastest: fastest.id, slowest: slowest.id };
}

export function lapsToCsv(laps: Lap[]): string {
  const { fastest, slowest } = findLapExtremes(laps);
  const rows = [...laps]
    .sort((a, b) => a.index - b.index)
    .map((lap) => {
      const note = lap.id === fastest ? "fastest" : lap.id === slowest ? "slowest" : "";
      return [
        lap.index,
        formatStopwatch(lap.lapMs),
        formatStopwatch(lap.totalMs),
        Math.round(lap.lapMs),
        Math.round(lap.totalMs),
        note,
      ].join(",");
    });
  return ["Lap,Lap time,Total time,Lap (ms),Total (ms),Note", ...rows].join("\r\n");
}

export function downloadText(filename: string, content: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser a moment to start the download before releasing the blob.
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
