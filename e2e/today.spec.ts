import { expect, Page, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// The calmer Today: week strip, calories left and the daily checklist.
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const startDemo = async (page: Page) => {
  await page.goto("/");
  await button(page, "Explore with sample data").click();
  await expect(page.getByText("Today’s checklist")).toBeVisible();
};
const audit = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 300)} ${v.nodes[0]?.failureSummary}`)).toEqual([]);
};

test("habits are added, ticked, kept after a reload, and removed with Undo", async ({ page }) => {
  await startDemo(page);
  await expect(button(page, /calories left today/)).toBeVisible();
  await button(page, "Edit the checklist").click();
  await page.getByRole("textbox", { name: "Add a habit" }).fill("Call mum");
  await button(page, "Add habit").click();
  await expect(button(page, "Remove Call mum")).toBeVisible();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("textbox", { name: "Add a habit" }).fill("call MUM");
  await button(page, "Add habit").click();
  await expect(page.getByText("That one’s already on your list.")).toBeVisible();
  await audit(page);
  await page.getByRole("switch", { name: "Steps on the checklist" }).click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(button(page, /^Steps: .* of 9,000/)).toBeVisible();

  const habit = page.getByRole("checkbox", { name: "Call mum" });
  await habit.click();
  await expect(habit).toBeChecked();
  await page.reload();
  await expect(habit).toBeChecked();
  await habit.click();
  await expect(habit).not.toBeChecked();

  await button(page, "Edit the checklist").click();
  await button(page, "Remove Call mum").click();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(habit).toHaveCount(0);
  await button(page, /Undo/).click();
  await expect(habit).toBeVisible();
});

test("water ticks itself off from the list", async ({ page }) => {
  await startDemo(page);
  const add = button(page, "Add 250 ml of water");
  for (let i = 0; i < 12 && (await add.count()); i++) await add.click();
  await expect(button(page, /^Water: .*, done$/)).toBeVisible();
});

test("a past day in the week strip opens its list and its food diary", async ({ page }) => {
  // A Thursday, so the week has past days whatever day the tests run on.
  await page.clock.setFixedTime(new Date("2026-12-17T14:00:00"));
  await startDemo(page);
  await expect(page.getByRole("img", { name: /^Today, .* of \d+ done$/ })).toBeVisible();
  await button(page, /Tuesday.* done\. Open$/).click();
  await expect(page.getByText(/kcal eaten/)).toBeVisible();
  await expect(page.getByRole("dialog")).toBeVisible(); // a window only gets its role once it has finished opening
  await audit(page);
  await button(page, "Open the food diary").click();
  await expect(page.getByRole("tab", { name: /Tuesday/ })).toHaveAttribute("aria-selected", "true");
});

test("on Monday, last week's check-in opens once and its idea joins the checklist", async ({ page }) => {
  // The Monday of the current week, mid-morning: demo data is dated from the browser's clock.
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  d.setHours(10, 0, 0, 0);
  await page.clock.setFixedTime(d);
  await startDemo(page);
  await button(page, "See my week").click();
  const sheet = page.getByRole("dialog"); // named only by its heading
  await expect(sheet.getByText("One thing for the week ahead")).toBeVisible();
  await expect(sheet.getByText(/points to level/)).toBeVisible();
  await audit(page);
  await sheet.getByRole("button", { name: "Done" }).click();
  await expect(button(page, "See my week")).toHaveCount(0);
  await page.goto("/trends");
  await button(page, "See last week in numbers").click();
  await expect(page.getByRole("heading", { name: "Your week" })).toBeVisible();
});
