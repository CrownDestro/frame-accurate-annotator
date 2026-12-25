import { useEffect, useRef, useState } from "react";
import { ApiError, createBox, deleteBox, listBoxes, updateBox } from "./api";
import type { NewBox, SavedBox } from "./api";

// key identifies a box on this page from the moment it is drawn.
// saved is the server's id and version, or null while the server has no such box.
// A deleted box stays in the list, hidden, so that undo can bring it back.
export type Box = NewBox & {
  key: number;
  saved: { id: number; version: number } | null;
  state: "saved" | "saving" | "failed";
  deleted: boolean;
};

let lastKey = 0;

function fromServer({ id, version, ...values }: SavedBox): Box {
  return { ...values, key: ++lastKey, saved: { id, version }, state: "saved", deleted: false };
}

export function useBoxes(videoId: number) {
  // The ref always holds the newest boxes, for saves that run after a wait.
  const newest = useRef<Box[]>([]);
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState("");
  const queue = useRef(Promise.resolve());
  const waiting = useRef(new Set<number>());
  // How to reverse each change, newest last, and the frame it was on (null if on many).
  const undoSteps = useRef<{ frame: number | null; reverse: () => void }[]>([]);

  function replaceAll(next: Box[]) {
    newest.current = next;
    setBoxes(next);
  }

  function patch(key: number, changes: Partial<Box>) {
    replaceAll(newest.current.map((box) => (box.key === key ? { ...box, ...changes } : box)));
  }

  useEffect(() => {
    listBoxes(videoId).then(
      (saved) => {
        replaceAll(saved.map(fromServer));
        setIsLoaded(true);
      },
      (problem: Error) => setError(`The boxes could not be loaded. ${problem.message}`),
    );
  }, [videoId]);

  function findBox(key: number) {
    return newest.current.find((box) => box.key === key)!;
  }

  // A box changed while its last save was being sent still has a save waiting.
  function stateAfterSave(key: number) {
    return waiting.current.has(key) ? "saving" : "saved";
  }

  // Makes the server match the newest state of one box.
  async function sendToServer(key: number) {
    waiting.current.delete(key);
    const box = findBox(key);
    const { frame_index, label, x, y, w, h, saved } = box;
    const values = { frame_index, label, x, y, w, h };
    try {
      if (box.deleted) {
        if (saved) await deleteBox(videoId, saved.id);
        patch(key, { saved: null, state: stateAfterSave(key) });
      } else {
        const { id, version } = saved
          ? await updateBox(videoId, saved.id, saved.version, values)
          : await createBox(videoId, values);
        patch(key, { saved: { id, version }, state: stateAfterSave(key) });
      }
    } catch (problem) {
      handleFailure(box, problem as Error);
    }
  }

  function handleFailure(box: Box, problem: Error) {
    const status = problem instanceof ApiError ? problem.status : 0;
    if (status === 409) {
      const { id, version, ...values } = (problem as ApiError).body.current as SavedBox;
      patch(box.key, { ...values, saved: { id, version }, state: stateAfterSave(box.key) });
      setError("Someone else changed this box first, so their version is shown now.");
    } else if (status === 404) {
      patch(box.key, { saved: null, state: stateAfterSave(box.key), deleted: true });
      if (!box.deleted) setError("Someone else deleted this box, so it is gone here too.");
    } else {
      // A box that could not be deleted comes back, so the screen matches what is stored.
      patch(box.key, { state: "failed", deleted: false });
      setError(problem.message);
    }
  }

  // One save at a time: a box moved while it is first being saved needs the id from that save.
  function save(key: number) {
    // Cleared by a new change, not by the next save, which would hide a problem with one of many boxes.
    setError("");
    patch(key, { state: "saving" });
    // A save that has not started yet will send the newest values anyway.
    if (waiting.current.has(key)) return;
    waiting.current.add(key);
    queue.current = queue.current.then(() => sendToServer(key));
  }

  function apply(key: number, changes: Partial<Box>) {
    patch(key, changes);
    save(key);
  }

  function addBoxes(newBoxes: NewBox[]) {
    const added = newBoxes.map(
      (values): Box => ({ ...values, key: ++lastKey, saved: null, state: "saving", deleted: false }),
    );
    replaceAll([...newest.current, ...added]);
    added.forEach((box) => save(box.key));
    undoSteps.current.push({
      frame: added[0].frame_index,
      reverse: () => added.forEach((box) => apply(box.key, { deleted: true })),
    });
    return added.map((box) => box.key);
  }

  function changeBox(key: number, changes: Partial<NewBox>) {
    const { frame_index, label, x, y, w, h } = findBox(key);
    const before = { label, x, y, w, h };
    undoSteps.current.push({ frame: frame_index, reverse: () => apply(key, before) });
    apply(key, changes);
  }

  function removeBox(key: number) {
    const frame = findBox(key).frame_index;
    undoSteps.current.push({ frame, reverse: () => apply(key, { deleted: false }) });
    apply(key, { deleted: true });
  }

  /** Renames a label on all its boxes as one undo step. undoList puts the old name back in the list. */
  function renameLabel(from: string, to: string, undoList: () => void) {
    const replace = (old: string, label: string) =>
      newest.current
        .filter((box) => !box.deleted && box.label === old)
        .forEach((box) => apply(box.key, { label }));
    replace(from, to);
    undoSteps.current.push({
      frame: null,
      reverse: () => {
        undoList();
        // The new name was not in use before, so every box that has it now got it from this rename.
        replace(to, from);
      },
    });
  }

  /** Reverses the last change and returns its frame, or null if there is no single frame. */
  function undo() {
    const step = undoSteps.current.pop();
    step?.reverse();
    return step ? step.frame : null;
  }

  function retry() {
    newest.current.filter((box) => box.state === "failed").forEach((box) => save(box.key));
  }

  // Ask before closing the page while something is not on the server yet.
  const hasUnsaved = boxes.some((box) => box.state !== "saved");
  useEffect(() => {
    if (!hasUnsaved) return;
    const askFirst = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", askFirst);
    return () => window.removeEventListener("beforeunload", askFirst);
  }, [hasUnsaved]);

  const visible = boxes.filter((box) => !box.deleted);
  return { boxes: visible, isLoaded, hasUnsaved, error, addBoxes, changeBox, removeBox, renameLabel, undo, retry };
}
