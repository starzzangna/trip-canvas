import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
const baseURL = "http://127.0.0.1:4194/trip-canvas/";
export default defineConfig({
  ...base,
  use: { ...base.use, baseURL },
  webServer: {
    command: "node scripts/preview.mjs",
    url: baseURL,
    reuseExistingServer: false,
  },
});
