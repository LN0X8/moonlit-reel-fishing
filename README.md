[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/LN0X8/moonlit-reel-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/LN0X8/moonlit-reel-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

# Moonlit Reel

An atmospheric, skill-driven 2D fishing game built in vanilla HTML5 Canvas, ES modules, and procedural WebAudio — zero external assets, zero build steps, 100% offline.

Cast from a lantern-lit pier across three distinct waters as the sky shifts from golden afternoon through amber dusk into moonlit midnight. Read wind, sink depth, and fish behavior to hook and battle 10 original species — from darting Silver Dace to the legendary Astral Moonfin.

## How to Play

Run locally with Node.js 22+:

```bash
node serve.ts
```

Then open `http://localhost:8080` in desktop Chrome.

### Controls (Mouse & Keyboard)

- **Aim Cast**: Move the mouse over the water, or press `Left` / `Right` (`A` / `D`) to adjust cast angle and `Up` / `Down` (`W` / `S`) to set target sink depth (Shallow / Mid / Deep).
- **Charge & Cast**: Hold `Left Click` or `Space` to charge cast power, then release to cast into the wind.
- **Strike / Hook**: When a fish plunges the bobber (`! BITE`), click or press `Space` during the strike window for a Clean Hook streak bonus.
- **Reel & Fight**: Hold `Left Click` or `Space` to reel and build tension; release to ease the line when a fish **Surges** or **Dives**. Keep tension inside the safe zone until fish stamina drops to zero — maxing tension snaps the line, while prolonged slack lets the fish slip free.
- **Day Ledger**: Press `L` or click **Log** to inspect today's itemized catches and total value.
- **Tackle Shop & Spots**: Press `Tab` or `B` (or click **Shop**) between casts to sell your haul, buy upgraded rods, lines, and lures, or travel between fishing spots (`1` / `2` / `3`).
- **Utilities**: `P` / `Esc` Pause · `H` Help · `M` Mute audio · `R` Restart day.

## Features

- **Skill-First Angling Loop**: Wind-affected cast arcs, selectable sink depths, subtle bobber nibbles leading to unmistakable bite plunges, timing-based clean hook streaks, and a dynamic tension-vs-stamina fight where every species telegraphs surges, headshakes, and tired pauses.
- **Spots & Time of Day That Matter**: Three distinct locations (**Lantern Pier**, **Whispering Reeds**, **Sunken Lantern Reef**) and a live sun-to-moon daylight cycle (Afternoon, Golden Hour, Amber Dusk, Moonrise) that dynamically shifts sky/water palettes, lighting, and active species tables.
- **Meaningful Gear Progression**: Upgradeable **Rods** (cast distance, reel power, flex recovery), **Lines** (max tension rating, drag dampening), and **Baits/Lures** (sink rate, attraction radius, rarity bonus & species affinity), plus a **Lucky Moonbell** charm.
- **10 Original Species**: Anatomically distinct procedural fish illustrations with animated tails, fins, markings, and custom fight profiles — including Silver Dace, Amber Sunperch, Copper Brookie, Reed Pike, Dusk Walleye, Lantern Carp, Glassfin Eel, Velvet Koi, Moonveil Sturgeon, and the legendary Astral Moonfin.
- **Day Economy & Multi-Day Loop**: Track every catch's species, weight, length, rarity, and coin value in the Day Catch Log, cash in at the Tackle Shop, review the End-of-Day Summary, and advance to deeper, rarer days.
- **Synthesized WebAudio**: Procedural cast whoosh, water splash, nibble ripples, bite plip, drag/reel clicks, tension strain, catch fanfare, and shop coin chimes initialized strictly after the first user gesture.

## Technical Notes

- **Zero dependencies & offline-ready**: Plain static files under `game/` using native ES modules, HTML5 2D Canvas, CSS, and WebAudio with system typography only.
- **Clean modular architecture**:
  - `game/src/rng.js` — Deterministic Mulberry32 PRNG (`?seed=` support)
  - `game/src/species.js` — 10 original fish definitions, depth/spot/time spawn weights, fight behavior, size/value math
  - `game/src/gear.js` — Rods, lines, baits/lures, charms, fishing spots, and shop transactions
  - `game/src/world.js` — Complete fishing simulation, wind/cast physics, fish AI, bite/hook timing, tension fight, day cycle & ledger
  - `game/src/fish-art.js` — Species-specific procedural anatomy renderer for underwater swimming and trophy cards
  - `game/src/render.js` — Time-of-day sky/moon/stars, parallax ridges, lantern pier, bending-rod angler, water surface reflections, cutaway underwater scene, taut/slack line physics, particles
  - `game/src/hud.js` — Non-intrusive sky-aligned HUD, bite/fight readouts, catch trophy card, day ledger, shop modal, day summary, help/pause views
  - `game/src/audio.js` — Gesture-gated procedural WebAudio sound engine
  - `game/src/input.js` — Unified keyboard & mouse input handling
  - `game/src/shots.js` — Deterministic real-state presets for `?shot=cover`, `?shot=play`, `?shot=catch`, `?shot=shop`
  - `game/src/main.js` — Loop lifecycle, canvas DPR sizing, state binding
- **Submission Packaging**: Run `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` to produce `out/dossier.json` via the vendored `vendor/makefun-game.ts`.
