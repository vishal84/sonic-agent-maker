// badniks/base.js — Badnik base class, registry and Sonic 3 badniks (Penguinator, Star Pointer).
(function (G) {
  'use strict';
  const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const overlap = (ax, ay, aw, ah, bx, by, bw, bh) => Math.abs(ax - bx) < aw + bw && Math.abs(ay - by) < ah + bh;
  const touchable = (p) => !p.dead && !p.noPhysics && !p.hurt;

  G.Badniks = G.Badniks || {};
  G.registerBadnik = function (type, cls) {
    G.Badniks[type] = cls;
    if (G.Objects) G.Objects[cls.name] = cls;
  };

  class Badnik extends G.Objects.Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      this.props = props || {};
    }
  }

  // ----------------------------------------------------------- penguinator --
  class Penguinator extends Badnik {
    constructor(game, x, y, props) {
      super(game, x, y, props); this.dir = (props && props.dir) || -1; this.state = 'walk'; this.t = 0; this.cool = 60; this.frame = 0;
    }
    get cy() { return this.y - 12; }
    footing(dx) {
      const L = this.level;
      const wall = L.raycast(this.x, this.y - 10, this.dir, 0, 14, 1, { noPlatform: true });
      const ground = L.raycast(this.x + this.dir * 10, this.y - 16, 0, 1, 28, 1, {});
      return !wall && !!ground;
    }
    move(speed) {
      if (!this.footing()) return false;
      this.x += this.dir * speed;
      const g = this.level.raycast(this.x, this.y - 16, 0, 1, 28, 1, {});
      if (g) this.y = g.y;
      return true;
    }
    update() {
      const g = this.game;
      this.frame++;
      if (this.state === 'walk') {
        if (!this.move(1)) this.dir = -this.dir;
        if (this.cool > 0) this.cool--;
        else for (const p of this.players) {
          if (touchable(p) && sgn(p.x - this.x) === this.dir && Math.abs(p.x - this.x) < 128 && Math.abs(p.y - this.cy) < 48) { this.state = 'slide'; this.t = 0; break; }
        }
      } else if (this.state === 'slide') {
        this.t++;
        if (!this.move(4) || this.t > 60) { this.state = 'stand'; this.t = 0; }
      } else {
        if (++this.t > 30) { this.state = 'walk'; this.cool = 120; }
      }
      for (const p of this.players) {
        const pad = p.attackPad || 0;
        if (!touchable(p) || !overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, this.cy, 10, 12)) continue;
        if (p.canHurtEnemies) { g.killBadnik(this, p); return; }
        p.takeDamage(this.x, g);
      }
    }
    draw(ctx) {
      let n;
      if (this.state === 'slide') {
        n = this.t < 6 ? 'penguinator_dive' : ((this.frame >> 2) & 1 ? 'penguinator_slide1' : 'penguinator_slide');
      } else if (this.state === 'stand') {
        n = 'penguinator0';
      } else {
        n = 'penguinator' + [0, 1, 0, 2][(this.frame >> 3) & 3];
      }
      G.blit(ctx, n, this.x, this.y, { flip: this.dir < 0 });
    }
  }

  // ----------------------------------------------------------- star pointer --
  class StarPointer extends Badnik {
    constructor(game, x, y) {
      super(game, x, y);
      const fh = game.level && game.level.raycast(x, y + 8, 0, 1, 260, 1, {});
      this.x0 = x;
      this.cy0 = fh ? fh.y - 68 : y + 48;
      this.yy = this.cy0;
      this.y = this.cy0;
      this.state = 'patrol';
      this.t = 0;
      this.angle = 0;
      this.orbDist = 16;
    }
    get spiky() { return this.state !== 'launched'; }
    update() {
      const g = this.game;
      this.t++;
      if (this.state === 'patrol') {
        this.x = this.x0 + Math.sin(this.t * 0.03) * 20;
        this.yy = this.cy0 + Math.sin(this.t * 0.06) * 4;
        this.angle += 0.05;
        for (const p of this.players) {
          if (touchable(p) && Math.abs(p.x - this.x) < 120 && Math.abs(p.y - this.yy) < 96) {
            this.state = 'windup'; this.t = 0; break;
          }
        }
      } else if (this.state === 'windup') {
        this.angle += 0.14;
        if (this.t >= 20) { this.state = 'launched'; this.t = 0; }
      } else {
        this.orbDist += 3;
        this.angle += 0.08;
        this.yy = this.cy0 + Math.sin(this.t * 0.05) * 4;
      }
      this.y = this.yy;
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;
        // Central body: jumping/rolling/Insta-Shield destroys Star Pointer; uncurled touch hurts.
        if (overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, this.yy, 8, 8)) {
          if (p.canHurtEnemies) { g.killBadnik(this, p); return; }
          p.takeDamage(this.x, g);
          continue;
        }
        // Orbiting spiky ice orbs hurt on contact unless the player is invincible/Super.
        if (this.orbDist < 160 && !p.protected) {
          for (let k = 0; k < 4; k++) {
            const a = this.angle + k * (Math.PI / 2);
            const ox = this.x + Math.cos(a) * this.orbDist, oy = this.yy + Math.sin(a) * this.orbDist;
            if (overlap(p.x, p.y, p.wr - 2, p.hr - 4, ox, oy, 6, 6)) { p.takeDamage(ox, g); break; }
          }
        }
      }
    }
    draw(ctx) {
      G.blit(ctx, 'starpointer_in', this.x, this.yy, { flip: Math.cos(this.t * 0.03) > 0 });
      if (this.orbDist < 180) {
        for (let k = 0; k < 4; k++) {
          const a = this.angle + k * (Math.PI / 2);
          G.blit(ctx, 'starpointer_orb', this.x + Math.cos(a) * this.orbDist, this.yy + Math.sin(a) * this.orbDist);
        }
      }
    }
  }

  G.Badnik = Badnik;
  G.registerBadnik('penguinator', Penguinator);
  G.registerBadnik('starpointer', StarPointer);
  if (G.Objects) {
    G.Objects.Badnik = Badnik;
    G.Objects.Penguinator = Penguinator;
    G.Objects.StarPointer = StarPointer;
  }
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
