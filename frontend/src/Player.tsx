import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { Rect, VideoDetails } from "./api";
import { frameInAddress, writeAddress } from "./address";
import BoxLayer from "./BoxLayer";
import BoxList from "./BoxList";
import Controls from "./Controls";
import LabelList from "./LabelList";
import { ShortcutHelp, useShortcuts } from "./Shortcuts";
import { useBoxes } from "./useBoxes";
import { useFrameSeek } from "./useFrameSeek";

const PHASE_WORDS = { seeking: "seeking", playing: "playing", ready: "confirmed" };
const FIRST_LABELS = ["boat", "vehicle"];
const COLOURS = ["#ffb000", "#00a3d9", "#e0468a", "#3f9e4d", "#8b5cf6", "#e8612c"];

export default function Player({ video }: { video: VideoDetails }) {
  const { videoRef, frame, requested, phase, isMismatch, seekTo, handlePlay, handlePause } =
    useFrameSeek(video.frame_times);
  const { boxes, isLoaded, hasUnsaved, error, addBoxes, changeBox, removeBox, renameLabel, undo, retry } =
    useBoxes(video.id);
  const jumpInput = useRef<HTMLInputElement>(null);
  const helpDialog = useRef<HTMLDialogElement>(null);
  const [listedLabels, setListedLabels] = useState(FIRST_LABELS);
  const [newBoxLabel, setNewBoxLabel] = useState(FIRST_LABELS[0]);
  const [selectedKey, setSelectedKey] = useState<number | null>(null);
  const [notice, setNotice] = useState({ frame: 0, text: "" });

  const lastFrame = video.frame_count - 1;
  const isLocked = phase !== "ready" || !isLoaded;
  const frameBoxes = boxes.filter((box) => box.frame_index === frame);
  // Looked up among this frame's boxes, so a box on another frame can never be changed.
  const selected = isLocked ? undefined : frameBoxes.find((box) => box.key === selectedKey);
  const labels = [...new Set([...listedLabels, ...boxes.map((box) => box.label)])];
  const colourOf = (label: string) => COLOURS[labels.indexOf(label) % COLOURS.length];

  // Waits until the frame rests, because Chrome ignores very frequent address changes.
  useEffect(() => {
    if (phase !== "ready") return;
    const timer = setTimeout(() => writeAddress(video.id, frame), 200);
    return () => clearTimeout(timer);
  }, [phase, video.id, frame]);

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
    // Keeps the order on screen and puts the new label last.
    setListedLabels([...labels, label]);
    chooseLabel(label);
  }

  function renameEverywhere(from: string, to: string) {
    const swap = (old: string, name: string) => {
      setListedLabels((list) => list.map((label) => (label === old ? name : label)));
      setNewBoxLabel((label) => (label === old ? name : label));
    };
    // Fixes the order on screen first, so the renamed label keeps its place.
    setListedLabels(labels);
    swap(from, to);
    renameLabel(from, to, () => swap(to, from));
  }

  function drawBox(rect: Rect) {
    // frame is the one the browser confirmed, not the one that was requested.
    const [key] = addBoxes([{ ...rect, frame_index: frame, label: newBoxLabel }]);
    setSelectedKey(key);
  }

  function copyPrevious() {
    if (isLocked) return;
    const previous = boxes.filter((box) => box.frame_index === frame - 1);
    if (previous.length === 0) {
      setNotice({ frame, text: "The previous frame has no boxes to copy." });
      return;
    }
    const question = "This frame already has boxes. Add copies of the previous frame's boxes too?";
    if (frameBoxes.length > 0 && !window.confirm(question)) return;
    const copies = previous.map(({ label, x, y, w, h }) => ({ frame_index: frame, label, x, y, w, h }));
    setSelectedKey(addBoxes(copies)[0]);
    setNotice({ frame, text: `Copied ${copies.length} from frame ${frame - 1}.` });
  }

  function selectNext() {
    if (isLocked || frameBoxes.length === 0) return false;
    // With nothing selected indexOf gives -1, so this starts at the first box.
    const next = (frameBoxes.indexOf(selected!) + 1) % frameBoxes.length;
    setSelectedKey(frameBoxes[next].key);
    return true;
  }

  function nudge(dx: number, dy: number) {
    if (!selected) return;
    const x = Math.min(Math.max(selected.x + dx, 0), video.width - selected.w);
    const y = Math.min(Math.max(selected.y + dy, 0), video.height - selected.h);
    if (x !== selected.x || y !== selected.y) changeBox(selected.key, { x, y });
  }

  function undoLast() {
    const changedFrame = undo();
    // Go to the change, so an undo never happens out of sight.
    if (changedFrame !== null && changedFrame !== frame) seekTo(changedFrame);
  }

  useShortcuts({
    stepBy: (frames) => seekTo(frame + frames),
    focusJump: () => jumpInput.current!.select(),
    togglePlay,
    chooseLabelNumber: (number) => labels[number - 1] && chooseLabel(labels[number - 1]),
    copyPrevious,
    selectNext,
    nudge,
    deleteSelected: () => selected && removeBox(selected.key),
    undo: undoLast,
    openHelp: () => helpDialog.current!.showModal(),
  });

  return (
    <main className="editor" style={{ "--ratio": video.width / video.height } as CSSProperties}>
      <section className="work">
        <div className="readout">
          <span className="word">Frame</span>
          <strong>{frame}</strong>
          <span className="last">/ {lastFrame}</span>
          <span className={`status ${isMismatch ? "mismatch" : phase}`}>
            {isMismatch ? "different frame" : PHASE_WORDS[phase]}
          </span>
          {notice.frame === frame && (
            <span className="notice" role="status">
              {notice.text}
            </span>
          )}
          <span data-testid="save-state" className={hasUnsaved ? "saved unsaved" : "saved"}>
            {hasUnsaved ? "Not all changes are saved" : "All changes saved"}
          </span>
        </div>
        <div className="stage">
          <video
            ref={videoRef}
            className="picture"
            src={`/videos/${video.id}/file`}
            preload="auto"
            muted
            playsInline
            onLoadedData={() => seekTo(frameInAddress(video.id))}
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
        <Controls
          frame={frame}
          lastFrame={lastFrame}
          isPlaying={phase === "playing"}
          jumpInput={jumpInput}
          onSeek={seekTo}
          onTogglePlay={togglePlay}
          onCopyPrevious={copyPrevious}
          onUndo={undoLast}
          onOpenHelp={() => helpDialog.current!.showModal()}
        />
      </section>
      <aside>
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
        <LabelList
          labels={labels}
          currentLabel={selected?.label ?? newBoxLabel}
          colourOf={colourOf}
          onChoose={chooseLabel}
          onAdd={addLabel}
          canRename={isLoaded}
          onRename={renameEverywhere}
        />
        <hr />
        <BoxList
          boxes={frameBoxes}
          selectedKey={selected?.key ?? null}
          isLocked={isLocked}
          colourOf={colourOf}
          onSelect={setSelectedKey}
          onDelete={removeBox}
        />
      </aside>
      <ShortcutHelp ref={helpDialog} />
    </main>
  );
}
