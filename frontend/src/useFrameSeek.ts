import { useRef, useState } from "react";

export const SEEK_METHOD = "v1: seek to n / fps, no check";

export function useFrameSeek(frameTimes: number[]) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [frame, setFrame] = useState(0);

  function averageFps() {
    return frameTimes.length / videoRef.current!.duration;
  }

  async function seekTo(target: number) {
    const video = videoRef.current!;
    const n = Math.min(Math.max(target, 0), frameTimes.length - 1);
    const seeked = new Promise((resolve) =>
      video.addEventListener("seeked", resolve, { once: true }),
    );
    video.currentTime = n / averageFps();
    await seeked;
    setFrame(n);
    return n;
  }

  function followPlayback() {
    if (!videoRef.current!.paused) {
      setFrame(Math.floor(videoRef.current!.currentTime * averageFps()));
    }
  }

  return { videoRef, frame, seekTo, followPlayback };
}
