import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CountdownTimer, TimerHistoryEntry, TimerPreset } from "@/types";
import { createId } from "@/utils/id";
import { HOUR, MINUTE, SECOND } from "@/utils/time";
import { isRecord, jsonStorage, list, numberIn, oneOf, text } from "./persist";

export const MAX_TIMER_MS = 99 * HOUR + 59 * MINUTE + 59 * SECOND;
/** Finished longer ago than this means the app was not running at the time. */
export const TIMER_LATE_LIMIT = MINUTE;
const HISTORY_LIMIT = 60;

export const DEFAULT_PRESETS: TimerPreset[] = [1, 5, 10, 15, 25, 30, 45, 60].map((minutes) => ({
  id: `preset-${minutes}`,
  label: `${minutes} min`,
  durationMs: minutes * MINUTE,
}));

export interface FinishedTimer {
  timer: CountdownTimer;
  late: boolean;
}

interface TimerState {
  timers: CountdownTimer[];
  /** The timer on the main ring. Null shows the set-up ring. */
  activeId: string | null;
  customPresets: TimerPreset[];
  history: TimerHistoryEntry[];

  /** Create a timer and start it. */
  create: (input: { label?: string; durationMs: number }, now?: number) => CountdownTimer;
  /** Start from idle, or resume from paused. */
  start: (id: string, now?: number) => void;
  pause: (id: string, now?: number) => void;
  /** Back to the full duration, stopped. */
  reset: (id: string) => void;
  /** Back to the full duration, running. */
  restart: (id: string, now?: number) => void;
  extend: (id: string, ms: number, now?: number) => void;
  acknowledge: (id: string) => void;
  remove: (id: string) => CountdownTimer | undefined;
  restore: (timer: CountdownTimer) => void;
  select: (id: string | null) => void;
  processDue: (now?: number) => FinishedTimer[];
  addPreset: (input: { label: string; durationMs: number }) => void;
  removePreset: (id: string) => void;
  clearHistory: () => void;
}

/** Always derived from the absolute end time, so a sleeping tab cannot drift. */
export function getRemaining(timer: CountdownTimer, now: number): number {
  if (timer.status === "running" && timer.endAt !== null) return Math.max(0, timer.endAt - now);
  return timer.remainingMs;
}

const clampDuration = (ms: number) =>
  Math.round(numberIn(ms, SECOND, MAX_TIMER_MS, 5 * MINUTE) / SECOND) * SECOND;

function sanitizeTimer(raw: unknown): CountdownTimer | null {
  if (!isRecord(raw) || typeof raw.id !== "string") return null;
  const durationMs = clampDuration(raw.durationMs as number);
  const endAt = typeof raw.endAt === "number" ? raw.endAt : null;
  const status = oneOf(raw.status, ["idle", "running", "paused", "finished"], "idle");
  return {
    id: raw.id,
    label: text(raw.label, ""),
    durationMs,
    status: status === "running" && endAt === null ? "idle" : status,
    endAt,
    remainingMs: numberIn(raw.remainingMs, 0, MAX_TIMER_MS, durationMs),
    createdAt: numberIn(raw.createdAt, 0, Number.MAX_SAFE_INTEGER, 0),
    finishedAt: typeof raw.finishedAt === "number" ? raw.finishedAt : null,
    acknowledged: raw.acknowledged !== false,
  };
}

