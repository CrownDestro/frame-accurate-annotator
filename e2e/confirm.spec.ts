import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { APIRequestContext, Page } from "@playwright/test";

// These tests watch the page on every screen refresh, because a wrong number may show only briefly.
type Moment = { ms: number; number: number; picture: number; status: string; canDraw: boolean };

const runName = process.env.RUN_NAME ?? "latest";
const resultsFolder = new URL("../results/", import.meta.url);

function saveResult(name: string, result: object) {
  mkdirSync(resultsFolder, { recursive: true });
  writeFileSync(new URL(`${runName}_${name}.json`, resultsFolder), JSON.stringify(result, null, 1) + "\n");
}

async function clipId(request: APIRequestContext, name: string) {
  const videos: { id: number; name: string }[] = await (await request.get("/videos")).json();
  return videos.findLast((video) => video.name === name)!.id;
}

/** Notes the shown number, the number in the picture and the status, whenever one of them changes. */
async function watch(page: Page) {
  await page.addInitScript(() => {
    const moments: Moment[] = [];
    (window as any).moments = moments;
    const canvas = document.createElement("canvas");
    canvas.width = 12;
    canvas.height = 1;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;

    function look() {
      requestAnimationFrame(look);
      const video = document.querySelector("video");
      const status = document.querySelector(".status")?.textContent;
      if (!video || !status) return;
      let picture = -1;
      if (video.readyState >= 2) {
        // One pixel for each of the 12 cells of the black and white strip.
        context.drawImage(video, 40, 655, 480, 10, 0, 0, 12, 1);
        const pixels = context.getImageData(0, 0, 12, 1).data;
        picture = 0;
        for (let bit = 0; bit < 12; bit++) if (pixels[bit * 4] > 127) picture += 2 ** bit;
      }
      const number = Number(document.querySelector(".readout strong")!.textContent);
      const canDraw = document.querySelector(".box-layer") !== null;
      const last = moments.at(-1);
      const isSame =
        last?.number === number && last.picture === picture && last.status === status && last.canDraw === canDraw;
      if (!isSame) moments.push({ ms: Math.round(performance.now()), number, picture, status, canDraw });
    }
    requestAnimationFrame(look);
  });
}

/** All moments so far. Waits a little first, so the newest state on the page is noted too. */
async function getMoments(page: Page): Promise<Moment[]> {
  await page.waitForTimeout(100);
  return page.evaluate(() => (window as any).moments);
}

async function waitForFrame(page: Page, frame: number) {
  await expect(page.locator(".readout strong")).toHaveText(String(frame));
  await expect(page.locator(".status")).toHaveText("confirmed");
}

/** Moments when the page vouched for a number, or let the user draw, on another picture. */
function wrongMoments(moments: Moment[]) {
  return moments.filter(({ number, picture, status, canDraw }) => number !== picture && (status !== "seeking" || canDraw));
}

test("opening on a later frame never shows a wrong number, 60 times", async ({ page, request }) => {
  const id = await clipId(request, "vfr.mp4");
  await watch(page);
  const openings = [];
  for (let i = 0; i < 60; i++) {
    await page.goto(`/?video=${id}&frame=200`);
    await waitForFrame(page, 200);
    const moments = await getMoments(page);
    // The picture is right, so any other number while not seeking is wrong.
    openings.push(moments.filter((moment) => moment.status !== "seeking" && moment.number !== 200));
  }
  const wrong = openings.filter((moments) => moments.length > 0);
  saveResult("opening", { openings: openings.length, withWrongNumber: wrong.length, wrong });
  console.log(`opening on frame 200: ${wrong.length} of ${openings.length} showed a wrong number`);
  expect(wrong).toEqual([]);
});

test("the first self-check jump shows the right number, 30 times", async ({ browser }) => {
  const firstJumps = [];
  for (let i = 0; i < 30; i++) {
    // A new session each time, with nothing cached, like someone's first visit.
    const page = await browser.newPage();
    await page.goto("/selfcheck");
    await page.getByRole("button", { name: "Run 20 random jumps" }).click();
    await expect(page.getByRole("status")).toHaveText("Finished", { timeout: 30_000 });
    const report = JSON.parse((await page.getByTestId("report").textContent())!);
    for (const { clip, jumps } of report.results) firstJumps.push({ clip, ...jumps[0] });
    await page.close();
  }
  const wrong = firstJumps.filter((jump) => jump.app !== jump.picture || jump.requested !== jump.picture);
  saveResult("first_jump", { pageLoads: 30, wrong: wrong.length, firstJumps });
  console.log(`first jump on each clip: ${wrong.length} of ${firstJumps.length} wrong`);
  expect(wrong).toEqual([]);
});

