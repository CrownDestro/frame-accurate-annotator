import { expect, test } from "@playwright/test";
import { drag, expectNear, openFrame, storedBoxes, testUrl, useEmptyFrames, waitUntilSaved } from "./helpers";

const FRAME = 200;
useEmptyFrames(FRAME, FRAME);

test("draw, move, resize, label and delete are saved", async ({ page, request }) => {
  await drag(page, [600, 200], [800, 300]);
  await waitUntilSaved(page);
  let [box] = await storedBoxes(request, FRAME);
  expectNear(box, [600, 200, 200, 100]);
  expect(box.label).toBe("boat");

  await drag(page, [700, 250], [750, 350]);
  await waitUntilSaved(page);
  [box] = await storedBoxes(request, FRAME);
  expectNear(box, [650, 300, 200, 100]);

  await drag(page, [850, 400], [900, 500]);
  await page.getByRole("button", { name: "vehicle" }).click();
  await waitUntilSaved(page);
  [box] = await storedBoxes(request, FRAME);
  expectNear(box, [650, 300, 250, 200]);
  expect(box.label).toBe("vehicle");

  await page.getByRole("button", { name: "Delete vehicle" }).click();
  await waitUntilSaved(page);
  expect(await storedBoxes(request, FRAME)).toEqual([]);
});

test("a box keeps its place after a window resize and a reload", async ({ page, request }) => {
  await drag(page, [600, 200], [800, 300]);
  await waitUntilSaved(page);
  const before = await storedBoxes(request, FRAME);

  await page.setViewportSize({ width: 700, height: 500 });
  const picture = (await page.locator(".box-layer").boundingBox())!;
  const drawn = (await page.locator(".box > rect").first().boundingBox())!;
  const scale = Math.min(picture.width / 1280, picture.height / 720);
  const left = picture.x + (picture.width - 1280 * scale) / 2;
  expect(Math.abs((drawn.x - left) / scale - before[0].x)).toBeLessThan(5);

  await openFrame(page, FRAME);
  await expect(page.locator(".box > rect")).toHaveCount(1);
  expect(await storedBoxes(request, FRAME)).toEqual(before);
});

test("boxes stay inside the picture and stray clicks are ignored", async ({ page, request }) => {
  await drag(page, [1200, 650], [1500, 900]);
  await waitUntilSaved(page);
  const [box] = await storedBoxes(request, FRAME);
  expectNear(box, [1200, 650, 80, 70]);
  expect(box.x + box.w).toBe(1280);

  await drag(page, [300, 300], [301, 301]);
  expect(await storedBoxes(request, FRAME)).toHaveLength(1);
});

test("a failed save stays visible and can be retried", async ({ page, request }) => {
  await page.route("**/boxes", (route) => route.abort());
  await drag(page, [600, 200], [800, 300]);
  await expect(page.getByText("(Not saved)")).toBeVisible();
  await expect(page.locator(".box > rect").first()).toBeVisible();

  await page.unroute("**/boxes");
  await page.getByRole("button", { name: "Retry" }).click();
  await waitUntilSaved(page);
  expect(await storedBoxes(request, FRAME)).toHaveLength(1);
});

test("a change made by someone else is shown, not overwritten", async ({ page, request }) => {
  await drag(page, [600, 200], [800, 300]);
  await waitUntilSaved(page);
  const [box] = await storedBoxes(request, FRAME);
  await request.patch(`${testUrl()}/${box.id}`, { data: { x: 100 } });

  await drag(page, [700, 250], [750, 350]);
  await expect(page.getByText("Someone else changed this box first")).toBeVisible();
  expect((await storedBoxes(request, FRAME))[0].x).toBe(100);
});
