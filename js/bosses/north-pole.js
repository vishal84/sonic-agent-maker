// bosses/north-pole.js — North Pole Zone multi-phase Egg-Santa Bosses:
//   1. egg_nutcracker (EggToyWrecker, Act 1, 8 HP, 2 phases):
//      - Phase 1 (HP 8..5): Sweeping Egg-Santa Toy-Box Wrecker with swinging spiked Giant Bauble
//        pendulum + alternating standable BossGift stepping blocks & ticking gift bursts.
//      - Phase 2 (HP 4..1): Pendulum detaches, lowers into figure-8 swoops with CandyBoomerang
//        tosses & clear low recovery hover windows.
//   2. egg_sleigh (EggSantaSleigh, Act 2, 10 HP, 3 phases):
//      - Phase 1 (HP 10..7): Twin-runner Crimson Egg Sleigh pulled by Mecha-Rudolph; sweeping
//        strafe + telegraphed Rudolph red-nose frost volleys + standable BossGift stepping blocks.
//      - Phase 2 (HP 6..4): Low Reindeer Dash across the arena (front antlers hazardous, rear
//        Egg-Santa cockpit vulnerable from above!) + high ornament barrage.
//      - Phase 3 (HP 3..1): Mecha-Rudolph detaches into debris; Egg-Santa overdrive fires pairs
//        of telegraphed ChimneyBeam frost-tinsel pillars followed by low steam-venting hover.
// 100% DOM-free simulation (sprites live in js/sprites/north-pole.js + characters/robotnik.js).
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

  const FESTIVE_SPARKS = ['#FF4848', '#FFDA24', '#24DA48', '#FFFFFF'];
  const FROST_SPARKS = ['#DAFFFF', '#B6DAFF', '#6DB6FF', '#FFFFFF'];

  function headSpriteFor(boss) {
    const R = G.Characters && G.Characters.robotnik;
    if (!R || !R.anims) return 'robotnik_head0';
    if (boss.state === 'defeated' || boss.state === 'escape') return G.anim.at(R.anims.defeated, 0);
    if (boss.flash > 0) return G.anim.at(R.anims.hurt, 0);
    return G.anim.at(R.anims.head, boss.game.frame);
  }

  // ------------------------------------------------------------- BossGift --
  // Dropped by Egg-Santa bosses.
  //   kind === 'safe': lands on floorY -> becomes a solid 28x24 one-way stepping block (220f)
  //                    so Sonic can jump higher to bop Egg-Santa cleanly!
  //   kind === 'tick': lands -> flashes 40f telegraph -> pops into a brief close snow-spark burst.
  class BossGift extends BaseObj {
    constructor(game, x, y, floorY, kind, boss) {
      super(game, x, y);
      this.floorY = floorY;
      this.kind = kind === 'tick' ? 'tick' : 'safe';
      this.boss = boss || null;
      this.state = 'fall';
      this.t = 0;
      this.ysp = 1.2;
      this.always = true;
      this.z = 0;
    }

    neutralize() {
      if (this.dead) return;
      if (G.shards) G.shards(this.game, this.x, Math.min(this.y, this.floorY) - 10, 6, FESTIVE_SPARKS, { speed: 1.8, up: 2.0, size: 2 });
      this.destroy();
    }

    update() {
      const g = this.game;
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        if (this.kind === 'tick' || this.state === 'fall') {
          this.neutralize();
          return;
        }
      }

      this.t++;
      if (this.state === 'fall') {
        this.ysp = Math.min(this.ysp + 0.22, 6.5);
        this.y += this.ysp;
        if (this.y >= this.floorY) {
          this.y = this.floorY;
          this.ysp = 0;
          this.state = this.kind === 'safe' ? 'stand' : 'tick';
          this.t = 0;
          g.sfx('thud');
          if (this.kind === 'safe') {
            this.solid(this.x - 14, this.floorY - 24, 28, 24, true);
          }
          if (G.shards) G.shards(g, this.x, this.floorY - 4, 5, FROST_SPARKS, { speed: 1.4, up: 1.6, size: 2 });
        }
        return;
      }

      if (this.state === 'stand') {
        if (this.t >= 220) {
          this.neutralize();
        }
        return;
      }

      // state === 'tick': 40f telegraph -> pop burst
      if (this.t >= 40) {
        g.sfx('giftpop');
        if (G.shards) G.shards(g, this.x, this.floorY - 12, 10, FESTIVE_SPARKS, { speed: 2.6, up: 3.0, size: 2 });
        for (const p of this.players) {
          if (!p.protected && hitsPlayer(p, this.x, this.floorY - 14, 18, 16)) {
            p.takeDamage(this.x, g);
          }
        }
        this.destroy();
      }
    }

    draw(ctx) {
      if (this.kind === 'safe') {
        if (this.state === 'stand' && this.t > 185 && (this.game.frame & 2)) return;
        G.blit(ctx, 'boss_gift_safe', this.x, this.y);
      } else {
        const f = (this.game.frame >> 2) & 1;
        G.blit(ctx, 'boss_gift_tick' + f, this.x, this.y);
      }
    }
  }

  // -------------------------------------------------------- CandyBoomerang --
  // Spinning peppermint candy-cane thrown by Act 1 EggToyWrecker in Phase 2.
  class CandyBoomerang extends BaseObj {
    constructor(game, x, y, dir, boss) {
      super(game, x, y);
      this.dir = dir || -1;
      this.xsp = this.dir * 3.8;
      this.ysp = 0.8;
      this.boss = boss || null;
      this.t = 0;
      this.life = 135;
      this.always = true;
      this.z = 3;
    }

    update() {
      const g = this.game;
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        this.destroy();
        return;
      }
      this.t++;
      if (--this.life <= 0) { this.destroy(); return; }
      this.xsp -= this.dir * 0.068;
      this.ysp = Math.sin(this.t * 0.09) * 0.9;
      this.x += this.xsp;
      this.y += this.ysp;

      for (const p of this.players) {
        if (!p.protected && hitsPlayer(p, this.x, this.y, 7, 7)) {
          p.takeDamage(this.x, g);
          this.destroy();
          return;
        }
      }
    }

    draw(ctx) {
      G.blit(ctx, 'candy_boomerang' + ((this.t >> 2) & 1), this.x, this.y);
    }
  }

  // ---------------------------------------------------------- BossFrostOrb --
  // Narrow frost-spark orb fired by Mecha-Rudolph in Act 2 Boss Phase 1.
  class BossFrostOrb extends BaseObj {
    constructor(game, x, y, vx, vy, boss) {
      super(game, x, y);
      this.xsp = vx;
      this.ysp = vy;
      this.boss = boss || null;
      this.t = 0;
      this.life = 140;
      this.always = true;
      this.z = 3;
    }

    update() {
      const g = this.game;
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        this.destroy();
        return;
      }
      this.t++;
      if (--this.life <= 0) { this.destroy(); return; }
      this.x += this.xsp;
      this.y += this.ysp;
      if (this.boss && this.y > this.boss.arena.floorY + 12) {
        if (G.shards) G.shards(g, this.x, this.boss.arena.floorY - 2, 4, FROST_SPARKS, { speed: 1.5, up: 1.6, size: 2 });
        this.destroy();
        return;
      }
      for (const p of this.players) {
        if (!p.protected && hitsPlayer(p, this.x, this.y, 5, 5)) {
          p.takeDamage(this.x, g);
          this.destroy();
          return;
        }
      }
    }

    draw(ctx) {
      G.blit(ctx, 'frost_spark' + ((this.t >> 2) & 1), this.x, this.y);
    }
  }

  // ----------------------------------------------------------- ChimneyBeam --
  // Act 2 Boss Phase 3 vertical frost-tinsel pillar:
  //   'telegraph' (48f): harmless floor rune warning
  //   'erupt'     (32f): narrow 14px active frost-tinsel column
  class ChimneyBeam extends BaseObj {
    constructor(game, x, floorY, boss) {
      super(game, x, floorY);
      this.floorY = floorY;
      this.boss = boss || null;
      this.state = 'telegraph';
      this.t = 0;
      this.maxHeight = 136;
      this.curHeight = 0;
      this.always = true;
      this.z = 2;
    }

    update() {
      const g = this.game;
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        this.destroy();
        return;
      }
      this.t++;
      if (this.state === 'telegraph') {
        if ((this.t % 10) === 0 && G.shards) {
          G.shards(g, this.x, this.floorY - 4, 2, FROST_SPARKS, { speed: 0.9, up: 2.0, size: 2 });
        }
        if (this.t >= 48) {
          this.state = 'erupt';
          this.t = 0;
          this.curHeight = 20;
          g.sfx('beam');
        }
        return;
      }

      if (this.t <= 6) this.curHeight = this.maxHeight * (this.t / 6);
      else if (this.t <= 24) this.curHeight = this.maxHeight;
      else if (this.t < 32) this.curHeight = this.maxHeight * (1 - (this.t - 24) / 8);
      else { this.destroy(); return; }

      if (this.curHeight >= 12) {
        const hh = this.curHeight * 0.5;
        const cy = this.floorY - hh;
        for (const p of this.players) {
          if (!p.protected && hitsPlayer(p, this.x, cy, 6, hh)) {
            p.takeDamage(this.x, g);
          }
        }
      }
    }

    draw(ctx) {
      const f = (this.game.frame >> 2) & 1;
      G.blit(ctx, 'chimney_warn' + f, this.x, this.floorY);
      if (this.state === 'erupt' && this.curHeight > 4) {
        const h = Math.round(this.curHeight);
        const topY = Math.round(this.floorY - h);
        ctx.save();
        ctx.beginPath();
        ctx.rect(Math.round(this.x - 10), topY, 20, h);
        ctx.clip();
        for (let y = this.floorY; y > topY - 32; y -= 30) {
          G.blit(ctx, 'chimney_beam' + ((f + (Math.round(y) & 1)) & 1), this.x, y);
        }
        ctx.restore();
      }
    }
  }

  // =========================================================================
  // 1. ACT 1 BOSS — EggToyWrecker ("Egg-Santa's Toy-Box Wrecker", 8 HP)
  // =========================================================================
  class EggToyWrecker extends BaseBoss {
    constructor(game, arena, props) {
      super(game, arena, props || {});
      this.arena = arena;
      this.midX = (arena.x1 + arena.x2) * 0.5;
      this.baseY = arena.floorY - 104;
      this.hp = 8;
      this.phase = 1;
      this.state = 'enter'; // 'enter' | 'p1_sweep' | 'p2_swoop' | 'p2_hover' | 'defeated' | 'escape'
      this.t = 0;
      this.flash = 0;
      this.dir = -1;
      this.facing = -1;
      this.pendulumActive = true;
      this.pendAngle = 0;
      this.baubleX = this.x;
      this.baubleY = this.y + 42;
      this.giftCounter = 0;
      this.escapeY = arena.floorY - 156;
    }

    get flip() { return this.facing > 0; }

    _syncPendulum() {
      const len = 44;
      this.pendAngle = Math.sin(this.game.frame * 0.065) * 0.85;
      this.baubleX = this.x + Math.sin(this.pendAngle) * len;
      this.baubleY = this.y + 16 + Math.cos(this.pendAngle) * len;
    }

    takeHit(p) {
      const g = this.game;
      this.hp--;
      this.flash = 32;
      g.sfx('bosshit');
      if (p && !p.grounded) {
        p.ysp = -Math.max(4, Math.abs(p.ysp) || 5);
        p.xsp = (p.x < this.x ? -2.2 : 2.2);
      }
      if (this.hp <= 4 && this.phase === 1) {
        this.phase = 2;
        if (this.pendulumActive) {
          this.pendulumActive = false;
          if (G.Objects.Debris) {
            g.add(new G.Objects.Debris(g, 'giant_bauble0', this.baubleX, this.baubleY, this.dir * 2.2, -3.5, 0.14));
          }
          g.sfx('shatter');
        }
        this.state = 'p2_swoop';
        this.t = 0;
      }
      if (this.hp <= 0) {
        this.hp = 0;
        this.state = 'defeated';
        this.t = 0;
        this.pendulumActive = false;
        g.addScore(1000, this.x, this.y - 24);
        g.bossExploding();
      }
    }

    breakApart() {
      const g = this.game;
      if (G.Objects.Debris) {
        g.add(new G.Objects.Debris(g, 'wrecker_hull', this.x, this.y + 8, -1.4, -3.2, -0.05));
        g.add(new G.Objects.Debris(g, 'egg_santa_hat', this.x, this.y - 24, 1.6, -4.4, 0.09));
      }
      if (G.shards) G.shards(g, this.x, this.y, 16, FESTIVE_SPARKS, { w: 48, h: 36, speed: 3.2, up: 3.2 });
      g.sfx('explosion');
      this.state = 'escape';
      this.t = 0;
      this.facing = 1;
    }

    update() {
      const g = this.game, A = this.arena, s = g.sonic;
      this.t++;
      if (this.flash > 0) this.flash--;

      switch (this.state) {
        case 'enter':
          this.y = Math.min(this.baseY, this.y + 1.6);
          if (this.y >= this.baseY) { this.state = 'p1_sweep'; this.t = 0; }
          break;

        case 'p1_sweep':
          this.x += this.dir * 1.45;
          if (this.x < A.x1 + 52) this.dir = 1;
          else if (this.x > A.x2 - 52) this.dir = -1;
          this.facing = this.dir;
          // Gentle bob dipping within standard jump height so both players & bot can connect
          this.y = (A.floorY - 98) + Math.sin(this.t * 0.045) * 18;
          if (this.t > 0 && (this.t % 110) === 0) {
            const kind = (this.giftCounter++ % 2 === 0) ? 'safe' : 'tick';
            g.add(new BossGift(g, clamp(this.x, A.x1 + 44, A.x2 - 44), this.y + 18, A.floorY, kind, this));
            g.sfx('jingle');
          }
          break;

        case 'p2_swoop': {
          const ang = this.t * 0.04;
          const targetX = this.midX + Math.sin(ang) * 96;
          this.facing = targetX >= this.x ? 1 : -1;
          this.x = targetX;
          this.y = (A.floorY - 88) + Math.sin(ang * 2) * 14;
          if (this.t === 45 || this.t === 130) {
            const throwDir = s ? (s.x < this.x ? -1 : 1) : this.facing;
            g.add(new CandyBoomerang(g, this.x + throwDir * 16, this.y + 4, throwDir, this));
            g.sfx('sleighbell');
          }
          if (this.t >= 180) { this.state = 'p2_hover'; this.t = 0; }
          break;
        }

        case 'p2_hover':
          // Low recovery window for crisp counter-attacks
          this.y += ((A.floorY - 76) - this.y) * 0.08;
          if (s) {
            this.x += clamp(s.x - this.x, -0.7, 0.7);
            this.x = clamp(this.x, A.x1 + 56, A.x2 - 56);
            if (Math.abs(s.x - this.x) > 8) this.facing = sgn(s.x - this.x);
          }
          if (this.t >= 70) { this.state = 'p2_swoop'; this.t = 0; }
          break;

        case 'defeated':
          if (this.t % 7 === 0) {
            g.add(new G.Objects.Explosion(g, this.x + (Math.random() - 0.5) * 54, this.y + (Math.random() - 0.3) * 44, 'boss'));
            g.sfx('explosion');
          }
          this.y += Math.sin(this.t * 0.5) * 0.5;
          if (this.t > 100) this.breakApart();
          break;

        case 'escape':
          if (this.y > this.escapeY) this.y -= 1.2;
          else this.x += 2.6;
          if (this.x > A.x2 + 120) {
            this.destroy();
            g.bossDefeated();
          }
          return;
      }

      if (this.pendulumActive) this._syncPendulum();
      if (this.state === 'defeated' || this.state === 'escape') return;

      // Player combat: vulnerable cockpit/hull + hazard swinging bauble
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;
        if (overlap(p.x, p.y, p.wr + pad, p.hr + pad, this.x, this.y, 26, 22)) {
          if (p.canHurtEnemies) {
            if (this.flash === 0) this.takeHit(p);
            else if (!p.grounded && p.ysp > 0) p.ysp = -Math.max(4, p.ysp);
          } else if (!p.protected) {
            p.takeDamage(this.x, g);
          }
          continue;
        }
        if (this.pendulumActive && !p.protected && hitsPlayer(p, this.baubleX, this.baubleY, 10, 10)) {
          p.takeDamage(this.baubleX, g);
        }
      }
    }

    draw(ctx) {
      const fl = this.flash > 0 ? '_flash' : '';
      const flip = this.flip;
      if (this.state === 'escape') {
        G.blit(ctx, headSpriteFor(this), this.x, this.y - 26, { flip });
        G.blit(ctx, 'eggmobile', this.x, this.y, { flip });
        G.blit(ctx, 'eggmobile_flame', this.x + (flip ? -30 : 30), this.y, { flip });
        return;
      }
      // Golden tinsel pendulum chain + spiked giant bauble
      if (this.pendulumActive) {
        ctx.save();
        ctx.strokeStyle = '#FFDA24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(Math.round(this.x), Math.round(this.y + 16));
        ctx.lineTo(Math.round(this.baubleX), Math.round(this.baubleY));
        ctx.stroke();
        ctx.restore();
        G.blit(ctx, 'giant_bauble' + ((this.game.frame >> 2) & 1), this.baubleX, this.baubleY);
      }
      // Shared Egg Mobile + Robotnik head + festive Egg-Santa overlays + Toy-Box Wrecker hull
      G.blit(ctx, headSpriteFor(this), this.x, this.y - 26, { flip });
      G.blit(ctx, 'egg_santa_beard' + fl, this.x, this.y - 20, { flip });
      G.blit(ctx, 'egg_santa_hat' + fl, this.x, this.y - 31, { flip });
      G.blit(ctx, 'eggmobile_cockpit', this.x, this.y, { flip });
      G.blit(ctx, 'wrecker_hull' + fl, this.x, this.y + 4, { flip });
    }
  }

  // =========================================================================
  // 2. ACT 2 BOSS — EggSantaSleigh ("Egg-Santa's Mecha-Reindeer Sleigh", 10 HP)
  // =========================================================================
  class EggSantaSleigh extends BaseBoss {
    constructor(game, arena, props) {
      super(game, arena, props || {});
      this.arena = arena;
      this.midX = (arena.x1 + arena.x2) * 0.5;
      this.baseY = arena.floorY - 102;
      this.hp = 10;
      this.phase = 1;
      this.state = 'enter'; // 'enter' | 'p1_swoop' | 'p2_prep' | 'p2_dash' | 'p2_rise' | 'p3_beams' | 'p3_hover' | 'defeated' | 'escape'
      this.t = 0;
      this.flash = 0;
      this.dir = -1;
      this.facing = -1;
      this.rudolphAttached = true;
      this.rudolphAlert = false;
      this.rudolphX = this.x - 48;
      this.rudolphY = this.y + 4;
      this.escapeY = arena.floorY - 160;
      this.dashSide = 1; // 1 = start right dash left, -1 = start left dash right
    }

    get flip() { return this.facing > 0; }

    _syncRudolph() {
      const lead = this.facing * 48;
      this.rudolphX = this.x + lead;
      this.rudolphY = this.y + 4 + Math.sin(this.game.frame * 0.14) * 3;
    }

    takeHit(p) {
      const g = this.game;
      this.hp--;
      this.flash = 32;
      g.sfx('bosshit');
      if (p && !p.grounded) {
        p.ysp = -Math.max(4.2, Math.abs(p.ysp) || 5);
        p.xsp = (p.x < this.x ? -2.2 : 2.2);
      }
      if (this.hp <= 6 && this.phase === 1) {
        this.phase = 2;
        this.state = 'p2_prep';
        this.t = 0;
        this.dashSide = this.x >= this.midX ? 1 : -1;
      } else if (this.hp <= 3 && this.phase === 2) {
        this.phase = 3;
        if (this.rudolphAttached) {
          this.rudolphAttached = false;
          this.rudolphAlert = false;
          if (G.Objects.Debris) {
            g.add(new G.Objects.Debris(g, 'mecha_rudolph0', this.rudolphX, this.rudolphY, this.facing * 2.5, -4.0, 0.1));
          }
          g.sfx('explosion');
        }
        this.state = 'p3_beams';
        this.t = 0;
      }
      if (this.hp <= 0) {
        this.hp = 0;
        this.state = 'defeated';
        this.t = 0;
        this.rudolphAttached = false;
        this.rudolphAlert = false;
        g.addScore(1000, this.x, this.y - 24);
        g.bossExploding();
      }
    }

    breakApart() {
      const g = this.game;
      if (G.Objects.Debris) {
        g.add(new G.Objects.Debris(g, 'egg_sleigh_hull', this.x, this.y + 6, -1.6, -3.0, -0.05));
        g.add(new G.Objects.Debris(g, 'egg_santa_hat', this.x, this.y - 24, 1.8, -4.6, 0.11));
      }
      if (G.shards) G.shards(g, this.x, this.y, 20, FESTIVE_SPARKS, { w: 56, h: 36, speed: 3.4, up: 3.4 });
      g.sfx('explosion');
      this.state = 'escape';
      this.t = 0;
      this.facing = 1;
    }

    update() {
      const g = this.game, A = this.arena, s = g.sonic;
      this.t++;
      if (this.flash > 0) this.flash--;
      this.rudolphAlert = false;

      switch (this.state) {
        case 'enter':
          this.y = Math.min(this.baseY, this.y + 1.6);
          if (this.y >= this.baseY) { this.state = 'p1_swoop'; this.t = 0; }
          break;

        case 'p1_swoop':
          this.x += this.dir * 1.6;
          if (this.x < A.x1 + 64) this.dir = 1;
          else if (this.x > A.x2 - 64) this.dir = -1;
          this.facing = this.dir;
          this.y = (A.floorY - 96) + Math.sin(this.t * 0.05) * 18;
          // Rudolph red-nose frost volley telegraph & fire
          if ((this.t % 120) >= 84 && (this.t % 120) < 120) this.rudolphAlert = true;
          if (this.t > 0 && (this.t % 120) === 0) {
            const rx = this.rudolphX + this.facing * 16;
            const ry = this.rudolphY - 2;
            g.add(new BossFrostOrb(g, rx, ry, this.facing * 2.6, 0.7, this));
            g.add(new BossFrostOrb(g, rx, ry, this.facing * 2.0, 1.5, this));
            g.sfx('sleighbell');
          }
          if (this.t > 0 && (this.t % 140) === 70) {
            g.add(new BossGift(g, clamp(this.x, A.x1 + 48, A.x2 - 48), this.y + 18, A.floorY, 'safe', this));
            g.sfx('jingle');
          }
          break;

        case 'p2_prep': {
          // Move to arena side & stamp hooves before low Reindeer Dash
          const targetX = this.dashSide > 0 ? A.x2 - 60 : A.x1 + 60;
          const targetY = A.floorY - 48;
          this.x += clamp(targetX - this.x, -2.8, 2.8);
          this.y += clamp(targetY - this.y, -2.2, 2.2);
          this.facing = -this.dashSide;
          this.rudolphAlert = (this.t >= 16);
          if (this.t === 16) g.sfx('sleighbell');
          if (this.t >= 48) { this.state = 'p2_dash'; this.t = 0; }
          break;
        }

        case 'p2_dash':
          this.rudolphAlert = true;
          this.facing = -this.dashSide;
          this.x += this.facing * 3.4;
          this.y = A.floorY - 48 + Math.sin(this.t * 0.25) * 2;
          if ((this.dashSide > 0 && this.x <= A.x1 + 56) || (this.dashSide < 0 && this.x >= A.x2 - 56) || this.t >= 95) {
            this.dashSide = -this.dashSide;
            this.state = 'p2_rise';
            this.t = 0;
          }
          break;

        case 'p2_rise':
          // Brief recovery float mid-arena dropping a helpful gift & pausing in jump range
          this.y += ((A.floorY - 82) - this.y) * 0.08;
          this.x += clamp(this.midX - this.x, -1.6, 1.6);
          if (s && Math.abs(s.x - this.x) > 8) this.facing = sgn(s.x - this.x);
          if (this.t === 24) {
            g.add(new BossGift(g, clamp(this.x, A.x1 + 48, A.x2 - 48), this.y + 18, A.floorY, 'safe', this));
          }
          if (this.t >= 85) { this.state = 'p2_prep'; this.t = 0; }
          break;

        case 'p3_beams':
          // High-energy overdrive sweep + pair of widely spaced telegraphed ChimneyBeam pillars
          this.x = this.midX + Math.sin(this.t * 0.065) * 96;
          this.y = (A.floorY - 94) + Math.cos(this.t * 0.1) * 10;
          this.facing = Math.cos(this.t * 0.065) >= 0 ? 1 : -1;
          if (this.t === 18) {
            const p1 = A.x1 + 72 + ((this.game.frame & 32) ? 28 : 0);
            const p2 = A.x2 - 72 - ((this.game.frame & 32) ? 28 : 0);
            g.add(new ChimneyBeam(g, p1, A.floorY, this));
            g.add(new ChimneyBeam(g, p2, A.floorY, this));
            g.sfx('sleighbell');
          }
          if (this.t >= 115) { this.state = 'p3_hover'; this.t = 0; }
          break;

        case 'p3_hover':
          // Low steam-venting hover window for finishing blows
          this.y += ((A.floorY - 74) - this.y) * 0.09;
          if (s) {
            this.x += clamp(s.x - this.x, -0.85, 0.85);
            this.x = clamp(this.x, A.x1 + 52, A.x2 - 52);
            if (Math.abs(s.x - this.x) > 8) this.facing = sgn(s.x - this.x);
          }
          if ((this.t % 12) === 0 && G.shards) {
            G.shards(g, this.x, this.y - 24, 2, FROST_SPARKS, { speed: 0.9, up: 1.8, g: -0.02, size: 2 });
          }
          if (this.t >= 75) { this.state = 'p3_beams'; this.t = 0; }
          break;

        case 'defeated':
          if (this.t % 7 === 0) {
            g.add(new G.Objects.Explosion(g, this.x + (Math.random() - 0.5) * 60, this.y + (Math.random() - 0.3) * 44, 'boss'));
            g.sfx('explosion');
          }
          this.y += Math.sin(this.t * 0.5) * 0.5;
          if (this.t > 100) this.breakApart();
          break;

        case 'escape':
          if (this.y > this.escapeY) this.y -= 1.2;
          else this.x += 2.8;
          if (this.x > A.x2 + 120) {
            this.destroy();
            g.bossDefeated();
          }
          return;
      }

      if (this.rudolphAttached) this._syncRudolph();
      if (this.state === 'defeated' || this.state === 'escape') return;

      // Combat checks: Egg-Santa cockpit/sleigh hull is vulnerable; Mecha-Rudolph front antlers hurt during dash
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;
        if (overlap(p.x, p.y, p.wr + pad, p.hr + pad, this.x, this.y, 28, 22)) {
          if (p.canHurtEnemies) {
            if (this.flash === 0) this.takeHit(p);
            else if (!p.grounded && p.ysp > 0) p.ysp = -Math.max(4, p.ysp);
          } else if (!p.protected) {
            p.takeDamage(this.x, g);
          }
          continue;
        }
        if (this.rudolphAttached && !p.protected) {
          const antX = this.rudolphX + this.facing * 14;
          const antY = this.rudolphY - 4;
          if (this.state === 'p2_dash' && hitsPlayer(p, antX, antY, 10, 10)) {
            p.takeDamage(antX, g);
          } else if (!p.canHurtEnemies && hitsPlayer(p, this.rudolphX, this.rudolphY, 14, 10)) {
            p.takeDamage(this.rudolphX, g);
          }
        }
      }
    }

    draw(ctx) {
      const fl = this.flash > 0 ? '_flash' : '';
      const flip = this.flip;
      if (this.state === 'escape') {
        G.blit(ctx, headSpriteFor(this), this.x, this.y - 26, { flip });
        G.blit(ctx, 'eggmobile', this.x, this.y, { flip });
        G.blit(ctx, 'eggmobile_flame', this.x + (flip ? -30 : 30), this.y, { flip });
        return;
      }
      // Golden glowing reins & Mecha-Rudolph lead unit
      if (this.rudolphAttached) {
        ctx.save();
        ctx.strokeStyle = this.rudolphAlert ? '#FFFF91' : '#FFDA24';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(Math.round(this.x + this.facing * 20), Math.round(this.y + 2));
        ctx.lineTo(Math.round(this.rudolphX - this.facing * 8), Math.round(this.rudolphY + 2));
        ctx.stroke();
        ctx.restore();
        let rSp = 'mecha_rudolph' + ((this.game.frame >> 2) & 1);
        if (this.flash > 0) rSp = 'mecha_rudolph_flash';
        else if (this.rudolphAlert) rSp = 'mecha_rudolph_alert';
        G.blit(ctx, rSp, this.rudolphX, this.rudolphY, { flip });
      }
      // Egg-Santa Sleigh + Robotnik head + Santa hat & beard
      G.blit(ctx, headSpriteFor(this), this.x, this.y - 24, { flip });
      G.blit(ctx, 'egg_santa_beard' + fl, this.x, this.y - 18, { flip });
      G.blit(ctx, 'egg_santa_hat' + fl, this.x, this.y - 29, { flip });
      G.blit(ctx, 'eggmobile_cockpit', this.x, this.y + 2, { flip });
      G.blit(ctx, 'egg_sleigh_hull' + fl, this.x, this.y + 6, { flip });
    }
  }

  // ------------------------------------------------------------- registry --
  G.registerBoss('egg_nutcracker', EggToyWrecker);
  G.registerBoss('egg_sleigh', EggSantaSleigh);

  if (G.Objects) {
    G.Objects.EggToyWrecker = EggToyWrecker;
    G.Objects.EggSantaSleigh = EggSantaSleigh;
    G.Objects.BossGift = BossGift;
    G.Objects.CandyBoomerang = CandyBoomerang;
    G.Objects.BossFrostOrb = BossFrostOrb;
    G.Objects.ChimneyBeam = ChimneyBeam;
  }
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
