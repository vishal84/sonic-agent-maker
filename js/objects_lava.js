// objects_lava.js — Interactive Lava Reef Zone hazards & terrain objects:
// LavaPool, LavaGeyser, and CrumbleBlock.
// 100% DOM-free simulation (Canvas / sprite builders run only in browser).
(function (G) {
  'use strict';

  if (typeof module !== 'undefined' && typeof require === 'function' && typeof __dirname !== 'undefined' && !G.Objects) {
    try {
      const _p = require('path');
      require(_p.join(__dirname, 'objects.js'));
    } catch (e) {}
  }

  const Obj = G.Objects.Obj;
  const overlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
    Math.abs(ax - bx) < aw + bw && Math.abs(ay - by) < ah + bh;
  const touchable = (p) => !p.dead && !p.noPhysics && !p.hurt;

  const LAVA_COLORS = ['#FFDA24', '#FF9124', '#FF4824', '#FFFFB6'];
  const BASALT_COLORS = ['#482436', '#6D485A', '#241424', '#DA4818'];

  // ------------------------------------------------------- Genesis sprites --
  const regSprite = G.registerSpriteBuilder || ((fn) => { (G.SpriteBuilders = G.SpriteBuilders || []).push(fn); });
  regSprite(function () {
    if (!G.Pix || !G.addSprite) return;
    const Pix = G.Pix;
    const K = '#000000', D = '#241424', M = '#482436', L = '#6D485A';
    const R = '#B62400', O = '#FF6D18', Y = '#FFDA24', W = '#FFFFB6';

    function makeCrumbleTile(hot) {
      const p = new Pix(16, 16);
      p.rect(1, 1, 14, 14, M);
      // top bevel highlight & bottom shadow
      p.rect(1, 1, 14, 2, L);
      p.rect(1, 13, 14, 2, D);
      // chiseled basalt block facets
      p.rect(1, 7, 14, 1, D);
      p.rect(8, 2, 1, 5, D);
      p.rect(4, 8, 1, 5, D);
      p.rect(12, 8, 1, 5, D);
      // fracture lines with molten glow
      const c1 = hot ? O : R, c2 = hot ? Y : O;
      p.set(3, 3, c1); p.set(4, 4, c2); p.set(5, 5, c1); p.set(5, 6, c1);
      p.set(11, 3, c1); p.set(10, 4, c1); p.set(10, 5, c2);
      p.set(7, 9, c1); p.set(8, 10, c2); p.set(9, 11, c1); p.set(6, 11, c1);
      if (hot) {
        p.set(4, 4, W); p.set(8, 10, W); p.set(10, 5, Y);
        p.rect(1, 1, 14, 1, O);
      }
      return p.outline(K);
    }

    function makeLavaVent(hot) {
      const p = new Pix(28, 12);
      // sloped volcanic stone nozzle
      p.poly([[2, 11], [6, 3], [22, 3], [26, 11]], M);
      p.poly([[3, 11], [7, 4], [12, 4], [9, 11]], L);
      p.poly([[19, 4], [21, 4], [25, 11], [21, 11]], D);
      // glowing inner throat
      p.rect(8, 2, 12, 3, hot ? O : R);
      p.rect(10, 2, 8, 2, hot ? Y : O);
      if (hot) p.rect(12, 2, 4, 1, W);
      // base rivets / basalt lip
      p.rect(2, 10, 24, 2, D);
      return p.outline(K);
    }

    function makeLavaBubble(big) {
      const p = new Pix(big ? 10 : 8, 8);
      if (big) {
        p.ellipse(5, 5, 4, 3, O);
        p.ellipse(5, 4.5, 2.5, 1.8, Y);
        p.set(3, 3, W);
      } else {
        p.ellipse(4, 5, 2.6, 2, O);
        p.set(3, 4, Y);
        p.set(4, 4, W);
      }
      return p.outline(R);
    }

    G.addSprite('crumble_tile', makeCrumbleTile(false), 0, 0);
    G.addSprite('crumble_tile_hot', makeCrumbleTile(true), 0, 0);
    G.addSprite('lava_vent', makeLavaVent(false), 14, 12);
    G.addSprite('lava_vent_hot', makeLavaVent(true), 14, 12);
    G.addSprite('lava_bubble0', makeLavaBubble(false), 4, 6);
    G.addSprite('lava_bubble1', makeLavaBubble(true), 5, 6);
  });

  // ------------------------------------------------------------- LavaPool --
  // Positioned at top-left (x, y) with dimensions { w, h }.
  class LavaPool extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      props = props || {};
      this.w = props.w || 64;
      this.h = props.h || 32;
      this.z = 1;
    }

    update() {
      const g = this.game;
      const cx = this.x + this.w * 0.5;
      const cy = this.y + this.h * 0.5;
      const hw = this.w * 0.5;
      const hh = this.h * 0.5;
      for (const p of this.players) {
        if (!touchable(p) || p.protected) continue;
        if (overlap(p.x, p.y, 8, p.hr - 3, cx, cy, hw, hh)) {
          if (p.takeDamage(p.x, g)) {
            G.shards(g, p.x, Math.max(this.y, Math.min(this.y + this.h, p.y + p.hr * 0.5)), 10, LAVA_COLORS, {
              w: 16, h: 6, speed: 2.5, up: 3.5,
            });
            g.sfx('lava');
          }
        }
      }
    }

    draw(ctx) {
      const f = this.game.frame;
      const x0 = Math.round(this.x), y0 = Math.round(this.y);
      const w = Math.round(this.w), h = Math.round(this.h);

      // Deep molten body strata (world-aligned wave so adjacent pools tile seamlessly)
      ctx.fillStyle = '#911800';
      ctx.fillRect(x0, y0 + 2, w, Math.max(0, h - 2));
      ctx.fillStyle = '#DA3600';
      ctx.fillRect(x0, y0 + 2, w, Math.max(0, Math.min(h - 2, Math.floor(h * 0.65))));
      ctx.fillStyle = '#FF6D18';
      ctx.fillRect(x0, y0 + 1, w, Math.min(h - 1, 7));

      // Animated undulating magma surface crust
      for (let dx = 0; dx < w; dx += 4) {
        const wx = x0 + dx;
        const sw = Math.min(4, w - dx);
        const wave = Math.round(Math.sin(wx * 0.11 + f * 0.12) * 1.4 + Math.cos(wx * 0.05 - f * 0.07) * 0.8);
        const sy = y0 + wave;
        ctx.fillStyle = '#FF9124';
        ctx.fillRect(wx, sy, sw, 4);
        ctx.fillStyle = '#FFDA24';
        ctx.fillRect(wx, sy, sw, 2);
        if (((wx >> 2) + (f >> 3)) % 5 === 0) {
          ctx.fillStyle = '#FFFFB6';
          ctx.fillRect(wx, sy, Math.min(2, sw), 1);
        }
      }

      // Sub-surface glowing convection bands
      if (h >= 14) {
        ctx.fillStyle = '#FF9124';
        for (let dx = 0; dx < w; dx += 12) {
          const wx = x0 + dx;
          const ox = ((f >> 1) + wx) % 24;
          const bw = Math.min(6, w - dx);
          if (ox < 12) ctx.fillRect(wx, y0 + 9 + ((wx >> 3) & 1) * 3, bw, 2);
        }
      }

      // Popping surface bubbles (deterministic per pool slice)
      const count = Math.max(1, Math.floor(w / 28));
      for (let i = 0; i < count; i++) {
        const phase = (f + i * 29 + (x0 & 63)) % 64;
        if (phase >= 26) continue;
        const bx = x0 + 10 + Math.floor(((i + 0.5) / count) * Math.max(1, w - 20));
        const by = y0 - (phase > 16 ? 2 : 0);
        if (G.sprites && G.sprites.lava_bubble0) {
          G.blit(ctx, phase < 12 ? 'lava_bubble0' : 'lava_bubble1', bx, by + 2);
        } else {
          ctx.fillStyle = phase < 12 ? '#FF9124' : '#FFDA24';
          ctx.fillRect(bx - 2, by - 2, phase < 12 ? 4 : 6, 3);
          ctx.fillStyle = '#FFFFB6';
          ctx.fillRect(bx - 1, by - 2, 2, 1);
        }
      }
    }
  }

  // ----------------------------------------------------------- LavaGeyser --
  // Floor vent at (x, y). Cycles: idle -> telegraph (35f) -> erupt (65f) -> subside (20f).
  const TELEGRAPH_DUR = 35;
  const ERUPT_DUR = 65;
  const SUBSIDE_DUR = 20;
  const ACTIVE_CYCLE = TELEGRAPH_DUR + ERUPT_DUR + SUBSIDE_DUR; // 120f

  class LavaGeyser extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      props = props || {};
      this.height = props.height || 84;
      this.period = Math.max(ACTIVE_CYCLE + 10, props.period || 180);
      this.offset = props.offset || 0;
      this.idleDur = this.period - ACTIVE_CYCLE;
      this.timer = ((this.offset % this.period) + this.period) % this.period;
      this.state = 'idle';
      this.curHeight = 0;
      this.z = 0;
      this._syncState(false);
    }

    _syncState(emitSfx) {
      const t = this.timer;
      const tTele = this.idleDur;
      const tErupt = tTele + TELEGRAPH_DUR;
      const tSub = tErupt + ERUPT_DUR;
      const prevState = this.state;

      if (t < tTele) {
        this.state = 'idle';
        this.curHeight = 0;
      } else if (t < tErupt) {
        this.state = 'telegraph';
        const dt = t - tTele;
        this.curHeight = 4 + (dt / TELEGRAPH_DUR) * 6;
      } else if (t < tSub) {
        this.state = 'erupt';
        const dt = t - tErupt;
        const rise = Math.min(1, (dt + 1) / 8);
        this.curHeight = this.height * rise + (rise >= 1 ? Math.sin(dt * 0.45) * 3 : 0);
      } else {
        this.state = 'subside';
        const dt = t - tSub;
        this.curHeight = Math.max(0, this.height * (1 - (dt + 1) / SUBSIDE_DUR));
      }

      if (emitSfx && this.state === 'erupt' && prevState !== 'erupt') {
        const g = this.game;
        if (g.headless || (this.x >= g.cam.x - 96 && this.x <= g.cam.x + (G.VIEW_W || 320) + 96)) {
          g.sfx('geyser');
        }
        G.shards(g, this.x, this.y - 8, 6, LAVA_COLORS, { w: 12, h: 4, speed: 2, up: 4.2 });
      }
    }

    update() {
      this.timer = (this.timer + 1) % this.period;
      this._syncState(true);

      const active = (this.state === 'erupt' || (this.state === 'subside' && this.curHeight > 12)) && this.curHeight > 8;
      if (!active) return;

      const g = this.game;
      const colH = this.curHeight;
      const cy = this.y - colH * 0.5;
      const hh = Math.max(4, colH * 0.5 - 2);
      for (const p of this.players) {
        if (!touchable(p) || p.protected) continue;
        if (overlap(p.x, p.y, 8, p.hr - 3, this.x, cy, 7, hh)) {
          if (p.takeDamage(this.x, g)) {
            G.shards(g, p.x, p.y, 8, LAVA_COLORS, { w: 12, h: 12, speed: 2.5, up: 3 });
            g.sfx('lava');
          }
        }
      }
    }

    draw(ctx) {
      const f = this.game.frame;
      const x = Math.round(this.x), y = Math.round(this.y);
      const hot = this.state !== 'idle';

      // Erupting / subsiding molten column
      if ((this.state === 'erupt' || this.state === 'subside') && this.curHeight > 2) {
        const h = Math.round(this.curHeight);
        const topY = y - h;
        const wob = ((f >> 1) & 1) ? 1 : -1;

        // Outer crimson magma envelope
        ctx.fillStyle = '#DA3600';
        ctx.fillRect(x - 9, topY + 4, 18, Math.max(0, h - 6));
        // Mid orange incandescent shaft
        ctx.fillStyle = '#FF6D18';
        ctx.fillRect(x - 6 + (wob > 0 ? 0 : 1), topY + 2, 11, Math.max(0, h - 4));
        // Bright gold inner stream
        ctx.fillStyle = '#FFDA24';
        ctx.fillRect(x - 3, topY + 3, 6, Math.max(0, h - 6));

        // Animated upward magma streaks
        ctx.fillStyle = '#FFFFB6';
        for (let sy = topY + 6; sy < y - 6; sy += 10) {
          const shift = ((f * 3 + sy) % 10);
          const py = sy - shift;
          if (py > topY + 2 && py < y - 6) {
            ctx.fillRect(x - 1 + (((sy >> 3) & 1) ? -1 : 1), py, 2, 5);
          }
        }

        // Foaming molten plume cap at top of geyser
        ctx.fillStyle = '#DA3600';
        ctx.fillRect(x - 12, topY + 2, 24, 6);
        ctx.fillStyle = '#FF6D18';
        ctx.fillRect(x - 10, topY, 20, 6);
        ctx.fillStyle = '#FFDA24';
        ctx.fillRect(x - 7, topY - 1, 14, 4);
        ctx.fillStyle = '#FFFFB6';
        ctx.fillRect(x - 3 + wob, topY - 1, 6, 2);
        // Side spray droplets
        ctx.fillStyle = '#FF9124';
        ctx.fillRect(x - 13 - (f & 3), topY + 3 + (f & 2), 2, 2);
        ctx.fillRect(x + 11 + (f & 3), topY + 2 + ((f + 1) & 2), 2, 2);
      } else if (this.state === 'telegraph') {
        // Bubbling warning glow & sparks at vent mouth
        const pulse = (f >> 1) & 3;
        const bh = Math.round(this.curHeight);
        ctx.fillStyle = '#DA3600';
        ctx.fillRect(x - 8, y - 6 - bh, 16, bh + 2);
        ctx.fillStyle = '#FF9124';
        ctx.fillRect(x - 5, y - 5 - bh, 10, bh);
        ctx.fillStyle = '#FFFFB6';
        ctx.fillRect(x - 3 + (pulse & 1) * 2, y - 6 - bh, 4, 2);
        ctx.fillStyle = '#FFDA24';
        ctx.fillRect(x - 7 + pulse * 4, y - 10 - bh - (pulse & 1) * 3, 2, 2);
      }

      // Basalt floor vent nozzle
      const sp = hot ? 'lava_vent_hot' : 'lava_vent';
      if (G.sprites && G.sprites[sp]) {
        G.blit(ctx, sp, x, y);
      } else {
        ctx.fillStyle = '#241424';
        ctx.fillRect(x - 12, y - 8, 24, 8);
        ctx.fillStyle = '#482436';
        ctx.fillRect(x - 10, y - 10, 20, 6);
        ctx.fillStyle = hot ? '#FFDA24' : '#DA3600';
        ctx.fillRect(x - 6, y - 10, 12, 3);
      }
    }
  }

  // --------------------------------------------------------- CrumbleBlock --
  // One-way standable basalt slab at top-left (x, y) with { w (64), h (16) }.
  // Shudders 24f on stand -> shatters into basalt shards (sfx 'crumble'),
  // disables solid for 180f, then reforms.
  const SHAKE_FRAMES = 24;
  const REFORM_FRAMES = 180;

  class CrumbleBlock extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      props = props || {};
      this.w = props.w || 64;
      this.h = props.h || 16;
      this.state = 'idle'; // 'idle' | 'shake' | 'broken'
      this.t = 0;
      this.chunks = [];
      this.z = 0;
      this.solid(this.x, this.y, this.w, this.h, true);
    }

    onLand() {
      if (this.state === 'idle') {
        this.state = 'shake';
        this.t = 0;
        this.always = true;
      }
    }

    update() {
      // Animate any falling visual basalt chunks
      for (let i = this.chunks.length - 1; i >= 0; i--) {
        const c = this.chunks[i];
        if (c.delay > 0) { c.delay--; continue; }
        c.x += c.xsp;
        c.y += c.ysp;
        c.ysp += 0.22;
        if (--c.life <= 0) this.chunks.splice(i, 1);
      }

      if (this.state === 'idle') {
        for (const p of this.players) {
          if (p.grounded && p.groundObj === this && !p.dead) {
            this.state = 'shake';
            this.t = 0;
            this.always = true;
            break;
          }
        }
        return;
      }

      if (this.state === 'shake') {
        this.t++;
        if (this.t >= SHAKE_FRAMES) this.shatter();
        return;
      }

      if (this.state === 'broken') {
        this.t++;
        if (this.t >= REFORM_FRAMES) {
          this.state = 'idle';
          this.t = 0;
          this.always = false;
          this.chunks.length = 0;
          if (this.dyn) this.dyn.active = true;
        }
      }
    }

    shatter() {
      const g = this.game;
      this.state = 'broken';
      this.t = 0;
      if (this.dyn) this.dyn.active = false;
      for (const p of this.players) {
        if (p.grounded && p.groundObj === this) {
          p.grounded = false;
          p.groundObj = null;
        }
      }
      g.sfx('crumble');
      G.shards(g, this.x + this.w * 0.5, this.y + this.h * 0.5, Math.max(12, Math.round(this.w / 4)), BASALT_COLORS, {
        w: this.w, h: this.h, speed: 1.8, up: 1.2, g: 0.22, size: 3,
      });
      // Staggered falling basalt tiles (classic Sonic crumbling ledge effect)
      this.chunks = [];
      const cols = Math.max(1, Math.ceil(this.w / 16));
      for (let i = 0; i < cols; i++) {
        this.chunks.push({
          x: this.x + i * 16,
          y: this.y,
          w: Math.min(16, this.w - i * 16),
          h: this.h,
          xsp: (i - (cols - 1) * 0.5) * 0.25,
          ysp: 0.4 + (i & 1) * 0.5,
          delay: i * 2,
          life: 60,
        });
      }
    }

    draw(ctx) {
      // Draw falling shattered tiles
      for (const c of this.chunks) {
        const cx = Math.round(c.x), cy = Math.round(c.y);
        if (G.sprites && G.sprites.crumble_tile) {
          G.blit(ctx, 'crumble_tile', cx, cy);
        } else {
          ctx.fillStyle = '#482436';
          ctx.fillRect(cx, cy, c.w, c.h);
          ctx.fillStyle = '#241424';
          ctx.fillRect(cx, cy + c.h - 3, c.w, 3);
        }
      }

      if (this.state === 'broken') {
        // Subtle reforming shimmer during the final 24 frames before respawning
        if (this.t >= REFORM_FRAMES - 24 && (this.game.frame & 2)) {
          ctx.save();
          ctx.globalAlpha = 0.45;
          ctx.strokeStyle = '#FF9124';
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(this.x) + 0.5, Math.round(this.y) + 0.5, this.w - 1, this.h - 1);
          ctx.restore();
        }
        return;
      }

      const shaking = this.state === 'shake';
      const ox = shaking ? ((this.t & 1) ? 1 : -1) : 0;
      const oy = shaking ? ((this.t >> 1) & 1) : 0;
      const x0 = Math.round(this.x) + ox;
      const y0 = Math.round(this.y) + oy;
      const tileName = shaking ? 'crumble_tile_hot' : 'crumble_tile';

      if (G.sprites && G.sprites[tileName]) {
        for (let dx = 0; dx < this.w; dx += 16) {
          const drawW = Math.min(16, this.w - dx);
          if (drawW === 16 && this.h === 16) {
            G.blit(ctx, tileName, x0 + dx, y0);
          } else {
            ctx.drawImage(G.sprites[tileName].img, 0, 0, drawW, Math.min(16, this.h), x0 + dx, y0, drawW, this.h);
          }
        }
      } else {
        ctx.fillStyle = '#482436';
        ctx.fillRect(x0, y0, this.w, this.h);
        ctx.fillStyle = shaking ? '#FF9124' : '#6D485A';
        ctx.fillRect(x0, y0, this.w, 2);
        ctx.fillStyle = '#241424';
        ctx.fillRect(x0, y0 + this.h - 2, this.w, 2);
        ctx.strokeStyle = '#000000';
        ctx.strokeRect(x0 + 0.5, y0 + 0.5, this.w - 1, this.h - 1);
      }
    }
  }

  // ------------------------------------------------------------- registry --
  if (G.registerObject) {
    G.registerObject('lavapool', (game, s) => new LavaPool(game, s.x, s.y, s));
    G.registerObject('lavageyser', (game, s) => new LavaGeyser(game, s.x, s.y, s));
    G.registerObject('crumbleblock', (game, s) => new CrumbleBlock(game, s.x, s.y, s));
  }
  G.Objects = Object.assign(G.Objects || {}, { LavaPool, LavaGeyser, CrumbleBlock });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
