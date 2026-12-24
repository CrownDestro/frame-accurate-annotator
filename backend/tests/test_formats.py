import subprocess

import pytest

import video

SMALL = "testsrc2=size=320x240:rate=30"
WITH_SOUND = ["-f", "lavfi", "-i", "sine", "-shortest"]


def make(path, source, *options):
    subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", source, *options, path], check=True)


def upload(client, path):
    with open(path, "rb") as file:
        return client.post("/videos", files={"file": (path.name, file)})


@pytest.mark.parametrize("name, source, options, expected", [
    ("sound.mp4", SMALL, [*WITH_SOUND, "-t", "1", "-c:a", "aac"], (320, 240, 30)),
    ("clip.mov", SMALL, ["-t", "1"], (320, 240, 30)),
    ("clip.webm", SMALL, ["-t", "1", "-c:v", "libvpx-vp9"], (320, 240, 30)),
    ("clip.mkv", SMALL, ["-t", "1"], (320, 240, 30)),
    ("clip.ts", SMALL, ["-t", "1", "-c:v", "libx264"], (320, 240, 30)),
    ("fps60.mp4", "testsrc2=size=320x240:rate=60", ["-t", "1"], (320, 240, 60)),
    # H.264 needs even sizes for this colour format, so one row and one column are added.
    ("odd.mp4", "testsrc2=size=321x241:rate=30,format=yuv444p", ["-t", "1"], (322, 242, 30)),
    ("one_frame.mp4", SMALL, ["-frames:v", "1"], (320, 240, 1)),
])
def test_format_is_accepted(client, tmp_path, name, source, options, expected):
    clip = tmp_path / name
    make(clip, source, *options)
    response = upload(client, clip)
    assert response.status_code == 201, response.text
    saved = client.get(f"/videos/{response.json()['id']}").json()
    assert (saved["width"], saved["height"], saved["frame_count"]) == expected


def test_odd_size_clip_is_really_odd(tmp_path):
    # ffmpeg can round an odd size to even without a warning, which would make the test above useless.
    clip = tmp_path / "odd.mp4"
    make(clip, "testsrc2=size=321x241:rate=30,format=yuv444p", "-t", "1")
    assert video.read_size(clip) == (321, 241)


def test_rotated_clip_is_stored_upright(client, tmp_path):
    sideways, clip = tmp_path / "sideways.mp4", tmp_path / "phone.mp4"
    make(sideways, SMALL, "-t", "1")
    # Phones store the picture sideways with a note that says how to turn it.
    subprocess.run(
        ["ffmpeg", "-v", "error", "-display_rotation", "90", "-i", sideways, "-c", "copy", clip], check=True
    )
    assert video.read_size(clip) == (320, 240)
    saved = client.get(f"/videos/{upload(client, clip).json()['id']}").json()
    assert (saved["width"], saved["height"], saved["frame_count"]) == (240, 320, 30)


def test_file_without_frame_times_gets_a_clear_message(client, tmp_path):
    clip = tmp_path / "raw.h264"
    make(clip, SMALL, "-t", "1", "-c:v", "libx264")
    response = upload(client, clip)
    assert response.status_code == 400
    assert "does not say when each frame is shown" in response.json()["detail"]
