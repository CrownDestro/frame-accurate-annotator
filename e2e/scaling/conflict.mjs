// Two separate browser sessions move the same box on frame 200 of vfr.mp4.
import { BASE, browser, videoId, waitForFrame } from "./tools.mjs";

const id = await videoId("vfr.mp4");
const boxes = `${BASE}/videos/${id}/boxes`;
const stored = async () => (await (await fetch(`${boxes}?frame=200`)).json())[0];
await fetch(boxes, { method: "POST", headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ frame_index: 200, label: "boat", x: 600, y: 200, w: 200, h: 100 }) });

async function open(name) {
  const page = await (await browser.newContext()).newPage();
  page.on("response", async (response) => {
    if (response.request().method() !== "PATCH") return;
    console.log(`${name} sent ${response.request().postData()}`);
    console.log(`${name} got ${response.status()} ${await response.text()}`);
  });
  await page.goto(`${BASE}/?video=${id}&frame=200`);
  await waitForFrame(page, 200);
  await page.locator(".box > rect").waitFor();
  return page;
}

async function move(page, dx) {
  const area = await page.locator(".box > rect").first().boundingBox();
  const picture = await page.locator(".box-layer").boundingBox();
  const [x, y] = [area.x + area.width / 2, area.y + area.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + (dx * picture.width) / 1280, y, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(500);
}

const see = async (name, page) => console.log(`${name} sees x=${await page.locator(".box > rect").first().getAttribute("x")}, ` +
  `message: ${(await page.locator("aside [role=alert]").allTextContents())[0] ?? "none"}`);

const [asha, ravi] = [await open("Asha"), await open("Ravi")];
console.log("stored at the start:", JSON.stringify(await stored()));
await move(asha, 100);
await see("Asha", asha);
console.log("(before Ravi saves)");
await see("Ravi", ravi);
await move(ravi, -300);
await see("Ravi", ravi);
await see("Asha", asha);
console.log("stored at the end:", JSON.stringify(await stored()));
await browser.close();
