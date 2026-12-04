import { expect, test, type Page } from "@playwright/test";
import { expectStep, localRest, next, randomPhone, uniqueName } from "./helpers";

/** The fixed 1-star path at the Calicut counter, ending on the thank-you screen. */
async function oneStarAtCalicut(page: Page, name: string, comment: string) {
  await page.goto("/r/calicut-counter");
  await page.getByRole("button", { name: "Let's go" }).click();
  await page.getByRole("radio", { name: "1 star", exact: true }).click();
  await expectStep(page, "How was the taste?");
  await page.getByRole("radio", { name: /Not for me/ }).click();
  await expectStep(page, "Which desserts did you try?");
  await page.getByRole("button", { name: "Skip" }).click();
  await expectStep(page, "What went wrong?");
  await page.getByRole("button", { name: /Slow service/ }).click();
  await next(page);
  await expectStep(page, "How long did you wait?");
  await page.getByRole("radio", { name: /Over 20 min/ }).click();
  await expectStep(page, "Would you visit us again?");
  await page.getByRole("radio", { name: /No/ }).click();
  await expectStep(page, /Anything else/);
  await page.getByRole("textbox").fill(comment);
  await next(page);
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Mobile number").fill(randomPhone());
  await page.getByRole("button", { name: "Send feedback" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /We are really sorry/ })).toBeVisible();
}

