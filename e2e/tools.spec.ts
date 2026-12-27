import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { jump, MINUTE, openAt, seed, watchSound } from "./helpers";

test.describe("timer", () => {
  test("finishes on time, sounds, and stops when told", async ({ page }) => {
    const sound = await watchSound(page);
    await page.goto("/#/timer");
    await page.getByRole("textbox", { name: "Minutes" }).fill("0");
    await page.getByRole("textbox", { name: "Seconds" }).fill("2");
    await page.getByRole("textbox", { name: "Timer name" }).fill("Egg");
    await page.getByRole("button", { name: "Start", exact: true }).click();
    const planned = await page.evaluate(() => JSON.parse(localStorage.getItem("chronova:timers")!).state.timers[0].endAt);
    await expect(page.getByRole("alert")).toContainText("Egg finished");
    expect((await page.evaluate(() => Date.now())) - planned).toBeLessThan(700);
    await expect.poll(async () => (await sound()).started.length).toBe(1);
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    await expect.poll(async () => (await sound()).stopped).toBe(1);
  });

  test("does not lose time while the tab sleeps, pauses, or reloads", async ({ page }) => {
    await openAt(page, "timer");
    await page.getByRole("button", { name: "10 min" }).click();
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await jump(page, 4 * MINUTE);
    const dial = page.getByRole("timer");
    await expect(dial).toHaveAccessibleName(/5 minutes, 5\d seconds left. Running/);
    await page.reload();
    await expect(dial).toHaveAccessibleName(/5 minutes, 5\d seconds left. Running/);
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await jump(page, 30 * MINUTE);
    await expect(dial).toHaveAccessibleName(/5 minutes, 5\d seconds left. Paused/);
    await page.getByRole("button", { name: "Resume", exact: true }).click();
    await jump(page, 6 * MINUTE);
    await expect(page.getByRole("alert")).toContainText("10m timer finished");
  });

  test("runs several at once", async ({ page }) => {
    await openAt(page, "timer");
    for (const preset of ["5 min", "30 min"]) {
      await page.getByRole("button", { name: preset, exact: true }).click();
      await page.getByRole("button", { name: "Start", exact: true }).click();
      await page.getByRole("button", { name: "New timer" }).click();
    }
    await jump(page, 5 * MINUTE);
    await expect(page.getByRole("alert")).toContainText("5m timer finished");
    await expect(page.getByRole("button", { name: "Pause Timer" })).toHaveCount(1);
    await expect(page.getByText(/^24:5\d$/)).toBeVisible();
  });
});

test.describe("stopwatch", () => {
  test("measures to within a frame, against the browser's own clock", async ({ page }) => {
    await page.addInitScript(() => {
      const clicks: number[] = [];
      Object.assign(window, { clicks });
      window.addEventListener("click", () => clicks.push(performance.now()), true);
    });
    await page.goto("/#/stopwatch");
    await page.getByRole("button", { name: "Start" }).click();
    await page.waitForTimeout(1_300);
    await page.getByRole("button", { name: "Pause" }).click();
    const text = await page.getByRole("timer", { name: "Elapsed time" }).innerText();
    const [h, m, s, ms] = text.replace(/\s/g, "").split(":").map(Number);
    const shown = ((h * 60 + m) * 60 + s) * 1_000 + ms;
    const [from, to] = await page.evaluate(() => (window as unknown as { clicks: number[] }).clicks);
    expect(Math.abs(shown - (to - from))).toBeLessThan(12);
  });

  test("records laps, marks the fastest and slowest, exports, and keeps the session", async ({ page }) => {
    await openAt(page, "stopwatch");
    await page.getByRole("button", { name: "Start" }).click();
    for (const seconds of [12, 7, 15]) {
      await page.clock.fastForward(seconds * 1_000);
      await page.keyboard.press("l");
    }
    await expect(page.getByRole("row", { name: /^2 7\.\d{3} Fastest/ })).toBeVisible();
    await expect(page.getByRole("row", { name: /^3 15\.\d{3} Slowest/ })).toBeVisible();

    const waiting = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const download = await waiting;
    expect(download.suggestedFilename()).toMatch(/^chronova-laps-2026-12-22-.*\.csv$/);
    const rows = (await readFile(await download.path(), "utf8")).split("\r\n");
    expect(rows).toHaveLength(4);
    expect(rows[2]).toMatch(/^2,00:00:07:\d{3},00:00:(19|20):\d{3},\d+,(19|20)\d+,fastest$/);

    await page.reload();
    await page.clock.fastForward(10_000);
    await expect(page.getByRole("timer", { name: "Elapsed time" })).toHaveText(/^00:00:(49|5[0-5]):\d{3}$/);
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByRole("timer", { name: "Elapsed time" })).toHaveText("00:00:00:000");
    await expect(page.getByRole("heading", { name: "Recent sessions" })).toBeVisible();
    await expect(page.getByText(/Today, 10:0\d AM, 4 laps/)).toBeVisible();
  });
});

