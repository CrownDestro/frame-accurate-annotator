import { useEffect, useState } from "react";
import type { ChangeEvent } from "react";
import { getVideo, listVideos, uploadVideo } from "./api";
import type { VideoDetails, VideoSummary } from "./api";
import { videoInAddress } from "./address";
import Player from "./Player";
import VideoPicker from "./VideoPicker";

const FIRST_VIDEO = "ferry_demo.mp4";

export default function App() {
  const [videos, setVideos] = useState<VideoSummary[]>([]);
  const [current, setCurrent] = useState<VideoDetails | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState("");

  async function openVideo(id: number | string) {
    try {
      setCurrent(await getVideo(id));
      setMessage("");
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  async function openFirstVideo() {
    try {
      const found = await listVideos();
      setVideos(found);
      const first = videoInAddress() ?? found.find((video) => video.name === FIRST_VIDEO)?.id;
      if (first !== undefined) await openVideo(first);
    } catch (error) {
      setMessage((error as Error).message);
    }
  }

  useEffect(() => {
    openFirstVideo();
  }, []);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setMessage(`Uploading and converting ${file.name}…`);
    try {
      const { id } = await uploadVideo(file);
      setVideos(await listVideos());
      await openVideo(id);
    } catch (error) {
      setMessage((error as Error).message);
    }
    setIsUploading(false);
    // Without this, choosing the same file again would do nothing.
    input.value = "";
  }

  return (
    <>
      <header className="top-bar">
        <h1>Frame-accurate annotator</h1>
        <VideoPicker videos={videos} currentId={current?.id} onPick={openVideo} />
        <p role="status">{message}</p>
        <a href="/selfcheck">Self-check</a>
        {current && (
          <a className="button" href={`/videos/${current.id}/export`}>
            Download COCO
          </a>
        )}
        {/* The browser's own file button cannot be renamed, so it is hidden inside this label. */}
        <label className="button primary">
          Upload clip
          <input type="file" accept="video/*,.mkv,.mov" disabled={isUploading} onChange={handleFile} />
        </label>
      </header>
      {/* The key makes a fresh player for each video. */}
      {current && <Player key={current.id} video={current} />}
    </>
  );
}
