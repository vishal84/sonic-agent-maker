---
trigger: model_decision
description: "Use when modifying player movement, slopes, collision layers, 360-degree loops, or terrain geometry in js/player.js, js/terrain.js, or js/levels/."
---

# Physics & Loop Invariants

- **Sonic Physics Guide**: Preserve authentic Genesis constants in `S3.PHYS` (`acc`, `dec`, `frc`, `grv`, air drag, `jmp`, slope factors). Character-specific overrides belong in `js/characters/<id>.js` (`def.physics`), never hardcoded into `js/player.js`.
- **Terrain Winding & Angles (`js/terrain.js`)**:
  - Solid polygons are wound **clockwise** on screen (solid on the right side of each edge, open space on the left); loop interior holes are **counter-clockwise**.
  - Ground angle is `atan2(-dy, dx)`: `0°` flat floor, `90°` right wall (running up), `180°` ceiling (running left), `270°` left wall (running down).
- **Collision Layers & Swappers**:
  - `layer: 0` = solid on both layers; `1` = Layer A only (right half of loop); `2` = Layer B only (left half of loop).
  - Always place loops via `L.loop(cx, cy, r, opts)` so entry/apex/exit path swappers stay aligned.
- **Loop Traversal & Non-Sticking Guarantee**:
  - Low-speed fall-off from walls/ceilings triggers when `|gsp| < 2.5` between `45°` and `315°`.
  - Give every loop a downhill run-up capable of reaching `>= 7.5 px/f` (for `r=96`) or `>= 8.0 px/f` (for `r=112`), and ensure slow entries (`2–14 px/f`) can always fall out and exit cleanly in either direction without getting trapped.
- **Verification**: Run `node test/loop_test.js` after any physics, terrain, or level-geometry change.
