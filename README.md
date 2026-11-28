[![make.fun competition](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/meigidimas/best-flight-game-20261126-0057-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/meigidimas/best-flight-game-20261126-0057-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057)

# Merpati Express — Sky Courier of the Nusantara Isles

A complete, original flight game for the [make.fun "Make the best flight game" bounty](https://make.fun/bounty/best-flight-game-20261126-0057). Fly a little prop courier plane between the islands of a tropical archipelago: thread glowing delivery rings, watch your fuel, and put her down gently on the runway.

## Play it

Serve `game/` with any static HTTP server and open `game/index.html` in desktop Chrome. No build step, no network requests — every file the game loads lives under `game/`.

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or open the folder with any static server of your choice.

## How to fly

| Input | Does |
| --- | --- |
| `W` / `S` | Throttle up / down |
| `↑` / `↓` (or `I` / `K`) | Pitch up / down |
| `←` / `→` (or `A` / `D`) | Bank and turn |
| `C` | Chase / cockpit camera |
| `P` | Pause |
| `M` | Sound on / off |
| `R` | Restart the sortie |
| Mouse drag | Look around from the chase camera |
| `Enter` | Start / take off from a menu |

## The game

Three sorties, each a delivery run with its own rings and destination:

1. **First Parcel** — three rings from Madiun Field to Pantai Airfield.
2. **Island Hop** — four rings over the open sea, then home to Madiun Field.
3. **Storm Run** — low cloud, tight rings, half a tank of fuel.

Banking turns the nose; speed, throttle and pitch decide whether you climb, cruise or stall. Land on the runway centreline, slow and level, for the delivery bonus — a perfect touchdown pays extra. Run out of fuel and you glide: any flat ground will do, the sea will not. Crashes and ditchings end the sortie; press `R` to fly it again. Your best score carries across sorties until you return to the title screen.

The HUD shows airspeed (knots), altitude (feet AGL), heading with a compass strip, an attitude indicator, fuel and throttle — and the distance to the next ring. Cockpit view adds a lit instrument panel. Engine hum, wind, ring chimes and touchdown thuds are synthesised live with the Web Audio API; there are no audio files.

## What's inside

- `game/index.html` — the page: two canvases (3D + HUD) and the menu overlay.
- `game/src/main.js` — boot, game loop and screens.
- `game/src/config.js` — tuning, missions and airfields.
- `game/src/world.js` — the islands: terrain, sea, sky, clouds, trees, houses, runways and rings.
- `game/src/aircraft.js` — the Merpati Express, built from primitives.
- `game/src/flight.js` — the arcade flight model and landing/crash rules.
- `game/src/input.js` — keyboard and mouse.
- `game/src/hud.js` — the lit instruments (2D overlay canvas).
- `game/src/audio.js` — procedural sound, no audio files.
- `game/src/missions.js` — sorties, scoring and the delivery loop.
- `game/src/render.js` — renderer, chase and cockpit cameras.
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover|cockpit|landing|mission`).
- `game/src/random.js` — seeded RNG and value noise.
- `game/vendor/three.module.min.js` — Three.js r160, vendored as a minified build.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — four real renders of the game's own code (1280×800).

## Screenshots

1. `1-cover.png` — chase view over Madiun Field, runway ahead, first ring glowing.
2. `2-cockpit.png` — from the pilot's seat, instruments lit, ring dead ahead.
3. `3-landing.png` — short final over the runway, all rings cleared.
4. `4-mission.png` — threading a ring low over the sea on the Storm Run.

## License

MIT — see [LICENSE](LICENSE).
