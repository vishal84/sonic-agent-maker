// bosses/lava-reef.js — Dr. Robotnik's "Egg Crucible" (Lava Reef Zone Act 1 end boss).
// Multi-phase volcanic furnace contraption built around the authentic S3K Egg Mobile cockpit:
//   Phase 1 (HP 8..6): Patrol + orbiting obsidian heat-shields, molten SlagAnvil drops (red-hot
//                      hazard that cools into standable crystalline stepping stones), low swoops.
//   Phase 2 (HP 5..3): Rising central Magma Tide + glowing ceiling Lava-Chain pendulum swings
//                      with periodic central SlagAnvil stepping-stone drops.
//   Phase 3 (HP 2..1): Core Meltdown — Magma Tide recedes, heat-shields shatter into Debris,
//                      low figure-8 barrage with telegraphed Volcanic Floor Fissures, followed
//                      by a steam-venting hover window.
// Simulation is 100% DOM-free; custom Genesis 9-bit sprites live in js/sprites/lava-reef.js.
(function (G) {
  'use strict';

  const TAU = Math.PI * 2;
  const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const overlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
    Math.abs(ax - bx) < aw + bw && Math.abs(ay - by) < ah + bh;
  const touchable = (p) => !p.dead && !p.noPhysics && !p.hurt;
  const hitsPlayer = (p, x, y, hw, hh) =>
    touchable(p) && overlap(p.x, p.y, 8, p.hr - 3, x, y, hw, hh);

  const BaseObj = G.Objects.Obj;
  const BaseBoss = G.Boss || G.Objects.Boss;

  const SPARK_COLORS = ['#FC6C00', '#FCB400', '#FCFC48', '#D82400'];
  const CRYSTAL_COLORS = ['#B46CD8', '#6C4890', '#FCB400', '#D8B4FC'];
  const STEAM_COLORS = ['#FCFCFC', '#D8D8FC', '#FCB400', '#9090B4'];

  // ----------------------------------------------------------- SlagAnvil ---
  // Dropped from the Egg Crucible's bottom ladle.
  //   'fall' -> slams onto floorY ('slam' SFX + sparks) ->
  //   'hot'  (38f): red-hot molten hazard hurting unprotected players ->
  //   'cool' (240f): solid crystalline purple-amber one-way stepping stone
  //                  (solid(x - 16, floorY - 22, 32, 22, true)) -> crumbles.
  class SlagAnvil extends BaseObj {
    constructor(game, x, y, floorY, boss) {
      super(game, x, y);
      this.floorY = floorY;
      this.boss = boss || null;
      this.state = 'fall';
      this.t = 0;
      this.ysp = 1.0;
      this.always = true;
      this.z = 0; // draw behind players so Sonic stands crisply in front of cooled anvil
    }

    neutralize() {
      if (this.dead) return;
      G.shards(this.game, this.x, Math.min(this.y, this.floorY) - 10, 6, SPARK_COLORS, {
        w: 24, h: 14, speed: 1.8, up: 2,
      });
      this.destroy();
    }

    crumble() {
      if (this.dead) return;
      const g = this.game;
      G.shards(g, this.x, this.floorY - 11, 10, CRYSTAL_COLORS, {
        w: 28, h: 18, speed: 2.2, up: 2.4,
      });
      g.sfx('crumble');
      this.destroy();
    }

    update() {
      const g = this.game;
      // Never allow hot/falling slag hazards to persist after boss defeat
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        if (this.state === 'fall' || this.state === 'hot') {
          this.neutralize();
          return;
        }
      }

      this.t++;
      if (this.state === 'fall') {
        this.ysp = Math.min(this.ysp + 0.24, 8);
        this.y += this.ysp;
        if (this.y >= this.floorY) {
          this.y = this.floorY;
          this.ysp = 0;
          this.state = 'hot';
          this.t = 0;
          g.sfx('slam');
          G.shards(g, this.x, this.floorY - 4, 8, SPARK_COLORS, {
            w: 28, h: 6, speed: 2.2, up: 2.5,
          });
          return;
        }
        // Falling molten boulder hurts unprotected players
        for (const p of this.players) {
          if (!p.protected && hitsPlayer(p, this.x, this.y - 10, 12, 10)) {
            p.takeDamage(this.x, g);
          }
        }
        return;
      }

      if (this.state === 'hot') {
        // Subtle rising molten sparks while red-hot
        if ((this.t % 9) === 0) {
          G.shards(g, this.x, this.floorY - 18, 2, SPARK_COLORS, {
            w: 24, h: 4, speed: 0.8, up: 1.6, g: 0.04, size: 2,
          });
        }
        for (const p of this.players) {
          if (!p.protected && hitsPlayer(p, this.x, this.floorY - 11, 14, 10)) {
            p.takeDamage(this.x, g, { fire: true });
          }
        }
        if (this.t >= 38) {
          this.state = 'cool';
          this.t = 0;
          // One-way standable obsidian anvil stepping stone (32x22)
          this.solid(this.x - 16, this.floorY - 22, 32, 22, true);
          G.shards(g, this.x, this.floorY - 18, 6, CRYSTAL_COLORS, {
            w: 28, h: 8, speed: 1.4, up: 1.8,
          });
        }
        return;
      }

      // state === 'cool': safe crystalline stepping stone for 240 frames
      if (this.t >= 240) {
        this.crumble();
      }
    }

    draw(ctx) {
      if (this.state === 'fall' || this.state === 'hot') {
        const frame = (this.game.frame >> 2) & 1;
        G.blit(ctx, 'slag_anvil_hot' + frame, this.x, this.y);
      } else {
        // Flicker & crack during final 40 frames before crumbling
        if (this.t >= 200 && (this.game.frame & 2)) {
          G.blit(ctx, 'slag_anvil_crack', this.x, this.floorY);
        } else {
          G.blit(ctx, this.t >= 200 ? 'slag_anvil_crack' : 'slag_anvil_cool', this.x, this.floorY);
        }
      }
    }
  }

  // --------------------------------------------------------- LavaFissure ---
  // Phase 3 Volcanic Floor Fissure:
  //   'telegraph' (48f): glowing cracked orange line on floorY (harmless)
  //   'erupt'     (35f): narrow 14px erupting magma jet ('geyser' SFX)
  class LavaFissure extends BaseObj {
    constructor(game, x, floorY, boss) {
      super(game, x, floorY);
      this.floorY = floorY;
      this.boss = boss || null;
      this.state = 'telegraph';
      this.t = 0;
      this.maxHeight = 88;
      this.curHeight = 0;
      this.always = true;
      this.z = 2;
    }

    extinguish() {
      if (this.dead) return;
      G.shards(this.game, this.x, this.floorY - 8, 4, STEAM_COLORS, {
        w: 12, h: 8, speed: 1.2, up: 1.8, g: -0.02,
      });
      this.destroy();
    }

    update() {
      const g = this.game;
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        this.extinguish();
        return;
      }

      this.t++;
      if (this.state === 'telegraph') {
        if ((this.t % 10) === 0) {
          G.shards(g, this.x, this.floorY - 3, 2, SPARK_COLORS, {
            w: 14, h: 4, speed: 0.9, up: 2.0, g: 0.06, size: 2,
          });
        }
        if (this.t >= 48) {
          this.state = 'erupt';
          this.t = 0;
          this.curHeight = 16;
          g.sfx('geyser');
          G.shards(g, this.x, this.floorY - 8, 8, SPARK_COLORS, {
            w: 14, h: 8, speed: 2.2, up: 4.0,
          });
        }
        return;
      }

      // state === 'erupt' (35 frames): fast rise (6f), hold (22f), quick drop (7f)
      if (this.t <= 6) {
        this.curHeight = this.maxHeight * (this.t / 6);
      } else if (this.t <= 28) {
        this.curHeight = this.maxHeight;
      } else if (this.t < 35) {
        this.curHeight = this.maxHeight * (1 - (this.t - 28) / 7);
      } else {
        this.destroy();
        return;
      }

      if (this.curHeight >= 10) {
        const hh = this.curHeight * 0.5;
        const cy = this.floorY - hh;
        for (const p of this.players) {
          if (!p.protected && hitsPlayer(p, this.x, cy, 6, hh)) {
            p.takeDamage(this.x, g, { fire: true });
          }
        }
      }
    }

    draw(ctx) {
      const f = (this.game.frame >> 2) & 1;
      G.blit(ctx, 'fissure_warn' + f, this.x, this.floorY);
      if (this.state === 'erupt' && this.curHeight > 2) {
        const h = Math.round(this.curHeight);
        const topY = Math.round(this.floorY - h);
        // Clip and tile crisp 14px jet sprites from floorY up to topY
        ctx.save();
        ctx.beginPath();
        ctx.rect(Math.round(this.x - 10), topY, 20, h);
        ctx.clip();
        for (let y = this.floorY; y > topY - 32; y -= 30) {
          G.blit(ctx, 'fissure_jet' + ((f + (Math.round(y) & 1)) & 1), this.x, y);
        }
        ctx.restore();
        // Incandescent plume cap at the crest of the magma jet
        ctx.fillStyle = f ? '#FCFC48' : '#FCB400';
        ctx.fillRect(Math.round(this.x - 6), topY - 2, 12, 4);
        ctx.fillStyle = '#FCFCFC';
        ctx.fillRect(Math.round(this.x - 3), topY - 1, 6, 2);
      }
    }
  }

  // ---------------------------------------------------------- EggCrucible ---
  class EggCrucible extends BaseBoss {
    constructor(game, arena, props) {
      super(game, arena, props || {});
      this.arena = arena;
      this.x1 = arena.x1;
      this.x2 = arena.x2;
      this.midX = (arena.x1 + arena.x2) * 0.5;
      this.floorY = arena.floorY;
      this.ceilY = arena.ceilY !== undefined ? arena.ceilY : arena.floorY - 224;

      // Start above ceiling on right side and descend smoothly to baseY
      this.x = arena.x2 - 80;
      this.y = this.ceilY - 40;
      this.baseY = this.floorY - 116;

      this.hp = (props && props.hp) || 8;
      this.maxHp = this.hp;
      this.flashFrames = 32;
      this.score = 1000;
      this.flash = 0;
      this.phase = 1;
      this.state = 'enter';
      this.t = 0;
      this.phaseT = 0;
      this.dir = -1;
      this.facing = -1;
      this.escaping = false;
      this.escapeY = this.baseY - 40;

      // Orbiting obsidian heat-shields (active in Phases 1 & 2)
      this.shieldsActive = true;
      this.shieldAngle = 0;
      this.shieldRadius = 0; // expands smoothly to 38px on enter

      // Phase 1 patrol / drop / swoop timers
      this.ladleGlow = 0;
      this.slagTimer = 60; // first anvil drops quickly (~70f into patrol)
      this.patrolCount = 0;
      this.swoopStartY = this.baseY;

      // Phase 2 Magma Tide & Lava-Chain Pendulum state
      this.magmaHeight = 0;
      this.magmaTarget = 0;
      this.magmaX1 = this.x1 + 58;
      this.magmaX2 = this.x2 - 58;
      this.anchorX = this.midX;
      this.anchorY = this.ceilY + 8;
      this.pendulumLen = Math.max(80, (this.floorY - 70) - this.anchorY);
      const maxSin = Math.min(0.78, Math.max(0.25, ((this.x2 - this.x1) * 0.5 - 52) / this.pendulumLen));
      this.pendulumMaxAngle = Math.asin(maxSin);
      this.pendulumAngle = 0;
      this.pendulumPhase = 0;
      this.chainActive = false;
      this.chainExtend = 0;
      this.tetherStartX = this.x;
      this.tetherStartY = this.y;
      this.tetherTargetX = this.x;
      this.tetherTargetY = this.y;
      this.slagCooldown = 0;

      // Phase 3 figure-8 & steam-vent state
      this.fig8U = 0;
      this.fig8StartX = this.x;
      this.fig8StartY = this.y;
      this.fig8AmpX = Math.max(40, Math.min(108, (this.x2 - this.x1) * 0.5 - 52));
      this.fig8CenterY = this.floorY - 87; // ranges [floorY - 110 .. floorY - 64]

      // Active arena hazards owned by this boss
      this.anvils = [];
      this.fissures = [];
    }

    get flip() { return this.facing > 0; }

    headSprite() {
      const R = G.Characters && G.Characters.robotnik;
      if (this.state === 'defeated' || this.state === 'escape') {
        return R && R.anims && G.anim ? G.anim.at(R.anims.defeated, 0) : 'robotnik_head_defeated';
      }
      if (this.flash > 0) {
        return R && R.anims && G.anim ? G.anim.at(R.anims.hurt, 0) : 'robotnik_head_hurt';
      }
      return R && R.anims && G.anim
        ? G.anim.at(R.anims.head, this.game.frame)
        : (((this.game.frame / 6) | 0) & 1 ? 'robotnik_head1' : 'robotnik_head0');
    }

    shieldPositions() {
      const r = this.shieldRadius;
      const cy = this.y + 6;
      return [
        { x: this.x + Math.cos(this.shieldAngle) * r, y: cy + Math.sin(this.shieldAngle) * r },
        { x: this.x + Math.cos(this.shieldAngle + Math.PI) * r, y: cy + Math.sin(this.shieldAngle + Math.PI) * r },
      ];
    }

    spawnSlagAnvil(dropX) {
      const g = this.game;
      this.anvils = this.anvils.filter((a) => !a.dead);
      // Enforce max 2 active SlagAnvils at once
      while (this.anvils.length >= 2) {
        const oldest = this.anvils.shift();
        oldest.crumble();
      }
      const ax = clamp(dropX, this.x1 + 78, this.x2 - 78);
      const anvil = new SlagAnvil(g, ax, this.y + 26, this.floorY, this);
      this.anvils.push(anvil);
      g.add(anvil);
      g.sfx('fireball');
    }

    spawnFissurePair() {
      const g = this.game;
      const s = g.sonic;
      this.fissures = this.fissures.filter((f) => !f.dead);
      while (this.fissures.length > 2) {
        this.fissures.shift().extinguish();
      }
      const lo = this.x1 + 42, hi = this.x2 - 42;
      const xA = clamp(s ? s.x : this.midX, lo, hi);
      // Place second fissure with a fair, navigable gap (>= 76px away)
      const dir = xA > this.midX ? -1 : 1;
      let xB = clamp(xA + dir * 82, lo, hi);
      if (Math.abs(xB - xA) < 52) xB = clamp(xA - dir * 82, lo, hi);

      const f1 = new LavaFissure(g, xA, this.floorY, this);
      this.fissures.push(f1);
      g.add(f1);
      if (Math.abs(xB - xA) >= 48) {
        const f2 = new LavaFissure(g, xB, this.floorY, this);
        this.fissures.push(f2);
        g.add(f2);
      }
      g.sfx('quake');
    }

    clearHazards(crumbleCoolAnvils) {
      for (const f of this.fissures) if (!f.dead) f.extinguish();
      this.fissures.length = 0;
      for (const a of this.anvils) {
        if (a.dead) continue;
        if (a.state === 'fall' || a.state === 'hot') a.neutralize();
        else if (crumbleCoolAnvils) a.crumble();
      }
      this.anvils = this.anvils.filter((a) => !a.dead);
    }

    enterPhase2() {
      const g = this.game;
      this.phase = 2;
      this.state = 'pendulum_tether';
      this.t = 0;
      this.ladleGlow = 0;
      this.magmaTarget = 14;
      this.chainActive = true;
      this.chainExtend = 0;
      this.slagCooldown = 45;

      // Compute continuous starting pendulum angle from current X
      const ratio = clamp((this.x - this.anchorX) / this.pendulumLen, -Math.sin(this.pendulumMaxAngle), Math.sin(this.pendulumMaxAngle));
      const a0 = Math.asin(ratio);
      this.pendulumAngle = a0;
      this.pendulumPhase = Math.asin(clamp(a0 / this.pendulumMaxAngle, -1, 1));
      this.tetherStartX = this.x;
      this.tetherStartY = this.y;
      this.tetherTargetX = this.anchorX + Math.sin(a0) * this.pendulumLen;
      this.tetherTargetY = this.anchorY + Math.cos(a0) * this.pendulumLen;
      g.sfx('quake');
    }

    enterPhase3() {
      const g = this.game;
      this.phase = 3;
      this.state = 'meltdown';
      this.t = 0;
      this.ladleGlow = 1;
      this.magmaTarget = 0; // smoothly recede Magma Tide below floorY

      // Break chain links into spinning Debris if chain was active
      if (this.chainActive || this.chainExtend > 0) {
        for (let i = 1; i <= 4; i++) {
          const k = i / 5;
          const cx = this.x + (this.anchorX - this.x) * k;
          const cy = (this.y - 16) + (this.anchorY - (this.y - 16)) * k;
          const vx = (i % 2 ? 1 : -1) * (1.2 + i * 0.25);
          g.add(new G.Objects.Debris(g, 'crucible_chain', cx, cy, vx, -2.6 - i * 0.3, vx * 0.08, false));
        }
        this.chainActive = false;
        this.chainExtend = 0;
      }

      // Shatter both orbiting obsidian heat-shields into spinning Debris!
      if (this.shieldsActive) {
        const orbs = this.shieldPositions();
        this.shieldsActive = false;
        for (let i = 0; i < orbs.length; i++) {
          const o = orbs[i];
          const dir = o.x < this.x ? -1 : 1;
          g.add(new G.Objects.Debris(g, 'crucible_shield', o.x, o.y, dir * 2.2, -3.2, dir * 0.14, false));
          g.add(new G.Objects.Explosion(g, o.x, o.y, 'boss'));
          G.shards(g, o.x, o.y, 8, CRYSTAL_COLORS.concat(SPARK_COLORS), { speed: 2.4, up: 2.5 });
        }
        g.sfx('explosion');
      }

      // Initialize figure-8 from current position smoothly
      this.fig8StartX = this.x;
      this.fig8StartY = this.y;
      this.fig8U = Math.asin(clamp((this.x - this.midX) / this.fig8AmpX, -0.95, 0.95));
    }

    updateMagmaTide() {
      const g = this.game;
      if (this.magmaHeight < this.magmaTarget) {
        this.magmaHeight = Math.min(this.magmaTarget, this.magmaHeight + 0.35);
      } else if (this.magmaHeight > this.magmaTarget) {
        this.magmaHeight = Math.max(this.magmaTarget, this.magmaHeight - 0.45);
      }

      if (this.magmaHeight < 4 || this.state === 'defeated' || this.state === 'escape') return;

      const topY = this.floorY - this.magmaHeight;
      // Decorative rising ember sparks over the molten tide
      if ((g.frame % 12) === 0) {
        const rx = this.magmaX1 + 10 + Math.random() * (this.magmaX2 - this.magmaX1 - 20);
        G.shards(g, rx, topY, 1, SPARK_COLORS, { w: 4, h: 2, speed: 0.6, up: 1.5, g: 0.05, size: 2 });
      }

      for (const p of this.players) {
        if (!touchable(p) || p.protected) continue;
        // Standing on a cooled SlagAnvil island is always completely safe!
        if (p.grounded && p.groundObj && p.groundObj instanceof SlagAnvil) continue;
        // Outer arena floor edges (x1..x1+58 and x2-58..x2) and side basalt ledges are safe!
        if (p.x + 6 > this.magmaX1 && p.x - 6 < this.magmaX2 &&
            p.y + p.hr > topY + 2 && p.y - p.hr < this.floorY + 16) {
          if (p.takeDamage(p.x, g, { fire: true })) {
            g.sfx('lava');
            G.shards(g, p.x, topY, 6, SPARK_COLORS, { w: 12, h: 4, speed: 2.0, up: 2.8 });
          }
        }
      }
    }

    update() {
      const g = this.game, s = g.sonic;
      this.t++;
      this.phaseT++;
      if (this.flash > 0) this.flash--;

      if (this.shieldsActive) {
        this.shieldAngle = (this.shieldAngle + (this.phase === 2 ? 0.05 : 0.042)) % TAU;
        if (this.shieldRadius < 38) {
          this.shieldRadius = Math.min(38, this.shieldRadius + 0.65);
        }
      }

      switch (this.state) {
        case 'enter': {
          this.y = Math.min(this.baseY, this.y + 1.8);
          this.facing = -1;
          if (this.y >= this.baseY) {
            this.y = this.baseY;
            this.state = 'patrol';
            this.t = 0;
          }
          break;
        }

        // ---------------- Phase 1: Patrol, SlagAnvil drops, Low Swoops ----
        case 'patrol': {
          this.ladleGlow = 0;
          this.x += this.dir * 1.45;
          if (this.x < this.x1 + 52) { this.x = this.x1 + 52; this.dir = 1; }
          else if (this.x > this.x2 - 52) { this.x = this.x2 - 52; this.dir = -1; }
          this.facing = this.dir;
          this.y = this.baseY + Math.sin(this.phaseT * 0.06) * 7;

          this.slagTimer++;
          if (this.slagTimer >= 130) {
            this.slagTimer = 0;
            this.state = 'telegraph_slag';
            this.t = 0;
            break;
          }
          if (this.t >= 200) {
            this.state = 'swoop';
            this.t = 0;
            this.swoopStartY = this.y;
          }
          break;
        }

        case 'telegraph_slag': {
          // Glow ladle for 24 frames, slowing horizontally inside safe central drop zone
          this.ladleGlow = 1;
          this.x = clamp(this.x + this.dir * 0.4, this.x1 + 78, this.x2 - 78);
          this.y += (this.baseY - this.y) * 0.12;
          if (this.t >= 24) {
            this.spawnSlagAnvil(this.x);
            this.ladleGlow = 0;
            this.patrolCount++;
            // Alternate between continuing patrol and launching a low crucible swoop
            if (this.patrolCount % 2 === 0) {
              this.state = 'swoop';
              this.swoopStartY = this.y;
            } else {
              this.state = 'patrol';
            }
            this.t = 0;
          }
          break;
        }

        case 'swoop': {
          // Periodic low crucible swoop down to floorY - 68 for ~70 frames
          this.ladleGlow = 0;
          const lowY = this.floorY - 68;
          const d1 = 28, d2 = d1 + 70, d3 = d2 + 28;
          if (this.t <= d1) {
            const k = this.t / d1;
            this.y = this.swoopStartY + (lowY - this.swoopStartY) * (1 - (1 - k) * (1 - k));
          } else if (this.t <= d2) {
            this.y = lowY + Math.sin((this.t - d1) * 0.14) * 2;
          } else if (this.t <= d3) {
            const k = (this.t - d2) / 28;
            this.y = lowY + (this.baseY - lowY) * (k * k);
          } else {
            this.y = this.baseY;
            this.state = 'patrol';
            this.t = 0;
            break;
          }
          if (this.t <= d2 && s && !s.dead) {
            this.x += clamp(s.x - this.x, -1.15, 1.15);
            if (Math.abs(s.x - this.x) > 8) this.facing = sgn(s.x - this.x);
          }
          this.x = clamp(this.x, this.x1 + 52, this.x2 - 52);
          break;
        }

        // ---------------- Phase 2: Magma Tide & Lava-Chain Pendulum -------
        case 'pendulum_tether': {
          const dur = 20;
          const k = clamp(this.t / dur, 0, 1);
          const ease = 1 - (1 - k) * (1 - k);
          this.chainExtend = ease;
          this.x = this.tetherStartX + (this.tetherTargetX - this.tetherStartX) * ease;
          this.y = this.tetherStartY + (this.tetherTargetY - this.tetherStartY) * ease;
          if (this.t >= dur) {
            this.chainExtend = 1;
            this.state = 'pendulum';
            this.t = 0;
          }
          break;
        }

        case 'pendulum': {
          this.chainExtend = 1;
          this.pendulumPhase += 0.036;
          this.pendulumAngle = Math.sin(this.pendulumPhase) * this.pendulumMaxAngle;
          this.x = this.anchorX + Math.sin(this.pendulumAngle) * this.pendulumLen;
          this.y = this.anchorY + Math.cos(this.pendulumAngle) * this.pendulumLen;
          this.facing = Math.cos(this.pendulumPhase) >= 0 ? 1 : -1;

          if (this.slagCooldown > 0) this.slagCooldown--;
          // Telegraph ladle glow as Crucible nears center when ready to drop an anvil
          const nearCenter = Math.abs(this.x - this.anchorX) < 42;
          this.anvils = this.anvils.filter((a) => !a.dead);
          const hasCoolAnvil = this.anvils.some((a) => a.state === 'cool');
          const readyToDrop = this.slagCooldown <= 0 && (!hasCoolAnvil || this.anvils.length < 2);
          this.ladleGlow = readyToDrop && Math.abs(this.x - this.anchorX) < 68 ? 1 : 0;

          if (readyToDrop && nearCenter) {
            this.spawnSlagAnvil(clamp(this.x, this.anchorX - 36, this.anchorX + 36));
            this.slagCooldown = 145;
            this.ladleGlow = 0;
          }
          break;
        }

        // ---------------- Phase 3: Core Meltdown & Volcanic Fissures ------
        case 'meltdown': {
          this.ladleGlow = 1;
          this.fig8U += 0.048;
          const tx = this.midX + Math.sin(this.fig8U) * this.fig8AmpX;
          const ty = this.fig8CenterY + Math.sin(this.fig8U * 2) * 23; // [floorY - 110 .. floorY - 64]
          if (this.t <= 18) {
            const k = this.t / 18;
            this.x = this.fig8StartX + (tx - this.fig8StartX) * k;
            this.y = this.fig8StartY + (ty - this.fig8StartY) * k;
          } else {
            this.x = tx;
            this.y = ty;
          }
          this.facing = Math.cos(this.fig8U) >= 0 ? 1 : -1;

          // Telegraph two waves of Volcanic Floor Fissures during the figure-8
          if (this.t === 24 || this.t === 96) {
            this.spawnFissurePair();
          }
          if (this.t >= 165) {
            this.state = 'vent';
            this.t = 0;
          }
          break;
        }

        case 'vent': {
          // 55-frame steam-venting hover right at floorY - 68 (dramatic, fair attack window!)
          this.ladleGlow = (this.t & 4) ? 1 : 0;
          const targetY = this.floorY - 68;
          const targetX = clamp(this.x, this.x1 + 60, this.x2 - 60);
          this.x += (targetX - this.x) * 0.1;
          this.y += (targetY - this.y) * 0.16;
          if ((this.t % 5) === 0) {
            G.shards(g, this.x - 24, this.y + 4, 2, STEAM_COLORS, { w: 4, h: 4, speed: 1.5, up: 1.8, vx: -1.2, g: -0.02 });
            G.shards(g, this.x + 24, this.y + 4, 2, STEAM_COLORS, { w: 4, h: 4, speed: 1.5, up: 1.8, vx: 1.2, g: -0.02 });
          }
          if (this.t >= 55) {
            this.state = 'meltdown';
            this.t = 0;
            this.fig8StartX = this.x;
            this.fig8StartY = this.y;
          }
          break;
        }

        // ---------------- Defeat & Escape Sequence ------------------------
        case 'defeated': {
          if ((this.t % 7) === 0) {
            g.add(new G.Objects.Explosion(
              g,
              this.x + (Math.random() - 0.5) * 56,
              this.y + (Math.random() - 0.3) * 48,
              'boss'
            ));
            g.sfx('explosion');
          }
          this.y += Math.sin(this.t * 0.5) * 0.5;
          if (this.t > 100) this.breakApart();
          return;
        }

        case 'escape': {
          if (this.y > this.escapeY) {
            this.y = Math.max(this.escapeY, this.y - 1.2);
            this.escaping = false;
          } else {
            this.x += 2.2;
            this.escaping = true;
          }
          if (this.x > this.x2 + 120) {
            this.destroy();
            g.bossDefeated();
            return;
          }
          return;
        }
      }

      // Magma tide update (rises in Phase 2, smoothly recedes in Phase 3)
      this.updateMagmaTide();

      // Player combat & orbiting shield collisions
      this.checkCombat();
    }

    checkCombat() {
      const g = this.game;
      if (this.state === 'defeated' || this.state === 'escape') return;

      const orbs = (this.shieldsActive && this.state !== 'enter') ? this.shieldPositions() : null;
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;
        // Vulnerable Crucible body hitbox: { w: 24, h: 22 } around (this.x, this.y + 4)
        if (overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, this.y + 4, 24, 22)) {
          if (p.canHurtEnemies) {
            if (this.flash === 0) this.hit(p);
          } else {
            p.takeDamage(this.x, g);
          }
        } else if (orbs && this.flash <= 20 && !p.protected) {
          for (let i = 0; i < orbs.length; i++) {
            const o = orbs[i];
            if (hitsPlayer(p, o.x, o.y, 6, 6)) {
              p.takeDamage(o.x, g, { fire: true });
              break;
            }
          }
        }
      }
    }

    hit(p) {
      const g = this.game;
      this.hp--;
      this.flash = this.flashFrames;
      g.sfx('bosshit');

      // Bounce player cleanly away (matching Eggmobile.hit)
      if (p) {
        const away = p.x < this.x ? -1 : 1;
        if (p.grounded) {
          p.gsp = away * Math.max(3, Math.abs(p.gsp));
        } else {
          p.ysp = p.ysp > 0 ? -p.ysp : Math.max(p.ysp, -2) - 1;
          p.xsp = away * Math.max(2, Math.abs(p.xsp));
        }
      }

      if (this.hp <= 0) {
        this.hp = 0;
        this.state = 'defeated';
        this.t = 0;
        this.flash = 0;
        this.ladleGlow = 0;
        this.shieldsActive = false;
        this.chainActive = false;
        this.chainExtend = 0;
        this.magmaHeight = 0;
        this.magmaTarget = 0;
        this.clearHazards(false);
        g.addScore(this.score, this.x, this.y - 24);
        g.bossExploding();
        return;
      }

      if (this.hp <= 2 && this.phase < 3) {
        this.enterPhase3();
      } else if (this.hp <= 5 && this.phase < 2) {
        this.enterPhase2();
      }
    }

    breakApart() {
      const g = this.game;
      const f = this.flip ? -1 : 1;
      // Clear any lingering anvils so the arena floor is clean for the Animal Capsule
      this.clearHazards(true);

      const pieces = [
        { sprite: 'crucible_hull_l', dx: -16, dy: 6, xsp: -1.8, ysp: -3.2, spin: -0.08 },
        { sprite: 'crucible_hull_r', dx: 16, dy: 6, xsp: 1.8, ysp: -3.4, spin: 0.08 },
        { sprite: 'crucible_ladle', dx: 0, dy: 24, xsp: 0.4, ysp: -1.8, spin: 0.05 },
        { sprite: 'crucible_vent', dx: -24, dy: 4, xsp: -2.1, ysp: -3.8, spin: -0.12 },
        { sprite: 'crucible_vent', dx: 24, dy: 4, xsp: 2.1, ysp: -3.6, spin: 0.12 },
        { sprite: 'crucible_chain', dx: -6, dy: -12, xsp: -1.0, ysp: -4.2, spin: -0.14 },
        { sprite: 'crucible_chain', dx: 8, dy: -10, xsp: 1.2, ysp: -4.0, spin: 0.14 },
      ];
      for (const d of pieces) {
        g.add(new G.Objects.Debris(
          g, d.sprite,
          this.x + d.dx * f, this.y + d.dy,
          d.xsp * f, d.ysp, d.spin * f, this.flip
        ));
      }
      for (let i = 0; i < 4; i++) {
        g.add(new G.Objects.Explosion(
          g,
          this.x + (Math.random() - 0.5) * 48,
          this.y + Math.random() * 40,
          'boss'
        ));
      }
      g.sfx('explosion');

      this.state = 'escape';
      this.t = 0;
      this.facing = 1;
      this.escaping = false;
      const camY = (g.cam && g.cam.y !== undefined) ? g.cam.y : this.ceilY;
      this.escapeY = Math.max(camY + 40, this.y - 40);
    }

    destroy() {
      this.clearHazards(true);
      super.destroy();
    }

    // -------------------------------------------------------------- render ---
    drawMagmaTide(ctx) {
      if (this.magmaHeight <= 0.5) return;
      const f = this.game.frame;
      const x1 = Math.round(this.magmaX1);
      const w = Math.round(this.magmaX2 - this.magmaX1);
      const topY = Math.round(this.floorY - this.magmaHeight);
      const bottomY = Math.round(this.floorY + 1);
      const h = Math.max(0, bottomY - topY);

      // Deep molten crimson body + mid glowing orange layer (clipped cleanly at floorY)
      if (h > 2) {
        ctx.fillStyle = '#900000';
        ctx.fillRect(x1, topY + 2, w, h - 2);
      }
      if (h > 1) {
        ctx.fillStyle = '#D82400';
        ctx.fillRect(x1, topY + 1, w, Math.min(8, h - 1));
      }

      // Animated pixel-stepped molten surface wave & bright yellow-gold crust
      for (let rx = 0; rx < w; rx += 4) {
        const wave = Math.round(Math.sin((rx * 0.08) + f * 0.14) * 1.5);
        const segW = Math.min(4, w - rx);
        const sy = Math.min(bottomY - 1, topY + wave);
        const crustH = Math.min(5, bottomY - sy);
        if (crustH > 0) {
          ctx.fillStyle = '#FC6C00';
          ctx.fillRect(x1 + rx, sy, segW, crustH);
          ctx.fillStyle = '#FCB400';
          ctx.fillRect(x1 + rx, sy, segW, Math.min(2, crustH));
        }
        if (((rx >> 2) + (f >> 2)) % 5 === 0) {
          ctx.fillStyle = '#FCFC48';
          ctx.fillRect(x1 + rx, sy - 1, Math.min(2, segW), Math.min(2, bottomY - (sy - 1)));
        }
      }

      // Bubbling magma blisters along the tide
      for (let i = 0; i < 6; i++) {
        const bx = x1 + 14 + ((i * 33 + Math.floor(f * 0.4)) % (w - 28));
        const pulse = (f + i * 19) % 36;
        if (pulse < 16) {
          const r = pulse < 8 ? 2 : 3;
          ctx.fillStyle = pulse > 11 ? '#FCFCFC' : '#FCFC48';
          ctx.fillRect(bx - (r >> 1), topY - (pulse < 12 ? 2 : 3), r, 2);
        }
      }

      // Glowing obsidian rim markers at edges of the safe floor islands
      ctx.fillStyle = '#48246C';
      ctx.fillRect(x1 - 2, this.floorY - 4, 3, 6);
      ctx.fillRect(x1 + w - 1, this.floorY - 4, 3, 6);
      ctx.fillStyle = '#FCB400';
      ctx.fillRect(x1 - 1, this.floorY - 3, 1, 3);
      ctx.fillRect(x1 + w, this.floorY - 3, 1, 3);
    }

    drawChain(ctx) {
      if (this.chainExtend <= 0.01) return;
      const sx = this.x, sy = this.y - 18;
      const ex = sx + (this.anchorX - sx) * this.chainExtend;
      const ey = sy + (this.anchorY - sy) * this.chainExtend;
      const dx = ex - sx, dy = ey - sy;
      const dist = Math.hypot(dx, dy);
      const steps = Math.max(2, Math.floor(dist / 10));

      // Ceiling gantry clamp
      G.blit(ctx, 'crucible_gantry', this.anchorX, this.anchorY);

      // Glowing molten inner cable + forged chain links
      ctx.save();
      ctx.strokeStyle = '#FC6C00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.round(sx), Math.round(sy));
      ctx.lineTo(Math.round(ex), Math.round(ey));
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i <= steps; i++) {
        const k = i / steps;
        G.blit(ctx, 'crucible_chain', sx + dx * k, sy + dy * k);
      }
    }

    draw(ctx) {
      // Draw rising Phase 2 Magma Tide first
      this.drawMagmaTide(ctx);

      const f = this.flip;
      const fl = this.flash > 0 ? '_flash' : '';

      if (this.state === 'escape') {
        // Thruster exhaust flame behind bare Egg Mobile
        if (!this.escaping || (this.game.frame & 1) === 0) {
          const jitter = this.escaping && (this.game.frame & 2) ? 2 : 0;
          G.blit(ctx, 'eggmobile_flame', this.x - 30 - jitter, this.y, { flip: true });
        }
        const shipSprite = (G.sprites && G.sprites.eggmobile) ? 'eggmobile' : 'eggmobile_cockpit';
        G.blit(ctx, shipSprite, this.x, this.y, { flip: true });
        G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: true });
        return;
      }

      if (this.state === 'defeated') {
        G.blit(ctx, 'crucible_ladle' + fl, this.x, this.y + 24, { flip: f });
        G.blit(ctx, 'crucible_hull_l' + fl, this.x - 16, this.y + 6, { flip: f });
        G.blit(ctx, 'crucible_hull_r' + fl, this.x + 16, this.y + 6, { flip: f });
        G.blit(ctx, 'eggmobile_cockpit', this.x, this.y, { flip: f });
        G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: f });
        return;
      }

      // Phase 2 glowing ceiling lava-chain tether (behind hull)
      this.drawChain(ctx);

      // Bottom slag-ladle (shudders & glows white-hot during slag drop telegraph)
      const ladleJitter = this.state === 'telegraph_slag' ? ((this.t & 2) ? 1 : -1) : 0;
      const ladleName = (this.ladleGlow ? 'crucible_ladle_glow' : 'crucible_ladle') + fl;
      G.blit(ctx, ladleName, this.x + ladleJitter, this.y + 24, { flip: f });

      // Side magma vents
      G.blit(ctx, 'crucible_vent' + fl, this.x - 27, this.y + 4, { flip: false });
      G.blit(ctx, 'crucible_vent' + fl, this.x + 27, this.y + 4, { flip: true });

      // Main armored Crucible furnace hull (glows hot during slag telegraph & Phase 3)
      const hotHull = this.ladleGlow > 0 || (this.phase === 3 && ((this.game.frame >> 2) & 1));
      G.blit(ctx, (hotHull ? 'crucible_hull_hot' : 'crucible_hull') + fl, this.x, this.y, { flip: f });

      // Authentic S3K Egg Mobile cockpit & animated Robotnik head
      G.blit(ctx, 'eggmobile_cockpit', this.x, this.y, { flip: f });
      G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: f });

      // Orbiting obsidian heat-shields (Phases 1 & 2)
      if (this.shieldsActive && this.shieldRadius > 2) {
        const orbs = this.shieldPositions();
        const sf = (this.game.frame >> 3) & 1;
        for (let i = 0; i < orbs.length; i++) {
          const o = orbs[i];
          // Subtle ember trail behind each orbiting shield
          const prevA = this.shieldAngle + i * Math.PI - 0.24;
          ctx.fillStyle = '#FC6C00';
          ctx.fillRect(
            Math.round(this.x + Math.cos(prevA) * this.shieldRadius - 1),
            Math.round(this.y + 6 + Math.sin(prevA) * this.shieldRadius - 1),
            2, 2
          );
          G.blit(ctx, 'crucible_shield' + sf, o.x, o.y);
        }
      }
    }
  }

  G.registerBoss('egg_crucible', EggCrucible);
  if (G.Objects) {
    G.Objects.EggCrucible = EggCrucible;
    G.Objects.SlagAnvil = SlagAnvil;
    G.Objects.LavaFissure = LavaFissure;
  }

  // =========================================================================
  // Act 2 Boss: Dr. Robotnik's "Egg Caldera" (Lava Reef Zone Act 2, 12 HP)
  //   Phase 1 (HP 12..9): Obsidian Mortar & Ground Slam (MagmaBomb + twin CalderaWave)
  //   Phase 2 (HP 8..5):  Ash Blackout (g.dimLights) + alternating floor lava surges +
  //                       low-altitude Inferno Charge Dashes leaving CalderaFlame trails
  //   Phase 3 (HP 4..1):  Supernova Meltdown — cracked caldera_hull_hot, spinning armor
  //                       debris, chained 3-4 column LavaFissures + fast figure-8 dive-slams
  // =========================================================================

  // ----------------------------------------------------------- CalderaWave ---
  class CalderaWave extends BaseObj {
    constructor(game, x, floorY, dir, boss, opts) {
      super(game, x, floorY);
      opts = opts || {};
      this.floorY = floorY;
      this.dir = dir >= 0 ? 1 : -1;
      this.speed = opts.speed !== undefined ? opts.speed : 2.7;
      this.life = opts.life !== undefined ? opts.life : 100;
      this.boss = boss || null;
      this.t = 0;
      this.always = true;
      this.z = 3;
    }

    extinguish() {
      if (this.dead) return;
      G.shards(this.game, this.x, this.floorY - 8, 5, SPARK_COLORS, {
        w: 14, h: 10, speed: 1.8, up: 2.0,
      });
      this.destroy();
    }

    update() {
      const g = this.game;
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        this.extinguish();
        return;
      }
      this.t++;
      this.x += this.dir * this.speed;
      if (--this.life <= 0) {
        this.extinguish();
        return;
      }
      if (this.boss && (this.x < this.boss.x1 + 10 || this.x > this.boss.x2 - 10)) {
        this.extinguish();
        return;
      }
      if ((this.t % 6) === 0) {
        G.shards(g, this.x - this.dir * 6, this.floorY - 5, 1, SPARK_COLORS, {
          w: 6, h: 4, speed: 0.8, up: 1.6, g: 0.08, size: 2,
        });
      }
      for (const p of this.players) {
        if (!p.protected && hitsPlayer(p, this.x, this.floorY - 8, 8, 7)) {
          if (p.takeDamage(this.x, g, { fire: true })) {
            g.sfx('lava');
            G.shards(g, p.x, this.floorY - 8, 6, SPARK_COLORS, { w: 12, h: 8, speed: 2.0, up: 2.4 });
          }
        }
      }
    }

    draw(ctx) {
      const f = (this.game.frame >> 2) & 1;
      G.blit(ctx, 'caldera_wave' + f, this.x, this.floorY, { flip: this.dir < 0 });
    }
  }

  // ---------------------------------------------------------- CalderaFlame ---
  class CalderaFlame extends BaseObj {
    constructor(game, x, floorY, boss, life) {
      super(game, x, floorY);
      this.floorY = floorY;
      this.boss = boss || null;
      this.life = life || 52;
      this.maxLife = this.life;
      this.t = 0;
      this.always = true;
      this.z = 2;
    }

    extinguish() {
      if (this.dead) return;
      G.shards(this.game, this.x, this.floorY - 12, 4, SPARK_COLORS, {
        w: 10, h: 12, speed: 1.2, up: 1.8, g: -0.02, size: 2,
      });
      this.destroy();
    }

    update() {
      const g = this.game;
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        this.extinguish();
        return;
      }
      this.t++;
      if (--this.life <= 0) {
        this.destroy();
        return;
      }
      if ((this.t % 12) === 0) {
        G.shards(g, this.x, this.floorY - 18, 1, SPARK_COLORS, {
          w: 8, h: 6, speed: 0.6, up: 1.5, g: -0.02, size: 2,
        });
      }
      if (this.t >= 5 && this.life > 6) {
        for (const p of this.players) {
          if (!p.protected && hitsPlayer(p, this.x, this.floorY - 12, 5, 11)) {
            if (p.takeDamage(this.x, g, { fire: true })) {
              g.sfx('lava');
              G.shards(g, p.x, p.y, 6, SPARK_COLORS, { w: 10, h: 10, speed: 1.8, up: 2.2 });
            }
          }
        }
      }
    }

    draw(ctx) {
      const f = (this.game.frame >> 2) & 1;
      const alpha = this.life < 10 ? this.life / 10 : (this.t < 4 ? (this.t + 1) / 5 : 1);
      const opts = alpha < 1 ? { alpha } : undefined;
      G.blit(ctx, 'caldera_flame' + f, this.x, this.floorY, opts);
    }
  }

  // ------------------------------------------------------------- MagmaBomb ---
  class MagmaBomb extends BaseObj {
    constructor(game, x, y, vx, vy, floorY, boss) {
      super(game, x, y);
      this.xsp = vx || 0;
      this.ysp = vy !== undefined ? vy : -3.6;
      this.floorY = floorY;
      this.boss = boss || null;
      this.t = 0;
      this.life = 210;
      this.always = true;
      this.z = 3;
    }

    neutralize() {
      if (this.dead) return;
      G.shards(this.game, this.x, this.y, 6, SPARK_COLORS, { w: 12, h: 12, speed: 1.8, up: 2.0 });
      this.destroy();
    }

    burst() {
      if (this.dead) return;
      const g = this.game;
      const b = this.boss;
      const bx = this.x;
      const by = this.floorY - 6;
      g.sfx('slam');
      G.shards(g, bx, by, 12, SPARK_COLORS, { w: 22, h: 10, speed: 2.6, up: 3.0 });

      if (b && !b.dead && b.state !== 'defeated' && b.state !== 'escape') {
        // Spawn bouncing fiery shrapnel (CinderBall if available, else fiery ember shards)
        if (G.Objects && G.Objects.CinderBall) {
          b.shrapnel = b.shrapnel.filter((c) => !c.dead);
          while (b.shrapnel.length > 2) b.shrapnel.shift().destroy();
          for (const dir of [-1, 1]) {
            const cb = new G.Objects.CinderBall(g, bx + dir * 6, by - 4, dir * 1.65, -3.2);
            b.shrapnel.push(cb);
            g.add(cb);
          }
        } else {
          G.shards(g, bx, by - 4, 10, SPARK_COLORS, { w: 20, h: 12, speed: 3.0, up: 3.6 });
        }
        // Compact local shockwave burst on mortar impact
        for (const dir of [-1, 1]) {
          const w = new CalderaWave(g, bx + dir * 8, this.floorY, dir, b, { speed: 2.2, life: 20 });
          b.waves.push(w);
          g.add(w);
        }
      }
      this.destroy();
    }

    update() {
      const g = this.game;
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        this.neutralize();
        return;
      }
      this.t++;
      if (--this.life <= 0) {
        this.neutralize();
        return;
      }
      this.ysp = Math.min(this.ysp + 0.15, 7.5);
      this.x += this.xsp;
      this.y += this.ysp;

      // Keep inside arena walls
      if (this.boss) {
        if (this.x < this.boss.x1 + 16) { this.x = this.boss.x1 + 16; this.xsp = Math.abs(this.xsp) * 0.7; }
        else if (this.x > this.boss.x2 - 16) { this.x = this.boss.x2 - 16; this.xsp = -Math.abs(this.xsp) * 0.7; }
      }

      if ((this.t % 5) === 0) {
        G.shards(g, this.x, this.y, 1, SPARK_COLORS, { w: 4, h: 4, speed: 0.5, up: 0.6, g: 0.04, size: 2 });
      }

      if (this.y >= this.floorY - 6) {
        this.y = this.floorY - 6;
        this.burst();
        return;
      }

      for (const p of this.players) {
        if (!p.protected && hitsPlayer(p, this.x, this.y, 7, 7)) {
          p.takeDamage(this.x, g, { fire: true });
          this.neutralize();
          return;
        }
      }
    }

    draw(ctx) {
      const f = (this.t >> 2) & 1;
      G.blit(ctx, 'caldera_bomb' + f, this.x, this.y, { angle: this.t * 0.14 });
    }
  }

  // ------------------------------------------------------------ EggCaldera ---
  class EggCaldera extends BaseBoss {
    constructor(game, arena, props) {
      super(game, arena, props || {});
      this.arena = arena;
      this.x1 = arena.x1;
      this.x2 = arena.x2;
      this.midX = (arena.x1 + arena.x2) * 0.5;
      this.floorY = arena.floorY;
      this.ceilY = arena.ceilY !== undefined ? arena.ceilY : arena.floorY - 224;

      // Start above ceiling on right side and drop smoothly into arena
      this.x = arena.x2 - 80;
      this.y = this.ceilY - 40;
      this.baseY = this.floorY - 100;

      // Explicitly override BaseBoss default HP (8) -> 12 HP harder Act 2 boss
      this.hp = (props && props.hp) || 12;
      this.maxHp = this.hp;
      this.flashFrames = 24;
      this.score = 3000;
      this.flash = 0;
      this.phase = 1;
      this.state = 'enter';
      this.t = 0;
      this.phaseT = 0;
      this.dir = -1;
      this.facing = -1;
      this.escaping = false;
      this.escapeY = this.baseY - 40;
      this.armorCracked = false;

      // Phase 1: Obsidian Mortar & Ground Slam state
      this.mortarTimer = 42;
      this.mortarShots = 0;
      this.cannonRecoil = 0;
      this.slamTargetX = this.midX;

      // Phase 2: Ash Blackout, alternating floor lava surges & Inferno Charge Dashes
      this.surgeSide = 0;       // -1 = left half, 1 = right half, 0 = none
      this.nextSurgeSide = 0;
      this.surgeWarn = 0;
      this.surgeHeight = 0;
      this.surgeTarget = 0;
      this.dashDir = -1;
      this.dashCount = 0;

      // Phase 3: Supernova Meltdown figure-8 & chained LavaFissure eruptions
      this.fig8U = 0;
      this.fig8StartX = this.x;
      this.fig8StartY = this.y;
      this.fig8AmpX = Math.max(48, Math.min(112, (this.x2 - this.x1) * 0.5 - 48));
      this.fig8CenterY = this.floorY - 84; // [floorY - 104 .. floorY - 64]

      // Active arena hazards owned by EggCaldera
      this.bombs = [];
      this.waves = [];
      this.flames = [];
      this.fissures = [];
      this.shrapnel = [];
    }

    get flip() { return this.facing > 0; }

    headSprite() {
      const R = G.Characters && G.Characters.robotnik;
      if (this.state === 'defeated' || this.state === 'escape') {
        return R && R.anims && G.anim ? G.anim.at(R.anims.defeated, 0) : 'robotnik_head_defeated';
      }
      if (this.flash > 0) {
        return R && R.anims && G.anim ? G.anim.at(R.anims.hurt, 0) : 'robotnik_head_hurt';
      }
      return R && R.anims && G.anim
        ? G.anim.at(R.anims.head, this.game.frame)
        : (((this.game.frame / 6) | 0) & 1 ? 'robotnik_head1' : 'robotnik_head0');
    }

    surgeBounds(side) {
      // Leave a 36px dry center island around midX so the arena LightSwitch stays reachable
      if (side < 0) return { x1: this.x1, x2: this.midX - 18 };
      if (side > 0) return { x1: this.midX + 18, x2: this.x2 };
      return null;
    }

    spawnMagmaBomb() {
      const g = this.game, s = g.sonic;
      this.bombs = this.bombs.filter((b) => !b.dead);
      while (this.bombs.length >= 2) this.bombs.shift().neutralize();

      const tx = s && !s.dead ? clamp(s.x + (s.xsp || 0) * 14, this.x1 + 36, this.x2 - 36) : this.midX;
      const mx = this.x + this.facing * 24;
      const my = this.y - 2;
      const flightFrames = 44;
      const vx = clamp((tx - mx) / flightFrames, -2.5, 2.5);
      const vy = -3.7;
      const bomb = new MagmaBomb(g, mx, my, vx, vy, this.floorY, this);
      this.bombs.push(bomb);
      g.add(bomb);
      this.cannonRecoil = 10;
      g.sfx('fireball');
      G.shards(g, mx, my, 6, SPARK_COLORS, { w: 8, h: 8, speed: 2.0, up: 1.5, vx: this.facing * 1.4 });
    }

    spawnShockwavePair(speed, life) {
      const g = this.game;
      this.waves = this.waves.filter((w) => !w.dead);
      for (const dir of [-1, 1]) {
        const w = new CalderaWave(g, this.x + dir * 14, this.floorY, dir, this, {
          speed: speed || 2.7,
          life: life || 105,
        });
        this.waves.push(w);
        g.add(w);
      }
    }

    spawnFlamePillar(x) {
      const g = this.game;
      this.flames = this.flames.filter((f) => !f.dead);
      while (this.flames.length >= 6) this.flames.shift().extinguish();
      const fx = clamp(x, this.x1 + 18, this.x2 - 18);
      const fl = new CalderaFlame(g, fx, this.floorY, this, 52);
      this.flames.push(fl);
      g.add(fl);
    }

    spawnFissureBarrage(count) {
      const g = this.game, s = g.sonic;
      this.fissures = this.fissures.filter((f) => !f.dead);
      while (this.fissures.length > 3) this.fissures.shift().extinguish();

      const n = clamp(count || 3, 3, 4);
      const lo = this.x1 + 32, hi = this.x2 - 32;
      const span = hi - lo;
      // Pick evenly spaced lanes with a jitter offset anchored near Sonic, preserving >= 56px safe gaps!
      const step = span / n;
      const jitter = s ? clamp(((s.x - lo) % step) - step * 0.5, -14, 14) : 0;
      const xs = [];
      for (let i = 0; i < n; i++) {
        const fx = clamp(lo + step * (i + 0.5) + jitter, lo, hi);
        if (xs.every((ox) => Math.abs(ox - fx) >= 56)) xs.push(fx);
      }
      for (const fx of xs) {
        const fis = new LavaFissure(g, fx, this.floorY, this);
        this.fissures.push(fis);
        g.add(fis);
      }
      g.sfx('quake');
    }

    clearHazards() {
      for (const b of this.bombs) if (!b.dead) b.neutralize();
      this.bombs.length = 0;
      for (const w of this.waves) if (!w.dead) w.extinguish();
      this.waves.length = 0;
      for (const fl of this.flames) if (!fl.dead) fl.extinguish();
      this.flames.length = 0;
      for (const fis of this.fissures) if (!fis.dead) fis.extinguish();
      this.fissures.length = 0;
      for (const sh of this.shrapnel) if (!sh.dead) sh.destroy();
      this.shrapnel.length = 0;
    }

    enterPhase2() {
      const g = this.game, s = g.sonic;
      this.phase = 2;
      this.state = 'blackout_prep';
      this.t = 0;
      this.dashCount = 0;

      // Volcanic ash blackout! Arena LightSwitch relights & banishes ghosts.
      if (g.dimLights) g.dimLights(40);
      g.sfx('quake');
      G.shards(g, this.x, this.y, 14, ['#242424', '#482448', '#FC6C00', '#FCB400'], {
        w: 56, h: 36, speed: 2.6, up: 2.2,
      });

      // Pick initial lava surge side and opposite dash launch wall
      const sonicLeft = !s || s.x < this.midX;
      this.surgeSide = sonicLeft ? -1 : 1;
      this.nextSurgeSide = this.surgeSide;
      this.surgeWarn = 38;
      this.surgeTarget = 16;
      this.dashDir = sonicLeft ? -1 : 1; // start on opposite edge, dash toward Sonic
      this.facing = this.dashDir;
    }

    enterPhase3() {
      const g = this.game;
      this.phase = 3;
      this.armorCracked = true;
      this.state = 'supernova_fig8';
      this.t = 0;
      this.surgeTarget = 0;
      this.surgeWarn = 0;
      this.nextSurgeSide = 0;

      // Crack & shed outer obsidian armor plates into spinning Debris
      const f = this.flip ? -1 : 1;
      g.add(new G.Objects.Debris(g, 'caldera_hull_l', this.x - 16 * f, this.y + 4, -2.2 * f, -3.4, -0.11 * f, this.flip));
      g.add(new G.Objects.Debris(g, 'caldera_hull_r', this.x + 16 * f, this.y + 4, 2.2 * f, -3.2, 0.11 * f, this.flip));
      g.add(new G.Objects.Explosion(g, this.x - 14, this.y + 4, 'boss'));
      g.add(new G.Objects.Explosion(g, this.x + 14, this.y + 4, 'boss'));
      G.shards(g, this.x, this.y + 6, 16, SPARK_COLORS.concat(CRYSTAL_COLORS), {
        w: 44, h: 32, speed: 3.0, up: 2.8,
      });
      g.sfx('explosion');
      g.sfx('quake');

      this.fig8StartX = this.x;
      this.fig8StartY = this.y;
      this.fig8U = Math.asin(clamp((this.x - this.midX) / this.fig8AmpX, -0.95, 0.95));
    }

    updateLavaSurge() {
      const g = this.game;
      if (this.state === 'defeated' || this.state === 'escape') {
        this.surgeHeight = 0;
        this.surgeTarget = 0;
        this.surgeWarn = 0;
        return;
      }

      // Transition to opposite half once previous surge finishes receding
      if (this.nextSurgeSide !== this.surgeSide) {
        if (this.surgeHeight > 0) {
          this.surgeHeight = Math.max(0, this.surgeHeight - 0.65);
        } else {
          this.surgeSide = this.nextSurgeSide;
          if (this.surgeSide !== 0) {
            this.surgeWarn = 36;
            this.surgeTarget = 16;
          }
        }
      } else if (this.surgeWarn > 0) {
        this.surgeWarn--;
        const b = this.surgeBounds(this.surgeSide);
        if (b && (this.surgeWarn % 8) === 0) {
          const rx = b.x1 + 12 + Math.random() * (b.x2 - b.x1 - 24);
          G.shards(g, rx, this.floorY - 2, 2, SPARK_COLORS, { w: 12, h: 4, speed: 0.9, up: 1.8, g: 0.06, size: 2 });
        }
      } else if (this.surgeHeight < this.surgeTarget) {
        this.surgeHeight = Math.min(this.surgeTarget, this.surgeHeight + 0.5);
      } else if (this.surgeHeight > this.surgeTarget) {
        this.surgeHeight = Math.max(this.surgeTarget, this.surgeHeight - 0.55);
      }

      if (this.surgeHeight < 5 || this.surgeSide === 0) return;
      const b = this.surgeBounds(this.surgeSide);
      if (!b) return;
      const topY = this.floorY - this.surgeHeight;

      if ((g.frame % 10) === 0) {
        const rx = b.x1 + 10 + Math.random() * (b.x2 - b.x1 - 20);
        G.shards(g, rx, topY, 1, SPARK_COLORS, { w: 4, h: 2, speed: 0.6, up: 1.6, g: 0.05, size: 2 });
      }

      for (const p of this.players) {
        if (!touchable(p) || p.protected) continue;
        if (p.x + 6 > b.x1 && p.x - 6 < b.x2 &&
            p.y + p.hr > topY + 2 && p.y - p.hr < this.floorY + 16) {
          if (p.takeDamage(p.x, g, { fire: true })) {
            g.sfx('lava');
            G.shards(g, p.x, topY, 6, SPARK_COLORS, { w: 12, h: 4, speed: 2.0, up: 2.8 });
          }
        }
      }
    }

    update() {
      const g = this.game, s = g.sonic;
      this.t++;
      this.phaseT++;
      if (this.flash > 0) this.flash--;
      if (this.cannonRecoil > 0) this.cannonRecoil--;

      switch (this.state) {
        case 'enter': {
          this.y = Math.min(this.baseY, this.y + 2.2);
          this.facing = -1;
          if (this.y >= this.baseY) {
            this.y = this.baseY;
            this.state = 'mortar_patrol';
            this.t = 0;
          }
          break;
        }

        // -------------- Phase 1: Obsidian Mortar & Ground Slam -------------
        case 'mortar_patrol': {
          this.x += this.dir * 1.95;
          if (this.x < this.x1 + 48) { this.x = this.x1 + 48; this.dir = 1; }
          else if (this.x > this.x2 - 48) { this.x = this.x2 - 48; this.dir = -1; }
          this.facing = (s && !s.dead && Math.abs(s.x - this.x) > 12) ? sgn(s.x - this.x) : this.dir;
          this.y = this.baseY + Math.sin(this.phaseT * 0.065) * 6; // [floorY-106 .. floorY-94]

          if (++this.mortarTimer >= 68) {
            this.mortarTimer = 0;
            this.mortarShots++;
            this.spawnMagmaBomb();
          }
          if (this.t >= 150 || this.mortarShots >= 2) {
            this.mortarShots = 0;
            this.state = 'slam_telegraph';
            this.t = 0;
            this.slamTargetX = clamp(s && !s.dead ? s.x : this.midX, this.x1 + 56, this.x2 - 56);
            g.sfx('quake');
          }
          break;
        }

        case 'slam_telegraph': {
          const tx = s && !s.dead ? clamp(s.x, this.x1 + 56, this.x2 - 56) : this.slamTargetX;
          this.x += clamp(tx - this.x, -2.0, 2.0);
          this.y += ((this.floorY - 110) - this.y) * 0.14;
          if ((this.t % 6) === 0) {
            G.shards(g, this.x, this.y + 32, 2, SPARK_COLORS, { w: 12, h: 6, speed: 1.4, up: 0.6, size: 2 });
          }
          if (this.t >= 26) {
            this.state = 'slam_dive';
            this.t = 0;
          }
          break;
        }

        case 'slam_dive': {
          this.y = Math.min(this.floorY - 38, this.y + 6.0);
          if (this.y >= this.floorY - 38) {
            this.y = this.floorY - 38;
            g.sfx('slam');
            g.sfx('quake');
            G.shards(g, this.x, this.floorY - 4, 14, SPARK_COLORS, { w: 36, h: 8, speed: 2.8, up: 3.4 });
            this.spawnShockwavePair(2.7, 105);
            this.state = 'slam_recover';
            this.t = 0;
          }
          break;
        }

        case 'slam_recover': {
          // Pull up to floorY - 76 and pause briefly for a crisp aerial counter-hit window
          const hoverY = this.floorY - 76;
          this.y += (hoverY - this.y) * 0.14;
          if ((this.t % 8) === 0) {
            G.shards(g, this.x - 22, this.y + 4, 1, STEAM_COLORS, { w: 4, h: 4, speed: 1.2, up: 1.6, vx: -1, g: -0.02 });
            G.shards(g, this.x + 22, this.y + 4, 1, STEAM_COLORS, { w: 4, h: 4, speed: 1.2, up: 1.6, vx: 1, g: -0.02 });
          }
          if (this.t >= 54) {
            this.state = 'mortar_patrol';
            this.t = 0;
            this.mortarTimer = 28;
          }
          break;
        }

        // -------------- Phase 2: Ash Blackout & Inferno Charge Dash --------
        case 'blackout_prep': {
          const startX = this.dashDir < 0 ? this.x2 - 46 : this.x1 + 46;
          this.x += clamp(startX - this.x, -3.2, 3.2);
          this.y += ((this.floorY - 84) - this.y) * 0.14;
          this.facing = this.dashDir;
          if (this.t >= 38 && Math.abs(this.x - startX) <= 4) {
            this.x = startX;
            this.state = 'dash_telegraph';
            this.t = 0;
            g.sfx('fireball');
          }
          break;
        }

        case 'dash_telegraph': {
          const dashY = this.floorY - 68;
          this.y += (dashY - this.y) * 0.18;
          this.facing = this.dashDir;
          if ((this.t % 4) === 0) {
            G.shards(g, this.x - this.dashDir * 28, this.y + 8, 2, SPARK_COLORS, {
              w: 6, h: 10, speed: 1.8, up: 0.6, vx: -this.dashDir * 2.0, size: 2,
            });
          }
          if (this.t >= 26) {
            this.y = dashY;
            this.state = 'inferno_dash';
            this.t = 0;
            g.sfx('dashrelease');
          }
          break;
        }

        case 'inferno_dash': {
          this.x += this.dashDir * 4.5;
          this.y = (this.floorY - 68) + Math.sin(this.t * 0.35) * 2;
          this.facing = this.dashDir;
          if ((this.t % 12) === 6) {
            this.spawnFlamePillar(this.x - this.dashDir * 14);
          }
          if ((this.t % 3) === 0) {
            G.shards(g, this.x - this.dashDir * 24, this.y + 10, 1, SPARK_COLORS, {
              w: 6, h: 8, speed: 1.4, up: 1.0, vx: -this.dashDir * 1.5, size: 2,
            });
          }
          const hitLeft = this.dashDir < 0 && this.x <= this.x1 + 46;
          const hitRight = this.dashDir > 0 && this.x >= this.x2 - 46;
          if (hitLeft || hitRight) {
            this.x = hitLeft ? this.x1 + 46 : this.x2 - 46;
            this.dashDir = -this.dashDir;
            this.facing = this.dashDir;
            this.dashCount++;
            // Alternate left/right lethal lava floor surge
            this.nextSurgeSide = this.surgeSide < 0 ? 1 : -1;
            this.state = 'dash_pause';
            this.t = 0;
          }
          break;
        }

        case 'dash_pause': {
          // Hover at floorY - 82 for a clean counter-attack window between dashes
          this.y += ((this.floorY - 82) - this.y) * 0.14;
          this.facing = this.dashDir;
          if (this.t === 22 && (this.dashCount % 2) === 1) {
            this.spawnMagmaBomb();
          }
          if (this.t >= 54) {
            this.state = 'dash_telegraph';
            this.t = 0;
            g.sfx('fireball');
          }
          break;
        }

        // -------------- Phase 3: Supernova Meltdown ------------------------
        case 'supernova_fig8': {
          this.fig8U += 0.06;
          const tx = this.midX + Math.sin(this.fig8U) * this.fig8AmpX;
          const ty = this.fig8CenterY + Math.sin(this.fig8U * 2) * 20; // [floorY - 104 .. floorY - 64]
          if (this.t <= 16) {
            const k = this.t / 16;
            this.x = this.fig8StartX + (tx - this.fig8StartX) * k;
            this.y = this.fig8StartY + (ty - this.fig8StartY) * k;
          } else {
            this.x = tx;
            this.y = ty;
          }
          this.facing = Math.cos(this.fig8U) >= 0 ? 1 : -1;

          if ((this.t % 9) === 0) {
            G.shards(g, this.x, this.y + 8, 2, SPARK_COLORS, { w: 28, h: 16, speed: 1.4, up: 1.4, size: 2 });
          }

          // Chained rapid LavaFissure eruptions (3 columns, then 4 columns with fair safe gaps)
          if (this.t === 18) this.spawnFissureBarrage(3);
          if (this.t === 78) this.spawnFissureBarrage(4);

          if (this.t >= 136) {
            this.state = 'supernova_slam_prep';
            this.t = 0;
            g.sfx('quake');
          }
          break;
        }

        case 'supernova_slam_prep': {
          const tx = s && !s.dead ? clamp(s.x, this.x1 + 56, this.x2 - 56) : this.midX;
          this.x += clamp(tx - this.x, -2.6, 2.6);
          this.y += ((this.floorY - 104) - this.y) * 0.18;
          if (this.t >= 20) {
            this.state = 'supernova_slam';
            this.t = 0;
          }
          break;
        }

        case 'supernova_slam': {
          this.y = Math.min(this.floorY - 38, this.y + 6.4);
          if (this.y >= this.floorY - 38) {
            this.y = this.floorY - 38;
            g.sfx('slam');
            g.sfx('quake');
            G.shards(g, this.x, this.floorY - 4, 16, SPARK_COLORS, { w: 40, h: 10, speed: 3.0, up: 3.6 });
            this.spawnShockwavePair(3.1, 100);
            if (G.Objects && G.Objects.CinderBall) {
              this.shrapnel = this.shrapnel.filter((c) => !c.dead);
              while (this.shrapnel.length > 2) this.shrapnel.shift().destroy();
              for (const dir of [-1, 1]) {
                const cb = new G.Objects.CinderBall(g, this.x + dir * 10, this.floorY - 12, dir * 1.9, -3.5);
                this.shrapnel.push(cb);
                g.add(cb);
              }
            }
            this.state = 'supernova_vent';
            this.t = 0;
          }
          break;
        }

        case 'supernova_vent': {
          // 46-frame superheated vent hover at floorY - 72 (clean counter-hit window!)
          const targetY = this.floorY - 72;
          this.x += (clamp(this.x, this.x1 + 58, this.x2 - 58) - this.x) * 0.1;
          this.y += (targetY - this.y) * 0.16;
          if ((this.t % 5) === 0) {
            G.shards(g, this.x - 26, this.y + 4, 2, STEAM_COLORS, { w: 4, h: 4, speed: 1.6, up: 1.8, vx: -1.3, g: -0.02 });
            G.shards(g, this.x + 26, this.y + 4, 2, STEAM_COLORS, { w: 4, h: 4, speed: 1.6, up: 1.8, vx: 1.3, g: -0.02 });
          }
          if (this.t >= 46) {
            this.state = 'supernova_fig8';
            this.t = 0;
            this.fig8StartX = this.x;
            this.fig8StartY = this.y;
          }
          break;
        }

        // -------------- Defeat & Escape Sequence ---------------------------
        case 'defeated': {
          if ((this.t % 7) === 0) {
            g.add(new G.Objects.Explosion(
              g,
              this.x + (Math.random() - 0.5) * 60,
              this.y + (Math.random() - 0.3) * 50,
              'boss'
            ));
            g.sfx('explosion');
          }
          this.y += Math.sin(this.t * 0.55) * 0.6;
          if (this.t > 100) this.breakApart();
          return;
        }

        case 'escape': {
          if (this.y > this.escapeY) {
            this.y = Math.max(this.escapeY, this.y - 1.3);
            this.escaping = false;
          } else {
            this.x += 2.4;
            this.escaping = true;
          }
          if (this.x > this.x2 + 120) {
            this.destroy();
            g.bossDefeated();
            return;
          }
          return;
        }
      }

      this.updateLavaSurge();
      this.checkCombat();
    }

    checkCombat() {
      const g = this.game;
      if (this.state === 'defeated' || this.state === 'escape') return;

      const drillDiving = this.state === 'slam_dive' || this.state === 'supernova_slam';
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;
        // Vulnerable armored Caldera body checked first: { w: 26, h: 22 } around (this.x, this.y + 4)
        if (overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, this.y + 4, 26, 22)) {
          if (p.canHurtEnemies) {
            if (this.flash === 0) this.hit(p);
          } else {
            p.takeDamage(this.x, g);
          }
        } else if (drillDiving && !p.protected && this.flash <= 14) {
          // Superheated magma drill tip below hull hurts during active slam dive
          if (hitsPlayer(p, this.x, this.y + 30, 8, 8)) {
            p.takeDamage(this.x, g);
          }
        }
      }
    }

    hit(p) {
      const g = this.game;
      this.hp--;
      this.flash = this.flashFrames;
      g.sfx('bosshit');

      if (p) {
        const away = p.x < this.x ? -1 : 1;
        if (p.grounded) {
          p.gsp = away * Math.max(3, Math.abs(p.gsp));
        } else {
          p.ysp = p.ysp > 0 ? -p.ysp : Math.max(p.ysp, -2) - 1;
          p.xsp = away * Math.max(2, Math.abs(p.xsp));
        }
      }

      if (this.hp <= 0) {
        this.hp = 0;
        this.state = 'defeated';
        this.t = 0;
        this.flash = 0;
        this.surgeHeight = 0;
        this.surgeTarget = 0;
        this.surgeWarn = 0;
        this.clearHazards();
        g.addScore(this.score, this.x, this.y - 24);
        g.bossExploding();
        return;
      }

      if (this.hp <= 4 && this.phase < 3) {
        this.enterPhase3();
      } else if (this.hp <= 8 && this.phase < 2) {
        this.enterPhase2();
      }
    }

    breakApart() {
      const g = this.game;
      const f = this.flip ? -1 : 1;
      this.clearHazards();

      const pieces = [
        { sprite: 'caldera_hull_l', dx: -17, dy: 6, xsp: -2.0, ysp: -3.4, spin: -0.09 },
        { sprite: 'caldera_hull_r', dx: 17, dy: 6, xsp: 2.0, ysp: -3.6, spin: 0.09 },
        { sprite: 'caldera_drill', dx: 0, dy: 28, xsp: 0.3, ysp: -1.6, spin: 0.06 },
        { sprite: 'caldera_cannon', dx: -24, dy: 0, xsp: -2.4, ysp: -3.8, spin: -0.13 },
        { sprite: 'caldera_cannon', dx: 24, dy: 0, xsp: 2.4, ysp: -3.6, spin: 0.13 },
      ];
      for (const d of pieces) {
        g.add(new G.Objects.Debris(
          g, d.sprite,
          this.x + d.dx * f, this.y + d.dy,
          d.xsp * f, d.ysp, d.spin * f, this.flip
        ));
      }
      for (let i = 0; i < 4; i++) {
        g.add(new G.Objects.Explosion(
          g,
          this.x + (Math.random() - 0.5) * 52,
          this.y + Math.random() * 42,
          'boss'
        ));
      }
      g.sfx('explosion');

      this.state = 'escape';
      this.t = 0;
      this.facing = 1;
      this.escaping = false;
      const camY = (g.cam && g.cam.y !== undefined) ? g.cam.y : this.ceilY;
      this.escapeY = Math.max(camY + 40, this.y - 40);
    }

    destroy() {
      this.clearHazards();
      super.destroy();
    }

    // -------------------------------------------------------------- render ---
    drawLavaSurge(ctx) {
      if (this.surgeSide === 0) return;
      const b = this.surgeBounds(this.surgeSide);
      if (!b) return;
      const f = this.game.frame;
      const x1 = Math.round(b.x1);
      const w = Math.round(b.x2 - b.x1);

      if (this.surgeWarn > 0 && this.surgeHeight <= 0.5) {
        // Bubbling floor crack telegraph along the warning half
        if ((f & 4) === 0) {
          ctx.fillStyle = '#FC6C00';
          ctx.fillRect(x1, this.floorY - 3, w, 3);
          ctx.fillStyle = '#FCFC48';
          ctx.fillRect(x1 + 4, this.floorY - 2, w - 8, 1);
        }
        return;
      }
      if (this.surgeHeight <= 0.5) return;

      const topY = Math.round(this.floorY - this.surgeHeight);
      const bottomY = Math.round(this.floorY + 1);
      const h = Math.max(0, bottomY - topY);

      if (h > 2) {
        ctx.fillStyle = '#6C0000';
        ctx.fillRect(x1, topY + 2, w, h - 2);
      }
      if (h > 1) {
        ctx.fillStyle = '#B42400';
        ctx.fillRect(x1, topY + 1, w, Math.min(8, h - 1));
      }
      for (let rx = 0; rx < w; rx += 4) {
        const wave = Math.round(Math.sin((rx * 0.09) + f * 0.18) * 1.5);
        const segW = Math.min(4, w - rx);
        const sy = Math.min(bottomY - 1, topY + wave);
        const crustH = Math.min(5, bottomY - sy);
        if (crustH > 0) {
          ctx.fillStyle = '#FC4800';
          ctx.fillRect(x1 + rx, sy, segW, crustH);
          ctx.fillStyle = '#FC9000';
          ctx.fillRect(x1 + rx, sy, segW, Math.min(2, crustH));
        }
        if (((rx >> 2) + (f >> 2)) % 4 === 0) {
          ctx.fillStyle = '#FCFC48';
          ctx.fillRect(x1 + rx, sy - 1, Math.min(2, segW), Math.min(2, bottomY - (sy - 1)));
        }
      }
    }

    draw(ctx) {
      this.drawLavaSurge(ctx);

      const f = this.flip;
      const fl = this.flash > 0 ? '_flash' : '';

      if (this.state === 'escape') {
        if (!this.escaping || (this.game.frame & 1) === 0) {
          const jitter = this.escaping && (this.game.frame & 2) ? 2 : 0;
          G.blit(ctx, 'eggmobile_flame', this.x - 30 - jitter, this.y, { flip: true });
        }
        const shipSprite = (G.sprites && G.sprites.eggmobile) ? 'eggmobile' : 'eggmobile_cockpit';
        G.blit(ctx, shipSprite, this.x, this.y, { flip: true });
        G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: true });
        return;
      }

      if (this.state === 'defeated') {
        G.blit(ctx, 'caldera_drill' + fl, this.x, this.y + 26, { flip: f });
        G.blit(ctx, 'caldera_hull_l' + fl, this.x - 17, this.y + 6, { flip: f });
        G.blit(ctx, 'caldera_hull_r' + fl, this.x + 17, this.y + 6, { flip: f });
        G.blit(ctx, 'eggmobile_cockpit', this.x, this.y, { flip: f });
        G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: f });
        return;
      }

      // Rear inferno thruster jet during Phase 2 dash telegraph / dash
      if (this.state === 'inferno_dash' || this.state === 'dash_telegraph') {
        const j = (this.game.frame & 2) ? 2 : 0;
        const backDir = -this.facing;
        G.blit(ctx, 'eggmobile_flame', this.x + backDir * (34 + j), this.y + 6, { flip: this.facing > 0 });
      }

      // Bottom seismic magma drill (vibrates during slam telegraph / dive)
      const drillShake = (this.state === 'slam_telegraph' || this.state === 'supernova_slam_prep')
        ? ((this.t & 1) ? 1 : -1) : 0;
      const drillFlip = ((this.state === 'slam_dive' || this.state === 'supernova_slam' || this.state === 'slam_telegraph')
        && ((this.game.frame >> 1) & 1)) ? !f : f;
      G.blit(ctx, 'caldera_drill' + fl, this.x + drillShake, this.y + 26, { flip: drillFlip });

      // Main armored obsidian Caldera hull (switches to cracked incandescent hull in Phase 3 or during dash)
      const hotHull = this.armorCracked || this.state === 'inferno_dash' || this.state === 'dash_telegraph';
      G.blit(ctx, (hotHull ? 'caldera_hull_hot' : 'caldera_hull') + fl, this.x, this.y, { flip: f });

      // Front magma mortar cannon (recoils smoothly on fire)
      const rec = Math.ceil(this.cannonRecoil * 0.4);
      const cannonX = this.x + this.facing * (24 - rec);
      G.blit(ctx, 'caldera_cannon' + fl, cannonX, this.y + 2, { flip: f });

      // Authentic S3K Egg Mobile cockpit & animated Robotnik head
      G.blit(ctx, 'eggmobile_cockpit', this.x, this.y, { flip: f });
      G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: f });
    }
  }

  G.registerBoss('egg_caldera', EggCaldera);
  if (G.Objects) {
    G.Objects.EggCaldera = EggCaldera;
    G.Objects.MagmaBomb = MagmaBomb;
    G.Objects.CalderaWave = CalderaWave;
    G.Objects.CalderaFlame = CalderaFlame;
  }
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
