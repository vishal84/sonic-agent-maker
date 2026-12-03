// objects/base.js — core/shared interactive objects (rings, monitors, springs, spikes,
// star posts, moving platforms, debris, explosions, animals, capsule, chaos emeralds)
// plus the G.CustomObjects / G.Badniks / G.Bosses registries and G.makeObject factory.
// Zone-specific objects live in js/objects/ice-cap.js and js/objects/lava-reef.js.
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
  G.ObjectHelpers = { TAU, sgn, clamp, overlap, touchable, hitsPlayer };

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

  // ------------------------------------------------------------------ ring --
  // S3K Obj_Attracted_Ring: when Sonic holds the Electric/Lightning Shield ('thunder'),
  // rings within ±64px magnetize and continuously accelerate toward him (0.1875 px/f²,
  // 4x = 0.75 px/f² when reversing axis). Losing the shield turns them into bouncing LostRings.
  class Ring extends Obj {
    constructor(game, x, y) {
      super(game, x, y);
      this.attracted = false; this.vx = 0; this.vy = 0;
    }
    update() {
      const g = this.game, s = g.sonic;
      if (!this.attracted) {
        if (s && s.shield === 'thunder' && !s.super && touchable(s) &&
            Math.abs(s.x - this.x) <= 64 && Math.abs(s.y - this.y) <= 64) {
          this.attracted = true;
          this.vx = 0; this.vy = 0;
          this.always = true;
          this.z = 2;
        }
      }
      if (this.attracted) {
        if (!s || s.shield !== 'thunder' || s.super || s.dead) {
          this.dead = true;
          g.add(new LostRing(g, this.x, this.y, this.vx * 0.5, this.vy * 0.5, s ? s.layer : 1));
          return;
        }
        const ax = (this.x < s.x) ? (this.vx < 0 ? 0.75 : 0.1875) : (this.vx > 0 ? -0.75 : -0.1875);
        const ay = (this.y < s.y) ? (this.vy < 0 ? 0.75 : 0.1875) : (this.vy > 0 ? -0.75 : -0.1875);
        this.vx = clamp(this.vx + ax, -12, 12);
        this.vy = clamp(this.vy + ay, -12, 12);
        this.x += this.vx;
        this.y += this.vy;
        if (touchable(s) && Math.hypot(this.x - s.x, this.y - s.y) <= 14) { this.collect(); return; }
      }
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

  // Authentic S3K Electric/Lightning Shield double-jump sparks (SparkVelocities: ±2, ±2; gravity 0.09375)
  class LightningSpark extends Obj {
    constructor(game, x, y, vx, vy) {
      super(game, x, y);
      this.vx = vx; this.vy = vy; this.t = 0; this.life = 22;
      this.always = true; this.z = 4;
    }
    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.vy += 0.09375;
      if (++this.t >= this.life) this.dead = true;
    }
    draw(ctx) {
      if ((this.t % 3) === 2) return; // S3K Anim - Lightning Shield spark flicker
      G.blit(ctx, (this.t & 4) ? 'shield_spark1' : 'shield_spark0', this.x, this.y);
    }
  }
  G.spawnLightningSparks = function (game, x, y) {
    const vels = [[-2, -2], [2, -2], [-2, 2], [2, 2]];
    for (let i = 0; i < vels.length; i++) {
      game.add(new LightningSpark(game, x, y, vels[i][0], vels[i][1]));
    }
  };

  // --------------------------------------------------------------- monitor --
  const ELEMENTAL_SHIELDS = ['bubble', 'thunder', 'flame'];
  function resolveMonitorItem(item, props) {
    const raw = (props && props.shieldType) || item || 'ring';
    if (raw === 'shield') {
      if (props && props.fixed) return 'bubble';
      return ELEMENTAL_SHIELDS[Math.floor(Math.random() * ELEMENTAL_SHIELDS.length)];
    }
    if (raw === 'water' || raw === 'bubble') return 'bubble';
    if (raw === 'electric' || raw === 'lightning' || raw === 'thunder') return 'thunder';
    if (raw === 'fire' || raw === 'flame') return 'flame';
    return raw;
  }

  class Monitor extends Obj {
    constructor(game, x, y, item, props) {
      super(game, x, y);
      this.rawItem = item || 'ring';
      this.item = resolveMonitorItem(this.rawItem, props);
      this.broken = false; this.t = 0; this.rec = {}; this.breaker = null; this.applied = false;
      this.solid(x - 14, y - 32, 28, 32);
    }
    iconKey() {
      return this.item === 'bubble' ? 'shield' : this.item;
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
        case 'shield':
        case 'bubble': p.equipShield('bubble'); g.sfx('shield_bubble'); break;
        case 'thunder': p.equipShield('thunder'); g.sfx('shield_thunder'); break;
        case 'flame': p.equipShield('flame'); g.sfx('shield_flame'); break;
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
      const key = this.iconKey();
      if (!this.broken) {
        const name = (this.game.frame & 31) === 31 ? 'monitor_static' : 'monitor_' + key;
        G.blit(ctx, name, this.x, this.y);
        return;
      }
      G.blit(ctx, 'monitor_broken', this.x, this.y);
      if (this.t < 36) {
        const yy = Math.round(this.y - 21 - Math.min(24, this.t));
        G.blit(ctx, 'monitor_icon_' + key, this.x, yy);
      }
    }
  }

  // ---------------------------------------------------------------- spring --
  // Authentic Sonic 3 & Knuckles Yellow (power=10) and Red (power=16) springs across
  // all orientations: up (floor), down (ceiling), right/left (wall), diag_ur/diag_ul (45°).
  // Bounce timeline follows Anim - Spring.asm: compressed (2f) -> rest (2f) -> extended (8f) -> rest.
  class Spring extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      this.color = (props && props.color) === 'red' ? 'red' : 'yellow';
      this.dir = (props && props.dir) || 'up';
      this.power = (props && props.power) || (this.color === 'red' ? 16 : 10);
      this.anim = 0;
      this.cooldown = new WeakMap();
      if (this.dir === 'up') this.solid(x - 14, y - 16, 28, 16, true);
      else if (this.dir === 'down') this.solid(x - 14, y, 28, 16);
      else if (this.dir === 'right') this.solid(x, y - 14, 16, 28);
      else if (this.dir === 'left') this.solid(x - 16, y - 14, 16, 28);
    }
    onLand(p) { if (this.dir === 'up' && this.canTrigger(p)) this.launch(p); }
    onPush(p, dir) {
      if (((this.dir === 'right' && dir < 0) || (this.dir === 'left' && dir > 0)) && this.canTrigger(p)) {
        this.launch(p);
        return true;
      }
      return false;
    }
    canTrigger(p) { return this.game.frame >= (this.cooldown.get(p) || 0); }
    update() {
      if (this.anim > 0) this.anim--;
      for (const p of this.players) {
        if (!touchable(p) || !this.canTrigger(p)) continue;
        if (this.dir === 'up') {
          if (p.grounded && p.groundObj === this) { this.launch(p); continue; }
          const footY = p.y + p.hr;
          if (p.ysp >= 0 && Math.abs(p.x - this.x) < 16 && footY >= this.y - 16 && footY <= this.y + 2) {
            this.launch(p);
          }
        } else if (this.dir === 'down') {
          const headY = p.y - p.hr;
          if (p.ysp <= 1 && Math.abs(p.x - this.x) < 16 && headY <= this.y + 18 && headY >= this.y - 2) {
            this.launch(p);
          }
        } else if (this.dir === 'right') {
          if (p.x - p.wr <= this.x + 17 && p.x + p.wr >= this.x + 4 && Math.abs(p.y - this.y) < 18) {
            this.launch(p);
          }
        } else if (this.dir === 'left') {
          if (p.x + p.wr >= this.x - 17 && p.x - p.wr <= this.x - 4 && Math.abs(p.y - this.y) < 18) {
            this.launch(p);
          }
        } else if (this.dir === 'diag_ur' || this.dir === 'diag_ul') {
          const cx = this.x + (this.dir === 'diag_ur' ? 2 : -2), cy = this.y - 12;
          if (overlap(p.x, p.y, p.wr + 2, p.hr, cx, cy, 13, 13)) this.launch(p);
        }
      }
    }
    launch(p) {
      this.cooldown.set(p, this.game.frame + 6);
      if (this.dir === 'up') p.springUp(this.y - 8, this.power);
      else if (this.dir === 'down') p.springDown(this.y + 16, this.power);
      else if (this.dir === 'right' || this.dir === 'left') p.springSide(this.dir === 'right' ? 1 : -1, this.power);
      else if (this.dir === 'diag_ur' || this.dir === 'diag_ul') p.springDiag(this.dir === 'diag_ur' ? 1 : -1, this.power);
      this.anim = 12;
      this.game.sfx('spring');
    }
    spriteName() {
      const suf = this.anim >= 11 ? '_comp' : (this.anim >= 1 && this.anim <= 8 ? '_up' : '');
      const orient = this.dir === 'down' ? '_down'
        : (this.dir === 'right' || this.dir === 'left') ? '_side'
        : (this.dir === 'diag_ur' || this.dir === 'diag_ul') ? '_diag'
        : '';
      return 'spring_' + this.color + orient + suf;
    }
    draw(ctx) {
      const flip = this.dir === 'left' || this.dir === 'diag_ul';
      G.blit(ctx, this.spriteName(), this.x, this.y, flip ? { flip: true } : undefined);
    }
  }

  // ---------------------------------------------------------------- spikes --
  class Spikes extends Obj {
    constructor(game, x, y) { super(game, x, y); this.solid(x - 16, y - 16, 32, 16); }
    onLand(p) { p.takeDamage(this.x, this.game); }
    update() { for (const p of this.players) if (p.grounded && p.groundObj === this) p.takeDamage(this.x, this.game); }
    draw(ctx) { G.blit(ctx, 'spikes', this.x, this.y); }
  }

  // ------------------------------------------------------------ star post ---
  // Authentic Sonic 3 & Knuckles Star Post (Obj_StarPost, Map_StarPost, Ani_Starpost):
  // - Idle: 16x64 metallic striped post with red star orb (checkpoint_off, frame 0)
  // - Spin: 32 frames ($20), detached orb (checkpoint_ball, frame 2) orbits radius 12px
  //   around (x, y - 44) at -16 byte-angle/frame (2 full revolutions) over checkpoint_headless
  // - Active: flashes checkpoint_off (red) <-> checkpoint_on (gold) every 4 frames
  // - Bonus Halo: passing with >= 20 rings spawns 4 orbiting S3 stars above the post in one of
  //   3 distinct styles cycling every 15 rings (20-34 pure white, 35-49 alternating white & red,
  //   50-64 electric blue, repeating every 45 rings). Jumping into the halo invokes
  //   game.enterBonusStage(halo, player) (currently awards +20 rings as a placeholder).
  const STARPOST_MIN_RINGS = 20;
  const STARPOST_RING_STEP = 15;
  const STARPOST_BONUS_TYPES = ['white', 'red_white', 'blue'];
  const STARPOST_PLACEHOLDER_RINGS = 20;
  const HALO_SHARD_COLORS = {
    white: ['#fcfcfc', '#d8d8fc', '#b4b4d8'],
    red_white: ['#fcfcfc', '#fc0000', '#fc6c6c', '#d8d8fc'],
    blue: ['#b4fcfc', '#246cfc', '#6c90fc', '#0024b4'],
  };

  class BonusPopup extends Obj {
    constructor(game, x, y, text, bonusType) {
      super(game, x, y);
      this.text = text || ('+' + STARPOST_PLACEHOLDER_RINGS);
      this.bonusType = bonusType || 'white';
      this.t = 0; this.life = 48; this.always = true; this.z = 5;
    }
    update() {
      this.t++;
      if (this.t < 24) this.y -= 0.75;
      if (this.t >= this.life) this.dead = true;
    }
    draw(ctx) {
      if (this.t > 34 && (this.t & 1)) return;
      const col = this.bonusType === 'blue' ? '#6cd8ff'
        : this.bonusType === 'red_white' ? ((this.t & 4) ? '#ff6c6c' : '#fcfcfc')
        : '#fcfc48';
      const w = G.textWidth ? G.textWidth(this.text, 1) : this.text.length * 8;
      if (G.drawText) G.drawText(ctx, this.text, this.x - w / 2, this.y - 4, col, '#000000', 1);
    }
  }

  class StarPostHalo extends Obj {
    constructor(game, x, y, bonusType, post) {
      super(game, x, y);
      this.bonusType = STARPOST_BONUS_TYPES.indexOf(bonusType) >= 0 ? bonusType : 'white';
      this.post = post || null;
      this.timer = 0;
      this.expandFrames = 40;
      this.openFrame = 32;
      this.shrinkStart = 400;
      this.life = 460;
      this.entered = false;
      this.always = true;
      this.z = 3;
      this.angles = [0, 64, 128, 192]; // 4 stars spaced 90 deg ($40 in 256-step S3 circle)
    }
    static bonusTypeForRings(rings) {
      if (rings < STARPOST_MIN_RINGS) return null;
      const band = Math.floor((rings - STARPOST_MIN_RINGS) / STARPOST_RING_STEP) % STARPOST_BONUS_TYPES.length;
      return STARPOST_BONUS_TYPES[band];
    }
    scale() {
      if (this.timer < this.expandFrames) return this.timer / this.expandFrames;
      if (this.timer > this.shrinkStart) return Math.max(0, (this.life - this.timer) / (this.life - this.shrinkStart));
      return 1;
    }
    isEnterable() {
      return !this.dead && !this.entered && this.timer >= this.openFrame && this.timer < this.life - 10;
    }
    starColorKey(i) {
      if (this.bonusType === 'red_white') return (i & 1) === 0 ? 'white' : 'red';
      if (this.bonusType === 'blue') return 'blue';
      return 'white';
    }
    starPositions() {
      const sc = this.scale();
      const out = [];
      for (let i = 0; i < 4; i++) {
        const theta = this.angles[i];
        const rad = (theta & 255) * TAU / 256;
        const rx = 32 * Math.cos(rad);
        const ry = 8 * Math.sin(rad);
        // S3K loc_2D50A 3D wobbling precession tilt across 4 full revolutions
        const d2 = (theta >> 5) & 31;
        const sign = d2 > 16 ? -1 : 1;
        let k = d2 & 15;
        if (k > 8) k = 16 - k;
        const tiltY = sign * rx * (k / 20);
        const phase = ((this.timer + i * 2) >> 1) & 3;
        const sizeIdx = phase === 3 ? 1 : phase;
        const color = this.starColorKey(i);
        out.push({
          x: this.x + rx * sc,
          y: this.y + (ry + tiltY) * sc,
          depth: ry,
          color,
          sprite: 'starpost_star_' + color + sizeIdx,
        });
      }
      return out;
    }
    update() {
      for (let i = 0; i < 4; i++) this.angles[i] += 10; // S3K +$0A byte-angle/frame
      this.timer++;
      if (this.timer >= this.life) { this.dead = true; return; }
      if (this.isEnterable()) {
        const s = this.game.sonic;
        if (s && touchable(s) && overlap(s.x, s.y, s.wr + 4, s.hr, this.x, this.y, 20, 14)) {
          this.enter(s);
        }
      }
    }
    enter(p) {
      if (this.entered) return;
      this.entered = true;
      this.dead = true;
      const stars = this.starPositions();
      for (let i = 0; i < stars.length; i++) {
        this.game.add(new Sparkle(this.game, stars[i].x, stars[i].y));
      }
      G.shards(this.game, this.x, this.y, 16, HALO_SHARD_COLORS[this.bonusType] || HALO_SHARD_COLORS.white, {
        speed: 3.0, up: 1.0, g: 0.06, w: 28, h: 12, size: 2,
      });
      if (this.game.enterBonusStage) this.game.enterBonusStage(this, p);
      else this.game.collectRing(STARPOST_PLACEHOLDER_RINGS);
    }
    draw(ctx) {
      const stars = this.starPositions();
      stars.sort((a, b) => a.depth - b.depth);
      for (let i = 0; i < stars.length; i++) {
        G.blit(ctx, stars[i].sprite, stars[i].x, stars[i].y);
      }
    }
  }
  StarPostHalo.MIN_RINGS = STARPOST_MIN_RINGS;
  StarPostHalo.RING_STEP = STARPOST_RING_STEP;
  StarPostHalo.BONUS_TYPES = STARPOST_BONUS_TYPES;
  StarPostHalo.PLACEHOLDER_RING_REWARD = STARPOST_PLACEHOLDER_RINGS;

  class Checkpoint extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      this.on = !!(props && props.on);
      this.spinning = false;
      this.spinT = this.on ? 32 : 0;
      this.spinAngle = 0;
      this.flashT = 0;
      this.t = this.on ? 32 : 0;
      this.id = props && props.id;
      this.bonusTypeOverride = (props && props.bonusType) || null;
      this.halo = null;
    }
    ballPos() {
      // S3K loc_2D12E: orbits radius 12px ($C00 >> 8) around (x, y - 44), starting straight up (y - 56)
      const rad = ((this.spinAngle - 64) & 255) * TAU / 256;
      return {
        x: this.x + 12 * Math.cos(rad),
        y: (this.y - 44) + 12 * Math.sin(rad),
      };
    }
    spriteName() {
      if (!this.on) return 'checkpoint_off';
      if (this.spinning) return 'checkpoint_headless';
      return ((this.flashT >> 2) & 1) ? 'checkpoint_on' : 'checkpoint_off';
    }
    update() {
      if (!this.on) {
        for (const p of this.players) {
          if (touchable(p) && Math.abs(p.x - this.x) < 10 && p.y > this.y - 68 && p.y < this.y + 4) {
            this.activate();
            break;
          }
        }
      } else if (this.spinning) {
        this.spinAngle = (this.spinAngle - 16) & 255;
        this.spinT++;
        this.t = this.spinT;
        if (this.spinT >= 32) {
          this.spinning = false;
          this.flashT = 0;
        }
      } else {
        this.flashT++;
      }
    }
    activate() {
      this.on = true;
      this.spinning = true;
      this.spinT = 0;
      this.spinAngle = 0;
      this.t = 0;
      this.flashT = 0;
      this.game.setCheckpoint(this);
      this.game.sfx('checkpoint');
      if (this.game.rings >= STARPOST_MIN_RINGS) {
        const bonusType = this.bonusTypeOverride || StarPostHalo.bonusTypeForRings(this.game.rings);
        if (bonusType) {
          this.halo = this.game.add(new StarPostHalo(this.game, this.x, this.y - 78, bonusType, this));
        }
      }
    }
    draw(ctx) {
      G.blit(ctx, this.spriteName(), this.x, this.y);
      if (this.spinning) {
        const bp = this.ballPos();
        G.blit(ctx, 'checkpoint_ball', bp.x, bp.y);
      }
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

  class Debris extends Obj {
    constructor(game, sprite, x, y, xsp, ysp, spin, flip) { super(game, x, y); this.sprite = sprite; this.xsp = xsp; this.ysp = ysp; this.spin = spin; this.flip = !!flip; this.a = 0; this.life = 90; this.always = true; this.z = 2; }
    update() { this.x += this.xsp; this.y += this.ysp; this.ysp += 0.21875; this.a += this.spin; if (--this.life <= 0) this.dead = true; }
    draw(ctx) { G.blit(ctx, this.sprite, this.x, this.y, { angle: this.a, flip: this.flip }); }
  }

  // ------------------------------------------------------------- explosion --
  // Authentic Sonic 3 & Knuckles explosions:
  // - kind='enemy' (default — Monitors & Badniks): Obj_Explosion (Map_Explosion, 5 frames: 4+8+8+8+8 = 36f)
  // - kind='boss' (Bosses & Egg Capsules): Obj_BossExplosion (Map_BossExplosion, 6 frames: 2+2+3+4+5+5 = 21f)
  const ENEMY_EXP_STEPS = [4, 12, 20, 28, 36];
  const BOSS_EXP_STEPS = [2, 4, 7, 11, 16, 21];
  class Explosion extends Obj {
    constructor(game, x, y, kind) {
      super(game, x, y);
      this.kind = kind === 'boss' ? 'boss' : 'enemy';
      this.t = 0; this.always = true; this.z = 4;
    }
    spriteName() {
      const steps = this.kind === 'boss' ? BOSS_EXP_STEPS : ENEMY_EXP_STEPS;
      const prefix = this.kind === 'boss' ? 'boss_explosion' : 'explosion';
      for (let i = 0; i < steps.length; i++) if (this.t < steps[i]) return prefix + i;
      return prefix + (steps.length - 1);
    }
    update() {
      const dur = this.kind === 'boss' ? 21 : 36;
      if (++this.t >= dur) this.dead = true;
    }
    draw(ctx) { G.blit(ctx, this.spriteName(), this.x, this.y); }
  }
  class BossExplosion extends Explosion {
    constructor(game, x, y) { super(game, x, y, 'boss'); }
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

  // ---------------------------------------------------------------- capsule --
  class Capsule extends Obj {
    constructor(game, x, floorY) {
      super(game, x, floorY - 260);
      this.floorY = floorY; this.state = 'fall'; this.t = 0; this.always = true; this.z = 1; this.animals = 0;
      // Visual yellow switch is 32px wide (x-16..x+16); players cast dual floor sensors at x ± wr
      // (standWR=9, ballWR=7), so buttonHalfW=12 covers the full 32px switch (|dx|<=19 ball / 21 stand)
      // while letting Sonic stand on the outer metal shoulders (e.g. x±22) at y-64 without opening.
      this.buttonHalfW = 12;
      this.buttonProxy = { capsule: this, onLand: (p) => this.onButtonLand(p) };
      this.solid(x - 28, this.y - 64, 56, 64);
      this.buttonDyn = this.level.addDyn(this.buttonProxy, { platform: true });
      this.syncColliders();
    }
    get buttonTopY() { return this.state === 'open' ? this.y - 73 : this.y - 80; }
    syncColliders() {
      if (this.dyn) this.dyn.set(this.x - 28, this.y - 64, 56, 64);
      if (this.buttonDyn) {
        const topY = this.buttonTopY;
        this.buttonDyn.set(this.x - this.buttonHalfW, topY, this.buttonHalfW * 2, (this.y - 64) - topY);
      }
    }
    onButtonLand(p) {
      if (this.state === 'idle' && p && !p.dead && !p.noPhysics) this.open();
    }
    destroy() {
      super.destroy();
      if (this.buttonDyn) { this.level.removeDyn(this.buttonDyn); this.buttonDyn = null; }
    }
    update() {
      const g = this.game;
      if (this.state === 'fall') {
        const prevY = this.y;
        this.y += 4;
        if (this.y >= this.floorY) { this.y = this.floorY; this.state = 'idle'; g.sfx('thud'); }
        const dy = this.y - prevY;
        this.syncColliders();
        if (dy !== 0) {
          for (const p of this.players) {
            if (p.grounded && (p.groundObj === this || p.groundObj === this.buttonProxy)) p.y += dy;
          }
        }
        return;
      }
      if (this.state === 'idle') {
        for (const p of this.players) {
          if (p.grounded && p.groundObj === this.buttonProxy && !p.dead && !p.noPhysics) { this.open(); break; }
        }
        return;
      }
      this.t++;
      if (this.t % 10 === 0 && this.animals < 10) {
        this.animals++;
        const zone = this.level && this.level.theme;
        const dir = this.animals % 2 ? 1 : -1;
        const fx = this.x + (Math.random() - 0.5) * 28;
        const fy = this.y - 28;
        if (G.spawnFriend) {
          g.add(G.spawnFriend(g, fx, fy, { dir, zone, index: this.animals - 1 }));
        } else {
          const kind = this.animals % 2 ? 'animal' : 'seal';
          g.add(new Animal(g, fx, fy, dir, kind));
        }
      }
      if (this.t === 200) g.levelClear();
    }
    open() {
      if (this.state === 'open') return;
      this.state = 'open'; this.t = 0;
      this.syncColliders();
      const topY = this.buttonTopY;
      for (const p of this.players) {
        if (p.grounded && p.groundObj === this.buttonProxy) p.y = topY - p.hr;
      }
      this.game.sfx('capsule'); this.game.addScore(100, this.x, this.y - 72);
      this.game.add(new Explosion(this.game, this.x, this.y - 60, 'boss'));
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
          this.game.addScore(1000, this.x, this.y - 12);
          this.game.sfx('emerald');
          this.game.add(new Sparkle(this.game, this.x, this.y));
          return;
        }
      }
    }
    draw(ctx) { G.blit(ctx, 'emerald' + this.index, this.x, this.y); }
  }

  // ------------------------------------------------------------- score popup --
  // Classic Genesis floating score numbers (100, 200, 500, 1000, 10000) in Sonic colors.
  class ScorePopup extends Obj {
    constructor(game, x, y, points) {
      super(game, x, y);
      this.points = points || 100;
      this.ysp = -1.25;
      this.t = 0;
      this.life = 42;
      this.z = 9;
      this.style = ScorePopup.styleFor(this.points);
    }
    static styleFor(points) {
      if (points >= 10000) return 'crimson';
      if (points >= 1000) return 'gold';
      if (points >= 500) return 'sonicBlue';
      return 'chrome';
    }
    update() {
      this.t++;
      if (this.t <= 18) {
        this.y += this.ysp;
        this.ysp *= 0.88;
      }
      if (this.t >= this.life) this.dead = true;
    }
    draw(ctx) {
      // Brief classic blink-out in the final 8 frames
      if (this.t > this.life - 8 && (this.t & 2)) return;
      const text = String(this.points);
      const style = this.points >= 10000 && (this.t & 4) ? 'gold' : this.style;
      const tx = Math.round(this.x - G.textWidth(text, 1) / 2);
      const ty = Math.round(this.y - 4);
      if (G.drawShadedText) G.drawShadedText(ctx, text, tx, ty, style, 1);
      else G.drawText(ctx, text, tx, ty, '#fcfcfc', '#000024', 1);
    }
  }

  // ----------------------------------------------------------- light switch --
  // Sandopolis/Act 2 pullable ceiling light switch: restores level light & banishes ghosts.
  class LightSwitch extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      props = props || {};
      this.chainLen = props.chainLen !== undefined ? props.chainLen : 64;
      this.ceilY = props.ceilY !== undefined ? Math.min(props.ceilY, y - 16) : (y - this.chainLen);
      this.duration = props.duration;
      this.pullOffset = 0;
      this.pulledT = 0;
      this.cool = 0;
      this.always = false;
      this.z = 1;
    }
    update() {
      if (this.cool > 0) this.cool--;
      if (this.pulledT > 0) {
        this.pulledT--;
        this.pullOffset = Math.round(14 * (this.pulledT / 24));
      } else {
        this.pullOffset = 0;
      }
      if (this.cool === 0) {
        for (const p of this.players) {
          if (hitsPlayer(p, this.x, this.y + this.pullOffset, 14, 20)) {
            this.pullOffset = 14;
            this.pulledT = 24;
            this.cool = 45;
            if (this.game.pullLightSwitch) this.game.pullLightSwitch(this.duration);
            G.shards(this.game, this.x, this.y + this.pullOffset, 10, ['#ffffff', '#fff080', '#d8a8ff', '#80f0ff'], { speed: 2.6, up: 2.0 });
            return;
          }
        }
      }
    }
    draw(ctx) {
      const f = this.game.frame;
      const hx = Math.round(this.x);
      const hy = Math.round(this.y + this.pullOffset);
      const topY = Math.round(this.ceilY);
      // Vertical chain links from ceiling mount down to handle
      if (G.sprites && G.sprites.lightswitch_chain) {
        for (let cy = topY + 6; cy < hy - 4; cy += 6) {
          G.blit(ctx, 'lightswitch_chain', hx, cy);
        }
      } else {
        ctx.fillStyle = '#9191B6';
        ctx.fillRect(hx - 1, topY + 4, 2, Math.max(4, hy - topY - 8));
      }
      // Ceiling mount bracket
      if (G.sprites && G.sprites.lightswitch_mount) {
        G.blit(ctx, 'lightswitch_mount', hx, topY);
      } else {
        ctx.fillStyle = '#48486D';
        ctx.fillRect(hx - 8, topY - 2, 16, 8);
      }
      // Glowing handle (pulsing beacon when dim, incandescent when lit/pulled)
      const isLit = this.pulledT > 0 || (this.game.lightLevel !== undefined && this.game.lightLevel > 0.72);
      if (!isLit) {
        const pulse = 0.5 + 0.5 * Math.sin(f * 0.14 + this.x * 0.04);
        ctx.save();
        ctx.fillStyle = 'rgba(255,216,80,' + (0.22 + pulse * 0.24).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(hx, hy, 10 + pulse * 4, 0, TAU); ctx.fill();
        ctx.restore();
      }
      const spName = isLit ? 'lightswitch_handle_on' : 'lightswitch_handle';
      if (G.sprites && G.sprites[spName]) {
        G.blit(ctx, spName, hx, hy);
      } else {
        ctx.fillStyle = isLit ? '#FFFFB6' : '#FFDA24';
        ctx.fillRect(hx - 5, hy - 5, 10, 10);
      }
    }
  }

  // ------------------------------------------------------------------ ghost --
  // Authentic S3&K Sandopolis Hyudoro spectral phantom:
  // STRICTLY UNHITTABLE by Sonic (never calls killBadnik, immune to jumping/rolling/spindash/Insta-Shield).
  // Can ONLY be banished by pulling a LightSwitch (or Super Sonic's glow).
  class Ghost extends Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      props = props || {};
      this.minStage = props.minStage || 0;
      this.banished = false;
      this.banishT = 0;
      this.always = true;
      this.z = 4;
      this.t = 0;
      this.phase = props.phase !== undefined ? props.phase : Math.random() * TAU;
      this.facing = -1;
      this.xsp = 0;
      this.ysp = 0;
      this.lethal = false;
      this.stage = Math.max(this.minStage, (game && game.darknessStage) || 0);
    }
    banish() {
      if (this.banished) return;
      this.banished = true;
      this.banishT = 0;
      this.lethal = false;
      this.ysp = -3.2;
      this.xsp = (this.game && this.game.sonic && this.x < this.game.sonic.x) ? -1.1 : 1.1;
      G.shards(this.game, this.x, this.y, 6, ['#e8d8ff', '#98f0ff', '#ffffff'], { speed: 1.6, up: 1.4, g: 0.04 });
    }
    update() {
      const g = this.game, s = g.sonic;
      this.t++;
      if (this.banished) {
        this.banishT++;
        this.x += this.xsp;
        this.y += this.ysp;
        this.ysp -= 0.08;
        if (this.y < g.cam.y - 40 || this.x < g.cam.x - 64 || this.x > g.cam.x + (G.VIEW_W || 320) + 64 || this.banishT >= 48) {
          this.destroy();
        }
        return;
      }
      const stage = Math.max(this.minStage || 0, g.darknessStage || 0);
      this.stage = stage;
      if (stage <= 0) {
        this.banish();
        return;
      }
      const dx = s.x - this.x;
      const dy = (s.y - (stage === 1 ? 26 : 4)) - this.y;
      const dist = Math.hypot(dx, dy) || 1;
      this.facing = dx >= 0 ? 1 : -1;

      if (stage === 1) {
        // Stage 1: Non-lethal eerie warning wisp drifting near Sonic
        this.lethal = false;
        const spd = 0.65;
        const desiredX = s.x + Math.cos(this.t * 0.025 + this.phase) * 68;
        const desiredY = s.y - 34 + Math.sin(this.t * 0.045 + this.phase) * 20;
        const tx = desiredX - this.x, ty = desiredY - this.y;
        const td = Math.hypot(tx, ty) || 1;
        this.xsp = (tx / td) * Math.min(spd, td * 0.06);
        this.ysp = (ty / td) * Math.min(spd, td * 0.06);
        this.x += this.xsp;
        this.y += this.ysp;
      } else if (stage === 2) {
        // Stage 2: Lethal medium stalker weaving toward Sonic
        this.lethal = true;
        const spd = 1.15;
        this.xsp = (dx / dist) * spd;
        this.ysp = (dy / dist) * spd + Math.sin(this.t * 0.09 + this.phase) * 0.65;
        this.x += this.xsp;
        this.y += this.ysp;
      } else {
        // Stage 3: Full menacing Sandopolis phantom — swooping lethal pursuit
        this.lethal = true;
        const spd = 1.55;
        this.xsp = (dx / dist) * spd;
        this.ysp = (dy / dist) * spd + Math.sin(this.t * 0.11 + this.phase) * 0.9;
        this.x += this.xsp;
        this.y += this.ysp;
      }

      if (this.lethal) {
        const hw = stage >= 3 ? 11 : 8;
        const hh = stage >= 3 ? 13 : 10;
        for (const p of this.players) {
          if (!touchable(p) || p.protected || p.super) continue;
          if (hitsPlayer(p, this.x, this.y, hw, hh)) {
            p.takeDamage(this.x, g);
          }
        }
      }
    }
    draw(ctx) {
      const stage = this.banished ? 1 : Math.max(1, this.stage || Math.max(this.minStage || 0, this.game.darknessStage || 1));
      const frame = (this.t >> 3) & 1;
      const spName = (this.banished || stage === 1) ? ('ghost_small' + frame)
        : (stage === 2 ? ('ghost_med' + frame) : ('ghost_large' + frame));
      const alpha = this.banished ? Math.max(0.15, 0.7 * (1 - this.banishT / 48))
        : (stage === 1 ? 0.65 : stage === 2 ? 0.85 : 0.95);
      // Subtle eerie violet-cyan spectral halo behind active stalker/phantom ghosts
      if (!this.banished && stage >= 2) {
        const r = stage >= 3 ? 18 : 13;
        const pulse = 0.5 + 0.5 * Math.sin(this.t * 0.15 + this.phase);
        ctx.save();
        ctx.fillStyle = stage >= 3
          ? 'rgba(180,72,255,' + (0.16 + pulse * 0.12).toFixed(3) + ')'
          : 'rgba(120,96,255,' + (0.12 + pulse * 0.08).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(Math.round(this.x), Math.round(this.y), r, 0, TAU); ctx.fill();
        ctx.restore();
      }
      G.blit(ctx, spName, this.x, this.y, { flip: this.facing < 0, alpha });
    }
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

  G.registerObject('lightswitch', (game, s) => new LightSwitch(game, s.x, s.y, s));
  G.registerObject('ghost', (game, s) => new Ghost(game, s.x, s.y, s));

  // --------------------------------------------------------------- factory --
  G.makeObject = function (game, s) {
    if (G.CustomObjects[s.type]) return G.CustomObjects[s.type](game, s);
    if (G.Badniks[s.type]) return new G.Badniks[s.type](game, s.x, s.y, s);
    if (G.Bosses[s.type]) return new G.Bosses[s.type](game, s.arena || s, s);
    switch (s.type) {
      case "ring": return new Ring(game, s.x, s.y);
      case "monitor": return new Monitor(game, s.x, s.y, s.item, s);
      case "spring": return new Spring(game, s.x, s.y, s);
      case "spikes": return new Spikes(game, s.x, s.y);
      case "checkpoint": return new Checkpoint(game, s.x, s.y, s);
      case "platform": return new MovingPlatform(game, s.x, s.y, s);
      case "bosstrigger": {
        const BT = (G.Objects && G.Objects.BossTrigger) || G.BossTrigger;
        return BT ? new BT(game, s.x, s.y, s) : null;
      }
      case "emerald": return new ChaosEmerald(game, s.x, s.y, s.index);
      default: return null;
    }
  };

  G.Objects = Object.assign(G.Objects || {}, {
    Obj, Ring, LostRing, Sparkle, LightningSpark, Monitor, Spring, Spikes, Checkpoint, StarPostHalo, BonusPopup,
    MovingPlatform, Debris, Explosion, BossExplosion, Animal, Capsule, ChaosEmerald, ScorePopup,
    LightSwitch, Ghost, Hyudoro: Ghost,
  });

  if (typeof module !== 'undefined' && typeof require === 'function' && typeof __dirname !== 'undefined') {
    try {
      const _p = require('path');
      require(_p.join(__dirname, '..', 'badniks', 'base.js'));
      require(_p.join(__dirname, '..', 'bosses', 'base.js'));
    } catch (e) {}
  }
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
