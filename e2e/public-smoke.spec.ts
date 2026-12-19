import { test, expect } from "@playwright/test";

/**
 * Smoke test of the public pages people land on from ads and links. Needs no
 * database: it checks the pages render, the lead form validates, and the
 * legal pages carry what an Indian consumer site must show.
 *
 * Run against a deployment with: PLAYWRIGHT_BASE_URL=https://your-domain npx playwright test e2e/public-smoke.spec.ts
 */
const PAGES = ["/", "/quote-check", "/platter", "/us", "/privacy", "/terms", "/refunds"];

for (const path of PAGES) {
  test(`${path} loads without errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const res = await page.goto(path);
    expect(res?.status()).toBeLessThan(400);
    await expect(page.locator("main")).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("quote-check page shows the offer and the form", async ({ page }) => {
  await page.goto("/quote-check?utm_source=instagram&utm_campaign=pilot");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("quote checked");
  await expect(page.getByText(/₹\s?[\d,]+/).first()).toBeVisible();
  await page.getByRole("link", { name: "Check my quote" }).click();
  await expect(page.getByRole("button", { name: "Book my quote check" })).toBeVisible();
  // The browser's own validation stops an empty form from being sent.
  await page.getByRole("button", { name: "Book my quote check" }).click();
  await expect(page.getByText("Got it. Thank you.")).toHaveCount(0);
});

test("privacy page names a grievance contact and how to delete data", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByText("Grievance officer:")).toBeVisible();
  await expect(page.getByText("Delete my data", { exact: false })).toBeVisible();
});
