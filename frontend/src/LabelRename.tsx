import { useState } from "react";
import type { KeyboardEvent } from "react";

type Props = {
  label: string;
  labels: string[];
  onRename: (name: string) => void;
  onClose: () => void;
};

export default function LabelRename({ label, labels, onRename, onClose }: Props) {
  const [text, setText] = useState(label);
  const [problem, setProblem] = useState("");

  function save() {
    const name = text.trim();
    if (name === "") return setProblem("Type a name.");
    if (name !== label && labels.includes(name)) return setProblem(`"${name}" is already in the list.`);
    if (name !== label) onRename(name);
    onClose();
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key === "Enter") save();
    if (event.key === "Escape") onClose();
  }

  return (
    <div className="rename">
      <input
        aria-label={`Rename ${label}`}
        autoFocus
        maxLength={100}
        value={text}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKey}
        // Clicking somewhere else cancels, like Esc.
        onBlur={onClose}
      />
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}
