import Icon from "./Icon";
import { Dot } from "./LabelList";
import type { Box } from "./useBoxes";

type Props = {
  boxes: Box[];
  selectedKey: number | null;
  isLocked: boolean;
  colourOf: (label: string) => string;
  onSelect: (key: number) => void;
  onDelete: (key: number) => void;
};

export default function BoxList({ boxes, selectedKey, isLocked, colourOf, onSelect, onDelete }: Props) {
  return (
    <>
      <h2>Boxes on this frame</h2>
      {isLocked && <p className="hint">Shown when the frame is confirmed and its boxes are loaded.</p>}
      {!isLocked && boxes.length === 0 && <p className="hint">None yet. Drag on the picture to draw one.</p>}
      <ul>
        {!isLocked &&
          boxes.map((box) => (
            <li key={box.key}>
              <button className="item" aria-pressed={box.key === selectedKey} onClick={() => onSelect(box.key)}>
                <Dot colour={colourOf(box.label)} />
                <span>
                  {box.label}
                  {box.state === "failed" && " (Not saved)"}
                </span>
              </button>
              <button
                className="icon"
                aria-label={`Delete ${box.label}`}
                title="Delete"
                onClick={() => onDelete(box.key)}
              >
                <Icon name="bin" />
              </button>
            </li>
          ))}
      </ul>
      <p className="hint">Hold Shift to draw over a box.</p>
      <p className="hint">Press C to copy the boxes from the previous frame.</p>
    </>
  );
}
