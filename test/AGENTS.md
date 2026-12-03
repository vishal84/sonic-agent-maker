# Headless Test Suite Guidelines (`test/`)

- **Suites**:
  - `test/game_test.js`: End-to-end campaign progression, zone/act mechanics, authentic S3&K springs/elemental shields/explosions, snowboard & slope alignment, freed friends, boss fights, registries, and sprite bank assertions.
  - `test/loop_test.js`: 360° loop traversal, natural run-ups, bidirectional exits, and `2–14 px/f` non-sticking sweeps across all registered levels.
  - `test/music_test.js`: Genesis channel budgets, BPM/Krumhansl key checks, loop seams, determinism, and cue/SFX wiring.
  - `test/maker_test.js`: Level Maker Studio DOM-free loading, 9-bit palette quantization, all 8 starter themes & badnik behaviors, multi-phase custom boss, NLP edits, and `/api/maker/*` server endpoints.
- **VM Load Order**: `test/game_test.js`, `test/loop_test.js`, and `test/maker_test.js` load `js/*.js` via `vm.runInThisContext` in pure Node (no DOM). Whenever a new character, `<zone-slug>.js`, or `friends/<friend-slug>.js` module is added, update the load arrays in all three test files to match `index.html`.
- **Headless Simulation Gotchas**:
  - Always call `g.restart()` after `new S3.Game({ headless: true, skipTitle: true })` to populate objects and bosses.
  - Objects farther than `416 px` outside the camera sleep — call `g.snapCamera()` immediately after teleporting or calling `respawn()`.
  - The title card blocks player input for the first 30 frames after `restart()`.
  - `BossTrigger` activates once `sonic.x > arena.x1 + 40`.
