import { type Page } from "@playwright/test";

/** Tuesday 22 December 2026, 10:08:21 in Kolkata, the zone the tests run in. */
export const START = "2026-12-22T04:38:21Z";
export const MINUTE = 60_000;

export const PAGES = ["", "alarms", "timer", "stopwatch", "world", "focus", "settings"] as const;

/** Open a page with the clock set to a known time. It keeps running at normal speed. */
export async function openAt(page: Page, path = "", time = START): Promise<void> {
  await page.clock.install({ time: new Date(time) });
  await page.goto(`/#/${path}`);
}

/** Jump ahead, as if the device had been left alone, then return to the tab. */
export async function jump(page: Page, ms: number): Promise<void> {
  await page.clock.fastForward(ms);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
}

/** Write saved data before the app first loads. Skipped on reloads. */
export async function seed(page: Page, stores: Record<string, unknown>): Promise<void> {
  await page.addInitScript((data) => {
    if (localStorage.getItem("seeded")) return;
    localStorage.setItem("seeded", "yes");
    for (const [name, state] of Object.entries(data)) {
      localStorage.setItem(`chronova:${name}`, JSON.stringify({ state, version: 1 }));
    }
  }, stores);
}

export interface SoundLog {
  started: { loop: boolean; seconds: number }[];
  stopped: number;
}

/** Record every sound the page really starts and stops. */
export async function watchSound(page: Page): Promise<() => Promise<SoundLog>> {
  await page.addInitScript(() => {
    const log = { started: [] as { loop: boolean; seconds: number }[], stopped: 0 };
    Object.assign(window, { soundLog: log });
    const { start, stop } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...args) {
      log.started.push({ loop: this.loop, seconds: this.buffer?.duration ?? 0 });
      return start.apply(this, args);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      log.stopped += 1;
      return stop.apply(this, args);
    };
  });
  return () => page.evaluate(() => (window as unknown as { soundLog: SoundLog }).soundLog);
}

export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

export const alarm = (change: Record<string, unknown> = {}) => ({
  id: "alarm-1",
  label: "Medicine",
  hour: 10,
  minute: 9,
  repeat: [],
  sound: "glass",
  volume: 0.8,
  snoozeMinutes: 9,
  enabled: true,
  createdAt: 1,
  nextAt: 1_999_999_999_999,
  snoozedUntil: null,
  lastFiredFor: null,
  ...change,
});
