import { expect, Page, test } from "@playwright/test";

/** Open the app fresh and enter the demo with sample data. */
async function startDemo(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore with sample data" }).click();
  await expect(page.getByRole("heading", { name: /Alex/ })).toBeVisible();
}

test("sign-in screen shows the brand and the way in", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Zenith").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Forgot password?" })).toBeVisible();
});

test("demo opens on Today with rings and tiles", async ({ page }) => {
  await startDemo(page);
  await expect(page.getByRole("img", { name: /Today’s rings/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Steps:/ })).toBeVisible();
});

test("mood check-in toggles", async ({ page }) => {
  await startDemo(page);
  const great = page.getByRole("radio", { name: "Great" });
  await great.click();
  await expect(page.getByText("Feeling great today")).toBeVisible();
  await great.click();
  await expect(page.getByText("How are you feeling today?")).toBeVisible();
});

test("sleep from bed and wake times", async ({ page }) => {
  await startDemo(page);
  await page.goto("/metric/sleep");
  await page.getByRole("button", { name: /^Today, .* Edit$/ }).click();
  await page.getByPlaceholder("23:15").fill("2340");
  await page.getByPlaceholder("06:45").fill("6:55");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("button", { name: "Today, 7.3 h. Edit" })).toBeVisible();
});

test("every tab opens", async ({ page }) => {
  await startDemo(page);
  for (const [path, title] of [
    ["/train", "Train"],
    ["/food", "Eat"],
    ["/trends", "Trends"],
    ["/body", "Body"],
    ["/coach", "Coach"],
  ] as const) {
    await page.goto(path);
    await expect(page).toHaveTitle(new RegExp(`^${title}`));
    await expect(page.getByText("Something went wrong")).toHaveCount(0);
  }
});

test("privacy page is public", async ({ page }) => {
  await page.goto("/legal");
  await expect(page.getByText("What we keep")).toBeVisible();
});
