import { useState } from "react";
import type { ChangeEvent, FormEvent, RefObject } from "react";
import Icon from "./Icon";

type Props = {
  frame: number;
  lastFrame: number;
  isPlaying: boolean;
  jumpInput: RefObject<HTMLInputElement | null>;
  onSeek: (frame: number) => void;
  onTogglePlay: () => void;
  onCopyPrevious: () => void;
  onUndo: () => void;
  onOpenHelp: () => void;
};

export default function Controls(props: Props) {
  const { frame, lastFrame, isPlaying, jumpInput, onSeek } = props;
  const [jumpText, setJumpText] = useState("");
  // Where the slider is held. Seeks finish a moment later, and without this it would jump back.
  const [heldAt, setHeldAt] = useState<number | null>(null);

  function handleSlide(event: ChangeEvent<HTMLInputElement>) {
    const target = Number(event.target.value);
    setHeldAt(target);
    onSeek(target);
  }

  function handleJump(event: FormEvent) {
    event.preventDefault();
    if (jumpText !== "") onSeek(Number(jumpText));
    // Leave the number field, so that the arrow keys change the frame again.
    jumpInput.current!.blur();
  }

  return (
    <>
      {/* Losing focus on release gives the arrow keys back to the shortcuts. */}
      <input
        type="range"
        aria-label="Frame position"
        min={0}
        max={lastFrame}
        value={heldAt ?? frame}
        onChange={handleSlide}
        onPointerUp={(event) => event.currentTarget.blur()}
        onBlur={() => setHeldAt(null)}
      />
      <div className="row">
        <div className="transport">
          <button aria-label="Back one frame" title="Back one frame (←)" onClick={() => onSeek(frame - 1)}>
            <Icon name="back" />
          </button>
          <button
            className="play"
            aria-label={isPlaying ? "Pause" : "Play"}
            title={isPlaying ? "Pause (Space)" : "Play (Space)"}
            onClick={props.onTogglePlay}
          >
            <Icon name={isPlaying ? "pause" : "play"} />
          </button>
          <button aria-label="Forward one frame" title="Forward one frame (→)" onClick={() => onSeek(frame + 1)}>
            <Icon name="forward" />
          </button>
        </div>
        <form onSubmit={handleJump}>
          <label>
            Go to frame{" "}
            <input
              ref={jumpInput}
              type="number"
              min={0}
              max={lastFrame}
              value={jumpText}
              onChange={(event) => setJumpText(event.target.value)}
            />
          </label>
          <button>Go</button>
        </form>
        <button className="gap" onClick={props.onCopyPrevious}>
          Copy previous <kbd>C</kbd>
        </button>
        <button className="quiet" title="Undo (Ctrl + Z)" onClick={props.onUndo}>
          Undo
        </button>
        <button className="quiet" onClick={props.onOpenHelp}>
          Shortcuts <kbd>?</kbd>
        </button>
      </div>
    </>
  );
}
