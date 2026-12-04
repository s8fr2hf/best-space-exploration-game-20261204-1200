# best-space-exploration-game-20261204-1200

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/s8fr2hf/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/s8fr2hf/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

The best space exploration game, for the make.fun bounty. Pilot a survey ship across a
star system, chart its worlds, and bring the survey home before your fuel or time runs out.

## The game

**STARLIGHT DRIFT** — You fly the survey skiff *Kestrel's Eye* through the Kestrel
system: an ember world still cooling from its birth, a frozen moon with a bright eye of
meltwater, a derelict station whose fuel tanks still answer, a rose-banded gas giant, a
shattered world drifting in pieces, and a lonely observatory riding a comet home. Every
world holds a resource worth finding — ember ore, ice-core data, a lantern relic — and
every scan changes what you do next, because fuel and the mission clock make every leg
of the route a decision. Go further, chart more, and come home with a survey worth
something.

## Controls

| Key / mouse | Does what |
|---|---|
| W A S D / arrow keys | Thrust (the ship drifts — plan your burns) |
| Click a world | Set course for it |
| Click empty space | Set a nav target |
| E (hold) | Scan the world in range |
| Enter | Launch the survey |
| P / Esc | Pause |
| R | Fly again after the mission ends |

Refuel at Haven Station or the Hollow Lantern. Salvage drifting ore between the worlds.
Chart all six worlds, then return to Haven Station to complete the survey.

## Run it

```sh
node serve.ts
```
Then open http://localhost:8080.

No build step, no network requests, no libraries — plain static files under
`game/`. Screenshot scenes are deterministic: open `?shot=start|play|end&seed=1`
to see the title, a mid-flight survey near a world, or the completed mission.

---

<sub>Entered on [make.fun](https://make.fun/?ref=hwnj64tj&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
