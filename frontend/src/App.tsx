import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import { getVideo, listVideos, uploadVideo } from "./api";
import type { VideoDetails, VideoSummary } from "./api";
import Player from "./Player";

export default function App() {
  const [videos, setVideos] = useState<VideoSummary[]>([]);
  const [current, setCurrent] = useState<VideoDetails | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    listVideos().then(setVideos, (error: Error) => setMessage(error.message));
  }, []);

  function openVideo(id: number) {
    getVideo(id).then(setCurrent, (error: Error) => setMessage(error.message));
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setMessage(`Uploading and converting ${file.name}…`);
    try {
      const { frame_count } = await uploadVideo(file);
      setMessage(`${file.name} is ready: ${frame_count} frames.`);
      setVideos(await listVideos());
    } catch (error) {
      setMessage((error as Error).message);
    }
    setIsUploading(false);
    // Without this, choosing the same file again would do nothing.
    input.value = "";
  }

  return (
    <main>
      <h1>Frame-accurate annotator</h1>
      <label>
        Upload a clip{" "}
        <input type="file" accept="video/*,.mkv,.mov" disabled={isUploading} onChange={handleFile} />
      </label>
      <p role="status">{message}</p>
      <h2>Videos</h2>
      {videos.length === 0 && <p>No videos yet.</p>}
      <ul>
        {videos.map((video) => (
          <li key={video.id}>
            <button onClick={() => openVideo(video.id)}>{video.name}</button> · {video.frame_count}{" "}
            frames · {video.width}×{video.height}
          </li>
        ))}
      </ul>
      {/* The key makes a fresh player for each video. */}
      {current && <Player key={current.id} video={current} />}
      <p>
        <a href="/selfcheck">Frame accuracy self-check</a>
      </p>
    </main>
  );
}
