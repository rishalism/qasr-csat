import { expect, test, type Page } from "@playwright/test";
import { login, randomPhone, uniqueName } from "./helpers";

const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";

async function submitLowRating(page: Page, token: string, name: string) {
  await page.goto(`/r/${token}`);
  await page.getByRole("button", { name: "Let's go" }).click();
  await page.getByRole("radio", { name: "1 star", exact: true }).click();
  await page.getByRole("radio", { name: /Not for me/ }).click();
  await page.getByRole("button", { name: "Skip" }).click();
  await page.getByRole("button", { name: /Too pricey/ }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("radio", { name: /No/ }).click();
  await page.getByRole("button", { name: "Skip" }).click();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Mobile number").fill(randomPhone());
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /We are really sorry/ })).toBeVisible();
}

test("1 star at Kochi emails the Kochi manager, who picks it up from Alerts", async ({ page, request }) => {
  // One word: alert emails carry only the customer's first name (data minimisation).
  const name = uniqueName("Alerted").replace(" ", "");
  await submitLowRating(page, "kochi-counter", name);

  await expect
    .poll(
      async () => {
        const res = await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:kochi@qasarlaban.test subject:"Qasr Laban Kochi"`)}`);
        const body = await res.json();
        return (body.messages ?? []).some((m: { Snippet: string }) => m.Snippet.includes(name));
      },
      { timeout: 15_000 },
    )
    .toBe(true);

  await page.context().clearCookies();
  await login(page, "kochi@qasarlaban.test");
  await page.goto("/admin/alerts");
  const item = page.getByRole("listitem").filter({ hasText: name });
  await expect(item).toContainText("Emailed");
  await item.getByRole("button", { name: /on it/ }).click();
  await expect(page.getByRole("region", { name: "In progress" }).getByText(name)).toBeVisible();
});

test("super admin adds an outlet manager who only sees their outlet", async ({ page, browser }) => {
  const id = Date.now().toString(36);
  const email = `mlp-${id}@qasarlaban.test`;
  const fullName = `Haritha Mohan ${id}`;
  await login(page, "owner@qasarlaban.test");
  await page.goto("/admin/team");
  await page.getByRole("button", { name: "Add team member" }).click();
  await page.getByLabel("Full name").fill(fullName);
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Role").selectOption("outlet_manager");
  await page.getByLabel("Qasr Laban Malappuram").check();
  await page.getByRole("button", { name: "Create account" }).click();
  const pw = (await page.getByText(/qasar-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}/).textContent())!.trim();

  const ctx = await browser.newContext();
  const p2 = await ctx.newPage();
  await p2.goto("/admin/login");
  await p2.fill("#email", email);
  await p2.fill("#password", pw);
  await p2.click("button[type=submit]");
  await p2.waitForURL((u) => !u.pathname.includes("/login"));
  await p2.goto("/admin/outlets");
  await expect(p2.getByText("Qasr Laban Malappuram")).toBeVisible();
  await expect(p2.getByText("Qasr Laban Kochi")).toHaveCount(0);

  // change the temporary password
  await p2.goto("/admin/account");
  await p2.getByLabel("Current password").fill(pw);
  await p2.getByLabel("New password", { exact: true }).fill("haritha-secret-2026");
  await p2.getByLabel("Confirm new password").fill("haritha-secret-2026");
  await p2.getByRole("button", { name: "Change password" }).click();
  await expect(p2.getByText("Password changed")).toBeVisible();
  await ctx.close();

  // remove access
  await page.reload({ waitUntil: "networkidle" });
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: `Remove ${fullName}` }).click();
  await expect(page.getByText("no longer has access")).toBeVisible();
  await expect(page.getByText(email)).toHaveCount(0);
});

test("reports download as CSV and Excel; customer export is Super Admin only", async ({ page }) => {
  await login(page, "owner@qasarlaban.test");
  for (const kind of ["outlets", "monthly", "products", "reviews", "customers"]) {
    const csv = await page.request.get(`/api/export/${kind}?range=90d&format=csv`);
    expect(csv.status(), kind).toBe(200);
    expect(csv.headers()["content-type"]).toContain("text/csv");
    expect((await csv.text()).split("\r\n").length).toBeGreaterThan(2);
    const xlsx = await page.request.get(`/api/export/${kind}?range=90d&format=xlsx`);
    expect(xlsx.status(), kind).toBe(200);
    const bytes = await xlsx.body();
    expect(bytes.subarray(0, 2).toString()).toBe("PK"); // zip container
  }
  const reviews = await (await page.request.get(`/api/export/reviews?range=7d&format=csv`)).text();
  expect(reviews.split("\r\n")[0]).toContain("Submitted,Outlet,Placement,Customer,Mobile,Rating");

  await page.context().clearCookies();
  await login(page, "ops@qasarlaban.test");
  expect((await page.request.get(`/api/export/customers?format=csv`)).status()).toBe(403);
  expect((await page.request.get(`/api/export/outlets?format=csv`)).status()).toBe(200);
  await page.context().clearCookies();
  expect((await page.request.get(`/api/export/outlets?format=csv`, { maxRedirects: 0 })).status()).not.toBe(200);
});

test("customers are searchable with full feedback history", async ({ page }) => {
  await login(page, "owner@qasarlaban.test");
  await page.goto("/admin/customers?q=Alerted");
  const row = page.getByRole("row").filter({ hasText: "Alerted" }).first();
  await expect(row).toContainText("Kochi");
  await row.getByRole("link").click();
  await expect(page.getByRole("heading", { name: "Feedback history" })).toBeVisible();
  await expect(page.getByText("Too pricey").or(page.getByText("Price")).first()).toBeVisible();
});

test("insights page renders complaint topics", async ({ page }) => {
  await login(page, "ops@qasarlaban.test");
  await page.goto("/admin/insights");
  await expect(page.getByRole("heading", { name: "Top complaints" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Complaint trend" })).toBeVisible();
});