test.describe("world clock", () => {
  test("shows the right time everywhere, and compares another hour", async ({ page }) => {
    await openAt(page, "world");
    const row = (name: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { name }) });
    await expect(row("New York")).toContainText("11:38 PM");
    await expect(row("New York")).toContainText("Mon, Dec 21");
    await expect(row("New York")).toContainText("UTC\u22125, 10h 30m behind");
    await expect(row("London")).toContainText("Greenwich Mean Time");
    await expect(row("Tokyo")).toContainText("1:38 PM");
    await expect(row("Mumbai")).toContainText("same time as home");

    const slider = page.getByRole("slider", { name: "Compare another time" });
    await slider.focus();
    for (let i = 0; i < 6; i += 1) await page.keyboard.press("ArrowRight");
    await expect(page.getByText("1h 30m from now")).toBeVisible();
    await expect(row("Tokyo")).toContainText("3:08 PM");
    await page.getByRole("button", { name: "Back to now" }).click();
    await expect(row("Tokyo")).toContainText("1:38 PM");
  });

  test("turns the city ring by dragging", async ({ page }) => {
    await openAt(page, "world");
    const ring = (await page.getByTestId("city-ring").boundingBox())!;
    const cx = ring.x + ring.width / 2;
    const cy = ring.y + ring.height / 2;
    const radius = ring.width / 2 - 24;
    await page.mouse.move(cx, cy - radius);
    await page.mouse.down();
    for (let i = 1; i <= 20; i += 1) {
      const angle = (i / 20) * (Math.PI / 2); // a quarter turn is six hours
      await page.mouse.move(cx + radius * Math.sin(angle), cy - radius * Math.cos(angle));
    }
    await page.mouse.up();
    await expect(page.getByText("6h from now")).toBeVisible();
  });

  test("handles daylight saving by itself", async ({ page }) => {
    await openAt(page, "world", "2026-07-15T12:00:00Z");
    await expect(page.getByText("Eastern Daylight Time")).toBeVisible();
    await expect(page.getByText("British Summer Time")).toBeVisible();
    await expect(page.getByText(/^UTC\u22124, /)).toBeVisible();
  });
});

test("focus moves from work to a break and counts the session", async ({ page }) => {
  const sound = await watchSound(page);
  await openAt(page, "focus");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await jump(page, 25 * MINUTE);
  await expect(page.getByText("Focus session complete")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveAccessibleName(/^Short break, 0[45]:\d\d left$/);
  await expect(page.getByRole("img", { name: "1 of 8 sessions done today" })).toBeVisible();
  await expect.poll(async () => (await sound()).started.length).toBe(1);
  await jump(page, 5 * MINUTE);
  await expect(page.getByRole("timer")).toHaveAccessibleName(/^Focus, 2[45]:\d\d left$/);
  await expect(page.getByText("Session 2 of 4")).toBeVisible();
});

/** A quarter second of a 440 Hz tone as a WAV file. */
function wav(): Buffer {
  const rate = 8_000;
  const samples = rate / 4;
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + samples * 2, 4);
  buffer.write("WAVEfmt ", 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(samples * 2, 40);
  for (let i = 0; i < samples; i += 1) {
    buffer.writeInt16LE(Math.round(Math.sin((i / rate) * 440 * 2 * Math.PI) * 12_000), 44 + i * 2);
  }
  return buffer;
}

test.describe("settings", () => {
  test("are applied at once and kept after a reload", async ({ page }) => {
    await page.goto("/#/settings");
    await page.getByRole("radio", { name: "Light" }).check({ force: true });
    await page.getByRole("button", { name: /^Diver/ }).click();
    await page.getByRole("radio", { name: "24 hour" }).check({ force: true });
    await page.getByRole("group", { name: "Accent color" }).getByRole("button", { name: "Lume" }).click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.getByRole("button", { name: /^Diver/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("radio", { name: "24 hour" })).toBeChecked();
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--accent"))).toBe("#09784e");
  });

  test("accept an uploaded sound, refuse a bad one, and really play it", async ({ page }) => {
    const sound = await watchSound(page);
    await page.goto("/#/settings");
    const upload = page.getByLabel("Upload a sound");
    await upload.setInputFiles({ name: "notes.mp3", mimeType: "audio/mpeg", buffer: Buffer.from("not audio") });
    await expect(page.getByText("That file could not be read as audio.")).toBeVisible();
    await upload.setInputFiles({ name: "Birdsong.wav", mimeType: "audio/wav", buffer: wav() });
    await expect(page.getByText("Added Birdsong")).toBeVisible();

    await page.reload();
    await page.getByRole("combobox", { name: "Default alarm sound" }).selectOption({ label: "Birdsong" });
    await expect.poll(async () => (await sound()).started).toEqual([{ loop: false, seconds: 0.25 }]);
  });

  test("can erase everything", async ({ page }) => {
    await seed(page, { settings: { theme: "light" } });
    await page.goto("/#/settings");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: "Erase", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Erase everything" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page).toHaveURL(/#\/$/);
  });
});
