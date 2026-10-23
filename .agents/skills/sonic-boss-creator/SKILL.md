---
name: sonic-boss-creator
description: >-
  Architects and implements multi-phase Sega Genesis end-of-zone boss fights in the Sonic 3 engine.
  Handles arena camera locking, multipart composite machines (Egg Mobile + attachments), dynamic standable
  platforms, telegraphed attack phases, hit-flash palettes, multi-hit HP damage routines, chained explosion
  sequences, debris dispersion, Robotnik escape flight, and animal capsule drops. Use when designing
  new Act 1 mid-bosses, Act 2 end bosses, custom Robotnik contraptions, or tuning boss hitboxes and timings.
---

# Sonic Boss Creator (v1.0 - Operational Skill)

This skill provides the end-to-end framework, state-machine patterns, and collision protocols for architecting authentic Sega Genesis multi-phase boss battles in the **Sonic 3 & Knuckles Ice Cap Zone** web engine (`~/sonic3-icecap/`).

---

## 1. Boss Architecture & Lifecycle

Every boss fight consists of three interconnected components:

```mermaid
graph TD
    Trigger["BossTrigger (Level x, y)"] -->|Sonic crosses threshold| Arena["Lock Camera to Arena Bounds"]
    Arena --> StartBoss["Instantiate Boss from G.Bosses[type]"]
    StartBoss --> BGM["Switch to 'music:boss'"]
    BGM --> StateMachine["Boss State Machine (Enter -> Phase1 -> Phase2 -> ...)"]
    StateMachine -->|HP <= 0| Exploding["Defeated: Chained Micro-Explosions"]
    Exploding --> Escape["Machine Breaks Apart into Debris; Pod Escapes"]
    Escape --> Victory["Drop Animal Capsule; Victory Outro Fanfare"]
```

---

## 2. Base Boss Class & Contract (`G.Objects.Boss`)

New bosses inherit from `G.Objects.Boss` and register with `G.registerBoss(type, BossClass)`:

```javascript
(function (G) {
  'use strict';
  const clamp = G.clamp;
  const overlap = G.overlap;
  const touchable = G.touchable;

  class BigIcedus extends G.Objects.Boss {
    constructor(game, arena, props) {
      super(game, arena, props || {});
      this.hp = 8;
      this.state = 'enter';
      this.t = 0;
      this.flash = 0;
      this.baseY = arena.floorY - 140;
    }

    update() {
      const g = this.game, s = g.sonic;
      this.t++;
      if (this.flash > 0) this.flash--;

      switch (this.state) {
        case 'enter':
          this.y = Math.min(this.baseY, this.y + 1.5);
          if (this.y >= this.baseY) { this.state = 'hover'; this.t = 0; }
          break;

        case 'hover':
          this.x += Math.sin(this.t * 0.04) * 2;
          this.y = this.baseY + Math.sin(this.t * 0.08) * 8;
          if (this.t > 180) { this.state = 'attack'; this.t = 0; }
          break;

        case 'attack':
          // Execute telegraphed attack routine
          break;

        case 'defeated':
          if (this.t % 7 === 0) {
            g.add(new G.Objects.Explosion(g, this.x + (Math.random() - 0.5) * 60, this.y + (Math.random() - 0.5) * 50));
            g.sfx('explosion');
          }
          if (this.t > 100) this.breakApart();
          break;

        case 'escape':
          this.x += 2.5;
          if (this.x > this.arena.x2 + 120) {
            this.destroy();
            g.bossDefeated();
          }
          break;
      }

      this.checkPlayerCombat();
    }

    draw(ctx) {
      const flashSuffix = this.flash > 0 ? '_flash' : '';
      G.blit(ctx, 'boss_body' + flashSuffix, this.x, this.y);
    }
  }

  G.registerBoss('big_icedus', BigIcedus);
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
```

---

## 3. Hit-Flash Palettes (`Pal_Flash`)

In authentic Genesis Sonic games, bosses flash white/bright every frame they take damage:
* Register an `_flash` variant for every vulnerable boss part sprite in `sprites.js` or via the character profile's `flashVariants: { prefix: 'boss_', palette: 'flashPalette' }`.
* When `boss.flash > 0`, swap to `boss_<part>_flash` during drawing.
* Boss is immune to repeated damage while `this.flash > 0` (typically 32 frames of invulnerability).

---

## 4. Standable Platforms & Hazard Unter-Sides

For machines with extending spiked platforms (like Robotnik's ICZ freezer machine):
1. **Top surface**: Use dynamic one-way solid `this.solid(x, y, w, h, true)`. Carry grounded players who stand on it:
   ```javascript
   if (this.dyn.active) {
     for (const p of this.players) {
       if (p.grounded && p.groundObj === this) { p.x += dx; p.y += dy; }
     }
   }
   ```
2. **Bottom surface**: Mark as hazard spikes. If `hitsPlayer(p, spikeBox)`, deal damage unconditionally.

---

## 5. Defeat Sequence & Capsule Drop

When `hp <= 0`:
1. Award 1,000 points (`game.addScore(1000)`).
2. Stop boss music (`game.bossExploding()`).
3. Chained micro-explosions for 100 frames (`DefeatEvery = 7`).
4. Machine breaks apart (`breakApart()`) throwing debris pieces with velocity/rotational spin (`Debris` objects).
5. Egg Mobile flees right off-camera.
6. Once off-camera, call `game.bossDefeated()`, which spawns the animal `Capsule` and cues the Act Clear fanfare.
