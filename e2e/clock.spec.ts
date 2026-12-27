import { expect, test } from "@playwright/test";
import { collectErrors, openAt, PAGES, seed } from "./helpers";

const readHands = () => {
  const angle = (kind: string) => {
    const hand = document.querySelector(`.dial-hands > [data-hand="${kind}"]`)!;
    const m = new DOMMatrix(getComputedStyle(hand).transform);
    return ((Math.atan2(m.b, m.a) * 180) / Math.PI + 360) % 360;
  };
  return { now: Date.now(), hour: angle("hour"), minute: angle("minute"), second: angle("second") };
};

const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

test("hands and digits agree with the system clock", async ({ page }) => {
  await openAt(page);
  await page.waitForTimeout(1_600); // let the opening sweep finish
  const hands = await page.evaluate(readHands);
  const local = hands.now + 330 * 60_000;
  const seconds = (local / 1_000) % 60;
  const minutes = (local / 60_000) % 60;
  const hours = (local / 3_600_000) % 12;
  expect(apart(hands.second, seconds * 6)).toBeLessThan(1.5);
  expect(apart(hands.minute, minutes * 6)).toBeLessThan(0.1);
  expect(apart(hands.hour, hours * 30)).toBeLessThan(0.1);

  await expect(page.locator("main time")).toContainText(/^10:08:2\d\s*AM$/);
  await expect(page.getByText("Tuesday, December 22, 2026")).toBeVisible();
  await expect(page.getByText("India Standard Time, UTC+5:30")).toBeVisible();
});

test("the second hand sweeps without stepping", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(1_600);
  const angles = await page.evaluate(async () => {
    const hand = document.querySelector<HTMLElement>('.dial-hands > [data-hand="second"]')!;
    const seen: number[] = [];
    for (let i = 0; i < 30; i += 1) {
      await new Promise(requestAnimationFrame);
      seen.push(Number.parseFloat(hand.style.transform.replace("rotate(", "")));
    }
    return seen;
  });
  expect(new Set(angles).size).toBeGreaterThan(24);
});

test("follows a chosen time zone", async ({ page }) => {
  await seed(page, { settings: { timeZone: "America/New_York", hourFormat: "24" } });
  await openAt(page);
  await expect(page.locator("main time")).toContainText(/^23:38:2\d$/);
  await expect(page.getByText("Monday, December 21, 2026")).toBeVisible();
});

test("turning the bezel starts a timer", async ({ page }) => {
  await openAt(page);
  const grip = (await page.getByTestId("bezel-grip").boundingBox())!;
  const dial = (await page.getByRole("slider", { name: "Bezel timer" }).boundingBox())!;
  const cx = dial.x + dial.width / 2;
  const cy = dial.y + dial.height / 2;
  const x = grip.x + grip.width / 2;
  const y = grip.y + grip.height / 2;
  const radius = Math.hypot(x - cx, y - cy);
  const from = Math.atan2(y - cy, x - cx);
  await page.mouse.move(x, y);
  await page.mouse.down();
  // 20 minutes is a third of a turn.
  for (let i = 1; i <= 40; i += 1) {
    const angle = from + (i / 40) * ((2 * Math.PI) / 3);
    await page.mouse.move(cx + radius * Math.cos(angle), cy + radius * Math.sin(angle));
  }
  await page.mouse.up();
  await expect(page.getByText("20 min", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause timer" })).toBeVisible();
  await expect(page.getByText(/^(20:00|19:5\d)$/)).toBeVisible();
});

test("full screen and the always-on display", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Full screen clock" }).click();
  const stage = page.getByRole("region", { name: "Full screen clock" });
  await expect(stage).toBeVisible();
  expect(await page.evaluate(() => document.fullscreenElement !== null)).toBe(true);

  await stage.getByRole("button", { name: "Always-on display" }).click();
  await expect(stage).toHaveAttribute("data-ambient", "true");
  await page.mouse.move(200, 300);
  await page.mouse.move(240, 340);
  await expect(stage).toHaveAttribute("data-ambient", "true");
  await page.mouse.click(240, 500);
  await expect(stage).toHaveAttribute("data-ambient", "false");

  await stage.getByRole("button", { name: "Exit full screen" }).click();
  await expect(stage).toBeHidden();
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
});

test("no page logs an error", async ({ page }) => {
  const errors = collectErrors(page);
  for (const path of PAGES) {
    await page.goto(`/#/${path}`);
    await page.waitForTimeout(500);
  }
  expect(errors).toEqual([]);
});

test("opens offline after the first visit", async ({ page, context }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.waitForTimeout(500);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("img", { name: /analog clock showing/i })).toBeVisible();
});
