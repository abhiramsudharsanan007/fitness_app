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

test("check-in saves mood and water in one go", async ({ page }) => {
  await startDemo(page);
  const water = page.getByRole("button", { name: /^Water: / });
  const before = await water.getAttribute("aria-label");
  await page.getByRole("button", { name: "Quick add" }).first().click();
  await page.getByRole("button", { name: "Log check-in" }).click();
  // The sheet's faces come after the Mood tile's on the page.
  await page.getByRole("radio", { name: "Good" }).last().click();
  await page.getByRole("button", { name: "+250 ml" }).click();
  await page.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Feeling good today")).toBeVisible();
  await expect(water).not.toHaveAttribute("aria-label", before ?? "");
});

test("Progress switches between Trends and Body, and /body still works", async ({ page }) => {
  await startDemo(page);
  await page.goto("/body");
  await expect(page).toHaveURL(/\/trends\?view=body/);
  await expect(page.getByRole("button", { name: "Log weight" })).toBeVisible();
  await page.getByRole("tab", { name: "Trends" }).click();
  await expect(page.getByText(/^Last 7 days, compared/)).toBeVisible();
});

test("search shows recent foods before typing, one tap logs one", async ({ page }) => {
  await startDemo(page);
  await page.goto("/food");
  await page.getByRole("tab", { name: "Search" }).click();
  await expect(page.getByText("Recent foods")).toBeVisible();
  await page.getByRole("button", { name: /^Log .* kcal again$/ }).first().click();
  await expect(page.getByText(/ added to (breakfast|lunch|dinner|snack)\.$/)).toBeVisible();
});

test("the lifting coach sets today's target, with plates for the bar", async ({ page }) => {
  await startDemo(page);
  await page.goto("/train");
  await page.getByRole("button", { name: /Bench press/ }).first().click();
  await page.getByRole("button", { name: "Repeat this workout" }).click();
  await expect(page.getByText(/^Today: /).first()).toBeVisible();
  await expect(page.getByText(/^Last time: /).first()).toBeVisible();
  await expect(page.getByText(/each side \(20 kg bar\)$/).first()).toBeVisible();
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
    ["/trends", "Progress"],
    ["/body", "Progress"],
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
