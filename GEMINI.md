# Sonic 3 Ice Cap Zone — Engine & Agent Instructions

This repository contains an authentic browser-based recreation and extension of **Sonic the Hedgehog 3 — Ice Cap Zone** built with vanilla JavaScript (HTML5 Canvas) and Node.js-compatible simulation.

---

## 1. Engine Architecture & Stack

- **Display & Resolution**: Native Sega Genesis resolution of 320×224 pixels, rendered to an offscreen buffer and integer-scaled with pixelated sampling.
- **Simulation Frequency**: 60 Hz fixed timestep (`1000 / 60` ms per frame).
- **DOM-Free Headless Core**:
  - The entire game simulation (physics, collision, state machines, sound synthesis, level geometry, and AI) is decoupled from browser DOM APIs.
  - Only `js/render.js` (Canvas 2D) and `js/audio.js` (Web Audio API) interact with the DOM/window.
  - The complete engine can be instantiated and tested in pure Node.js without browser or mock DOM overhead.
- **Namespaces & Registries**:
  - Global engine namespace: `S3` (or `G` inside IIFE closures).
  - Character Profiles: `S3.Characters` (`js/characters/registry.js`).
  - Badnik Enemies: `G.Badniks` (`js/badniks/base.js`).
  - Boss Encounters: `G.Bosses` (`js/bosses/base.js`).
  - Interactive Objects: `G.CustomObjects` (`js/objects.js`).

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
# Run all test suites (176 total assertions)
node test/game_test.js && node test/loop_test.js && node test/music_test.js
```

### Test Suites
1. `test/game_test.js` (106 assertions):
   - Level boot, snowboard intro, ice wall destruction, object population.
   - Full level traversal to boss arena, checkpointing, ring management.
   - Boss encounter: 8 HP damage routine, hit-flash palette, explosion sequence, Egg Mobile escape, capsule release.
   - Damage mechanics, ring scatter, death conditions, respawn.
   - Character profiles, physics overrides, Super Sonic transformations, jump shield mechanics.
2. `test/loop_test.js` (20 assertions):
   - 360-degree loop physics, bidirectional traversal, speed sweeps (2–14 px/f).
   - Collision layers A/B, swapper gates, non-sticking guarantees.
3. `test/music_test.js` (50 assertions):
   - YM2612 FM synthesis + SN76489 PSG channels.
   - Song compilation, loop points, BPM/key verification, deterministic rendering.

---

## 5. Build & Packaging

To generate the standalone single-file distribution bundle:

```bash
node tools/build_single.js
```

Outputs:
- `dist/sonic3-icecap.html`: Fully self-contained single-file game with all scripts, sprites, and audio synthesizers inlined.
- `dist/sonic3-icecap.zip`: Compressed archive for easy distribution.
