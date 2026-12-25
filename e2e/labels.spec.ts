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

async function startRename(page: Page, label: string) {
  await page.getByRole("button", { name: `Rename ${label}`, exact: true }).click();
  return page.getByRole("textbox", { name: `Rename ${label}` });
}

test("a rename changes every box, and one undo changes them back", async ({ page, request }) => {
  await addLabel(page, "ferri");
  await addLabel(page, "last");
  await page.getByRole("button", { name: /^\d+ ferri$/ }).click();
  await drag(page, [600, 200], [700, 300]);
  await drag(page, [800, 200], [900, 300]);
  await page.keyboard.press("1");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".readout strong")).toHaveText("101");
  await page.keyboard.press("c");
  await waitUntilSaved(page);
  const before = [...(await storedBoxes(request, 100)), ...(await storedBoxes(request, 101))];
  expect(before.map((box) => box.label)).toEqual(["ferri", "boat", "ferri", "boat"]);
  const order = await shownLabels(page);

  const input = await startRename(page, "ferri");
  await input.fill("ferry");
  await input.press("Enter");
  await waitUntilSaved(page);
  const after = [...(await storedBoxes(request, 100)), ...(await storedBoxes(request, 101))];
  // Only the label changed: same boxes, same places.
  const renamed = before.map((box) => ({ ...box, label: box.label === "ferri" ? "ferry" : box.label }));
  expect(after.map(({ id, frame_index, label, x, y, w, h }) => ({ id, frame_index, label, x, y, w, h }))).toEqual(
    renamed.map(({ id, frame_index, label, x, y, w, h }) => ({ id, frame_index, label, x, y, w, h })),
  );
  expect(await shownLabels(page)).toEqual(order.map((label) => (label === "ferri" ? "ferry" : label)));

  await page.keyboard.press("Control+z");
  await waitUntilSaved(page);
  const undone = [...(await storedBoxes(request, 100)), ...(await storedBoxes(request, 101))];
  expect(undone.map((box) => box.label)).toEqual(["ferri", "boat", "ferri", "boat"]);
  expect(await shownLabels(page)).toEqual(order);
});

test("a rename refuses an empty or used name, and Esc cancels", async ({ page }) => {
  const before = await shownLabels(page);
  const input = await startRename(page, "vehicle");
  await expect(input).toHaveValue("vehicle");
  await input.fill("  ");
  await input.press("Enter");
  await expect(page.getByText("Type a name.")).toBeVisible();
  await input.fill("boat");
  await input.press("Enter");
  await expect(page.getByText('"boat" is already in the list.')).toBeVisible();

  await input.fill("something else");
  await input.press("Escape");
  await expect(input).toBeHidden();
  expect(await shownLabels(page)).toEqual(before);
});

test("clicking a label changes only the selected box", async ({ page, request }) => {
  await drag(page, [600, 200], [700, 300]);
  await drag(page, [800, 200], [900, 300]);
  await page.getByRole("button", { name: "2 vehicle", exact: true }).click();
  await waitUntilSaved(page);
  expect((await storedBoxes(request, FIRST)).map((box) => box.label)).toEqual(["boat", "vehicle"]);
});

test("a rename does not overwrite someone else's change, and says so", async ({ page, request }) => {
  await addLabel(page, "ferri");
  await drag(page, [600, 200], [700, 300]);
  await drag(page, [800, 200], [900, 300]);
  await waitUntilSaved(page);
  const [first] = await storedBoxes(request, FIRST);
  await request.patch(`${testUrl()}/${first.id}`, { data: { label: "their label" } });

  const input = await startRename(page, "ferri");
  await input.fill("ferry");
  await input.press("Enter");
  await waitUntilSaved(page);
  expect((await storedBoxes(request, FIRST)).map((box) => box.label)).toEqual(["their label", "ferry"]);
  // The second box was saved after the conflict, and the message must still be there.
  await expect(page.getByText("Someone else changed this box first")).toBeVisible();
});
