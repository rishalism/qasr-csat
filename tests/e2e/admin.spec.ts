import { expect, test } from "@playwright/test";
import { login } from "./helpers";

test("owner sees the latest submissions with outlet and placement", async ({ page }) => {
  await login(page, "owner@qasarlaban.test");
  await page.goto("/admin/reviews?q=Unhappy&range=7d");
  const row = page.getByRole("row").filter({ hasText: "Unhappy" }).first();
  await expect(row).toBeVisible();
  await expect(row).toContainText("Calicut");
  await expect(row).toContainText("Billing counter");
  await expect(row).toContainText(/negative/i);

  await page.goto("/admin/reviews?q=Happy&range=7d&rating=5");
  const happy = page.getByRole("row").filter({ hasText: "Happy" }).first();
  await expect(happy).toContainText("Kochi");
  await expect(happy).toContainText("Table");
  await happy.getByRole("link").click();
  await expect(page.getByText("How crunchy was the Kunafa?")).toBeVisible();
  await expect(page.getByText("Perfect crunch")).toBeVisible();
});

test("1 star review surfaces under needs attention and can be resolved", async ({ page }) => {
  await login(page, "owner@qasarlaban.test");
  await page.goto("/admin?outlet=0a1e0000-0000-4000-8000-000000000002&range=7d");
  const item = page.getByRole("link").filter({ hasText: "Unhappy" }).first();
  await expect(item).toBeVisible();
  await item.click();
  await page.getByLabel("Internal note").fill("Called and offered a fresh kunafa.");
  await page.getByRole("button", { name: "Log contact" }).click();
  await expect(page.getByText("contacted the customer").last()).toBeVisible();
  await page.getByRole("radio", { name: "Resolved" }).click();
  await expect(page.getByRole("radio", { name: "Resolved" })).toHaveAttribute("aria-checked", "true");
});

test("outlet manager only sees their outlet", async ({ page }) => {
  await login(page, "kochi@qasarlaban.test");
  await page.goto("/admin/outlets");
  await expect(page.getByText("Qasr Laban Kochi")).toBeVisible();
  await expect(page.getByText("Qasr Laban Calicut")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Questions" })).toHaveCount(0);
  await page.goto("/admin/reviews?range=90d");
  await expect(page.getByRole("row").filter({ hasText: "Malappuram" })).toHaveCount(0);
});

test("QR downloads work in all three formats", async ({ page, request }) => {
  await login(page, "owner@qasarlaban.test");
  await page.goto("/admin/qr");
  for (const fmt of ["png", "svg", "pdf"]) {
    const href = await page.getByRole("link", { name: new RegExp(`Download ${fmt}`, "i") }).first().getAttribute("href");
    const res = await page.request.get(href!);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain(fmt === "svg" ? "svg" : fmt);
  }
  void request;
});

test("signed-out users are sent to login", async ({ page }) => {
  await page.goto("/admin/reviews");
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fadmin%2Freviews/);
});

test("super admin turns on Google reviews by pasting a Google link", async ({ page }) => {
  const outlet = "0a1e0000-0000-4000-8000-000000000002";
  const id = "ChIJAdminPasteTest_0001";
  await login(page, "owner@qasarlaban.test");
  await page.goto(`/admin/outlets/${outlet}`);

  try {
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("Google Place ID").fill("not a place id");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText(/does not look like a Google Place ID/)).toBeVisible();

    await page.getByLabel("Google Place ID").fill(`https://search.google.com/local/writereview?placeid=${id}`);
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Outlet updated")).toBeVisible();
    await expect(page.getByRole("link", { name: /Test the Google link/ })).toHaveAttribute(
      "href",
      `https://search.google.com/local/writereview?placeid=${id}`,
    );
    // Stored as the bare ID.
    await page.getByRole("button", { name: "Edit" }).click();
    await expect(page.getByLabel("Google Place ID")).toHaveValue(id);

    // Positive reviews only.
    await page.getByRole("switch", { name: /only to 4 and 5 star guests/ }).click();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("4-5★ only")).toBeVisible();
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByRole("switch", { name: /only to 4 and 5 star guests/ }).click();
  } finally {
    if (!(await page.getByLabel("Google Place ID").isVisible())) await page.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("Google Place ID").fill("");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText(/Add the outlet's Google Place ID/)).toBeVisible();
  }
});
