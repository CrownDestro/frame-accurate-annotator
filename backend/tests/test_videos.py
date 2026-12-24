import os
import subprocess

import pytest

import video

CLIPS = {"cfr_2997.mp4": 600, "vfr.mp4": 355}


def upload(client, path, name=None):
    with open(path, "rb") as file:
        return client.post("/videos", files={"file": (name or os.path.basename(path), file)})


def make_clip(path, *options):
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", *options, path], check=True)


@pytest.mark.parametrize("name, frame_count", CLIPS.items())
def test_upload_keeps_every_frame_and_time(client, name, frame_count):
    response = upload(client, f"/samples/{name}")
    assert response.status_code == 201
    assert response.json()["frame_count"] == frame_count

    saved = client.get(f"/videos/{response.json()['id']}").json()
    assert (saved["width"], saved["height"]) == (1280, 720)
    original_times = video.read_frame_times(f"/samples/{name}")
    assert saved["frame_times"] == pytest.approx(original_times, abs=0.0001)


def test_file_route_supports_range(client, tmp_path):
    make_clip(tmp_path / "short.mp4", "testsrc2=size=320x240:rate=10", "-t", "1")
    video_id = upload(client, tmp_path / "short.mp4").json()["id"]
    whole = client.get(f"/videos/{video_id}/file").content
    part = client.get(f"/videos/{video_id}/file", headers={"Range": "bytes=1000-1999"})
    assert part.status_code == 206
    assert part.headers["content-range"] == f"bytes 1000-1999/{len(whole)}"
    assert part.content == whole[1000:2000]


def test_text_file_named_mp4_is_rejected(client, tmp_path):
    fake = tmp_path / "fake.mp4"
    fake.write_text("this is not a video")
    response = upload(client, fake)
    assert response.status_code == 400
    assert "could not be read as a video" in response.json()["detail"]


def test_audio_only_file_is_rejected(client, tmp_path):
    audio = tmp_path / "audio.mp4"
    make_clip(audio, "sine", "-t", "1")
    response = upload(client, audio)
    assert response.status_code == 400
    assert "no video" in response.json()["detail"]


def test_rejected_upload_leaves_no_files(client, tmp_path):
    before = os.listdir(os.environ["DATA_DIR"])
    fake = tmp_path / "fake.mp4"
    fake.write_text("this is not a video")
    upload(client, fake)
    assert os.listdir(os.environ["DATA_DIR"]) == before


def test_frame_count_mismatch_is_rejected(client, monkeypatch, tmp_path):
    make_clip(tmp_path / "short.mp4", "testsrc2=size=320x240:rate=10", "-t", "1")
    real = video.read_frame_times
    monkeypatch.setattr(
        video, "read_frame_times",
        lambda path: real(path)[:-1] if path.endswith(".upload") else real(path),
    )
    response = upload(client, tmp_path / "short.mp4")
    assert response.status_code == 400
    assert "9 frames but the converted copy has 10" in response.json()["detail"]


def test_unknown_video_is_404(client):
    assert client.get("/videos/999999").status_code == 404
    assert client.get("/videos/999999/file").status_code == 404


def test_frames_sharing_a_time_are_rejected(client, tmp_path):
    clip = tmp_path / "repeated.mkv"
    make_clip(
        clip, "testsrc2=size=320x240:rate=30", "-t", "2", "-vf", "setpts=floor(N/2)*2/30/TB",
        "-fps_mode", "passthrough", "-enc_time_base", "1:90000", "-c:v", "libx264",
    )
    response = upload(client, clip)
    assert response.status_code == 400
    assert "share the same time" in response.json()["detail"]


def test_stored_copy_has_no_b_frames(tmp_path):
    target = str(tmp_path / "web.mp4")
    video.prepare("/samples/vfr.mp4", target)
    types = video.run([
        "ffprobe", "-v", "error", "-select_streams", "V:0",
        "-show_entries", "frame=pict_type", "-of", "csv=p=0", target,
    ])
    assert "B" not in types


def test_non_square_pixels_are_made_square(tmp_path):
    source, target = str(tmp_path / "wide.mp4"), str(tmp_path / "web.mp4")
    make_clip(source, "testsrc2=size=320x240:rate=10", "-t", "1", "-vf", "setsar=4/3")
    video.prepare(source, target)
    ratio = video.run([
        "ffprobe", "-v", "error", "-show_entries", "stream=sample_aspect_ratio", "-of", "csv=p=0", target,
    ])
    assert ratio.strip() == "1:1"