for (const name of ["cfr_2997.mp4", "vfr.mp4"]) {
  test(`fast stepping and the slider on ${name} never confirm a wrong number`, async ({ page, request }) => {
    await watch(page);
    await page.goto(`/?video=${await clipId(request, name)}&frame=0`);
    await waitForFrame(page, 0);

    // Like holding the key down, about 30 times a second.
    for (let i = 0; i < 100; i++) {
      await page.keyboard.press(i % 10 === 9 ? "Shift+ArrowRight" : "ArrowRight");
      await page.waitForTimeout(30);
    }
    await expect(page.locator(".status")).toHaveText("confirmed");
    const steps = await getMoments(page);

    const slider = page.getByLabel("Frame position");
    const area = (await slider.boundingBox())!;
    const y = area.y + area.height / 2;
    await page.mouse.move(area.x + 8, y);
    await page.mouse.down();
    for (const part of [0.9, 0.2, 0.6, 0.35]) await page.mouse.move(area.x + area.width * part, y, { steps: 40 });
    const chosen = Number(await slider.inputValue());
    await page.mouse.up();
    await waitForFrame(page, chosen);

    const moments = await getMoments(page);
    const wrong = wrongMoments(moments);
    const framesSeen = new Set(moments.map((moment) => moment.picture)).size;
    // For reading a failure: what came just before and after each wrong moment.
    const around = wrong.map((moment) => moments.slice(Math.max(moments.indexOf(moment) - 3, 0), moments.indexOf(moment) + 4));
    saveResult(`fast_${name.replace(".mp4", "")}`, { momentsWhileStepping: steps.length, moments: moments.length, framesSeen, wrong, around });
    console.log(`${name}: ${framesSeen} frames seen, ${wrong.length} moments with a wrong number`);
    expect(framesSeen).toBeGreaterThan(80);
    expect(wrong).toEqual([]);
  });
}

test("a clip with B-frames shows the real frame and a warning", async ({ page, request }) => {
  // The original sample still has B-frames. The app stores a copy without them,
  // so this test gives the page the original instead.
  const clip = readFileSync(new URL("../samples/vfr.mp4", import.meta.url));
  await page.route("**/videos/*/file", (route) => {
    const [, from, to] = /bytes=(\d+)-(\d*)/.exec(route.request().headers()["range"] ?? "bytes=0-")!;
    const start = Number(from);
    const end = to === "" ? clip.length - 1 : Number(to);
    return route.fulfill({
      status: 206,
      contentType: "video/mp4",
      headers: { "Accept-Ranges": "bytes", "Content-Range": `bytes ${start}-${end}/${clip.length}` },
      body: clip.subarray(start, end + 1),
    });
  });
  await watch(page);
  await page.goto(`/?video=${await clipId(request, "vfr.mp4")}&frame=230`);
  await waitForFrame(page, 230);

  const before = (await getMoments(page)).length;
  await page.getByLabel("Go to frame").fill("239");
  await page.keyboard.press("Enter");
  await expect(page.locator(".status")).toHaveText("different frame");
  await expect(page.locator(".readout strong")).toHaveText("240");
  await expect(page.getByText("You asked for frame 239, but the browser is showing frame 240.")).toBeVisible();
  const moments = (await getMoments(page)).slice(before);
  const waitedMs = moments.at(-1)!.ms - moments.find((moment) => moment.status === "seeking")!.ms;
  saveResult("b_frames", { requested: 239, waitedMs, moments });
  console.log(`B-frame clip: asked for 239, saw ${moments.at(-1)!.picture}, waited ${waitedMs} ms`);
  expect(moments.at(-1)).toMatchObject({ number: 240, picture: 240, status: "different frame", canDraw: true });
  // Nothing could be drawn while the page was still waiting for the right picture.
  expect(moments.filter((moment) => moment.status === "seeking" && moment.canDraw)).toEqual([]);
  expect(waitedMs).toBeGreaterThanOrEqual(150);

  // The next jump works as usual.
  await page.getByLabel("Go to frame").fill("250");
  await page.keyboard.press("Enter");
  await waitForFrame(page, 250);
});
