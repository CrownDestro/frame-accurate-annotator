# AI usage

## Planning

The implementation strategy was AI-assisted. It included measurements from a separate
prototype, and it predicted the B-frame seeking bug before this repository existed.
Numbers in this repository's README and `results/` come only from commands run here.

## Code

Claude Code ran the checks below. My own review is not recorded here until I have done it.

| Part | Written by | How it was checked |
| --- | --- | --- |
| Compose stack, `/health` | Claude Code | Two pytest tests; stopped the real database and saw a 503, restarted it and saw a 200 |
| Database schema | Claude Code | Restarted the app with tables already present; a box on a missing frame was rejected by the foreign key |
| React page served by FastAPI | Claude Code | Built in Docker; opened in headless Chrome and read the status text |
| Test clip and gap scripts | Claude Code, from commands in the strategy | Read the binary strip from all 955 frames and found no mismatch; viewed the digits on four frames; gap counts saved in `results/clip_gaps.txt` |
| Upload, frame times, Range | Claude Code | pytest compares every stored time with the original clip; tried odd-sized, rotated, trimmed and randomly timed files. This found that frames sharing one time were accepted; they are now rejected |
| Upload form | Claude Code | Uploaded a text file and a real clip in Chrome |
| Player and seeking (`useFrameSeek.ts`) | Claude Code | Three versions measured with the same seed; raw output in `results/v1_*`, `v2_*`, `v3_*`. The strategy predicted the misses before keyframes. It did not predict two problems found here: jumping twice to one frame hung an early v2, and v2 missed the last variable-rate frame |
| Self-check page | Claude Code | Read each picture again 300 ms later on 100 seeks and got the same number, so v1 misses are not caused by reading too early |
| Boxes API | Claude Code | pytest covers all three ways to send the box id, missing frames, bad values and a 409 on an old version |
| Box editor | Claude Code | `e2e/editor.spec.ts` draws, moves, resizes, relabels and deletes in Chrome and compares with the stored values. On an old copy with B-frames, asked for frame 239, saw 240, and the box was stored on 240 |
| COCO export | Claude Code | pytest rebuilds every box from the export and compares it with the stored boxes and with the values first sent |
| Shortcuts, copy previous, undo | Claude Code | `e2e/shortcuts.spec.ts` presses the real keys in Chrome and compares with the stored boxes, including carrying two boxes across 30 frames |
| Input formats | Claude Code | Made ten kinds of file from the numbered clips, uploaded them and compared every frame's picture with its number in Chrome (`results/v3_formats.json`). This found that `.ts` and raw H.264 files caused a server error; both are fixed |
| Error messages | Claude Code | pytest checks the sentence for missing, wrong and broken input |
| Demo data (`seed.py`) | Claude Code; box positions chosen by eye from the frames | Started on empty volumes, killed it during conversion, started again and restarted: always three clips and twelve boxes, never twice. Looked at six of the frames with boxes in Chrome |
| Fix to autosave | Claude Code | A browser test failed once and showed that a box could be called saved while a newer change was waiting. A slowed-network test failed before the fix and passed after it |
| README | Claude Code | Numbers taken from files in `results/`; its commands were run in a fresh clone in PowerShell |
| Fresh-clone test | Claude Code | New folder and volumes, image built without cache; output in `results/fresh_clone.txt` |
| Layout clean-up, Shift + drag, video and frame in the address | Claude Code, from my list of changes | `e2e/layout.spec.ts` checks that everything fits at 1366×768 and 1920×1080, the picker, the dialog and the reload. The accuracy check was run again: `results/v3_ui_*.json` |
| Restyle from my mockup, slider, label order, rename | Claude Code | `e2e/layout.spec.ts` and `e2e/labels.spec.ts`, including a rename while someone else changes a box. The accuracy run after it (`results/v3_mockup_*.json`) had one wrong number on the first jump after a page load. The version before the restyle does it too: `results/first_jump_wrong_number.json` |
| Fix for a wrong number just after opening (`useFrameSeek.ts`) | Claude Code found it when a self-check run failed; I decided that it should be fixed and set the conditions | `e2e/confirm.spec.ts` watches the page on every screen refresh. It was committed failing, before the fix: 15 of 60 openings wrong, then 0 of 60 (`results/v3_before_fix_*`, `v3_after_fix_*`). The first self-check jump did not fail in the runs just before the fix, so the proof for it is weaker. The old B-frame copy still shows 240 with a warning when asked for 239 |
| Scaling measurements | Claude Code | Scripts in `scripts/scaling/` and `e2e/scaling/`, raw output in `results/scaling_*`, run in a separate Docker project. The jump to minute 43 was checked against the number in the picture |
| `scripts/compare_coco.py` | Claude Code | Tried on two small made-up files where the right IoU was worked out by hand |
| Scaling answers | Drafted by Claude Code from my choices for each question and the measurements above | Numbers come from `results/scaling_summary.md`. My own labelling test for question 4 is still to be done |
| Shift + arrow moves 5 frames instead of 10 | Claude Code, at my request | `e2e/shortcuts.spec.ts` presses the keys in Chrome and reads the frame numbers |
| Second demo clip `motorway_demo.mp4` | Claude Code; I chose the video and confirmed the credit | Box positions were chosen by eye from the frames, then viewed in Chrome. Looked at enlarged frames: no number plate or face could be read. Started on empty volumes: four clips in the right order, and `test_seed.py` compares every box |
