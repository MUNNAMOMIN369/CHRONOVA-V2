import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { alarm, PAGES, seed } from "./helpers";

const WIDTHS = [
  [320, 640],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
] as const;

test("nothing spills sideways and every dial stays a circle", async ({ page }) => {
  await page.goto("/");
  const problems: string[] = [];
  for (const [width, height] of WIDTHS) {
    await page.setViewportSize({ width, height });
    for (const path of PAGES) {
      await page.goto(`/#/${path}`);
      await page.waitForTimeout(260);
      const { overflow, dials } = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        dials: [...document.querySelectorAll("main .dial")].map((dial) => {
          const box = dial.getBoundingClientRect();
          return Math.abs(box.width - box.height);
        }),
      }));
      if (overflow > 0) problems.push(`${width}px /${path} overflows by ${overflow}px`);
      if (dials.some((difference) => difference > 0.6)) problems.push(`${width}px /${path} has an oval dial`);
      if (dials.length === 0) problems.push(`${width}px /${path} has no dial`);
    }
  }
  expect(problems).toEqual([]);
});

test("the right navigation shows for the screen", async ({ page, isMobile }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" }).filter({ visible: true });
  await expect(nav).toHaveCount(1);
  await expect(nav.getByRole("link", { name: "Settings" })).toHaveCount(isMobile ? 0 : 1);
  await nav.getByRole("link", { name: "World Clock" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "World clock" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "World Clock" })).toHaveAttribute("aria-current", "page");
});

for (const theme of ["dark", "light"] as const) {
  test(`passes accessibility checks in ${theme} mode`, async ({ page }) => {
    test.setTimeout(90_000);
    await seed(page, {
      settings: { theme, motion: "reduced" },
      alarms: { alarms: [alarm({ repeat: [1, 3] }), alarm({ id: "off", hour: 22, enabled: false, nextAt: null })], ringing: [], history: [] },
    });
    const found: string[] = [];
    for (const path of PAGES) {
      await page.goto(`/#/${path}`);
      await page.waitForTimeout(350);
      const { violations } = await new AxeBuilder({ page }).analyze();
      for (const { id, nodes } of violations) {
        found.push(`/${path} ${id}: ${nodes.map((node) => `${node.target} ${node.any[0]?.message ?? ""}`).join(" | ").slice(0, 400)}`);
      }
    }
    await page.goto("/#/alarms");
    await page.getByRole("button", { name: "New alarm" }).click();
    await page.waitForTimeout(350);
    const { violations } = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
    for (const { id, nodes } of violations) found.push(`editor ${id}: ${nodes.map((node) => node.target).join(" | ")}`);
    expect(found).toEqual([]);
  });
}
