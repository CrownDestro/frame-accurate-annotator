# AI usage

## Planning

The implementation strategy was AI-assisted. It included measurements from a separate
prototype, and it predicted the B-frame seeking bug before this repository existed.
Numbers in this repository's README and `results/` come only from commands run here.

## Code
# AI usage

I used AI tools for most of this project.

**Claude helped me plan.** It suggested the design, tested the main idea in a separate prototype, and warned me that B-frames could cause wrong frames. It also made the screen mockup.

**Claude Code wrote** the code, tests, scripts and README, and ran the measurements in `results/`.

**What I did**

- Directed the work in small steps and kept the design simple.
- Had three versions measured, not only the final one.
- Asked for the label editing, the cleaner screen and the five-frame jump.
- Decided to fix the wrong frame number that appeared just after the page opened.
- Chose the motorway clip and confirmed its credit.

**How it was checked**

- Claude Code ran the backend and browser tests, the 20 jumps, every frame of both test clips, and a fresh-clone test.
- I used the app and ran the self-check myself, as shown in my video.

**Note:** Every number in the README comes from commands run in this repository.empty volumes: four clips in the right order, and `test_seed.py` compares every box |
