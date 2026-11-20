# Sonic 3 Engine (Ice Cap Zone & Lava Reef Zone, Acts 1 & 2) — Engine & Agent Instructions

This repository contains an authentic browser-based recreation and 4-act multi-zone extension of **Sonic the Hedgehog 3** (**Ice Cap Zone Acts 1 & 2** and **Lava Reef Zone Acts 1 & 2**) built with vanilla JavaScript (HTML5 Canvas) and Node.js-compatible simulation.

---

## 1. Engine Architecture & Stack

- **Display & Resolution**: Native Sega Genesis resolution of 320×224 pixels, rendered to an offscreen buffer and integer-scaled with pixelated sampling.
- **Simulation Frequency**: 60 Hz fixed timestep (`1000 / 60` ms per frame).
- **DOM-Free Headless Core**:
  - The entire game simulation (physics, collision, state machines, darkness/light-switch/ghost haunting, sound synthesis, level geometry, and AI) is decoupled from browser DOM APIs.
  - `js/sprites/*.js` files are DOM-free on load (only `G.buildSprites()` touches Canvas).
  - Only `js/render.js` (Canvas 2D) and `js/audio.js` (Web Audio API) interact with the DOM/window at runtime.
  - The complete engine can be instantiated and tested in pure Node.js without browser or mock DOM overhead.
- **4-Level Campaign Progression (`G.LevelList`)**:
  1. `[0]` **Ice Cap Zone Act 1** (`id: 'icecap'`, `act: 1`, `music: 'level'`, `bossMusic: 'boss'`): Classic sky-blue snowy ridge snowboard intro -> ice caverns -> 2 loops -> 8-HP **Eggmobile** (`eggmobile`) -> Egg Capsule (no night tint, no darkness/switches/ghosts).
  2. `[1]` **Ice Cap Zone Act 2** (`id: 'icecap2'`, `act: 2`, `night: true`, `blizzard: true`, `darkMechanic: false`, `music: 'icecap2'`, `bossMusic: 'boss2'`): Nocturnal purple & black blizzard alpine peaks -> outdoor Blizzard Loop 1 & 3-tier frozen canyon (`caveMouthX >= 3500`) -> amethyst crystal cathedral with subterranean Loop 2 & location-based dynamic lighting (NO darkness decay, pull switches, or ghosts) -> 12-HP 3-phase **EggGlacier** (`egg_glacier`: Cryo Prism Barrage, Blizzard Cryo-Storm + `CryoBeam`, Absolute Zero Overdrive) -> Egg Capsule.
  3. `[2]` **Lava Reef Zone Act 1** (`id: 'lavareef'`, `act: 1`, `music: 'lava'`, `bossMusic: 'lava_boss'`): Volcanic basalt slopes, `LavaPool`s, `LavaGeyser`s, `CrumbleBlock`s, badniks (`Magmaworm`, `Pyrexon`, `Cindermister`) -> 2 loops -> 8-HP 3-phase **EggCrucible** (`egg_crucible`) -> Egg Capsule.
  4. `[3]` **Lava Reef Zone Act 2** (`id: 'lavareef2'`, `act: 2`, `darkMechanic: true`, `music: 'lavareef2'`, `bossMusic: 'lava_boss2'`): Exclusive home of the Sandopolis-style darkness mechanic — haunted obsidian volcanic ruins with pullable `LightSwitch`es, darkness decay & unhittable `Ghost`s (`Hyudoro`) -> 2 obsidian loops -> 12-HP 3-phase **EggCaldera** (`egg_caldera`: Obsidian Mortar + `CalderaWave`, Ash Blackout + Inferno Dash, Supernova Meltdown + `LavaFissure`s) -> Egg Capsule -> Campaign End (`state === 'end'`).
