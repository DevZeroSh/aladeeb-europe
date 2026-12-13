import { defineConfig } from "@playwright/test";

const port = process.env.ALADEEB_TEST_PORT || "3216";
const baseURL = "http://127.0.0.1:" + port;
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 12_000 },
  reporter: "list",
  use: {
    baseURL,
    browserName: "chromium",
    channel: "chrome",
    viewport: { width: 1440, height: 980 },
    locale: "en-NL",
    timezoneId: "Europe/Amsterdam",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  globalSetup: "./tests/e2e/setup.ts",
});
