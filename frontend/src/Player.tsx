import { useState } from "react";
import type { FormEvent } from "react";
import type { VideoDetails } from "./api";
import { useFrameSeek } from "./useFrameSeek";

export default function Player({ video }: { video: VideoDetails }) {
  const { videoRef, frame, seekTo, followPlayback } = useFrameSeek(video.frame_times);
  const [jumpText, setJumpText] = useState("");
  const lastFrame = video.frame_count - 1;

  function handleJump(event: FormEvent) {
    event.preventDefault();
    if (jumpText !== "") seekTo(Number(jumpText));
  }

  function togglePlay() {
    const element = videoRef.current!;
    if (element.paused) element.play();
    else element.pause();
  }

  return (
    <section>
      <h2>{video.name}</h2>
      <video
        ref={videoRef}
        className="picture"
        src={`/videos/${video.id}/file`}
        preload="auto"
        muted
        playsInline
        onTimeUpdate={followPlayback}
      />
      <div className="controls">
        <button onClick={() => seekTo(frame - 1)}>← Back</button>
        <button onClick={togglePlay}>Play / pause</button>
        <button onClick={() => seekTo(frame + 1)}>Forward →</button>
        <strong>Frame {frame}</strong> of 0 to {lastFrame}
        <form onSubmit={handleJump}>
          <label>
            Go to frame{" "}
            <input
              type="number"
              min={0}
              max={lastFrame}
              value={jumpText}
              onChange={(event) => setJumpText(event.target.value)}
            />
          </label>
          <button>Go</button>
        </form>
      </div>
    </section>
  );
}
