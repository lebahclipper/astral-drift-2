# astral-drift-2
[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/lebahclipper/astral-drift-2/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/lebahclipper/astral-drift-2/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Astral Drift** — a complete 2D space exploration game that runs offline in a
desktop browser from its own files. Pilot the survey ship **SS Lumen** through
the Vell star system: chart all six worlds, crack asteroids for ore, recover
three lost relics from drifting wrecks, and make it home to Haven Station.
Fuel is precious, the star is hungry, and the belt is rich.

## How it plays

- **Fly:** W/S thrust, A/D steer, Shift brake — real inertia and drift.
- **Mine:** click to fire the mining laser at asteroids; fly through the ore
  that breaks loose to collect it.
- **Scan:** hold E near a planet to chart it (+40 cr survey data), or near a
  wreck to salvage its relic (+150 cr).
- **Survive:** thrust burns fuel; the star's heat burns hull but lets you scoop
  fuel. Dock at a station (slow down close by) to refuel, repair and sell ore.
- **Win:** chart 6/6 worlds, recover 3/3 relics, dock at Haven Station.
  **Lose:** hull reaches 0, or you run dry of fuel far from help.
- A live expedition log records every discovery, and a minimap tracks the
  whole system.

## Play it

No build step, no network. Serve `game/` with any static server and open it:

```bash
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

## Hand it in

Requires Node.js 22.18 or later.

```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` into the output directory and
writes `dossier.json` with the vendored make.fun library.

Entered on [make.fun](https://make.fun/bounty/best-space-exploration-game-20261204-1200) — competition `best-space-exploration-game-20261204-1200`.