- **Darkness, Pull Switches & Unhittable Sandopolis Ghosts (Lava Reef Act 2 Exclusive)**:
  - Enabled **exclusively** on Lava Reef Zone Act 2 (`darkMechanic: true`; disabled on Ice Cap Act 1, Ice Cap Act 2, and Lava Reef Act 1). Decays `game.lightTimer` / `game.lightLevel` (`1..0`) once Sonic crosses `level.darkStartX` (or when `EggCaldera` calls `game.dimLights()` in Phase 2), progressing through `darknessStage` `0` (bright) -> `1` (twilight warning wisp) -> `2` (gloom stalker) -> `3` (pitch-dark haunting phantoms).
  - **`LightSwitch`** (`js/objects/base.js`, type `'lightswitch'`): Overhead pull chain (spawned only in Lava Reef Act 2) that calls `game.pullLightSwitch(duration)`, restoring `lightLevel = 1`, `darknessStage = 0`, emitting `'switch'` SFX, and banishing all active ghosts.
  - **`Ghost` / `Hyudoro`** (`js/objects/base.js`, type `'ghost'`): Strictly unhittable by Sonic (immune to jumping, rolling, spindash, and Insta-Shield; hurts unprotected non-Super Sonic in stages 2–3). Only banished by pulling a `LightSwitch` or Super Sonic's glow (`lightLevel >= 0.85`).
  - **Dynamic Lighting & Atmosphere (`js/render.js`)**: Classic sky-blue Ice Cap Act 1 (`!level.night`) with cyan-green aurora and gentle snowfall; nocturnal purple & black Ice Cap Act 2 (`level.night === true`) with starry purple-black skies, magenta/violet aurora ribbons, 3-layer blizzard snowfall, and location-based lighting (`drawLocationLights` — outdoor aurora glow, cave-mouth volumetric light shafts, amethyst cathedral crystal spotlights); and Lava Reef Act 2 (`level.darkMechanic === true`) cached `320×224` offscreen darkness cutouts (`drawDarknessOverlay`) and top-right `LIGHT` HUD gauge.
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
   - Full 4-level campaign progression (`Ice Cap Act 1 -> Ice Cap Act 2 -> Lava Reef Act 1 -> Lava Reef Act 2 -> 'end'`) preserving score and lives across transitions.
   - Ice Cap Zone Act 1: boot (`!night`, `!darkMechanic`, 0 `LightSwitch`es), snowboard intro, ice wall destruction, full traversal, 8-HP `Eggmobile` boss, capsule, results tally.
   - Darkness, Pull Switches & Unhittable Ghosts (Lava Reef Act 2 exclusive): `g.loadLevel(3, false)` `darknessStage` 0 -> 1 -> 2 -> 3 decay, automatic `Ghost` (`Hyudoro`) haunting, proof that jumping/rolling Sonic (`canHurtEnemies`) cannot hit Ghosts and takes damage/scatters rings instead, Super Sonic immunity & glow (`lightLevel >= 0.85`), and `LightSwitch` pull restoration + ghost banishment.
   - Ice Cap Zone Act 2: nocturnal blizzard flags (`night: true`, `blizzard: true`, `!darkMechanic`, 0 `LightSwitch`es), distinct outdoor alpine first half (`caveMouthX >= 3500`, outdoor `loop1.cx < caveMouthX`), full bright traversal with 0 ghosts, 12-HP 3-phase `EggGlacier` boss (Phase 2 Blizzard Cryo-Storm keeping `lightLevel === 1` & 0 `Ghost`s, Phase 3 prism shatter debris), capsule, transition to Lava Reef Act 1.
   - Lava Reef Zone Act 1: volcanic hazards (`LavaPool`, `LavaGeyser`, `CrumbleBlock`), badniks (`Magmaworm`, `Pyrexon`, `Cindermister`), `!darkMechanic` & 0 `LightSwitch`es, full traversal, 8-HP 3-phase `EggCrucible` boss, capsule, transition to Lava Reef Act 2.
   - Lava Reef Zone Act 2: haunted volcanic ruins (`darkMechanic: true`, `LightSwitch` spawns), full traversal, 12-HP 3-phase `EggCaldera` boss (Phase 2 blackout, Phase 3 Supernova Meltdown debris/fissures), capsule, results tally, campaign end.
   - Core mechanics: damage, ring scatter, death/respawn, monitors, springs, spikes, Tails flight rescue, Super Sonic, Jump Shield, Chaos Emeralds.
   - Architecture & registries: 4-level `G.LevelList`, `G.Characters` + `G.extendCharacter`, `G.SpriteBuilders`, per-zone `G.CustomObjects`, `G.Badniks`, `G.Bosses`, and full sprite bank verification (including `lightswitch_*`, `ghost_*`, `glacier_*`, `caldera_*`).
2. `test/loop_test.js`:
   - 360-degree loop physics across all 4 campaign levels (`buildIceCapLevel`, `buildIceCapAct2Level`, `buildLavaReefLevel`, `buildLavaReefAct2Level`), natural downhill run-ups, bidirectional traversal, and speed sweeps (2–14 px/f).
   - Collision layers A/B, swapper gates, non-sticking guarantees.
3. `test/music_test.js`:
   - YM2612 FM synthesis + SN76489 PSG/DAC channels across all 13 tracks (`title`, `level`, `boss`, `icecap2`, `boss2`, `lava`, `lava_boss`, `lavareef2`, `lava_boss2`, `super`, `clear`, `oneup`, `gameover`).
   - Song compilation within Genesis channel budget, loop points/seams, BPM/Krumhansl key verification, deterministic rendering, and SFX/cue resolution in `js/audio.js` (including Act 2 SFX: `switch`, `ghost`, `darkness`, `beam`, `icecrash`).

---

## 5. Build & Packaging

To generate the standalone single-file distribution bundle:

```bash
node tools/build_single.js
```

Outputs:
- `dist/sonic-agent-maker.html`: Fully self-contained single-file game with all scripts, sprites, and audio synthesizers inlined.
- `dist/sonic-agent-maker.zip`: Compressed archive for easy distribution.
