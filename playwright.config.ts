import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: process.env.BASE_URL ?? "http://localhost:3100", trace: "retain-on-failure" },
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3100/admin/login",
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: "customer-iphone", testMatch: /customer\.spec\.ts/, use: { ...devices["iPhone 13"], browserName: "chromium" } },
    { name: "customer-pixel", testMatch: /customer\.spec\.ts/, use: { ...devices["Pixel 7"] } },
    { name: "admin", testMatch: /(admin|phase2|mfa)\.spec\.ts/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 960 } } },
  ],
});
