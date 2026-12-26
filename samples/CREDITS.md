# Clip credits

## ferry_demo.mp4

- **Title:** Foilcat passing slower ferry in Hong Kong
- **Author:** Leonhard Weese
- **Source:** https://commons.wikimedia.org/wiki/File:Foilcat_passing_slower_ferry_in_Hong_Kong.webm
  (first published at https://www.youtube.com/watch?v=elzTxM8RuNU)
- **Licence:** Creative Commons Attribution 3.0 (CC BY 3.0), https://creativecommons.org/licenses/by/3.0/
- **Changes:** trimmed to 15 seconds, resized from 1920×1080 to 1280×720, sound removed and
  converted to H.264

Made from the source file with:

```
ffmpeg -ss 2 -i Foilcat_passing_slower_ferry_in_Hong_Kong.webm -t 15 -an -vf scale=1280:720 \
  -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -movflags +faststart ferry_demo.mp4
```

## motorway_demo.mp4

- **Title:** Motorway A40 - on bridge above the traffic
- **Author:** Kathinka Engels / Sounds of Changes
- **Source:** https://commons.wikimedia.org/wiki/File:Motorway_A40_-_on_bridge_above_the_traffic.webm
- **Licence:** Creative Commons Attribution 3.0 Unported (CC BY 3.0),
  https://creativecommons.org/licenses/by/3.0/. The page's licence tag says 3.0, while its
  Permission field says CC BY 4.0.
- **Changes:** trimmed to 10 seconds, resized from 1280×720 to 960×540, sound removed and
  converted to H.264. At this size the number plates cannot be read.

Made from the source file with:

```
ffmpeg -ss 7 -i Motorway_A40_-_on_bridge_above_the_traffic.webm -t 10 -an -vf scale=960:540 \
  -c:v libx264 -preset slow -crf 23 -pix_fmt yuv420p -movflags +faststart motorway_demo.mp4
```

## cfr_2997.mp4 and vfr.mp4

Made for this project by `scripts/make_clips.sh` from ffmpeg's built-in test picture.
