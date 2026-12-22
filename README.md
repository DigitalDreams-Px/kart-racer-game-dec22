# Sunset Shallows Grand Prix

[![make.fun bounty](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/DigitalDreams-Px/kart-racer-game-dec22/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/DigitalDreams-Px/kart-racer-game-dec22/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

An original kart racer built for the make.fun bounty
[Make the best kart racer game](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

Eight karts race a golden-hour beach circuit — a beach straight with a grandstand,
east cliffs, a lighthouse hairpin, a northern sweeper and an S-bend through the
palms. Drift through bends to charge a boost, grab item boxes for a Turbo Chilli,
Bubble Shield, Sunscreen Slick or Boomerang, hit the orange boost pads, and cross
the finish first over 1, 3 or 5 laps against seven AI rivals (Wally, Carla, Pippa,
Bruno, Suki, Old Tom and Midge) at Chill, Club or Pro difficulty.

## Play

Open `game/index.html` in a desktop browser, or serve it locally:

```sh
node serve.ts        # http://localhost:8080
```

No build step, no libraries, no network requests — plain static files, canvas
drawing and WebAudio-synthesised sound.

## Controls

- Drive: arrow keys or WASD (brake/reverse on ↓ / S)
- Drift: hold Space through a bend, release for a boost
- Item: E (or Enter)
- Pause: P or Esc · Mute: M · Restart from pause/results: R
- Mouse: menu buttons for start, lap count and difficulty

## Layout

- `main.ts` — hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-game.ts` — the kit's library, unchanged
- `game/` — the playable game (`index.html` plus ES modules under `game/src/`,
  one job per file: track, karts/AI, items, render, HUD, input, audio)
- `screenshots/` — four real renders of the game (cover first)
- `shots.json` — the staged scenes used to take the screenshots

Run the hand-in locally with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

MIT licensed — see `LICENSE`.
