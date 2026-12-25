// The editor loads every box of a video at once. This times it with 540,000 boxes.
import { BASE, browser, median, videoId } from "./tools.mjs";

const id = await videoId("hour.mp4");
for (const query of ["", "?frame=77323"]) {
  const times = [];
  let size = 0;
  for (let i = 0; i < 3; i++) {
    const start = performance.now();
    size = (await (await fetch(`${BASE}/videos/${id}/boxes${query}`)).arrayBuffer()).byteLength;
    times.push(performance.now() - start);
  }
  console.log(`GET /boxes${query}: ${(size / 1e6).toFixed(4)} MB, median of 3: ${median(times).toFixed(0)} ms`);
}
const page = await browser.newPage();
const start = Date.now();
await page.goto(`${BASE}/?video=${id}&frame=0`);
await page.locator(".box > rect").first().waitFor({ timeout: 90_000 });
console.log(`editor: boxes appeared after ${Date.now() - start} ms`);
await page.locator(".row button").nth(2).click();
const step = Date.now();
await page.waitForFunction(() => document.querySelector(".readout strong").textContent === "1" && document.querySelector(".box > rect"));
console.log(`editor: next frame with its boxes after ${Date.now() - step} ms`);
await browser.close();
