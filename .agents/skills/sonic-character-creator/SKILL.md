---
name: sonic-character-creator
description: >-
  Framework and step-by-step authoring workflow for adding authentic Sega Genesis playable characters
  to the Sonic 3 engine. Handles 16-color Genesis palette line definitions, 4bpp RLE sprite frame
  encoding, collision radii, physics overrides (Sonic Physics Guide), custom abilities (glide, climb,
  flight, hammer, double jump), animation scripts, HUD life icons, and automated unit test assertions.
  Use when adding new characters (Knuckles, Amy, Shadow, etc.), tuning character physics, adding
  special abilities, or extracting Genesis VDP art frames from disassemblies.
---

# Sonic Character Creator (v1.0 - Operational Skill)

This skill provides the comprehensive playbook, mathematical schemas, and toolchain for authoring and integrating new playable characters into the **Sonic 3 & Knuckles Ice Cap Zone** web engine (`~/sonic3-icecap/`).

---

## 1. Character Architecture Overview

Every character is registered in `S3.Characters.<id>` inside `js/characters/<id>.js` (after `js/characters/registry.js`) and loaded before `js/player.js`, `js/levels/*.js`, and `js/sprites/base.js` (plus per-zone sprite modules `js/sprites/ice-cap.js`, `js/sprites/lava-reef.js`, etc.).

### Extending Shared Characters per Zone (`G.extendCharacter`)

Shared character profiles (such as `js/characters/robotnik.js`, which holds only Dr. Robotnik's shared head and Egg Mobile frames/palettes) must remain zone-agnostic. Zone modules safely attach zone-specific assets without clobbering existing fields using `G.extendCharacter(id, patch)` from `js/characters/registry.js`:
- `js/sprites/<zone-slug>.js`: merges zone `palettes`, `sprites`, `anims`, `flashVariants` (normalized to an array of `{ prefix, palette }` entries), and sky props (e.g. `deathEgg`).
- `js/bosses/<zone-slug>.js`: merges zone boss tunables (e.g. `boss`).

Wire new characters into `index.html`, `spritesheet.html`, `test/game_test.js`, and `test/loop_test.js` right after `js/characters/registry.js`.

A complete character profile implements this schema:

```javascript
(function (G) {
  'use strict';
  const seq = G.anim.seq;

  G.Characters.knuckles = {
    id: 'knuckles',
    name: 'Knuckles',
    palettes: {
      main: [null, '#FCFCFC', ...], // 16-color palette (index 0 is null/transparent)
      super0: [...], super1: [...]   // Optional Super/Hyper palette cycle lines
    },
    hitbox: {
      standHR: 19, standWR: 9,      // Standing: height radius (center to top/bottom) & width radius
      ballHR: 14, ballWR: 7         // Rolling/Spindash/Ball radius
    },
    physics: {
      // Overrides of S3.PHYS (Sonic Physics Guide); empty = default Sonic values
      // jmp: 6.0 (Knuckles jumps slightly lower than Sonic's 6.5)
      jmp: 6.0
    },
    abilities: {
      spindash: true,
      glideClimb: {
        glideSpeed: 4.0,
        glideDrop: 0.125,
        climbSpeed: 1.0
      },
      superForm: {
        rings: 50,
        emeralds: 7,
        transformFrames: 40,
        ringDrainFrames: 60,
        physics: { acc: 0.1875, dec: 1, frc: 0.046875, top: 10, airAcc: 0.375, jmp: 7.5 },
        palettes: ['super0', 'super1', 'super2'],
        paletteCycle: [0, 1, 2, 1], cycleTicks: 4,
        noSuperFrames: /^(transform|dead)/
      }
    },
    hud: {
      lifeIcon: { sprite: 'knuckles_idle', x: 9, y: 2 }
    },
    anims: {
      idle: { speed: 8, frames: [['knuckles_idle', 23], 'knuckles_idle_blink'] },
      walk: { speed: 'walk', frames: seq('knuckles_walk', 8) },
      run: { speed: 'walk', frames: seq('knuckles_run', 4) },
      roll: { speed: 'roll', frames: seq('knuckles_roll', 5) },
      hurt: { frames: ['knuckles_hurt'] },
      dead: { frames: ['knuckles_dead'] }
    },
    sprites: {
      knuckles_idle: [29, 39, 16, 19, 'A8D5...']
    }
  };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
```

---

## 2. Sega Genesis Palette Standards

* **Quantization**: Sega Genesis VDP colors use 3 bits per RGB channel ($0..7$, mapped to hex `$00, $24, $48, $6D, $91, $B6, $DA, $FF`).
* **Line Structure**: Exactly 16 entries per palette line:
  - Entry 0: `null` (strictly transparent).
  - Entries 1–15: Hex strings (e.g. `'#FC0000'` for Knuckles red, `'#2448D8'` for Sonic blue).
* **Super Cycling**: Cycle through palette variations every $N$ ticks by registering keys in `palettes` and referencing them in `abilities.superForm.palettes`.

---

## 3. Sprite RLE Encoding Specification

Sprite frames are stored as row-major 4bpp Run-Length Encoded (RLE) arrays:

`[width, height, anchorX, anchorY, rleString, paletteKeyIndex?]`

* **Anchor (`anchorX`, `anchorY`)**: The origin hotspot (usually the center-bottom of the character's feet or center of rotation).
* **RLE String Format**:
  - Palette index `0..15` is encoded as a letter `A..P` (`A` = index 0/transparent, `B` = index 1, ..., `P` = index 15).
  - Followed by optional run count (e.g. `A8` = 8 transparent pixels; `B` = 1 pixel of index 1; `D12` = 12 pixels of index 3).
* **Disassembly Frame Extraction**:
  Use `tools/s3_frames.py` to extract raw Genesis mapping/DPLC data:
  ```bash
  python3 tools/s3_frames.py <character> <hex_frame> --name <frame_name>
  ```

---

## 4. Animation Script Rules

* **Sequencing (`G.anim.seq(prefix, n, each)`)**: Generates an array of frame names with optional hold count.
* **Speed Scaling**:
  - `speed: 'walk'` dynamically scales frames based on `player.gsp` ($max(1, \lfloor 8 - |gsp| \rfloor)$).
  - `speed: 'roll'` scales with rolling speed ($max(1, \lfloor 4 - \min(|gsp|, 3) \rfloor)$).
  - Numeric value (e.g. `speed: 6`): Static frames per game tick.
* **Hurt vs. Death Invariant**:
  - `hurt`: Knocks backwards, arms back / curling (e.g. S3 frame `$8D` for Sonic, `$8A` for Tails).
  - `dead`: Arms out, facing camera, falling through the floor (e.g. S3 frame `$A7` for Sonic, `$9C` for Tails).

---

## 5. Adding New Abilities

To add special mechanics without modifying core physics in `player.js`:
1. Register ability parameters in `def.abilities.<abilityName>`.
2. Implement air/ground hook in `Player.handleAirJump()` or `Player.updateMovement()`.
3. Provide collision hitbox radius adjustment (e.g. `attackPad: 10` during Insta-Shield).

---

## 6. Automated Testing & Verification Mandate

Every character must have a test suite in `test/character_<name>_test.js` asserting:
1. `G.Characters.<name>` is registered with valid `palettes.main` (16 entries, index 0 null).
2. All animation scripts reference frames existing in `sprites`.
3. Hitbox radii are positive integers.
4. Spindash / custom ability state transitions execute cleanly in headless simulation:
   ```bash
   node test/character_<name>_test.js
   ```
