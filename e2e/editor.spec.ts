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
  await page.getByRole("button", { name: "2 vehicle", exact: true }).click();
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

test("Shift + drag draws a new box on top of an existing one", async ({ page, request }) => {
  await drag(page, [400, 200], [800, 500]);
  await waitUntilSaved(page);
  const [first] = await storedBoxes(request, FRAME);

  // Without Shift this drag moves the box. With Shift it draws, also from a corner handle.
  await drag(page, [500, 300], [600, 400]);
  await page.keyboard.press("Control+z");
  await waitUntilSaved(page);
  await page.keyboard.down("Shift");
  await drag(page, [500, 300], [600, 400]);
  await drag(page, [800, 500], [900, 600]);
  await page.keyboard.up("Shift");
  await waitUntilSaved(page);

  const boxes = await storedBoxes(request, FRAME);
  expect(boxes).toHaveLength(3);
  const same = boxes.find((box) => box.id === first.id)!;
  expectNear(same, [first.x, first.y, first.w, first.h]);
  expectNear(boxes[1], [500, 300, 100, 100]);
  expectNear(boxes[2], [800, 500, 100, 100]);
});
