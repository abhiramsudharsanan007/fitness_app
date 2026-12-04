// End-to-end tests: the static web build in demo mode, in a real browser.
//   npm run build:web && npm run e2e
// Locally this drives the installed Microsoft Edge (no browser download);
// CI installs Playwright's Chromium instead.
import { defineConfig, devices } from "@playwright/test";

const CI = !!process.env.CI;

export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  retries: CI ? 1 : 0,
  reporter: CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://localhost:4173",
    trace: "retain-on-failure",
    timezoneId: "Asia/Kolkata",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: CI ? undefined : "msedge" } },
    { name: "phone", use: { ...devices["Pixel 7"], channel: CI ? undefined : "msedge" } },
  ],
  webServer: { command: "node scripts/serve-dist.js 4173", url: "http://localhost:4173", reuseExistingServer: !CI },
});
