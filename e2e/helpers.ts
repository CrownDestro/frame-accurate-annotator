import { expect, test } from "@playwright/test";
import type { APIRequestContext, Page } from "@playwright/test";

export type Box = {
  id: number;
  frame_index: number;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

let videoId = 0;
let boxesUrl = "";

/** The boxes address of the newest vfr.mp4. */
export function testUrl() {
  return boxesUrl;
}

export async function storedBoxes(request: APIRequestContext, frame: number): Promise<Box[]> {
  return (await request.get(`${boxesUrl}?frame=${frame}`)).json();
}

/** Opens the first frame before each test, and deletes the boxes the test made. */
export function useEmptyFrames(first: number, last: number) {
  async function boxesInRange(request: APIRequestContext) {
    const all: Box[] = await (await request.get(boxesUrl)).json();
    return all.filter((box) => box.frame_index >= first && box.frame_index <= last);
  }

  // Stays false if the frames had boxes already, so someone's saved work is never deleted.
  let wasEmpty = false;

  test.beforeEach(async ({ page, request }) => {
    wasEmpty = false;
    const videos: { id: number; name: string }[] = await (await request.get("/videos")).json();
    videoId = videos.findLast((video) => video.name === "vfr.mp4")!.id;
    boxesUrl = `/videos/${videoId}/boxes`;
    expect(await boxesInRange(request), `frames ${first} to ${last} must be empty`).toEqual([]);
    wasEmpty = true;
    await openFrame(page, first);
  });

  test.afterEach(async ({ request }) => {
    if (!wasEmpty) return;
    for (const box of await boxesInRange(request)) await request.delete(`${boxesUrl}/${box.id}`);
  });
}

export async function expectFrame(page: Page, frame: number) {
  await expect(page.locator(".controls strong")).toHaveText(`Frame ${frame}`);
  await expect(page.locator(".status")).toHaveText("confirmed");
}

export async function openFrame(page: Page, frame: number) {
  await page.goto("/");
  await page.getByLabel("Video", { exact: true }).selectOption(String(videoId));
  // Wait for the new player, because the video that was open before is confirmed too.
  await expect(page.locator("video")).toHaveAttribute("src", `/videos/${videoId}/file`);
  await expect(page.locator(".status")).toHaveText("confirmed");
  await page.getByLabel("Go to frame").fill(String(frame));
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await expectFrame(page, frame);
}

// Drags between two points given in video pixels (the clip is 1280 x 720).
export async function drag(page: Page, from: [number, number], to: [number, number]) {
  const area = (await page.locator(".box-layer").boundingBox())!;
  const scale = Math.min(area.width / 1280, area.height / 720);
  const left = area.x + (area.width - 1280 * scale) / 2;
  const top = area.y + (area.height - 720 * scale) / 2;
  await page.mouse.move(left + from[0] * scale, top + from[1] * scale);
  await page.mouse.down();
  await page.mouse.move(left + to[0] * scale, top + to[1] * scale, { steps: 5 });
  await page.mouse.up();
}

export async function waitUntilSaved(page: Page) {
  await expect(page.getByTestId("save-state")).toHaveText("All changes saved");
}

export function expectNear(box: Box, expected: [number, number, number, number]) {
  // The mouse lands on whole screen pixels, so allow 2 video pixels.
  [box.x, box.y, box.w, box.h].forEach((value, index) =>
    expect(Math.abs(value - expected[index])).toBeLessThanOrEqual(2),
  );
}
