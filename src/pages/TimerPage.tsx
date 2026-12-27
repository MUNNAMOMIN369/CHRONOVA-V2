import { Pause, Play, Plus, RotateCcw, Square } from "lucide-react";
import { TimerComposer } from "@/components/Timer/TimerComposer";
import { TimerDial } from "@/components/Timer/TimerDial";
import { TimerList } from "@/components/Timer/TimerList";
import { Button, IconButton } from "@/components/ui/Button";
import { ControlButton } from "@/components/ui/ControlButton";
import { HistoryList, InstrumentLayout, PageHeader } from "@/components/ui/Page";
import { useNow } from "@/hooks/useNow";
import { useTimeZone } from "@/hooks/usePreferences";
import { useSettings } from "@/store/settings";
import { useTimers } from "@/store/timers";
import type { CountdownTimer } from "@/types";
import { humanDuration } from "@/utils/format";
import { formatTime, MINUTE, relativeDay } from "@/utils/time";

function ActiveTimer({ timer, timeZone }: { timer: CountdownTimer; timeZone: string }) {
  const { start, pause, reset, restart, extend } = useTimers.getState();
  const running = timer.status === "running";
  const finished = timer.status === "finished";
  return (
    <>
      <TimerDial timer={timer} timeZone={timeZone} />
      <div className="mt-6 flex items-center justify-center gap-4">
        <ControlButton
          icon={Square}
          label="Reset"
          hint="R"
          disabled={timer.status === "idle"}
          onClick={() => reset(timer.id)}
        />
        {running ? (
          <ControlButton icon={Pause} tone="pause" label="Pause" hint="Space" onClick={() => pause(timer.id)} />
        ) : (
          <ControlButton
            icon={Play}
            tone="start"
            label={timer.status === "paused" ? "Resume" : "Start"}
            hint="Space"
            onClick={() => (finished ? restart(timer.id) : start(timer.id))}
          />
        )}
        <ControlButton icon={RotateCcw} label="Restart" onClick={() => restart(timer.id)} />
      </div>
      <div className="mt-5 flex gap-2">
        {[1, 5].map((minutes) => (
          <Button key={minutes} size="sm" onClick={() => extend(timer.id, minutes * MINUTE)}>
            Add {minutes} min
          </Button>
        ))}
      </div>
    </>
  );
}

export function TimerPage() {
  const timeZone = useTimeZone();
  const now = useNow("minute");
  const hourFormat = useSettings((state) => state.hourFormat);
  const { timers, activeId, history } = useTimers();
  const { select, create, clearHistory } = useTimers.getState();
  const active = timers.find((timer) => timer.id === activeId);

  return (
    <>
      <PageHeader title="Timer">
        {active && (
          <Button data-shortcut="N" variant="primary" icon={Plus} onClick={() => select(null)}>
            New timer
          </Button>
        )}
      </PageHeader>
      <InstrumentLayout
        instrument={
          <div className="flex w-[min(100%,29rem,max(18rem,100dvh-21rem))] flex-col items-center">
            {active ? <ActiveTimer timer={active} timeZone={timeZone} /> : <TimerComposer />}
          </div>
        }
      >
        <TimerList />
        <HistoryList
          title="Timer history"
          items={history}
          getKey={(entry) => entry.id}
          onClear={clearHistory}
          render={(entry) => (
            <>
              <span className="min-w-0 truncate">
                <span className="font-medium">{entry.label || "Timer"}</span>{" "}
                <span className="text-ink-soft">{humanDuration(entry.durationMs)}</span>
              </span>
              <span className="flex shrink-0 items-center gap-1 text-ink-mute">
                {relativeDay(entry.completedAt, now, timeZone)},{" "}
                {formatTime(entry.completedAt, timeZone, hourFormat)}
                <IconButton
                  icon={Play}
                  size="sm"
                  className="-my-2 -mr-2"
                  label={`Run ${entry.label || humanDuration(entry.durationMs)} again`}
                  onClick={() => create({ label: entry.label, durationMs: entry.durationMs })}
                />
              </span>
            </>
          )}
        />
      </InstrumentLayout>
    </>
  );
}
