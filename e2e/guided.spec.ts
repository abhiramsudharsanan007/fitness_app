import { expect, test } from "@playwright/test";

test("guided reps fill the active sets and are saved in workout history", async ({ page }) => {
  await page.addInitScript(() => {
    const spoken: string[] = [];
    Object.assign(window, { guidedVoice: spoken });
    if (window.speechSynthesis) window.speechSynthesis.speak = (utterance) => { spoken.push(utterance.text); };
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Explore with sample data" }).click();
  await page.getByRole("heading", { name: /Alex/ }).waitFor();
  await page.goto("/train");
  await page.getByRole("button", { name: "Browse by muscle" }).click();
  await page.getByRole("textbox", { name: "Search exercises" }).fill("pushups");
  await page.getByRole("button", { name: "Pushups, show how to", exact: true }).click();
  await page.getByRole("button", { name: "Start with this exercise" }).click();
  await page.getByRole("textbox", { name: "Set 1 reps" }).fill("2");
  await page.getByRole("button", { name: "Add set", exact: true }).click();
  await page.getByRole("textbox", { name: "Set 2 reps" }).fill("3");

  const guide = page.getByRole("button", { name: "Demo and rep counter for Push-up" });
  const start = page.getByRole("button", { name: "Start count" });
  const secondPace = page.getByRole("tab", { name: "2 sec" });
  await guide.click();
  await expect(page.getByRole("img", { name: "Zenith mascot demonstrating a push-up" })).toBeVisible();
  await page.getByRole("tab", { name: "Mid-rep pose" }).click();
  await page.getByRole("button", { name: "Play mascot" }).click();
  await expect(page.getByRole("button", { name: "Pause mascot" })).toBeVisible();
  await page.getByRole("switch", { name: "Spoken count" }).check();
  await secondPace.click();
  await start.click();
  const completed = page.getByRole("textbox", { name: "Actual reps" });
  await expect(completed).toHaveValue("2", { timeout: 8_000 });
  await completed.fill("1");
  await page.getByRole("textbox", { name: "Weight used" }).fill("7");
  await page.getByRole("button", { name: "Save set", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Mark set 1 done" })).toBeChecked({ timeout: 8_000 });
  expect(await page.evaluate(() => Reflect.get(window, "guidedVoice"))).toEqual(["Ready", "1", "2"]);

  // One panel after the set: saved, rest and what's next.
  await expect(page.getByText("Set saved", { exact: true })).toBeVisible();
  await expect(page.getByText("Another set of Push-up")).toBeVisible();
  await page.getByRole("button", { name: "Start next set" }).last().click();
  await secondPace.click();
  await start.click();
  await expect(page.getByLabel("1 of 3 reps")).toBeVisible();
  await page.getByRole("button", { name: "Stop and review" }).click();
  await expect(page.getByRole("checkbox", { name: "Mark set 2 done" })).not.toBeChecked();
  await page.getByRole("button", { name: "Save set", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Mark set 2 done" })).toBeChecked();
  await page.getByRole("button", { name: "Skip rest" }).click();
  await expect(page.getByText("Rest done", { exact: true })).toBeVisible();
  // Sets are left (new exercises start with 3), so close the panel and finish from the bar.
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Finish", exact: true }).click();
  await page.getByRole("button", { name: "Save workout" }).click();

  await expect.poll(() => page.evaluate(() => {
    const workout = JSON.parse(localStorage.getItem("fitness-store") ?? "{}").state?.workouts.at(-1);
    return workout?.exercises[0]?.sets.map((set: { reps: number; weight: number }) => [set.reps, set.weight]);
  })).toEqual([[1, 7], [1, 0]]);
});

test("Glutes opens custom movement guides and only loads photos on request", async ({ page }) => {
  const requested: string[] = [];
  await page.route((url) => url.hostname === "cdn.jsdelivr.net" && url.pathname.includes("/exercises/"), (route) => {
    requested.push(route.request().url());
    return route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="purple"/></svg>',
    });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Explore with sample data" }).click();
  await page.getByRole("heading", { name: /Alex/ }).waitFor();
  await page.goto("/train");
  await page.getByRole("button", { name: "Browse by muscle" }).click();
  const forearms = page.getByRole("button", { name: "Forearms", exact: true });
  await forearms.click();
  await expect(forearms).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Forearms exercises" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filter" }).click();
  await expect(forearms).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("tab", { name: "Back", exact: true }).click();
  const glutes = page.getByRole("button", { name: "Select Glutes on body map" });
  await glutes.click();
  await expect(glutes).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Glutes exercises" })).toBeVisible();

  const hipThrust = page.getByRole("button", { name: "Barbell Hip Thrust, show how to" });
  await hipThrust.click();
  const mascot = page.getByRole("img", { name: "Zenith mascot demonstrating a barbell hip thrust" });
  await expect(mascot).toBeVisible();
  const transform = () => mascot.evaluate((stage) =>
    Array.from(stage.querySelectorAll("div"), (part) => part.style.transform).filter(Boolean).join("|"),
  );
  const startPose = await transform();
  await page.getByRole("tab", { name: "Mid-rep pose" }).click();
  await expect.poll(transform).not.toBe(startPose);
  expect(requested).toEqual([]);
  await page.getByRole("button", { name: "Show reference photos" }).click();
  await expect(page.getByRole("img", { name: "Barbell Hip Thrust, position 1 of 2" })).toBeVisible();
  expect(requested).toHaveLength(1);
  await page.getByRole("textbox", { name: "Search exercises" }).fill("glute bridge");
  await page.getByRole("button", { name: "Butt Lift (Bridge), show how to", exact: true }).click();
  await expect(page.getByRole("img", { name: "Zenith mascot demonstrating a glute bridge" })).toBeVisible();
  await page.getByRole("button", { name: "Start with this exercise" }).click();
  await page.getByRole("button", { name: "Demo and rep counter for Glute bridge" }).click();
  await expect(page.getByRole("img", { name: "Zenith mascot demonstrating a glute bridge" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start count" })).toBeVisible();
});

test("the catalog mascot opens for reference-derived and hand-drawn exercises", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).hostname === "cdn.jsdelivr.net") requests.push(request.url());
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Explore with sample data" }).click();
  await page.getByRole("heading", { name: /Alex/ }).waitFor();
  await page.goto("/train");
  await page.getByRole("button", { name: "Browse by muscle" }).click();
  const search = page.getByRole("textbox", { name: "Search exercises" });
  // A common lift has a hand-drawn move, with its machine.
  await search.fill("Leg Press");
  await page.getByRole("button", { name: "Leg Press, show how to", exact: true }).click();
  await expect(page.getByRole("img", { name: "Zenith mascot demonstrating a leg press" })).toBeVisible();

  await search.fill("Barbell Hack Squat");
  await page.getByRole("button", { name: "Barbell Hack Squat, show how to", exact: true }).click();
  const figure = page.getByRole("img", { name: "Zenith mascot showing Barbell Hack Squat" });
  await expect(figure).toBeVisible();
  const pose = () => figure.evaluate((stage) => Array.from(stage.querySelectorAll("div"), (part) => part.style.transform).join("|"));
  const before = await pose();
  await page.getByRole("button", { name: "Mid-rep pose", exact: true }).click();
  await expect.poll(pose).not.toBe(before);
  expect(requests).toEqual([]);

  await search.fill("Kettlebell Halo");
  await page.getByRole("button", { name: "Kettlebell Halo, show how to", exact: true }).click();
  await expect(page.getByRole("img", { name: "Zenith mascot showing Kettlebell Halo", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play mascot" })).toBeVisible();
  await page.getByRole("button", { name: "Start with this exercise" }).click();
  await page.getByRole("button", { name: "Demo and rep counter for Kettlebell Halo", exact: true }).click();
  await expect(page.getByRole("img", { name: "Zenith mascot showing Kettlebell Halo", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start count" })).toBeVisible();
});

test("a workout routine can be built, scheduled on Today, and logged as a timed set", async ({ page }) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto("/");
  await button("Explore with sample data").click();
  await page.getByRole("heading", { name: /Alex/ }).waitFor();
  await page.goto("/train");
  await page.getByRole("tab", { name: "Routines", exact: true }).click();
  await button("New workout routine").click();
  await page.getByRole("textbox", { name: "Routine name" }).fill("Quick hold");
  await button("Add exercise").click();
  await page.getByRole("textbox", { name: "Search exercises" }).fill("plank");
  await button("Plank, show how to").click();
  await button("Add to routine").click();
  await button("Use timer").click();
  await page.getByRole("textbox", { name: "Set 1 seconds" }).fill("45");
  await button("Save workout routine").click();
  await button("Add routine rule").click();
  await page.getByRole("textbox", { name: "Rule name" }).fill("Do my quick hold");
  await page.getByRole("textbox", { name: "At this time" }).fill("00:00");
  await page.getByRole("tab", { name: "Workout", exact: true }).click();
  await page.getByRole("tab", { name: "Quick hold", exact: true }).click();
  await button("Save rule").click();
  await page.goto("/");
  await expect(page.getByText("Do my quick hold", { exact: true })).toBeVisible();
  await button("Start routine").click();
  await button("Start next set").click();
  await button("Log time manually").click();
  await expect(page.getByRole("textbox", { name: "Actual seconds" })).toHaveValue("45");
  await page.getByRole("textbox", { name: "Actual seconds" }).fill("32");
  await button("Save timed set").click();
  await button("Skip rest").click();
  await button("Finish workout").click();
  await button("Save workout").click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("fitness-store") ?? "{}").state?.workouts.at(-1)?.exercises[0]?.sets[0])).toMatchObject({ reps: 0, durationSec: 32 });
});

test("teen onboarding skips measurements and starts with the chosen habit", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore with sample data" }).click();
  await page.getByRole("heading", { name: /Alex/ }).waitFor();
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("fitness-store") ?? "{}");
    saved.state.onboarded = false;
    localStorage.setItem("fitness-store", JSON.stringify(saved));
  });
  await page.goto("/wizard");
  await page.getByRole("radio", { name: "Move more" }).click();
  await expect(page.getByRole("radio", { name: "Move more" })).toBeChecked();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("textbox", { name: "Age", exact: true }).fill("16");
  await expect(page.getByRole("textbox", { name: "Height", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button", { name: "Start using Zenith" }).click();
  await expect(page.getByRole("button", { name: "Log movement", exact: true })).toBeVisible();
  await page.goto("/food");
  await expect(page.getByText("Meals logged", { exact: true })).toBeVisible();
  await expect(page.getByText("Meal ideas", { exact: true })).toHaveCount(0);
});
