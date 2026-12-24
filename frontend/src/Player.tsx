import { useState } from "react";
import type { FormEvent } from "react";
import type { VideoDetails } from "./api";
import { useFrameSeek } from "./useFrameSeek";

const PHASE_WORDS = { seeking: "seeking", playing: "playing", ready: "confirmed" };

export default function Player({ video }: { video: VideoDetails }) {
  const { videoRef, frame, requested, phase, isMismatch, seekTo, handlePlay, handlePause } =
    useFrameSeek(video.frame_times);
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
        onLoadedData={() => seekTo(0)}
        onPlay={handlePlay}
        onPause={handlePause}
      />
      <div className="controls">
        <button onClick={() => seekTo(frame - 1)}>← Back</button>
        <button onClick={togglePlay}>Play / pause</button>
        <button onClick={() => seekTo(frame + 1)}>Forward →</button>
        <span>
          <strong>Frame {frame}</strong> of 0 to {lastFrame}
        </span>
        <span className={`status ${isMismatch ? "mismatch" : phase}`}>
          {isMismatch ? "different frame" : PHASE_WORDS[phase]}
        </span>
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
      {isMismatch && (
        <p role="alert">
          You asked for frame {requested}, but the browser is showing frame {frame}.
        </p>
      )}
    </section>
  );
}
