import { expect, test, type Page } from "@playwright/test";
import { alarm, jump, MINUTE, openAt, seed, watchSound } from "./helpers";

/** Press the time dial at an angle, near its rim. */
async function pressDial(page: Page, degrees: number) {
  const box = (await page.getByTestId("time-dial").boundingBox())!;
  const radians = (degrees * Math.PI) / 180;
  await page.mouse.click(
    box.x + box.width / 2 + Math.sin(radians) * box.width * 0.39,
    box.y + box.height / 2 - Math.cos(radians) * box.height * 0.39,
  );
}

test("set on the dial, kept after a reload, rings, snoozes and ends", async ({ page }) => {
  const sound = await watchSound(page);
  await openAt(page, "alarms");
  await page.getByRole("button", { name: "New alarm" }).click();
  await pressDial(page, 300); // 10
  await pressDial(page, 60); // 10 minutes past
  await page.getByLabel("Name").fill("Tea ceremony");
  await expect(page.getByText("Rings today, in 2m")).toBeVisible();
  await page.getByRole("button", { name: "Save alarm" }).click();

  await page.reload();
  const row = page.getByRole("switch", { name: "10:10 AM alarm, Tea ceremony" });
  await expect(row).toBeChecked();

  await page.getByRole("heading", { name: "Alarms", exact: true }).click(); // unlocks sound
  await jump(page, 100_000);
  const ringing = page.getByRole("alertdialog", { name: "Tea ceremony" });
  await expect(ringing).toBeVisible();
  await expect.poll(async () => (await sound()).started).toEqual([{ loop: true, seconds: 5 }]);
  await expect(page).toHaveTitle("Tea ceremony is ringing");

  await ringing.getByRole("button", { name: "Snooze 9 min" }).click();
  await expect(ringing).toBeHidden();
  expect((await sound()).stopped).toBe(1);
  await expect(page.getByText(/Snoozed until 10:1[89] AM/).first()).toBeVisible();

  await jump(page, 9 * MINUTE);
  await expect(ringing).toBeVisible();
  await ringing.getByRole("button", { name: "Dismiss" }).click();
  await expect(ringing).toBeHidden();
  await expect(row).not.toBeChecked();
  await expect(page.getByRole("heading", { name: "Alarm history" })).toBeVisible();

  await jump(page, 20 * MINUTE);
  await expect(ringing).toBeHidden();
});

test("rings on time without any help", async ({ page }) => {
  await seed(page, { alarms: { alarms: [alarm()], ringing: [], history: [] } });
  await openAt(page, "", "2026-12-22T04:38:57Z");
  await page.mouse.click(700, 5);
  await expect(page.getByRole("alertdialog", { name: "Medicine" })).toBeVisible({ timeout: 6_000 });
  const late = await page.evaluate(() => {
    const [ring] = JSON.parse(localStorage.getItem("chronova:alarms")!).state.ringing;
    return ring.firedAt - ring.scheduledFor;
  });
  expect(late).toBeGreaterThanOrEqual(0);
  expect(late).toBeLessThan(3_000);
});

test("two open tabs make one sound, and either can answer", async ({ page, context }) => {
  const other = await context.newPage();
  const soundA = await watchSound(page);
  const soundB = await watchSound(other);
  await seed(page, { alarms: { alarms: [alarm()], ringing: [], history: [] } });
  await openAt(page, "", "2026-12-22T04:38:52Z");
  await other.goto("/#/timer");
  await page.mouse.click(700, 5);
  await other.mouse.click(700, 5); // used last, so this tab leads

  await expect(page.getByRole("alertdialog")).toBeVisible({ timeout: 12_000 });
  await expect(other.getByRole("alertdialog")).toBeVisible();
  await other.waitForTimeout(400);
  expect((await soundA()).started).toHaveLength(0);
  expect((await soundB()).started).toHaveLength(1);

  await page.getByRole("button", { name: "Dismiss", exact: true }).click();
  await expect(other.getByRole("alertdialog")).toBeHidden();
  await expect.poll(async () => (await soundB()).stopped).toBe(1);
});

test("a repeating alarm keeps its schedule", async ({ page }) => {
  await seed(page, {
    alarms: { alarms: [alarm({ repeat: [1, 2, 3, 4, 5] })], ringing: [], history: [] },
  });
  await openAt(page, "alarms");
  await jump(page, 60_000);
  await page.getByRole("alertdialog").getByRole("button", { name: "Dismiss" }).click();
  await expect(page.getByRole("switch", { name: /10:09 AM alarm/ })).toBeChecked();
  await expect(page.getByRole("img", { name: /next alarm 10:09 am, in 24h/i })).toBeVisible();
});

test("says so when an alarm was missed while the app was closed", async ({ page }) => {
  const nine = Date.parse("2026-12-22T03:30:00Z");
  await seed(page, {
    alarms: { alarms: [alarm({ hour: 9, minute: 0, nextAt: nine })], ringing: [], history: [] },
  });
  await openAt(page, "alarms");
  await expect(page.getByText("Missed 9:00 AM alarm, Medicine")).toBeVisible();
  await expect(page.getByRole("alertdialog")).toBeHidden();
});

test("sends a notification with actions when the page is not in front", async ({ page, context }) => {
  await context.grantPermissions(["notifications"]);
  await page.addInitScript(() => {
    document.hasFocus = () => false;
    Object.defineProperty(Notification, "permission", { configurable: true, get: () => "granted" });
    Object.assign(window, { shown: [] });
    const { showNotification } = ServiceWorkerRegistration.prototype;
    ServiceWorkerRegistration.prototype.showNotification = function (title, options) {
      (window as unknown as { shown: unknown[] }).shown.push({ title, ...options });
      return showNotification.call(this, title, options);
    };
  });
  await seed(page, { alarms: { alarms: [alarm()], ringing: [], history: [] } });
  await openAt(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.waitForTimeout(300);
  await jump(page, 60_000);
  await expect(page.getByRole("alertdialog")).toBeVisible();
  const shown = await page.evaluate(() => (window as unknown as { shown: unknown[] }).shown);
  expect(shown).toEqual([
    expect.objectContaining({
      title: "Medicine",
      requireInteraction: true,
      actions: [
        { action: "snooze", title: "Snooze 9 min" },
        { action: "dismiss", title: "Dismiss" },
      ],
    }),
  ]);
});
