# Driftlight Survey

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/arnesarizky/driftlight-survey/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/arnesarizky/driftlight-survey/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A 2D top-down space exploration game for the
[best space exploration game](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
bounty. You fly the surveyor ship *Kestrel's Lantern* through the unmapped
Veyl Reach, charting six hidden sites around the star Aureline — then you
come home to the Driftlight Beacon before the tanks run dry.

## How it plays

- **Thrust costs fuel, coasting is free** — every burn is a route decision.
  WASD / arrows to thrust and turn, or click the star map (or the void) to
  set a course and let the autopilot fly it.
- **Scan (E)** sends out a pulse that reveals hidden sites in range. A scan
  costs fuel and recharges, so scanning is a decision too.
- **Chart sites** by flying close to a revealed contact. Relics pay the
  most credits; the derelict *Shattered Choir* hides a fuel cache; the
  further a site sits from the beacon, the rarer the find.
- **Win** by charting all 6 sites and returning to the beacon. **Lose** by
  running dry adrift. The beacon refuels you — if you can reach it.
- The star map names every planet and every site you have found; the
  discovery log records each find with its payout.

## Run it

```sh
node serve.ts   # http://127.0.0.1:8080/
```

No build step, no network requests, no assets beyond the files in `game/`.
Sounds are synthesised with WebAudio (`game/audio.js`).

## Layout

- `game/index.html` — page and canvas
- `game/game.js` — loop, input, camera, autopilot, win/lose, `?shot=` scenes
- `game/ship.js` — ship physics: thrust, drift, fuel burn
- `game/map.js` — the Veyl Reach: star, planets, sites, starfield
- `game/scan.js` — scan pulse, reveal, charting
- `game/hud.js` — fuel gauge, credits/ore, star map, discovery log
- `game/audio.js` — synthesised bleeps and chimes
- `main.ts` — entrypoint: copies `game/` + `screenshots/` and writes the dossier
- `screenshots/` — four real renders of the game (cover first)

MIT licensed. Built from zero for this bounty.
