import { useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import Icon from "./Icon";
import LabelRename from "./LabelRename";

type Props = {
  labels: string[];
  currentLabel: string;
  colourOf: (label: string) => string;
  onChoose: (label: string) => void;
  onAdd: (label: string) => void;
  // False until the saved boxes are loaded, because a rename must reach all of them.
  canRename: boolean;
  onRename: (from: string, to: string) => void;
};

export function Dot({ colour }: { colour: string }) {
  return <span className="dot" style={{ "--c": colour } as CSSProperties} />;
}

export default function LabelList(props: Props) {
  const { labels, currentLabel, colourOf, onChoose, onAdd, canRename, onRename } = props;
  const [newLabel, setNewLabel] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);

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
        {labels.map((label, index) =>
          label === renaming ? (
            <li key={label}>
              <LabelRename
                label={label}
                labels={labels}
                onRename={(name) => onRename(label, name)}
                onClose={() => setRenaming(null)}
              />
            </li>
          ) : (
            <li key={label}>
              <button className="item" aria-pressed={label === currentLabel} onClick={() => onChoose(label)}>
                <Dot colour={colourOf(label)} />
                {index < 9 && <kbd>{index + 1}</kbd>} <span>{label}</span>
              </button>
              <button
                className="icon"
                aria-label={`Rename ${label}`}
                title="Rename on every box"
                disabled={!canRename}
                onClick={() => setRenaming(label)}
              >
                <Icon name="pencil" />
              </button>
            </li>
          ),
        )}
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
