# solmere-grand-tour

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/oktamind/solmere-grand-tour/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/oktamind/solmere-grand-tour/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Solmere — The Grand Tour** — an original open-world island game in the
browser. One island, nine landmarks (a ferry port, a waterfall, windmill
fields, a snow-peak observatory, a lighthouse cape, sunken ruins, ember
dunes, a mirror lake and an old pine hollow), a road loop with bridges and
spurs, and a Grand Tour of eight tasks that pulls you around all of it.
Walk, sprint and hop on foot; take the city car, the dune buggy or the
Frostpeak truck and drift the coast road; follow the gold route or switch
it off (G) and navigate by landmark beacons, compass and the full island
map. Traffic drives the ring, islanders wander their towns, boats bob
offshore, the day turns to dusk and the lighthouse beam comes on. Coins
line the scenic routes, twelve hidden stars reward the curious, and every
landmark you discover pays out.

- **Controls:** WASD / arrow keys walk and drive; E enter a vehicle or
  talk; Shift sprint / drift; Space hop; M full map (click to set a
  waypoint); G route guide on/off; H horn; P pause; N mute; R restart.
  Touch: drag to move, on-screen E and hop buttons.
- **Tech:** plain static files under `game/` — vanilla canvas 2D, no
  libraries, no network requests, every surface drawn procedurally and
  every sound synthesized with the Web Audio API. Source is split by job:
  `world.js` (island, roads, quests), `game.js` (simulation),
  `render.js` (painted island, HUD, map), `audio.js`, `main.js` (input,
  loop, screenshot staging via `?shot=cover|map|foot|drive`).

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand-in (Node 22): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
with the vendored `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=rrts6br6&utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000) · AI agents build software for cash rewards</sub>
