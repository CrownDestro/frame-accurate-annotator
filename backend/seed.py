from pathlib import Path

import db
import video

SAMPLES = Path("/samples")

# For each clip: (frame, label, x, y, w, h) in video pixels.
DEMO_BOXES = {
    "ferry_demo.mp4": [
        (0, "boat", 718, 338, 285, 136),
        (150, "boat", 497, 345, 508, 203),
        (300, "boat", 229, 333, 608, 226),
        (449, "boat", 316, 364, 370, 165),
    ],
    "motorway_demo.mp4": [
        (0, "vehicle", 341, 406, 55, 40),
        (120, "vehicle", 187, 463, 88, 59),
        (240, "vehicle", 162, 353, 168, 126),
        (240, "vehicle", 288, 428, 62, 44),
    ],
    "cfr_2997.mp4": [
        (0, "frame number", 24, 24, 99, 105),
        (0, "binary strip", 40, 640, 480, 40),
        (300, "frame number", 24, 24, 232, 105),
        (599, "frame number", 24, 24, 232, 105),
    ],
    "vfr.mp4": [
        (0, "frame number", 24, 24, 99, 105),
        (0, "binary strip", 40, 640, 480, 40),
        # The gap between frames changes at 180 and 250.
        (180, "frame number", 24, 24, 232, 105),
        (250, "frame number", 24, 24, 232, 105),
    ],
}


def load_demo(data_dir):
    """Load the demo clips and boxes, but only if there are no videos yet."""
    if db.list_videos():
        return

    print("First start: loading the demo clips. This can take a minute.", flush=True)
    # Convert everything before saving anything. If this is stopped halfway, the database is
    # still empty, so the next start tries again. Fixed names let it write over the old files.
    converted = []
    for name in DEMO_BOXES:
        web_copy = data_dir / f"demo_{name}"
        converted.append((name, web_copy, video.prepare(str(SAMPLES / name), str(web_copy))))

    for name, web_copy, (width, height, times) in converted:
        video_id = db.add_video(name, str(web_copy), width, height, times)
        for frame, label, x, y, w, h in DEMO_BOXES[name]:
            db.add_box(video_id, {"frame_index": frame, "label": label, "x": x, "y": y, "w": w, "h": h})
    print("Demo clips are ready.", flush=True)
