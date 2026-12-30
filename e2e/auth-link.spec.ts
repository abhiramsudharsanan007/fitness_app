// Password-reset links and changing the password, with a faked sign-in server.
import AxeBuilder from "@axe-core/playwright";
import { expect, Page, test } from "@playwright/test";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*" };
const part = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 36000;
const user = { id: "00000000-0000-4000-8000-000000000001", email: "test@example.com", aud: "authenticated", user_metadata: { name: "Alex" }, app_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
const session = { access_token: `${part({ alg: "HS256" })}.${part({ exp, sub: user.id })}.AAAA`, refresh_token: "test", token_type: "bearer", expires_in: 36000, expires_at: exp, user };
const RESET = `/#access_token=${session.access_token}&refresh_token=test&token_type=bearer&type=recovery`;
const USED = "/#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid";

/** Fakes the servers; returns the passwords that were saved. */
async function fakeServers(page: Page) {
  const saved: string[] = [];
  await page.route("**/auth/v1/**", (r) => {
    if (r.request().method() === "PUT") saved.push(r.request().postDataJSON().password);
    return r.fulfill({ json: r.request().url().includes("/user") ? user : session, headers: cors });
  });
  await page.route("**/rest/v1/**", (r) => r.fulfill({ json: [], headers: cors }));
  return saved;
}

async function signedIn(page: Page) {
  await page.goto("/");
  await button(page, "Explore with sample data").click();
  await expect(page.getByRole("heading", { name: /Alex/ })).toBeVisible();
  await page.evaluate((s) => {
    const saved = JSON.parse(localStorage.getItem("fitness-store") ?? "{}");
    Object.assign(saved.state, { demo: false, token: s.access_token, email: s.user.email, userId: s.user.id });
    localStorage.setItem("fitness-store", JSON.stringify(saved));
    for (const ref of ["fxtvjdwwgvomdlynxkpf", "test"]) localStorage.setItem(`sb-${ref}-auth-token`, JSON.stringify(s));
  }, session);
  await page.goto("about:blank");
}

const sheet = (page: Page) => page.getByRole("heading", { name: "Set a new password" });

test("a reset link saves a new password and leaves no key in the address", async ({ page }) => {
  const saved = await fakeServers(page);
  await signedIn(page);
  await page.goto(RESET);
  await expect(sheet(page)).toBeVisible();
  expect(page.url()).not.toContain("access_token");
  await page.getByLabel("New password", { exact: true }).fill("new-pass-1");
  await page.getByLabel("Type it again", { exact: true }).fill("new-pass-1");
  await button(page, "Save new password").click();
  await expect(page.getByRole("heading", { name: "Password changed" })).toBeVisible();
  expect(saved).toEqual(["new-pass-1"]);
  await button(page, "Done").click();
  await page.reload();
  await expect(page.getByRole("heading", { name: /Alex/ })).toBeVisible();
  await expect(sheet(page)).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
});

test("a used link explains itself when signed in, and leads to a new password", async ({ page }) => {
  await fakeServers(page);
  await signedIn(page);
  await page.goto(USED);
  await expect(page.getByRole("heading", { name: "That link didn’t work" })).toBeVisible();
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 300)} ${v.nodes[0]?.failureSummary}`)).toEqual([]);
  await button(page, "Choose a new password").click();
  await expect(sheet(page)).toBeVisible();
});

test("a used link explains itself on the sign-in screen", async ({ page }) => {
  await fakeServers(page);
  await page.goto(USED);
  await expect(page.getByText(/expired or was already used/)).toBeVisible();
  expect(page.url()).not.toContain("error");
});

test("the password can be changed from the account sheet", async ({ page }) => {
  await fakeServers(page);
  await signedIn(page);
  await page.goto("/");
  await page.getByRole("button", { name: /^Account/ }).first().click();
  await button(page, "Change password").click();
  await expect(sheet(page)).toBeVisible();
  await expect(page.getByText("Choose a new password for test@example.com.")).toBeVisible();
});

test("an unknown address shows Zenith's own page, without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/nowhere");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  expect(errors).toEqual([]);
  await button(page, "Open Zenith").click();
  await expect(button(page, "Explore with sample data")).toBeVisible();
  // The privacy page is open to everyone too; its back button used to do nothing when signed out.
  await page.goto("/legal");
  await button(page, "Back").click();
  await expect(button(page, "Explore with sample data")).toBeVisible();
});
