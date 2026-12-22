import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function openDemo(page: Page) {
  await page.goto("/");
  await button(page, "Explore with sample data").click();
  await expect(page.getByRole("heading", { name: /Alex/ })).toBeVisible();
}

test("exercise search applies equipment filters and returns to the muscle map", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("tab", { name: "Train", exact: true }).click();
  await button(page, "Browse by muscle").click();
  await page.getByRole("textbox", { name: "Search exercises" }).fill("curl");
  await page.getByRole("tab", { name: "Dumbbell", exact: true }).click();
  await expect(button(page, "Dumbbell Bicep Curl, show how to")).toBeVisible();
  await expect(button(page, "Barbell Curl, show how to")).toHaveCount(0);
  await button(page, "Clear search").click();
  await expect(page.getByText("Choose a muscle group", { exact: true })).toBeVisible();
});

test("the food diary can return to today and Coach suggestions stay editable before sending", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("tab", { name: "Eat", exact: true }).click();
  await button(page, "Previous day").click();
  await expect(button(page, "Back to today")).toBeVisible();
  await button(page, "Back to today").click();
  await expect(button(page, "Back to today")).toHaveCount(0);
  await expect(button(page, "Enter manually")).toBeVisible();

  await page.getByRole("tab", { name: "Coach", exact: true }).click();
  await button(page, "Log a drink").click();
  const composer = page.getByPlaceholder("Ask your coach");
  await expect(composer).toHaveValue("I drank 500 ml of water");
  await composer.fill("I drank 250 ml of water");
  await button(page, "Send").click();
  await expect(page.getByText("Log 250 ml of water for today?", { exact: true })).toBeVisible();
});

test("a daily draft from Coach keeps the repeating week and previews a lighter workout", async ({ page }) => {
  await openDemo(page);
  const readWeek = () => page.evaluate(() => JSON.parse(localStorage.getItem("fitness-store") ?? "{}").state?.plan.week);
  const before = await readWeek();

  await page.getByRole("tab", { name: "Coach", exact: true }).click();
  await button(page, "Plan with AI").click();
  await expect(page.getByRole("heading", { name: "Plan with AI" })).toBeVisible();
  const scope = page.getByRole("tablist").filter({ has: page.getByRole("tab", { name: "This week", exact: true }) });
  await scope.getByRole("tab", { name: "Today", exact: true }).click();
  await button(page, "Use a device suggestion").click();
  await button(page, "Edit today's draft").click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Today's custom workout");
  await button(page, "Apply day edits").click();
  await button(page, "Save today's workout").click();
  expect(await readWeek()).toEqual(before);

  await page.getByRole("tab", { name: "Today", exact: true }).click();
  await button(page, "Go lighter: preview a lighter session").click();
  await expect(page.getByRole("heading", { name: "Lighter session" })).toBeVisible();
  await button(page, "Start lighter session").click();
  await expect(page.getByRole("heading", { name: "Workout", exact: true })).toBeVisible();
});

test("refresh restores saved sets and pauses the in-progress rep counter", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("tab", { name: "Train", exact: true }).click();
  await button(page, "Browse by muscle").click();
  await page.getByRole("textbox", { name: "Search exercises" }).fill("pushups");
  await button(page, "Pushups, show how to").click();
  await button(page, "Start with this exercise").click();
  await page.getByRole("textbox", { name: "Set 1 reps" }).fill("3");
  await button(page, "Add set").click();
  await page.getByRole("textbox", { name: "Set 2 reps" }).fill("3");
  await page.getByRole("checkbox", { name: "Mark set 1 done" }).check();
  await button(page, "Start next set").click();
  await page.getByRole("tab", { name: "2 sec", exact: true }).click();
  await button(page, "Start count").click();
  await expect(page.getByLabel("1 of 3 reps")).toBeVisible();

  await page.reload();
  await expect(button(page, "Resume count")).toBeVisible();
  await expect(page.getByLabel("1 of 3 reps")).toBeVisible();
  await button(page, "Close").click();
  await expect(page.getByRole("checkbox", { name: "Mark set 1 done" })).toBeChecked();
});

test("a saved meal can correct its portion and nutrition without logging it twice", async ({ page }) => {
  await openDemo(page);
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("fitness-store") ?? "{}");
    const today = new Date();
    const date = [today.getFullYear(), today.getMonth() + 1, today.getDate()].map((value) => String(value).padStart(2, "0")).join("-");
    saved.state.meals.push({
      id: "test-portion", name: "Test lunch", meal: "lunch", time: "12:00", date,
      source: "photo", kcal: 200, protein: 10, carbs: 30, fat: 4,
      items: [{ name: "Test portion", qty: "1 bowl", kcal: 200, protein: 10, carbs: 30, fat: 4 }],
    });
    localStorage.setItem("fitness-store", JSON.stringify(saved));
  });
  await page.goto("/food");
  await button(page, "Test lunch, 200 kcal. Show breakdown").click();
  await button(page, "Edit portions and nutrition").click();
  await button(page, "Edit Test portion").click();
  await page.getByRole("textbox", { name: "Portion", exact: true }).fill("½ bowl");
  await page.getByRole("textbox", { name: "Calories", exact: true }).fill("100");
  await button(page, "Save item").click();
  await button(page, "Apply meal edits").click();
  const rows = await page.evaluate(() => JSON.parse(localStorage.getItem("fitness-store") ?? "{}").state.meals.filter((meal: { id: string }) => meal.id === "test-portion"));
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ kcal: 100, items: [{ qty: "½ bowl" }] });
});

