// badniks/north-pole.js — North Pole Zone Christmas Badniks:
//   1. ElfBot       (clockwork workshop elf patrol + bouncing OrnamentBomb lob)
//   2. ReindeerBot  (armored Rudolph-mech with blinking nose telegraph + antler charge)
//   3. NutcrackerBot (toy-soldier sentinel firing horizontal PeppermintShot discs)
//   4. SnowGlobeBot (hovering glass frost drone with orbiting jingle orbs & FrostSpark drop)
// 100% DOM-free simulation (sprites live in js/sprites/north-pole.js).
(function (G) {
  'use strict';

  const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const overlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
    Math.abs(ax - bx) < aw + bw && Math.abs(ay - by) < ah + bh;
  const touchable = (p) => !p.dead && !p.noPhysics && !p.hurt;

  const BaseBadnik = G.Badnik || (G.Objects && G.Objects.Badnik) || (G.Objects && G.Objects.Obj);
  const BaseObj = (G.Objects && G.Objects.Obj) || BaseBadnik;

  const ORNAMENT_SHARDS = ['#FF4848', '#FFDA24', '#FFFFFF', '#B60000'];
  const PEPPERMINT_SHARDS = ['#FFFFFF', '#DA2424', '#FF91B6', '#FFDA24'];
  const FROST_SHARDS = ['#DAFFFF', '#B6DAFF', '#6DB6FF', '#FFFFFF'];

  // Shared terrain helpers matching sonic-badnik-creator contract
  function hasFooting(obj, dir, reachW, probeH) {
    const L = obj.level;
    if (!L || !L.raycast) return true;
    const wall = L.raycast(obj.x, obj.y - 12, dir, 0, reachW || 14, 1, { noPlatform: true });
    const ground = L.raycast(obj.x + dir * (reachW ? reachW - 2 : 12), obj.y - 16, 0, 1, probeH || 28, 1, {});
    return !wall && !!ground;
  }

  function snapFloor(obj, probeH) {
    const L = obj.level;
    if (!L || !L.raycast) return;
    const hit = L.raycast(obj.x, obj.y - 16, 0, 1, probeH || 28, 1, {});
    if (hit) obj.y = hit.y;
  }

  // =========================================================================
  // 1. ELFBOT + OrnamentBomb
  // =========================================================================
  class OrnamentBomb extends BaseObj {
    constructor(game, x, y, xsp, ysp) {
      super(game, x, y);
      this.xsp = xsp;
      this.ysp = ysp;
      this.bounces = 0;
      this.t = 0;
      this.life = 190;
      this.always = true;
      this.z = 3;
    }

    update() {
      const g = this.game;
      const L = this.level;
      this.t++;
      if (--this.life <= 0) { this.destroy(); return; }

      const prevY = this.y;
      this.ysp = Math.min(this.ysp + 0.14, 6.0);
      this.x += this.xsp;
      this.y += this.ysp;

      if (L && this.y > L.height + 32) { this.destroy(); return; }

      if (L && L.raycast && this.ysp > 0) {
        const oy = prevY - 4;
        const hit = L.raycast(this.x, oy, 0, 1, (this.y - oy) + 5, 1, {});
        if (hit) {
          if (this.bounces === 0) {
            this.bounces = 1;
            this.y = hit.y - 5;
            this.ysp = -Math.max(2.6, Math.min(4.0, Math.abs(this.ysp) * 0.72));
            this.xsp *= 0.85;
            if (G.shards) G.shards(g, this.x, hit.y - 2, 5, ORNAMENT_SHARDS, { speed: 1.8, up: 2.0, size: 2 });
          } else {
            if (G.shards) G.shards(g, this.x, hit.y - 2, 7, ORNAMENT_SHARDS, { speed: 2.0, up: 2.2, size: 2 });
            this.destroy();
            return;
          }
        }
      }

      for (const p of this.players) {
        if (!touchable(p) || p.protected) continue;
        if (overlap(p.x, p.y, p.wr - 2, p.hr - 4, this.x, this.y, 5, 5)) {
          p.takeDamage(this.x, g);
          if (G.shards) G.shards(g, this.x, this.y, 6, ORNAMENT_SHARDS, { speed: 2.0, up: 1.8, size: 2 });
          this.destroy();
          return;
        }
      }
    }

    draw(ctx) {
      G.blit(ctx, 'ornament_bomb' + ((this.t >> 2) & 1), this.x, this.y);
    }
  }

  class ElfBot extends BaseBadnik {
    constructor(game, x, y, props) {
      super(game, x, y, props);
      props = props || {};
      this.dir = props.dir ? sgn(props.dir) : -1;
      this.state = 'patrol'; // 'patrol' | 'windup' | 'cooldown'
      this.t = 0;
      this.cool = 30;
      this.frame = 0;
      this.speed = props.speed || 1.0;
      this.z = 2;
      snapFloor(this, 36);
    }

    get cy() { return this.y - 13; }

    update() {
      const g = this.game;
      this.frame++;

      if (this.state === 'patrol') {
        if (!hasFooting(this, this.dir, 14, 28)) {
          this.dir = -this.dir;
        } else {
          this.x += this.dir * this.speed;
          snapFloor(this, 28);
        }
        if (this.cool > 0) this.cool--;
        else {
          for (const p of this.players) {
            if (touchable(p) && Math.abs(p.x - this.x) < 156 && Math.abs(p.y - this.cy) < 64) {
              if (Math.abs(p.x - this.x) > 4) this.dir = p.x < this.x ? -1 : 1;
              this.state = 'windup';
              this.t = 0;
              break;
            }
          }
        }
      } else if (this.state === 'windup') {
        if (++this.t >= 20) {
          g.add(new OrnamentBomb(g, this.x + this.dir * 8, this.y - 20, this.dir * 2.2, -2.5));
          g.sfx('shoot');
          this.state = 'cooldown';
          this.t = 0;
        }
      } else {
        if (++this.t >= 75) {
          this.state = 'patrol';
          this.cool = 25;
          this.t = 0;
        }
      }

      // Standard vulnerable body check
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;
        if (overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, this.cy, 11, 12)) {
          if (p.canHurtEnemies) { g.killBadnik(this, p); return; }
          p.takeDamage(this.x, g);
        }
      }
    }

    draw(ctx) {
      let sp = 'elfbot_walk' + ((this.frame >> 3) & 1);
      if (this.state === 'windup' || (this.state === 'cooldown' && this.t < 10)) sp = 'elfbot_throw';
      G.blit(ctx, sp, this.x, this.y, { flip: this.dir > 0 });
    }
  }

  // =========================================================================
  // 2. REINDEERBOT (Rudolph-Mech Charger with Dual Hitboxes)
  // =========================================================================
  class ReindeerBot extends BaseBadnik {
    constructor(game, x, y, props) {
      super(game, x, y, props);
      props = props || {};
      this.dir = props.dir ? sgn(props.dir) : -1;
      this.state = 'patrol'; // 'patrol' | 'alert' | 'charge' | 'skid'
      this.t = 0;
      this.cool = 20;
      this.frame = 0;
      this.speed = props.speed || 1.1;
      this.chargeSpeed = props.chargeSpeed || 3.6;
      this.z = 2;
      snapFloor(this, 36);
    }

    get cy() { return this.y - 13; }

    update() {
      const g = this.game;
      this.frame++;

      if (this.state === 'patrol') {
        if (!hasFooting(this, this.dir, 16, 28)) {
          this.dir = -this.dir;
        } else {
          this.x += this.dir * this.speed;
          snapFloor(this, 28);
        }
        if (this.cool > 0) this.cool--;
        else {
          for (const p of this.players) {
            if (touchable(p) && sgn(p.x - this.x) === this.dir && Math.abs(p.x - this.x) < 150 && Math.abs(p.y - this.cy) < 52) {
              this.state = 'alert';
              this.t = 0;
              g.sfx('jingle');
              break;
            }
          }
        }
      } else if (this.state === 'alert') {
        if (++this.t >= 24) {
          this.state = 'charge';
          this.t = 0;
        }
      } else if (this.state === 'charge') {
        this.t++;
        if (!hasFooting(this, this.dir, 18, 28) || this.t >= 75) {
          this.state = 'skid';
          this.t = 0;
        } else {
          this.x += this.dir * this.chargeSpeed;
          snapFloor(this, 28);
          if ((this.t % 6) === 0 && G.shards) {
            G.shards(g, this.x - this.dir * 12, this.y - 3, 2, FROST_SHARDS, { speed: 1.0, up: 1.0, size: 2 });
          }
        }
      } else {
        // skid recovery
        if (++this.t >= 28) {
          this.state = 'patrol';
          this.dir = -this.dir;
          this.cool = 65;
          this.t = 0;
        }
      }

      // Dual hitbox: check front glowing antlers hazard during charge unless attacked cleanly from above
      const antlerX = this.x + this.dir * 14;
      const antlerY = this.y - 13;
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;
        const fromAbove = !p.grounded && p.ysp > 0 && p.y < this.y - 16;

        if (this.state === 'charge' && !fromAbove && !p.protected && overlap(p.x, p.y, p.wr - 2, p.hr - 4, antlerX, antlerY, 7, 8)) {
          p.takeDamage(antlerX, g);
          continue;
        }

        if (overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, this.cy, 12, 12)) {
          if (p.canHurtEnemies) { g.killBadnik(this, p); return; }
          p.takeDamage(this.x, g);
        }
      }
    }

    draw(ctx) {
      let sp = 'reindeerbot_walk' + ((this.frame >> 3) & 1);
      if (this.state === 'alert') sp = 'reindeerbot_alert';
      else if (this.state === 'charge') sp = 'reindeerbot_charge' + ((this.frame >> 2) & 1);
      else if (this.state === 'skid') sp = 'reindeerbot_walk0';
      G.blit(ctx, sp, this.x, this.y, { flip: this.dir > 0 });
    }
  }

  // =========================================================================
  // 3. NUTCRACKERBOT + PeppermintShot
  // =========================================================================
  class PeppermintShot extends BaseObj {
    constructor(game, x, y, vx) {
      super(game, x, y);
      this.xsp = vx;
      this.t = 0;
      this.life = 150;
      this.always = true;
      this.z = 3;
    }

    update() {
      const g = this.game;
      const L = this.level;
      this.t++;
      if (--this.life <= 0) { this.destroy(); return; }
      const prevX = this.x;
      this.x += this.xsp;
      if (L && L.raycast) {
        const d = sgn(this.xsp);
        const wHit = L.raycast(prevX, this.y, d, 0, Math.abs(this.x - prevX) + 5, 1, { noPlatform: true });
        if (wHit) {
          if (G.shards) G.shards(g, wHit.x, this.y, 5, PEPPERMINT_SHARDS, { speed: 1.8, up: 1.6, size: 2 });
          this.destroy();
          return;
        }
      }
      for (const p of this.players) {
        if (!touchable(p) || p.protected) continue;
        if (overlap(p.x, p.y, p.wr - 2, p.hr - 4, this.x, this.y, 5, 5)) {
          p.takeDamage(this.x, g);
          if (G.shards) G.shards(g, this.x, this.y, 5, PEPPERMINT_SHARDS, { speed: 1.8, up: 1.6, size: 2 });
          this.destroy();
          return;
        }
      }
    }

    draw(ctx) {
      G.blit(ctx, 'peppermint_shot' + ((this.t >> 2) & 1), this.x, this.y);
    }
  }

  class NutcrackerBot extends BaseBadnik {
    constructor(game, x, y, props) {
      super(game, x, y, props);
      props = props || {};
      this.dir = props.dir ? sgn(props.dir) : -1;
      this.state = 'idle'; // 'idle' | 'windup' | 'cooldown'
      this.t = 0;
      this.cool = 20;
      this.frame = 0;
      this.z = 2;
      snapFloor(this, 36);
    }

    get cy() { return this.y - 16; }

    update() {
      const g = this.game;
      this.frame++;

      if (this.state === 'idle') {
        if (this.cool > 0) this.cool--;
        else {
          for (const p of this.players) {
            if (touchable(p) && Math.abs(p.x - this.x) < 185 && Math.abs(p.y - this.cy) < 72) {
              if (Math.abs(p.x - this.x) > 4) this.dir = p.x < this.x ? -1 : 1;
              this.state = 'windup';
              this.t = 0;
              break;
            }
          }
        }
      } else if (this.state === 'windup') {
        if (++this.t >= 28) {
          g.add(new PeppermintShot(g, this.x + this.dir * 10, this.y - 20, this.dir * 2.7));
          g.sfx('shoot');
          this.state = 'cooldown';
          this.t = 0;
        }
      } else {
        if (++this.t >= 80) {
          this.state = 'idle';
          this.cool = 15;
          this.t = 0;
        }
      }

      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;
        if (overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, this.cy, 10, 15)) {
          if (p.canHurtEnemies) { g.killBadnik(this, p); return; }
          p.takeDamage(this.x, g);
        }
      }
    }

    draw(ctx) {
      let sp = 'nutcracker_idle';
      if (this.state === 'windup') sp = 'nutcracker_wind' + ((this.t >> 2) & 1);
      G.blit(ctx, sp, this.x, this.y, { flip: this.dir > 0 });
    }
  }

  // =========================================================================
  // 4. SNOWGLOBEBOT + FrostSpark (Hovering Frost-Bell Drone)
  // =========================================================================
  class FrostSpark extends BaseObj {
    constructor(game, x, y, vx, vy) {
      super(game, x, y);
      this.xsp = vx || 0;
      this.ysp = vy || 1.2;
      this.t = 0;
      this.life = 140;
      this.always = true;
      this.z = 3;
    }

    update() {
      const g = this.game;
      const L = this.level;
      this.t++;
      if (--this.life <= 0) { this.destroy(); return; }
      this.x += this.xsp;
      this.y += this.ysp;
      if (L && L.raycast && this.ysp > 0) {
        const hit = L.raycast(this.x, this.y - 4, 0, 1, 8, 1, {});
        if (hit) {
          if (G.shards) G.shards(g, this.x, hit.y - 2, 4, FROST_SHARDS, { speed: 1.4, up: 1.4, size: 2 });
          this.destroy();
          return;
        }
      }
      for (const p of this.players) {
        if (!touchable(p) || p.protected) continue;
        if (overlap(p.x, p.y, p.wr - 2, p.hr - 4, this.x, this.y, 5, 5)) {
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

  class SnowGlobeBot extends BaseBadnik {
    constructor(game, x, y, props) {
      super(game, x, y, props);
      props = props || {};
      this.x0 = x;
      this.y0 = y;
      this.ampX = props.ampX !== undefined ? props.ampX : 28;
      this.ampY = props.ampY !== undefined ? props.ampY : 12;
      this.state = 'hover'; // 'hover' | 'spin'
      this.t = 0;
      this.frame = 0;
      this.angle = 0;
      this.orbRadius = 20;
      this.cool = 40;
      this.z = 2;
    }

    get cy() { return this.y; }

    update() {
      const g = this.game;
      this.frame++;
      this.t++;

      this.x = this.x0 + Math.sin(this.frame * 0.032) * this.ampX;
      this.y = this.y0 + Math.sin(this.frame * 0.064) * this.ampY;

      if (this.state === 'hover') {
        this.angle += 0.06;
        this.orbRadius += (20 - this.orbRadius) * 0.15;
        if (this.cool > 0) this.cool--;
        else {
          for (const p of this.players) {
            if (touchable(p) && Math.abs(p.x - this.x) < 140 && Math.abs(p.y - this.y) < 110) {
              this.state = 'spin';
              this.t = 0;
              break;
            }
          }
        }
      } else {
        this.angle += 0.13;
        this.orbRadius = 20 + Math.sin(Math.min(1, this.t / 50) * Math.PI) * 12;
        if (this.t === 28) {
          const s = g.sonic;
          const vx = s ? sgn(s.x - this.x) * 1.1 : 0;
          g.add(new FrostSpark(g, this.x, this.y + 10, vx, 1.5));
          g.sfx('freeze');
        }
        if (this.t >= 50) {
          this.state = 'hover';
          this.cool = 90;
          this.t = 0;
        }
      }

      // Dual hitbox: vulnerable central dome checked before orbiting jingle bells
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;
        if (overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, this.y, 10, 10)) {
          if (p.canHurtEnemies) {
            if (G.shards) G.shards(g, this.x, this.y, 8, FROST_SHARDS, { speed: 2.2, up: 2.2, size: 2 });
            g.killBadnik(this, p);
            return;
          }
          p.takeDamage(this.x, g);
          continue;
        }
        if (!p.protected) {
          for (let k = 0; k < 2; k++) {
            const a = this.angle + k * Math.PI;
            const ox = this.x + Math.cos(a) * this.orbRadius;
            const oy = this.y + Math.sin(a) * this.orbRadius;
            if (overlap(p.x, p.y, p.wr - 2, p.hr - 4, ox, oy, 5, 5)) {
              p.takeDamage(ox, g);
              break;
            }
          }
        }
      }
    }

    draw(ctx) {
      G.blit(ctx, 'snowglobebot_' + ((this.frame >> 3) & 1), this.x, this.y);
      for (let k = 0; k < 2; k++) {
        const a = this.angle + k * Math.PI;
        const ox = this.x + Math.cos(a) * this.orbRadius;
        const oy = this.y + Math.sin(a) * this.orbRadius;
        G.blit(ctx, 'jingle_orb' + (((this.frame >> 2) + k) & 1), ox, oy);
      }
    }
  }

  // ------------------------------------------------------------- registry --
  const regBadnik = G.registerBadnik || function (type, cls) {
    G.Badniks = G.Badniks || {};
    G.Badniks[type] = cls;
    if (G.Objects) G.Objects[cls.name] = cls;
  };
  regBadnik('elfbot', ElfBot);
  regBadnik('reindeerbot', ReindeerBot);
  regBadnik('nutcracker', NutcrackerBot);
  regBadnik('snowglobebot', SnowGlobeBot);

  if (G.Objects) {
    G.Objects.ElfBot = ElfBot;
    G.Objects.OrnamentBomb = OrnamentBomb;
    G.Objects.ReindeerBot = ReindeerBot;
    G.Objects.NutcrackerBot = NutcrackerBot;
    G.Objects.PeppermintShot = PeppermintShot;
    G.Objects.SnowGlobeBot = SnowGlobeBot;
    G.Objects.FrostSpark = FrostSpark;
  }
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
