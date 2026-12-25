import type { VideoSummary } from "./api";

export const TEST_CLIPS = ["cfr_2997.mp4", "vfr.mp4"];

type Props = {
  videos: VideoSummary[];
  currentId: number | undefined;
  onPick: (id: number) => void;
};

export default function VideoPicker({ videos, currentId, onPick }: Props) {
  function optionFor(video: VideoSummary) {
    const isRepeated = videos.filter((other) => other.name === video.name).length > 1;
    return (
      <option key={video.id} value={video.id}>
        {video.name} {isRepeated && `#${video.id} `}({video.frame_count} frames)
      </option>
    );
  }

  return (
    <select
      aria-label="Video"
      value={currentId ?? ""}
      onChange={(event) => {
        onPick(Number(event.target.value));
        // Leave the list, so that the arrow keys change the frame again.
        event.target.blur();
      }}
    >
      {currentId === undefined && <option value="">Choose a video</option>}
      <optgroup label="Videos">
        {videos.filter((video) => !TEST_CLIPS.includes(video.name)).map(optionFor)}
      </optgroup>
      <optgroup label="Accuracy test clips">
        {videos.filter((video) => TEST_CLIPS.includes(video.name)).map(optionFor)}
      </optgroup>
    </select>
  );
}
