import { expect, test } from "@playwright/test";
import { expectFrame } from "./helpers";

const picker = "select";

test("the ferry demo opens first and clips are grouped", async ({ page, request }) => {
  await page.goto("/");
  await expectFrame(page, 0);
  await expect(page.locator(`${picker} option:checked`)).toContainText("ferry_demo.mp4");

  const videos: { id: number; name: string; frame_count: number }[] = await (await request.get("/videos")).json();
  for (const { id, name, frame_count } of videos) {
    const isTestClip = ["cfr_2997.mp4", "vfr.mp4"].includes(name);
    const group = page.locator(`optgroup[label="${isTestClip ? "Accuracy test clips" : "Videos"}"]`);
    const option = group.locator(`option[value="${id}"]`);
    await expect(option).toContainText(`${frame_count} frames`);
    const isRepeated = videos.filter((video) => video.name === name).length > 1;
    if (isRepeated) await expect(option).toContainText(`#${id}`);
    else await expect(option).not.toContainText("#");
  }
});

test("arrow keys change the frame after a clip is picked", async ({ page }) => {
  await page.goto("/");
  await expectFrame(page, 0);
  await page.keyboard.press("ArrowRight");
  await expectFrame(page, 1);
  const clip = page.locator('optgroup[label="Accuracy test clips"] option').first();
  await page.locator(picker).selectOption((await clip.getAttribute("value"))!);
  await expectFrame(page, 0);
  await page.keyboard.press("ArrowRight");
  await expectFrame(page, 1);
});

test("a new upload opens by itself", async ({ page }) => {
  await page.goto("/");
  await expectFrame(page, 0);
  const clip = page.locator('optgroup[label="Accuracy test clips"] option').first();
  const id = Number(await clip.getAttribute("value"));

  // Answers with a clip that is already there, so the test leaves no new video behind.
  await page.route("**/videos", (route) =>
    route.request().method() === "POST" ? route.fulfill({ json: { id, frame_count: 1 } }) : route.continue(),
  );
  await page.locator('input[type="file"]').setInputFiles("../samples/cfr_2997.mp4");
  await expect(page.locator("video")).toHaveAttribute("src", `/videos/${id}/file`);
  await expect(page.locator(picker)).toHaveValue(String(id));
});

test("a reload returns to the same video and frame", async ({ page }) => {
  await page.goto("/");
  await expectFrame(page, 0);
  const id = (await page.locator('optgroup[label="Accuracy test clips"] option').last().getAttribute("value"))!;
  await page.getByLabel("Video", { exact: true }).selectOption(id);
  await expect(page).toHaveURL(`/?video=${id}&frame=0`);

  // Like holding the key down: about 30 frames a second, more than Chrome allows address changes.
  for (let i = 0; i < 260; i++) {
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(30);
  }
  await expect(page.locator(".status")).toHaveText("confirmed");
  const frame = Number(await page.locator(".readout strong").textContent());
  expect(frame).toBeGreaterThan(200);
  await expect(page).toHaveURL(`/?video=${id}&frame=${frame}`);

  await page.reload();
  await expectFrame(page, frame);
  await expect(page.locator("select")).toHaveValue(id);
});

test("a wrong address shows a message or the nearest frame", async ({ page }) => {
  await page.goto("/?video=999999");
  await expect(page.getByText("There is no video with id 999999.")).toBeVisible();

  await page.goto("/");
  await expectFrame(page, 0);
  const id = await page.locator("select").inputValue();
  await page.goto(`/?video=${id}&frame=99999`);
  await expectFrame(page, 449);
  await page.goto(`/?video=${id}&frame=abc`);
  await expectFrame(page, 0);
});

test("shortcuts open in a dialog that Esc closes", async ({ page }) => {
  await page.goto("/");
  await expectFrame(page, 0);
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await page.keyboard.press("?");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Shift + drag");

  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  // The arrow did nothing while the dialog was open, and works again now.
  await page.keyboard.press("ArrowRight");
  await expectFrame(page, 1);

  await page.getByRole("button", { name: "Shortcuts" }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
});

// The last two are about what a browser window leaves on the first two screens.
for (const [width, height] of [[1366, 768], [1920, 1080], [1366, 650], [1920, 960]]) {
  test(`everything fits without scrolling at ${width} x ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expectFrame(page, 0);

    const parts = [".top-bar", ".readout", ".stage", "input[type=range]", ".row", "aside"];
    let bottomOfPart = 0;
    for (const part of parts) {
      const area = (await page.locator(part).boundingBox())!;
      expect(area.x + area.width, `${part} right edge`).toBeLessThanOrEqual(width);
      expect(area.y + area.height, `${part} bottom edge`).toBeLessThanOrEqual(height);
      if (part !== "aside") {
        // Each part starts below the one before, so nothing is covered.
        expect(area.y, `${part} top edge`).toBeGreaterThanOrEqual(bottomOfPart);
        bottomOfPart = area.y + area.height;
      }
    }
    const scrolls = await page.evaluate(() =>
      [document.documentElement, document.querySelector("aside")!].map((part) => part.scrollHeight > part.clientHeight),
    );
    expect(scrolls).toEqual([false, false]);

    // Every control is on the same line: one row under the video.
    const middles = await page.locator(".row button").evaluateAll((buttons) =>
      buttons.map((button) => {
        const { top, height } = button.getBoundingClientRect();
        return top + height / 2;
      }),
    );
    expect(Math.max(...middles) - Math.min(...middles)).toBeLessThanOrEqual(2);

    // No black bars: the stage has the shape of the clip, and the box layer covers exactly the picture.
    const picture = (await page.locator("video").boundingBox())!;
    expect(Math.abs(picture.width / picture.height - 1280 / 720)).toBeLessThan(0.01);
    expect(await page.locator(".box-layer").boundingBox()).toEqual(picture);
  });
}

test("the slider seeks, then gives the arrow keys back", async ({ page }) => {
  await page.goto("/");
  await expectFrame(page, 0);
  const slider = page.getByLabel("Frame position");
  const area = (await slider.boundingBox())!;
  const middle = area.y + area.height / 2;

  await page.mouse.move(area.x + 8, middle);
  await page.mouse.down();
  await page.mouse.move(area.x + area.width / 2, middle, { steps: 20 });
  // While it is held, it stays under the pointer and the picture follows.
  await expect(page.locator(".readout strong")).toHaveText(await slider.inputValue());
  expect(Math.abs(Number(await slider.inputValue()) - 224)).toBeLessThanOrEqual(5);

  // Released away from the slider, as people often do.
  await page.mouse.move(area.x + area.width / 4, middle - 200, { steps: 5 });
  const chosen = Number(await slider.inputValue());
  await page.mouse.up();
  await expectFrame(page, chosen);
  await expect(slider).not.toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expectFrame(page, chosen + 1);
  await expect(slider).toHaveValue(String(chosen + 1));
});

test("the play button changes to pause while playing", async ({ page }) => {
  await page.goto("/");
  await expectFrame(page, 0);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  await expect(page.locator(".status")).toHaveText("playing");
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.locator(".status")).toHaveText("confirmed");
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeVisible();
});
