# Sonic 3 — Ice Cap Zone Act 3 (fan level, HTML5 Canvas)

A brand-new Ice Cap Zone level in the style of *Sonic the Hedgehog 3* (Sega Genesis, 1994): Sonic
with Tails following, Genesis-faithful 360° physics, two full loops, Ice Cap badniks (Penguinator,
Star Pointer), and the Ice Cap freezer Eggmobile boss. Vanilla JS, no build step, no dependencies.

> **Artwork note.** All sprites, tiles and music are *original pixel art / chiptune drawn
> procedurally in code* (`js/sprites.js`, `js/audio.js`) in the Genesis 16-bit style. Sonic's frame
> set follows the Sonic 3 playable-Sonic sheet as a reference (pose list, frame counts, proportions,
> Genesis-quantised palette, classic black pupils, S3K Super Sonic's raised quills and cycling gold
> palette), but no copyrighted Sega pixel data is included. Sonic, Tails and Dr. Eggman are
> trademarks of SEGA.

## Run

```bash
# Option 1: just open index.html in a browser (file:// works, no modules).
# Option 2: serve it
python3 -m http.server 8765
# then open http://localhost:8765/index.html
```

`spritesheet.html` shows every generated sprite (handy for tweaking art).

### Single-file build (for chat embeds, e-mail, USB sticks…)

```bash
node tools/build_single.js            # -> dist/sonic3-icecap.html (all JS inlined, ~160 KB)
```

The bundle is self-contained, runs from `file://`, and is iframe-friendly: fixed 2× scale (640×448)
that shrinks with the container width, a "Click to play" focus overlay, and auto-pause when the
frame loses keyboard focus.

## Controls

| Action | Keys |
| --- | --- |
| Move / look up / crouch | Arrow keys or WASD |
| Jump | Z, X, Space, J or K |
| Spin dash | Hold Down, tap Jump repeatedly, release Down |
| **Super Sonic** | With 50+ rings, press Jump again while in a jump (double jump) |
| Roll | Down while running |
| Start / pause | Enter |
| Restart act | R |
| Mute | M |
| Debug overlay (sensors, layer, speed) | ` (backquote) |

Gamepads: D-pad / left stick, any face button to jump, Start to pause.

## The level (7680 × 1536)

```
 start                                                                                   boss
  |  snowboard slope   ice wall   cave entry   bump   loop 1   split   loop 2   shaft   corridor
  v  (auto-board)       (smash)   checkpoint        (r=96)   ┌ upper slab ┐ (r=112)  red   ┌─────────┐
  ───╲                                                       │ ★ ★ 1-UP   │          spring│ Eggmobile│
      ╲____  ╲_                                              └────────────┘       ↑ moving │  freezer │
            ╲__╲  ■ ═══════╤═══ ⌒ ═════╲   ◯   ═╲   spring ↑ or spikes/rings  ╲   ◯  │platform│ capsule │
                            checkpoint    ╲_◯_╱   ╲   lower corridor          ╲_◯_╱ ↑ ─┴─────────┘
