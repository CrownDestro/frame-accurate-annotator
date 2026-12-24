import { defineConfig } from "@playwright/test";

export default defineConfig({
  // One at a time: two runs together would slow each other and spoil the jump times.
  workers: 1,
  timeout: 300_000,
  use: {
    baseURL: "http://localhost:8000",
    // The installed Chrome, because Playwright's own Chromium cannot play H.264.
    channel: "chrome",
  },
});
