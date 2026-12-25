"""Makes a one-hour clip and adds it to the database. Run in the app container.

It repeats the stored copy of cfr_2997.mp4 180 times without converting again, so it has the same
keyframes as every stored clip. It skips the upload, because the app refuses files over 200 MB."""
import os
import subprocess
import sys
import time

sys.path.insert(0, "/app")
import db

SOURCE, TARGET = "/data/demo_cfr_2997.mp4", "/data/hour.mp4"
start = time.time()
subprocess.run(
    ["ffmpeg", "-y", "-v", "error", "-stream_loop", "179", "-i", SOURCE, "-c", "copy",
     "-movflags", "+faststart", TARGET], check=True)
# There are no B-frames, so packets are in display order. Reading them is much faster than decoding.
lines = subprocess.run(
    ["ffprobe", "-v", "error", "-select_streams", "V:0", "-show_entries", "packet=pts_time",
     "-of", "csv=p=0", TARGET], check=True, capture_output=True, text=True).stdout.split()
times = [float(line.strip(",")) for line in lines]
assert all(later > earlier for earlier, later in zip(times, times[1:]))
video_id = db.add_video("hour.mp4", TARGET, 1280, 720, times)
print(f"video {video_id}: {len(times)} frames, {times[-1] / 60:.2f} minutes, "
      f"{os.path.getsize(TARGET) / 1e9:.2f} GB, made in {time.time() - start:.0f} s")
