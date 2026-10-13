// objects.js — rings, monitors, springs, spikes, Ice Cap badniks (Penguinator, Star Pointer),
// icicles, star posts, moving platforms, breakable ice, and Robotnik's Ice Cap end-boss machine
// (art + tunables in js/characters/robotnik.js).
// Objects update BEFORE the players each frame (so moving platforms can carry them).
(function (G) {
  'use strict';
  const TAU = Math.PI * 2;
  const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  // Overlap of two boxes given centres and half extents.
  const overlap = (ax, ay, aw, ah, bx, by, bw, bh) => Math.abs(ax - bx) < aw + bw && Math.abs(ay - by) < ah + bh;
  // Is the player a valid target for touching things (alive, has physics, not in hurt knock-back)?
  const touchable = (p) => !p.dead && !p.noPhysics && !p.hurt;
  // Player body box: 8px wide half extent, (hr - 3) tall half extent, like the classic object hitbox.
  const hitsPlayer = (p, x, y, hw, hh) => touchable(p) && overlap(p.x, p.y, 8, p.hr - 3, x, y, hw, hh);

  // ------------------------------------------------------------------ blit --
  // Draw a sprite from the bank by name with its hotspot at (x, y) (world or screen coords).
  G.blit = function (ctx, name, x, y, opts) {
    const s = G.sprites[name];
    if (!s) return;
    const sp = opts && opts.flip ? s.flip : s;
    x = Math.round(x); y = Math.round(y);
    if (opts && (opts.angle || opts.alpha !== undefined)) {
      ctx.save();
      if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
      ctx.translate(x, y);
      if (opts.angle) ctx.rotate(opts.angle);
      ctx.drawImage(sp.img, -sp.ax, -sp.ay);
      ctx.restore();
    } else ctx.drawImage(sp.img, x - sp.ax, y - sp.ay);
  };

  // ------------------------------------------------------------------ base --
  class Obj {
    constructor(game, x, y) {
      this.game = game; this.x = x; this.y = y; this.dead = false;
      this.always = false;       // update even when far off-camera
      this.z = 0;                // draw order (higher = in front)
      this.dyn = null;
    }
    get level() { return this.game.level; }
    get players() { return this.game.players; }
    update() {}
    draw() {}
    destroy() { this.dead = true; if (this.dyn) { this.level.removeDyn(this.dyn); this.dyn = null; } }
    solid(x, y, w, h, platform) { this.dyn = this.level.addDyn(this, { platform }); this.dyn.set(x, y, w, h); return this.dyn; }
  }

  // ------------------------------------------------------------- particles --
  G.shards = function (game, x, y, n, colors, opts) {
    opts = opts || {};
    for (let i = 0; i < n; i++) {
      const a = (opts.a0 !== undefined ? opts.a0 : 0) + Math.random() * (opts.spread || TAU);
      const sp = (opts.speed || 2) * (0.4 + Math.random());
      game.particles.push({
        x: x + (Math.random() - 0.5) * (opts.w || 8), y: y + (Math.random() - 0.5) * (opts.h || 8),
        xsp: Math.cos(a) * sp + (opts.vx || 0), ysp: Math.sin(a) * sp - (opts.up || 1.5), g: opts.g !== undefined ? opts.g : 0.15,
        life: 30 + Math.random() * 30, col: colors[i % colors.length], sz: 1 + Math.floor(Math.random() * (opts.size || 3)),
      });
    }
  };
  const ICE_COLORS = ['#a0e8ff', '#48a0f0', '#f8f8f8', '#2050c0'];

  // ------------------------------------------------------------------ ring --
  class Ring extends Obj {
    update() {
      for (const p of this.players) if (hitsPlayer(p, this.x, this.y, 6, 6)) { this.collect(); return; }
    }
    collect() {
      this.dead = true; this.game.collectRing(1);
      this.game.add(new Sparkle(this.game, this.x, this.y));
    }
    draw(ctx) { G.blit(ctx, 'ring' + ((this.game.frame >> 3) & 3), this.x, this.y); }
  }

  class LostRing extends Obj {
    constructor(game, x, y, xsp, ysp, layer) {
      super(game, x, y); this.xsp = xsp; this.ysp = ysp; this.layer = layer || 1; this.life = 256; this.always = true; this.z = 2;
    }
    update() {
      this.life--;
      if (this.life <= 0 || this.y > this.level.height) { this.dead = true; return; }
      this.ysp += 0.09375;
      this.x += this.xsp; this.y += this.ysp;
      const L = this.level;
      if (this.ysp > 0) {
        const h = L.raycast(this.x, this.y - 6, 0, 1, 6 + this.ysp + 1, this.layer, {});
        if (h && h.t <= 6 + this.ysp + 1) { this.y = h.y - 6; this.ysp = -this.ysp * 0.75; this.xsp *= 0.9; }
      }
      if (this.xsp !== 0) {
        const d = sgn(this.xsp);
        const h = L.raycast(this.x, this.y, d, 0, 6 + Math.abs(this.xsp), this.layer, { noPlatform: true });
        if (h) { this.x = h.x - d * 6; this.xsp = -this.xsp * 0.75; }
      }
      if (this.life < 192) for (const p of this.players) if (hitsPlayer(p, this.x, this.y, 6, 6)) { this.collect(); return; }
    }
    collect() { this.dead = true; this.game.collectRing(1); this.game.add(new Sparkle(this.game, this.x, this.y)); }
    draw(ctx) {
      if (this.life < 60 && (this.game.frame & 1)) return;
      G.blit(ctx, 'ring' + ((this.game.frame >> 1) & 3), this.x, this.y);
    }
  }

  class Sparkle extends Obj {
    constructor(game, x, y) { super(game, x, y); this.t = 0; this.always = true; this.z = 3; }
    update() { if (++this.t >= 16) this.dead = true; }
    draw(ctx) { G.blit(ctx, 'sparkle' + Math.min(3, this.t >> 2), this.x, this.y); }
  }

  // --------------------------------------------------------------- monitor --
  class Monitor extends Obj {
    constructor(game, x, y, item) {
      super(game, x, y); this.item = item || 'ring'; this.broken = false; this.t = 0; this.rec = {}; this.breaker = null; this.applied = false;
      this.solid(x - 14, y - 32, 28, 32);
    }
    // Rolling into a monitor from the side smashes straight through it without stopping/uncurling.
    onPush(p) {
      if (this.broken) return true;
      if (p.canHurtEnemies || p.rolling || p.ball) { this.smash(p); return true; }
      return false;
    }
    // Jumping into the bottom of a monitor smashes it.
    onBump(p) {
      if (this.broken) return;
      if (p.canHurtEnemies || p.ball || p.jumping) { this.smash(p); p.ysp = 1.5; }
    }
    // Called from Player.land(): a ball landing on top smashes the monitor and rebounds.
    onLand(p, wasBall, prevYsp) {
      if (this.broken) return;
      const r = this.rec[p.kind];
      if (wasBall || p.canHurtEnemies || (r && r.ball)) {
        const rebound = Math.max(3, prevYsp || (r && r.ysp) || 3);
        this.smash(p);
        p.grounded = false; p.groundObj = null; p.jumping = true; p.setBall(true); p.ysp = -rebound;
      }
    }
    update() {
      if (this.broken) { if (++this.t >= 16 && !this.applied) this.apply(); return; }
      for (const p of this.players) {
        this.rec[p.kind] = { ysp: p.ysp, ball: p.ball };
        if (!touchable(p) || !p.canHurtEnemies) continue;
        if (p.grounded && p.groundObj === this) continue;
        const pad = p.attackPad || 0;
        if (overlap(p.x, p.y, p.wr + 6 + pad, p.hr + 4 + pad, this.x, this.y - 16, 14, 16)) {
          this.smash(p);
          if (!p.grounded && p.ysp > 0 && p.y < this.y - 16) p.ysp = -p.ysp;
          return;
        }
      }
    }
    smash(p) {
      if (this.broken) return;
      this.broken = true; this.t = 0; this.breaker = p; this.always = true;
      if (this.dyn) { this.level.removeDyn(this.dyn); this.dyn = null; }
      this.game.sfx('monitor');
      this.game.add(new Explosion(this.game, this.x, this.y - 16));
      if (this.item !== 'ring') this.apply();
    }
    apply() {
      if (this.applied) return;
      this.applied = true;
      // Always award monitor items to the player character (Sonic) even if CPU Tails broke it.
      const g = this.game, p = g.sonic || this.breaker;
      switch (this.item) {
        case 'ring': g.collectRing(10); break;
        case 'shield': p.shield = 'basic'; g.sfx('shield'); break;
        case 'shoes': {
          p.speedShoes = 1200;
          const dir = sgn(p.gsp || p.xsp) || p.facing || 1;
          if (p.grounded && Math.abs(p.gsp) < 9.5) p.gsp = 9.5 * dir;
          else if (!p.grounded && Math.abs(p.xsp) < 8) p.xsp = 8 * dir;
          g.sfx('shoes');
          break;
        }
        case '1up': g.lives++; g.sfx('1up'); break;
        case 'invinc': p.invincible = Math.max(p.invincible, 1200); break;
      }
    }
    draw(ctx) {
      if (!this.broken) {
        const name = (this.game.frame & 31) === 31 ? 'monitor_static' : 'monitor_' + this.item;
        G.blit(ctx, name, this.x, this.y);
        return;
      }
      G.blit(ctx, 'monitor_broken', this.x, this.y);
      if (this.t < 36) {
        const yy = Math.round(this.y - 21 - Math.min(24, this.t));
        G.blit(ctx, 'monitor_icon_' + this.item, this.x, yy);
      }
    }
  }

  // ---------------------------------------------------------------- spring --
  class Spring extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y); this.color = (props && props.color) || 'yellow'; this.power = this.color === 'red' ? 16 : 10; this.anim = 0;
      this.solid(x - 14, y - 8, 28, 8);
    }
    onLand(p) { this.launch(p); }
    update() {
      if (this.anim > 0) this.anim--;
      for (const p of this.players) if (p.grounded && p.groundObj === this && !p.dead) this.launch(p);
    }
    launch(p) { p.springUp(this.y - 8, this.power); this.anim = 10; this.game.sfx('spring'); }
    draw(ctx) { G.blit(ctx, 'spring_' + this.color + (this.anim > 0 ? '_up' : ''), this.x, this.y); }
  }

  // ---------------------------------------------------------------- spikes --
  class Spikes extends Obj {
    constructor(game, x, y) { super(game, x, y); this.solid(x - 16, y - 16, 32, 16); }
    onLand(p) { p.takeDamage(this.x, this.game); }
    update() { for (const p of this.players) if (p.grounded && p.groundObj === this) p.takeDamage(this.x, this.game); }
    draw(ctx) { G.blit(ctx, 'spikes', this.x, this.y); }
  }

  // ---------------------------------------------------------------- icicle --
  class Icicle extends Obj {
    constructor(game, x, y) { super(game, x, y); this.state = 'idle'; this.t = 0; this.ysp = 0; this.h = 24; }
    update() {
      const g = this.game;
      if (this.state === 'idle') {
        for (const p of this.players) if (touchable(p) && Math.abs(p.x - this.x) < 24 && p.y > this.y && p.y < this.y + 240) { this.state = 'shake'; this.t = 0; break; }
      } else if (this.state === 'shake') {
        if (++this.t > 20) { this.state = 'fall'; this.ysp = 0; }
      } else {
        this.ysp = Math.min(this.ysp + 0.21875, 10);
        const hit = this.level.raycast(this.x, this.y + this.h - 1, 0, 1, this.ysp + 1, 1, {});
        if (hit) { this.shatter(); return; }
        this.y += this.ysp;
        if (this.y > this.level.height) { this.dead = true; return; }
        for (const p of this.players) if (hitsPlayer(p, this.x, this.y + this.h / 2, 4, this.h / 2)) p.takeDamage(this.x, g);
      }
    }
    shatter() { this.dead = true; this.game.sfx('shatter'); G.shards(this.game, this.x, this.y + this.h, 6, ICE_COLORS, { up: 2 }); }
    draw(ctx) {
      const off = this.state === 'shake' ? (((this.t >> 1) & 1) ? 1 : -1) : 0;
      G.blit(ctx, 'icicle', this.x + off, this.y);
    }
  }

  // ------------------------------------------------------------ star post ---
  class Checkpoint extends Obj {
    constructor(game, x, y, props) { super(game, x, y); this.on = !!(props && props.on); this.t = this.on ? 64 : 0; this.id = props && props.id; }
    update() {
      if (!this.on) {
        for (const p of this.players) if (touchable(p) && Math.abs(p.x - this.x) < 10 && p.y > this.y - 64 && p.y < this.y + 4) { this.activate(); break; }
      } else if (this.t < 64) this.t++;
    }
    activate() { this.on = true; this.t = 0; this.game.setCheckpoint(this); this.game.sfx('checkpoint'); }
    draw(ctx) {
      const n = !this.on ? 'checkpoint_off' : this.t < 64 ? 'checkpoint_spin' + ((this.t >> 1) & 7) : 'checkpoint_on';
      G.blit(ctx, n, this.x, this.y);
    }
  }


  class MovingPlatform extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y); props = props || {};
      this.x0 = x; this.y0 = y; this.w = props.w || 64; this.amp = props.amp || 96; this.period = props.period || 240; this.axis = props.axis || 'y';
      this.always = true; this.z = -1;
      this.solid(x - this.w / 2, y, this.w, 8, true);
      this.update();
    }
    update() {
      const ph = TAU * ((this.game.frame % this.period) / this.period);
      const nx = this.axis === 'x' ? this.x0 + Math.sin(ph) * this.amp : this.x0;
      const ny = this.axis === 'y' ? this.y0 + Math.sin(ph) * this.amp : this.y0;
      const dx = nx - this.x, dy = ny - this.y;
      this.x = nx; this.y = ny; this.dyn.set(nx - this.w / 2, ny, this.w, 8);
      for (const p of this.players) if (p.grounded && p.groundObj === this) { p.x += dx; p.y += dy; }
    }
    draw(ctx) { G.blit(ctx, 'platform', this.x, this.y + 4); }
  }

  // --------------------------------------------------------- breakable ice --
  class IceWall extends Obj {
    constructor(game, x, y) { super(game, x, y); this.solid(x - 16, y - 64, 32, 64); }
    onPush(p) {
      if (this.dead) return true;
      if (p.boarding || Math.abs(p.gsp) >= 3 || Math.abs(p.xsp) >= 3 || p.canHurtEnemies) { this.shatter(p); return true; }
      return false;
    }
    shatter(p) {
      this.destroy(); this.game.sfx('shatter'); this.game.addScore(10);
      G.shards(this.game, this.x, this.y - 32, 24, ICE_COLORS, { w: 24, h: 56, speed: 3, up: 3, vx: sgn(p.gsp || p.xsp) * 1.5 });
      if (p.boarding) { p.endBoarding(); this.game.add(new Debris(this.game, 'snowboard', p.x, p.y + 10, p.facing * 3, -5, 0.3)); }
    }
    draw(ctx) { G.blit(ctx, 'iceblock', this.x, this.y - 16); G.blit(ctx, 'iceblock', this.x, this.y - 48); }
  }

  class IceBlock extends Obj {
    constructor(game, x, y) { super(game, x, y); this.life = 360; this.solid(x - 16, y - 32, 32, 32); this.always = true; this.z = 1; }
    update() {
      if (--this.life <= 0) { this.melt(); return; }
      for (const p of this.players) {
        if (!touchable(p) || !p.canHurtEnemies) continue;
        if (overlap(p.x, p.y, p.wr + 6, p.hr + 4, this.x, this.y - 16, 16, 16)) {
          this.melt(); this.game.sfx('shatter');
          if (!p.grounded && p.ysp > 0) p.ysp = -Math.min(p.ysp, 4);
          return;
        }
      }
    }
    melt() { this.destroy(); G.shards(this.game, this.x, this.y - 16, 10, ICE_COLORS, { w: 28, h: 28 }); }
    draw(ctx) {
      if (this.life < 60 && (this.game.frame & 2)) return;
      G.blit(ctx, 'iceblock', this.x, this.y - 16);
    }
  }

  class Debris extends Obj {
    constructor(game, sprite, x, y, xsp, ysp, spin, flip) { super(game, x, y); this.sprite = sprite; this.xsp = xsp; this.ysp = ysp; this.spin = spin; this.flip = !!flip; this.a = 0; this.life = 90; this.always = true; this.z = 2; }
    update() { this.x += this.xsp; this.y += this.ysp; this.ysp += 0.21875; this.a += this.spin; if (--this.life <= 0) this.dead = true; }
    draw(ctx) { G.blit(ctx, this.sprite, this.x, this.y, { angle: this.a, flip: this.flip }); }
  }

  // ------------------------------------------------------------- explosion --
  class Explosion extends Obj {
    constructor(game, x, y) { super(game, x, y); this.t = 0; this.always = true; this.z = 4; }
    update() { if (++this.t >= 20) this.dead = true; }
    draw(ctx) { G.blit(ctx, 'explosion' + Math.min(3, this.t >> 2), this.x, this.y); }
  }

  class Animal extends Obj {
    constructor(game, x, y, dir, kind) {
      super(game, x, y);
      this.xsp = (dir || (Math.random() < 0.5 ? -1 : 1)) * (0.8 + Math.random() * 0.8);
      this.ysp = -4; this.life = 420; this.always = true; this.z = 2;
      this.kind = kind || (Math.random() < 0.5 ? 'animal' : 'seal');
    }
    update() {
      this.ysp += 0.21875; this.x += this.xsp; this.y += this.ysp;
      if (this.ysp > 0) {
        const h = this.level.raycast(this.x, this.y - 8, 0, 1, 8 + this.ysp + 1, 1, {});
        if (h && h.t <= 8 + this.ysp + 1) { this.y = h.y; this.ysp = -3.5; }
      }
      if (--this.life <= 0 || this.y > this.level.height) this.dead = true;
    }
    draw(ctx) { G.blit(ctx, this.kind + (this.ysp < 0 ? 0 : 1), this.x, this.y, { flip: this.xsp < 0 }); }
  }

  // ------------------------------------------------------------------ boss --

  class Capsule extends Obj {
    constructor(game, x, floorY) {
      super(game, x, floorY - 260); this.floorY = floorY; this.state = 'fall'; this.t = 0; this.always = true; this.z = 1; this.animals = 0;
      this.solid(x - 28, this.y - 64, 56, 64);
    }
    onLand(p) { if (this.state === 'idle' && Math.abs(p.x - this.x) < 24) this.open(); }
    update() {
      const g = this.game;
      if (this.state === 'fall') {
        this.y += 4;
        if (this.y >= this.floorY) { this.y = this.floorY; this.state = 'idle'; g.sfx('thud'); }
        this.dyn.set(this.x - 28, this.y - 64, 56, 64);
        return;
      }
      if (this.state === 'idle') {
        for (const p of this.players) if (p.grounded && p.groundObj === this && Math.abs(p.x - this.x) < 24) { this.open(); break; }
        return;
      }
      this.t++;
      if (this.t % 12 === 0 && this.animals < 8) {
        this.animals++;
        const kind = this.animals % 2 ? 'animal' : 'seal';
        g.add(new Animal(g, this.x + (Math.random() - 0.5) * 24, this.y - 28, this.animals % 2 ? 1 : -1, kind));
      }
      if (this.t === 200) g.levelClear();
    }
    open() {
      this.state = 'open'; this.t = 0; this.game.sfx('capsule'); this.game.addScore(100);
      this.game.add(new Explosion(this.game, this.x, this.y - 60));
      this.game.add(new Debris(this.game, 'capsule_door0', this.x - 16, this.y - 44, -2.5, -4, -0.2));
      this.game.add(new Debris(this.game, 'capsule_door1', this.x + 16, this.y - 44, 2.5, -4, 0.2));
      G.shards(this.game, this.x, this.y - 56, 10, ['#f8d840', '#f8f8f8'], { up: 3 });
    }
    draw(ctx) { G.blit(ctx, this.state === 'open' ? 'capsule_open' : 'capsule', this.x, this.y); }
  }

  class ChaosEmerald extends Obj {
    constructor(game, x, y, index) {
      super(game, x, y); this.index = (index || 0) % 7; this.y0 = y; this.t = 0; this.always = true; this.z = 2;
    }
    update() {
      this.t++;
      this.y = this.y0 + Math.sin(this.t * 0.08) * 3;
      for (const p of this.players) {
        if (hitsPlayer(p, this.x, this.y, 8, 8)) {
          this.dead = true;
          this.game.emeralds = Math.min(7, (this.game.emeralds || 0) + 1);
          this.game.addScore(1000);
          this.game.sfx('emerald');
          this.game.add(new Sparkle(this.game, this.x, this.y));
          return;
        }
      }
    }
    draw(ctx) { G.blit(ctx, 'emerald' + this.index, this.x, this.y); }
  }

  // ------------------------------------------------------------- registries --
  G.CustomObjects = G.CustomObjects || {};
  G.Badniks = G.Badniks || {};
  G.Bosses = G.Bosses || {};

  G.registerObject = function (type, factory) { G.CustomObjects[type] = factory; };
  G.registerBadnik = function (type, cls) {
    G.Badniks[type] = cls;
    if (G.Objects) G.Objects[cls.name] = cls;
  };
  G.registerBoss = function (type, cls) {
    G.Bosses[type] = cls;
    if (G.Objects) G.Objects[cls.name] = cls;
  };

  // --------------------------------------------------------------- factory --
  G.makeObject = function (game, s) {
    if (G.CustomObjects[s.type]) return G.CustomObjects[s.type](game, s);
    if (G.Badniks[s.type]) return new G.Badniks[s.type](game, s.x, s.y, s);
    if (G.Bosses[s.type]) return new G.Bosses[s.type](game, s.arena || s, s);
    switch (s.type) {
      case "ring": return new Ring(game, s.x, s.y);
      case "monitor": return new Monitor(game, s.x, s.y, s.item);
      case "spring": return new Spring(game, s.x, s.y, s);
      case "spikes": return new Spikes(game, s.x, s.y);
      case "icicle": return new Icicle(game, s.x, s.y);
      case "checkpoint": return new Checkpoint(game, s.x, s.y, s);
      case "platform": return new MovingPlatform(game, s.x, s.y, s);
      case "icewall": return new IceWall(game, s.x, s.y);
      case "bosstrigger": {
        const BT = (G.Objects && G.Objects.BossTrigger) || G.BossTrigger;
        return BT ? new BT(game, s.x, s.y, s) : null;
      }
      case "emerald": return new ChaosEmerald(game, s.x, s.y, s.index);
      default: return null;
    }
  };

  G.Objects = Object.assign(G.Objects || {}, {
    Obj, Ring, LostRing, Sparkle, Monitor, Spring, Spikes, Icicle, Checkpoint,
    MovingPlatform, IceWall, IceBlock, Debris, Explosion, Animal, Capsule, ChaosEmerald
  });

  if (typeof module !== "undefined" && typeof require === "function") {
    try {
      const _p = require("path");
      require(_p.join(__dirname, "badniks", "base.js"));
      require(_p.join(__dirname, "bosses", "base.js"));
    } catch (e) {}
  }
})(typeof window !== "undefined" ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
