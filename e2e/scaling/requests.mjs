// Lists every address that each page asks for outside the app.
import { BASE, browser } from "./tools.mjs";

for (const path of ["/", "/selfcheck", "/docs"]) {
  const page = await browser.newPage();
  const all = [];
  page.on("request", (request) => all.push(request.url()));
  await page.goto(BASE + path);
  await page.waitForTimeout(2500);
  const outside = all.filter((url) => !url.startsWith(BASE) && !/^(data|blob):/.test(url));
  console.log(`${path}: ${all.length} requests, ${outside.length} outside`, outside.join(" "));
  await page.close();
}
await browser.close();
