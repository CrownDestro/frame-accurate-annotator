# Frame-accurate video annotator

Draw boxes on video, and know that each box is saved on the frame you saw. The browser reports the time
of the picture on screen, and the server's list of frame times turns it into a frame number.

## Demo Video

[![Watch the demo](https://img.youtube.com/vi/cqkMJwbmZSQ/hqdefault.jpg)](https://youtu.be/cqkMJwbmZSQ)

## Run it

You need Docker, and port 8000 free.

```
docker compose up
```

Open http://localhost:8000. The first run needs internet and a few minutes to build, then about half a
minute to convert four demo clips. Drag on the picture to draw a box. Press `?` for the shortcuts.

## Example API call

In PowerShell, write `curl.exe` instead of `curl`.

```
curl -F "file=@samples/vfr.mp4" http://localhost:8000/videos
{"id":5,"frame_count":355}

curl http://localhost:8000/videos/1/export
```

All addresses are listed at http://localhost:8000/docs.

## Results

Random jumps, seed 2026, Dell Latitude 3520 (Intel i5-1135G7, 16 GB, Windows 11), Chrome 159.
A program reads the number drawn in each picture.

| Clip | Jumps tested | Correct frame | Off by one | Off by more |
| --- | --- | --- | --- | --- |
| 30000/1001 fps | 20 | 20 | 0 | 0 |
| Variable frame rate | 20 | 20 | 0 | 0 |

Jumping to every frame of both clips (600 and 355) also gave no misses, in Chrome and in Edge 159.
To repeat this, open http://localhost:8000/selfcheck. Raw output is in [`results/`](results), in the
files that start with `v3_final`.

## My first versions were wrong

Correct jumps out of 20, same seed:

| Version | 30000/1001 fps | Variable rate |
| --- | --- | --- |
| 1. Time = frame ÷ fps | 10 | 1 |
| 2. Jump to the middle of the frame, and read the shown frame from the browser | 20 | 19 |
| 3. Version 2, with clips re-encoded without B-frames | 20 | 20 |

Version 2 had two problems on the variable-rate clip, and version 3 fixed both:

- **Just before a keyframe:** when every frame was tried, 11 of 355 showed the next frame instead.
- **The last frame:** asking for 354 showed 353, because the stored duration was too short.

**A later bug, now fixed:** just after opening on a later frame, the page could show the wrong number for
a moment (15 of 60 openings), because the browser reported the picture late. The page now waits up to
0.2 s for the right picture before it says "confirmed" (0 of 60).

## One decision and its cost

**Every upload is re-encoded**, to remove the B-frames that caused the misses in version 2. The cost
is waiting, space and a little picture quality. The 15-second ferry clip took 9 seconds and grew from
2.9 to 6.4 MB.

## What still fails

- Firefox and Safari are untested.
- Uploads have no progress bar, and the limit is 200 MB.
- Clips are refused if two frames share a time, or if the file stores no frame times.
- If two people change the same box, the second save is refused and that person must redo the change.
- All boxes of a video load at once, which is slow for a very long video.

## Tests

```
docker compose run --rm app sh -c "pip install -q -r requirements-dev.txt && python -m pytest -q"
docker compose run --rm app bash /scripts/make_clips.sh
```

The browser tests need Node.js, Chrome and the app running:

```
cd e2e
npm ci
npx playwright test
```

## Credits

- "Foilcat passing slower ferry in Hong Kong" by Leonhard Weese, CC BY 3.0
- ["Motorway A40 - on bridge above the traffic"](https://commons.wikimedia.org/wiki/File:Motorway_A40_-_on_bridge_above_the_traffic.webm)
  by Kathinka Engels / Sounds of Changes, CC BY 3.0 Unported

Both were trimmed, resized and had their sound removed: see [`samples/CREDITS.md`](samples/CREDITS.md).
AI tools wrote the code and this README: see [`AI_USAGE.md`](AI_USAGE.md).
