// maker/bosses.js — Data-driven multi-phase CustomBoss engine (100% DOM-free).
// Built around Dr. Robotnik's Egg Mobile (js/characters/robotnik.js) with customizable
// attachments, 2-3 HP-gated phases, 5 movement patterns, 8 telegraphed attacks, hit-flash,
// chained defeat explosions, Robotnik escape flight, and Egg Capsule release.
(function (G) {
  'use strict';

  const TAU = Math.PI * 2;
  const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const overlap = (ax, ay, aw, ah, bx, by, bw, bh) =>
    Math.abs(ax - bx) < aw + bw && Math.abs(ay - by) < ah + bh;
  const touchable = (p) => !p.dead && !p.noPhysics && !p.hurt;
  const hitsPlayer = (p, x, y, hw, hh) =>
    touchable(p) && overlap(p.x, p.y, 8, p.hr - 3, x, y, hw, hh);

  function createBossClass(spec) {
    const Obj = G.Objects.Obj;
    const Parent = G.Boss || G.Objects.Boss;
    const id = spec.id || 'egg_custom';
    const maxHp = clamp((spec.hp | 0) || 8, 4, 16);
    const pal = spec.palette || {};
    const glowCol = pal.glow || pal.accent || '#48FFFF';
    const shardCols = [pal.primary || '#DA2424', pal.accent || '#FFDA24', glowCol, '#FFFFFF'];
    const phases = Array.isArray(spec.phases) && spec.phases.length ? spec.phases : [
      { hpMin: Math.ceil(maxHp * 0.5), move: 'hover_sweep', speed: 1.8, attacks: [{ type: 'aimed_orb', interval: 80, speed: 2.6 }] },
      { hpMin: 1, move: 'figure8', speed: 2.4, attacks: [{ type: 'spread_fan', count: 3, interval: 90, speed: 2.5 }] },
    ];
    const arenaCfg = spec.arena || {};

    class BossOrb extends Obj {
      constructor(game, x, y, xsp, ysp, boss) {
        super(game, x, y);
        this.xsp = xsp; this.ysp = ysp; this.boss = boss;
        this.life = 170; this.always = true; this.z = 4;
      }
      update() {
        const g = this.game;
        if (this.boss && (this.boss.dead || this.boss.state === 'exploding' || this.boss.state === 'escape')) {
          this.destroy(); return;
        }
        if (--this.life <= 0) { this.destroy(); return; }
        this.x += this.xsp; this.y += this.ysp;
        if (this.x < this.boss.arena.x1 - 32 || this.x > this.boss.arena.x2 + 32 || this.y > this.boss.arena.floorY + 16) {
          this.destroy(); return;
        }
        for (const p of this.players) {
          if (!p.protected && hitsPlayer(p, this.x, this.y, 5, 5)) {
            p.takeDamage(this.x, g);
            this.destroy(); return;
          }
        }
      }
      draw(ctx) {
        if (G.sprites && G.sprites['cboss_' + id + '_proj']) G.blit(ctx, 'cboss_' + id + '_proj', this.x, this.y);
        else { ctx.fillStyle = glowCol; ctx.fillRect(Math.round(this.x - 4), Math.round(this.y - 4), 8, 8); }
      }
    }

    class BossAnvil extends Obj {
      constructor(game, x, y, floorY, boss) {
        super(game, x, y);
        this.floorY = floorY; this.boss = boss;
        this.state = 'fall'; this.t = 0; this.ysp = 1.2;
        this.always = true; this.z = 0;
      }
      update() {
        const g = this.game;
        if (this.boss && (this.boss.dead || this.boss.state === 'exploding' || this.boss.state === 'escape')) {
          if (this.state !== 'cool') { this.destroy(); return; }
        }
        this.t++;
        if (this.state === 'fall') {
          this.ysp = Math.min(this.ysp + 0.25, 7.5);
          this.y += this.ysp;
          if (this.y >= this.floorY) {
            this.y = this.floorY; this.state = 'hot'; this.t = 0;
            g.sfx('slam');
            if (G.shards) G.shards(g, this.x, this.floorY - 4, 6, shardCols, { speed: 2, up: 2.2 });
            return;
          }
          for (const p of this.players) if (!p.protected && hitsPlayer(p, this.x, this.y - 10, 12, 10)) p.takeDamage(this.x, g);
        } else if (this.state === 'hot') {
          for (const p of this.players) if (!p.protected && hitsPlayer(p, this.x, this.floorY - 11, 14, 10)) p.takeDamage(this.x, g, { fire: true });
          if (this.t >= 34) {
            this.state = 'cool'; this.t = 0;
            this.solid(this.x - 16, this.floorY - 22, 32, 22, true);
          }
        } else if (this.t >= 220) {
          if (G.shards) G.shards(g, this.x, this.floorY - 11, 8, shardCols, { speed: 1.8, up: 2 });
          g.sfx('crumble');
          this.destroy();
        }
      }
      draw(ctx) {
        const sp = this.state === 'cool' ? 'cboss_anvil_cool' : 'cboss_anvil_hot';
        if (this.state === 'cool' && this.t > 185 && (this.game.frame & 2)) return;
        if (G.sprites && G.sprites[sp]) G.blit(ctx, sp, this.x, this.y);
        else { ctx.fillStyle = this.state === 'cool' ? '#6D6D91' : '#FF4824'; ctx.fillRect(Math.round(this.x - 16), Math.round(this.y - 22), 32, 22); }
      }
    }

    class BossShockwave extends Obj {
      constructor(game, x, floorY, dir, boss) {
        super(game, x, floorY);
        this.dir = dir; this.boss = boss; this.life = 90; this.always = true; this.z = 4;
      }
      update() {
        const g = this.game;
        if (this.boss && (this.boss.dead || this.boss.state === 'exploding' || this.boss.state === 'escape')) { this.destroy(); return; }
        this.x += this.dir * 3.4;
        if (--this.life <= 0 || this.x < this.boss.arena.x1 || this.x > this.boss.arena.x2) { this.destroy(); return; }
        for (const p of this.players) if (!p.protected && hitsPlayer(p, this.x, this.y - 8, 9, 8)) p.takeDamage(this.x, g);
      }
      draw(ctx) {
        const h = 10 + ((this.game.frame >> 1) & 3) * 2;
        ctx.fillStyle = glowCol;
        ctx.fillRect(Math.round(this.x - 7), Math.round(this.y - h), 14, h);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(Math.round(this.x - 4), Math.round(this.y - h + 2), 8, Math.max(2, h - 4));
      }
    }

    class BossBeam extends Obj {
      constructor(game, boss, telegraph) {
        super(game, boss.x, boss.y + 24);
        this.boss = boss;
        this.telegraph = Math.max(24, telegraph || 36);
        this.activeDur = 46;
        this.t = 0;
        this.always = true; this.z = 4;
      }
      update() {
        const g = this.game, b = this.boss;
        if (!b || b.dead || b.state === 'exploding' || b.state === 'escape') { this.destroy(); return; }
        this.x = b.x; this.y = b.y + 24;
        this.t++;
        if (this.t === this.telegraph) g.sfx('beam');
        if (this.t >= this.telegraph && this.t < this.telegraph + this.activeDur) {
          const floorY = b.arena.floorY;
          const beamH = Math.max(16, floorY - this.y);
          for (const p of this.players) {
            if (!p.protected && hitsPlayer(p, this.x, this.y + beamH * 0.5, 10, beamH * 0.5)) {
              p.takeDamage(this.x, g);
            }
          }
        }
        if (this.t >= this.telegraph + this.activeDur) this.destroy();
      }
      draw(ctx) {
        const floorY = this.boss.arena.floorY;
        const x = Math.round(this.x), y0 = Math.round(this.y), h = Math.max(8, Math.round(floorY - y0));
        if (this.t < this.telegraph) {
          const r = 4 + (this.t / this.telegraph) * 10;
          ctx.fillStyle = glowCol;
          ctx.beginPath(); ctx.arc(x, y0, r, 0, TAU); ctx.fill();
          if (this.t > this.telegraph - 16 && (this.t & 2)) {
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.fillRect(x - 1, y0, 2, h);
          }
        } else {
          ctx.fillStyle = glowCol;
          ctx.fillRect(x - 10, y0, 20, h);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(x - 4, y0, 8, h);
        }
      }
    }

    class CustomBoss extends Parent {
      constructor(game, arena, props) {
        super(game, arena, props);
        this.specId = id;
        this.hp = maxHp;
        this.maxHp = maxHp;
        this.x = arena.x2 - 80;
        this.y = arena.floorY - 210;
        this.targetY = arena.floorY - 92;
        this.facing = -1;
        this.state = 'enter';
        this.t = 0;
        this.invuln = 0;
        this.flash = 0;
        this.phaseIdx = 0;
        this.atkTimers = [];
        this.shieldAngle = 0;
        this.shieldOrbs = 0;
        this.slamSub = 'aim';
        this.slamT = 0;
        this.z = 3;
      }

      getPhase() {
        let bestIdx = 0;
        for (let i = 0; i < phases.length; i++) {
          if (this.hp <= (phases[i].hpMin !== undefined ? phases[i].hpMin : maxHp)) {
            bestIdx = i;
          }
        }
        // Fallback: sorted descending hpMin threshold match
        for (let i = phases.length - 1; i >= 0; i--) {
          if (this.hp <= (phases[i].hpMin || 1)) return { idx: i, def: phases[i] };
        }
        return { idx: bestIdx, def: phases[bestIdx] || phases[0] };
      }

      countMinions() {
        let c = 0;
        for (let i = 0; i < this.game.objs.length; i++) {
          const o = this.game.objs[i];
          if (!o.dead && o._bossMinion === this) c++;
        }
        return c;
      }

      triggerAttack(aDef) {
        const g = this.game, A = this.arena, s = g.sonic;
        const ox = this.x, oy = this.y + 22;
        const spd = aDef.speed || 2.7;
        switch (aDef.type) {
          case 'aimed_orb': {
            const ang = Math.atan2(s.y - oy, s.x - ox);
            g.add(new BossOrb(g, ox, oy, Math.cos(ang) * spd, Math.sin(ang) * spd, this));
            g.sfx('shoot');
            break;
          }
          case 'spread_fan': {
            const n = clamp((aDef.count | 0) || 3, 2, 7);
            const base = Math.atan2(s.y - oy, s.x - ox);
            for (let i = 0; i < n; i++) {
              const ang = base + (i - (n - 1) / 2) * 0.28;
              g.add(new BossOrb(g, ox, oy, Math.cos(ang) * spd, Math.sin(ang) * spd, this));
            }
            g.sfx('fireball');
            break;
          }
          case 'falling_platform_anvil': {
            const dx = clamp(this.x, A.x1 + 48, A.x2 - 48);
            g.add(new BossAnvil(g, dx, oy + 6, A.floorY, this));
            g.sfx('shoot');
            break;
          }
          case 'sweeping_beam': {
            g.add(new BossBeam(g, this, aDef.telegraph || 36));
            break;
          }
          case 'floor_shockwave': {
            g.add(new BossShockwave(g, ox - 8, A.floorY, -1, this));
            g.add(new BossShockwave(g, ox + 8, A.floorY, 1, this));
            g.sfx('slam');
            break;
          }
          case 'summon_badnik': {
            if (this.countMinions() < 2) {
              const bid = aDef.badnikId && G.Badniks && G.Badniks[aDef.badnikId]
                ? aDef.badnikId
                : (Object.keys(G.Badniks || {}).find((k) => k !== 'penguinator') || 'penguinator');
              if (G.Badniks && G.Badniks[bid]) {
                const m = g.add(new G.Badniks[bid](g, clamp(ox, A.x1 + 44, A.x2 - 44), A.floorY, { dir: sgn(s.x - ox) || -1 }));
                m._bossMinion = this;
                g.sfx('shoot');
              }
            }
            break;
          }
          case 'orbit_shields': {
            this.shieldOrbs = clamp((aDef.count | 0) || 4, 2, 6);
            g.sfx('shield');
            break;
          }
          case 'blackout_pulse': {
            if (g.level && g.level.darkMechanic && g.dimLights) g.dimLights(45);
            break;
          }
        }
      }

      update() {
        const g = this.game, A = this.arena, s = g.sonic;
        this.t++;
        if (this.invuln > 0) this.invuln--;
        if (this.flash > 0) this.flash--;
        this.shieldAngle += 0.06;

        if (this.state === 'enter') {
          this.y += (this.targetY - this.y) * 0.08;
          if (Math.abs(this.y - this.targetY) < 2 || this.t > 70) {
            this.y = this.targetY;
            this.state = 'fight';
            this.t = 0;
          }
          return;
        }

        if (this.state === 'exploding') {
          if ((this.t % 8) === 0) {
            const ex = this.x + (Math.random() - 0.5) * 44;
            const ey = this.y + (Math.random() - 0.5) * 32;
            g.add(new G.Objects.Explosion(g, ex, ey, 'boss'));
            if (G.shards) G.shards(g, ex, ey, 5, shardCols, { speed: 2.4, up: 2.5 });
            g.sfx('explosion');
          }
          if (this.t >= 84) {
            this.state = 'escape';
            this.t = 0;
            this.facing = 1;
          }
          return;
        }

        if (this.state === 'escape') {
          this.x += 3.6;
          this.y -= 0.7;
          if (this.x > A.x2 + 64 || this.t > 72) {
            g.bossDefeated();
            this.destroy();
          }
          return;
        }

        // ---- fight state ----
        const ph = this.getPhase();
        if (ph.idx !== this.phaseIdx) {
          this.phaseIdx = ph.idx;
          this.atkTimers = [];
          if (this.shieldOrbs > 0) {
            if (G.shards) G.shards(g, this.x, this.y, 10, shardCols, { speed: 2.8, up: 2.5 });
            this.shieldOrbs = 0;
          }
          if (arenaCfg.darkPhase && (this.phaseIdx + 1) >= arenaCfg.darkPhase && g.level && g.level.darkMechanic) {
            g.dimLights(50);
          }
        }
        const pDef = ph.def;
        const spd = pDef.speed || 2.0;
        const midX = (A.x1 + A.x2) * 0.5;
        const spanX = Math.max(64, (A.x2 - A.x1) * 0.5 - 48);
        const hoverY = A.floorY - 96;
        const lowY = A.floorY - 48;

        // Movement choreography (always visits jumpable height so Sonic can strike!)
        const mv = pDef.move || 'hover_sweep';
        if (mv === 'figure8') {
          this.x = midX + Math.sin(this.t * 0.022 * spd) * spanX;
          this.y = hoverY + 14 + Math.sin(this.t * 0.044 * spd) * 34;
        } else if (mv === 'swoop_dash') {
          const cyc = this.t % 150;
          if (cyc < 55) {
            const tx = midX + (cyc < 28 ? spanX : -spanX);
            this.x += (tx - this.x) * 0.08;
            this.y += (hoverY - 12 - this.y) * 0.08;
          } else if (cyc < 105) {
            const u = (cyc - 55) / 50;
            this.x = midX - spanX + u * spanX * 2;
            this.y = hoverY - 10 + Math.sin(u * Math.PI) * 52;
          } else {
            this.y += (lowY - 10 - this.y) * 0.09; // vulnerable hover window
          }
        } else if (mv === 'slam_bounce') {
          this.slamT++;
          if (this.slamSub === 'aim') {
            this.x += clamp(s.x - this.x, -spd * 1.4, spd * 1.4);
            this.y += (hoverY - 16 - this.y) * 0.1;
            if (this.slamT >= 64) { this.slamSub = 'drop'; this.slamT = 0; }
          } else if (this.slamSub === 'drop') {
            this.y += 5.5;
            if (this.y >= A.floorY - 34) {
              this.y = A.floorY - 34; this.slamSub = 'rest'; this.slamT = 0;
              g.sfx('slam');
              g.add(new BossShockwave(g, this.x - 10, A.floorY, -1, this));
              g.add(new BossShockwave(g, this.x + 10, A.floorY, 1, this));
            }
          } else {
            if (this.slamT >= 42) { this.slamSub = 'aim'; this.slamT = 0; }
          }
        } else if (mv === 'orbit_center') {
          this.x = midX + Math.cos(this.t * 0.025 * spd) * (spanX * 0.85);
          this.y = hoverY + 12 + Math.sin(this.t * 0.025 * spd) * 34;
        } else {
          // 'hover_sweep'
          this.x = midX + Math.sin(this.t * 0.018 * spd) * spanX;
          this.y = hoverY + 12 + Math.sin(this.t * 0.055) * 24;
        }
        this.x = clamp(this.x, A.x1 + 36, A.x2 - 36);
        this.facing = s.x < this.x ? -1 : 1;

        // Attacks
        const atks = Array.isArray(pDef.attacks) ? pDef.attacks : [];
        for (let i = 0; i < atks.length; i++) {
          const ad = atks[i];
          if (this.atkTimers[i] === undefined) this.atkTimers[i] = Math.max(40, Math.round((ad.interval || 90) * 0.6));
          if (--this.atkTimers[i] <= 0) {
            this.triggerAttack(ad);
            this.atkTimers[i] = Math.max(45, ad.interval || 90);
          }
        }

        // Orbit shield orb collisions
        if (this.shieldOrbs > 0) {
          for (let k = 0; k < this.shieldOrbs; k++) {
            const a = this.shieldAngle + k * (TAU / this.shieldOrbs);
            const ox = this.x + Math.cos(a) * 36, oy = this.y + Math.sin(a) * 36;
            for (const p of this.players) {
              if (!p.protected && hitsPlayer(p, ox, oy, 6, 6)) p.takeDamage(ox, g);
            }
          }
        }

        // Boss hull collision (vulnerable Egg Mobile cockpit)
        for (const p of this.players) {
          if (!touchable(p)) continue;
          const pad = p.attackPad || 0;
          if (!overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, this.y, 24, 22)) continue;
          if (p.canHurtEnemies) {
            if (this.invuln <= 0) {
              this.hp--;
              this.invuln = 34;
              this.flash = 20;
              g.sfx('bosshit');
              g.addScore(100);
              if (G.shards) G.shards(g, this.x, this.y, 6, shardCols, { speed: 2.2, up: 2 });
              if (this.hp <= 0) {
                this.state = 'exploding';
                this.t = 0;
                this.shieldOrbs = 0;
                g.addScore(1000);
                g.bossExploding();
              }
            }
            if (!p.grounded) {
              p.ysp = p.y < this.y ? -Math.max(3.8, Math.abs(p.ysp) * 0.85) : Math.max(2, Math.abs(p.ysp));
              p.xsp = (p.x < this.x ? -1 : 1) * Math.max(2.6, Math.abs(p.xsp));
            } else {
              p.gsp = (p.x < this.x ? -1 : 1) * 4;
            }
            return;
          }
          if (!p.protected) p.takeDamage(this.x, g);
        }
      }

      draw(ctx) {
        const flip = this.facing > 0;
        const fl = this.flash > 0 && ((this.flash >> 1) & 1);
        const attName = fl ? ('cboss_' + id + '_att_flash') : ('cboss_' + id + '_att');

        // 1. Custom attachment under Egg Mobile
        if (G.sprites && G.sprites[attName]) {
          G.blit(ctx, attName, this.x, this.y + 8, { flip });
        }
        // 2. Thruster flame
        if (this.state !== 'exploding' && (this.game.frame & 2) && G.sprites && G.sprites.eggmobile_flame) {
          G.blit(ctx, 'eggmobile_flame', this.x + (flip ? -30 : 30), this.y + 4, { flip });
        }
        // 3. Authentic Egg Mobile hull + Dr. Robotnik head
        if (G.sprites && G.sprites.eggmobile) {
          G.blit(ctx, 'eggmobile', this.x, this.y, { flip });
          const head = this.state === 'exploding' || this.state === 'escape'
            ? 'robotnik_head_defeated'
            : (this.flash > 0 ? 'robotnik_head_hurt' : ('robotnik_head' + ((this.game.frame >> 3) & 1)));
          G.blit(ctx, head, this.x, this.y - 18, { flip });
          if (G.sprites.eggmobile_cockpit) G.blit(ctx, 'eggmobile_cockpit', this.x, this.y, { flip });
        } else {
          ctx.fillStyle = fl ? '#FFFFFF' : (pal.primary || '#DA2424');
          ctx.fillRect(Math.round(this.x - 24), Math.round(this.y - 20), 48, 40);
        }
        // 4. Orbiting barrier shields
        if (this.shieldOrbs > 0) {
          for (let k = 0; k < this.shieldOrbs; k++) {
            const a = this.shieldAngle + k * (TAU / this.shieldOrbs);
            const ox = this.x + Math.cos(a) * 36, oy = this.y + Math.sin(a) * 36;
            if (G.sprites && G.sprites['cboss_' + id + '_orb']) G.blit(ctx, 'cboss_' + id + '_orb', ox, oy);
            else { ctx.fillStyle = glowCol; ctx.fillRect(Math.round(ox - 5), Math.round(oy - 5), 10, 10); }
          }
        }
      }
    }

    CustomBoss.spec = spec;
    return CustomBoss;
  }

  function register(spec) {
    if (!spec || !spec.id) return null;
    const cls = createBossClass(spec);
    if (G.registerBoss) G.registerBoss(spec.id, cls);
    return cls;
  }

  G.MakerBosses = {
    createBossClass,
    register,
  };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
