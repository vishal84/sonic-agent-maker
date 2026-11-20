---
name: sonic-zone-creator
description: >-
  End-to-end scaffolding and integration playbook for adding a new zone or Act 2 to the
  Sonic Agent Maker engine. Covers symmetric per-zone module layout (levels, sprites, objects,
  badniks, bosses), level builder APIs, atmosphere/lighting flags, soundtrack/SFX wiring,
  script load-order registration across HTML entrypoints and headless Node tests, and
  single-file build verification. Use when creating a new zone (<zone-slug>), adding a new
  act to an existing zone, or wiring zone files into the campaign progression. Don't use for
  designing individual characters (use sonic-character-creator), badnik AI internals (use
  sonic-badnik-creator), or boss state machines in isolation (use sonic-boss-creator).
---

# Sonic Zone Creator

Step-by-step playbook for adding a new zone (`<zone-slug>`, kebab-case such as `marble-garden` or `hydrocity`) or adding a new act to an existing zone in **Sonic Agent Maker**.

For detailed character, badnik, and boss internals, pair this skill with `sonic-character-creator`, `sonic-badnik-creator`, and `sonic-boss-creator`.

---

## 1. Symmetric Per-Zone File Layout

Every zone owns five matching kebab-case files (keep all five DOM-free on load):

```text
js/levels/<zone-slug>.js    # Terrain, loops, spawns, boss trigger; G.registerLevel(...)
js/sprites/<zone-slug>.js   # Procedural Pix / RLE sprites; G.registerSpriteBuilder(...) & G.extendCharacter(...)
js/objects/<zone-slug>.js   # Zone-specific interactables/hazards; G.registerObject(type, factory)
js/badniks/<zone-slug>.js   # Zone badnik classes extending G.Objects.Badnik; G.registerBadnik(type, cls)
js/bosses/<zone-slug>.js    # Zone boss classes extending G.Objects.Boss; G.registerBoss(type, cls)
```

If you are only adding **Act 2** to an existing zone, append the new `build<Zone>Act2Level` builder and `G.registerLevel(...)` call to that zone's existing five files instead of creating duplicate zone files.

---

## 2. Minimal Module Skeletons

Wrap every file in the standard Node/browser IIFE:

```javascript
(function (G) {
  'use strict';
  // ...
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
```

### Level (`js/levels/<zone-slug>.js`)
```javascript
G.buildMyZoneLevel = function () {
  const W = 8000, H = 1536;
  const L = new G.Level({ width: W, height: H, name: 'MY ZONE', act: 1 });
  L.id = 'myzone';
  L.theme = 'myzone';          // renderer branch in js/render.js
  L.music = 'myzone';          // key in Soundtrack.songs
  L.bossMusic = 'myzone_boss'; // key in Soundtrack.songs
  L.snowboardIntro = false;
  L.start = { x: 96, y: 480 };
  L.bounds = { x1: 0, y1: 0, x2: W - 320, y2: H };

  // Terrain: L.ground(pts, opts), L.ceiling(pts, topY, opts), L.poly(pts, opts),
  //          L.block(x, y, w, h, opts), L.slab(x, y, w, h, opts), L.loop(cx, cy, r, opts)
  // Props:   L.decorate(type, x, y, opts), L.spawn(type, x, y, props)

  L.spawn('bosstrigger', W - 640, 896, {
    x1: W - 640, x2: W - 320, floorY: 896, ceilY: 672, bossType: 'egg_myboss',
  });

  L.finalize();
  return L;
};

if (G.registerLevel) G.registerLevel(G.buildMyZoneLevel);
```

### Sprites (`js/sprites/<zone-slug>.js`)
- Register procedural `Pix` sprites via `G.registerSpriteBuilder((G) => { ... G.addSprite(name, pix, ax, ay); })`.
- Attach Robotnik boss palettes, RLE frames, and `flashVariants` via `G.extendCharacter('robotnik', patch)` — never edit `js/characters/robotnik.js` with zone assets.

### Objects, Badniks & Bosses
- Objects: `G.registerObject('my_hazard', (game, s) => new MyHazard(game, s.x, s.y, s));`
- Badniks: `G.registerBadnik('my_badnik', MyBadnik);`
- Bosses: `G.registerBoss('egg_myboss', EggMyBoss);`

---

## 3. Optional Atmosphere & Renderer Hooks

Only enable optional flags on acts that explicitly use them:
- `L.night`, `L.blizzard`, `L.caveMouthX`: nocturnal palette, blizzard particles, and outdoor/cave lighting transitions in `js/render.js` (`drawBackground`, `drawLocationLights`).
- `L.darkMechanic`, `L.darkStartX`, `L.lightDuration`: darkness decay, `LIGHT` HUD meter, `LightSwitch` pull chains, and unhittable `Ghost` haunting (`drawDarknessOverlay` in `js/render.js`).
- `L.lavaBgY`: volcanic backdrop horizon height for lava-themed acts.

When introducing a brand-new `L.theme`, add dedicated cached tile textures and background/particle branches in `js/render.js` without mutating existing `ice` or `lava` tile caches.

---

## 4. Music & SFX Integration

1. Add zone and boss tracks in `js/soundtrack.js` under `Soundtrack.songs` with `ref: { bpm, key }` metadata and `|:` loop markers (stay within `<= 6` FM incl. DAC, `<= 3` PSG, `<= 1` noise).
2. Add any new SFX names used by zone objects/bosses as `case '<name>':` handlers in `js/audio.js`.
3. Update `test/music_test.js` cue and SFX assertions if adding new required cues/SFX.

---

## 5. Mandatory Script & Test Wiring Checklist

When adding a new `<zone-slug>.js` family, add the `<script>` / VM entries in exact load order across **all four** files:

1. `index.html` — `levels/`, `sprites/`, `objects/`, `badniks/`, `bosses/` (`tools/build_single.js` reads script order directly from `index.html`).
2. `spritesheet.html` — `sprites/`, `objects/`, `badniks/`, `bosses/`.
3. `test/game_test.js` — VM load array + campaign progression, boss, and sprite assertions.
4. `test/loop_test.js` — VM load array + loop traversal and `2–14 px/f` non-sticking sweep for the new level builder(s).

---

## 6. Verification & Packaging

1. Run all headless test suites (must pass 100%):
   ```bash
   node test/game_test.js && node test/loop_test.js && node test/music_test.js
   ```
2. Visually inspect new sprites via `spritesheet.html?filter=<prefix>&cols=6&scale=3`.
3. Rebuild the single-file distribution bundle:
   ```bash
   node tools/build_single.js
   ```
