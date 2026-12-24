import { expect, test } from "@playwright/test";
import type { APIRequestContext, Page } from "@playwright/test";

const FRAME = 200;
let boxesUrl: string;

type Box = { id: number; frame_index: number; label: string; x: number; y: number; w: number; h: number };

async function storedBoxes(request: APIRequestContext): Promise<Box[]> {
  return (await request.get(`${boxesUrl}?frame=${FRAME}`)).json();
}

async function openFrame(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "vfr.mp4" }).last().click();
  await expect(page.locator(".status")).toHaveText("confirmed");
  await page.getByLabel("Go to frame").fill(String(FRAME));
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expect(page.locator(".controls strong")).toHaveText(`Frame ${FRAME}`);
  await expect(page.locator(".status")).toHaveText("confirmed");
}

// Drags between two points given in video pixels (the clip is 1280 x 720).
async function drag(page: Page, from: [number, number], to: [number, number]) {
  const area = (await page.locator(".box-layer").boundingBox())!;
  const scale = Math.min(area.width / 1280, area.height / 720);
  const left = area.x + (area.width - 1280 * scale) / 2;
  const top = area.y + (area.height - 720 * scale) / 2;
  await page.mouse.move(left + from[0] * scale, top + from[1] * scale);
  await page.mouse.down();
  await page.mouse.move(left + to[0] * scale, top + to[1] * scale, { steps: 5 });
  await page.mouse.up();
}

async function waitUntilSaved(page: Page) {
  await expect(page.getByTestId("save-state")).toHaveText("All changes saved");
}

function expectNear(box: Box, expected: [number, number, number, number]) {
  // The mouse lands on whole screen pixels, so allow 2 video pixels.
  [box.x, box.y, box.w, box.h].forEach((value, index) =>
    expect(Math.abs(value - expected[index])).toBeLessThanOrEqual(2),
  );
}

test.beforeEach(async ({ page, request }) => {
  const videos: { id: number; name: string }[] = await (await request.get("/videos")).json();
  boxesUrl = `/videos/${videos.findLast((video) => video.name === "vfr.mp4")!.id}/boxes`;
  // Never run on top of someone's saved work.
  expect(await storedBoxes(request), `frame ${FRAME} must be empty`).toEqual([]);
  await openFrame(page);
});

test.afterEach(async ({ request }) => {
  for (const box of await storedBoxes(request)) await request.delete(`${boxesUrl}/${box.id}`);
});

test("draw, move, resize, label and delete are saved", async ({ page, request }) => {
  await drag(page, [600, 200], [800, 300]);
  await waitUntilSaved(page);
  let [box] = await storedBoxes(request);
  expectNear(box, [600, 200, 200, 100]);
  expect(box.label).toBe("boat");

  await drag(page, [700, 250], [750, 350]);
  await waitUntilSaved(page);
  [box] = await storedBoxes(request);
  expectNear(box, [650, 300, 200, 100]);

  await drag(page, [850, 400], [900, 500]);
  await page.getByRole("button", { name: "vehicle" }).click();
  await waitUntilSaved(page);
  [box] = await storedBoxes(request);
  expectNear(box, [650, 300, 250, 200]);
  expect(box.label).toBe("vehicle");

  await page.getByRole("button", { name: "Delete vehicle" }).click();
  await waitUntilSaved(page);
  expect(await storedBoxes(request)).toEqual([]);
});

test("a box keeps its place after a window resize and a reload", async ({ page, request }) => {
  await drag(page, [600, 200], [800, 300]);
  await waitUntilSaved(page);
  const before = await storedBoxes(request);

  await page.setViewportSize({ width: 700, height: 500 });
  const picture = (await page.locator(".box-layer").boundingBox())!;
  const drawn = (await page.locator(".box > rect").first().boundingBox())!;
  const scale = Math.min(picture.width / 1280, picture.height / 720);
  const left = picture.x + (picture.width - 1280 * scale) / 2;
  expect(Math.abs((drawn.x - left) / scale - before[0].x)).toBeLessThan(5);

  await openFrame(page);
  await expect(page.locator(".box > rect")).toHaveCount(1);
  expect(await storedBoxes(request)).toEqual(before);
});

test("boxes stay inside the picture and stray clicks are ignored", async ({ page, request }) => {
  await drag(page, [1200, 650], [1500, 900]);
  await waitUntilSaved(page);
  const [box] = await storedBoxes(request);
  expectNear(box, [1200, 650, 80, 70]);
  expect(box.x + box.w).toBe(1280);

  await drag(page, [300, 300], [301, 301]);
  expect(await storedBoxes(request)).toHaveLength(1);
});

test("a failed save stays visible and can be retried", async ({ page, request }) => {
  await page.route("**/boxes", (route) => route.abort());
  await drag(page, [600, 200], [800, 300]);
  await expect(page.getByText("(Not saved)")).toBeVisible();
  await expect(page.locator(".box > rect").first()).toBeVisible();

  await page.unroute("**/boxes");
  await page.getByRole("button", { name: "Retry" }).click();
  await waitUntilSaved(page);
  expect(await storedBoxes(request)).toHaveLength(1);
});

test("a change made by someone else is shown, not overwritten", async ({ page, request }) => {
  await drag(page, [600, 200], [800, 300]);
  await waitUntilSaved(page);
  const [box] = await storedBoxes(request);
  await request.patch(`${boxesUrl}/${box.id}`, { data: { x: 100 } });

  await drag(page, [700, 250], [750, 350]);
  await expect(page.getByText("Someone else changed this box first")).toBeVisible();
  expect((await storedBoxes(request))[0].x).toBe(100);
});