test("routine shortcuts stay pending after opening and can be snoozed", async ({ page }) => {
  await openDemo(page);
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("fitness-store") ?? "{}");
    saved.state.settings.routineRules = [{ id: "test-food", name: "Test food diary", days: [new Date().getDay()], time: "00:00", action: "food", enabled: true }];
    localStorage.setItem("fitness-store", JSON.stringify(saved));
  });
  await page.reload();
  await button(page, "Open food diary").click();
  await expect(page.getByRole("heading", { name: "Eat", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Today", exact: true }).click();
  await expect(button(page, "Open food diary")).toBeVisible();
  await button(page, "Snooze 30 min").click();
  await expect(button(page, "Open food diary")).toHaveCount(0);
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem("fitness-store") ?? "{}").state.settings);
  expect(state.routineHandled?.["test-food"]).toBeUndefined();
  expect(state.routineSnoozed?.["test-food"]?.until).toBeGreaterThan(Date.now());
});

test("an exercise recommendation opens its form guide in Train", async ({ page }) => {
  await openDemo(page);
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("fitness-store") ?? "{}");
    saved.state.chat.push({ id: "test-coach-guide", role: "coach", text: "Try [exercise:Pushups] today.", at: Date.now() });
    localStorage.setItem("fitness-store", JSON.stringify(saved));
  });
  await page.goto("/coach");
  await page.getByRole("link", { name: "View exercise guide for Pushups" }).click();
  await expect(page.getByRole("heading", { name: "Exercise library", exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Zenith mascot demonstrating a push-up" })).toBeVisible();
});

test("a failed startup bundle shows a reload action", async ({ page }) => {
  const entryScript = "**/entry-*.js";
  await page.route(entryScript, (route) => route.abort());
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Zenith couldn’t finish loading" })).toBeVisible({ timeout: 16_000 });
  await page.unroute(entryScript);
  await button(page, "Reload Zenith").click();
  await expect(button(page, "Explore with sample data")).toBeVisible();
});

test.describe("after a web update", () => {
  test.use({ serviceWorkers: "allow" });

  test("retires stale app caches and opens Train with the current bundles", async ({ page }) => {
    await page.goto("/icon-192.png");
    await page.evaluate(async () => {
      const pages = await caches.open("pages-v5");
      await pages.put("/", new Response("<html><body></body></html>", { headers: { "Content-Type": "text/html" } }));
      const stale = await caches.open("static-v5");
      await stale.put("/_expo/static/js/web/stale-train.js", new Response('throw Error("Old workout bundle");'));
      await caches.open("unrelated-test-cache");
    });
    await openDemo(page);
    await expect.poll(() => page.evaluate(async () => {
      const names = await caches.keys();
      return !!navigator.serviceWorker.controller && names.includes("pages-v6") &&
        names.includes("unrelated-test-cache") && !names.includes("pages-v5") && !names.includes("static-v5");
    })).toBe(true);
    await page.getByRole("tab", { name: "Train", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Train", exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Train", exact: true })).toBeVisible();
    await page.evaluate(async () => {
      const scripts = Array.from(document.scripts).filter((script) => /\/(?:entry|train)-[\da-f]+\.js$/i.test(script.src));
      if (scripts.length < 2) throw new Error("Expected both Metro route loaders");
      const cache = await caches.open("static-v6");
      for (const script of scripts) {
        await cache.put(script.src, new Response('throw Error("Stale route map");', { headers: { "Content-Type": "text/javascript" } }));
      }
    });
    await page.reload();
    await expect(page.getByRole("heading", { name: "Train", exact: true })).toBeVisible();
  });
});

test("between sets: saved, rest and next in one panel that survives a refresh", async ({ page }) => {
  await openDemo(page);
  await page.getByRole("tab", { name: "Train", exact: true }).click();
  await button(page, "Browse by muscle").click();
  await page.getByRole("textbox", { name: "Search exercises" }).fill("pushups");
  await button(page, "Pushups, show how to").click();
  await button(page, "Start with this exercise").click();
  await button(page, "Start next set").click();
  await button(page, "Log manually").click();
  await button(page, "Save set").click();
  await expect(page.getByText("Set saved", { exact: true })).toBeVisible();
  await expect(page.getByText("Another set of Push-up")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Set saved", { exact: true })).toBeVisible();
  await expect(button(page, "Skip rest")).toBeVisible();
  await button(page, "Undo").click();
  await expect(page.getByText("Set 1 of 3", { exact: true })).toBeVisible();
});
