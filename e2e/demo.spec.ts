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
  await expect(page.getByRole("button", { name: /^Weight:/ })).toBeVisible();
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
  await page.getByRole("tab", { name: "History", exact: true }).click();
  await page.getByRole("button", { name: /Bench press/ }).first().click();
  await page.getByRole("button", { name: "Repeat this workout" }).click();
  await expect(page.getByText(/^Today: /).first()).toBeVisible();
  await expect(page.getByText("Last time", { exact: true }).first()).toBeVisible();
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

test("Progress → Health shows readiness, vitals and medicines, and the doctor report opens", async ({ page }) => {
  await startDemo(page);
  await page.goto("/trends?view=health");
  await expect(page.getByText("Readiness").first()).toBeVisible();
  await expect(page.getByText("Vitamin D3").first()).toBeVisible();
  await expect(page.getByText("Medical ID").first()).toBeVisible();
  await expect(page.getByText("Create an account to turn reminders on.")).toBeVisible();
  await expect(page.getByRole("switch", { name: "Water reminder" })).toBeDisabled();
  await page.getByRole("link", { name: /doctor report/ }).click();
  await expect(page).toHaveURL(/\/report/);
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
  await expect(page.getByText(/taken \d+% of days/).first()).toBeVisible();
  await expect(page.getByText("Something went wrong")).toHaveCount(0);
});

test("logging vitals updates the Health view", async ({ page }) => {
  await startDemo(page);
  await page.goto("/trends?view=health");
  await page.getByRole("button", { name: "Log vitals" }).first().click();
  await page.getByPlaceholder("120").fill("118");
  await page.getByPlaceholder("80").fill("76");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("118/76").first()).toBeVisible();
});

