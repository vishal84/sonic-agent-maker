// badniks/lava-reef.js — Lava Reef Zone badniks (Magmaworm, Pyrexon, Cindermister)
// Creative modifications of Sonic & Knuckles' Fireworm, Rexon, and Toxomister with
// 100% DOM-free simulation (sprites live in js/sprites/lava-reef.js).
(function (G) {
  'use strict';
  const overlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
    Math.abs(ax - bx) < aw + bw && Math.abs(ay - by) < ah + bh;
  const touchable = (p) => !p.dead && !p.noPhysics && !p.hurt;
  const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

  const BaseBadnik = (G.Objects && G.Objects.Badnik) || G.Badnik || (G.Objects && G.Objects.Obj);
  const BaseObj = (G.Objects && G.Objects.Obj) || BaseBadnik;

  // Authentic 9-bit Sega Genesis volcanic palettes (channel levels: 00 24 48 6D 91 B6 DA FF)
  const FIRE_SHARDS = ['#FF4824', '#FFB624', '#FFDA24', '#B62400'];
  const NECK_SHARDS = ['#DA2424', '#FF6D24', '#DA9148', '#FFDA24'];
  const COPPER_SHARDS = ['#B66D24', '#DA9148', '#48486D', '#FF6D24'];
  const CINDER_SHARDS = ['#6D4848', '#FF6D24', '#FFB624', '#482424'];

  // =========================================================================
  // 1. MAGMAWORM (modified S3&K Fireworm)
  // =========================================================================
  class MagmaEmber extends BaseObj {
    constructor(game, x, y, vx) {
      super(game, x, y);
      this.xsp = vx || 0;
      this.ysp = -0.6;
      this.t = 0;
      this.life = 140;
      this.always = true;
      this.z = 3;
    }

    update() {
      const g = this.game;
      const L = this.level;
      this.t++;
      if (--this.life <= 0) {
        this.destroy();
        return;
      }
      const prevY = this.y;
      this.ysp = Math.min(this.ysp + 0.065, 2.4);
      this.x += this.xsp + Math.sin(this.t * 0.18) * 0.25;
      this.y += this.ysp;

      if (L && this.y > L.height + 32) {
        this.destroy();
        return;
      }
      if (this.t > 6 && this.ysp > 0 && L && L.raycast) {
        const originY = prevY - 3;
        const hit = L.raycast(this.x, originY, 0, 1, (this.y - originY) + 4, 1, {});
        if (hit) {
          if (G.shards) G.shards(g, this.x, hit.y - 2, 3, FIRE_SHARDS, { speed: 1.4, up: 1.4, size: 2 });
          this.destroy();
          return;
        }
      }
      for (const p of this.players) {
        if (!touchable(p) || p.protected) continue;
        if (overlap(p.x, p.y, p.wr - 2, p.hr - 4, this.x, this.y, 4, 4)) {
          p.takeDamage(this.x, g, { fire: true });
          if (G.shards) G.shards(g, this.x, this.y, 4, FIRE_SHARDS, { speed: 1.6, up: 1.5, size: 2 });
          this.destroy();
          return;
        }
      }
    }

    draw(ctx) {
      G.blit(ctx, 'magmaworm_ember', this.x, this.y);
    }
  }

  class Magmaworm extends BaseBadnik {
    constructor(game, x, y, props) {
      super(game, x, y, props);
      props = props || {};
      this.x0 = x;
      this.y0 = y;
      this.dir = props.dir !== undefined && props.dir !== 0 ? (props.dir > 0 ? 1 : -1) : -1;
      this.ampY = props.ampY !== undefined ? props.ampY : 72;
      this.period = Math.max(90, props.period !== undefined ? props.period : 150);
      this.offset = props.offset !== undefined ? props.offset : 0;

      // Phase durations: 35f submerged telegraph, 75f parabolic leap, remaining pause (40f at period=150)
      this.submergeDur = this.period >= 130 ? 35 : Math.max(20, Math.round(this.period * 35 / 150));
      this.leapDur = this.period >= 130 ? 75 : Math.max(45, Math.round(this.period * 75 / 150));
      this.pauseDur = Math.max(15, this.period - this.submergeDur - this.leapDur);

      this.arcDX = 88;
      this.state = 'submerged';
      this.t = 0;
      this.frame = 0;
      this.emberShed = false;
      this.diveX = this.x0 + this.dir * this.arcDX;
      this.trail = [];
      this.orbs = [];
      this.z = 2;

      // Apply optional phase offset cleanly
      const total = this.submergeDur + this.leapDur + this.pauseDur;
      const off = ((Math.floor(this.offset) % total) + total) % total;
      if (off < this.submergeDur) {
        this.state = 'submerged';
        this.t = off;
      } else if (off < this.submergeDur + this.leapDur) {
        this.state = 'leap';
        this.t = off - this.submergeDur;
        this.emberShed = (this.t / this.leapDur) >= 0.5;
        // Backfill trail history so articulated body orbs start smoothly positioned
        for (let k = Math.max(0, this.t - 24); k <= this.t; k++) {
          const u = k / this.leapDur;
          this.trail.unshift({
            x: this.x0 + this.dir * this.arcDX * u,
            y: this.y0 - 4 * this.ampY * u * (1 - u),
          });
        }
        const head = this.trail[0];
        if (head) { this.x = head.x; this.y = head.y; }
      } else {
        this.state = 'pause';
        this.t = off - this.submergeDur - this.leapDur;
        this.x = this.x0;
        this.y = this.y0;
      }
      this._syncOrbs();
    }

    get cy() { return this.y; }

    _syncOrbs() {
      this.orbs.length = 0;
      const delays = [5, 10, 15, 20];
      for (let i = 0; i < delays.length; i++) {
        const pt = this.trail[delays[i]];
        if (pt && pt.y <= this.y0 + 4) {
          this.orbs.push(pt);
        }
      }
    }

    update() {
      const g = this.game;
      this.frame++;

      if (this.state === 'submerged') {
        this.x = this.x0;
        this.y = this.y0;
        this.trail.length = 0;
        this.orbs.length = 0;
        if (++this.t >= this.submergeDur) {
          this.state = 'leap';
          this.t = 0;
          this.emberShed = false;
          this.diveX = this.x0 + this.dir * this.arcDX;
          if (G.shards) {
            G.shards(g, this.x0, this.y0 - 2, 5, FIRE_SHARDS, { speed: 1.8, up: 2.8, w: 10, h: 4 });
          }
        }
        return;
      }

      if (this.state === 'leap') {
        this.t++;
        const u = Math.min(1, this.t / this.leapDur);
        this.x = this.x0 + this.dir * this.arcDX * u;
        this.y = this.y0 - 4 * this.ampY * u * (1 - u);
        this.trail.unshift({ x: this.x, y: this.y });
        if (this.trail.length > 26) this.trail.length = 26;

        // Shed falling MagmaEmber spark at parabolic apex (progress ~ 0.5)
        if (!this.emberShed && u >= 0.5) {
          this.emberShed = true;
          g.add(new MagmaEmber(g, this.x, this.y + 4, this.dir * 0.4));
          if (G.shards) {
            G.shards(g, this.x, this.y, 4, FIRE_SHARDS, { speed: 1.6, up: 1.4, size: 2 });
          }
        }

        this._syncOrbs();

        // Transition to brief dive/pause at end of parabolic arc
        if (this.t >= this.leapDur) {
          this.diveX = this.x0 + this.dir * this.arcDX;
          this.state = 'pause';
          this.t = 0;
          if (G.shards) {
            G.shards(g, this.diveX, this.y0 - 2, 4, FIRE_SHARDS, { speed: 1.5, up: 2.0, w: 10, h: 4 });
          }
        }
      } else {
        // 'pause': trailing orbs finish diving smoothly into magma, then flip dir & re-submerge
        this.t++;
        if (this.t <= 22) {
          this.trail.unshift({ x: this.diveX, y: this.y0 + this.t * 3.2 });
          if (this.trail.length > 26) this.trail.length = 26;
        } else {
          this.trail.length = 0;
        }
        this._syncOrbs();
        this.x = this.x0;
        this.y = this.y0;
        if (this.t >= this.pauseDur) {
          this.dir = -this.dir;
          this.trail.length = 0;
          this.orbs.length = 0;
          this.state = 'submerged';
          this.t = 0;
        }
      }

      // Dual hitboxes: Armored Head (vulnerable while leaping) checked before fiery body orbs
      const headActive = this.state === 'leap' && this.y <= this.y0 + 4;
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;
        if (headActive && overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, this.y, 10, 10)) {
          if (p.canHurtEnemies) {
            if (G.shards) {
              G.shards(g, this.x, this.y, 10, FIRE_SHARDS, { speed: 2.8, up: 2.5 });
              for (const orb of this.orbs) {
                G.shards(g, orb.x, orb.y, 3, FIRE_SHARDS, { speed: 2.0, up: 2.0, size: 2 });
              }
            }
            g.killBadnik(this, p);
            return;
          }
          p.takeDamage(this.x, g);
          continue;
        }
        if (!p.protected) {
          for (let i = 0; i < this.orbs.length; i++) {
            const orb = this.orbs[i];
            if (overlap(p.x, p.y, p.wr - 2, p.hr - 4, orb.x, orb.y, 6, 6)) {
              p.takeDamage(orb.x, g, { fire: true });
              break;
            }
          }
        }
      }
    }

    draw(ctx) {
      if (this.state === 'submerged') {
        const fast = this.t > this.submergeDur - 14;
        const rf = fast ? ((this.frame >> 1) & 1) : ((this.frame >> 3) & 1);
        G.blit(ctx, 'magmaworm_ripple' + rf, this.x0, this.y0);
        return;
      }
      // Show vent ripple briefly on launch or dive
      if (this.state === 'leap' && this.t < 18) {
        G.blit(ctx, 'magmaworm_ripple' + ((this.frame >> 2) & 1), this.x0, this.y0);
      } else if (this.state === 'pause' && this.t <= 22) {
        G.blit(ctx, 'magmaworm_ripple' + ((this.frame >> 2) & 1), this.diveX, this.y0);
      }
      // Draw trailing incandescent fiery body orbs back-to-front
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const orb = this.orbs[i];
        const bf = ((this.frame >> 2) + i) & 1;
        G.blit(ctx, 'magmaworm_body' + bf, orb.x, orb.y);
      }
      // Draw armored horned head during leap
      if (this.state === 'leap') {
        const hf = (this.frame >> 3) & 1;
        G.blit(ctx, 'magmaworm_head' + hf, this.x, this.y, { flip: this.dir > 0 });
      }
    }
  }

  // =========================================================================
  // 2. PYREXON (modified S3&K Rexon)
  // =========================================================================
  class CinderBall extends BaseObj {
    constructor(game, x, y, xsp, ysp) {
      super(game, x, y);
      this.xsp = xsp;
      this.ysp = ysp;
      this.bounces = 0;
      this.t = 0;
      this.life = 240;
      this.always = true;
      this.z = 3;
    }

    update() {
      const g = this.game;
      const L = this.level;
      this.t++;
      if (--this.life <= 0) {
        this.destroy();
        return;
      }

      const prevX = this.x;
      const prevY = this.y;
      this.ysp = Math.min(this.ysp + 0.14, 7.0);
      this.x += this.xsp;
      this.y += this.ysp;

      if (L && this.y > L.height + 32) {
        this.destroy();
        return;
      }

      // Terrain floor bounce (bounces once with orange sparks, burns out on second impact)
      if (L && L.raycast && this.ysp > 0) {
        const originY = prevY - 4;
        const hit = L.raycast(this.x, originY, 0, 1, (this.y - originY) + 5, 1, {});
        if (hit) {
          if (this.bounces === 0) {
            this.bounces = 1;
            this.y = hit.y - 5;
            this.ysp = -Math.max(2.8, Math.min(4.4, Math.abs(this.ysp) * 0.78));
            this.xsp *= 0.9;
            if (G.shards) G.shards(g, this.x, hit.y - 2, 7, FIRE_SHARDS, { speed: 2.3, up: 2.4 });
          } else {
            if (G.shards) G.shards(g, this.x, hit.y - 2, 6, FIRE_SHARDS, { speed: 1.8, up: 1.6 });
            this.destroy();
            return;
          }
        }
      }

      // Solid wall check
      if (L && L.raycast && this.xsp !== 0) {
        const d = sgn(this.xsp);
        const wHit = L.raycast(prevX, this.y, d, 0, Math.abs(this.x - prevX) + 5, 1, { noPlatform: true });
        if (wHit) {
          if (this.bounces === 0) {
            this.bounces = 1;
            this.x = wHit.x - d * 5;
            this.xsp = -this.xsp * 0.8;
            if (G.shards) G.shards(g, wHit.x, this.y, 6, FIRE_SHARDS, { speed: 2.0, up: 1.8 });
          } else {
            if (G.shards) G.shards(g, wHit.x, this.y, 5, FIRE_SHARDS, { speed: 1.6, up: 1.4 });
            this.destroy();
            return;
          }
        }
      }

      // Hurt unprotected players
      for (const p of this.players) {
        if (!touchable(p) || p.protected) continue;
        if (overlap(p.x, p.y, p.wr - 2, p.hr - 4, this.x, this.y, 5, 5)) {
          p.takeDamage(this.x, g, { fire: true });
          if (G.shards) G.shards(g, this.x, this.y, 6, FIRE_SHARDS, { speed: 2.0, up: 1.6 });
          this.destroy();
          return;
        }
      }
    }

    draw(ctx) {
      G.blit(ctx, 'cinder_ball' + ((this.t >> 2) & 1), this.x, this.y, { flip: this.xsp > 0 });
    }
  }

  class Pyrexon extends BaseBadnik {
    constructor(game, x, y, props) {
      super(game, x, y, props);
      props = props || {};
      const L = game && game.level;
      if (L && L.raycast) {
        const hit = L.raycast(x, y - 16, 0, 1, 36, 1, {});
        if (hit) this.y = hit.y;
      }
      this.dir = props.dir !== undefined && props.dir !== 0 ? (props.dir > 0 ? 1 : -1) : -1;
      this.state = 'idle';
      this.t = 0;
      this.cool = 12;
      this.frame = 0;
      this.lunge = 0;
      this.headX = this.x + this.dir * 14;
      this.headY = this.y - 42;
      this.neck = [];
      this.z = 2;
      this._updatePose();
    }

    get cy() { return this.headY; }

    _updatePose() {
      const sway = Math.sin(this.frame * 0.065);
      const bob = Math.cos(this.frame * 0.095);
      let recoil = 0;
      let shudder = 0;
      if (this.state === 'charge') {
        const u = Math.min(1, this.t / 26);
        recoil = 12 * Math.sin(u * Math.PI * 0.5);
        if (this.t >= 18) shudder = ((this.frame >> 1) & 1) ? 1 : -1;
      }
      if (this.lunge > 0) this.lunge = Math.max(0, this.lunge - 0.8);

      const reach = 14 + this.lunge - recoil;
      this.headX = this.x + this.dir * reach + sway * 2.5 + shudder;
      this.headY = this.y - 42 + bob * 3 - recoil * 0.3;

      // Quadratic Bezier curve from bronze collar base up to fanged draconic head
      const p0x = this.x;
      const p0y = this.y - 9;
      const p1x = this.x - this.dir * (6 + recoil * 0.4) + sway * 3.5;
      const p1y = this.y - 26;
      const p2x = this.headX;
      const p2y = this.headY;

      this.neck.length = 0;
      for (let k = 0; k < 4; k++) {
        const s = (k + 1) / 5;
        const om = 1 - s;
        this.neck.push({
          x: om * om * p0x + 2 * om * s * p1x + s * s * p2x,
          y: om * om * p0y + 2 * om * s * p1y + s * s * p2y,
        });
      }
    }

    _nearestPlayerInRange(range) {
      let best = null;
      let bestD = range;
      const refY = this.y - 28;
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const d = Math.hypot(p.x - this.x, p.y - refY);
        if (d <= bestD) {
          bestD = d;
          best = p;
        }
      }
      return best;
    }

    update() {
      const g = this.game;
      this.frame++;

      if (this.state === 'idle') {
        if (this.cool > 0) this.cool--;
        const target = this._nearestPlayerInRange(190);
        if (target) {
          if (Math.abs(target.x - this.x) > 4) this.dir = target.x < this.x ? -1 : 1;
          if (this.cool <= 0) {
            this.state = 'charge';
            this.t = 0;
          }
        }
      } else if (this.state === 'charge') {
        const target = this._nearestPlayerInRange(220);
        if (target && this.t < 10 && Math.abs(target.x - this.x) > 4) {
          this.dir = target.x < this.x ? -1 : 1;
        }
        if (++this.t >= 26) {
          this.state = 'fire';
          this.t = 0;
        }
      } else if (this.state === 'fire') {
        // Spit bouncing CinderBall with gravity and transition to 80f cooldown
        const mx = this.headX + this.dir * 10;
        const my = this.headY + 1;
        g.add(new CinderBall(g, mx, my, this.dir * 2.6, -1.8));
        g.sfx('fireball');
        if (G.shards) G.shards(g, mx, my, 4, FIRE_SHARDS, { speed: 1.8, up: 1.0, vx: this.dir * 1.2, size: 2 });
        this.lunge = 8;
        this.state = 'cooldown';
        this.t = 0;
      } else {
        // 'cooldown' (80f)
        if (++this.t >= 80) {
          this.state = 'idle';
          this.t = 0;
          this.cool = 0;
        }
      }

      this._updatePose();

      // Dual hitboxes: check vulnerable head first, then neck segments & bronze collar base
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;

        // Head (11x10): vulnerable to jumping/rolling/Insta-Shield; uncurled touch hurts
        if (overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.headX, this.headY, 11, 10)) {
          if (p.canHurtEnemies) {
            if (G.shards) {
              for (let k = 0; k < this.neck.length; k++) {
                G.shards(g, this.neck[k].x, this.neck[k].y, 4, NECK_SHARDS, { speed: 2.6, up: 2.6 });
              }
              G.shards(g, this.headX, this.headY, 6, FIRE_SHARDS, { speed: 2.4, up: 2.4 });
            }
            this.x = this.headX;
            g.killBadnik(this, p);
            return;
          }
          p.takeDamage(this.headX, g);
          continue;
        }

        // Neck segments (6x6) & collar base (12x8): hurt uncurled players only
        if (!p.canHurtEnemies) {
          if (overlap(p.x, p.y, p.wr - 2, p.hr - 4, this.x, this.y - 8, 12, 8)) {
            p.takeDamage(this.x, g);
            continue;
          }
          for (let k = 0; k < this.neck.length; k++) {
            const seg = this.neck[k];
            if (overlap(p.x, p.y, p.wr - 2, p.hr - 4, seg.x, seg.y, 6, 6)) {
              p.takeDamage(seg.x, g);
              break;
            }
          }
        }
      }
    }

    draw(ctx) {
      // Base collar
      G.blit(ctx, 'pyrexon_base', this.x, this.y);
      // 4 articulated neck segments from base to head
      for (let k = 0; k < this.neck.length; k++) {
        G.blit(ctx, 'pyrexon_neck', this.neck[k].x, this.neck[k].y);
      }
      // Head (open glowing jaws while charging or firing)
      const charging = this.state === 'charge' || this.state === 'fire' || this.lunge > 3;
      const headName = charging ? 'pyrexon_head_charge' : 'pyrexon_head';
      G.blit(ctx, headName, this.headX, this.headY, { flip: this.dir > 0 });
    }
  }

  // =========================================================================
  // 3. CINDERMISTER (modified S3&K Toxomister)
  // =========================================================================
  class Cindermister extends BaseBadnik {
    constructor(game, x, y, props) {
      super(game, x, y, props);
      props = props || {};
      const L = game && game.level;
      if (L && L.raycast) {
        const hit = L.raycast(x, y - 16, 0, 1, 36, 1, {});
        if (hit) this.y = hit.y;
      }
      this.period = Math.max(90, props.period !== undefined ? props.period : 170);
      this.offset = props.offset !== undefined ? props.offset : 0;

      // Exact 70 / 30 / 70 split for default period=170
      this.pressDur = Math.max(15, Math.round(this.period * (30 / 170)));
      this.idleDur = Math.floor((this.period - this.pressDur) / 2);
      this.ventDur = this.period - this.pressDur - this.idleDur;

      this.t = 0;
      this.frame = 0;
      this.ventT = 0;
      this.state = this._stateAt(0);
      this.z = 2;
    }

    get cy() { return this.y - 10; }

    _stateAt(ticks) {
      const ph = ((ticks + this.offset) % this.period + this.period) % this.period;
      if (ph < this.idleDur) return 'idle';
      if (ph < this.idleDur + this.pressDur) return 'pressurize';
      return 'vent';
    }

    update() {
      const g = this.game;
      this.frame++;
      const prevState = this.state;
      this.t++;
      this.state = this._stateAt(this.t);

      if (this.state === 'vent') {
        if (prevState !== 'vent') {
          this.ventT = 0;
          g.sfx('geyser');
          if (G.shards) {
            G.shards(g, this.x, this.y - 18, 6, CINDER_SHARDS, {
              speed: 1.5, up: 3.2, g: -0.02, w: 12, h: 4, size: 2,
            });
          }
        } else {
          this.ventT++;
          if ((this.ventT % 14) === 0 && G.shards) {
            G.shards(g, this.x, this.y - 24, 2, FIRE_SHARDS, {
              speed: 0.9, up: 2.6, g: -0.01, w: 14, h: 10, size: 2,
            });
          }
        }
      } else {
        this.ventT = 0;
      }

      // Dual hitboxes: pod dome ALWAYS checked first, then active thermal plume
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;

        // Pod dome (11x10 at y - 10): always vulnerable to p.canHurtEnemies
        if (overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, this.y - 10, 11, 10)) {
          if (p.canHurtEnemies) {
            if (G.shards) {
              G.shards(g, this.x, this.y - 10, 9, COPPER_SHARDS, { speed: 2.6, up: 2.4 });
            }
            g.killBadnik(this, p);
            return;
          }
          p.takeDamage(this.x, g);
          continue;
        }

        // Active thermal plume (y - 68 .. y - 18 -> center y - 43, half-w 11, half-h 25)
        if (this.state === 'vent' && !p.protected) {
          if (overlap(p.x, p.y, p.wr - 2, p.hr - 4, this.x, this.y - 43, 11, 25)) {
            if (p.takeDamage(this.x, g, { fire: true }) && !p.dead) {
              p.grounded = false;
              p.groundObj = null;
              p.ysp = Math.min(p.ysp, -6.5);
            }
          }
        }
      }
    }

    draw(ctx) {
      // Draw rising, swirling 56px thermal column of glowing ash & cinder clouds while venting
      if (this.state === 'vent') {
        const rise = Math.min(1, (this.ventT + 1) / 8);
        const fade = this.ventT > this.ventDur - 8 ? Math.max(0.25, (this.ventDur - this.ventT) / 8) : 1;
        const count = 5;
        for (let i = 0; i < count; i++) {
          const cycle = ((this.ventT * 0.045 + i / count) % 1);
          const h = cycle * 52 * rise;
          const cy = this.y - 20 - h;
          const swirlX = this.x + Math.sin(this.frame * 0.16 + i * 1.35) * (2.5 + cycle * 3.0);
          const spriteIdx = cycle < 0.34 ? 0 : cycle < 0.68 ? 1 : 2;
          const opts = fade < 1 ? { alpha: fade } : undefined;
          G.blit(ctx, 'cinder_cloud' + spriteIdx, swirlX, cy, opts);
        }
      }

      // Draw pressurized copper-and-obsidian pod
      let name = 'cindermister_idle';
      let ox = 0;
      if (this.state === 'pressurize') {
        name = 'cindermister_charge' + ((this.frame >> 2) & 1);
        ox = ((this.frame >> 1) & 1) ? 1 : -1;
      } else if (this.state === 'vent') {
        name = 'cindermister_vent';
      }
      G.blit(ctx, name, this.x + ox, this.y);
    }
  }

  // =========================================================================
  // Registration (G.Badniks + G.Objects)
  // =========================================================================
  const regBadnik = G.registerBadnik || function (type, cls) {
    G.Badniks = G.Badniks || {};
    G.Badniks[type] = cls;
    if (G.Objects) G.Objects[cls.name] = cls;
  };
  regBadnik('magmaworm', Magmaworm);
  regBadnik('pyrexon', Pyrexon);
  regBadnik('cindermister', Cindermister);
  if (G.Objects) {
    G.Objects.Magmaworm = Magmaworm;
    G.Objects.MagmaEmber = MagmaEmber;
    G.Objects.Pyrexon = Pyrexon;
    G.Objects.CinderBall = CinderBall;
    G.Objects.Cindermister = Cindermister;
  }
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
