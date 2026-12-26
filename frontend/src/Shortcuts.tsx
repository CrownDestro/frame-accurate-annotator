import { useEffect } from "react";
import type { RefObject } from "react";

const HELP = [
  ["← →", "One frame back or forward"],
  ["Shift + ← →", "Five frames back or forward"],
  ["G", "Type a frame number"],
  ["Space", "Play or pause"],
  ["1 to 9", "Choose a label; also relabels the selected box"],
  ["C", "Copy the previous frame's boxes to this frame"],
  ["Shift + drag", "Draw a new box on top of another box"],
  ["Tab", "Select the next box"],
  ["Alt + arrows", "Move the selected box by 1 pixel"],
  ["Delete", "Delete the selected box"],
  ["Ctrl + Z", "Undo"],
  ["?", "Show this list. Esc closes it"],
];

type Actions = {
  stepBy: (frames: number) => void;
  focusJump: () => void;
  togglePlay: () => void;
  chooseLabelNumber: (number: number) => void;
  copyPrevious: () => void;
  // Returns false if there is no box to select, so Tab can do its usual job.
  selectNext: () => boolean;
  nudge: (dx: number, dy: number) => void;
  deleteSelected: () => void;
  undo: () => void;
  openHelp: () => void;
};

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Runs the action for a key. Returns false if the key is not one of ours. */
function handleKey(event: KeyboardEvent, actions: Actions) {
  const key = event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey) {
    if (key !== "z" || event.shiftKey) return false;
    actions.undo();
    return true;
  }

  const arrow = ARROWS[event.key];
  if (arrow && event.altKey) actions.nudge(...arrow);
  else if (arrow && arrow[0] !== 0) actions.stepBy(arrow[0] * (event.shiftKey ? 5 : 1));
  else if (key === "g") actions.focusJump();
  else if (key === " ") actions.togglePlay();
  else if (key >= "1" && key <= "9") actions.chooseLabelNumber(Number(key));
  else if (key === "c") actions.copyPrevious();
  else if (key === "delete") actions.deleteSelected();
  else if (key === "?") actions.openHelp();
  // Tab is ours only when no button or link has the focus, so the page still works by keyboard.
  else if (key === "tab" && !event.shiftKey && document.activeElement === document.body) {
    return actions.selectNext();
  } else return false;
  return true;
}

export function useShortcuts(actions: Actions) {
  // No dependency list: the listener is replaced on every render, so it always has fresh values.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement) return;
      // Stops the browser's own action, such as Alt + ← leaving the page.
      if (handleKey(event, actions)) event.preventDefault();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });
}

// The browser's own dialog closes with Esc and gives the focus back afterwards.
export function ShortcutHelp({ ref }: { ref: RefObject<HTMLDialogElement | null> }) {
  return (
    <dialog ref={ref} aria-label="Keyboard shortcuts">
      <h2>Keyboard shortcuts</h2>
      <table>
        <tbody>
          {HELP.map(([keys, action]) => (
            <tr key={keys}>
              <th scope="row">{keys}</th>
              <td>{action}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <form method="dialog">
        <button>Close</button>
      </form>
    </dialog>
  );
}
