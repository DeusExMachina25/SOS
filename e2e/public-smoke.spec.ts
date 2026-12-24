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

test("the home story ends on a way to an expert", async ({ page }) => {
  await page.goto("/");
  // Reaching the link by keyboard scrolls the story to it.
  await page.getByRole("link", { name: "Find Your Expert" }).focus();
  await expect(page.locator(".act[data-on]")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/platter$/);
});

test("the platter serves the field you pick, and booking leads to sign-in", async ({ page }) => {
  await page.goto("/platter");
  await page.locator("#collective").scrollIntoViewIfNeeded();
  const tab = page.getByRole("group", { name: "Choose a field" }).getByRole("button", { name: "Travel" });
  await tab.click();
  await expect(tab).toHaveAttribute("aria-pressed", "true");
  await page.locator(".who[data-on]").getByRole("button", { name: /Book a session/ }).click();
  await expect(page).toHaveURL(/\/login/);
});

test("nothing public promises held payments", async ({ page }) => {
  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    expect(await page.locator("main").textContent()).not.toMatch(/escrow|razorpay/i);
  }
});

test("a made-up article address is a 404", async ({ page }) => {
  expect((await page.goto("/editorial/not-a-real-article"))?.status()).toBe(404);
});

test("the home story and the menu lead to the sketch tool, and it draws", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /Sketch your space/ }).focus();
  await expect(page.locator(".side-r[data-on]", { hasText: "How a Session Works" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/sketch$/);
  await expect(page.getByRole("img", { name: /Floorplan/ })).toBeVisible();
});

test("the menu offers the dashboard only to someone signed in", async ({ page, context }) => {
  await page.goto("/sketch");
  const nav = page.getByRole("navigation").first();
  await expect(nav.getByRole("link", { name: "Login" })).toBeVisible();
  await context.addCookies([{ name: "sb-test-auth-token", value: "x", url: page.url() }]);
  await page.reload();
  await expect(nav.getByRole("link", { name: "Dashboard" })).toBeVisible();
});
