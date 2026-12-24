import subprocess

import pytest

SAVED = [
    {"frame_index": 0, "label": "ferry", "x": 0, "y": 0, "w": 320, "h": 240},
    {"frame_index": 7, "label": "boat", "x": 10.25, "y": 20.1, "w": 33.3, "h": 44.7},
    {"frame_index": 7, "label": "boat", "x": 10.25, "y": 20.1, "w": 33.3, "h": 44.7},
    {"frame_index": 7, "label": "ferry", "x": 100, "y": 50, "w": 0.5, "h": 1},
    {"frame_index": 19, "label": "Bateau à voile", "x": 1, "y": 2, "w": 3, "h": 4},
]


@pytest.fixture
def video_url(client, tmp_path):
    """A new video with 20 frames, one every 0.1 s."""
    clip = tmp_path / "harbour.mp4"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=320x240:rate=10", "-t", "2", clip],
        check=True,
    )
    with open(clip, "rb") as file:
        return f"/videos/{client.post('/videos', files={'file': file}).json()['id']}"


def test_exported_boxes_match_saved_boxes(client, video_url):
    for box in SAVED:
        assert client.post(f"{video_url}/boxes", json=box).status_code == 201

    export = client.get(f"{video_url}/export").json()
    frame_of_image = {image["id"]: image["frame_index"] for image in export["images"]}
    name_of_category = {category["id"]: category["name"] for category in export["categories"]}
    exported = [
        (item["id"], frame_of_image[item["image_id"]], name_of_category[item["category_id"]], *item["bbox"])
        for item in export["annotations"]
    ]
    stored = [
        (box["id"], box["frame_index"], box["label"], box["x"], box["y"], box["w"], box["h"])
        for box in client.get(f"{video_url}/boxes").json()
    ]
    assert exported == stored
    # Also compare with what was sent, in case reading and exporting shared one mistake.
    assert [row[1:] for row in exported] == [tuple(box.values()) for box in SAVED]


def test_export_lists_each_annotated_frame_once(client, video_url):
    for box in SAVED:
        client.post(f"{video_url}/boxes", json=box)
    export = client.get(f"{video_url}/export").json()
    assert [(image["frame_index"], image["time_s"]) for image in export["images"]] == [
        (0, 0), (7, 0.7), (19, 1.9),
    ]
    assert export["images"][1]["file_name"] == "harbour_000007.jpg"
    assert [category["name"] for category in export["categories"]] == ["Bateau à voile", "boat", "ferry"]
    assert all(item["area"] == item["bbox"][2] * item["bbox"][3] for item in export["annotations"])


def test_export_without_boxes_is_empty_but_valid(client, video_url):
    response = client.get(f"{video_url}/export")
    assert "attachment" in response.headers["content-disposition"]
    assert response.json()["images"] == response.json()["annotations"] == []


def test_export_of_unknown_video_is_404(client):
    assert client.get("/videos/999999/export").status_code == 404
