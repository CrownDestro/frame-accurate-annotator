// The strip that scripts/make_clips.sh draws: 12 cells of 40 px, lowest bit on the left.
const STRIP = { x: 40, y: 640, cell: 40, bits: 12 };

const canvas = document.createElement("canvas");
canvas.width = STRIP.cell * STRIP.bits;
canvas.height = STRIP.cell;
const context = canvas.getContext("2d", { willReadFrequently: true })!;

const nextPaint = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** Reads the frame number from the picture on screen, without using any time or seek result. */
export async function readFrameNumber(video: HTMLVideoElement) {
  // Give the browser time to put the new picture on screen.
  await nextPaint();
  await nextPaint();

  const { width, height } = canvas;
  context.drawImage(video, STRIP.x, STRIP.y, width, height, 0, 0, width, height);
  let number = 0;
  for (let bit = 0; bit < STRIP.bits; bit++) {
    const middle = bit * STRIP.cell + STRIP.cell / 2;
    const [red] = context.getImageData(middle, height / 2, 1, 1).data;
    if (red > 127) number += 2 ** bit;
  }
  return number;
}
