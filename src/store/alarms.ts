import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  Alarm,
  AlarmDraft,
  AlarmHistoryEntry,
  AlarmOutcome,
  RingEvent,
  Weekday,
} from "@/types";
import { nextOccurrence, triggerAt } from "@/utils/alarms";
import { createId } from "@/utils/id";
import { MINUTE } from "@/utils/time";
import { isRecord, jsonStorage, list, numberIn, text } from "./persist";

/** Past this, an alarm is reported as missed instead of ringing out of the blue. */
export const LATE_LIMIT = 5 * MINUTE;
/** An alarm nobody answers falls silent after this long. */
export const RING_LIMIT = 10 * MINUTE;
const HISTORY_LIMIT = 60;

export interface DueAlarms {
  rang: RingEvent[];
  missed: AlarmHistoryEntry[];
  unanswered: AlarmHistoryEntry[];
}

interface AlarmState {
  alarms: Alarm[];
  /** A queue, so two alarms set for the same minute both get answered. */
  ringing: RingEvent[];
  history: AlarmHistoryEntry[];

  add: (draft: AlarmDraft, timeZone: string, now?: number) => Alarm;
  update: (id: string, draft: AlarmDraft, timeZone: string, now?: number) => void;
  remove: (id: string) => Alarm | undefined;
  restore: (alarm: Alarm, timeZone: string, now?: number) => void;
  setEnabled: (id: string, enabled: boolean, timeZone: string, now?: number) => void;
  cancelSnooze: (id: string) => void;
  /** Recompute pending rings after a zone or system clock change. */
  reschedule: (timeZone: string, now?: number) => void;
  processDue: (timeZone: string, now?: number) => DueAlarms;
  silence: (ringId: string) => void;
  snooze: (ringId: string, minutes?: number, now?: number) => number | null;
  dismiss: (ringId: string, now?: number) => void;
  clearHistory: () => void;
}

function historyEntry(ring: RingEvent, outcome: AlarmOutcome, at: number): AlarmHistoryEntry {
  return {
    id: createId(),
    ringId: ring.id,
    label: ring.label,
    hour: ring.hour,
    minute: ring.minute,
    scheduledFor: ring.scheduledFor,
    at,
    outcome,
  };
}

function cleanDraft(draft: AlarmDraft): AlarmDraft {
  return {
    label: draft.label.trim().slice(0, 60),
    hour: Math.round(numberIn(draft.hour, 0, 23, 7)),
    minute: Math.round(numberIn(draft.minute, 0, 59, 0)),
    repeat: [...new Set(draft.repeat)].filter((day): day is Weekday => day >= 0 && day <= 6),
    sound: draft.sound,
    volume: numberIn(draft.volume, 0, 1, 0.8),
    snoozeMinutes: Math.round(numberIn(draft.snoozeMinutes, 1, 60, 9)),
  };
}

function sanitizeAlarm(raw: unknown): Alarm | null {
  if (!isRecord(raw) || typeof raw.id !== "string") return null;
  const time = (value: unknown) => (typeof value === "number" && value > 0 ? value : null);
  return {
    ...cleanDraft({
      label: text(raw.label, ""),
      hour: raw.hour as number,
      minute: raw.minute as number,
      repeat: list<Weekday>(raw.repeat),
      sound: text(raw.sound, "repeater"),
      volume: raw.volume as number,
      snoozeMinutes: raw.snoozeMinutes as number,
    }),
    id: raw.id,
    enabled: raw.enabled === true,
    createdAt: time(raw.createdAt) ?? 0,
    nextAt: time(raw.nextAt),
    snoozedUntil: time(raw.snoozedUntil),
    lastFiredFor: time(raw.lastFiredFor),
  };
}

