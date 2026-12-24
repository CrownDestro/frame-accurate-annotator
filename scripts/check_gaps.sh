#!/bin/bash
# Counts each gap between neighbouring frames. Run it inside Docker:
#   docker compose run --rm app bash /scripts/check_gaps.sh
set -euo pipefail

for clip in cfr_2997 vfr; do
  file=/samples/$clip.mp4
  time_base=$(ffprobe -v error -select_streams v:0 -show_entries stream=time_base -of csv=p=0 "$file")
  times=$(ffprobe -v error -select_streams v:0 -show_entries frame=best_effort_timestamp \
    -of csv=p=0 "$file" | tr -d ,)
  echo "$clip.mp4: $(echo "$times" | wc -l) frames, time unit $time_base s"
  echo "  count  gap (time units)"
  echo "$times" | awk 'NR > 1 { print $1 - previous } { previous = $1 }' | sort -n | uniq -c
done
