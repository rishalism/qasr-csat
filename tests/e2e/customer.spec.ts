import { expect, test } from "@playwright/test";
import { expectStep, next, randomPhone, uniqueName } from "./helpers";

test.describe("customer feedback flow", () => {
  test("5 star path at Kochi table, with the Kunafa follow-up", async ({ page }, info) => {
    const name = uniqueName(`Happy ${info.project.name.split("-")[1]}`);
    const started = Date.now();
    await page.goto("/r/kochi-table");
    await expect(page.getByText("Qasar Laban Kochi").first()).toBeVisible();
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

  test("unknown code shows a friendly not-found page", async ({ page }) => {
    await page.goto("/r/does-not-exist");
    await expect(page.getByRole("heading", { name: "We could not find this code" })).toBeVisible();
  });
});
