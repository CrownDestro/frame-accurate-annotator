import { chromium } from "@playwright/test";

export const BASE = process.env.BASE_URL ?? "http://localhost:8010";
export const browser = await chromium.launch({ channel: "chrome" });

export async function videoId(name) {
  return (await (await fetch(`${BASE}/videos`)).json()).findLast((video) => video.name === name).id;
}

export function median(values) {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
}

export async function waitForFrame(page, frame) {
  await page.waitForFunction(
    (n) => document.querySelector(".readout strong")?.textContent === String(n) &&
      document.querySelector(".status").textContent === "confirmed", frame);
}
