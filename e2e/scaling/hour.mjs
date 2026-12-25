// Opens the one-hour clip, jumps to minute 43 and counts the video data that arrives. 10 new sessions.
import { BASE, browser, median, videoId, waitForFrame } from "./tools.mjs";

const TARGET = Math.round(43 * 60 * (30000 / 1001));
const id = await videoId("hour.mp4");
const runs = [];
for (let i = 0; i < 10; i++) {
  const page = await browser.newPage();
  const network = await page.context().newCDPSession(page);
  await network.send("Network.enable");
  const videoRequests = new Set();
  let bytes = 0;
  network.on("Network.requestWillBeSent", (event) => {
    if (event.request.url.endsWith("/file")) videoRequests.add(event.requestId);
  });
  network.on("Network.dataReceived", (event) => {
    if (videoRequests.has(event.requestId)) bytes += event.dataLength;
  });
  const opened = Date.now();
  await page.goto(`${BASE}/?video=${id}&frame=0`);
  await waitForFrame(page, 0);
  const openMs = Date.now() - opened;
  await page.waitForTimeout(1500);
  const before = bytes;
  await page.getByLabel("Go to frame").fill(String(TARGET));
  const jumpMs = await page.evaluate((target) => new Promise((resolve) => {
    const start = performance.now();
    document.querySelector(".row form").requestSubmit();
    (function look() {
      const isThere = document.querySelector(".readout strong").textContent === String(target) &&
        document.querySelector(".status").textContent === "confirmed";
      if (isThere) resolve(Math.round(performance.now() - start));
      else requestAnimationFrame(look);
    })();
  }), TARGET);
  const atJump = bytes;
  await page.waitForTimeout(1500);
  const picture = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 12;
    canvas.height = 1;
    const context = canvas.getContext("2d");
    context.drawImage(document.querySelector("video"), 40, 655, 480, 10, 0, 0, 12, 1);
    const pixels = context.getImageData(0, 0, 12, 1).data;
    return [...Array(12).keys()].reduce((sum, bit) => sum + (pixels[bit * 4] > 127 ? 2 ** bit : 0), 0);
  });
  // The clip repeats every 600 frames, so the picture must show the remainder.
  runs.push({ openMs, openMB: before / 1e6, jumpMs, jumpMB: (atJump - before) / 1e6, laterMB: (bytes - atJump) / 1e6,
    isRight: picture === TARGET % 600 });
  await page.close();
}
runs.forEach((run) => console.log(JSON.stringify(run)));
console.log(`frame ${TARGET}: median jump ${median(runs.map((r) => r.jumpMs))} ms, slowest ${Math.max(...runs.map((r) => r.jumpMs))} ms, ` +
  `median open ${median(runs.map((r) => r.openMs))} ms, right picture ${runs.filter((r) => r.isRight).length} of ${runs.length}`);
const total = runs.map((r) => r.openMB + r.jumpMB + r.laterMB);
console.log(`video data for open and jump: median ${median(total).toFixed(1)} MB, most ${Math.max(...total).toFixed(1)} MB`);
await browser.close();
