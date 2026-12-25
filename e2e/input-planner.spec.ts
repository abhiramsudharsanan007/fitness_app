import { expect, test } from "@playwright/test";

test("sign-in fields paint typed text and setup keeps focus while age is entered", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const email = page.getByRole("textbox", { name: "Email", exact: true });
  await email.pressSequentially("alex@example.invalid");
  await expect(email).toHaveValue("alex@example.invalid");
  expect(await email.evaluate((input) => {
    const style = getComputedStyle(input);
    return input.getBoundingClientRect().width > 100 && style.webkitTextFillColor === style.color && style.color !== "rgba(0, 0, 0, 0)";
  })).toBe(true);
  const password = page.locator("input[type=password]");
  await password.fill("example-not-a-real-password");
  await page.getByRole("button", { name: "Show password", exact: true }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue("example-not-a-real-password");
  await page.getByRole("button", { name: "Explore with sample data" }).click();
  await page.getByRole("heading", { name: /Alex/ }).waitFor();
  await page.evaluate(() => {
    const state = JSON.parse(localStorage.getItem("fitness-store") ?? "{}");
    state.state.onboarded = false;
    localStorage.setItem("fitness-store", JSON.stringify(state));
  });
  await page.goto("/wizard");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const age = page.getByRole("textbox", { name: "Age", exact: true });
  const y = (await age.boundingBox())!.y;
  await age.pressSequentially("25");
  await expect(age).toBeFocused();
  await expect(age).toHaveValue("25");
  expect(Math.abs((await age.boundingBox())!.y - y)).toBeLessThan(2);
  await page.getByRole("textbox", { name: "Height", exact: true }).fill("175");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("radio", { name: "Very active" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Weight now", exact: true })).toBeVisible();
});

test("an existing week can open an AI draft without replacing the saved plan", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Explore with sample data" }).click();
  await page.getByRole("heading", { name: /Alex/ }).waitFor();
  const snapshot = () => page.evaluate(() => JSON.parse(localStorage.getItem("fitness-store") ?? "{}").state?.plan.week);
  const before = await snapshot();
  await page.goto("/train");
  await page.getByRole("button", { name: "Plan with AI", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Plan with AI" })).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Edit week", exact: true }).click();
  await page.getByRole("button", { name: "Plan a new week with AI", exact: true }).click();
  await expect(page.getByRole("button", { name: "Make my plan", exact: true })).toBeVisible();
  expect(await snapshot()).toEqual(before);
});
