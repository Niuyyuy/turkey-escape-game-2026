# Turkey Run — A Thanksgiving Escape

[![turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/Niuyyuy/turkey-escape-game-2026/rank.svg)](https://make.fun/bounty/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/Niuyyuy/turkey-escape-game-2026/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

An entry for [make.fun's best turkey escape game bounty](https://make.fun/bounty/turkey-run-game-01?ref=0wvmb34n).

The farmer is coming for Thanksgiving dinner. You are the turkey. Run for the woods.

## The game

A side-scrolling runner that plays offline in a desktop browser from its own static
files — no network, no build step, keyboard and mouse:

- **Run** — the turkey runs on its own through the farmyard, the garden and the
  kitchen yard, faster the further it gets. Each stage paints its own sky, hills
  and scenery — barn, sunflowers and pumpkin patches, then the farmhouse with its
  smoking chimney and washing line — and the palette melts from one into the next.
- **Jump** (Space / ↑ / W / click) — clear hay bales, fences, puddles, the
  scarecrow and the oven. Time it: the oven is tall, and hazards never stack
  closer than a fair landing strip apart.
- **Slide** (↓ / S) — duck under the carving knife swinging from its frame.
- **Collect** corn cobs and pumpkins for points; reach 1,000 m and the turkey escapes
  to the woods. Lose all 3 lives and the farmer catches it.
- **Hide** (slide through a haystack) — the farmer loses the trail and the run
  banks +15. A jump that clears a hazard by a whisker scores a +5 close call, and
  every 5th corn in a row without a hit adds a +10 streak bonus.
- **HUD** — score, distance, stage and lives, plus a progress bar to the woods and
  a farmer-proximity meter that flashes a warning when he is right behind you.
  Title screen, pause, and caught / escaped end screens with restart. Best score
  is kept in the browser.
- **Sound** — small WebAudio blips for jumping, sliding, corn, hits, near misses,
  stage changes and the escape fanfare.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. `?seed=N` fixes the run's random
pattern; `?shot=start|play|chase|end&seed=N` stages a screenshot scene (see
`shots.json`).

## Hand it in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/` — the game: `index.html` plus `src/` modules (`config`, `random`,
  `input`, `world`, `render`, `sound`, `shots`, `main`), one clear job each.
- `screenshots/` — 3–4 real renders of the game in a browser (cover first by name).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `main.ts` — the hand-in program. `serve.ts` — a local static server for testing.
