# Lumen Ring

![bounty](https://make.fun/badge/best-arcade-game-20261201-2000.svg)
![rank](https://make.fun/badge/best-arcade-game-20261201-2000/kansudo/best-arcade-game-20261201-2000/rank.svg)
![reward](https://make.fun/badge/best-arcade-game-20261201-2000/kansudo/best-arcade-game-20261201-2000/reward.svg)

A neon arcade original for the [best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000): fly a lone ship inside a glowing ring, dodge the shards, grab the orbs, and graze danger for combo.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open http://localhost:8080) — it plays offline in a desktop browser, no network requests, no libraries.

- **Fly** with `WASD` / arrow keys, or steer with the **mouse** — the ship chases your pointer.
- Your ship **fires on its own** at the nearest shard. You just fly.
- **Space or click** fires a pulse blast that clears every shard nearby (limited charges, +1 per wave cleared).
- **Grab orbs** for points. **Near misses** build your combo multiplier, up to **x5** — the risk pays.
- **Waves** escalate: darts, weaving stars, spinning gears and splitters that burst into fast motes, faster every wave.
- You have **3 lives**. A hit costs one and clears the space around you so the respawn is fair. **R** restarts instantly from the game-over screen. **P** pauses, **M** mutes.

The HUD shows your score at the top, lives as hearts in the top-left corner, pulse charges beneath them, and the wave number top-right. The game-over screen shows your final score, the wave you reached, and what took you down.

## Layout

- `main.ts` — the entry program (Node 22, stdlib only): copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `game/index.html` — the page; `game/src/` is the game, one job per file:
  - `config.js` — tuning and palette
  - `random.js` — seeded RNG
  - `input.js` — keyboard + mouse
  - `audio.js` — synthesized sound effects (WebAudio, no files)
  - `world.js` — rules: waves, spawning, collisions, combo, scoring, lives
  - `render.js` — all canvas drawing, HUD, title and game-over screens
  - `main.js` — frame loop, state machine, screenshot scenes
- `screenshots/` — real renders of the game (cover first).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