export const useAlarms = create<AlarmState>()(
  persist(
    (set, get) => {
      const patch = (id: string, change: (alarm: Alarm) => Alarm) =>
        set((state) => ({
          alarms: state.alarms.map((alarm) => (alarm.id === id ? change(alarm) : alarm)),
        }));

      return {
        alarms: [],
        ringing: [],
        history: [],

        add: (draft, timeZone, now = Date.now()) => {
          const clean = cleanDraft(draft);
          const alarm: Alarm = {
            ...clean,
            id: createId(),
            enabled: true,
            createdAt: now,
            nextAt: nextOccurrence(clean, now, timeZone),
            snoozedUntil: null,
            lastFiredFor: null,
          };
          set((state) => ({ alarms: [...state.alarms, alarm] }));
          return alarm;
        },

        update: (id, draft, timeZone, now = Date.now()) => {
          const clean = cleanDraft(draft);
          patch(id, (alarm) => ({
            ...alarm,
            ...clean,
            enabled: true,
            nextAt: nextOccurrence(clean, now, timeZone),
            snoozedUntil: null,
            lastFiredFor: null,
          }));
        },

        remove: (id) => {
          const removed = get().alarms.find((alarm) => alarm.id === id);
          set((state) => ({ alarms: state.alarms.filter((alarm) => alarm.id !== id) }));
          return removed;
        },

        restore: (alarm, timeZone, now = Date.now()) => {
          if (get().alarms.some((item) => item.id === alarm.id)) return;
          set((state) => ({
            alarms: [
              ...state.alarms,
              alarm.enabled
                ? { ...alarm, nextAt: nextOccurrence(alarm, now, timeZone), snoozedUntil: null }
                : alarm,
            ],
          }));
        },

        setEnabled: (id, enabled, timeZone, now = Date.now()) =>
          patch(id, (alarm) => ({
            ...alarm,
            enabled,
            nextAt: enabled ? nextOccurrence(alarm, now, timeZone) : null,
            snoozedUntil: null,
          })),

        cancelSnooze: (id) =>
          patch(id, (alarm) => ({
            ...alarm,
            snoozedUntil: null,
            enabled: alarm.repeat.length > 0 && alarm.enabled,
          })),

        reschedule: (timeZone, now = Date.now()) => {
          let changed = false;
          const alarms = get().alarms.map((alarm) => {
            if (!alarm.enabled) return alarm;
            // A one-time alarm that has rung only has its snooze left.
            if (alarm.repeat.length === 0 && alarm.nextAt === null && alarm.snoozedUntil !== null) {
              return alarm;
            }
            // Already due: processDue decides whether it rings or was missed.
            if (alarm.nextAt !== null && alarm.nextAt <= now) return alarm;
            const nextAt = nextOccurrence(alarm, now, timeZone);
            if (nextAt === alarm.nextAt || nextAt === alarm.lastFiredFor) return alarm;
            changed = true;
            return { ...alarm, nextAt };
          });
          if (changed) set({ alarms });
        },

        processDue: (timeZone, now = Date.now()) => {
          const { alarms, ringing, history } = get();
          const due: DueAlarms = { rang: [], missed: [], unanswered: [] };

          const nextAlarms = alarms.map((alarm) => {
            const at = triggerAt(alarm);
            if (at === null || at > now) return alarm;

            const ring: RingEvent = {
              id: `${alarm.id}:${at}`,
              alarmId: alarm.id,
              label: alarm.label,
              hour: alarm.hour,
              minute: alarm.minute,
              scheduledFor: at,
              firedAt: now,
              sound: alarm.sound,
              volume: alarm.volume,
              snoozeMinutes: alarm.snoozeMinutes,
              silenced: false,
            };
            const seen =
              ringing.some((item) => item.id === ring.id) ||
              history.some((item) => item.ringId === ring.id);
            if (!seen) {
              if (now - at > LATE_LIMIT) due.missed.push(historyEntry(ring, "missed", now));
              else due.rang.push(ring);
            }

            const scheduled = alarm.nextAt !== null && alarm.nextAt <= now;
            const repeats = alarm.repeat.length > 0;
            return {
              ...alarm,
              enabled: repeats,
              snoozedUntil: null,
              lastFiredFor: scheduled ? alarm.nextAt : alarm.lastFiredFor,
              nextAt: repeats ? nextOccurrence(alarm, now, timeZone) : null,
            };
          });

          const stillRinging = ringing.filter((ring) => {
            if (now - ring.firedAt <= RING_LIMIT) return true;
            due.unanswered.push(historyEntry(ring, "unanswered", now));
            return false;
          });

          if (due.rang.length || due.missed.length || due.unanswered.length || nextAlarms.some((a, i) => a !== alarms[i])) {
            set({
              alarms: nextAlarms,
              ringing: [...stillRinging, ...due.rang],
              history: [...due.unanswered, ...due.missed, ...history].slice(0, HISTORY_LIMIT),
            });
          }
          return due;
        },

        silence: (ringId) =>
          set((state) => ({
            ringing: state.ringing.map((ring) =>
              ring.id === ringId ? { ...ring, silenced: true } : ring,
            ),
          })),

        snooze: (ringId, minutes, now = Date.now()) => {
          const { ringing, alarms, history } = get();
          const ring = ringing.find((item) => item.id === ringId);
          if (!ring) return null;
          const until = now + (minutes ?? ring.snoozeMinutes) * MINUTE;
          const exists = alarms.some((alarm) => alarm.id === ring.alarmId);
          set({
            ringing: ringing.filter((item) => item.id !== ringId),
            history: [historyEntry(ring, exists ? "snoozed" : "dismissed", now), ...history].slice(
              0,
              HISTORY_LIMIT,
            ),
            alarms: alarms.map((alarm) =>
              alarm.id === ring.alarmId ? { ...alarm, enabled: true, snoozedUntil: until } : alarm,
            ),
          });
          return exists ? until : null;
        },

        dismiss: (ringId, now = Date.now()) => {
          const { ringing, history } = get();
          const ring = ringing.find((item) => item.id === ringId);
          if (!ring) return;
          set({
            ringing: ringing.filter((item) => item.id !== ringId),
            history: [historyEntry(ring, "dismissed", now), ...history].slice(0, HISTORY_LIMIT),
          });
        },

        clearHistory: () => set({ history: [] }),
      };
    },
    {
      name: "chronova:alarms",
      version: 1,
      storage: jsonStorage(),
      partialize: ({ alarms, ringing, history }) => ({ alarms, ringing, history }),
      merge: (stored, current) => {
        if (!isRecord(stored)) return current;
        return {
          ...current,
          alarms: list(stored.alarms)
            .map(sanitizeAlarm)
            .filter((alarm): alarm is Alarm => alarm !== null),
          ringing: list<RingEvent>(stored.ringing).filter(
            (ring) => isRecord(ring) && typeof ring.id === "string",
          ),
          history: list<AlarmHistoryEntry>(stored.history).filter(
            (entry) => isRecord(entry) && typeof entry.id === "string",
          ),
        };
      },
    },
  ),
);
