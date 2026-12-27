import { useState, type FormEvent } from "react";
import { SoundPicker } from "@/components/Settings/SoundPicker";
import { Button } from "@/components/ui/Button";
import { Field, percent, Slider, Stepper, TextInput } from "@/components/ui/Controls";
import { Dialog } from "@/components/ui/Dialog";
import { useNow } from "@/hooks/useNow";
import { useTimeZone } from "@/hooks/usePreferences";
import { useAlarms } from "@/store/alarms";
import { useSettings } from "@/store/settings";
import { useUi } from "@/store/ui";
import type { Alarm, AlarmDraft, Weekday } from "@/types";
import { describeRepeat, EVERY_DAY, nextOccurrence, WEEK, WEEKDAYS, WEEKENDS } from "@/utils/alarms";
import { cn } from "@/utils/cn";
import { untilLabel } from "@/utils/format";
import { formatHourMinute, relativeDay } from "@/utils/time";
import { CircularTimePicker } from "./CircularTimePicker";
import { useAlarmActions } from "./useAlarmActions";

export function AlarmEditor() {
  const { open, alarmId } = useUi((state) => state.alarmEditor);
  const close = useUi((state) => state.closeAlarmEditor);
  const alarm = useAlarms((state) => state.alarms.find((item) => item.id === alarmId));
  return (
    <Dialog open={open} onClose={close} title={alarm ? "Edit alarm" : "New alarm"} className="md:max-w-[50rem]">
      <EditorForm key={alarmId ?? "new"} alarm={alarm} onDone={close} />
    </Dialog>
  );
}

const QUICK: { label: string; days: Weekday[] }[] = [
  { label: "Weekdays", days: WEEKDAYS },
  { label: "Weekends", days: WEEKENDS },
  { label: "Every day", days: EVERY_DAY },
];

function EditorForm({ alarm, onDone }: { alarm?: Alarm; onDone: () => void }) {
  const timeZone = useTimeZone();
  const now = useNow("minute");
  const settings = useSettings();
  const toast = useUi((state) => state.toast);
  const { deleteAlarm } = useAlarmActions(timeZone);
  const [draft, setDraft] = useState<AlarmDraft>(() =>
    alarm
      ? {
          label: alarm.label,
          hour: alarm.hour,
          minute: alarm.minute,
          repeat: alarm.repeat,
          sound: alarm.sound,
          volume: alarm.volume,
          snoozeMinutes: alarm.snoozeMinutes,
        }
      : {
          label: "",
          hour: 7,
          minute: 0,
          repeat: [],
          sound: settings.alarmSound,
          volume: settings.alarmVolume,
          snoozeMinutes: settings.snoozeMinutes,
        },
  );
  const change = (patch: Partial<AlarmDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const at = nextOccurrence(draft, now, timeZone);
  const repeatLabel = describeRepeat(draft.repeat);

  const toggleDay = (day: Weekday) =>
    change({
      repeat: draft.repeat.includes(day)
        ? draft.repeat.filter((item) => item !== day)
        : [...draft.repeat, day],
    });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const { add, update } = useAlarms.getState();
    if (alarm) update(alarm.id, draft, timeZone);
    else add(draft, timeZone);
    const next = nextOccurrence(draft, Date.now(), timeZone);
    toast({
      tone: "success",
      message: `Alarm set for ${formatHourMinute(draft.hour, draft.minute, settings.hourFormat)}`,
      detail: `Rings ${relativeDay(next, Date.now(), timeZone).toLowerCase()}, ${untilLabel(next - Date.now())}.`,
    });
    onDone();
  };

  return (
    <form onSubmit={submit}>
      <div className="grid gap-x-10 gap-y-7 px-6 pt-4 pb-6 md:grid-cols-[18.5rem_minmax(0,22rem)] md:px-7">
        <CircularTimePicker
          hour={draft.hour}
          minute={draft.minute}
          format={settings.hourFormat}
          onChange={change}
        />

        <div className="space-y-5">
          <Field label="Name" htmlFor="alarm-label">
            <TextInput
              id="alarm-label"
              value={draft.label}
              maxLength={60}
              placeholder="Morning run"
              autoComplete="off"
              onChange={(event) => change({ label: event.target.value })}
            />
          </Field>

          <Field
            label="Repeat"
            aside={
              <span className="text-sm text-ink" aria-live="polite">
                {repeatLabel}
              </span>
            }
          >
            <div className="flex justify-between gap-1">
              {WEEK.map(({ day, letter, long }) => {
                const on = draft.repeat.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={on}
                    aria-label={long}
                    onClick={() => toggleDay(day)}
                    className={cn(
                      "grid aspect-square w-11 place-items-center rounded-full border text-sm font-semibold transition-colors duration-150",
                      on
                        ? "border-transparent bg-accent text-accent-on"
                        : "border-line bg-glass-strong text-ink-soft hover:border-line-strong hover:text-ink",
                    )}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 flex gap-1.5">
              {QUICK.map(({ label, days }) => {
                const on = repeatLabel === label;
                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => change({ repeat: on ? [] : days })}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-[0.8125rem] transition-colors",
                      on
                        ? "border-accent text-accent-text"
                        : "border-line text-ink-mute hover:border-line-strong hover:text-ink",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field
            label="Sound"
            aside={<span className="tnum text-sm text-ink-mute">Volume {percent(draft.volume)}</span>}
          >
            <SoundPicker
              label="Alarm sound"
              value={draft.sound}
              volume={draft.volume}
              onChange={(sound) => change({ sound })}
            />
            <Slider
              label="Alarm volume"
              value={draft.volume}
              min={0.1}
              step={0.05}
              onChange={(volume) => change({ volume })}
              aria-valuetext={percent(draft.volume)}
              className="mt-2"
            />
          </Field>

          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium text-ink-soft">Snooze for</span>
            <Stepper
              label="snooze minutes"
              value={draft.snoozeMinutes}
              min={1}
              max={60}
              unit="min"
              onChange={(snoozeMinutes) => change({ snoozeMinutes })}
            />
          </div>
        </div>
      </div>

      <footer className="sticky bottom-0 flex flex-wrap items-center gap-x-3 gap-y-3 border-t border-line bg-solid px-6 py-4 md:px-7">
        <p className="mr-auto text-sm text-ink-soft">
          Rings {relativeDay(at, now, timeZone).toLowerCase()}, {untilLabel(at - now)}
        </p>
        {alarm && (
          <Button
            variant="danger"
            onClick={() => {
              deleteAlarm(alarm.id);
              onDone();
            }}
          >
            Delete
          </Button>
        )}
        <Button type="submit" variant="primary">
          Save alarm
        </Button>
      </footer>
    </form>
  );
}
