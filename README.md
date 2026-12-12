# maze-game-01 — EMBERWICK LABYRINTH

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/6czjrpycfp-prog/maze-game-01/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/6czjrpycfp-prog/maze-game-01/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>

**EMBERWICK LABYRINTH** is a lantern-bearer's escape through a shifting hedge maze. Carry the last light through five named stages — Hedge Gate, Stone Hollow, Autumn Thicket, Violet Deep and the Ember Heart — each maze larger, darker and better guarded than the last.

One verb, done deep: the **lantern flare**. It burns one measure of oil to burst light outward, stunning every pursuer near you and pushing back the dark — but oil is scarce, so every flare is a decision. Embers scattered through the maze refill your oil and your score. Steal each stage's keys to unlock the exit gate while **Wardens** hunt you head-on and **Specters** drift to where you are heading and wait there. Every pursuer wears its state on its head — `!` chasing, `?` searching your last-seen corner, `★` stunned, `·` patrolling — so the danger is always readable. Vine **SHIFT doors** open and close as the hedge rearranges itself: shortcuts that move, never traps that seal you in. Three lives, a darkness countdown per stage, score and time bonuses, a result screen with per-stage stats, pause, synthesized WebAudio (flare whoosh, key chime, warden growl, hedge rustle), particles and screen shake, and a best score that persists between runs. Mazes are seeded and deterministic. Pure static files, no network, no libraries.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

WASD / arrows — move · Space / J / click — lantern flare (stuns pursuers, costs 1 oil) · drag — steer on touch · P — pause · M — sound · Enter — start / play again · R — restart run

## Layout

- `game/` — the static game (`index.html`, `style.css`, `src/` modules: config, seeded RNG, maze generation + BFS, pursuer AI, world simulation, rendering, input, audio, screenshot staging)
- `main.ts` — copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged
- `screenshots/` — four 1280×720 renders of the game itself (`?shot=cover|menu|play|end`)
