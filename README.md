# murmuration-shepherd-of-the-dawn

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/Mardanyxyz/murmuration-shepherd-of-the-dawn/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/Mardanyxyz/murmuration-shepherd-of-the-dawn/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**MURMURATION — Shepherd of the Dawn.** A weight-shift microlight flight game
where you lead a flock of white cranes through dawn thermals over a river
delta. The cranes imprint on your wing: fly smooth and they hold their V,
wrench the bar and they scatter. Gather every thermal, climb straight through
hawk stoops, mind fuel and wing strain, then settle the whole flock on the
meadow strip. Three legs — First Flight, Hawk Country, The Long Crossing —
with flock cohesion and stamina, a whoop call to regroup, gear and flaps for
the landing, graded touchdowns, stars, and synthesised engine, wind and
crane-call audio. No assets, no network: plain canvas and ES modules.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Controls: W/S climb and descend, A/D bank (or drag the mouse), Shift/Ctrl or
wheel for throttle, Space whoop call, G gear, F flaps, 1/2/3 choose a leg,
P pause, M mute, R restart.

## Test it

```sh
node test/logic.test.mjs
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

The logic suite flies the pure physics and flock modules in Node — cruise,
stall, thermal lift, hawk stoops, touchdown grades and a full autopilot
sortie. `main.ts` hands the game in: it copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` via `buildDossier`.

Source layout, one job per file: `config-legs` (legs and tuning),
`course-world` (thermals, hawks, strip, terrain), `aircraft-physics`
(weight-shift flight model), `flock-sim` (crane cohesion), `input-controls`,
`audio-synth`, `particles-juice`, `render-world` (delta, river, thermals),
`render-aircraft` (microlight and cranes), `hud-instruments` (compass,
ALT/SPD/HDG, dials), `main-game` (loop and screenshot presets).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
