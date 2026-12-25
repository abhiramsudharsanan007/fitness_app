import AxeBuilder from "@axe-core/playwright";
import { expect, Page, test } from "@playwright/test";

// Sign-in as a lift, setup led by the coach, and one thing leading to the next.
const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name });
const audit = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 200)} ${v.nodes[0]?.failureSummary}`)).toEqual([]);
};

test("the bar loads as the form fills in, and a wrong password is no lift", async ({ page }) => {
  await page.route("https://test.supabase.co/**", (r) => r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error_code: "invalid_credentials", msg: "Invalid login credentials" }) }));
  await page.goto("/");
  await expect(page.getByText("Fill in your details to load the bar")).toBeVisible();
  await button(page, "Do a warm-up rep").click();
  await expect(page.getByText("1 warm-up rep. Nice.")).toBeVisible();
  await page.getByRole("textbox", { name: "Email" }).fill("a@example.com");
  await expect(page.getByText("1 more to load")).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill("not-a-real-one");
  await expect(page.getByText("Loaded. Lift it.")).toBeVisible();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("No lift. Reset and go again.")).toBeVisible();
  await expect(page.getByText(/don.t match/)).toBeVisible();
  await audit(page);
  await page.getByLabel("Password", { exact: true }).fill("another-try");
  await expect(page.getByText("Loaded. Lift it.")).toBeVisible();
});

test("setup asks one thing at a time and ends with a path", async ({ page }) => {
  await page.goto("/");
  await button(page, "Explore with sample data").click();
  await page.getByRole("heading", { name: /Alex/ }).waitFor();
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("fitness-store") ?? "{}");
    saved.state.onboarded = false;
    localStorage.setItem("fitness-store", JSON.stringify(saved));
  });
  await page.goto("/wizard");
  const next = page.getByRole("button", { name: "Continue", exact: true });
  const step = (n: number) => expect(page.getByRole("progressbar", { name: `Step ${n} of 6` })).toBeVisible();
  await step(1);
  await expect(next).toBeInViewport();
  await audit(page);
  await next.click();
  await step(2);
  await page.getByRole("textbox", { name: "Age", exact: true }).fill("28");
  await page.getByRole("textbox", { name: "Height", exact: true }).fill("175");
  await next.click();
  await step(3);
  await audit(page);
  await next.click();
  await step(4);
  await page.getByRole("textbox", { name: "Weight now", exact: true }).fill("78");
  await next.click();
  await step(5);
  await next.click();
  await expect(page.getByText(/Choose the look/)).toBeVisible();
  await page.getByRole("radio", { name: /^Athletic/ }).click();
  await next.click();
  await step(6);
  await audit(page);
  await button(page, /^Start/).click();
  await expect(page.getByText("Today’s checklist")).toBeVisible();
});

test("Progress shows the range, and Eat points to what's next today", async ({ page }) => {
  await page.goto("/");
  await button(page, "Explore with sample data").click();
  await page.getByRole("heading", { name: /Alex/ }).waitFor();
  await page.goto("/trends");
  await expect(page.getByRole("img", { name: /^Your range: \d+ days climbed in the last 7/ })).toBeVisible();
  await page.getByRole("tab", { name: "3 months" }).click();
  await expect(page.getByText(/Each mountain is a week/)).toBeVisible();
  await page.goto("/food");
  await expect(button(page, /^Next: .* done today$/)).toBeVisible();
});