test("Edit Today hides a tile and Reset brings it back", async ({ page }) => {
  await startDemo(page);
  const weight = page.getByRole("button", { name: /^Weight:/ });
  await expect(weight).toBeVisible();
  await page.getByRole("button", { name: "Edit Today" }).click();
  await page.getByRole("switch", { name: "Show Weight" }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(weight).toHaveCount(0);
  await page.getByRole("button", { name: "Edit Today" }).click();
  await page.getByRole("button", { name: "Reset" }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(weight).toBeVisible();
});

test("a deleted weigh-in can be undone", async ({ page }) => {
  await startDemo(page);
  await page.goto("/metric/weight");
  const rows = page.getByRole("button", { name: /^Delete / });
  await expect(rows.first()).toBeVisible();
  const before = await rows.count();
  await rows.first().click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(rows).toHaveCount(before - 1);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(rows).toHaveCount(before);
});

test("Body shows tape measurements and logs new ones", async ({ page }) => {
  await startDemo(page);
  await page.goto("/trends?view=body");
  await expect(page.getByText(/^Waist-to-height/)).toBeVisible();
  await page.getByRole("button", { name: "Log measurements" }).click();
  await page.getByLabel("Upper arm").fill("35.5");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("35.5").first()).toBeVisible();
});

test("the body goal can be changed to another look", async ({ page }) => {
  await startDemo(page);
  await page.goto("/trends?view=body");
  await expect(page.getByText(/^Athletic: about/)).toBeVisible();
  await page.getByRole("button", { name: "Change" }).click();
  await page.getByRole("radio", { name: /About 15% body fat/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("radio", { name: /^Muscular/ }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText(/^Goal weight about/)).toBeVisible();
  await page.getByRole("button", { name: "Save goal" }).click();
  await expect(page.getByText(/^Muscular: about/)).toBeVisible();
});

test("telling the coach about water offers to log it", async ({ page }) => {
  await startDemo(page);
  await page.goto("/coach");
  await page.getByRole("textbox", { name: "Ask your coach" }).fill("drank 2 glasses of water");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Log 500 ml of water for today?")).toBeVisible();
  await page.getByRole("button", { name: "Log 500 ml of water" }).click();
  await expect(page.getByText(/^Logged today: 500 ml of water/)).toBeVisible();
});

test("help opens from the account menu and searches", async ({ page }) => {
  await startDemo(page);
  await page.getByRole("button", { name: "Account and settings" }).click();
  await page.getByRole("button", { name: "Help and how it works" }).click();
  await expect(page.getByRole("heading", { name: "Help" })).toBeVisible();
  await page.getByLabel("Search help").fill("barcode");
  await expect(page.getByText(/Scan from a photo/).first()).toBeVisible();
});

test("marking a period day starts cycle predictions", async ({ page }) => {
  await startDemo(page);
  await page.goto("/trends?view=health");
  // The demo profile is male, so the cycle card is off; switch the profile to female.
  await page.evaluate(() => {
    const raw = localStorage.getItem("fitness-store");
    if (!raw) return;
    const v = JSON.parse(raw);
    v.state.profile.sex = "female";
    localStorage.setItem("fitness-store", JSON.stringify(v));
  });
  await page.reload();
  await page.getByRole("checkbox", { name: /^Today/ }).click();
  await expect(page.getByText(/^Day 1/)).toBeVisible();
  await expect(page.getByText("Flow today")).toBeVisible();
});

test("the period summary shares as a picture", async ({ page }) => {
  await startDemo(page);
  await page.goto("/trends");
  // Headless browsers can't share files, so the picture downloads instead.
  await page.evaluate(() => Object.defineProperty(navigator, "canShare", { value: () => false }));
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Share your week" }).click();
  expect((await download).suggestedFilename()).toBe("zenith-summary.png");
  await expect(page.getByText("Saved")).toBeVisible();
});

test("the week plan ticks exercises off", async ({ page }) => {
  await startDemo(page);
  await page.goto("/train");
  await expect(page.getByText("This week", { exact: true })).toBeVisible();
  await expect(page.getByRole("tab", { name: /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday) \d/ })).toHaveCount(7);
  // The demo plan always has a session today, with nothing ticked yet.
  await page.getByRole("tab", { name: /, today:/ }).click();
  // Exercises from a saved workout are locked; tick one that isn't.
  // (Today loads underneath this tab with checkboxes of its own; the planner's come last.)
  const box = page.getByRole("checkbox", { disabled: false }).last();
  const was = await box.getAttribute("aria-checked");
  await box.click();
  await expect(box).toHaveAttribute("aria-checked", was === "true" ? "false" : "true");
  // Change a day to rest just for that date.
  await page.getByRole("button", { name: "Change" }).click();
  await page.getByRole("tab", { name: "Just this day", exact: true }).click();
  await page.getByRole("tab", { name: "Rest", exact: true }).click();
  await page.getByRole("button", { name: "Save" }).click();
  // Today loads underneath this tab and says it too; the planner comes last.
  await expect(page.getByText("Rest day").last()).toBeVisible();
});

test("Today shows today's planned session and starts it", async ({ page }) => {
  await startDemo(page);
  await expect(page.getByRole("link", { name: /^Today's training: / })).toBeVisible();
  await page.getByRole("button", { name: "Start this workout" }).click();
  await expect(page).toHaveURL(/\/train/);
});

test("the coach chat logs a workout and exercise minutes", async ({ page }) => {
  await startDemo(page);
  await page.goto("/coach");
  const box = page.getByPlaceholder("Ask your coach");
  await box.fill("bench press 3x10 at 60 kg, squats 3x8 at 80 kg");
  await box.press("Enter");
  await page.getByRole("button", { name: "Log a workout of 2 exercises" }).click();
  await expect(page.getByText("Logged today: a workout of 2 exercises.")).toBeVisible();
  await box.fill("ran 30 min");
  await box.press("Enter");
  await page.getByRole("button", { name: "Log 30 min of running" }).click();
  await expect(page.getByText("Logged today: 30 min of running.")).toBeVisible();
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
