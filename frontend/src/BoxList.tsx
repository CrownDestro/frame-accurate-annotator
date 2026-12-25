import { useState } from "react";
import type { FormEvent } from "react";
import type { Box } from "./useBoxes";

type Props = {
  labels: string[];
  currentLabel: string;
  boxes: Box[];
  selectedKey: number | null;
  isLocked: boolean;
  colourOf: (label: string) => string;
  onChooseLabel: (label: string) => void;
  onAddLabel: (label: string) => void;
  onSelect: (key: number) => void;
  onDelete: (key: number) => void;
};

export default function BoxList(props: Props) {
  const { labels, currentLabel, boxes, selectedKey, isLocked, colourOf } = props;
  const [newLabel, setNewLabel] = useState("");

  function handleAddLabel(event: FormEvent) {
    event.preventDefault();
    const label = newLabel.trim();
    if (label) props.onAddLabel(label);
    setNewLabel("");
    // Leave the text field, so that shortcuts work again.
    (document.activeElement as HTMLElement).blur();
  }

  return (
    <aside className="panel">
      <h3>{selectedKey === null ? "Label for new boxes" : "Label of the selected box"}</h3>
      <ul className="labels">
        {labels.map((label, index) => (
          <li key={label}>
            <button aria-pressed={label === currentLabel} onClick={() => props.onChooseLabel(label)}>
              <span style={{ color: colourOf(label) }}>■</span>{" "}
              {index < 9 && <kbd>{index + 1}</kbd>} {label}
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={handleAddLabel}>
        <input
          aria-label="New label"
          placeholder="Add a label"
          maxLength={100}
          value={newLabel}
          onChange={(event) => setNewLabel(event.target.value)}
        />
        <button>Add</button>
      </form>

      <h3>Boxes on this frame</h3>
      {isLocked && <p>Shown when the frame is confirmed and its boxes are loaded.</p>}
      {!isLocked && boxes.length === 0 && <p>None yet. Drag on the picture to draw one.</p>}
      <ul className="labels">
        {!isLocked &&
          boxes.map((box) => (
            <li key={box.key}>
              <button aria-pressed={box.key === selectedKey} onClick={() => props.onSelect(box.key)}>
                <span style={{ color: colourOf(box.label) }}>■</span> {box.label}
                {box.state === "failed" && " (Not saved)"}
              </button>
              <button aria-label={`Delete ${box.label}`} onClick={() => props.onDelete(box.key)}>
                Delete
              </button>
            </li>
          ))}
      </ul>

      <p className="hint">Hold Shift to draw over a box.</p>
      <p className="hint">Press C to copy the boxes from the previous frame.</p>
    </aside>
  );
}
