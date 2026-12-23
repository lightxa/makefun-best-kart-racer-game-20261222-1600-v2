# makefun-best-kart-racer-game-20261222-1600-v2

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/lightxa/makefun-best-kart-racer-game-20261222-1600-v2/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/lightxa/makefun-best-kart-racer-game-20261222-1600-v2/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

## Tidepool Turbo GP

An original kart racer that plays offline in a desktop browser from its own
static files. Eight karts, three laps, two circuits (Sunset Reef and the
Moonlit Mangrove), drift charging with two boost tiers, boost pads, pearl
lines that teach the racing line, a sandy beach shortcut on the inside of
one long bend, and five items weighted for comebacks: Turbo Bubble, Pearl
Shield, Kelp Snare, Seeker Star and the Tide Surge that slows everyone
ahead. Rivals rubber band, use their own items, dodge kelp and spin exactly
once when hit. Every sprite, sound and note of music is generated in code;
there are no external assets and no network requests.

## Controls

- W / Up: accelerate, S / Down: brake, A D / Left Right: steer
- SHIFT or SPACE while steering: drift, release for a charged boost
- E or F (or click the middle of the screen): use item
- Hold the mouse on the left or right side of the screen to steer
- 1 / 2 choose circuit on the title screen, 3 cycles rival difficulty
- P pause, R restart, M mute, Q back to title

## Run

Serve the game folder with any static server, or use the bundled one:

```sh
node serve.ts
# open http://localhost:8080
```

Hand in / build the dossier the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into `out/` and writes
`out/dossier.json` with the vendored make.fun library.
