# Sonic Agent Maker — Agent Instructions

Browser-based **Sonic the Hedgehog 3** engine built with vanilla JavaScript (HTML5 Canvas) and a DOM-free Node.js-compatible simulation. See [README.md](README.md) for campaign, zone, character, badnik, and boss overview.

## Core Invariants

- **Display & Simulation**: Native 320×224 Sega Genesis resolution, integer-upscaled with pixelated sampling; 60 Hz fixed timestep (`1000 / 60` ms).
- **DOM-Free Simulation**: Only `js/render.js` (Canvas 2D), `js/audio.js` (Web Audio), and `js/maker/ui.js` (drawer DOM inside `S3.MakerUI.mount(game)`, with sandboxed-iframe `localStorage` guards) interact with browser APIs at runtime. `js/sprites/*.js`, `js/friends/*.js`, and `js/maker/*.js` must stay DOM-free on load (only `G.buildSprites()`, `G.drawText()`, and `G.MakerUI.mount()` touch browser APIs).
- **Global Namespace & Registries**: Modules wrap in an IIFE receiving `S3` (aliased as `G`) and register through:
  - Characters: `G.Characters`, `G.extendCharacter(id, patch)` (`js/characters/registry.js`)
  - Campaign & Custom Levels: `G.LevelList`, `G.registerLevel(fn)`, `G.CustomLevels`, `G.registerCustomLevel(id, fn, meta)`, `G.unregisterCustomLevel(id)` (`js/levels/registry.js`)
  - Sprites: `G.sprites`, `G.SpriteBuilders`, `G.registerSpriteBuilder(fn)`, `G.addSprite(...)` (`js/sprites/base.js`)
  - Objects: `G.Objects`, `G.CustomObjects`, `G.registerObject(type, factory)` (`js/objects/base.js`)
  - Freed Friends: `G.Friends`, `G.FriendList`, `G.registerFriend(id, def)`, `G.pickFriend(zoneTheme, opts)`, `G.spawnFriend(game, x, y, opts)` (`js/friends/base.js`)
  - Badniks: `G.Badniks`, `G.registerBadnik(type, cls)` (`js/badniks/base.js`)
  - Bosses: `G.Bosses`, `G.registerBoss(type, cls)` (`js/bosses/base.js`)
  - Level Maker: `G.Themes`, `G.registerTheme(id, spec)`, `G.MakerThemes`, `G.MakerSprites`, `G.MakerBadniks`, `G.MakerBosses`, `G.MakerMusic`, `G.MakerBlueprint`, `G.MakerNLP`, `G.MakerUI` (`js/maker/*.js`)
- **Shared Character Isolation**: `js/characters/robotnik.js` holds only shared Robotnik head and bare Egg Mobile assets. Attach zone-specific palettes, sprites, `flashVariants`, and boss tunables via `G.extendCharacter('robotnik', patch)`.
- **Authentic S3&K Objects & Rendering**:
  - **Springs**: `Spring` supports `color: 'yellow'` (power `10`) and `'red'` (power `16`) across 6 orientations (`up`, `down`, `right`, `left`, `diag_ur`, `diag_ul`) using 4bpp RLE S3&K sprites (`spring_red_*`, `spring_yellow_*`).
  - **Elemental Shields**: `'bubble'` (Bounce), `'thunder'` (Double Jump + ring magnet + `LightningSpark`), and `'flame'` (Fireball Dash + fire/lava immunity) render in two passes (`drawShieldBack`/`drawShieldFront`). Fire/lava hazards MUST call `p.takeDamage(srcX, game, { fire: true })` so Flame Shield blocks them.
  - **Explosions**: `Explosion(game, x, y, kind)` defaults to `'enemy'` (5-frame `explosion0`–`4`, 36f for monitors & badniks); pass `'boss'` (or use `G.Objects.BossExplosion`) for 6-frame `boss_explosion0`–`5` (21f) on bosses and capsules.
  - **Star Posts & Bonus Halos**: `Checkpoint` uses authentic 16×64 S3&K Star Post sprites (`checkpoint_off`/`checkpoint_headless`/`checkpoint_ball`/`checkpoint_on`) with a 32-frame 2-revolution orb spin and 4-frame red/gold flash. Passing with `>= 20` rings spawns `StarPostHalo` (`'white'`, `'red_white'`, or `'blue'` cycling every 15 rings); jumping in invokes `game.enterBonusStage(halo, player)` (currently awards `+20` rings as a placeholder).
  - **Slope & Snowboard Rotation**: `G.blit` uses pre-flipped canvases (`s.flip`) instead of `ctx.scale(-1, 1)`, so canvas rotation is always `-angle` regardless of `facing`. Sonic's snowboard anim uses flat `sonic_board0` rotated smoothly by `p.angle`.

## Symmetric Per-Zone Layout & Script Load Order

Zone modules use matching kebab-case `<zone-slug>.js` filenames across `levels/`, `sprites/`, `objects/`, `badniks/`, and `bosses/`, loaded in this exact order (45 scripts in `index.html`):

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
├── game.js
└── maker/        themes.js, sprites.js, badniks.js, bosses.js, music.js, blueprint.js, nlp.js, ui.js
```

When adding a new zone, wire `<zone-slug>.js` into `index.html`, `spritesheet.html`, `test/game_test.js`, `test/loop_test.js`, and `test/maker_test.js` (plus `objects/<zone-slug>.js` in `tools/maker_server.js`) in load order (use the `sonic-zone-creator` skill). When adding or inventing a new freed animal friend, create `js/friends/<friend-slug>.js` and wire it right after `js/friends/base.js` in `index.html`, `spritesheet.html`, `test/game_test.js`, `test/loop_test.js`, and `test/maker_test.js` (use the `sonic-friend-creator` skill).

## Scoped Guidance & Skills

- Scoped instructions: [js/sprites/AGENTS.md](js/sprites/AGENTS.md) (sprite bank & Genesis palettes), [test/AGENTS.md](test/AGENTS.md) (headless suites & simulation gotchas).
- Domain rules in `.agents/rules/`: `feature-branch-workflow.md`, `physics-and-loops.md`, `zone-theme-isolation.md`, `audio-and-soundtrack.md`.
- Authoring skills in `.agents/skills/`: `feature-branch`, `sonic-zone-creator`, `sonic-character-creator`, `sonic-badnik-creator`, `sonic-boss-creator`, `sonic-friend-creator`.

## Verification & Build

All new features MUST be developed on a `feat/<slug>` git branch via `tools/feature_branch.js` (see `.agents/rules/feature-branch-workflow.md` and the `feature-branch` skill):

```bash
node tools/feature_branch.js start <slug>   # create feat/<slug> from clean main
node tools/feature_branch.js status         # inspect branch, dirty tree, and hygiene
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
