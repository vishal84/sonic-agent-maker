---
name: sonic-friend-creator
description: >-
  End-to-end framework and pixel-art playbook for creating classic or original Sega Genesis freed
  animal friends (Flickies & pals) in the Sonic Agent Maker engine. Covers the js/friends/ module
  layout, G.registerFriend(id, def) schema, zone-aware spawning via G.pickFriend / G.spawnFriend,
  movement behaviors (hop, flutter, fly, bounce, slide), 9-bit Genesis Pix grid and 4bpp RLE
  sprite standards, custom onSpawn/onHop/onUpdate particle hooks, script load-order wiring, and
  visual + headless verification. Use when adding classic Sonic animals, inventing zone-native
  friends, tuning freed-friend movement or animations, or extending js/friends/. Don't use for
  playable characters (use sonic-character-creator), badnik enemies (use sonic-badnik-creator),
  or bosses (use sonic-boss-creator).
---

# Sonic Friend Creator

Step-by-step playbook for adding classic Sonic animal friends or inventing brand-new zone-native freed friends (`<friend-slug>.js`) in **Sonic Agent Maker**.

Freed friends burst out whenever Sonic destroys a Badnik (`game.killBadnik`) or pops open the end-of-act Egg Capsule (`Capsule`), hopping, fluttering, gliding, or belly-sliding across the terrain.

---

## 1. File Layout & Naming (`js/friends/`)

Every freed friend lives in its own kebab-case module under `js/friends/`:

```text
js/friends/
├── base.js       # Registries (G.Friends, G.FriendList, G.FriendAliases), G.registerFriend,
│                 # G.pickFriend, G.spawnFriend, G.Friend (aliased as G.Objects.Animal), G.pixFromGrid
├── flicky.js     # Flicky (Bluebird) — universal, 'flutter', alias 'animal'
├── seal.js       # Rocky (Seal) — Ice Cap native, 'slide', alias 'rocky'
├── pocky.js      # Pocky (Rabbit) — universal, high 'bounce'
├── ricky.js      # Ricky (Squirrel) — universal, nimble 'hop'
├── picky.js      # Picky (Pig) — universal, jaunty 'hop'
├── cucky.js      # Cucky (Chicken) — universal, low-gravity 'flutter'
├── pecky.js      # Pecky (Penguin) — Ice Cap native, 'slide' with belly-slide frame 2
├── tocky.js      # Tocky (Turtle) — universal, sturdy 'bounce'
├── emberfox.js   # Emberfox (Volcanic Kit Fox) — Lava Reef native, 'bounce' + ember sparks
└── <friend-slug>.js  # Your new friend!
```

> **DOM-Free Invariant**: Every file in `js/friends/` must stay 100% DOM-free on load. Wrap in the standard `S3` IIFE and build sprites strictly inside `def.buildSprites(G)` (which `G.registerFriend` wires into `G.registerSpriteBuilder`, running only inside `G.buildSprites()`).

---

## 2. `G.registerFriend(id, def)` Schema

```javascript
G.registerFriend('myfriend', {
  name: 'MyFriend',             // Display name (e.g. 'Emberfox')
  species: 'Volcanic Kit Fox',  // Species label
  zones: ['lava'],              // null for all zones (universal), or array of level.theme keys (e.g. ['ice'], ['lava'])
  behavior: 'bounce',           // 'hop' | 'flutter' | 'fly' | 'bounce' | 'slide'
  spritePrefix: 'myfriend',     // Defaults to id; looks up <prefix>0, <prefix>1, optional <prefix>2
  aliases: [],                  // Optional legacy ID aliases (registered in G.FriendAliases)
  spriteAliases: null,          // Optional { legacySpriteName: actualSpriteName } map wired after buildSprites
  life: 420,                    // Optional lifetime in 60 Hz frames (default 420 = 7s)
  physics: {                    // Overrides defaults for the chosen behavior
    xspMin: 1.0,                // Min horizontal speed (px/f)
    xspMax: 1.8,                // Max horizontal speed (px/f)
    initialYsp: -4.2,           // Initial pop-out vertical velocity (negative = up)
    bounceY: -3.8,              // Rebound vertical velocity on terrain contact
    gravity: 0.20,              // Gravity per frame (px/f^2)
    // Optional behavior-specific tunables:
    flapAmp: 0.08,              // 'flutter' lift modulation or 'fly' cruise wave amplitude
    flapFreq: 0.28,             // Sinusoidal angular speed (rad/frame)
    flapSpeed: 4,               // Frames per wing-flap sprite toggle ('flutter' / 'fly')
    cruiseAfter: 18,            // 'fly' frames before leveling into undulating cruise
    slideFrames: 10,            // 'slide' ground-glide duration (frames) before hopping
    slideBoost: 1.2,            // 'slide' horizontal speed multiplier while gliding
  },
  // Optional lifecycle hooks (all DOM-free):
  onSpawn(friend) {},           // Runs once at the end of Friend constructor
  onHop(friend) {},             // Runs on each terrain bounce or slide landing
  onUpdate(friend) {},          // Runs every 60 Hz tick (e.g. ambient spark trails)
  selectSprite(friend) {},      // Optional custom frame selector returning sprite name string
  buildSprites(G, def) {},      // Registers sprites via G.addSprite(name, pix, ax, ay)
});
```

