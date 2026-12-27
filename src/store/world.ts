import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_CITIES } from "@/data/cities";
import type { City } from "@/types";
import { isValidTimeZone } from "@/utils/time";
import { isRecord, jsonStorage, list } from "./persist";

interface WorldState {
  cities: City[];
  add: (city: City) => void;
  remove: (id: string) => { city: City; index: number } | null;
  restore: (city: City, index: number) => void;
}

export const useWorld = create<WorldState>()(
  persist(
    (set, get) => ({
      cities: DEFAULT_CITIES,
      add: (city) => {
        if (get().cities.some((item) => item.id === city.id)) return;
        set((state) => ({ cities: [...state.cities, city] }));
      },
      remove: (id) => {
        const index = get().cities.findIndex((city) => city.id === id);
        if (index < 0) return null;
        const city = get().cities[index];
        set((state) => ({ cities: state.cities.filter((item) => item.id !== id) }));
        return { city, index };
      },
      restore: (city, index) => {
        if (get().cities.some((item) => item.id === city.id)) return;
        set((state) => {
          const cities = [...state.cities];
          cities.splice(index, 0, city);
          return { cities };
        });
      },
    }),
    {
      name: "chronova:world",
      version: 1,
      storage: jsonStorage(),
      partialize: ({ cities }) => ({ cities }),
      merge: (stored, current) => {
        if (!isRecord(stored) || !Array.isArray(stored.cities)) return current;
        return {
          ...current,
          cities: list<City>(stored.cities).filter(
            (city) =>
              isRecord(city) &&
              typeof city.id === "string" &&
              typeof city.name === "string" &&
              typeof city.timeZone === "string" &&
              isValidTimeZone(city.timeZone),
          ),
        };
      },
    },
  ),
);
