#!/bin/bash
# Makes the two test clips. Run it inside Docker:
#   docker compose run --rm app bash /scripts/make_clips.sh
set -euo pipefail

OUT=/samples
FONT=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf

# The frame number as digits, for people to read. The first frame is 0.
NUMBER="drawtext=fontfile=$FONT:text='%{frame_num}':start_number=0:x=40:y=40"
NUMBER="$NUMBER:fontsize=96:fontcolor=white:box=1:boxcolor=black:boxborderw=16"

# The same number in binary, for a program to read without OCR:
# 12 cells of 40 px, lowest bit on the left, white means 1.
STRIP="drawbox=x=40:y=640:w=480:h=40:color=black:t=fill"
for i in $(seq 0 11); do
  IS_ONE="mod(floor(n/pow(2,$i)),2)"
  STRIP="$STRIP,drawbox=x=$((40 + i * 40)):y=640:w=40:h=40:color=white:t=fill:enable='$IS_ONE'"
done

ENCODE="-c:v libx264 -preset veryfast -crf 18 -g 15 -pix_fmt yuv420p"

ffmpeg -y -v error -f lavfi -i testsrc2=size=1280x720:rate=30000/1001 -frames:v 600 \
  -vf "$STRIP,$NUMBER" $ENCODE "$OUT/cfr_2997.mp4"

# Drop frames but keep the original times: 30 fps, then 10 fps from 6 s, then 15 fps from 13 s.
# The number is drawn after the drop, so it counts the frames that are really in the file.
DROP="select='if(lt(t,6),1,if(lt(t,13),not(mod(n,3)),not(mod(n,2))))'"
ffmpeg -y -v error -f lavfi -i testsrc2=size=1280x720:rate=30 -t 20 \
  -vf "$DROP,$STRIP,$NUMBER" -fps_mode passthrough -enc_time_base 1:90000 \
  $ENCODE "$OUT/vfr.mp4"

echo "Made $OUT/cfr_2997.mp4 and $OUT/vfr.mp4"
