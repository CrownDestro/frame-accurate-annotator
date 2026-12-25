// The page address holds the open video and frame, such as ?video=5&frame=120,
// so a reload comes back to the same place.

export function videoInAddress() {
  return new URLSearchParams(window.location.search).get("video");
}

/** The frame to start on: 0 unless the address is about this video. */
export function frameInAddress(videoId: number) {
  const address = new URLSearchParams(window.location.search);
  if (address.get("video") !== String(videoId)) return 0;
  return Math.trunc(Number(address.get("frame"))) || 0;
}

export function writeAddress(videoId: number, frame: number) {
  window.history.replaceState(null, "", `?video=${videoId}&frame=${frame}`);
}
