import { useEffect, useState } from "react";
import { getVideo, listVideos } from "./api";
import type { VideoDetails } from "./api";
import { readFrameNumber } from "./readFrameNumber";
import { SEEK_METHOD, useFrameSeek } from "./useFrameSeek";
import { TEST_CLIPS } from "./VideoPicker";

const JUMPS = 20;

// requested: the frame we asked for. app: the number the app shows and would save.
// picture: the number read from the picture itself.
type Jump = { requested: number; app: number; picture: number; ms: number };
type ClipResult = { clip: string; jumps: Jump[] };

// The same seed always gives the same frames, so a run can be repeated.
function randomFrames(seed: number, frameCount: number) {
  let value = seed;
  return Array.from({ length: JUMPS }, () => {
    value = (value * 48271) % 2147483647;
    return value % frameCount;
  });
}

function countMisses(jumps: Jump[]) {
  const distances = jumps.map((jump) => Math.abs(jump.requested - jump.picture));
  return {
    correct: distances.filter((distance) => distance === 0).length,
    offByOne: distances.filter((distance) => distance === 1).length,
    offByMore: distances.filter((distance) => distance > 1).length,
    wrongNumber: jumps.filter((jump) => jump.app !== jump.picture).length,
  };
}

async function waitUntilLoaded(video: HTMLVideoElement) {
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) return;
  await new Promise((resolve) => video.addEventListener("loadeddata", resolve, { once: true }));
}

function Checker({ clips }: { clips: VideoDetails[] }) {
  // Two fixed calls, because React does not allow hooks inside a loop.
  const players = [useFrameSeek(clips[0].frame_times), useFrameSeek(clips[1].frame_times)];
  const [seed, setSeed] = useState(2026);
  const [progress, setProgress] = useState("");
  const [results, setResults] = useState<ClipResult[]>([]);

  async function checkClip(index: number, frames: number[]) {
    const { videoRef, seekTo, shownFrame } = players[index];
    const video = videoRef.current!;
    await waitUntilLoaded(video);
    const jumps: Jump[] = [];
    for (const requested of frames) {
      const start = performance.now();
      await seekTo(requested);
      const ms = Math.round(performance.now() - start);
      const app = shownFrame.current;
      jumps.push({ requested, app, picture: await readFrameNumber(video), ms });
      if (jumps.length % 20 === 0) {
        setProgress(`${clips[index].name}: ${jumps.length} of ${frames.length}`);
      }
    }
    return { clip: clips[index].name, jumps };
  }

  async function run(chooseFrames: (clip: VideoDetails) => number[]) {
    setResults([]);
    setProgress("Running…");
    const first = await checkClip(0, chooseFrames(clips[0]));
    const second = await checkClip(1, chooseFrames(clips[1]));
    setResults([first, second]);
    setProgress("Finished");
  }

  const report = { method: SEEK_METHOD, seed, browser: navigator.userAgent, results };

  return (
    <>
      <div className="row">
        <label>
          Random seed{" "}
          <input type="number" min={1} value={seed} onChange={(e) => setSeed(Number(e.target.value))} />
        </label>
        <button onClick={() => run((clip) => randomFrames(seed, clip.frame_count))}>
          Run {JUMPS} random jumps
        </button>
        <button onClick={() => run((clip) => clip.frame_times.map((_, index) => index))}>
          Check every frame
        </button>
        <span role="status">{progress}</span>
      </div>
      <p>Seek method: {SEEK_METHOD}</p>
      {results.length > 0 && <ResultTable results={results} />}
      {results.length > 0 && (
        <details>
          <summary>Raw results</summary>
          <pre data-testid="report">{JSON.stringify(report)}</pre>
        </details>
      )}
      <div className="check-videos">
        {clips.map((clip, index) => (
          <video
            key={clip.id}
            ref={players[index].videoRef}
            src={`/videos/${clip.id}/file`}
            preload="auto"
            muted
            playsInline
          />
        ))}
      </div>
    </>
  );
}

function ResultTable({ results }: { results: ClipResult[] }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Clip</th>
          <th>Jumps tested</th>
          <th>Correct frame</th>
          <th>Off by one</th>
          <th>Off by more</th>
          <th>App number differs from picture</th>
        </tr>
      </thead>
      <tbody>
        {results.map(({ clip, jumps }) => {
          const counts = countMisses(jumps);
          return (
            <tr key={clip}>
              <td>{clip}</td>
              <td>{jumps.length}</td>
              <td>{counts.correct}</td>
              <td>{counts.offByOne}</td>
              <td>{counts.offByMore}</td>
              <td>{counts.wrongNumber}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export default function SelfCheck() {
  const [clips, setClips] = useState<VideoDetails[]>([]);
  const [message, setMessage] = useState("Loading the test clips…");

  async function loadClips() {
    const videos = await listVideos();
    // The newest upload of each test clip.
    const chosen = TEST_CLIPS.map((name) => videos.findLast((video) => video.name === name));
    if (chosen.some((video) => !video)) {
      setMessage(`Upload ${TEST_CLIPS.join(" and ")} from the samples folder first.`);
      return;
    }
    setClips(await Promise.all(chosen.map((video) => getVideo(video!.id))));
  }

  useEffect(() => {
    loadClips().catch((error: Error) => setMessage(error.message));
  }, []);

  return (
    <>
      <header className="top-bar">
        <h1>Frame accuracy self-check</h1>
        <a href="/">Back to the editor</a>
      </header>
      <main className="self-check">
        <p>Jumps to a frame, then reads the number in the picture and compares the two.</p>
        {clips.length === 0 ? <p>{message}</p> : <Checker clips={clips} />}
      </main>
    </>
  );
}
