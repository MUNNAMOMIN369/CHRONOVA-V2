import { useAlarms } from "@/store/alarms";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import { triggerAt } from "@/utils/alarms";
import { untilLabel } from "@/utils/format";
import { formatHourMinute, relativeDay } from "@/utils/time";

/** Alarm changes that report back to the person, with an undo for the destructive one. */
export function useAlarmActions(timeZone: string) {
  const hourFormat = useSettings((state) => state.hourFormat);
  const toast = useUi((state) => state.toast);

  return {
    deleteAlarm(id: string) {
      const removed = useAlarms.getState().remove(id);
      if (!removed) return;
      toast({
        message: `Deleted ${formatHourMinute(removed.hour, removed.minute, hourFormat)} alarm`,
        action: {
          label: "Undo",
          run: () => useAlarms.getState().restore(removed, timeZone),
        },
      });
    },

    toggleAlarm(id: string, enabled: boolean) {
      useAlarms.getState().setEnabled(id, enabled, timeZone);
      if (!enabled) return;
      const alarm = useAlarms.getState().alarms.find((item) => item.id === id);
      const at = alarm ? triggerAt(alarm) : null;
      if (!alarm || at === null) return;
      const now = Date.now();
      toast({
        tone: "success",
        message: `${formatHourMinute(alarm.hour, alarm.minute, hourFormat)} alarm on`,
        detail: `Rings ${relativeDay(at, now, timeZone).toLowerCase()}, ${untilLabel(at - now)}.`,
      });
    },
  };
}
