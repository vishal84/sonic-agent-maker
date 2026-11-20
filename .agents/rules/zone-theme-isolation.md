---
trigger: model_decision
description: "Use when editing level atmosphere flags, backgrounds, dynamic lighting, weather, darkness decay, pull switches, or ghosts in js/render.js, js/game.js, js/levels/, or js/objects/."
---

# Zone Theme, Lighting & Darkness Isolation

- **Strict Flag Gating**: Never leak one act's visual theme or mechanic into another act:
  - **Ice Cap Act 1 (`!level.night`)**: Classic sky-blue sky/tiles, cyan-green aurora, gentle snowfall; no night tint, no darkness decay, no `LightSwitch`es, no `Ghost`s.
  - **Ice Cap Act 2 (`level.night && level.blizzard`, `darkMechanic: false`)**: Nocturnal purple/black palette, 3-layer blizzard snowfall, and location-based lighting (`drawLocationLights`); NO darkness decay, `LightSwitch`es, or `Ghost`s.
  - **Darkness Mechanic (`level.darkMechanic === true`)**: Strictly gated on `level.darkMechanic` (exclusive to Lava Reef Act 2 unless explicitly requested on a new act). Gate `lightTimer` decay, `drawDarknessOverlay`, the top-right `LIGHT` HUD gauge, `LightSwitch` spawns, and `Ghost` spawning on `level.darkMechanic`.
- **Unhittable Ghost (`Hyudoro`) Invariant**:
  - `Ghost` (`js/objects/base.js`, type `'ghost'`) is strictly immune to jumping, rolling, spindash, and Insta-Shield; touching it in darkness stages 2–3 hurts unprotected non-Super Sonic.
  - Ghosts are banished only by pulling a `LightSwitch` (`game.pullLightSwitch`) or by Super Sonic's glow (`lightLevel >= 0.85`).
- **Offscreen Texture Caching (`js/render.js`)**: Keep per-theme cached tile canvases separate (e.g. day vs `night*Tile` vs lava tiles) and never mutate shared tiles when switching acts.
