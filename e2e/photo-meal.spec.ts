// Logging a meal with the camera, from the shutter to the food diary.
// The browser's fake camera supplies the picture; sign-in, the database and the
// AI are all faked here, so nothing leaves the machine.
import AxeBuilder from "@axe-core/playwright";
import { expect, Page, test } from "@playwright/test";

test.use({
  permissions: ["camera"],
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const item = (name: string, qty: string, kcal: number, protein: number) => ({ name, qty, kcal, protein, carbs: 20, fat: 10, fiber: 2 });
const reply = (name: string, items: ReturnType<typeof item>[]) => ({
  name,
  meal: "lunch",
  items,
  kcal: items.reduce((a, i) => a + i.kcal, 0),
  protein: items.reduce((a, i) => a + i.protein, 0),
  carbs: 20 * items.length,
  fat: 10 * items.length,
  fiber: 2 * items.length,
});
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };

/** Sample data, but as a signed-in person, with every server faked. */
async function openEat(page: Page, path = "/food") {
  const user = { id: "00000000-0000-4000-8000-000000000001", email: "test@example.com", aud: "authenticated", user_metadata: { name: "Alex" }, app_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
  const session = { access_token: "test.token.value", refresh_token: "test", token_type: "bearer", expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user };
  await page.route("**/auth/v1/**", (r) => r.fulfill({ json: r.request().url().includes("/user") ? user : session, headers: cors }));
  await page.route("**/rest/v1/**", (r) => r.fulfill({ json: [], headers: cors }));
  await page.route("**/api/**", (r) => r.fulfill({ status: 500, json: { error: "Not faked" }, headers: cors }));
  await page.goto("/");
  await button(page, "Explore with sample data").click();
  await expect(page.getByRole("heading", { name: /Alex/ })).toBeVisible();
  await page.evaluate((s) => {
    const saved = JSON.parse(localStorage.getItem("fitness-store") ?? "{}");
    Object.assign(saved.state, { demo: false, token: s.access_token, email: s.user.email, userId: s.user.id });
    localStorage.setItem("fitness-store", JSON.stringify(saved));
    // The key depends on the project the build points at; CI builds with a placeholder.
    for (const ref of ["fxtvjdwwgvomdlynxkpf", "test"]) localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(s));
  }, session);
  await page.goto(path);
  await expect(page.getByRole("heading", { name: "Eat", exact: true })).toBeVisible();
}

const audit = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
};

test("a photo becomes a meal: snap, adjust the portion, fix it in words, add it", async ({ page }) => {
  test.slow(); // the whole journey, with a reload
  await openEat(page);
  await page.route("**/api/food/parse", (r) => r.fulfill({ json: reply("Chicken curry and rice", [item("Chicken curry", "1 bowl", 300, 24), item("Rice", "1 cup", 200, 4)]), headers: cors }));
  let sent: { correction: string; items: { name: string; kcal: number }[] } | null = null;
  await page.route("**/api/food/fix", (r) => {
    if (r.request().method() === "POST") sent = r.request().postDataJSON();
    return r.fulfill({ json: reply("Paneer curry and rice", [item("Paneer curry", "1 bowl", 700, 30), item("Rice", "2 cups", 400, 8)]), headers: cors });
  });

  await page.getByText("Camera", { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Snap your meal" })).toBeVisible();
  await expect(button(page, "Take photo")).toBeEnabled();
  await audit(page);
  await button(page, "Take photo").click();

  await expect(page.getByRole("heading", { name: "Chicken curry and rice" })).toBeVisible();
  await expect(page.getByLabel("500 kilocalories")).toBeVisible();
  await button(page, "Bigger portion").click();
  await button(page, "Bigger portion").click();
  await expect(page.getByLabel("1,000 kilocalories")).toBeVisible();

  await page.getByRole("textbox", { name: "Something not right?" }).fill("It was paneer, not chicken");
  await button(page, "Fix it").click();
  await expect(page.getByRole("heading", { name: "Paneer curry and rice" })).toBeVisible();
  await expect(page.getByLabel("1,100 kilocalories")).toBeVisible();
  expect(sent).toMatchObject({ correction: "It was paneer, not chicken", items: [{ name: "Chicken curry", kcal: 600 }, { name: "Rice", kcal: 400 }] });
  await button(page, "Undo the fix").click();
  await expect(page.getByLabel("1,000 kilocalories")).toBeVisible();
  await audit(page);

  // Closing keeps the estimate waiting; nothing is lost or logged.
  await button(page, "Close").click();
  await expect(page.getByText("1,000 kcal, not added yet")).toBeVisible();
  await button(page, "Review and add").click();
  await button(page, "Add to lunch").click();
  await expect(page.getByText(/^Chicken curry and rice added to lunch/)).toBeVisible();

  // One meal in the diary, and the picture isn't kept anywhere.
  await page.reload();
  await expect(button(page, "Chicken curry and rice, 1000 kcal. Show breakdown")).toHaveCount(1);
  expect(await page.evaluate(() => Object.values(localStorage).some((v) => v.includes("data:image") || v.includes("/9j/")))).toBe(false);
  expect(await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))).toEqual([]);
});

test("a photo that can't be read keeps the picture and lets you try again", async ({ page }) => {
  await openEat(page, "/food?snap=1");
  let tries = 0;
  await page.route("**/api/food/parse", (r) => {
    if (r.request().method() !== "POST") return r.fulfill({ headers: cors });
    return ++tries === 1
      ? r.fulfill({ status: 422, json: { error: "Couldn't find any food in that photo." }, headers: cors })
      : r.fulfill({ json: reply("Idli", [item("Idli", "2 pieces", 120, 4)]), headers: cors });
  });
  await button(page, "Take photo").click();
  await expect(page.getByText("Couldn't find any food in that photo.")).toBeVisible();
  await page.getByRole("textbox", { name: "Add a note (optional)" }).fill("two idli");
  await button(page, "Estimate again").click();
  await expect(page.getByLabel("120 kilocalories")).toBeVisible();
  await button(page, "Discard").click();
  await expect(button(page, "Take a photo of your meal")).toBeVisible();
});

test("the camera switches to barcodes and typing a number, and over to search", async ({ page }) => {
  await openEat(page);
  await page.route("**/api/food/barcode/**", (r) =>
    r.fulfill({ json: { code: "8901234567890", name: "Oat biscuits", brand: "", quantity: "", servingSize: "", servingGrams: 25, image: null, per100: { kcal: 480, protein: 8, carbs: 66, fat: 20, fiber: 4 } }, headers: cors }),
  );
  await page.getByText("Camera", { exact: true }).click();
  await button(page, "Barcode").click();
  await expect(page.getByRole("heading", { name: "Scan a packet" })).toBeVisible();
  await audit(page);
  await button(page, "Type the number").click();
  await page.getByRole("textbox", { name: "Barcode number" }).fill("8901234567890");
  await button(page, "Look up").click();
  await expect(page.getByText("Oat biscuits")).toBeVisible();
  await button(page, "Scan another").click();
  await expect(page.getByRole("heading", { name: "Scan a packet" })).toBeVisible();
  await button(page, "Search").click();
  await expect(page.getByRole("heading", { name: "Scan a packet" })).toBeHidden();
  await expect(page.getByPlaceholder(/Search/i).first()).toBeVisible();
});
