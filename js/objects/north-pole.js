// objects/north-pole.js — North Pole Zone holiday decor, ambient characters, and interactive toys:
// GingerbreadHouse, HolidayTree, StringLights, SnowmanProp, SantaCameo, CandyCaneBumper,
// GiftBox, ConveyorBelt, and CrumbleGingerbread.
// 100% DOM-free simulation (sprites live in js/sprites/north-pole.js).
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
  const overlap = H.overlap || ((ax, ay, aw, ah, bx, by, bw, bh) =>
    Math.abs(ax - bx) < aw + bw && Math.abs(ay - by) < ah + bh);
  const touchable = H.touchable || ((p) => !p.dead && !p.noPhysics && !p.hurt);

  const FESTIVE_SHARDS = ['#DA2424', '#24DA48', '#FFDA24', '#FFFFFF'];
  const SNOW_SHARDS = ['#FFFFFF', '#DAFFFF', '#B6DAFF', '#FFFF91'];
  const WAFER_SHARDS = ['#B66D24', '#DA9148', '#FFFFFF', '#6D2400'];

  // ------------------------------------------------------- GingerbreadHouse --
  // Scenic frosted gingerbread cottage at bottom-center (x, y).
  // Optional props: { roofSolid: bool, chimneySmoke: bool, npc: 'santa'|'elf'|null }.
  class GingerbreadHouse extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      props = props || {};
      this.roofSolid = !!props.roofSolid;
      this.chimneySmoke = props.chimneySmoke !== false;
      this.npc = props.npc || null;
      this.w = 64;
      this.h = 56;
      this.z = -1;
      this.t = 0;
      if (this.roofSolid) {
        this.solid(this.x - 24, this.y - 38, 48, 8, true);
      }
    }

    update() {
      this.t++;
      const g = this.game;
      if (this.chimneySmoke && (this.t % 24) === 0 && g && g.particles) {
        g.particles.push({
          x: this.x + 16 + (Math.random() - 0.5) * 3,
          y: this.y - 51,
          xsp: 0.15 + Math.random() * 0.25,
          ysp: -0.35 - Math.random() * 0.2,
          g: -0.004,
          life: 36 + Math.floor(Math.random() * 14),
          col: (this.t & 24) ? '#FFFFFF' : '#DAFFFF',
          sz: 2,
        });
      }
    }

    draw(ctx) {
      const f = ((this.game.frame >> 4) + (Math.round(this.x) & 1)) & 1;
      G.blit(ctx, 'gingerbread_house' + f, this.x, this.y);
      if (this.npc === 'santa') {
        G.blit(ctx, 'santa_npc' + ((this.game.frame >> 4) & 1), this.x - 28, this.y);
      } else if (this.npc === 'elf') {
        G.blit(ctx, 'elf_npc' + ((this.game.frame >> 3) & 1), this.x + 28, this.y);
      }
    }
  }

  // ------------------------------------------------------------ HolidayTree --
  // Decorated evergreen pine with twinkling bulbs & golden star topper.
  class HolidayTree extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      props = props || {};
      this.phase = props.phase || (Math.round(x) & 1);
      this.w = 32;
      this.h = 48;
      this.z = -1;
    }

    draw(ctx) {
      const f = ((this.game.frame >> 4) + this.phase) & 1;
      G.blit(ctx, 'holiday_tree' + f, this.x, this.y);
    }
  }

  // ----------------------------------------------------------- StringLights --
  // Festive catenary garland of twinkling holiday bulbs strung between (x, y) and (x + w, y2).
  const BULB_COLS = ['#FF4848', '#FFDA24', '#24DA48', '#B6FFFF'];
  class StringLights extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      props = props || {};
      this.w = props.w || 160;
      this.y2 = props.y2 !== undefined ? props.y2 : y;
      this.sag = props.sag !== undefined ? props.sag : 16;
      this.bulbs = Math.max(4, props.bulbs || Math.round(this.w / 20));
      this.h = Math.abs(this.y2 - y) + this.sag + 8;
      this.z = 0;
    }

    bulbPositions() {
      const pts = [];
      for (let i = 0; i <= this.bulbs; i++) {
        const u = i / this.bulbs;
        const bx = this.x + this.w * u;
        const by = this.y + (this.y2 - this.y) * u + 4 * this.sag * u * (1 - u);
        pts.push({ x: bx, y: by, ci: i % BULB_COLS.length });
      }
      return pts;
    }

    draw(ctx) {
      const f = this.game.frame;
      const pts = this.bulbPositions();
      ctx.save();
      ctx.strokeStyle = '#004824';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(Math.round(pts[i].x), Math.round(pts[i].y));
        else ctx.lineTo(Math.round(pts[i].x), Math.round(pts[i].y));
      }
      ctx.stroke();
      for (let i = 1; i < pts.length - 1; i++) {
        const b = pts[i];
        const bright = (((f >> 4) + i) & 1) === 0;
        const bx = Math.round(b.x), by = Math.round(b.y);
        ctx.fillStyle = bright ? BULB_COLS[b.ci] : '#48486D';
        ctx.fillRect(bx - 1, by, 3, 3);
        if (bright) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(bx, by + 1, 1, 1);
        }
      }
      ctx.restore();
    }
  }

  // ------------------------------------------------------------ SnowmanProp --
  // Cheerful landmark snowman that puffs snow sparkles when Sonic dashes past.
  class SnowmanProp extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      this.cool = 0;
      this.z = -1;
    }

    update() {
      if (this.cool > 0) this.cool--;
      const s = this.game.sonic;
      if (this.cool === 0 && s && touchable(s) && Math.abs(s.x - this.x) < 20 && Math.abs(s.y - (this.y - 16)) < 28 && Math.abs(s.gsp || s.xsp) > 3.5) {
        this.cool = 45;
        if (G.shards) G.shards(this.game, this.x, this.y - 18, 6, SNOW_SHARDS, { speed: 1.6, up: 2.0, size: 2 });
      }
    }

    draw(ctx) {
      const f = ((this.game.frame >> 4) + (Math.round(this.x) & 1)) & 1;
      G.blit(ctx, 'snowman' + f, this.x, this.y);
    }
  }

  // ------------------------------------------------------------- SantaCameo --
  // Friendly waving Real Santa or Workshop Elf cheering Sonic on.
  class SantaCameo extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      props = props || {};
      this.who = props.who === 'elf' ? 'elf' : 'santa';
      this.flip = !!props.flip;
      this.cheered = false;
      this.cheerT = 0;
      this.z = -1;
    }

    update() {
      if (this.cheerT > 0) this.cheerT--;
      const s = this.game.sonic;
      if (!this.cheered && s && touchable(s) && Math.abs(s.x - this.x) < 42 && Math.abs(s.y - (this.y - 16)) < 48) {
        this.cheered = true;
        this.cheerT = 40;
        this.game.sfx('jingle');
        if (G.shards) G.shards(this.game, this.x, this.y - 26, 8, FESTIVE_SHARDS, { speed: 1.8, up: 2.6, size: 2 });
      }
    }

    draw(ctx) {
      const fast = this.cheerT > 0;
      const f = (this.game.frame >> (fast ? 2 : 4)) & 1;
      const prefix = this.who === 'elf' ? 'elf_npc' : 'santa_npc';
      G.blit(ctx, prefix + f, this.x, this.y, { flip: this.flip });
    }
  }

  // -------------------------------------------------------- CandyCaneBumper --
  // Peppermint pinball bumper: radially bounces Sonic/Tails away with festive chime.
  class CandyCaneBumper extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      props = props || {};
      this.power = props.power || 7.5;
      this.hitT = 0;
      this.scoreHits = 0;
      this.z = 1;
    }

    update() {
      if (this.hitT > 0) this.hitT--;
      const g = this.game;
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const dx = p.x - this.x;
        const dy = p.y - this.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 18 && this.hitT <= 4) {
          const ang = dist > 0.5 ? Math.atan2(dy, dx) : -Math.PI * 0.5;
          p.grounded = false;
          p.groundObj = null;
          p.xsp = Math.cos(ang) * this.power;
          p.ysp = Math.sin(ang) * this.power;
          if (Math.abs(p.ysp) < 2.2) p.ysp = -3.8;
          p.setBall(true);
          p.jumping = false;
          this.hitT = 12;
          g.sfx('bumper');
          if (this.scoreHits < 5) {
            this.scoreHits++;
            g.addScore(10, this.x, this.y - 14);
          }
          if (G.shards) G.shards(g, this.x, this.y, 6, FESTIVE_SHARDS, { speed: 2.2, up: 2.0, size: 2 });
          break;
        }
      }
    }

    draw(ctx) {
      G.blit(ctx, this.hitT > 4 ? 'candy_bumper1' : 'candy_bumper0', this.x, this.y);
    }
  }

  // ---------------------------------------------------------------- GiftBox --
  // Wrapped present at bottom-center (x, y). Standable one-way top; spinning/jumping/rolling
  // smashes it open for confetti shards, +100 pts, and bonus rings / shield / spring bounce.
  class GiftBox extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      props = props || {};
      this.color = props.color || 'red'; // 'red' | 'green' | 'gold'
      this.reward = props.reward || 'rings'; // 'rings' | 'shield' | 'spring'
      this.opened = false;
      this.z = 0;
      this.solid(this.x - 12, this.y - 24, 24, 24, true);
    }

    open(p) {
      if (this.opened) return;
      this.opened = true;
      const g = this.game;
      this.destroy();
      g.sfx('giftpop');
      g.addScore(100, this.x, this.y - 24);
      if (G.shards) {
        G.shards(g, this.x, this.y - 12, 12, FESTIVE_SHARDS, { w: 20, h: 20, speed: 2.8, up: 3.4, size: 2 });
      }
      if (this.reward === 'shield') {
        const shields = ['bubble', 'thunder', 'flame'];
        const chosen = shields[(Math.abs(Math.round(this.x)) >> 4) % shields.length];
        p.shield = chosen;
        g.sfx('shield_' + chosen);
      } else if (this.reward === 'spring') {
        p.grounded = false;
        p.groundObj = null;
        p.ysp = -10.5;
        g.sfx('spring');
      } else {
        g.collectRing(5);
      }
      if (!p.grounded && p.ysp > 0) p.ysp = -Math.max(4.5, Math.min(7, p.ysp));
    }

    update() {
      if (this.opened) return;
      for (const p of this.players) {
        if (!touchable(p) || !p.canHurtEnemies) continue;
        const pad = p.attackPad || 0;
        if (overlap(p.x, p.y, p.wr + pad + 2, p.hr + pad, this.x, this.y - 12, 13, 13)) {
          this.open(p);
          return;
        }
      }
    }

    draw(ctx) {
      if (this.opened) return;
      const sp = this.color === 'green' ? 'gift_green' : (this.color === 'gold' ? 'gift_gold' : 'gift_red');
      G.blit(ctx, sp, this.x, this.y);
    }
  }

  // ----------------------------------------------------------- ConveyorBelt --
  // Standable Act 2 Toy Workshop assembly belt at top-left (x, y), { w, h, dir, speed }.
  class ConveyorBelt extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      props = props || {};
      this.w = props.w || 128;
      this.h = props.h || 16;
      this.dir = props.dir === -1 ? -1 : 1;
      this.speed = props.speed !== undefined ? props.speed : 1.25;
      this.z = 0;
      this.solid(this.x, this.y, this.w, this.h, true);
    }

    update() {
      const push = this.dir * this.speed;
      for (const p of this.players) {
        if (p.dead || !p.grounded || p.groundObj !== this) continue;
        p.x += push;
      }
    }

    draw(ctx) {
      const x0 = Math.round(this.x), y0 = Math.round(this.y);
      const phase = ((Math.floor(this.game.frame * 0.25) * this.dir) % 3 + 3) % 3;
      const tile = 'conveyor_belt' + phase;
      if (G.sprites && G.sprites[tile]) {
        for (let dx = 0; dx < this.w; dx += 16) {
          const drawW = Math.min(16, this.w - dx);
          if (drawW === 16 && this.h === 16) G.blit(ctx, tile, x0 + dx, y0);
          else ctx.drawImage(G.sprites[tile].img, 0, 0, drawW, Math.min(16, this.h), x0 + dx, y0, drawW, this.h);
        }
      } else {
        ctx.fillStyle = '#242448';
        ctx.fillRect(x0, y0, this.w, this.h);
        ctx.fillStyle = '#DA2424';
        ctx.fillRect(x0, y0 + 1, this.w, 4);
      }
    }
  }

  // ----------------------------------------------------- CrumbleGingerbread --
  // Frosted gingerbread wafer bridge at top-left (x, y) with { w (64), h (16) }.
  // Shakes 24f on landing -> crumbles into icing & cookie shards -> reforms after 180f.
  const SHAKE_FRAMES = 24;
  const REFORM_FRAMES = 180;

  class CrumbleGingerbread extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      props = props || {};
      this.w = props.w || 64;
      this.h = props.h || 16;
      this.state = 'idle';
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
        if (++this.t >= SHAKE_FRAMES) this.shatter();
        return;
      }

      if (this.state === 'broken') {
        if (++this.t >= REFORM_FRAMES) {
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
      if (G.shards) {
        G.shards(g, this.x + this.w * 0.5, this.y + this.h * 0.5, Math.max(10, Math.round(this.w / 5)), WAFER_SHARDS, {
          w: this.w, h: this.h, speed: 1.8, up: 1.2, g: 0.22, size: 3,
        });
      }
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
      for (const c of this.chunks) {
        const cx = Math.round(c.x), cy = Math.round(c.y);
        if (G.sprites && G.sprites.wafer_tile) G.blit(ctx, 'wafer_tile', cx, cy);
        else { ctx.fillStyle = '#B66D24'; ctx.fillRect(cx, cy, c.w, c.h); }
      }
      if (this.state === 'broken') {
        if (this.t >= REFORM_FRAMES - 24 && (this.game.frame & 2)) {
          ctx.save();
          ctx.globalAlpha = 0.45;
          ctx.strokeStyle = '#FFFFFF';
          ctx.strokeRect(Math.round(this.x) + 0.5, Math.round(this.y) + 0.5, this.w - 1, this.h - 1);
          ctx.restore();
        }
        return;
      }
      const shaking = this.state === 'shake';
      const ox = shaking ? ((this.t & 1) ? 1 : -1) : 0;
      const oy = shaking ? ((this.t >> 1) & 1) : 0;
      const x0 = Math.round(this.x) + ox, y0 = Math.round(this.y) + oy;
      const tileName = shaking ? 'wafer_tile_crack' : 'wafer_tile';
      if (G.sprites && G.sprites[tileName]) {
        for (let dx = 0; dx < this.w; dx += 16) {
          const drawW = Math.min(16, this.w - dx);
          if (drawW === 16 && this.h === 16) G.blit(ctx, tileName, x0 + dx, y0);
          else ctx.drawImage(G.sprites[tileName].img, 0, 0, drawW, Math.min(16, this.h), x0 + dx, y0, drawW, this.h);
        }
      } else {
        ctx.fillStyle = '#B66D24'; ctx.fillRect(x0, y0, this.w, this.h);
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(x0, y0, this.w, 4);
      }
    }
  }

  // ------------------------------------------------------------- registry --
  if (G.registerObject) {
    G.registerObject('gingerbreadhouse', (game, s) => new GingerbreadHouse(game, s.x, s.y, s));
    G.registerObject('holidaytree', (game, s) => new HolidayTree(game, s.x, s.y, s));
    G.registerObject('stringlights', (game, s) => new StringLights(game, s.x, s.y, s));
    G.registerObject('snowman', (game, s) => new SnowmanProp(game, s.x, s.y, s));
    G.registerObject('santacameo', (game, s) => new SantaCameo(game, s.x, s.y, s));
    G.registerObject('candybumper', (game, s) => new CandyCaneBumper(game, s.x, s.y, s));
    G.registerObject('giftbox', (game, s) => new GiftBox(game, s.x, s.y, s));
    G.registerObject('conveyorbelt', (game, s) => new ConveyorBelt(game, s.x, s.y, s));
    G.registerObject('wafercrumble', (game, s) => new CrumbleGingerbread(game, s.x, s.y, s));
  }
  G.Objects = Object.assign(G.Objects || {}, {
    GingerbreadHouse,
    HolidayTree,
    StringLights,
    SnowmanProp,
    SantaCameo,
    CandyCaneBumper,
    GiftBox,
    ConveyorBelt,
    CrumbleGingerbread,
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
