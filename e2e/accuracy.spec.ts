import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// RUN_NAME picks the file names in results/, for example v1.
const runName = process.env.RUN_NAME ?? "latest";
const resultsFolder = new URL("../results/", import.meta.url);

type Jump = { requested: number; app: number; picture: number; ms: number };
type Report = { results: { clip: string; jumps: Jump[] }[] };

for (const [button, fileName] of [
  ["Run 20 random jumps", "jumps"],
  ["Check every frame", "every_frame"],
]) {
  test(button, async ({ page }) => {
    await page.goto("/selfcheck");
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByRole("status")).toHaveText("Finished", { timeout: 290_000 });
    const text = await page.getByTestId("report").textContent();

    // Save first, so a failing run is on file too.
    mkdirSync(resultsFolder, { recursive: true });
    writeFileSync(new URL(`${runName}_${fileName}.json`, resultsFolder), text + "\n");

    const report: Report = JSON.parse(text!);
    for (const { clip, jumps } of report.results) {
      const misses = jumps.filter((jump) => jump.requested !== jump.picture);
      const wrongNumbers = jumps.filter((jump) => jump.app !== jump.picture);
      console.log(
        `${clip}: ${jumps.length} jumps, ${misses.length} landed on another frame, ` +
          `${wrongNumbers.length} showed a wrong number`,
      );
      expect.soft(misses, `${clip}: jumps that landed on another frame`).toEqual([]);
      expect.soft(wrongNumbers, `${clip}: wrong frame numbers`).toEqual([]);
    }
  });
}
