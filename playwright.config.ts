import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const webServer =
  process.env.PLAYWRIGHT_SKIP_WEB_SERVER === "1"
    ? undefined
    : {
        command: "node ./node_modules/next/dist/bin/next dev -p 3100",
        env: {
          NEXT_PUBLIC_E2E: "true",
        },
        reuseExistingServer: false,
        timeout: 120_000,
        url: `${baseURL}/en/dashboard`,
      };

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: [["list"]],
  workers: 1,
  use: {
    baseURL,
    serviceWorkers: "block",
    trace: "on-first-retry",
  },
  webServer,
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