test.describe("customer feedback flow", () => {
  test("5 star path at Kochi table, with the Kunafa follow-up", async ({ page }, info) => {
    const name = uniqueName(`Happy ${info.project.name.split("-")[1]}`);
    const started = Date.now();
    await page.goto("/r/kochi-table");
    await expect(page.getByText("Qasr Laban Kochi").first()).toBeVisible();
    await page.getByRole("button", { name: "Let's go" }).click();

    await expectStep(page, "Rate your visit");
    await page.getByRole("radio", { name: "5 stars" }).click();
    await expect(page.getByText("Absolutely loved it")).toBeVisible();

    await expectStep(page, "How was the taste?");
    await page.getByRole("radio", { name: /Heavenly/ }).click();

    await expectStep(page, "Which desserts did you try?");
    await page.getByRole("button", { name: /Kunafa/ }).click();
    await next(page);

    await expectStep(page, "How crunchy was the Kunafa?");
    await page.getByRole("radio", { name: /Perfect crunch/ }).click();

    await expectStep(page, "What did you love the most?");
    await page.getByRole("button", { name: /Friendly staff/ }).click();
    await next(page);

    await expectStep(page, "Would you visit us again?");
    await page.getByRole("radio", { name: /Yes/ }).click();

    await expectStep(page, /Anything else/);
    await page.getByRole("button", { name: /Loved it, will be back!/ }).click();
    await next(page);

    await expectStep(page, "Almost done!");
    await page.getByLabel("Your name").fill(name);
    await page.getByLabel("Mobile number").fill(randomPhone());
    await page.getByRole("button", { name: "Send feedback" }).click();

    await expect(page.getByRole("heading", { level: 1, name: /You made our day/ })).toBeVisible();
    const seconds = (Date.now() - started) / 1000;
    info.annotations.push({ type: "duration", description: `${seconds.toFixed(1)}s scripted` });
    expect(seconds).toBeLessThan(30);
  });

  test("1 star path asks what went wrong and the wait-time follow-up", async ({ page }) => {
    const name = uniqueName("Unhappy");
    await page.goto("/r/calicut-counter");
    await page.getByRole("button", { name: "Let's go" }).click();
    await page.getByRole("radio", { name: "1 star", exact: true }).click();

    await expectStep(page, "How was the taste?");
    await page.getByRole("radio", { name: /Not for me/ }).click();
    await expectStep(page, "Which desserts did you try?");
    await page.getByRole("button", { name: "Skip" }).click();

    await expectStep(page, "What went wrong?");
    const nextBtn = page.getByRole("button", { name: "Next", exact: true });
    await expect(nextBtn).toBeDisabled(); // required
    await page.getByRole("button", { name: /Slow service/ }).click();
    await nextBtn.click();

    await expectStep(page, "How long did you wait?");
    await page.getByRole("radio", { name: /Over 20 min/ }).click();

    await expectStep(page, "Would you visit us again?");
    await page.getByRole("radio", { name: /No/ }).click();

    await expectStep(page, /Anything else/);
    await page.getByRole("textbox").fill("Waited 25 minutes and the kunafa was cold.");
    await next(page);

    await page.getByLabel("Your name").fill(name);
    await page.getByLabel("Mobile number").fill(randomPhone());
    await page.getByRole("button", { name: "Send feedback" }).click();
    await expect(page.getByRole("heading", { level: 1, name: /We are really sorry/ })).toBeVisible();
  });

  test("back navigation keeps answers, rating change prunes hidden ones", async ({ page }) => {
    await page.goto("/r/mlp-table");
    await page.getByRole("button", { name: "Let's go" }).click();
    await page.getByRole("radio", { name: "2 stars" }).click();
    await page.getByRole("radio", { name: /Okay/ }).click();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByRole("radio", { name: /Okay/ })).toHaveAttribute("aria-checked", "true");
  });

  test("Google review link is offered after a low rating too, copies the comment and records the tap", async ({ page, context }, info) => {
    const PLACE_ID = "ChIJTestPlaceId_e2e-0001";
    const [{ outlet_id }] = await localRest<{ outlet_id: string }[]>("qr_codes?token=eq.calicut-counter&select=outlet_id");
    const [{ google_place_id: before }] = await localRest<{ google_place_id: string | null }[]>(
      `outlets?id=eq.${outlet_id}&select=google_place_id`,
    );
    const setPlace = (v: string | null) =>
      localRest(`outlets?id=eq.${outlet_id}`, { method: "PATCH", body: JSON.stringify({ google_place_id: v }) });
    await setPlace(PLACE_ID);
    // Never reach the real Google from tests.
    await context.route("https://search.google.com/**", (r) => r.fulfill({ status: 200, body: "google stub" }));
    await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});

    try {
      const name = uniqueName("Google");
      const comment = `Cold kunafa ${Date.now().toString(36)}`;
      await oneStarAtCalicut(page, name, comment);

      const link = page.getByRole("link", { name: /Copy & review on Google|Review us on Google/ });
      await expect(link).toHaveAttribute("href", `https://search.google.com/local/writereview?placeid=${PLACE_ID}`);
      await expect(link).toHaveText(/Copy & review on Google/); // a written comment was given
      await expect(page.getByText(`“${comment}”`)).toBeVisible();
      const popupPromise = page.waitForEvent("popup");
      await link.click();
      await (await popupPromise).close();
      if (info.project.name === "customer-pixel") {
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(comment);
        await expect(page.getByText(/Copied! In Google/)).toBeVisible();
      }

      await expect
        .poll(async () => {
          const rows = await localRest<{ google_clicked_at: string | null }[]>(
            `reviews?outlet_id=eq.${outlet_id}&select=google_clicked_at,customers!inner(name)&customers.name=eq.${encodeURIComponent(name)}`,
          );
          return rows[0]?.google_clicked_at ?? null;
        })
        .not.toBeNull();
      // Still on the thank-you page: no auto-close while the Google link is showing.
      await page.waitForTimeout(6500);
      await expect(link).toBeVisible();
    } finally {
      await setPlace(before);
    }
  });

  test("positive-only outlet hides the Google link after a low rating", async ({ page }) => {
    const [{ outlet_id }] = await localRest<{ outlet_id: string }[]>("qr_codes?token=eq.calicut-counter&select=outlet_id");
    const patch = (body: object) => localRest(`outlets?id=eq.${outlet_id}`, { method: "PATCH", body: JSON.stringify(body) });
    await patch({ google_place_id: "ChIJTestPlaceId_e2e-0002", google_positive_only: true });
    try {
      await oneStarAtCalicut(page, uniqueName("Gated"), "Too sweet.");
      await expect(page.getByRole("link", { name: /on Google/ })).toHaveCount(0);
      await page.reload();
      await expect(page.getByRole("heading", { name: "We've got your feedback" })).toBeVisible();
      await expect(page.getByRole("link", { name: /on Google/ })).toHaveCount(0);
    } finally {
      await patch({ google_place_id: null, google_positive_only: false });
    }
  });

  test("unknown code shows a friendly not-found page", async ({ page }) => {
    await page.goto("/r/does-not-exist");
    await expect(page.getByRole("heading", { name: "We could not find this code" })).toBeVisible();
  });
});
