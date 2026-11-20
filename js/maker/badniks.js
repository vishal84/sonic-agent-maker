// maker/badniks.js — Data-driven composable CustomBadnik engine (100% DOM-free).
// Supports 8 Sega Genesis badnik state-machine archetypes, dual hitboxes, projectiles,
// and automatic registration into G.Badniks via G.MakerBadniks.register(spec).
(function (G) {
  'use strict';

  const TAU = Math.PI * 2;
  const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const overlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
    Math.abs(ax - bx) < aw + bw && Math.abs(ay - by) < ah + bh;
  const touchable = (p) => !p.dead && !p.noPhysics && !p.hurt;

  const BaseObj = () => (G.Objects && G.Objects.Obj);
  const BaseBadnik = () => G.Badnik || (G.Objects && G.Objects.Badnik) || BaseObj();

  function makeProjectileClass() {
    const Obj = BaseObj();
    return class CustomBadnikProjectile extends Obj {
      constructor(game, x, y, xsp, ysp, opts) {
        super(game, x, y);
        opts = opts || {};
        this.xsp = xsp; this.ysp = ysp;
        this.g = opts.gravity || 0;
        this.life = opts.life || 150;
        this.sprite = opts.sprite || 'cb_default_proj';
        this.color = opts.color || '#FFDA24';
        this.always = true;
        this.z = 3;
      }
      update() {
        const g = this.game, L = this.level;
        if (--this.life <= 0) { this.destroy(); return; }
        this.ysp = Math.min(this.ysp + this.g, 6);
        this.x += this.xsp;
        this.y += this.ysp;
        if (L && (this.y > L.height + 32 || this.x < -32 || this.x > L.width + 32)) {
          this.destroy(); return;
        }
        if (this.g > 0 && this.ysp > 0 && L && L.raycast) {
          const hit = L.raycast(this.x, this.y - 3, 0, 1, Math.abs(this.ysp) + 5, 1, {});
          if (hit) {
            if (G.shards) G.shards(g, this.x, hit.y - 2, 4, [this.color, '#FFFFFF'], { speed: 1.4, up: 1.5, size: 2 });
            this.destroy(); return;
          }
        }
        for (const p of this.players) {
          if (!touchable(p) || p.protected) continue;
          if (overlap(p.x, p.y, p.wr - 2, p.hr - 4, this.x, this.y, 4, 4)) {
            p.takeDamage(this.x, g);
            if (G.shards) G.shards(g, this.x, this.y, 4, [this.color, '#FFFFFF'], { speed: 1.6, up: 1.6, size: 2 });
            this.destroy(); return;
          }
        }
      }
      draw(ctx) {
        if (G.sprites && G.sprites[this.sprite]) {
          G.blit(ctx, this.sprite, this.x, this.y);
        } else {
          ctx.fillStyle = this.color;
          ctx.fillRect(Math.round(this.x - 3), Math.round(this.y - 3), 6, 6);
        }
      }
    };
  }

  const BEHAVIORS = [
    'patrol_walk', 'patrol_charge', 'hover_sine', 'dive_bomber',
    'turret', 'burrow_leap', 'orbit_shield', 'hopper',
  ];

  function createBadnikClass(spec) {
    const Parent = BaseBadnik();
    const ProjCls = makeProjectileClass();
    const id = spec.id;
    const behavior = BEHAVIORS.indexOf(spec.behavior) >= 0 ? spec.behavior : 'patrol_walk';
    const st = Object.assign({
      speed: 1.1,
      chargeSpeed: 3.4,
      patrolRange: 72,
      aggroRange: 140,
      cooldown: 100,
      ampY: 16,
      freq: 0.05,
      jumpPower: 5.2,
      hw: 11,
      hh: 12,
    }, spec.stats || {});
    const atk = Object.assign({
      type: 'none',
      speed: 2.5,
      count: 3,
      interval: 110,
      gravity: 0,
      color: (spec.sprite && spec.sprite.palette && spec.sprite.palette.eye) || '#FFDA24',
    }, spec.attack || {});
    const shardCols = Array.isArray(spec.shards) && spec.shards.length
      ? spec.shards
      : [
          (spec.sprite && spec.sprite.palette && spec.sprite.palette.primary) || '#DA2424',
          (spec.sprite && spec.sprite.palette && spec.sprite.palette.accent) || '#FFDA24',
          '#FFFFFF',
        ];

    class CustomBadnik extends Parent {
      constructor(game, x, y, props) {
        super(game, x, y, props);
        props = props || {};
        this.specId = id;
        this.behavior = behavior;
        this.x0 = x; this.y0 = y;
        this.dir = props.dir !== undefined && props.dir !== 0 ? sgn(props.dir) : -1;
        this.state = behavior === 'burrow_leap' ? 'submerged' : 'idle';
        this.t = 0;
        this.frame = 0;
        this.cool = Math.max(25, Math.round(st.cooldown * 0.5));
        this.shootT = Math.max(30, Math.round((atk.interval || 110) * 0.6));
        this.ysp = 0;
        this.orbAngle = 0;
        this.orbDist = 18;
        this.orbLaunched = false;
        this.diveTargetX = x;
        this.diveTargetY = y;
        this.z = 2;
      }

      get cy() {
        return (behavior === 'hover_sine' || behavior === 'dive_bomber' || behavior === 'orbit_shield')
          ? this.y - 12 : this.y - st.hh;
      }

      footing() {
        const L = this.level;
        if (!L || !L.raycast) return true;
        const wall = L.raycast(this.x, this.y - 10, this.dir, 0, 14, 1, { noPlatform: true });
        const ground = L.raycast(this.x + this.dir * 10, this.y - 16, 0, 1, 32, 1, {});
        return !wall && !!ground;
      }

      moveGround(spd) {
        if (!this.footing()) return false;
        this.x += this.dir * spd;
        if (Math.abs(this.x - this.x0) > st.patrolRange * 2.2) return false;
        const g = this.level && this.level.raycast(this.x, this.y - 16, 0, 1, 32, 1, {});
        if (g) this.y = g.y;
        return true;
      }

      nearestPlayer() {
        let best = null, bd = 1e9;
        for (const p of this.players) {
          if (!touchable(p)) continue;
          const d = Math.hypot(p.x - this.x, p.y - this.cy);
          if (d < bd) { bd = d; best = p; }
        }
        return best ? { p: best, d: bd } : null;
      }

      fireAttack(target) {
        if (!atk || atk.type === 'none' || atk.type === 'shield_orbs' || atk.type === 'spiky_top') return;
        const g = this.game;
        const ox = this.x + this.dir * 10;
        const oy = this.cy;
        const sp = atk.speed || 2.5;
        const opts = { sprite: 'cb_' + id + '_proj', color: atk.color, gravity: atk.gravity || 0 };
        if (atk.type === 'drop_bomb') {
          g.add(new ProjCls(g, this.x, oy + 6, this.dir * 0.4, 0.5, Object.assign({}, opts, { gravity: 0.14 })));
          g.sfx('shoot');
        } else if (atk.type === 'spread_shot') {
          const baseAng = target ? Math.atan2(target.y - oy, target.x - ox) : (this.dir > 0 ? 0 : Math.PI);
          const n = Math.max(2, Math.min(5, atk.count || 3));
          for (let i = 0; i < n; i++) {
            const a = baseAng + (i - (n - 1) / 2) * 0.34;
            g.add(new ProjCls(g, ox, oy, Math.cos(a) * sp, Math.sin(a) * sp, opts));
          }
          g.sfx('shoot');
        } else if (atk.type === 'aimed_shot' && target) {
          const a = Math.atan2(target.y - oy, target.x - ox);
          g.add(new ProjCls(g, ox, oy, Math.cos(a) * sp, Math.sin(a) * sp, opts));
          g.sfx('shoot');
        } else {
          // Straight horizontal projectile
          g.add(new ProjCls(g, ox, oy, this.dir * sp, 0, opts));
          g.sfx('shoot');
        }
      }

      update() {
        const g = this.game;
        this.frame++;
        this.t++;
        const near = this.nearestPlayer();

        if (behavior === 'patrol_walk') {
          if (!this.moveGround(st.speed)) this.dir = -this.dir;
        } else if (behavior === 'patrol_charge') {
          if (this.state === 'charge') {
            if (!this.moveGround(st.chargeSpeed) || this.t > 55) {
              this.state = 'recover'; this.t = 0;
            }
          } else if (this.state === 'recover') {
            if (this.t > 28) { this.state = 'idle'; this.cool = st.cooldown; this.t = 0; }
          } else {
            if (!this.moveGround(st.speed)) this.dir = -this.dir;
            if (this.cool > 0) this.cool--;
            else if (near && sgn(near.p.x - this.x) === this.dir && near.d < st.aggroRange && Math.abs(near.p.y - this.cy) < 52) {
              this.state = 'charge'; this.t = 0;
            }
          }
        } else if (behavior === 'hover_sine') {
          this.x = this.x0 + Math.sin(this.frame * (st.freq * 0.55)) * st.patrolRange;
          this.y = this.y0 + Math.sin(this.frame * st.freq) * st.ampY;
          if (near) this.dir = sgn(near.p.x - this.x) || this.dir;
        } else if (behavior === 'dive_bomber') {
          if (this.state === 'dive') {
            const u = Math.min(1, this.t / 46);
            this.x += (this.diveTargetX - this.x) * 0.08;
            this.y = this.y0 + Math.sin(u * Math.PI) * Math.min(110, Math.max(48, this.diveTargetY - this.y0));
            if (u >= 1) { this.state = 'idle'; this.t = 0; this.cool = st.cooldown; }
          } else {
            this.x = this.x0 + Math.sin(this.frame * 0.028) * st.patrolRange;
            this.y = this.y0 + Math.sin(this.frame * 0.06) * 8;
            if (near) this.dir = sgn(near.p.x - this.x) || this.dir;
            if (this.cool > 0) this.cool--;
            else if (near && near.d < st.aggroRange && near.p.y > this.y - 12) {
              this.state = 'dive'; this.t = 0;
              this.diveTargetX = near.p.x; this.diveTargetY = near.p.y;
            }
          }
        } else if (behavior === 'turret') {
          if (near) this.dir = sgn(near.p.x - this.x) || this.dir;
        } else if (behavior === 'burrow_leap') {
          if (this.state === 'submerged') {
            this.x = this.x0; this.y = this.y0 + 18;
            if (this.t >= 35) { this.state = 'leap'; this.t = 0; this.shed = false; }
          } else if (this.state === 'leap') {
            const u = this.t / 64;
            this.x = this.x0 + this.dir * 72 * u;
            this.y = this.y0 - 4 * Math.max(48, st.ampY * 3.5) * u * (1 - u);
            if (!this.shed && u >= 0.5) {
              this.shed = true;
              if (atk.type !== 'none') this.fireAttack(near ? near.p : null);
            }
            if (u >= 1) { this.state = 'pause'; this.t = 0; this.x0 = this.x; this.dir = -this.dir; }
          } else {
            this.y = this.y0 + 18;
            if (this.t >= 30) { this.state = 'submerged'; this.t = 0; }
          }
        } else if (behavior === 'orbit_shield') {
          this.x = this.x0 + Math.sin(this.frame * 0.03) * Math.min(36, st.patrolRange);
          this.y = this.y0 + Math.sin(this.frame * 0.06) * 6;
          this.orbAngle += this.orbLaunched ? 0.09 : 0.055;
          if (!this.orbLaunched && near && near.d < st.aggroRange) {
            this.state = 'windup';
            if (this.t > 24) this.orbLaunched = true;
          } else if (this.orbLaunched) {
            this.orbDist += 2.6;
            if (this.orbDist > 160) { this.orbDist = 18; this.orbLaunched = false; this.state = 'idle'; this.t = 0; }
          }
        } else if (behavior === 'hopper') {
          if (this.state === 'hop') {
            this.ysp = Math.min(this.ysp + 0.24, 7);
            this.x += this.dir * (st.speed * 1.45);
            this.y += this.ysp;
            const hit = this.ysp > 0 && this.level && this.level.raycast(this.x, this.y - 10, 0, 1, this.ysp + 12, 1, {});
            if (hit) {
              this.y = hit.y; this.ysp = 0; this.state = 'idle'; this.t = 0;
              this.cool = Math.max(24, Math.round(st.cooldown * 0.45));
            }
            if (this.y > this.y0 + 120) { this.y = this.y0; this.ysp = 0; this.state = 'idle'; }
          } else {
            if (near) this.dir = sgn(near.p.x - this.x) || this.dir;
            if (this.cool > 0) this.cool--;
            else {
              this.state = 'hop'; this.t = 0; this.ysp = -(st.jumpPower || 5.2);
              if (Math.abs(this.x - this.x0) > st.patrolRange) this.dir = sgn(this.x0 - this.x) || -this.dir;
            }
          }
        }

        // Periodic attack firing (for ranged behaviors)
        if (behavior !== 'burrow_leap' && atk.type !== 'none' && atk.type !== 'shield_orbs' && atk.type !== 'spiky_top') {
          if (this.shootT > 0) this.shootT--;
          else if (near && near.d < Math.max(st.aggroRange, 180)) {
            this.fireAttack(near.p);
            this.shootT = Math.max(45, atk.interval || 110);
          }
        }

        // Skip collision while submerged underground
        if (behavior === 'burrow_leap' && this.state !== 'leap') return;

        // Player interaction (vulnerable body vs spiky top / orbit orbs)
        const cy = this.cy;
        for (const p of this.players) {
          if (!touchable(p)) continue;
          const pad = p.attackPad || 0;
          if (overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, cy, st.hw, st.hh)) {
            const topSpikeHit = atk.type === 'spiky_top' && !p.protected && !p.grounded && p.ysp > 0 && p.y < cy - st.hh * 0.4;
            if (p.canHurtEnemies && !topSpikeHit) {
              if (G.shards) G.shards(g, this.x, cy, 8, shardCols, { speed: 2.2, up: 2.2 });
              g.killBadnik(this, p);
              return;
            }
            p.takeDamage(this.x, g);
            continue;
          }
          // Orbiting shield orbs
          if ((behavior === 'orbit_shield' || atk.type === 'shield_orbs') && !p.protected && this.orbDist < 150) {
            const n = Math.max(2, Math.min(4, atk.count || 4));
            for (let k = 0; k < n; k++) {
              const a = this.orbAngle + k * (TAU / n);
              const ox = this.x + Math.cos(a) * this.orbDist;
              const oy = cy + Math.sin(a) * this.orbDist;
              if (overlap(p.x, p.y, p.wr - 2, p.hr - 4, ox, oy, 5, 5)) {
                p.takeDamage(ox, g);
                break;
              }
            }
          }
        }
      }

      draw(ctx) {
        if (behavior === 'burrow_leap' && this.state !== 'leap') {
          if (this.state === 'submerged' && (this.frame & 4)) {
            ctx.fillStyle = shardCols[1] || '#FFDA24';
            ctx.fillRect(Math.round(this.x - 6), Math.round(this.y0 - 3), 12, 3);
          }
          return;
        }
        const isAtk = this.state === 'charge' || this.state === 'dive' || this.state === 'windup' || (this.shootT < 14 && atk.type !== 'none');
        const spName = isAtk ? ('cb_' + id + '_atk') : ('cb_' + id + '_' + ((this.frame >> 3) & 1));
        const flip = this.dir < 0;
        if (G.sprites && G.sprites[spName]) {
          G.blit(ctx, spName, this.x, this.y, { flip });
        } else {
          ctx.fillStyle = shardCols[0];
          ctx.fillRect(Math.round(this.x - st.hw), Math.round(this.cy - st.hh), st.hw * 2, st.hh * 2);
        }
        if (behavior === 'orbit_shield' || atk.type === 'shield_orbs') {
          const n = Math.max(2, Math.min(4, atk.count || 4));
          const cy = this.cy;
          for (let k = 0; k < n; k++) {
            const a = this.orbAngle + k * (TAU / n);
            const ox = this.x + Math.cos(a) * this.orbDist;
            const oy = cy + Math.sin(a) * this.orbDist;
            if (G.sprites && G.sprites['cb_' + id + '_orb']) {
              G.blit(ctx, 'cb_' + id + '_orb', ox, oy);
            } else {
              ctx.fillStyle = atk.color;
              ctx.fillRect(Math.round(ox - 4), Math.round(oy - 4), 8, 8);
            }
          }
        }
      }
    }

    CustomBadnik.spec = spec;
    return CustomBadnik;
  }

  function register(spec) {
    if (!spec || !spec.id) return null;
    const cls = createBadnikClass(spec);
    if (G.registerBadnik) G.registerBadnik(spec.id, cls);
    return cls;
  }

  G.MakerBadniks = {
    BEHAVIORS,
    createBadnikClass,
    register,
  };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
