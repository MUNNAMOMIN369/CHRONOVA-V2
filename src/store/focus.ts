import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { FocusConfig, FocusLogEntry, FocusPhase, FocusStatus } from "@/types";
import { createId } from "@/utils/id";
import { MINUTE } from "@/utils/time";
import { bool, isRecord, jsonStorage, list, numberIn, oneOf } from "./persist";

const LOG_LIMIT = 500;
/** A session that ended longer ago than this ended while nobody was here. */
export const FOCUS_LATE_LIMIT = MINUTE;

export const DEFAULT_FOCUS: FocusConfig = {
  workMinutes: 25,
  shortMinutes: 5,
  longMinutes: 15,
  rounds: 4,
  autoStart: true,
  dailyGoal: 8,
};

export const FOCUS_LIMITS = {
  workMinutes: [1, 180],
  shortMinutes: [1, 60],
  longMinutes: [1, 90],
  rounds: [2, 8],
  dailyGoal: [1, 20],
} as const;

export const PHASE_NAMES: Record<FocusPhase, string> = {
  work: "Focus",
  short: "Short break",
  long: "Long break",
};

export function phaseDuration(phase: FocusPhase, config: FocusConfig): number {
  if (phase === "work") return config.workMinutes * MINUTE;
  return (phase === "short" ? config.shortMinutes : config.longMinutes) * MINUTE;
}

/** What follows a phase, and which work session of the cycle it belongs to. */
export function nextPhase(
  phase: FocusPhase,
  round: number,
  config: FocusConfig,
): { phase: FocusPhase; round: number } {
  if (phase === "work") return { phase: round >= config.rounds ? "long" : "short", round };
  if (phase === "short") return { phase: "work", round: Math.min(round + 1, config.rounds) };
  return { phase: "work", round: 1 };
}

export interface FocusTransition {
  finished: FocusPhase;
  next: FocusPhase;
  autoStarted: boolean;
  late: boolean;
}

interface FocusData {
  config: FocusConfig;
  phase: FocusPhase;
  status: FocusStatus;
  /** Current work session in the cycle, starting at 1. */
  round: number;
  /** Length of the session in progress, fixed when it starts. */
  durationMs: number;
  endAt: number | null;
  remainingMs: number;
  log: FocusLogEntry[];
}

interface FocusState extends FocusData {
  start: (now?: number) => void;
  pause: (now?: number) => void;
  /** Restart the current session from the top, stopped. */
  reset: () => void;
  /** Start the whole cycle again. */
  resetCycle: () => void;
  skip: () => void;
  selectPhase: (phase: FocusPhase) => void;
  configure: (change: Partial<FocusConfig>) => void;
  processDue: (now?: number) => FocusTransition | null;
  clearLog: () => void;
}

export function getFocusRemaining(
  state: Pick<FocusData, "status" | "endAt" | "remainingMs">,
  now: number,
): number {
  return state.status === "running" && state.endAt !== null
    ? Math.max(0, state.endAt - now)
    : state.remainingMs;
}

function sanitizeConfig(raw: unknown): FocusConfig {
  if (!isRecord(raw)) return DEFAULT_FOCUS;
  const value = (key: keyof typeof FOCUS_LIMITS) =>
    Math.round(numberIn(raw[key], FOCUS_LIMITS[key][0], FOCUS_LIMITS[key][1], DEFAULT_FOCUS[key]));
  return {
    workMinutes: value("workMinutes"),
    shortMinutes: value("shortMinutes"),
    longMinutes: value("longMinutes"),
    rounds: value("rounds"),
    dailyGoal: value("dailyGoal"),
    autoStart: bool(raw.autoStart, DEFAULT_FOCUS.autoStart),
  };
}

export const useFocus = create<FocusState>()(
  persist(
    (set, get) => {
      const idle = (phase: FocusPhase, round: number, config: FocusConfig) => {
        const durationMs = phaseDuration(phase, config);
        return {
          phase,
          round,
          durationMs,
          remainingMs: durationMs,
          endAt: null,
          status: "idle" as FocusStatus,
        };
      };

      return {
        config: DEFAULT_FOCUS,
        ...idle("work", 1, DEFAULT_FOCUS),
        log: [],

        start: (now = Date.now()) => {
          const state = get();
          if (state.status === "running") return;
          set({ status: "running", endAt: now + state.remainingMs });
        },

        pause: (now = Date.now()) => {
          const state = get();
          if (state.status !== "running") return;
          set({ status: "paused", remainingMs: getFocusRemaining(state, now), endAt: null });
        },

        reset: () => set((state) => idle(state.phase, state.round, state.config)),
        resetCycle: () => set((state) => idle("work", 1, state.config)),

        skip: () =>
          set((state) => {
            const next = nextPhase(state.phase, state.round, state.config);
            return idle(next.phase, next.round, state.config);
          }),

        selectPhase: (phase) => set((state) => idle(phase, state.round, state.config)),

        configure: (change) =>
          set((state) => {
            const config = sanitizeConfig({ ...state.config, ...change });
            const round = Math.min(state.round, config.rounds);
            // A session in progress keeps the length it started with.
            return state.status === "idle"
              ? { config, ...idle(state.phase, round, config) }
              : { config, round };
          }),

        processDue: (now = Date.now()) => {
          const state = get();
          if (state.status !== "running" || state.endAt === null || state.endAt > now) return null;

          const late = now - state.endAt > FOCUS_LATE_LIMIT;
          const next = nextPhase(state.phase, state.round, state.config);
          // After a long absence, wait for the person instead of running on alone.
          const autoStarted = state.config.autoStart && !late;
          const upcoming = idle(next.phase, next.round, state.config);
          set({
            ...upcoming,
            ...(autoStarted && {
              status: "running" as FocusStatus,
              // Chained from the exact end time, so a cycle does not drift.
              endAt: state.endAt + upcoming.durationMs,
            }),
            log: [
              {
                id: createId(),
                phase: state.phase,
                durationMs: state.durationMs,
                completedAt: state.endAt,
              },
              ...state.log,
            ].slice(0, LOG_LIMIT),
          });
          return { finished: state.phase, next: next.phase, autoStarted, late };
        },

        clearLog: () => set({ log: [] }),
      };
    },
    {
      name: "chronova:focus",
      version: 1,
      storage: jsonStorage(),
      partialize: ({ config, phase, status, round, durationMs, endAt, remainingMs, log }) => ({
        config,
        phase,
        status,
        round,
        durationMs,
        endAt,
        remainingMs,
        log,
      }),
      merge: (stored, current) => {
        if (!isRecord(stored)) return current;
        const config = sanitizeConfig(stored.config);
        const phase = oneOf(stored.phase, ["work", "short", "long"], "work");
        const durationMs = numberIn(stored.durationMs, 1, 180 * MINUTE, phaseDuration(phase, config));
        const endAt = typeof stored.endAt === "number" ? stored.endAt : null;
        const status = oneOf(stored.status, ["idle", "running", "paused"], "idle");
        return {
          ...current,
          config,
          phase,
          status: status === "running" && endAt === null ? "idle" : status,
          round: Math.round(numberIn(stored.round, 1, config.rounds, 1)),
          durationMs,
          endAt,
          remainingMs: numberIn(stored.remainingMs, 0, durationMs, durationMs),
          log: list<FocusLogEntry>(stored.log).filter(
            (entry) => isRecord(entry) && typeof entry.completedAt === "number",
          ),
        };
      },
    },
  ),
);
