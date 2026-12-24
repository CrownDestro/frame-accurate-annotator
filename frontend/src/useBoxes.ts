import { useEffect, useRef, useState } from "react";
import { ApiError, createBox, deleteBox, listBoxes, updateBox } from "./api";
import type { NewBox, SavedBox } from "./api";

// key identifies a box on this page from the moment it is drawn.
// saved is the server's id and version, or null until the first save finishes.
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
  const [error, setError] = useState("");
  const queue = useRef(Promise.resolve());

  function replaceAll(next: Box[]) {
    newest.current = next;
    setBoxes(next);
  }

  function patch(key: number, changes: Partial<Box>) {
    replaceAll(newest.current.map((box) => (box.key === key ? { ...box, ...changes } : box)));
  }

  useEffect(() => {
    listBoxes(videoId).then(
      (saved) => replaceAll(saved.map(fromServer)),
      (problem: Error) => setError(`The boxes could not be loaded. ${problem.message}`),
    );
  }, [videoId]);

  async function sendToServer(key: number) {
    const box = newest.current.find((candidate) => candidate.key === key);
    if (!box) return;
    const { frame_index, label, x, y, w, h, saved } = box;
    const values = { frame_index, label, x, y, w, h };
    try {
      if (box.deleted) {
        if (saved) await deleteBox(videoId, saved.id);
        replaceAll(newest.current.filter((candidate) => candidate.key !== key));
      } else {
        const { id, version } = saved
          ? await updateBox(videoId, saved.id, saved.version, values)
          : await createBox(videoId, values);
        patch(key, { saved: { id, version }, state: "saved" });
      }
      setError("");
    } catch (problem) {
      handleFailure(box, problem as Error);
    }
  }

  function handleFailure(box: Box, problem: Error) {
    const status = problem instanceof ApiError ? problem.status : 0;
    if (status === 409) {
      const { id, version, ...values } = (problem as ApiError).body.current as SavedBox;
      patch(box.key, { ...values, saved: { id, version }, state: "saved" });
      setError("Someone else changed this box first, so their version is shown now.");
    } else if (status === 404 && box.deleted) {
      replaceAll(newest.current.filter((candidate) => candidate.key !== box.key));
    } else {
      // A box that could not be deleted comes back, so the screen matches what is stored.
      patch(box.key, { state: "failed", deleted: false });
      setError(problem.message);
    }
  }

  // One save at a time: a box moved while it is first being saved needs the id from that save.
  function save(key: number) {
    patch(key, { state: "saving" });
    queue.current = queue.current.then(() => sendToServer(key));
  }

  function addBox(values: NewBox) {
    const key = ++lastKey;
    replaceAll([...newest.current, { ...values, key, saved: null, state: "saving", deleted: false }]);
    save(key);
    return key;
  }

  function changeBox(key: number, changes: Partial<NewBox>) {
    patch(key, changes);
    save(key);
  }

  function removeBox(key: number) {
    patch(key, { deleted: true });
    save(key);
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
  return { boxes: visible, hasUnsaved, error, addBox, changeBox, removeBox, retry };
}
