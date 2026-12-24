import subprocess


class VideoError(Exception):
    """A problem with the uploaded file. The message is shown to the user."""


def run(command):
    result = subprocess.run(command, capture_output=True, text=True)
    if result.returncode != 0:
        raise VideoError("This file could not be read as a video. Try an MP4, MOV, MKV or WebM file.")
    return result.stdout


def read_size(path):
    """Return (width, height) of the video stream."""
    # Capital V skips cover art, so a song with a picture does not count as a video.
    output = run([
        "ffprobe", "-v", "error", "-select_streams", "V:0",
        "-show_entries", "stream=width,height", "-of", "csv=p=0", path,
    ])
    if not output.strip():
        raise VideoError("This file has no video in it. Upload a file that contains video.")
    # Some files, such as .ts, list the same stream twice.
    width, height = output.split()[0].split(",")[:2]
    return int(width), int(height)


def read_frame_times(path):
    """Return the display time of every frame, in seconds. The list index is the frame number."""
    output = run([
        "ffprobe", "-v", "error", "-select_streams", "V:0",
        "-show_entries", "frame=best_effort_timestamp_time", "-of", "csv=p=0", path,
    ])
    times = [line.split(",")[0] for line in output.splitlines() if line]
    if "N/A" in times:
        raise VideoError(
            "This file does not say when each frame is shown, so frames cannot be numbered safely. "
            "Save it as an MP4 and retry."
        )
    return [float(time) for time in times]


def reencode(source, target):
    # passthrough keeps every frame and its time. The pad makes odd sizes even, as H.264 needs.
    # -bf 0 turns B-frames off: with them, a seek just before a keyframe showed the keyframe.
    # setsar=1 makes pixels square, so the browser does not stretch the picture under the boxes.
    run([
        "ffmpeg", "-y", "-v", "error", "-i", source, "-map", "0:V:0", "-an",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p",
        "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2,setsar=1",
        "-g", "15", "-bf", "0", "-fps_mode", "passthrough", "-movflags", "+faststart", target,
    ])


def prepare(source, target):
    """Check the upload, write a browser copy to target, and return (width, height, frame times)."""
    read_size(source)
    original_times = read_frame_times(source)
    # The player finds a frame by its time, so two frames must never share one. This checks the
    # original, because ffmpeg hides a repeated time by moving it a few microseconds.
    if any(later <= earlier for earlier, later in zip(original_times, original_times[1:])):
        raise VideoError(
            "Some frames in this video share the same time, so they cannot be told apart. "
            "Export the video again and retry."
        )

    reencode(source, target)
    times = read_frame_times(target)
    if not times or len(times) != len(original_times):
        raise VideoError(
            f"The video has {len(original_times)} frames but the converted copy has {len(times)}, "
            "so frame numbers could not be trusted. Export the video again and retry."
        )

    # Read the size again: a phone video can be stored sideways and turned by the re-encode.
    width, height = read_size(target)
    return width, height, times
