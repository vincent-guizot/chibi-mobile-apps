import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: "http://localhost:3105",
    channel: process.env.CHIBI_BROWSER || "chrome",
    viewport: { width: 390, height: 844 },
    screenshot: "only-on-failure",
  },
});
