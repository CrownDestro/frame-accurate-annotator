"""Size of each stored clip, in MB per minute. Run in the app container."""
import os
import sys

sys.path.insert(0, "/app")
import db

for video in db.list_videos():
    stored = db.get_video(video["id"])
    times = db.get_frame_times(video["id"])
    seconds = times[-1] + (times[-1] - times[-2])
    size = os.path.getsize(stored["file_path"]) / 1e6
    print(f"{video['name']}: {size:.1f} MB, {seconds:.1f} s, {size / seconds * 60:.1f} MB per minute")