### Movement Behaviors

| Behavior | Motion Feel | Default Frame Selection |
| :--- | :--- | :--- |
| `'hop'` | Classic brisk ground hops (Ricky, Picky) | `ysp < 0 ? 0 : 1` (optional `2` near apex `\|ysp\| < 1`) |
| `'flutter'` | Softer gravity + sinusoidal wing-flap lift (Flicky, Cucky) | Cycles `0/1` (or `0/1/2/1`) every `flapSpeed` frames |
| `'fly'` | Initial pop upward, then levels off and undulates smoothly across screen | Cycles `0/1` (or `0/1/2/1`) every `flapSpeed` frames |
| `'bounce'` | High energetic springing arcs (Pocky, Tocky, Emberfox) | `ysp < 0 ? 0 : 1` (optional `2` near apex `\|ysp\| < 1`) |
| `'slide'` | Quick low hops with a brief ground glide on landing (Rocky, Pecky) | Uses optional `2` (belly-slide!) while `sliding > 0`, else `0`/`1` |

### Zone Selection & Spawning API

- `G.pickFriend(zoneTheme, opts)`: Builds a zone-matched pool interleaving zone-native friends (`def.zones.includes(zoneTheme)`) with universal classics (`def.zones === null`).
  - Pass `{ index }` (as `Capsule` does) to cycle deterministically through the interleaved pool so every Capsule celebration showcases both zone natives and classic species.
  - Omit `index` (as `game.killBadnik` does) for random selection with a natural boost for zone natives.
- `G.spawnFriend(game, x, y, opts)`: Instantiates and returns `new G.Friend(game, x, y, opts.dir, kind, opts)`.
- Backwards compatibility: `G.Objects.Friend = G.Objects.Animal = G.Friend`. Legacy `new G.Objects.Animal(game, x, y, dir, 'animal')` resolves `'animal' -> 'flicky'` seamlessly.

---

## 3. Sega Genesis Sprite Authoring Standards

Follow these strict rules so every friend blends seamlessly alongside authentic Sonic 3 art:

1. **9-bit Sega Genesis Quantized Palette**: Every RGB channel MUST use one of the 8 hardware 3-bit levels:
   `00`, `24`, `48`, `6D`, `91`, `B6`, `DA`, `FF` (e.g. `#DA2424`, `#FFDA24`, `#242448`, `#FFFFDA`).
2. **Facing RIGHT**: Draw all source frames facing **right**. `Friend.draw()` automatically passes `{ flip: this.xsp < 0 }` to `G.blit`, flipping sprites left when moving left.
3. **Anchor Convention**: Anchor every friend sprite at **bottom-center**:
   `ax = Math.floor(w / 2)`, `ay = h` (e.g. `8, 16` for 16×16 or `8, 18` for 16×18). Ensure feet/belly touch the bottom row `y = h - 1` so terrain raycasts align flush with the ground.
4. **Crisp Silhouette & Contrast**:
   - Enclose the silhouette with a dark outline (`#000000`, `#242424`, `#240024`, `#240000`, or `#002400`).
   - Use 2–3 tonal steps per major color (highlight, midtone, shadow) plus a crisp dark eye with a `#FFFFFF` highlight glint.
   - Standard size: **16×16** (up to **16×18** for tall ears like Pocky).
5. **Distinct Multi-Frame Animation**:
   - Provide at least **2 frames**: `<prefix>0` (rising / wings up / leaping) and `<prefix>1` (falling / wings down / tucked landing).
   - Optionally add `<prefix>2` for a mid-air apex stretch (`bounce`/`hop`), mid-flap (`flutter`/`fly`), or dedicated belly-slide (`slide`, as in `pecky2`).
6. **Two Supported Authoring Formats**:
   - **Procedural `Pix` ASCII Grid** (recommended for original/recreated 16×16 pixel art): Use `G.pixFromGrid(rows, PAL)` inside `buildSprites(GG)`.
   - **4bpp RLE** (for authentic Sonic 3 disassembly frames like Flicky & Rocky): Store `[w, h, ax, ay, rleString]` and decode via `GG.decodeRLE(entry, pal)` inside `buildSprites(GG)`.

---

## 4. Step-by-Step Recipe: Inventing a Brand-New Friend

Example: adding a zone-native **Glacier Owl (`frostowl`)** for Ice Cap Zone with `'fly'` behavior and frost-sparkle hooks.

Create `js/friends/frostowl.js`:

