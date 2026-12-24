import { defineConfig } from "@playwright/test";

export default defineConfig({
  // One at a time: two runs together would slow each other and spoil the jump times.
  workers: 1,
  timeout: 300_000,
  use: {
    // BASE_URL lets the tests use another copy of the app, such as a fresh clone.
    baseURL: process.env.BASE_URL ?? "http://localhost:8000",
    // The installed Chrome, because Playwright's own Chromium cannot play H.264.
    channel: "chrome",
  },
});
