---
name: sonic-badnik-creator
description: >-
  Framework and design system for creating authentic Sega Genesis Badnik enemies in the Sonic 3 engine.
  Provides base Badnik state machines (patrol, alert, charge, shoot, retreat), terrain raycasting
  (footing, ledges, wall bouncing), dual hitboxes (vulnerable body vs hazard spikes/projectiles),
  destruction lifecycle (killBadnik, score, explosion FX, Flicky/animal release), and level spawn syntax.
  Use when designing new Badnik enemies (Rhinobot, Batbrain, Blastoid, Chopper, etc.), configuring
  enemy movement and AI behaviors, tuning attack hitboxes, or adding new Badnik sprites to the level.
---

# Sonic Badnik Creator (v1.0 - Operational Skill)

This skill provides the architecture, templates, and mathematical physics rules for designing and implementing authentic Sega Genesis Badnik enemies in the **Sonic 3 & Knuckles Ice Cap Zone** web engine (`~/sonic3-icecap/`).

---

## 1. Badnik Design Contract

Every Badnik extends `G.Objects.Badnik` (defined in `js/badniks/base.js`), lives in its zone's kebab-case module (`js/badniks/ice-cap.js`, `js/badniks/lava-reef.js`, or `js/badniks/<zone-slug>.js`), and registers itself in `G.Badniks.<id>` via `G.registerBadnik('<id>', ClassName)`:

> **Separation of Art & Simulation**: Keep `js/badniks/<zone-slug>.js` 100% DOM-free simulation. Place all procedural 9-bit Genesis sprite builders for your zone's badniks in the matching `js/sprites/<zone-slug>.js` file via `G.registerSpriteBuilder(...)`.

```javascript
(function (G) {
  'use strict';
  const overlap = G.overlap;
  const touchable = G.touchable;

  class Rhinobot extends G.Objects.Badnik {
    constructor(game, x, y, props) {
      super(game, x, y, props);
      this.dir = (props && props.dir) || -1;
      this.state = 'patrol';
      this.t = 0;
      this.speed = 1.0;
      this.bodyBox = { w: 12, h: 14 }; // Vulnerable central body half-extents
    }

    get cy() { return this.y - 14; }

    update() {
      this.frame++;
      switch (this.state) {
        case 'patrol':
          if (!this.footing(this.dir, 14, 28)) {
            this.dir = -this.dir;
          }
          this.x += this.dir * this.speed;
          this.snapToFloor(28);
          // Check player proximity to trigger charge
          for (const p of this.players) {
            if (touchable(p) && Math.sign(p.x - this.x) === this.dir && Math.abs(p.x - this.x) < 140) {
              this.state = 'charge';
              this.speed = 3.5;
              this.t = 0;
              break;
            }
          }
          break;

        case 'charge':
          this.t++;
          if (!this.footing(this.dir, 14, 28) || this.t > 80) {
            this.state = 'skid';
            this.t = 0;
            this.speed = 0;
          } else {
            this.x += this.dir * this.speed;
            this.snapToFloor(28);
          }
          break;

        case 'skid':
          if (++this.t > 30) {
            this.state = 'patrol';
            this.dir = -this.dir;
            this.speed = 1.0;
          }
          break;
      }

      // Check standard player combat (Insta-Shield / roll destroys badnik, uncurled hurts player)
      this.checkPlayerCollisions();
    }

    draw(ctx) {
      const n = 'rhinobot_' + this.state + ((this.frame >> 3) & 1);
      G.blit(ctx, n, this.x, this.y, { flip: this.dir > 0 });
    }
  }

  G.registerBadnik('rhinobot', Rhinobot);
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
```

---

## 2. Terrain Raycasting & Sensing Helpers

Badniks must never float, fall through slopes, or walk blindly off ledges. Use `G.Objects.Badnik` built-ins:

1. **`footing(dir, reachW = 14, probeH = 28)`**:
   Raycasts forward to check for a wall, and downwards from the forward offset to verify solid ground exists ahead. Returns `false` if facing a wall or ledge cliff.
2. **`snapToFloor(probeH = 28)`**:
   Raycasts downward from `this.y - 16` to lock `this.y` to undulating slopes or curved terrain.

---

## 3. Dual Hitboxes: Vulnerable Body vs. Hazard Spikes

Badniks with hazard attachments (like Star Pointer's ice orbs, Spiker's needle, or Rhinobot's horn) must use dual-box checks:
* **Vulnerable Body**: If `overlap(p, body)` and `p.canHurtEnemies` (spinning, jumping, rolling, or Insta-Shield), Badnik is destroyed via `this.game.killBadnik(this, p)`.
* **Hazard Zone**: If `overlap(p, hazard)` and player is not protected (`!p.protected`), player takes damage via `p.takeDamage(hazardX, this.game)`.

---

## 4. Destruction Lifecycle (`game.killBadnik`)

When `game.killBadnik(badnik, player)` fires:
1. Spawns standard Genesis explosion particle `Explosion` at `(badnik.x, badnik.cy)`.
2. Releases an animal (`Animal` or `Seal`) that hops away bouncing on terrain.
3. Plays `'destroy'` SFX.
4. Awards 100 points (`game.addScore(100)`).
5. If player jumped or rolled into the enemy from above, player bounces upward (`p.ysp = p.ysp > 0 ? -p.ysp : -p.ysp - 1`).

---

## 5. Spawning in Level Syntax & Zone Wiring

In your zone's kebab-case level file (`js/levels/ice-cap.js`, `js/levels/lava-reef.js`, `js/levels/<zone-slug>.js`):
```javascript
L.spawn('badnik_name', x, y, { dir: -1, customProp: value });
```
Factory `G.makeObject` (in `js/objects/base.js`) automatically dispatches `'badnik_name'` from `G.Badniks` without requiring switch updates in core code.

When introducing a new zone `<zone-slug>`, add `<script>` tags for `js/sprites/<zone-slug>.js` and `js/badniks/<zone-slug>.js` in `index.html` and `spritesheet.html`, and add matching entries to the headless load lists in `test/game_test.js` and `test/loop_test.js`.
