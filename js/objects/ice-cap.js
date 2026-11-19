// objects/ice-cap.js — Interactive Ice Cap Zone hazards & breakable ice objects:
// Icicle, IceWall, and IceBlock.
// 100% DOM-free simulation (Ice Cap sprites live in js/sprites/ice-cap.js).
(function (G) {
  'use strict';

  if (typeof module !== 'undefined' && typeof require === 'function' && typeof __dirname !== 'undefined' && !G.Objects) {
    try {
      const _p = require('path');
      require(_p.join(__dirname, 'base.js'));
    } catch (e) {}
  }

  const Obj = G.Objects.Obj;
  const H = G.ObjectHelpers || {};
  const sgn = H.sgn || ((v) => (v > 0 ? 1 : v < 0 ? -1 : 0));
  const overlap = H.overlap || ((ax, ay, aw, ah, bx, by, bw, bh) =>
    Math.abs(ax - bx) < aw + bw && Math.abs(ay - by) < ah + bh);
  const touchable = H.touchable || ((p) => !p.dead && !p.noPhysics && !p.hurt);
  const hitsPlayer = H.hitsPlayer || ((p, x, y, hw, hh) => touchable(p) && overlap(p.x, p.y, 8, p.hr - 3, x, y, hw, hh));

  const ICE_COLORS = ['#a0e8ff', '#48a0f0', '#f8f8f8', '#2050c0'];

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
      if (p.boarding) { p.endBoarding(); this.game.add(new G.Objects.Debris(this.game, 'snowboard', p.x, p.y + 10, p.facing * 3, -5, 0.3)); }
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

  // ------------------------------------------------------------- registry --
  if (G.registerObject) {
    G.registerObject('icicle', (game, s) => new Icicle(game, s.x, s.y));
    G.registerObject('icewall', (game, s) => new IceWall(game, s.x, s.y));
    G.registerObject('iceblock', (game, s) => new IceBlock(game, s.x, s.y));
  }
  G.Objects = Object.assign(G.Objects || {}, { Icicle, IceWall, IceBlock });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
