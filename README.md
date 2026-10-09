# Sonic 3 — Ice Cap Zone Act 3 (fan level, HTML5 Canvas)

A brand-new Ice Cap Zone level in the style of *Sonic the Hedgehog 3* (Sega Genesis, 1994): Sonic
with Tails following, Genesis-faithful 360° physics, two full loops, Ice Cap badniks (Penguinator,
Star Pointer), and Dr. Robotnik's Ice Cap end-boss machine. Vanilla JS, no build step, no dependencies.

> **Artwork note.** Sonic, Super Sonic, Tails, Dr. Robotnik (head, Egg Mobile, the Ice Cap end-boss
> machine) and the Death Egg use the original Sega Genesis *Sonic 3* frames and palettes, decoded from
> the community Sonic 3 & Knuckles disassembly and stored RLE-packed in `js/characters/*.js`. Tiles,
> badniks, objects and music are original procedural art / chiptune (`js/sprites.js`, `js/audio.js`).
> Personal fan project; Sonic, Tails, Dr. Robotnik and all related art are © SEGA.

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
   locked camera: Dr. Robotnik in his Sonic 3 Ice Cap end-boss machine (8 hits). He patrols with the
   spiked platform lowered (you can ride on top of it), lobs frost balls that burst into freezing
   clouds, and dips low — hit him then. Each hit flashes the machine and shows his hurt face; on the
   last hit it explodes and breaks apart, he flees in the bare Egg Mobile, and the animal capsule
   drops. Hit the capsule for the S3-style results tally.

The outdoor sky also shows the Death Egg looming behind the aurora (far parallax layer).

Lives: 3, classic ring loss/scatter, invulnerability flicker, checkpoints restore on death.

## Super Sonic

Collect **50 rings**, jump, and press Jump again in the air. Sonic freezes mid-air for the S3K-style
transformation flash (`sonic_transform0..4`), then becomes Super Sonic: gold palette cycling every
4 frames with raised quills (`super0..2_*` frames), a sparkle trail, 4× acceleration / 2×
deceleration / top speed 10 / jump 8 (`abilities.superForm` in `js/characters/sonic.js`), immunity
to badniks, projectiles and spikes (badniks die on touch), and its own music track. Rings drain one
per second; at zero he reverts to normal Sonic. Dying also reverts him.

## Sonic's frame set (Sonic 3 Genesis frames)

idle + blink, impatient foot-tap (after 3 s), look up, crouch, 8-frame walk, 4-frame run, 5-frame
spin, spin dash, skid, push, ledge balance, the S3K spring pose (looks up with arms raised for 48
frames, then the airborne walk — no twirl), hurt (knocked back, falling backwards — S3 frame `$8D`;
Tails `$8A`), death (arms out — `$A7`; Tails `$9C`), snowboard, victory — and Super Sonic versions
of every pose. `spritesheet.html?filter=^sonic_&cols=8` previews them (`filter` is a regex, e.g.
`^super0_`, `robotnik|egg|icz|death`).

## Characters (`js/characters/`)

Each character is one data file registered in `S3.Characters`; `js/player.js`, `js/sprites.js`,
`js/objects.js` and the renderer read everything from it, so a character is tweaked in one place.

| File | Contents |
| --- | --- |
| `registry.js` | `S3.Characters`, the animation resolver (`S3.anim`, `S3.spriteName(player, frame)`) |
| `sonic.js` | palettes (+3 Super golds), hitbox, `physics` overrides, abilities (spindash, balance, snowboard, `superForm`: ring cost, transform time, drain, Super physics), anims, frames |
| `tails.js` | palette, hitbox, abilities (spindash, flight), anims, frames, CPU follower AI + its tunables (`ai.delay`, …) |
| `robotnik.js` | head / Egg Mobile / Ice Cap boss / Death Egg frames and palettes (incl. hit flash), `boss` tunables (HP, speeds, timings, hitboxes, part offsets, debris), `deathEgg` sky placement |

Profile fields: `palettes` (Genesis 16-colour lines, `main` default), `sprites`
(`[w, h, anchorX, anchorY, runs, paletteKey?]`, runs = `A`..`P` palette index + repeat count),
`anims` (`{ frames, speed: ticks | 'walk' | 'roll', loop, slowFrame, duration }`), `hitbox`,
`physics` (overrides of `S3.PHYS`), `abilities`, `hud.lifeIcon`. Values are read live every frame,
so you can experiment from the browser console:

```js
S3.Characters.sonic.physics.top = 8;                  // higher top speed
S3.Characters.sonic.abilities.superForm.rings = 10;   // cheaper Super Sonic
S3.Characters.tails.ai.delay = 8;                     // Tails follows more tightly
S3.Characters.robotnik.boss.fireEvery = 90;           // boss shoots more often (next fight)
```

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
node test/game_test.js   # 75 assertions — headless full game: boarding, ice wall, run to the boss,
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
| `js/characters/*.js` | Character profiles: Sonic, Tails (+ CPU follower AI), Robotnik (+ boss tunables, Death Egg) — see *Characters* |
| `js/player.js` | Shared player physics driven by the profile: slopes, rolling, spin dash, jump, hurt, fall-off, layers, Super form |
| `js/level.js` | The Act 3 layout: terrain polys, loops, decorations, object spawns |
| `js/sprites.js` | Sprite bank: decodes the character frames from the profiles (+ flash / Super palette variants), procedural object art, 5×7 HUD font |
| `js/objects.js` | Rings, monitors, springs, spikes, icicles, checkpoints, badniks, ice wall/blocks, Robotnik's Ice Cap boss, frost balls, capsule |
| `js/render.js` | 320×224 renderer, parallax, terrain styling, loop band, HUD, title card, results |
| `js/audio.js` | Web Audio synth SFX + chiptune level/boss tracks and jingles |
| `js/game.js` | Game loop, camera, states, scoring, boss and results flow, input |
| `tools/build_single.js` | Bundles everything into `dist/sonic3-icecap.html` (single file, iframe-friendly) |
| `tools/s3_frames.py` | Re-extracts a Sonic 3 frame (`python3 tools/s3_frames.py sonic 8D`) from the skdisasm map/DPLC/art into a profile sprite entry |
| `test/*.js` | Headless Node test suites |
