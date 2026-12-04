// Accessibility: axe-core checks every main screen against WCAG 2 A/AA, in
// light and dark mode. Any violation fails the test with what and where.
import AxeBuilder from "@axe-core/playwright";
import { expect, Page, test } from "@playwright/test";

async function audit(page: Page, where: string) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  const found = r.violations.map((v) => `${where}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target.join(" ")}`);
  expect(found, found.join("\n")).toEqual([]);
}

for (const scheme of ["light", "dark"] as const) {
  test(`no accessibility violations (${scheme})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Explore with sample data" })).toBeVisible();
    await audit(page, "sign-in");
    await page.getByRole("button", { name: "Explore with sample data" }).click();
    await expect(page.getByRole("heading", { name: /Alex/ })).toBeVisible();
    for (const path of ["/", "/trends", "/trends?view=body", "/trends?view=health", "/report", "/help", "/train", "/food", "/coach", "/metric/weight"]) {
      await page.goto(path);
      // Screens load on demand; audit once everything has arrived.
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(500);
      await audit(page, path);
    }
  });
}
