import { expect, type Page } from "@playwright/test";

export const PASSWORD = "qasar-demo-2026";

export async function login(page: Page, email: string) {
  await page.goto("/admin/login");
  await page.fill("#email", email);
  await page.fill("#password", PASSWORD);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => !u.pathname.includes("/login"));
}

export const uniqueName = (prefix: string) => `${prefix} ${Date.now().toString(36).slice(-5)}`;
export const randomPhone = () => `9${Math.floor(100000000 + Math.random() * 899999999)}`;

/** Click the primary forward button in the flow (avoids the Next.js dev-tools button). */
export async function next(page: Page) {
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

export async function expectStep(page: Page, heading: string | RegExp) {
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
}
