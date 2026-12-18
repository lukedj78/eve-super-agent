import { defineConfig, devices } from "@playwright/test"

import { baseURL, ci } from "./e2e/env.ts"

/**
 * The app in a real browser: the production build (`pnpm build` first), a throwaway Postgres in memory and the real
 * agent on a mock model (e2e/stack.ts). No key, no account, no outside service.
 *   pnpm build && pnpm --filter @eve-super-agent/web e2e
 */
export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.ts",
  // One database and one agent behind every test; each test signs up its own person, so none sees another's data.
  workers: 1,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: ci
    ? [["list"], ["github"], ["html", { open: "never" }]]
    : "list",
  use: {
    baseURL,
    locale: "en-GB",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // A made-up microphone, allowed without asking, for the voice call (C1).
    launchOptions: {
      args: [
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
      ],
    },
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
    // The boards' phone width, 390. Chromium with an iPhone's screen: CI installs one browser.
    {
      name: "phone",
      use: {
        ...devices["iPhone 14"],
        browserName: "chromium",
        defaultBrowserType: "chromium",
      },
    },
  ],
  webServer: {
    command: "node e2e/stack.ts",
    url: `${baseURL}/en/sign-in`,
    reuseExistingServer: !ci,
    timeout: 180_000,
    stdout: "pipe",
    gracefulShutdown: { signal: "SIGTERM", timeout: 15_000 },
  },
})
