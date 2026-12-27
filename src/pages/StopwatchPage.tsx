import { Flag, Pause, Play, RotateCcw } from "lucide-react";
import { Chronograph } from "@/components/Stopwatch/Chronograph";
import { LapPanel, RecentSessions } from "@/components/Stopwatch/Laps";
import { StopwatchReadout } from "@/components/Stopwatch/Readout";
import { ControlButton } from "@/components/ui/ControlButton";
import { InstrumentLayout, PageHeader } from "@/components/ui/Page";
import { useTimeZone } from "@/hooks/usePreferences";
import { useStopwatch } from "@/store/stopwatch";

export function StopwatchPage() {
  const timeZone = useTimeZone();
  const status = useStopwatch((state) => state.status);
  const { start, pause, lap, reset } = useStopwatch.getState();
  const running = status === "running";

  return (
    <>
      <PageHeader title="Stopwatch" />
      <InstrumentLayout
        instrument={
          <div className="flex w-[min(100%,30rem,max(17rem,100dvh-24rem))] flex-col items-center">
            <Chronograph />
            <StopwatchReadout className="mt-7 text-[clamp(2.3rem,7vw,3.4rem)]" />
            <div className="mt-7 flex items-center justify-center gap-4">
              <ControlButton
                icon={RotateCcw}
                label="Reset"
                hint="R"
                disabled={status === "idle"}
                onClick={() => reset()}
              />
              {running ? (
                <ControlButton icon={Pause} tone="pause" label="Pause" hint="Space" onClick={() => pause()} />
              ) : (
                <ControlButton
                  icon={Play}
                  tone="start"
                  label={status === "paused" ? "Resume" : "Start"}
                  hint="Space"
                  onClick={() => start()}
                />
              )}
              <ControlButton icon={Flag} label="Lap" hint="L" disabled={!running} onClick={() => lap()} />
            </div>
          </div>
        }
      >
        <LapPanel timeZone={timeZone} />
        <RecentSessions timeZone={timeZone} />
      </InstrumentLayout>
    </>
  );
}