```

1. **Snowboard run** — Sonic auto-boards down the open mountain slope (parallax sky, aurora,
   mountains, snowfall), rings over the two jumps, then **smashes the ice wall** at full speed and
   enters the cave.
2. **Cave entry** — checkpoint, falling icicles, a ring monitor over a rounded bump, Penguinator.
3. **Downhill run-up → Loop 1** (radius 96) with a ring circle and a speed-shoes monitor after it.
4. **Split** — a yellow spring lifts you to the **upper slab** (rings, Star Pointers, 1-UP) or you
   stay in the **lower corridor** (Penguinators, spikes, ring monitor). Both rejoin at the drop.
5. **Downhill run-up → Loop 2** (radius 112), checkpoint.
6. **Launch shaft** — red spring + vertical moving platform up to the frozen corridor (or sneak into
   the alcove below for a shield monitor).
7. **Frozen corridor** — icicles, spikes, Star Pointers, checkpoint, then the **boss arena** with a
   locked camera. The Eggmobile freezer (8 hits) drops ice blocks and fires freeze shots; beat it and
   the animal capsule drops. Hit the capsule for the S3-style results tally.

Lives: 3, classic ring loss/scatter, invulnerability flicker, checkpoints restore on death.

## Super Sonic

Collect **50 rings**, jump, and press Jump again in the air. Sonic freezes mid-air for the S3K-style
transformation flash (`sonic_transform0..3`), then becomes Super Sonic: gold palette cycling every
4 frames with raised quills (`super0..2_*` frames), a sparkle trail, 4× acceleration / 2×
deceleration / top speed 10 / jump 8 (`G.PHYS_SUPER`), immunity to badniks, projectiles and spikes
(badniks die on touch), and its own music track. Rings drain one per second; at zero he reverts to
normal Sonic. Dying also reverts him.

## Sonic's frame set (after the Sonic 3 sheet)

idle + blink, impatient foot-tap (after 3 s), look up, crouch, 8-frame walk, 4-frame run, 5-frame
spin (alternating smooth / spiky ball), spin dash with rev streaks, 2-frame skid, 2-frame push,
2-frame ledge balance, 4-frame spring twirl (side → front → side → back), hurt, death, snowboard,
2-frame end-of-act victory wag — and Super Sonic versions of every ground pose with raised quills.
`spritesheet.html?filter=^sonic_&cols=8` previews them (`filter` is a regex, e.g. `^super0_`).

## How the loops never trap Sonic

Loops use the authentic Genesis **two-collision-layer path-swapper** technique plus the
*Sonic Physics Guide* fall-off rules — see `js/terrain.js` (`Level.loop`) and `js/player.js`:

* The inner running circle is split into **layer A (right half, running up)** and
  **layer B (left half, running down)**; the top seam and the outer dome are solid on both layers.
* Three invisible **path swappers** (left of the loop, top centre, right of the loop) set the
  player's layer by crossing direction: moving right → A, moving left → B. Terrain of the other layer
  is ignored, so the two halves never collide with each other and the exit is always open.
* **Fall-off physics**: on walls/ceilings (angle 45°–315°) with `|groundSpeed| < 2.5` Sonic detaches,
  gets the 30-frame control lock, and falls back onto the loop floor. He can then walk out either side
  — the floor segments are plain layer-0/A/B ground, with no one-way walls.
* Entering too slowly (below ≈7.5 px/f for loop 1, ≈8 for loop 2) just drops him back down; both
  loops are preceded by downhill run-ups so a normal run clears them. A spin dash from the loop foot
  also works.

`test/loop_test.js` proves this headlessly: fast traversal both directions, slow-entry fall-outs,
walking out left/right from every layer state, a 2…14 px/f entry-speed sweep in both directions with
a "never stuck" assertion (position must keep changing or he must be back on the floor), and a
6000-frame whole-level smoke run.

## Tests (Node ≥ 16, no deps)

```bash
node test/loop_test.js   # 20 assertions — loop physics / no-stuck guarantees
node test/game_test.js   # 45 assertions — headless full game: boarding, ice wall, run to the boss,
                         # boss defeat + capsule + results, damage/scatter/death/respawn,
                         # monitors/springs/spikes/badniks, Tails flight rescue, Super Sonic
                         # (transform, speed, drain, invulnerability, revert), sprite bank, SFX events
```

Everything except `render.js`/`audio.js` is DOM-free, so the whole simulation runs in Node.

## Files

| File | Role |
| --- | --- |
| `index.html` | Canvas + script tags (plain globals in the `S3` namespace) |
| `js/core.js` | Namespace + math helpers |
| `js/terrain.js` | Segment geometry, spatial hash, one-sided raycasts, loops + path swappers |
| `js/player.js` | Sonic/Tails physics: slopes, rolling, spin dash, jump, hurt, fall-off, layers |
| `js/level.js` | The Act 3 layout: terrain polys, loops, decorations, object spawns |
| `js/sprites.js` | Procedural Genesis-style sprite sheets + 5×7 HUD font |
| `js/objects.js` | Rings, monitors, springs, spikes, icicles, checkpoints, badniks, ice wall/blocks, boss, capsule |
| `js/tails.js` | Tails follow AI (delayed trail, jumps, flies back when lost) |
| `js/render.js` | 320×224 renderer, parallax, terrain styling, loop band, HUD, title card, results |
| `js/audio.js` | Web Audio synth SFX + chiptune level/boss tracks and jingles |
| `js/game.js` | Game loop, camera, states, scoring, boss and results flow, input |
| `tools/build_single.js` | Bundles everything into `dist/sonic3-icecap.html` (single file, iframe-friendly) |
| `test/*.js` | Headless Node test suites |
