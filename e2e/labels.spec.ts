import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { drag, storedBoxes, testUrl, useEmptyFrames, waitUntilSaved } from "./helpers";

const FIRST = 100;
const LAST = 130;
useEmptyFrames(FIRST, LAST);

function shownLabels(page: Page) {
  return page.locator(".labels .item span:last-child").allTextContents();
}

async function addLabel(page: Page, name: string) {
  await page.getByLabel("New label").fill(name);
  await page.keyboard.press("Enter");
}

test("a new label goes to the bottom and stays there", async ({ page, request }) => {
  const box = { frame_index: FIRST, label: "saved earlier", x: 10, y: 10, w: 50, h: 50 };
  await request.post(testUrl(), { data: box });
  // The address is written just after the frame is confirmed, and the reload depends on it.
  await expect(page).toHaveURL(/frame=100$/);
  await page.reload();
  await expect(page.locator(".labels")).toContainText("saved earlier");
  const before = await shownLabels(page);

  await addLabel(page, "first new");
  expect(await shownLabels(page)).toEqual([...before, "first new"]);
  await drag(page, [600, 200], [800, 300]);
  await addLabel(page, "second new");
  await waitUntilSaved(page);
  expect(await shownLabels(page)).toEqual([...before, "first new", "second new"]);

  // A name that is already there is chosen, not added again.
  await addLabel(page, "saved earlier");
  expect(await shownLabels(page)).toEqual([...before, "first new", "second new"]);
});
