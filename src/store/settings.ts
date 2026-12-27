import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ACCENTS, FACES, HAND_FINISHES } from "@/data/appearance";
import type { CustomSound, FaceId, Settings } from "@/types";
import { isValidTimeZone } from "@/utils/time";
import { bool, isRecord, jsonStorage, list, numberIn, oneOf, text } from "./persist";

export const DEFAULT_SETTINGS: Settings = {
  theme: "dark",
  accent: "orange",
  face: "meridian",
  numerals: "arabic",
  handColor: "steel",
  secondHandColor: "accent",
  display: "both",
  hourFormat: "12",
  showSeconds: true,
  secondMotion: "sweep",
  tickSound: false,
  tickVolume: 0.4,
  alarmSound: "repeater",
  alarmVolume: 0.8,
  timerSound: "marimba",
  timerVolume: 0.7,
  snoozeMinutes: 9,
  notifications: true,
  timeZone: "auto",
  motion: "system",
  keepAwake: "fullscreen",
  ambientWhenIdle: true,
  customSounds: [],
};

const ids = <T extends { id: string }>(items: T[]) => items.map((item) => item.id) as T["id"][];

/** Stored settings can be old, partial or hand-edited, so every field is checked. */
export function sanitizeSettings(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  if (!isRecord(raw)) return d;
  const accentIds = ids(ACCENTS) as Settings["accent"][];
  const zone = text(raw.timeZone, d.timeZone);
  return {
    theme: oneOf(raw.theme, ["dark", "light", "system"], d.theme),
    accent: oneOf(raw.accent, accentIds, d.accent),
    face: oneOf(raw.face, ids(FACES) as FaceId[], d.face),
    numerals: oneOf(raw.numerals, ["arabic", "roman", "none"], d.numerals),
    handColor: oneOf(raw.handColor, ids(HAND_FINISHES) as Settings["handColor"][], d.handColor),
    secondHandColor: oneOf(raw.secondHandColor, ["accent", ...accentIds], d.secondHandColor),
    display: oneOf(raw.display, ["both", "analog", "digital"], d.display),
    hourFormat: oneOf(raw.hourFormat, ["12", "24"], d.hourFormat),
    showSeconds: bool(raw.showSeconds, d.showSeconds),
    secondMotion: oneOf(raw.secondMotion, ["sweep", "mechanical", "tick"], d.secondMotion),
    tickSound: bool(raw.tickSound, d.tickSound),
    tickVolume: numberIn(raw.tickVolume, 0, 1, d.tickVolume),
    alarmSound: text(raw.alarmSound, d.alarmSound),
    alarmVolume: numberIn(raw.alarmVolume, 0, 1, d.alarmVolume),
    timerSound: text(raw.timerSound, d.timerSound),
    timerVolume: numberIn(raw.timerVolume, 0, 1, d.timerVolume),
    snoozeMinutes: Math.round(numberIn(raw.snoozeMinutes, 1, 60, d.snoozeMinutes)),
    notifications: bool(raw.notifications, d.notifications),
    timeZone: zone === "auto" || isValidTimeZone(zone) ? zone : "auto",
    motion: oneOf(raw.motion, ["system", "full", "reduced"], d.motion),
    keepAwake: oneOf(raw.keepAwake, ["off", "fullscreen", "always"], d.keepAwake),
    ambientWhenIdle: bool(raw.ambientWhenIdle, d.ambientWhenIdle),
    customSounds: list<CustomSound>(raw.customSounds).filter(
      (sound) => isRecord(sound) && typeof sound.id === "string" && typeof sound.name === "string",
    ),
  };
}

interface SettingsState extends Settings {
  set: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  /** Choosing a face also applies the numerals it was designed with. */
  setFace: (face: FaceId) => void;
  reset: () => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) => set({ [key]: value } as Partial<SettingsState>),
      setFace: (id) => {
        const face = FACES.find((item) => item.id === id);
        if (face) set({ face: face.id, numerals: face.defaultNumerals });
      },
      // Uploaded sounds are the user's files, not preferences, so they survive a reset.
      reset: () => set((state) => ({ ...DEFAULT_SETTINGS, customSounds: state.customSounds })),
    }),
    {
      name: "chronova:settings",
      version: 1,
      storage: jsonStorage(),
      partialize: (state) => sanitizeSettings(state),
      merge: (stored, current) => ({ ...current, ...sanitizeSettings(stored) }),
    },
  ),
);
