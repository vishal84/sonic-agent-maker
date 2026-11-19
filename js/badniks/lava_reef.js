// badniks/lava_reef.js — Lava Reef Zone badniks (Magmaworm, Pyrexon, Cindermister)
// Creative modifications of Sonic & Knuckles' Fireworm, Rexon, and Toxomister with
// 100% DOM-free simulation and 9-bit Sega Genesis procedural pixel-art sprites.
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
          p.takeDamage(this.x, g);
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
              p.takeDamage(orb.x, g);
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
          p.takeDamage(this.x, g);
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
            p.takeDamage(this.x, g);
            if (!p.dead) {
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

  // =========================================================================
  // 9-bit Sega Genesis Procedural Sprite Builders (Browser only via G.buildSprites)
  // =========================================================================
  const regSprite = G.registerSpriteBuilder || ((fn) => {
    (G.SpriteBuilders = G.SpriteBuilders || []).push(fn);
  });

  regSprite(function buildLavaReefBadnikSprites() {
    if (!G.Pix || !G.addSprite) return;
    const Pix = G.Pix;
    const add = G.addSprite;

    // Strict 9-bit Genesis RGB palette (levels: 00 24 48 6D 91 B6 DA FF)
    const C = {
      K: '#000000',
      OB0: '#242448', OB1: '#48486D', OB2: '#6D6D91', OB3: '#9191B6', OB4: '#240024',
      CR0: '#6D0000', CR1: '#B62400', CR2: '#DA2424', CR3: '#FF4824',
      OR0: '#B64800', OR1: '#DA6D00', OR2: '#FF6D24', OR3: '#FFB624',
      GD0: '#DA9100', GD1: '#FFDA24',
      WH0: '#FFFF91', WH1: '#FFFFFF',
      CP0: '#482400', CP1: '#914824', CP2: '#B66D24', CP3: '#DA9148', CP4: '#FFB66D',
      AS0: '#482424', AS1: '#6D4848', AS2: '#916D6D', AS3: '#B69191',
    };

    // --- 1. Magmaworm sprites ---
    function magmawormHead(open) {
      const p = new Pix(24, 24);
      // Swept-back volcanic horns (metallic bronze with glowing tips)
      p.poly([[12, 7], [20, 2], [22, 4], [16, 10]], C.CP2);
      p.line(13, 7, 20, 3, 1.4, C.CP4);
      p.set(20, 3, C.GD1); p.set(21, 3, C.WH0);
      p.poly([[15, 11], [22, 9], [21, 12], [16, 14]], C.CP1);
      p.line(16, 11, 21, 10, 1.1, C.CP3);

      // Flame crest flare behind helmet
      if (open) {
        p.tri(16, 7, 22, 6, 19, 11, C.OR2);
        p.tri(17, 13, 22, 15, 17, 17, C.OR3);
      }

      // Armored crimson skull dome (facing left)
      p.ellipse(11, 11, 7.5, 6.5, C.CR2);
      p.ellipse(12, 13, 6.2, 4.5, C.CR1);
      p.ellipse(10, 8, 5.5, 3.0, C.CR3);
      // Gunmetal brow & cheek armor plate
      p.poly([[4, 9], [10, 6], [16, 8], [15, 12], [6, 12]], C.OB1);
      p.line(6, 8, 14, 7, 1.3, C.OB2);
      p.line(8, 7, 12, 7, 1.0, C.OB3);
      p.rect(13, 11, 4, 4, C.OB0);
      p.set(14, 12, C.OB2);

      // Fierce glowing volcanic eye
      p.rect(6, 9, 4, 3, C.OR2);
      p.rect(7, 9, 2, 2, C.GD1);
      p.set(7, 9, C.WH1);

      // Upper snout & fangs
      p.rect(2, 11, 6, 3, C.CR2);
      p.rect(3, 11, 4, 1, C.CR3);
      p.set(3, 14, C.WH1);
      p.set(6, 14, C.OB3);

      // Hinged lower jaw (open reveals molten white-hot maw)
      if (open) {
        p.ellipse(7, 16, 4.2, 3.0, C.OR2);
        p.ellipse(7, 16, 2.6, 1.8, C.GD1);
        p.set(7, 16, C.WH1);
        p.poly([[3, 18], [12, 17], [15, 20], [5, 21]], C.OB1);
        p.line(4, 19, 13, 19, 1.1, C.CR1);
        p.set(4, 17, C.WH1);
        p.set(8, 17, C.OB3);
      } else {
        p.poly([[3, 14], [13, 14], [14, 18], [5, 18]], C.CR1);
        p.line(4, 15, 12, 15, 1.0, C.OR3);
        p.line(5, 17, 13, 17, 1.1, C.OB0);
        p.set(4, 14, C.WH1);
      }
      return p.outline(C.K);
    }

    function magmawormBody(frame) {
      const p = new Pix(16, 16);
      // Flame wisps
      if (frame === 0) {
        p.tri(8, 2, 12, 5, 10, 8, C.OR2);
        p.tri(3, 5, 6, 3, 7, 7, C.OR3);
      } else {
        p.tri(4, 2, 8, 5, 6, 8, C.OR2);
        p.tri(10, 3, 14, 5, 11, 8, C.OR3);
      }
      p.ball(8, 9, frame === 0 ? 5.2 : 5.6, C.OR2, C.CR1, C.GD1);
      p.circle(7.5, 8.5, frame === 0 ? 2.6 : 3.0, C.GD1);
      p.circle(7, 8, 1.4, C.WH0);
      p.set(7, 8, C.WH1);
      // Dark volcanic crust fleck on bottom-right
      p.set(11, 11, C.CR0); p.set(10, 12, C.CR0);
      return p.outline(C.K);
    }

    function magmawormEmber() {
      const p = new Pix(10, 10);
      p.tri(5, 1, 8, 5, 2, 5, C.OR2);
      p.circle(5, 6, 2.8, C.OR2);
      p.circle(5, 5.8, 1.8, C.GD1);
      p.set(5, 5, C.WH1); p.set(5, 6, C.WH0);
      return p.outline(C.K);
    }

    function magmawormRipple(frame) {
      const p = new Pix(28, 12);
      if (frame === 0) {
        p.ellipse(14, 9, 11, 2.4, C.CR2);
        p.ellipse(14, 8.8, 8, 1.6, C.OR2);
        p.ellipse(14, 8.6, 4.5, 1.0, C.GD1);
        p.ball(8, 6.5, 2.2, C.OR2, C.CR1, C.WH0);
        p.ball(20, 7, 1.8, C.OR3, C.OR1, C.WH1);
      } else {
        p.ellipse(14, 9.2, 12.5, 2.2, C.CR1);
        p.ellipse(14, 8.8, 9.5, 1.8, C.OR2);
        p.ball(14, 6.5, 3.6, C.OR3, C.CR2, C.WH0);
        p.circle(13.5, 5.5, 1.6, C.WH1);
        p.set(7, 4, C.GD1); p.set(21, 3, C.OR3);
      }
      return p.outline(C.K);
    }

    add('magmaworm_head0', magmawormHead(false), 12, 12);
    add('magmaworm_head1', magmawormHead(true), 12, 12);
    add('magmaworm_body0', magmawormBody(0), 8, 8);
    add('magmaworm_body1', magmawormBody(1), 8, 8);
    add('magmaworm_ember', magmawormEmber(), 5, 5);
    add('magmaworm_ripple0', magmawormRipple(0), 14, 10);
    add('magmaworm_ripple1', magmawormRipple(1), 14, 10);

    // --- 2. Pyrexon sprites ---
    function pyrexonBase() {
      const p = new Pix(28, 18);
      // Basalt volcanic footing trapezoid (flush with bottom outline at y=17)
      p.poly([[2, 17], [5, 9], [23, 9], [26, 17]], C.OB1);
      p.poly([[3, 17], [6, 13], [22, 13], [25, 17]], C.OB0);
      p.line(6, 10, 22, 10, 1.2, C.OB2);
      // Side molten exhaust slits
      p.rect(5, 13, 3, 2, C.OR2); p.set(6, 13, C.GD1);
      p.rect(20, 13, 3, 2, C.OR2); p.set(21, 13, C.GD1);
      // Heavy forged bronze/copper armored collar
      p.rect(5, 5, 18, 6, C.CP2);
      p.rect(6, 5, 16, 2, C.CP3);
      p.rect(8, 5, 10, 1, C.CP4);
      p.rect(5, 10, 18, 1, C.CP0);
      // Rivets
      p.set(7, 8, C.CP0); p.set(14, 8, C.CP0); p.set(20, 8, C.CP0);
      // Glowing magma neck socket on top
      p.ellipse(14, 5, 5.2, 2.0, C.OR1);
      p.ellipse(14, 5, 3.2, 1.2, C.GD1);
      return p.outline(C.K);
    }

    function pyrexonNeck() {
      const p = new Pix(14, 14);
      p.ball(7, 7, 5.4, C.CR2, C.CR0, C.CR3);
      // Diagonal bronze armor ring
      p.line(3, 5, 10, 10, 2.0, C.CP2);
      p.line(3, 4, 10, 9, 1.0, C.CP4);
      // Molten core glint
      p.circle(5.5, 6, 1.4, C.GD1);
      p.set(5, 5, C.WH0);
      return p.outline(C.K);
    }

    function pyrexonHead(charging) {
      const h = charging ? 24 : 22;
      const p = new Pix(26, h);
      const oy = charging ? 1 : 0;

      // Dorsal gunmetal crest spikes (3 jagged volcanic fins)
      p.tri(12, 5 + oy, 16, 1 + oy, 18, 7 + oy, C.OB1);
      p.tri(16, 7 + oy, 22, 3 + oy, 22, 9 + oy, C.OB1);
      p.tri(18, 10 + oy, 24, 9 + oy, 22, 14 + oy, C.OB0);
      p.line(13, 5 + oy, 16, 2 + oy, 1.0, C.OB3);
      p.line(17, 7 + oy, 21, 4 + oy, 1.0, C.OB2);
      if (charging) {
        // Superheated crest vents
        p.set(16, 5 + oy, C.OR3); p.set(19, 7 + oy, C.GD1);
      }

      // Main draconic crimson & bronze armored skull (facing left)
      p.poly([[3, 9 + oy], [8, 5 + oy], [18, 5 + oy], [21, 10 + oy], [18, 14 + oy], [3, 13 + oy]], C.CR2);
      p.poly([[8, 5 + oy], [17, 5 + oy], [16, 8 + oy], [7, 8 + oy]], C.CR3);
      // Armored snout tip & nostril
      p.rect(2, 9 + oy, 6, 4, C.CR2);
      p.rect(3, 9 + oy, 4, 1, C.OR3);
      p.set(4, 10 + oy, C.CR0);
      // Bronze cheek guard & jaw hinge
      p.poly([[12, 9 + oy], [19, 8 + oy], [20, 14 + oy], [13, 14 + oy]], C.CP2);
      p.line(13, 9 + oy, 18, 9 + oy, 1.2, C.CP4);
      p.set(17, 12 + oy, C.CP0);

      // Eye beneath heavy brow
      p.rect(8, 8 + oy, 4, 3, charging ? C.GD1 : C.OR2);
      p.rect(9, 8 + oy, 2, 2, charging ? C.WH1 : C.GD1);
      p.set(9, 8 + oy, C.WH1);

      // Upper fangs
      p.set(4, 13 + oy, C.WH1);
      p.set(7, 13 + oy, C.OB3);
      p.set(10, 13 + oy, C.WH1);

      if (charging) {
        // Blazing white-hot incandescent charge orb inside wide-open jaws!
        p.circle(7, 16 + oy, 4.2, C.OR2);
        p.circle(7, 16 + oy, 2.9, C.GD1);
        p.circle(6.5, 16 + oy, 1.7, C.WH1);
        // Wide-open lower jaw swung downward
        p.poly([[4, 19 + oy], [14, 17 + oy], [19, 15 + oy], [17, 20 + oy], [6, 22 + oy]], C.CR1);
        p.line(6, 20 + oy, 15, 18 + oy, 1.2, C.CP3);
        p.set(5, 19 + oy, C.WH1);
        p.set(9, 19 + oy, C.OB3);
      } else {
        // Closed armored lower jaw
        p.poly([[4, 14], [17, 14], [18, 18], [6, 18]], C.CR1);
        p.line(5, 17, 16, 17, 1.2, C.CR0);
        p.line(12, 15, 16, 15, 1.0, C.CP3);
        p.set(5, 14, C.WH1);
        p.set(9, 14, C.OB3);
      }
      return p.outline(C.K);
    }

    function cinderBall(frame) {
      const p = new Pix(14, 14);
      if (frame === 0) {
        p.tri(8, 3, 13, 5, 9, 8, C.CR3);
        p.tri(9, 8, 13, 10, 7, 11, C.OR2);
        p.ball(6.5, 7, 4.6, C.OR2, C.CR1, C.GD1);
        p.circle(6, 6.5, 2.3, C.GD1);
        p.circle(5.5, 6, 1.2, C.WH1);
      } else {
        p.tri(8, 2, 12, 3, 9, 7, C.OR3);
        p.tri(9, 7, 13, 9, 8, 12, C.CR3);
        p.ball(6.5, 7, 4.8, C.OR3, C.CR2, C.WH0);
        p.circle(6, 6.8, 2.6, C.WH0);
        p.set(5, 6, C.WH1); p.set(6, 6, C.WH1);
      }
      return p.outline(C.K);
    }

    add('pyrexon_base', pyrexonBase(), 14, 18);
    add('pyrexon_neck', pyrexonNeck(), 7, 7);
    add('pyrexon_head', pyrexonHead(false), 13, 11);
    add('pyrexon_head_charge', pyrexonHead(true), 13, 12);
    add('cinder_ball0', cinderBall(0), 7, 7);
    add('cinder_ball1', cinderBall(1), 7, 7);

    // --- 3. Cindermister sprites ---
    function cindermisterPod(mode) {
      // mode: 'idle', 'charge0', 'charge1', 'vent'
      const p = new Pix(28, 24);

      // Pressurized copper dome (drawn first so obsidian base skirt wraps cleanly over bottom)
      p.ellipse(14, 15, 10.5, 7.4, C.CP2);
      p.ellipse(15, 17, 9.0, 4.8, C.CP1);
      p.ellipse(12, 11, 6.5, 3.6, C.CP3);
      p.ellipse(11, 10, 3.5, 1.6, C.CP4);

      // Obsidian reinforcement ribs
      p.rect(12, 8, 4, 11, C.OB1);
      p.rect(13, 8, 1, 11, C.OB2);
      p.rect(15, 8, 1, 11, C.OB0);

      // Obsidian riveted base skirt anchored flush on floor (bottom outline at y=23)
      p.poly([[2, 23], [4, 18], [24, 18], [26, 23]], C.OB1);
      p.rect(3, 20, 22, 3, C.OB0);
      p.line(5, 18, 23, 18, 1.0, C.OB2);
      p.set(6, 21, C.OB3); p.set(14, 21, C.OB3); p.set(21, 21, C.OB3);

      // Central sensor optic slit
      const eyeOuter = mode === 'idle' ? C.CR1 : C.OR2;
      const eyeInner = mode === 'idle' ? C.CR3 : (mode === 'charge1' || mode === 'vent' ? C.WH1 : C.GD1);
      p.rect(11, 13, 6, 3, C.OB4);
      p.rect(12, 14, 4, 1, eyeOuter);
      p.rect(13, 14, 2, 1, eyeInner);

      // Side pressure vent slits (glow molten orange-gold when pressurizing/venting)
      const slitCol = mode === 'idle' ? C.OB4
        : mode === 'charge0' ? C.OR2
        : mode === 'charge1' ? C.GD1
        : C.OR3;
      const slitCore = mode === 'idle' ? C.CR0
        : mode === 'charge0' ? C.GD1
        : mode === 'charge1' ? C.WH1
        : C.WH0;
      // Left vent slit
      p.rect(5, 11, 4, 4, C.OB0);
      p.rect(6, 12, 2, 2, slitCol);
      p.set(6, 12, slitCore);
      // Right vent slit
      p.rect(19, 11, 4, 4, C.OB0);
      p.rect(20, 12, 2, 2, slitCol);
      p.set(21, 12, slitCore);

      // Top chimney nozzle ring
      const capY = mode === 'charge1' ? 4 : 5;
      p.rect(8, capY, 12, 4, C.OB1);
      p.rect(9, capY, 10, 1, C.OB3);
      p.rect(9, capY + 3, 10, 1, C.OB0);

      if (mode === 'idle') {
        p.rect(10, capY + 1, 8, 2, C.OB4);
      } else if (mode === 'charge0') {
        p.rect(10, capY + 1, 8, 2, C.OR2);
        p.rect(12, capY + 1, 4, 1, C.GD1);
      } else if (mode === 'charge1') {
        p.rect(10, capY + 1, 8, 2, C.GD1);
        p.rect(11, capY, 6, 2, C.WH0);
        p.set(13, capY - 1, C.GD1); p.set(15, capY - 2, C.OR3);
      } else {
        // 'vent': blazing molten eruption jet from top nozzle
        p.poly([[9, capY + 2], [11, 1], [17, 1], [19, capY + 2]], C.OR2);
        p.poly([[11, capY + 2], [12, 1], [16, 1], [17, capY + 2]], C.GD1);
        p.rect(13, 1, 2, capY + 1, C.WH1);
      }
      return p.outline(C.K);
    }

    function cinderCloud(frame) {
      const p = new Pix(26, 20);
      if (frame === 0) {
        // Hot glowing lower core puff
        p.circle(9, 11, 5.5, C.AS1);
        p.circle(17, 11, 5.2, C.AS0);
        p.circle(13, 8, 6.0, C.AS1);
        p.ellipse(13, 13, 8.5, 4.2, C.OR2);
        p.ellipse(13, 12, 6.0, 2.8, C.OR3);
        p.ellipse(13, 11, 3.6, 1.8, C.GD1);
        p.set(12, 11, C.WH1); p.set(14, 10, C.WH0);
        p.set(8, 8, C.OR3); p.set(18, 9, C.GD1);
      } else if (frame === 1) {
        // Swirling mid volcanic ash + ember veins
        p.circle(8, 10, 5.8, C.AS0);
        p.circle(18, 9, 5.5, C.AS1);
        p.circle(13, 12, 5.6, C.AS1);
        p.circle(13, 7, 5.0, C.AS2);
        p.line(8, 12, 15, 9, 2.0, C.CR3);
        p.line(10, 11, 16, 9, 1.1, C.OR3);
        p.set(9, 9, C.GD1); p.set(17, 11, C.OR2); p.set(14, 7, C.WH0);
      } else {
        // Broad dispersing upper ash cloud with fading embers
        p.circle(7, 11, 5.0, C.AS1);
        p.circle(19, 10, 5.0, C.AS1);
        p.circle(13, 8, 6.2, C.AS2);
        p.circle(12, 7, 4.0, C.AS3);
        p.circle(14, 13, 4.5, C.AS0);
        p.set(9, 11, C.CR2); p.set(17, 9, C.OR3); p.set(13, 12, C.CR3);
      }
      return p.outline(C.K);
    }

    add('cindermister_idle', cindermisterPod('idle'), 14, 24);
    add('cindermister_charge0', cindermisterPod('charge0'), 14, 24);
    add('cindermister_charge1', cindermisterPod('charge1'), 14, 24);
    add('cindermister_vent', cindermisterPod('vent'), 14, 24);
    add('cinder_cloud0', cinderCloud(0), 13, 10);
    add('cinder_cloud1', cinderCloud(1), 13, 10);
    add('cinder_cloud2', cinderCloud(2), 13, 10);
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
