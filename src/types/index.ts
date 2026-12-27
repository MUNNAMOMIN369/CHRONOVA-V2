/* ---------------------------------------------------------------- shared */

/** 0 = Sunday … 6 = Saturday, matching Date#getDay. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type PageId =
  | "clock"
  | "alarms"
  | "timer"
  | "stopwatch"
  | "world"
  | "focus"
  | "settings";

/** A built-in sound id, or `custom:<uuid>` for an uploaded file. */
export type SoundId = string;

/* -------------------------------------------------------------- settings */

export type ThemeSetting = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";
export type HourFormat = "12" | "24";
export type ClockDisplay = "both" | "analog" | "digital";
export type SecondMotion = "sweep" | "mechanical" | "tick";
export type MotionSetting = "system" | "full" | "reduced";
export type KeepAwake = "off" | "fullscreen" | "always";
export type NumeralStyle = "arabic" | "roman" | "none";
export type FaceId = "meridian" | "pilot" | "diver" | "station" | "regent" | "orbit";
export type AccentId = "orange" | "amber" | "vermilion" | "lume" | "glacier" | "platinum";
export type HandColorId = "steel" | "gold" | "rose" | "blued" | "accent";

export interface CustomSound {
  id: SoundId;
  name: string;
}

export interface Settings {
  theme: ThemeSetting;
  accent: AccentId;
  face: FaceId;
  numerals: NumeralStyle;
  handColor: HandColorId;
  /** "accent" follows the accent colour. */
  secondHandColor: AccentId | "accent";
  display: ClockDisplay;
  hourFormat: HourFormat;
  showSeconds: boolean;
  secondMotion: SecondMotion;
  tickSound: boolean;
  tickVolume: number;
  alarmSound: SoundId;
  alarmVolume: number;
  timerSound: SoundId;
  timerVolume: number;
  snoozeMinutes: number;
  notifications: boolean;
  /** "auto" follows the device; anything else is an IANA zone. */
  timeZone: string;
  motion: MotionSetting;
  keepAwake: KeepAwake;
  /** Fade to an always-on style display when full screen is left idle. */
  ambientWhenIdle: boolean;
  customSounds: CustomSound[];
}

/* ---------------------------------------------------------------- alarms */

export interface AlarmDraft {
  label: string;
  /** 0–23, whatever the display format. */
  hour: number;
  minute: number;
  /** Empty means the alarm rings once. */
  repeat: Weekday[];
  sound: SoundId;
  volume: number;
  snoozeMinutes: number;
}

export interface Alarm extends AlarmDraft {
  id: string;
  enabled: boolean;
  createdAt: number;
  /** Absolute time of the next scheduled ring. */
  nextAt: number | null;
  /** Absolute time a snooze ends, if one is pending. */
  snoozedUntil: number | null;
  /** The scheduled time that last rang, so it can never ring twice. */
  lastFiredFor: number | null;
}

export interface RingEvent {
  /** `<alarmId>:<scheduledFor>`, deterministic so duplicates collapse. */
  id: string;
  alarmId: string;
  label: string;
  hour: number;
  minute: number;
  scheduledFor: number;
  firedAt: number;
  sound: SoundId;
  volume: number;
  snoozeMinutes: number;
  /** The sound was stopped but the alarm still needs an answer. */
  silenced: boolean;
}

export type AlarmOutcome = "dismissed" | "snoozed" | "missed" | "unanswered";

export interface AlarmHistoryEntry {
  id: string;
  ringId: string;
  label: string;
  hour: number;
  minute: number;
  scheduledFor: number;
  at: number;
  outcome: AlarmOutcome;
}

/* ---------------------------------------------------------------- timers */

export type TimerStatus = "idle" | "running" | "paused" | "finished";

export interface CountdownTimer {
  id: string;
  label: string;
  durationMs: number;
  status: TimerStatus;
  /** Absolute end time while running. The countdown is always derived from it. */
  endAt: number | null;
  /** Time left while idle or paused. */
  remainingMs: number;
  createdAt: number;
  finishedAt: number | null;
  /** False while a finished timer is still asking for attention. */
  acknowledged: boolean;
}

export interface TimerPreset {
  id: string;
  label: string;
  durationMs: number;
}

export interface TimerHistoryEntry {
  id: string;
  label: string;
  durationMs: number;
  completedAt: number;
}

/* ------------------------------------------------------------- stopwatch */

export type StopwatchStatus = "idle" | "running" | "paused";

export interface Lap {
  id: string;
  index: number;
  lapMs: number;
  totalMs: number;
}

export interface StopwatchSession {
  id: string;
  endedAt: number;
  totalMs: number;
  laps: Lap[];
}

/* ----------------------------------------------------------- world clock */

export interface City {
  id: string;
  name: string;
  country: string;
  timeZone: string;
  /** Short code shown on the worldtimer ring. */
  code: string;
}

/* ----------------------------------------------------------------- focus */

export type FocusPhase = "work" | "short" | "long";
export type FocusStatus = "idle" | "running" | "paused";

export interface FocusConfig {
  workMinutes: number;
  shortMinutes: number;
  longMinutes: number;
  /** Work sessions before a long break. */
  rounds: number;
  autoStart: boolean;
  dailyGoal: number;
}

export interface FocusLogEntry {
  id: string;
  phase: FocusPhase;
  durationMs: number;
  completedAt: number;
}
