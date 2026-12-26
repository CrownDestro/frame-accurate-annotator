# Frame-accurate video annotator

Draw boxes on video, and know that each box is saved on the frame you saw. FastAPI, PostgreSQL and React.

## Run it

You need Docker, and port 8000 free.

```
docker compose up
```

Open http://localhost:8000. The first run needs internet and a few minutes to build. It then converts
four demo clips, so the page takes about half a minute more to appear. Upload a clip, or use the
demo clip, and drag on the picture to draw a box. Press `?` for the keyboard shortcuts.

## Example API call

In PowerShell, write `curl.exe` instead of `curl`.

```
curl -F "file=@samples/vfr.mp4" http://localhost:8000/videos
{"id":4,"frame_count":355}

curl http://localhost:8000/videos/1/export
```

All addresses are listed at http://localhost:8000/docs. To change or delete a box, put its id in the
path (`/videos/1/boxes/7`), in `?box_id=7`, or in the body as `"id": 7`.

## Results

Random jumps, seed 2026, final version. Measured on a Dell Latitude 3520 (Intel i5-1135G7, 16 GB,
Windows 11) in Chrome 159. The picture's own frame number is read by a program and compared.

| Clip | Jumps tested | Correct frame | Off by one | Off by more |
| --- | --- | --- | --- | --- |
| 30000/1001 fps | 20 | 20 | 0 | 0 |
| Variable frame rate | 20 | 20 | 0 | 0 |

Jumping to every frame of both clips (600 and 355) also gave no misses, in Chrome and in Edge 159.
The page's own frame number matched the picture every time.

**My first versions were wrong.** Correct jumps out of 20, same seed:

| Version | 30000/1001 fps | Variable rate |
| --- | --- | --- |
| 1. Time = frame ÷ fps | 10 | 1 |
| 2. Jump to the middle of the frame, and read the shown frame from the browser | 20 | 19 |
| 3. Version 2, with clips re-encoded without B-frames | 20 | 20 |

Version 2 had two separate problems on the variable-rate clip:

- **Just before a keyframe:** when every frame was tried, 11 of 355 showed the next frame instead.
  Asking for 194 showed 195.
- **The last frame:** the one miss in the 20 random jumps was frame 354, which showed 353. The stored
  duration (19.900 s) was too short, because the last frame starts at 19.933 s.

In both cases the page gave the number of the frame really on screen, so a box would still have been
saved correctly. Version 3 fixed both.

**A later bug, now fixed:** just after opening on a later frame, the page could show the wrong number for
a moment (15 of 60 openings), because the browser reported the opening picture late. The page now waits up
to 0.2 s for the right picture before it says "confirmed" (0 of 60), and warns if another frame stays.

To repeat this, open http://localhost:8000/selfcheck. Raw output of
the final run is in [`results/`](results), in the files that start with `v3_final`.

## How a box gets the right frame

The server stores the time of every frame. After each jump, the browser reports the time of the
picture it is showing (`requestVideoFrameCallback`), and the page looks that time up. Boxes can only
be drawn once this is confirmed. They are stored in video pixels, on a frame that must exist in the database.

## One decision and its cost

**Every upload is re-encoded.** This removes B-frames, which caused the misses in version 2. The cost
is waiting, space and a little picture quality. The 15-second ferry clip took 9 seconds and grew from
2.9 to 6.4 MB. A 10-second 4K clip at 60 fps took 40 seconds.

## What still fails

- Firefox and Safari are untested.
- An upload is one long request, with no progress bar. The limit is 200 MB.
- Clips are refused if two frames share a time, or if the file stores no frame times.
- If two people change the same box, the second save is refused and that person must redo the change.
- Undo is forgotten when the page is reloaded, and there is no redo.
- All boxes of a video load at once, which would be slow for a very long video.
- Colours of HDR phone clips were not checked, only their frame numbers.

## Tests and test clips

```
docker compose run --rm app sh -c "pip install -q -r requirements-dev.txt && python -m pytest -q"
docker compose run --rm app bash /scripts/make_clips.sh
docker compose run --rm app bash /scripts/check_gaps.sh
```

The last two make the test clips and show that the gaps between frames vary. They need PowerShell
or a Linux or Mac terminal, because Git Bash changes the `/scripts` path.

Optional browser tests need Node.js, Chrome and the app running:

```
cd e2e
npm ci
npx playwright test
```

## Credits

Demo clips: "Foilcat passing slower ferry in Hong Kong" by Leonhard Weese, CC BY 3.0, and
["Motorway A40 - on bridge above the traffic"](https://commons.wikimedia.org/wiki/File:Motorway_A40_-_on_bridge_above_the_traffic.webm)
by Kathinka Engels / Sounds of Changes, CC BY 3.0 Unported. Both were trimmed, resized and had their
sound removed. See [`samples/CREDITS.md`](samples/CREDITS.md). AI tools wrote the code and this README:
[`AI_USAGE.md`](AI_USAGE.md) says what and how it was checked.
