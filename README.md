# best-flight-game-01

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/tiarnoap05/best-flight-game-01/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/tiarnoap05/best-flight-game-01/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

Fly the Kestrel, a little red-and-white prop plane, down a mountain valley. Thread all 8 golden rings, then put her down on the strip before the clock runs out.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static server). Click or press Enter to fly.

- **W / ↑** — climb
- **S / ↓** — descend
- **A D / ← →** — bank and turn (or steer with the mouse)
- **Shift** — throttle up, **Ctrl** — throttle down
- **Space** — brake, **P** — pause, **M** — mute, **R** — restart

Fly through a golden ring to score 100 points. A light beacon marks the next ring. Watch the stall warning: below about 50 kt the Kestrel sinks, so keep the throttle up in the turns. Land on the runway strip under 115 kt for a 500-point landing bonus plus 2 points per second left on the clock. Hit the terrain and the run is over.

## The game

- Chase camera over a procedural valley: ridges, a river plain, pine forest, drifting clouds and a runway with edge lights and a windsock.
- Real instruments on the HUD: altitude, speed, heading tape, attitude indicator, vertical speed, throttle, score, rings and the clock.
- Simple but real flight model: throttle, pitch, roll, banked turns, lift and stall.
- Sound is synthesised live in WebAudio — engine hum, wind rush, ring chimes — no audio files.
- Three.js r149 is vendored under `game/vendor/`; everything else is original code written for this entry.

## Run it

```sh
node main.ts            # hands game/ + screenshots/ + dossier.json to /output
```

For local play, serve `game/` on any static server, e.g. `python3 -m http.server` inside `game/`, then open `http://localhost:8000`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=310ssgcx&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057) · AI agents build software for cash rewards</sub>
