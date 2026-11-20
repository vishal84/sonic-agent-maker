# Sonic Agent Maker — Agent Instructions

Browser-based **Sonic the Hedgehog 3** engine built with vanilla JavaScript (HTML5 Canvas) and a DOM-free Node.js-compatible simulation. See [README.md](README.md) for campaign, zone, character, badnik, and boss overview.

## Core Invariants

- **Display & Simulation**: Native 320×224 Sega Genesis resolution, integer-upscaled with pixelated sampling; 60 Hz fixed timestep (`1000 / 60` ms).
- **DOM-Free Simulation**: Only `js/render.js` (Canvas 2D) and `js/audio.js` (Web Audio) interact with browser APIs at runtime. `js/sprites/*.js` and `js/friends/*.js` must stay DOM-free on load (only `G.buildSprites()` and `G.drawText()` touch Canvas).
- **Global Namespace & Registries**: Modules wrap in an IIFE receiving `S3` (aliased as `G`) and register through:
  - Characters: `G.Characters`, `G.extendCharacter(id, patch)` (`js/characters/registry.js`)
  - Campaign levels: `G.LevelList`, `G.registerLevel(fn)` (`js/levels/registry.js`)
  - Sprites: `G.sprites`, `G.SpriteBuilders`, `G.registerSpriteBuilder(fn)` (`js/sprites/base.js`)
  - Objects: `G.CustomObjects`, `G.registerObject(type, factory)` (`js/objects/base.js`)
  - Freed Friends: `G.Friends`, `G.FriendList`, `G.registerFriend(id, def)`, `G.pickFriend(zoneTheme, opts)`, `G.spawnFriend(game, x, y, opts)` (`js/friends/base.js`)
  - Badniks: `G.Badniks`, `G.registerBadnik(type, cls)` (`js/badniks/base.js`)
  - Bosses: `G.Bosses`, `G.registerBoss(type, cls)` (`js/bosses/base.js`)
  - Level Maker: `G.Themes`, `G.registerTheme(id, spec)`, `G.MakerSprites`, `G.MakerBadniks`, `G.MakerBosses`, `G.MakerMusic`, `G.MakerBlueprint`, `G.MakerNLP`, `G.MakerUI` (`js/maker/*.js`)
- **Shared Character Isolation**: `js/characters/robotnik.js` holds only shared Robotnik head and bare Egg Mobile assets. Attach zone-specific palettes, sprites, `flashVariants`, and boss tunables via `G.extendCharacter('robotnik', patch)`.

## Symmetric Per-Zone Layout & Script Load Order

Zone modules use matching kebab-case `<zone-slug>.js` filenames across `levels/`, `sprites/`, `objects/`, `badniks/`, and `bosses/`, loaded in this exact order:

```text
js/
├── core.js
├── characters/   registry.js, sonic.js, tails.js, robotnik.js
├── terrain.js
├── player.js
├── levels/       registry.js, <zone-slug>.js ...
├── sprites/      base.js, <zone-slug>.js ...
├── objects/      base.js, <zone-slug>.js ...
├── friends/      base.js, <friend-slug>.js ...
├── badniks/      base.js, <zone-slug>.js ...
├── bosses/       base.js, <zone-slug>.js ...
├── render.js
├── synth.js
├── soundtrack.js
├── audio.js
└── game.js
```

When adding a new zone, wire `<zone-slug>.js` into `index.html`, `spritesheet.html`, `test/game_test.js`, and `test/loop_test.js` in load order (use the `sonic-zone-creator` skill). When adding or inventing a new freed animal friend, create `js/friends/<friend-slug>.js` and wire it in load order right after `js/friends/base.js` (use the `sonic-friend-creator` skill).

## Verification & Build

All new features MUST be developed on a `feat/<slug>` git branch via `tools/feature_branch.js` (see `.agents/rules/feature-branch-workflow.md` and the `feature-branch` skill):

```bash
node tools/feature_branch.js start <slug>   # create feat/<slug> from clean main
node tools/feature_branch.js verify         # run hygiene + all test suites + bundle build
node tools/feature_branch.js finish         # verify & summarize (--merge / --pr when requested)
```

Run all test suites before committing or packaging:

```bash
node test/game_test.js && node test/loop_test.js && node test/music_test.js && node test/maker_test.js
```

Run the optional local Level Maker Studio server (serves static files + `/api/maker/*` NLP & repo-export endpoints on `127.0.0.1:8765`):

```bash
node tools/maker_server.js
```

Build the standalone single-file bundle (`dist/sonic-agent-maker.html`, `dist/sonic-agent-maker.zip`, `dist/soundtest.html`):

```bash
node tools/build_single.js
```
