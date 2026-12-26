# embervale-open-world

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/anemomonimo12-sys/embervale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/anemomonimo12-sys/embervale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Embervale — The Lantern Road** is a complete open-world game in plain canvas 2D: one large crossable valley (4800×3600) with pine forest, meadow, Crystal Lake, dust flats and a mountain ridge, joined by the Lantern Road between 8 named landmarks — Embervale Village, the Old Mill, Windmill Hill, Pinewatch Tower, Crystal Lake, Dustmarket, Sunspire Lighthouse and the Ember Shrine.

You are Wren, the village lantern-keeper. A six-step quest chain crosses the whole map: speak with Elder Mira, gather 5 ember shards in the wilds, temper them at the Old Mill, drive the **ember cart** (enter/exit with E) to Dustmarket for lantern oil, light the Sunspire Lighthouse, and relight the Ember Shrine. Travel on foot (WASD, Shift to sprint, mouse-aimed sword) or by vehicle; follow the golden route dashes, the quest tracker and the minimap, or press M for the big map and click to pin your own waypoint. Villagers stroll and talk, ember slimes chase and drop loot, birds drift overhead, and a full day/night cycle with rain weather rolls over the valley. No build step, no network, no external libraries — original names, art and synthesized sound throughout.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
# (or serve game/ with any static file server)
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=pqs0bqkp&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>

## How to play

- **WASD / arrows** walk, **Shift** sprint, **mouse** aims your sword, **click / Space** swings it.
- **E** talks to villagers, lights lamps, and enters/exits the ember cart; drive with WASD.
- **M** opens the big map of Embervale — click it to pin a waypoint and a golden route.
- **N** toggles the synthesized sound. Health, stamina, coins, shards, clock and weather are on the HUD.

## Layout

- `game/index.html` — the page; `game/src/world.js` — valley data and generation; `game/src/render.js` — all canvas drawing (terrain, landmarks, HUD, maps, screens); `game/src/main.js` — state, input, quests, vehicle, combat; `game/src/audio.js` — WebAudio synth, no audio files.
- `main.ts` hands the entry in (copies `game/` and `screenshots/` to `/output`, writes `dossier.json` via the kit's `vendor/makefun-game.ts`); `serve.ts` is a tiny local static server.
- `screenshots/` holds real browser renders of the game (cover first).
