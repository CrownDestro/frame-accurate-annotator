import { useEffect, useRef, useState } from "react";

const LONGEST_WAIT_MS = 200;

export const SEEK_METHOD = "v3: v2, with clips re-encoded without B-frames";

type Phase = "seeking" | "playing" | "ready";

function findNearestFrame(frameTimes: number[], mediaTime: number) {
  let nearest = 0;
  frameTimes.forEach((time, index) => {
    if (Math.abs(time - mediaTime) < Math.abs(frameTimes[nearest] - mediaTime)) nearest = index;
  });
  return nearest;
}

/** Finishes when the seek is over and the browser has shown a picture for it. */
async function seekVideo(video: HTMLVideoElement, time: number) {
  // Going to the time the video is already at shows no new picture, so waiting would never end.
  // The picture on screen was confirmed when it first appeared.
  if (Math.abs(video.currentTime - time) < 0.0001) return;

  const seeked = new Promise((resolve) =>
    video.addEventListener("seeked", resolve, { once: true }),
  );
  const pictureShown = new Promise((resolve) => video.requestVideoFrameCallback(resolve));
  video.currentTime = time;
  await Promise.all([seeked, pictureShown]);
}

export function useFrameSeek(frameTimes: number[]) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const isSeeking = useRef(false);
  const nextTarget = useRef<number | null>(null);
  // The frame the browser says is on screen. A ref as well as state,
  // because code that waits for a seek needs the newest value at once.
  const shownFrame = useRef(0);
  const [frame, setFrame] = useState(0);
  const [requested, setRequested] = useState(0);
  const [phase, setPhase] = useState<Phase>("seeking");

  // Look at every picture the browser shows, so the number can never be a guess.
  useEffect(() => {
    const video = videoRef.current!;
    function onPicture(_now: number, metadata: VideoFrameCallbackMetadata) {
      shownFrame.current = findNearestFrame(frameTimes, metadata.mediaTime);
      setFrame(shownFrame.current);
      handle = video.requestVideoFrameCallback(onPicture);
    }
    let handle = video.requestVideoFrameCallback(onPicture);
    return () => video.cancelVideoFrameCallback(handle);
  }, [frameTimes]);

  function middleOf(n: number) {
    const end = frameTimes[n + 1] ?? videoRef.current!.duration;
    // The browser cannot go past the end of the video.
    return Math.min((frameTimes[n] + end) / 2, videoRef.current!.duration);
  }

  // The browser can report the picture from before a seek late, just after the seek. The right
  // one then follows. If it does not come in time, the frame really shown stays, with a warning.
  async function waitForPictureOf(n: number) {
    const giveUpAt = performance.now() + LONGEST_WAIT_MS;
    while (shownFrame.current !== n && nextTarget.current === null && performance.now() < giveUpAt) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  }

  async function seekTo(target: number) {
    nextTarget.current = Math.min(Math.max(target, 0), frameTimes.length - 1);
    // One seek at a time. The loop below picks up the newest target when it is free.
    if (isSeeking.current) return;

    isSeeking.current = true;
    setPhase("seeking");
    const video = videoRef.current!;
    video.pause();
    while (nextTarget.current !== null) {
      const n: number = nextTarget.current;
      nextTarget.current = null;
      setRequested(n);
      await seekVideo(video, middleOf(n));
      await waitForPictureOf(n);
    }
    isSeeking.current = false;
    // Play may have been pressed during the wait, and drawing must stay locked then.
    setPhase(video.paused ? "ready" : "playing");
  }

  function handlePlay() {
    setPhase("playing");
  }

  function handlePause() {
    // Playback can stop between two pictures, so confirm the frame again.
    if (!isSeeking.current) seekTo(shownFrame.current);
  }

  const isMismatch = phase === "ready" && frame !== requested;
  return { videoRef, frame, shownFrame, requested, phase, isMismatch, seekTo, handlePlay, handlePause };
}
