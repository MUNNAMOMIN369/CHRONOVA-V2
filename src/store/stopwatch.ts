import { create } from "zustand";
import { persist } from "zustand/middleware";
import { monotonicNow } from "@/services/monotonic";
import type { Lap, StopwatchSession, StopwatchStatus } from "@/types";
import { createId } from "@/utils/id";
import { isRecord, jsonStorage, list, numberIn, oneOf } from "./persist";

const SESSION_LIMIT = 30;

interface StopwatchData {
  status: StopwatchStatus;
  /** Monotonic time of the last start. */
  startedAt: number | null;
  /** Time banked by earlier runs, before any pause. */
  accumulatedMs: number;
  /** Wall clock anchor used only to reconstruct a running stopwatch after reload. */
  wallStartedAt: number | null;
  laps: Lap[];
  sessions: StopwatchSession[];
}

interface StopwatchState extends StopwatchData {
  start: (now?: number, wallNow?: number) => void;
  pause: (now?: number) => void;
  lap: (now?: number) => void;
  /** Clear the stopwatch. Anything measured is kept as a recent session. */
  reset: (now?: number, wallNow?: number) => void;
  removeSession: (id: string) => void;
  clearSessions: () => void;
}

export function getElapsed(
  state: Pick<StopwatchData, "status" | "startedAt" | "accumulatedMs">,
  now: number,
): number {
  if (state.status !== "running" || state.startedAt === null) return state.accumulatedMs;
  return state.accumulatedMs + Math.max(0, now - state.startedAt);
}

const lastTotal = (laps: Lap[]) => (laps.length > 0 ? laps[laps.length - 1].totalMs : 0);

export const useStopwatch = create<StopwatchState>()(
  persist(
    (set, get) => ({
      status: "idle",
      startedAt: null,
      wallStartedAt: null,
      accumulatedMs: 0,
      laps: [],
      sessions: [],

      start: (now = monotonicNow(), wallNow = Date.now()) => {
        if (get().status !== "running") set({ status: "running", startedAt: now, wallStartedAt: wallNow });
      },

      pause: (now = monotonicNow()) => {
        const state = get();
        if (state.status !== "running") return;
        set({
          status: "paused",
          startedAt: null,
          wallStartedAt: null,
          accumulatedMs: getElapsed(state, now),
        });
      },

      lap: (now = monotonicNow()) => {
        const state = get();
        if (state.status !== "running") return;
        const totalMs = getElapsed(state, now);
        set({
          laps: [
            ...state.laps,
            {
              id: createId(),
              index: state.laps.length + 1,
              lapMs: totalMs - lastTotal(state.laps),
              totalMs,
            },
          ],
        });
      },

      reset: (now = monotonicNow(), wallNow = Date.now()) => {
        const state = get();
        const totalMs = getElapsed(state, now);
        // The stretch after the last lap counts as a lap in the saved session.
        const open = totalMs - lastTotal(state.laps);
        const laps =
          state.laps.length > 0 && open >= 1
            ? [
                ...state.laps,
                { id: createId(), index: state.laps.length + 1, lapMs: open, totalMs },
              ]
            : state.laps;
        set({
          status: "idle",
          startedAt: null,
          wallStartedAt: null,
          accumulatedMs: 0,
          laps: [],
          sessions:
            totalMs > 0
              ? [{ id: createId(), endedAt: wallNow, totalMs, laps }, ...state.sessions].slice(
                  0,
                  SESSION_LIMIT,
                )
              : state.sessions,
        });
      },

      removeSession: (id) =>
        set((state) => ({ sessions: state.sessions.filter((session) => session.id !== id) })),
      clearSessions: () => set({ sessions: [] }),
    }),
    {
      name: "chronova:stopwatch",
      version: 1,
      storage: jsonStorage(),
      partialize: ({ status, startedAt, wallStartedAt, accumulatedMs, laps, sessions }) => ({
        status,
        startedAt,
        wallStartedAt,
        accumulatedMs,
        laps,
        sessions,
      }),
      merge: (stored, current) => {
        if (!isRecord(stored)) return current;
        const startedAt = typeof stored.startedAt === "number" ? stored.startedAt : null;
        const wallStartedAt = typeof stored.wallStartedAt === "number" ? stored.wallStartedAt : null;
        const status = oneOf(stored.status, ["idle", "running", "paused"], "idle");
        const recoveredStartedAt =
          status === "running" && wallStartedAt !== null ? wallStartedAt : startedAt;
        const recoveredStatus =
          status === "running" && startedAt === null ? "paused" : status;
        return {
          ...current,
          status: recoveredStatus,
          startedAt: recoveredStatus === "running" ? recoveredStartedAt : null,
          wallStartedAt: recoveredStatus === "running" ? wallStartedAt : null,
          accumulatedMs: numberIn(stored.accumulatedMs, 0, Number.MAX_SAFE_INTEGER, 0),
          laps: list<Lap>(stored.laps).filter((lap) => isRecord(lap) && typeof lap.lapMs === "number"),
          sessions: list<StopwatchSession>(stored.sessions).filter(
            (session) => isRecord(session) && Array.isArray(session.laps),
          ),
        };
      },
    },
  ),
);
