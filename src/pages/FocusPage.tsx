import { Pause, Play, RotateCcw, SkipForward } from "lucide-react";
import { FocusDial } from "@/components/Focus/FocusDial";
import { FocusConfigPanel, FocusStats } from "@/components/Focus/FocusPanels";
import { ControlButton } from "@/components/ui/ControlButton";
import { Segmented } from "@/components/ui/Controls";
import { InstrumentLayout, PageHeader } from "@/components/ui/Page";
import { useTimeZone } from "@/hooks/usePreferences";
import { PHASE_NAMES, useFocus } from "@/store/focus";
import type { FocusPhase } from "@/types";
import { cn } from "@/utils/cn";

const PHASES: FocusPhase[] = ["work", "short", "long"];

export function FocusPage() {
  const timeZone = useTimeZone();
  const phase = useFocus((state) => state.phase);
  const status = useFocus((state) => state.status);
  const round = useFocus((state) => state.round);
  const { start, pause, reset, resetCycle, skip, selectPhase } = useFocus.getState();
  const running = status === "running";
  const midCycle = round > 1 || phase !== "work";

  return (
    <>
      <PageHeader title="Focus" />
      <InstrumentLayout
        instrument={
          <div className="flex w-[min(100%,30rem,max(17rem,100dvh-23rem))] flex-col items-center">
            {/* Changing the session mid-run would throw away its progress, so it waits for a pause. */}
            <div
              className={cn("mb-7 transition-opacity", running && "pointer-events-none opacity-40")}
              inert={running}
            >
              <Segmented
                label="Session type"
                options={PHASES.map((value) => ({ value, label: PHASE_NAMES[value] }))}
                value={phase}
                onChange={selectPhase}
              />
            </div>
            <FocusDial />
            <div className="mt-6 flex items-center justify-center gap-4">
              <ControlButton icon={RotateCcw} label="Reset" hint="R" disabled={status === "idle"} onClick={reset} />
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
              <ControlButton icon={SkipForward} label="Skip" onClick={skip} />
            </div>
            <button
              type="button"
              onClick={resetCycle}
              disabled={!midCycle}
              className="mt-3 rounded-full px-4 py-2 text-sm text-ink-mute transition-[color,opacity] hover:text-ink disabled:pointer-events-none disabled:opacity-0"
            >
              Start the cycle over
            </button>
          </div>
        }
      >
        <FocusStats timeZone={timeZone} />
        <FocusConfigPanel />
      </InstrumentLayout>
    </>
  );
}
