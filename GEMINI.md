# Sonic 3 Engine (Ice Cap Zone & Lava Reef Zone) — Engine & Agent Instructions

This repository contains an authentic browser-based recreation and multi-zone extension of **Sonic the Hedgehog 3** (**Ice Cap Zone Act 1** and **Lava Reef Zone Act 1**) built with vanilla JavaScript (HTML5 Canvas) and Node.js-compatible simulation.

---

## 1. Engine Architecture & Stack

- **Display & Resolution**: Native Sega Genesis resolution of 320×224 pixels, rendered to an offscreen buffer and integer-scaled with pixelated sampling.
- **Simulation Frequency**: 60 Hz fixed timestep (`1000 / 60` ms per frame).
- **DOM-Free Headless Core**:
  - The entire game simulation (physics, collision, state machines, sound synthesis, level geometry, and AI) is decoupled from browser DOM APIs.
  - `js/sprites/*.js` files are DOM-free on load (only `G.buildSprites()` touches Canvas).
  - Only `js/render.js` (Canvas 2D) and `js/audio.js` (Web Audio API) interact with the DOM/window at runtime.
  - The complete engine can be instantiated and tested in pure Node.js without browser or mock DOM overhead.
- **Namespaces & Registries**:
  - Global engine namespace: `S3` (or `G` inside IIFE closures).
  - Character Profiles & Extensions: `S3.Characters`, `G.extendCharacter(id, patch)` (`js/characters/registry.js`).
  - Campaign Levels: `G.LevelList`, `G.registerLevel(fn)` (`js/levels/registry.js`).
  - Sprite Bank & Builders: `G.sprites`, `G.SpriteBuilders`, `G.registerSpriteBuilder(fn)` (`js/sprites/base.js`).
  - Interactive Objects: `G.CustomObjects`, `G.registerObject(type, factory)` (`js/objects/base.js`).
  - Badnik Enemies: `G.Badniks`, `G.registerBadnik(type, cls)` (`js/badniks/base.js`).
  - Boss Encounters: `G.Bosses`, `G.registerBoss(type, cls)` (`js/bosses/base.js`).

### Symmetric Per-Zone Folder Layout & Script Load Order

All zone-specific code follows a symmetric kebab-case `<zone-slug>.js` convention (`ice-cap.js`, `lava-reef.js`) across `levels/`, `sprites/`, `objects/`, `badniks/`, and `bosses/`:

```text
js/
├── core.js
├── characters/   registry.js, sonic.js, tails.js, robotnik.js
├── terrain.js
├── player.js
├── levels/       registry.js, ice-cap.js, lava-reef.js
├── sprites/      base.js, ice-cap.js, lava-reef.js
├── objects/      base.js, ice-cap.js, lava-reef.js
├── badniks/      base.js, ice-cap.js, lava-reef.js
├── bosses/       base.js, ice-cap.js, lava-reef.js
├── render.js
├── synth.js
├── soundtrack.js
├── audio.js
└── game.js
```

- `js/characters/robotnik.js` holds ONLY shared Dr. Robotnik assets (head & Egg Mobile). Zone modules extend it via `G.extendCharacter('robotnik', patch)` (e.g., ICZ boss sprites/palettes/`deathEgg` in `js/sprites/ice-cap.js`, ICZ `boss` tunables in `js/bosses/ice-cap.js`).
- Adding a new zone `<zone-slug>`: create `js/{levels,sprites,objects,badniks,bosses}/<zone-slug>.js` and add the `<script>` / `vm` entries to `index.html`, `spritesheet.html`, `test/game_test.js`, and `test/loop_test.js`.

---

## 2. Physics & Art Standards

- **Sonic Physics Guide Adherence**:
  - Ground movement, acceleration (`acc`), deceleration (`dec`), friction (`frc`), gravity (`grv`), air drag, jump impulse (`jmp`), and slope factors strictly match authentic Genesis values.
  - Full loop traversal with collision layers (Layer A / Layer B) and dynamic path swappers.
  - Low-speed fall-off from vertical walls and ceilings triggers when `|gsp| < 2.5` between 45° and 315°.
- **Genesis VDP Palette Standards**:
  - 16 colors per palette line (index 0 is reserved for transparency).
  - Colors defined as 9-bit Genesis RGB hex values.
- **Sprite Encoding**:
  - Compact 4bpp run-length-encoded (RLE) strings `[width, height, anchorX, anchorY, rleData, paletteKey]`.
  - Authentic Genesis disassembly mappings:
    - Sonic hurt frame: AniSonic `$8D` (knocked backwards).
    - Sonic death frame: AniSonic `$A7` (arms-out pose).
    - Tails hurt frame: AniTails `$8A`.
    - Tails death frame: AniTails `$9C`.

---

## 3. Local Skills (`.agents/skills/`)

Specialized design and implementation playbooks reside in `.agents/skills/`:
- `.agents/skills/sonic-character-creator`: Palette setup, 4bpp RLE encoding, physics overrides, custom abilities (glide, climb, flight, double jump), animations, and HUD life icons.
- `.agents/skills/sonic-badnik-creator`: Badnik state machine, terrain raycasting, dual hitboxes (vulnerable body vs hazard spikes), destruction lifecycle, score awards, explosion FX, and Flicky/animal release.
- `.agents/skills/sonic-boss-creator`: Multi-phase boss architecture, arena locking, multipart composite machines (Egg Mobile + attachments), hit-flash palettes, destruction FX, and animal capsule drops.

---

## 4. Test-Driven Development (TDD) Mandate

Every code change must pass all automated test suites before being committed or built:

```bash
# Run all test suites
node test/game_test.js && node test/loop_test.js && node test/music_test.js
```

### Test Suites
1. `test/game_test.js`:
   - Ice Cap Zone Act 1: boot, snowboard intro, ice wall destruction, full traversal, 8 HP Eggmobile boss, capsule, results tally.
   - Lava Reef Zone Act 1: campaign transition, volcanic hazards (`LavaPool`, `LavaGeyser`, `CrumbleBlock`), badniks (`Magmaworm`, `Pyrexon`, `Cindermister`), full traversal, 3-phase `EggCrucible` boss, capsule, campaign end.
   - Core mechanics: damage, ring scatter, death/respawn, monitors, springs, spikes, Tails flight rescue, Super Sonic, Jump Shield, Chaos Emeralds.
   - Architecture & registries: `G.Characters` + `G.extendCharacter`, `G.SpriteBuilders`, per-zone `G.CustomObjects`, `G.Badniks`, `G.Bosses`, and full sprite bank generation.
2. `test/loop_test.js`:
   - 360-degree loop physics across both Ice Cap and Lava Reef loops, bidirectional traversal, speed sweeps (2–14 px/f).
   - Collision layers A/B, swapper gates, non-sticking guarantees.
3. `test/music_test.js`:
   - YM2612 FM synthesis + SN76489 PSG channels across Ice Cap, Lava Reef, boss, and jingle tracks.
   - Song compilation, loop points, BPM/key verification, deterministic rendering, and cue resolution across `js/game.js`, `js/objects/*.js`, and `js/audio.js`.

---

## 5. Build & Packaging

To generate the standalone single-file distribution bundle:

```bash
node tools/build_single.js
```

Outputs:
- `dist/sonic-agent-maker.html`: Fully self-contained single-file game with all scripts, sprites, and audio synthesizers inlined.
- `dist/sonic-agent-maker.zip`: Compressed archive for easy distribution.
