import { useState } from "react";
import type { FormEvent } from "react";
import type { Rect, VideoDetails } from "./api";
import BoxLayer from "./BoxLayer";
import BoxList from "./BoxList";
import { useBoxes } from "./useBoxes";
import { useFrameSeek } from "./useFrameSeek";

const PHASE_WORDS = { seeking: "seeking", playing: "playing", ready: "confirmed" };
const FIRST_LABELS = ["boat", "vehicle"];
const COLOURS = ["#ffb000", "#00c2ff", "#ff5fa2", "#7ee081", "#c79bff", "#ff7a45"];

export default function Player({ video }: { video: VideoDetails }) {
  const { videoRef, frame, requested, phase, isMismatch, seekTo, handlePlay, handlePause } =
    useFrameSeek(video.frame_times);
  const { boxes, hasUnsaved, error, addBox, changeBox, removeBox, retry } = useBoxes(video.id);
  const [jumpText, setJumpText] = useState("");
  const [addedLabels, setAddedLabels] = useState<string[]>([]);
  const [newBoxLabel, setNewBoxLabel] = useState(FIRST_LABELS[0]);
  const [selectedKey, setSelectedKey] = useState<number | null>(null);

  const lastFrame = video.frame_count - 1;
  const isLocked = phase !== "ready";
  const frameBoxes = boxes.filter((box) => box.frame_index === frame);
  // Looked up among this frame's boxes, so a box on another frame can never be changed.
  const selected = isLocked ? undefined : frameBoxes.find((box) => box.key === selectedKey);
  const labels = [...new Set([...FIRST_LABELS, ...addedLabels, ...boxes.map((box) => box.label)])];
  const colourOf = (label: string) => COLOURS[labels.indexOf(label) % COLOURS.length];

  function handleJump(event: FormEvent) {
    event.preventDefault();
    if (jumpText !== "") seekTo(Number(jumpText));
  }

  function togglePlay() {
    const element = videoRef.current!;
    if (element.paused) element.play();
    else element.pause();
  }

  function chooseLabel(label: string) {
    setNewBoxLabel(label);
    if (selected && selected.label !== label) changeBox(selected.key, { label });
  }

  function addLabel(label: string) {
    setAddedLabels([...addedLabels, label]);
    chooseLabel(label);
  }

  function drawBox(rect: Rect) {
    // frame is the one the browser confirmed, not the one that was requested.
    setSelectedKey(addBox({ ...rect, frame_index: frame, label: newBoxLabel }));
  }

  return (
    <section>
      <h2>{video.name}</h2>
      <div className="editor">
        <div className="stage">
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
          {/* Not on the page while locked, so nothing can be drawn on an unconfirmed frame.
              The key drops a half-finished drag if the frame changes. */}
          {!isLocked && (
            <BoxLayer
              key={frame}
              width={video.width}
              height={video.height}
              boxes={frameBoxes}
              selectedKey={selected?.key ?? null}
              colourOf={colourOf}
              onSelect={setSelectedKey}
              onDraw={drawBox}
              onChange={changeBox}
            />
          )}
        </div>
        <BoxList
          labels={labels}
          currentLabel={selected?.label ?? newBoxLabel}
          boxes={frameBoxes}
          selectedKey={selected?.key ?? null}
          isLocked={isLocked}
          colourOf={colourOf}
          onChooseLabel={chooseLabel}
          onAddLabel={addLabel}
          onSelect={setSelectedKey}
          onDelete={removeBox}
        />
      </div>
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
        <span data-testid="save-state">{hasUnsaved ? "Not all changes are saved" : "All changes saved"}</span>
      </div>
      {error && (
        <p role="alert">
          {error} {boxes.some((box) => box.state === "failed") && <button onClick={retry}>Retry</button>}
        </p>
      )}
      {isMismatch && (
        <p role="alert">
          You asked for frame {requested}, but the browser is showing frame {frame}.
        </p>
      )}
    </section>
  );
}
