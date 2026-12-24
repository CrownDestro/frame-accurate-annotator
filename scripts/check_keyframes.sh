#!/bin/bash
# Lists the display and decode time of every keyframe in a stored video. Run it inside Docker:
#   docker compose exec app bash /scripts/check_keyframes.sh /data/FILE.mp4
set -euo pipefail

echo "container duration: $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$1") s"
echo "last frame starts:  $(ffprobe -v error -select_streams V:0 -show_entries frame=best_effort_timestamp_time \
  -of csv=p=0 "$1" | tr -d , | tail -1) s"
echo "keyframes: display_time,decode_time"
ffprobe -v error -select_streams V:0 -show_entries packet=pts_time,dts_time,flags -of csv=p=0 "$1" \
  | grep K | cut -d, -f1,2