export const useTimers = create<TimerState>()(
  persist(
    (set, get) => {
      const patch = (id: string, change: (timer: CountdownTimer) => CountdownTimer) =>
        set((state) => ({
          timers: state.timers.map((timer) => (timer.id === id ? change(timer) : timer)),
        }));

      const run = (timer: CountdownTimer, remaining: number, now: number): CountdownTimer => ({
        ...timer,
        status: "running",
        endAt: now + remaining,
        remainingMs: remaining,
        finishedAt: null,
        acknowledged: true,
      });

      return {
        timers: [],
        activeId: null,
        customPresets: [],
        history: [],

        create: ({ label = "", durationMs }, now = Date.now()) => {
          const duration = clampDuration(durationMs);
          const timer = run(
            {
              id: createId(),
              label: label.trim().slice(0, 40),
              durationMs: duration,
              status: "idle",
              endAt: null,
              remainingMs: duration,
              createdAt: now,
              finishedAt: null,
              acknowledged: true,
            },
            duration,
            now,
          );
          set((state) => ({ timers: [timer, ...state.timers], activeId: timer.id }));
          return timer;
        },

        start: (id, now = Date.now()) =>
          patch(id, (timer) => {
            if (timer.status === "running") return timer;
            const remaining = timer.status === "paused" ? timer.remainingMs : timer.durationMs;
            return run(timer, remaining, now);
          }),

        pause: (id, now = Date.now()) =>
          patch(id, (timer) =>
            timer.status === "running"
              ? { ...timer, status: "paused", remainingMs: getRemaining(timer, now), endAt: null }
              : timer,
          ),

        reset: (id) =>
          patch(id, (timer) => ({
            ...timer,
            status: "idle",
            endAt: null,
            remainingMs: timer.durationMs,
            finishedAt: null,
            acknowledged: true,
          })),

        restart: (id, now = Date.now()) => patch(id, (timer) => run(timer, timer.durationMs, now)),

        extend: (id, ms, now = Date.now()) =>
          patch(id, (timer) => {
            if (timer.status === "finished") return run({ ...timer, durationMs: ms }, ms, now);
            const durationMs = Math.min(MAX_TIMER_MS, timer.durationMs + ms);
            const added = durationMs - timer.durationMs;
            return {
              ...timer,
              durationMs,
              remainingMs: timer.remainingMs + added,
              endAt: timer.endAt === null ? null : timer.endAt + added,
            };
          }),

        acknowledge: (id) => patch(id, (timer) => ({ ...timer, acknowledged: true })),

        remove: (id) => {
          const removed = get().timers.find((timer) => timer.id === id);
          set((state) => ({
            timers: state.timers.filter((timer) => timer.id !== id),
            activeId: state.activeId === id ? null : state.activeId,
          }));
          return removed;
        },

        restore: (timer) => {
          if (get().timers.some((item) => item.id === timer.id)) return;
          set((state) => ({ timers: [timer, ...state.timers] }));
        },

        select: (id) => set({ activeId: id }),

        processDue: (now = Date.now()) => {
          const { timers, history } = get();
          const finished: FinishedTimer[] = [];
          const next = timers.map((timer) => {
            if (timer.status !== "running" || timer.endAt === null || timer.endAt > now) return timer;
            const late = now - timer.endAt > TIMER_LATE_LIMIT;
            const done: CountdownTimer = {
              ...timer,
              status: "finished",
              finishedAt: timer.endAt,
              endAt: null,
              remainingMs: 0,
              acknowledged: late,
            };
            finished.push({ timer: done, late });
            return done;
          });
          if (finished.length > 0) {
            set({
              timers: next,
              history: [
                ...finished.map(({ timer }) => ({
                  id: createId(),
                  label: timer.label,
                  durationMs: timer.durationMs,
                  completedAt: timer.finishedAt ?? now,
                })),
                ...history,
              ].slice(0, HISTORY_LIMIT),
            });
          }
          return finished;
        },

        addPreset: ({ label, durationMs }) => {
          const duration = clampDuration(durationMs);
          set((state) => ({
            customPresets: [
              ...state.customPresets,
              { id: createId(), label: label.trim().slice(0, 40), durationMs: duration },
            ],
          }));
        },

        removePreset: (id) =>
          set((state) => ({
            customPresets: state.customPresets.filter((preset) => preset.id !== id),
          })),

        clearHistory: () => set({ history: [] }),
      };
    },
    {
      name: "chronova:timers",
      version: 1,
      storage: jsonStorage(),
      partialize: ({ timers, activeId, customPresets, history }) => ({
        timers,
        activeId,
        customPresets,
        history,
      }),
      merge: (stored, current) => {
        if (!isRecord(stored)) return current;
        const timers = list(stored.timers)
          .map(sanitizeTimer)
          .filter((timer): timer is CountdownTimer => timer !== null);
        return {
          ...current,
          timers,
          activeId: timers.some((timer) => timer.id === stored.activeId)
            ? (stored.activeId as string)
            : null,
          customPresets: list<TimerPreset>(stored.customPresets).filter(
            (preset) => isRecord(preset) && typeof preset.durationMs === "number",
          ),
          history: list<TimerHistoryEntry>(stored.history).filter(
            (entry) => isRecord(entry) && typeof entry.completedAt === "number",
          ),
        };
      },
    },
  ),
);
