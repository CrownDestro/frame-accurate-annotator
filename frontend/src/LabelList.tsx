import { useState } from "react";
import type { CSSProperties, FormEvent } from "react";

type Props = {
  labels: string[];
  currentLabel: string;
  colourOf: (label: string) => string;
  onChoose: (label: string) => void;
  onAdd: (label: string) => void;
};

export function Dot({ colour }: { colour: string }) {
  return <span className="dot" style={{ "--c": colour } as CSSProperties} />;
}

export default function LabelList({ labels, currentLabel, colourOf, onChoose, onAdd }: Props) {
  const [newLabel, setNewLabel] = useState("");

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    const label = newLabel.trim();
    if (label) onAdd(label);
    setNewLabel("");
    // Leave the text field, so that shortcuts work again.
    (document.activeElement as HTMLElement).blur();
  }

  return (
    <>
      <h2>Labels</h2>
      <ul className="labels">
        {labels.map((label, index) => (
          <li key={label}>
            <button className="item" aria-pressed={label === currentLabel} onClick={() => onChoose(label)}>
              <Dot colour={colourOf(label)} />
              {index < 9 && <kbd>{index + 1}</kbd>} <span>{label}</span>
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={handleAdd}>
        <input
          aria-label="New label"
          placeholder="New label"
          maxLength={100}
          value={newLabel}
          onChange={(event) => setNewLabel(event.target.value)}
        />
        <button>Add</button>
      </form>
    </>
  );
}
