import { expect, test } from "@playwright/test";
import { PASSWORD, passMfa, resetMfa } from "./helpers";

test("a manager must set up two-factor sign-in before seeing any data", async ({ page }) => {
  await resetMfa("ops@qasarlaban.test");
  await page.goto("/admin/login");
  await page.fill("#email", "ops@qasarlaban.test");
  await page.fill("#password", PASSWORD);
  await page.click("button[type=submit]");

  await expect(page.getByRole("heading", { name: "Protect your account" })).toBeVisible();
  await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible();

  // Skipping the step is not possible: console pages and exports bounce back.
  await page.goto("/admin/customers");
  await expect(page).toHaveURL(/\/admin\/mfa/);
  const res = await page.request.get("/api/export/reviews?format=csv&range=30d", { maxRedirects: 0 });
  expect([302, 303, 307, 401, 403]).toContain(res.status());

  await passMfa(page, "ops@qasarlaban.test");
  await expect(page.getByRole("navigation", { name: "Main" }).first()).toBeVisible();

  // Next sign-in asks for a code instead of setting up again.
  await page.context().clearCookies();
  await page.goto("/admin/login");
  await page.fill("#email", "ops@qasarlaban.test");
  await page.fill("#password", PASSWORD);
  await page.click("button[type=submit]");
  await expect(page.getByRole("heading", { name: "Enter your code" })).toBeVisible();
  await page.locator("#mfa-code").fill("000000");
  await expect(page.getByRole("alert").filter({ hasText: "did not work" })).toBeVisible();
});