```javascript
// friends/frostowl.js — Frostowl (Original Ice Cap Snowy Owl).
// Ice Cap Zone native freed friend with 'fly' cruise and icy feather sparkles.
// Strict 9-bit Sega Genesis quantized palette (00 24 48 6D 91 B6 DA FF). DOM-free on load.
(function (G) {
  'use strict';

  const PAL = {
    K: '#242448', // crisp midnight-navy outline
    W: '#FFFFFF', // snow-white plumage
    I: '#B6DAFF', // ice-blue feather shade
    S: '#6D91DA', // deep frost wing shadow
    Y: '#FFDA24', // golden beak & owl eyes
    O: '#DA6D00', // amber talons
    E: '#000000', // pupils
  };

  // 16x16 facing RIGHT, anchored bottom-center (8, 16)
  const FROSTOWL_0 = [
    '..KK....KKKKK...',
    '.KWWK..KWWWWWKK.',
    'KWWIK.KWYEYWYWK.',
    'KWIISKWWYYYWYYK.',
    '.KWSSKWWWWWWKK..',
    '..KWWKWWWWWWK...',
    '..KWWWWWIIWWK...',
    '...KWWIIWWIK....',
    '...KWIIIIWWK....',
    '....KSSIIKK.....',
    '.....KOOOK......',
    '......KKK.......',
    '................',
    '................',
    '................',
    '................',
  ];

  const FROSTOWL_1 = [
    '................',
    '........KKKKK...',
    '.......KWWWWWKK.',
    '......KWYEYWYWK.',
    '.....KWWYYYWYYK.',
    '....KWWWWWWWKK..',
    '...KWWWWWIIWK...',
    '..KWWIIWWWIIK...',
    '.KWWSSWWIIWWK...',
    '.KWSSSWWIIWK....',
    '..KKKKSSIIK.....',
    '.....KOOOK......',
    '......KKK.......',
    '................',
    '................',
    '................',
  ];

  if (!G.registerFriend) return;

  G.registerFriend('frostowl', {
    name: 'Frostowl',
    species: 'Snowy Owl',
    zones: ['ice'],
    behavior: 'fly',
    spritePrefix: 'frostowl',
    physics: {
      xspMin: 1.5,
      xspMax: 2.2,
      initialYsp: -3.4,
      gravity: 0.11,
      cruiseAfter: 16,
      flapAmp: 0.5,
      flapFreq: 0.18,
      flapSpeed: 4,
    },
    onHop(f) {
      if (!f.game || !f.game.particles) return;
      f.game.particles.push({
        x: f.x, y: f.y - 4,
        xsp: -f.dir * 0.5, ysp: -0.6,
        g: 0.03, life: 16, col: '#B6FFFF', sz: 2,
      });
    },
    onUpdate(f) {
      if (!f.game || !f.game.particles || (f.t % 9) !== 0) return;
      f.game.particles.push({
        x: f.x - f.dir * 5, y: f.y - 8,
        xsp: -f.dir * 0.2, ysp: 0.15,
        g: 0.01, life: 14, col: '#FFFFFF', sz: 1,
      });
    },
    buildSprites(GG) {
      if (!GG.pixFromGrid || !GG.addSprite) return;
      GG.addSprite('frostowl0', GG.pixFromGrid(FROSTOWL_0, PAL), 8, 16);
      GG.addSprite('frostowl1', GG.pixFromGrid(FROSTOWL_1, PAL), 8, 16);
    },
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
```

---

## 5. Mandatory Load-Order Registration Checklist

Every new `js/friends/<friend-slug>.js` file MUST be wired right after `js/friends/base.js` (after `js/objects/*.js` and before `js/badniks/base.js`) in **all five** places:

1. **`index.html`** — `<script src="js/friends/<friend-slug>.js"></script>` (also drives `tools/build_single.js`).
2. **`spritesheet.html`** — `<script src="js/friends/<friend-slug>.js"></script>` so the sprite sheet previewer renders your new frames.
3. **`test/game_test.js`** — VM script load array (`'friends/<friend-slug>'`) + sprite/registry assertion.
4. **`test/loop_test.js`** — VM script load array (`'friends/<friend-slug>'`) if friends are loaded alongside objects.
5. **`AGENTS.md`** — keep the `js/friends/` section accurate when adding new registries or conventions.

---

## 6. Verification & Visual QA

1. **Sprite Sheet Preview**: Open `spritesheet.html?filter=^(flicky|seal|pocky|ricky|picky|cucky|pecky|tocky|emberfox|<friend-slug>)&cols=6&scale=4` in Chrome/Chromium to visually inspect every frame, silhouette, outline, eye highlight, and pixel alignment.
2. **Headless Simulation Tests**: Run all Node test suites (must pass 100%):
   ```bash
   node test/game_test.js && node test/loop_test.js && node test/music_test.js
   ```
3. **Single-File Distribution Build**:
   ```bash
   node tools/build_single.js
   ```
   Verify the new script is automatically inlined into `dist/sonic-agent-maker.html` and archived in `dist/sonic-agent-maker.zip`.
