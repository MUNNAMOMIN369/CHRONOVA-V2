import { Plus } from "lucide-react";
import { AlarmDial } from "@/components/Alarm/AlarmDial";
import { AlarmList } from "@/components/Alarm/AlarmList";
import { AlarmReliability } from "@/components/Alarm/AlarmReliability";
import { Button } from "@/components/ui/Button";
import { HistoryList, InstrumentLayout, PageHeader } from "@/components/ui/Page";
import { useNow } from "@/hooks/useNow";
import { useTimeZone } from "@/hooks/usePreferences";
import { useAlarms } from "@/store/alarms";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import type { AlarmOutcome } from "@/types";
import { cn } from "@/utils/cn";
import { formatHourMinute, relativeDay } from "@/utils/time";

const OUTCOMES: Record<AlarmOutcome, string> = {
  dismissed: "Dismissed",
  snoozed: "Snoozed",
  missed: "Missed",
  unanswered: "Not answered",
};

export function AlarmsPage() {
  const timeZone = useTimeZone();
  const now = useNow("minute");
  const alarms = useAlarms((state) => state.alarms);
  const history = useAlarms((state) => state.history);
  const clearHistory = useAlarms((state) => state.clearHistory);
  const hourFormat = useSettings((state) => state.hourFormat);
  const openEditor = useUi((state) => state.openAlarmEditor);

  return (
    <>
      <PageHeader title="Alarms">
        <Button data-shortcut="N" variant="primary" icon={Plus} onClick={() => openEditor()}>
          New alarm
        </Button>
      </PageHeader>
      <InstrumentLayout
        instrument={
          <div className="w-[min(100%,34rem,max(17rem,100dvh-12rem))]">
            <AlarmDial alarms={alarms} timeZone={timeZone} />
          </div>
        }
      >
        <AlarmList alarms={alarms} timeZone={timeZone} />
        <HistoryList
          title="Alarm history"
          items={history}
          getKey={(entry) => entry.id}
          onClear={clearHistory}
          render={(entry) => (
            <>
              <span className="min-w-0 truncate">
                <span className="tnum font-medium">
                  {formatHourMinute(entry.hour, entry.minute, hourFormat)}
                </span>
                {entry.label && <span className="text-ink-soft"> {entry.label}</span>}
              </span>
              <span className="shrink-0 text-ink-mute">
                <span className={cn((entry.outcome === "missed" || entry.outcome === "unanswered") && "text-danger")}>
                  {OUTCOMES[entry.outcome]}
                </span>{" "}
                {relativeDay(entry.at, now, timeZone).toLowerCase()}
              </span>
            </>
          )}
        />
        <AlarmReliability />
      </InstrumentLayout>
    </>
  );
}
