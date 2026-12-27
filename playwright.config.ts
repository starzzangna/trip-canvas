import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "tests/*.spec.ts",
  workers: 1,
  timeout: 27000,
  expect: { timeout: 6500 },
  use: {
    baseURL: "http://127.0.0.1:4191",
    channel: process.env.BROWSER_CHANNEL || "chrome",
    locale: "ko-KR",
    actionTimeout: 5000,
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "node .output/server/index.mjs",
    env: { HOST: "127.0.0.1", PORT: "4191" },
    url: "http://127.0.0.1:4191",
    reuseExistingServer: false,
  },
});
