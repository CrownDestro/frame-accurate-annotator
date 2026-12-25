// Jump times over 8 seeds of the self-check: 20 jumps on each of the two test clips.
import { BASE, browser, median } from "./tools.mjs";

const page = await browser.newPage();
await page.goto(`${BASE}/selfcheck`);
const jumps = [];
for (let seed = 1; seed <= 8; seed++) {
  await page.getByLabel("Random seed").fill(String(seed));
  await page.getByRole("button", { name: "Run 20" }).click();
  await page.waitForFunction((n) => {
    const report = document.querySelector("[data-testid=report]");
    return report && JSON.parse(report.textContent).seed === n &&
      document.querySelector("[role=status]").textContent === "Finished";
  }, seed);
  for (const result of JSON.parse(await page.getByTestId("report").textContent()).results) jumps.push(...result.jumps);
}
const times = jumps.map((jump) => jump.ms);
const wrong = jumps.filter((jump) => jump.requested !== jump.picture || jump.app !== jump.picture).length;
console.log(`${jumps.length} jumps: median ${median(times)} ms, slowest ${Math.max(...times)} ms, wrong ${wrong}`);
console.log(`all times in ms: ${times.join(" ")}`);
await browser.close();
