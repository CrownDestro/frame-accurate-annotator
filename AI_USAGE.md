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
