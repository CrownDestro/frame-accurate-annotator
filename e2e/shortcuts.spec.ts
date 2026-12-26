import { expect, test } from "@playwright/test";
import { drag, expectFrame, storedBoxes, useEmptyFrames, waitUntilSaved } from "./helpers";

const FIRST = 100;
const LAST = 130;
useEmptyFrames(FIRST, LAST);

test("keys move between frames", async ({ page }) => {
  await page.keyboard.press("ArrowRight");
  await expectFrame(page, 101);
  await page.keyboard.press("Shift+ArrowRight");
  await expectFrame(page, 106);
  await page.keyboard.press("ArrowLeft");
  await expectFrame(page, 105);
  await page.keyboard.press("g");
  await page.keyboard.type("110");
  await page.keyboard.press("Enter");
  await expectFrame(page, 110);
  await page.keyboard.press("ArrowRight");
  await expectFrame(page, 111);
});

test("Space plays even just after a button was clicked", async ({ page }) => {
  await page.getByRole("button", { name: "Forward" }).click();
  await expectFrame(page, 101);
  await page.keyboard.press("Space");
  await expect(page.locator(".status")).toHaveText("playing");
  await page.keyboard.press("Space");
  await expect(page.locator(".status")).toHaveText("confirmed");
});

test("label, nudge, select and delete with keys", async ({ page, request }) => {
  await drag(page, [600, 200], [800, 300]);
  await page.keyboard.press("2");
  await waitUntilSaved(page);
  const [box] = await storedBoxes(request, FIRST);
  expect(box.label).toBe("vehicle");

  for (let i = 0; i < 5; i++) await page.keyboard.press("Alt+ArrowLeft");
  await page.keyboard.press("Alt+ArrowDown");
  await waitUntilSaved(page);
  expect((await storedBoxes(request, FIRST))[0]).toMatchObject({ x: box.x - 5, y: box.y + 1 });
  await expectFrame(page, FIRST);

  await drag(page, [900, 200], [1000, 300]);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Delete");
  await waitUntilSaved(page);
  const left = await storedBoxes(request, FIRST);
  expect(left).toHaveLength(1);
  expect(left[0].id).not.toBe(box.id);
});

test("undo reverses draw, move, relabel, delete and copy", async ({ page, request }) => {
  const shapes = async (frame: number) =>
    (await storedBoxes(request, frame)).map(({ label, x, y, w, h }) => ({ label, x, y, w, h }));
  const undo = async () => {
    await page.keyboard.press("Control+z");
    await waitUntilSaved(page);
  };

  await drag(page, [600, 200], [800, 300]);
  await waitUntilSaved(page);
  const drawn = await shapes(FIRST);
  await drag(page, [700, 250], [750, 350]);
  await page.keyboard.press("2");
  await page.keyboard.press("Delete");
  await waitUntilSaved(page);
  expect(await shapes(FIRST)).toEqual([]);

  await undo();
  expect((await shapes(FIRST))[0].label).toBe("vehicle");
  await undo();
  expect((await shapes(FIRST))[0].label).toBe("boat");
  await undo();
  expect(await shapes(FIRST)).toEqual(drawn);

  await page.keyboard.press("ArrowRight");
  await expectFrame(page, 101);
  await page.keyboard.press("c");
  await waitUntilSaved(page);
  expect(await shapes(101)).toEqual(drawn);
  await undo();
  expect(await shapes(101)).toEqual([]);

  // The next change to undo is on frame 100, so the player goes back there.
  await undo();
  await expectFrame(page, FIRST);
  expect(await shapes(FIRST)).toEqual([]);
});

test("copy asks first when the frame already has boxes", async ({ page, request }) => {
  await page.keyboard.press("c");
  await expect(page.getByText("The previous frame has no boxes to copy.")).toBeVisible();

  await drag(page, [600, 200], [800, 300]);
  await page.keyboard.press("ArrowRight");
  await expectFrame(page, 101);
  await page.keyboard.press("c");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.keyboard.press("c");
  await waitUntilSaved(page);
  expect(await storedBoxes(request, 101)).toHaveLength(1);
});

test("boxes can be carried across 30 frames", async ({ page, request }) => {
  await drag(page, [600, 200], [800, 300]);
  await drag(page, [900, 200], [1000, 300]);
  for (let frame = FIRST + 1; frame <= LAST; frame++) {
    await page.keyboard.press("ArrowRight");
    await expectFrame(page, frame);
    await page.keyboard.press("c");
  }
  await waitUntilSaved(page);
  for (let frame = FIRST; frame <= LAST; frame++) {
    expect(await storedBoxes(request, frame), `frame ${frame}`).toHaveLength(2);
  }
});

test("letters typed in a text field are not shortcuts", async ({ page }) => {
  await page.getByLabel("New label").fill("");
  await page.getByLabel("New label").pressSequentially("cargo 2");
  await expect(page.getByLabel("New label")).toHaveValue("cargo 2");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: /^\d+ cargo 2$/ })).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expectFrame(page, 101);
});

test("a change made during a save is not called saved too early", async ({ page, request }) => {
  await drag(page, [600, 200], [800, 300]);
  await waitUntilSaved(page);
  const [box] = await storedBoxes(request, FIRST);

  await page.route("**/boxes/*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });
  const firstSave = page.waitForRequest((sent) => sent.method() === "PATCH");
  await page.keyboard.press("Alt+ArrowRight");
  await firstSave;
  await page.keyboard.press("Alt+ArrowRight");
  await waitUntilSaved(page);
  expect((await storedBoxes(request, FIRST))[0].x).toBe(box.x + 2);
});
