import { createJSONStorage, type StateStorage } from "zustand/middleware";

const memory = new Map<string, string>();

/** localStorage, or memory when it is blocked (private windows, sandboxed frames, full quota). */
const safeStorage: StateStorage = {
  getItem(name) {
    try {
      return localStorage.getItem(name) ?? memory.get(name) ?? null;
    } catch {
      return memory.get(name) ?? null;
    }
  },
  setItem(name, value) {
    try {
      localStorage.setItem(name, value);
      memory.delete(name);
    } catch {
      memory.set(name, value);
    }
  },
  removeItem(name) {
    memory.delete(name);
    try {
      localStorage.removeItem(name);
    } catch {
      /* nothing to remove */
    }
  },
};

export const jsonStorage = <T>() => createJSONStorage<T>(() => safeStorage);

interface PersistedStore {
  persist: {
    getOptions: () => { name?: string };
    rehydrate: () => Promise<void> | void;
  };
}

/** Keep every open tab on the same data. */
export function syncAcrossTabs(stores: PersistedStore[]): () => void {
  const onStorage = (event: StorageEvent) => {
    for (const store of stores) {
      if (event.key === null || event.key === store.persist.getOptions().name) {
        void store.persist.rehydrate();
      }
    }
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

/* ------------------------------------------------ reading untrusted data */

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

export const numberIn = (value: unknown, min: number, max: number, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback;

export const bool = (value: unknown, fallback: boolean): boolean =>
  typeof value === "boolean" ? value : fallback;

export const text = (value: unknown, fallback: string): string =>
  typeof value === "string" ? value : fallback;

export const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
