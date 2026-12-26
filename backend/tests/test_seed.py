import os
from pathlib import Path

import db
import seed
import video


def test_empty_database_gets_four_clips_with_boxes(client):
    # The client fixture started the app on an empty database, so the demo clips come first.
    demo = client.get("/videos").json()[:4]
    assert [(clip["name"], clip["frame_count"]) for clip in demo] == [
        ("ferry_demo.mp4", 450), ("motorway_demo.mp4", 300), ("cfr_2997.mp4", 600), ("vfr.mp4", 355),
    ]
    for clip in demo:
        saved = [
            (box["frame_index"], box["label"], box["x"], box["y"], box["w"], box["h"])
            for box in client.get(f"/videos/{clip['id']}/boxes").json()
        ]
        assert saved == seed.DEMO_BOXES[clip["name"]]


def test_second_start_adds_nothing(client):
    before = client.get("/videos").json()
    seed.load_demo(Path(os.environ["DATA_DIR"]))
    assert client.get("/videos").json() == before


def test_interrupted_first_start_saves_nothing(client, monkeypatch, tmp_path):
    saved = []

    def stop_at_third_clip(source, target):
        if "cfr" in source:
            raise video.VideoError("stopped")
        return 1280, 720, [0.0]

    monkeypatch.setattr(db, "list_videos", lambda: [])
    monkeypatch.setattr(db, "add_video", lambda *values: saved.append(values))
    monkeypatch.setattr(video, "prepare", stop_at_third_clip)
    try:
        seed.load_demo(tmp_path)
    except video.VideoError:
        pass
    assert saved == []
