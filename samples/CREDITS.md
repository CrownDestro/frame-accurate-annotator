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

## cfr_2997.mp4 and vfr.mp4

Made for this project by `scripts/make_clips.sh` from ffmpeg's built-in test picture.
