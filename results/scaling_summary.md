# Scaling measurements

Measured on the computer in `machine.txt`, with the browser and server on the same laptop, so no real
network was between them. A separate Docker project held the data.

| Question | Measurement | Result | Source |
| --- | --- | --- | --- |
| 1 | Stored size, ferry / 29.97 fps / variable clip | 25.6 / 33.8 / 24.1 MB per minute | `scaling_sizes.txt` |
| 1 | 320 jumps on the two test clips | median 11 ms, slowest 128 ms, 0 wrong | `scaling_jumps.txt` |
| 1 | Jump to minute 43 of a 60-minute, 2.03 GB clip, 10 new sessions | median 64 ms, slowest 79 ms, 10 of 10 right pictures | `scaling_hour.txt` |
| 1 | Video data for opening that clip and jumping | median 17.6 MB, most 18.4 MB | `scaling_hour.txt` |
| 1 | Converting the 15-second ferry clip | 8.6 s | `reencode_cost.txt` |
| 2 | Two pages move one box | first save 200, second 409; first version kept and shown to both | `scaling_conflict.txt` |
| 3 | One frame out of 540,013 boxes, with / without the index | median 0.23 ms / 25.77 ms | `scaling_boxes.txt` |
| 3 | 301 nearby frames (1,505 boxes), with the index | median 3.97 ms | `scaling_boxes.txt` |
| 3 | All 540,000 boxes through the API / until the editor shows them | 53.7 MB in 13.0 s / 14.3 s | `scaling_boxes.txt` |
| 3 | Size of the boxes table with its indexes | 72.2 MB, of which the frame index is 9.7 MB | `scaling_boxes.txt` |
| 4 | IoU between two passes over 20 ferry frames | not measured yet | |
| 5 | Requests to other sites | editor 0, self-check 0, `/docs` 3 | `scaling_offline.txt` |
| 5 | Built images on a network with no way out | started, loaded the demo, took an upload, exported | `scaling_offline.txt` |
| 5 | Building with no network | fails at npm, apt and pip | `scaling_offline.txt` |

The one-hour clip is `cfr_2997.mp4` repeated 180 times. It was put straight into the database, because
the app refuses uploads over 200 MB.

## Commands

Run from the repository folder in PowerShell, with a separate copy of the app on port 8010 (`-p rskd_scale`).
Create `scale.yml` first, containing:

```
services:
  app:
    ports: !override
      - "8010:8000"
```

```
docker compose -p rskd_scale -f docker-compose.yml -f scale.yml up -d --build --wait
docker compose -p rskd_scale exec app python /scripts/scaling/sizes.py
docker compose -p rskd_scale exec app python /scripts/scaling/make_hour.py
node e2e/scaling/jumps.mjs
node e2e/scaling/hour.mjs
node e2e/scaling/conflict.mjs
docker compose -p rskd_scale exec app python /scripts/scaling/boxes.py
node e2e/scaling/all_boxes.mjs
node e2e/scaling/requests.mjs
```
