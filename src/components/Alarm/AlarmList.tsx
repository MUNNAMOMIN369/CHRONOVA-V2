import { AnimatePresence, motion } from "framer-motion";
import { Trash2 } from "lucide-react";
import { IconButton } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Controls";
import { EmptyNote } from "@/components/ui/Page";
import { useAlarms } from "@/store/alarms";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import type { Alarm } from "@/types";
import { describeRepeat, sortAlarms, WEEK } from "@/utils/alarms";
import { cn } from "@/utils/cn";
import { formatHourMinute, formatTime } from "@/utils/time";
import { useAlarmActions } from "./useAlarmActions";

function AlarmRow({ alarm, timeZone }: { alarm: Alarm; timeZone: string }) {
  const hourFormat = useSettings((state) => state.hourFormat);
  const openEditor = useUi((state) => state.openAlarmEditor);
  const cancelSnooze = useAlarms((state) => state.cancelSnooze);
  const { deleteAlarm, toggleAlarm } = useAlarmActions(timeZone);
  const time = formatHourMinute(alarm.hour, alarm.minute, hourFormat);
  const [figures, period] = time.split(" ");
  const name = alarm.label || "Alarm";

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
      className="glass group relative rounded-card transition-colors hover:border-line-strong"
    >
      <div className="flex items-center gap-2 py-4 pr-4 pl-5">
        <div className={cn("min-w-0 flex-1 transition-opacity duration-200", !alarm.enabled && "opacity-55")}>
          <button
            type="button"
            onClick={() => openEditor(alarm.id)}
            aria-label={`Edit ${time} alarm, ${name}, ${describeRepeat(alarm.repeat)}`}
            className="digits block text-left text-[2.1rem] font-[300] after:absolute after:inset-0 after:rounded-card"
          >
            {figures}
            {period && (
              <span className="ml-1.5 text-[0.42em] font-medium tracking-normal text-ink-soft [font-stretch:106%]">
                {period}
              </span>
            )}
          </button>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className="max-w-full truncate text-ink-soft">{name}</span>
            {alarm.repeat.length > 0 && alarm.repeat.length < 7 ? (
              <span aria-hidden className="flex gap-1.5 text-xs font-semibold">
                {WEEK.map(({ day, letter }) => (
                  <span
                    key={day}
                    className={alarm.repeat.includes(day) ? "text-accent-text" : "text-ink-mute opacity-45"}
                  >
                    {letter}
                  </span>
                ))}
              </span>
            ) : (
              <span className="text-ink-mute">{describeRepeat(alarm.repeat)}</span>
            )}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-1.5">
          <IconButton
            icon={Trash2}
            label={`Delete ${time} alarm`}
            size="sm"
            className="text-ink-mute opacity-70 hover:text-danger group-hover:opacity-100 focus-visible:opacity-100"
            onClick={() => deleteAlarm(alarm.id)}
          />
          <Switch
            checked={alarm.enabled}
            label={`${time} alarm, ${name}`}
            onChange={(enabled) => toggleAlarm(alarm.id, enabled)}
          />
        </div>
      </div>

      {alarm.snoozedUntil !== null && (
        <div className="relative z-10 flex items-center justify-between gap-3 border-t border-line py-2 pr-3 pl-5 text-sm">
          <span className="text-accent-text">
            Snoozed until {formatTime(alarm.snoozedUntil, timeZone, hourFormat)}
          </span>
          <button
            type="button"
            onClick={() => cancelSnooze(alarm.id)}
            className="rounded-full px-3 py-1.5 text-ink-soft hover:bg-glass-strong hover:text-ink"
          >
            Cancel snooze
          </button>
        </div>
      )}
    </motion.li>
  );
}

export function AlarmList({ alarms, timeZone }: { alarms: Alarm[]; timeZone: string }) {
  if (alarms.length === 0) {
    return (
      <EmptyNote title="No alarms yet">
        Add one for the morning, a daily reminder or a single appointment.
      </EmptyNote>
    );
  }
  return (
    <ul className="space-y-3">
      <AnimatePresence initial={false} mode="popLayout">
        {sortAlarms(alarms).map((alarm) => (
          <AlarmRow key={alarm.id} alarm={alarm} timeZone={timeZone} />
        ))}
      </AnimatePresence>
    </ul>
  );
}
