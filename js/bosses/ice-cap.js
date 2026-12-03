// bosses/ice-cap.js — Sonic 3 Ice Cap Zone end-boss machine (Obj_ICZEndBoss), tunables and projectiles.
(function (G) {
  'use strict';
  const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const overlap = (ax, ay, aw, ah, bx, by, bw, bh) => Math.abs(ax - bx) < aw + bw && Math.abs(ay - by) < ah + bh;
  const touchable = (p) => !p.dead && !p.noPhysics && !p.hurt;
  const hitsPlayer = (p, x, y, hw, hh) => touchable(p) && overlap(p.x, p.y, 8, p.hr - 3, x, y, hw, hh);

  const BaseObj = G.Objects.Obj;
  const BaseBoss = G.Boss || G.Objects.Boss;

  // Ice Cap Zone end boss (Obj_ICZEndBoss). Offsets in px from the machine origin, facing left
  // (mirrored when facing right). Heights are measured up from the arena floor.
  const ICZ_BOSS = {
    hp: 8, score: 1000, flashFrames: 32,
    hoverHeight: 144, enterSpeed: 1,
    patrolSpeed: 1.25, patrolMargin: 64, patrolFrames: 300, swingAmp: 6, swingRate: 0.05,
    fireEvery: 150, fireAt: 75, shotFrames: 50, shotGravity: 0.1,
    dipHeight: 120, dipDown: 60, dipHold: 70, dipUp: 60, dipTrack: 1,
    platformDrop: 40, platformSpeed: 1,           // spiked platform extension (px, px/frame)
    hitbox: { x: 0, y: 6, w: 26, h: 22 },          // cockpit + machine (half extents)
    hitboxTucked: { x: 0, y: 20, w: 26, h: 36 },   // ... including the tucked-in platform
    spikes: { x: 0, y: 51, w: 16, h: 6 },          // platform underside (moves with the extension)
    platformTop: 35, platformHalfW: 24,            // standable top of the extended platform
    defeatFrames: 100, explodeEvery: 7,
    // escape in the bare Egg Mobile: rise escapeRise px (not above camera top + escapeTop), then fly
    // right at escapeSpeed px/frame until escapeExit px past the arena
    escapeRise: 40, escapeTop: 40, escapeSpeed: 2, escapeExit: 120,
    parts: {
      body: { dx: 0, dy: 0 },                      // Map_ICZEndBoss frame 0 (the machine itself)
      head: { dx: 0, dy: -28 },                    // Child1_MakeRoboHead (0,-$1C)
      cockpit: { dx: 0, dy: 0 },                   // Obj_RobotnikShip4, mapping frame 9
      engine: { dx: 24, dy: 7 },                   // ChildObjDat_7233E (+$18,+7)
      pole: { dx: 0, dy: 11, follow: 36 / 66 },    // (0,+$B); slides 36px per 66px of platform travel
      platform: { dx: 0, dy: 45 },                 // (0,+$2D)
      flame: { dx: 30, dy: 0 },                    // Child1_MakeRoboShipFlame (+$1E,0)
    },
    // pieces thrown off when the machine breaks apart (ChildObjDat_7236C + the platform)
    debris: [
      { sprite: 'iczboss_half_l', dx: -20, dy: 4, xsp: -1.5, ysp: -3, spin: -0.06 },
      { sprite: 'iczboss_half_r', dx: 12, dy: 4, xsp: 1.5, ysp: -3.5, spin: 0.06 },
      { sprite: 'iczboss_bottom', dx: 0, dy: 28, xsp: 0.5, ysp: -1.5, spin: 0 },
      { sprite: 'iczboss_platform', dx: 0, dy: 45, xsp: -0.5, ysp: -1, spin: 0.02 },
    ],
  };

  if (G.Characters && G.Characters.robotnik) {
    if (G.extendCharacter) G.extendCharacter('robotnik', { boss: ICZ_BOSS });
    else G.Characters.robotnik.boss = ICZ_BOSS;
  }

  // Robotnik riding the Sonic 3 Ice Cap Zone end-boss machine (Obj_ICZEndBoss): Egg Mobile cockpit
  // on a freezer body with a telescoping spiked platform (its top is standable, its underside
  // hurts) that lobs frost balls. Art, palettes and every tunable: S3.Characters.robotnik.
  class Eggmobile extends BaseBoss {
    constructor(game, arena, props) {
      const R = G.Characters.robotnik, B = R.boss;
      super(game, arena, props);
      this.R = R; this.B = B; this.arena = arena; this.baseY = arena.floorY - B.hoverHeight;
      this.hp = B.hp; this.state = 'enter'; this.t = 0; this.flash = 0; this.dir = -1; this.facing = -1;
      this.ext = 0; this.retracting = false; this.escaping = false;   // platform extension (px)
      this.solid(this.x - B.platformHalfW, this.y, B.platformHalfW * 2, 8, true);
      this.dyn.active = false; this.platX = this.x; this.platY = this.y;
    }
    get flip() { return this.facing > 0; }       // the art faces left
    get tucked() { return this.ext < 4; }
    box(b, dy) { return { x: this.x + (this.flip ? -b.x : b.x), y: this.y + b.y + (dy || 0), w: b.w, h: b.h }; }
    // S3K Obj_RobotnikHead: frames 0/1 normally, 2 while hit (flashing), 3 once defeated
    headSprite() {
      const A = this.R.anims;
      if (this.state === 'defeated' || this.state === 'escape') return G.anim.at(A.defeated, 0);
      if (this.flash > 0) return G.anim.at(A.hurt, 0);
      return G.anim.at(A.head, this.game.frame);
    }
    update() {
      const g = this.game, s = g.sonic, A = this.arena, B = this.B;
      this.t++;
      if (this.flash > 0) this.flash--;
      switch (this.state) {
        case 'enter':                                  // descend into the arena
          this.y = Math.min(this.baseY, this.y + B.enterSpeed);
          if (this.y >= this.baseY) { this.state = 'patrol'; this.t = 0; }
          break;
        case 'patrol': {                               // drift and bob, platform lowered, frost balls
          this.x += this.dir * B.patrolSpeed;
          if (this.x < A.x1 + B.patrolMargin) this.dir = 1; else if (this.x > A.x2 - B.patrolMargin) this.dir = -1;
          this.facing = this.dir;
          this.y = this.baseY + Math.sin(this.t * B.swingRate) * B.swingAmp;
          this.retracting = this.t >= B.patrolFrames - B.platformDrop / B.platformSpeed;
          this.ext = clamp(this.ext + (this.retracting ? -B.platformSpeed : B.platformSpeed), 0, B.platformDrop);
          if (this.t % B.fireEvery === B.fireAt) this.fire();
          if (this.t >= B.patrolFrames && this.ext === 0) { this.state = 'dip'; this.t = 0; this.retracting = false; }
          break;
        }
        case 'dip': {                                  // swoop down over Sonic, platform tucked in
          const low = A.floorY - B.dipHeight, d1 = B.dipDown, d2 = d1 + B.dipHold, d3 = d2 + B.dipUp;
          if (this.t <= d1) { const k = this.t / d1; this.y = this.baseY + (low - this.baseY) * (1 - (1 - k) * (1 - k)); }
          else if (this.t <= d2) this.y = low;
          else if (this.t <= d3) { const k = (this.t - d2) / B.dipUp; this.y = low + (this.baseY - low) * k * k; }
          else { this.state = 'patrol'; this.t = 0; }
          if (this.t <= d2) { this.x += clamp(s.x - this.x, -B.dipTrack, B.dipTrack); if (Math.abs(s.x - this.x) > 8) this.facing = sgn(s.x - this.x); }
          this.x = clamp(this.x, A.x1 + 40, A.x2 - 40);
          break;
        }
        case 'defeated':
          if (this.t % B.explodeEvery === 0) { g.add(new G.Objects.Explosion(g, this.x + (Math.random() - 0.5) * 56, this.y + (Math.random() - 0.3) * 48, 'boss')); g.sfx('explosion'); }
          this.y += Math.sin(this.t * 0.5) * 0.5;
          if (this.t > B.defeatFrames) this.breakApart();
          break;
        case 'escape':                                 // Obj_RobotnikShipReady / Escape: rise, then flee right
          if (this.y > this.escapeY) { this.y -= 1; this.escaping = false; }
          else { this.x += B.escapeSpeed; this.escaping = true; }
          if (this.x > A.x2 + B.escapeExit) { this.destroy(); g.bossDefeated(); return; }
          break;
      }
      this.updatePlatform();
      if (this.state === 'defeated' || this.state === 'escape') return;
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;
        const hb = this.box(this.tucked ? B.hitboxTucked : B.hitbox);
        if (overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, hb.x, hb.y, hb.w, hb.h)) {
          if (p.canHurtEnemies) { if (this.flash === 0) this.hit(p); }
          else p.takeDamage(this.x, g);
        } else if (!this.tucked) {
          const sp = this.box(B.spikes, this.ext);
          if (hitsPlayer(p, sp.x, sp.y, sp.w, sp.h)) p.takeDamage(this.x, g);
        }
      }
    }
    // the fully lowered platform is a one-way solid that carries whoever stands on it
    updatePlatform() {
      const B = this.B, d = this.dyn;
      const px = this.x, py = this.y + B.platformTop + this.ext, dx = px - this.platX, dy = py - this.platY;
      this.platX = px; this.platY = py;
      if (d.active) for (const p of this.players) if (p.grounded && p.groundObj === this) { p.x += dx; p.y += dy; }
      d.set(px - B.platformHalfW, py, B.platformHalfW * 2, 8);
      d.active = this.state === 'patrol' && !this.retracting && this.ext >= B.platformDrop;
    }
    hit(p) {
      const B = this.B;
      this.hp--; this.flash = B.flashFrames; this.game.sfx('bosshit');
      const away = p.x < this.x ? -1 : 1;
      if (p.grounded) { p.gsp = away * Math.max(3, Math.abs(p.gsp)); }
      else { p.ysp = p.ysp > 0 ? -p.ysp : Math.max(p.ysp, -2) - 1; p.xsp = away * Math.max(2, Math.abs(p.xsp)); }
      if (this.hp <= 0) { this.state = 'defeated'; this.t = 0; this.flash = 0; this.game.addScore(B.score, this.x, this.y - 24); this.game.bossExploding(); }
    }
    // the machine falls apart and Robotnik flies off in the bare Egg Mobile
    breakApart() {
      const g = this.game, f = this.flip ? -1 : 1;
      for (const d of this.B.debris) {
        const ext = d.sprite === 'iczboss_platform' ? this.ext : 0;
        g.add(new G.Objects.Debris(g, d.sprite, this.x + d.dx * f, this.y + d.dy + ext, d.xsp * f, d.ysp, d.spin * f, this.flip));
      }
      for (let i = 0; i < 4; i++) g.add(new G.Objects.Explosion(g, this.x + (Math.random() - 0.5) * 48, this.y + Math.random() * 40, 'boss'));
      g.sfx('explosion');
      this.state = 'escape'; this.t = 0; this.ext = 0; this.facing = 1;
      this.escapeY = Math.max(g.cam.y + this.B.escapeTop, this.y - this.B.escapeRise);   // stay in view
    }
    // Sub_ICZEndBoss_FireShot: fires a frost ball that arcs downward and leaves a cloud
    fire() {
      const g = this.game, f = this.flip ? -1 : 1;
      const sx = this.x - 22 * f, sy = this.y + 12;
      g.add(new FreezeShot(g, sx, sy, -1.8 * f, -1.5));
      g.sfx('shoot');
    }
    draw(ctx) {
      const B = this.B, f = this.flip, fl = this.flash > 0 ? '_flash' : '';
      if (this.state === 'escape') {
        const hf = this.escaping && (this.game.frame & 2) ? 'flame1' : 'flame0';
        G.blit(ctx, 'eggmobile_flame_' + hf, this.x - 30, this.y, { flip: true });
        G.blit(ctx, 'eggmobile_cockpit', this.x, this.y, { flip: true });
        G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: true });
        return;
      }
      if (this.state === 'defeated') {
        G.blit(ctx, 'iczboss_bottom' + fl, this.x, this.y + 28, { flip: f });
        G.blit(ctx, 'iczboss_half_l' + fl, this.x - 20 * (f ? -1 : 1), this.y + 4, { flip: f });
        G.blit(ctx, 'iczboss_half_r' + fl, this.x + 12 * (f ? -1 : 1), this.y + 4, { flip: f });
        G.blit(ctx, 'eggmobile_cockpit', this.x, this.y, { flip: f });
        G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: f });
        return;
      }
      // normal / patrol / dip: multipart composite assembly
      const pY = this.y + B.parts.platform.dy + this.ext;
      const poleY = this.y + B.parts.pole.dy + this.ext * B.parts.pole.follow;
      G.blit(ctx, 'iczboss_pole', this.x, poleY);
      G.blit(ctx, 'iczboss_platform', this.x, pY, { flip: f });
      G.blit(ctx, 'iczboss_body' + fl, this.x, this.y, { flip: f });
      G.blit(ctx, 'eggmobile_cockpit', this.x, this.y, { flip: f });
      G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: f });
      G.blit(ctx, 'iczboss_engine', this.x + 24 * (f ? -1 : 1), this.y + 7, { flip: f });
    }
  }

  // Frost projectile shot by the Ice Cap boss (freezes on hit)
  class FreezeShot extends BaseObj {
    constructor(game, x, y, xsp, ysp) {
      super(game, x, y);
      this.xsp = xsp; this.ysp = ysp; this.t = 0; this.always = true; this.z = 3;
    }
    update() {
      const g = this.game;
      this.t++;
      this.x += this.xsp; this.y += this.ysp; this.ysp += 0.1;
      const h = g.level.raycast(this.x, this.y, 0, 1, 6, 1, {});
      if (h || this.y >= g.bossArena.floorY) {
        this.destroy();
        g.add(new FrostCloud(g, this.x, (h ? h.y : g.bossArena.floorY) - 16));
        g.sfx('freeze');
        return;
      }
      for (const p of this.players) {
        if (!touchable(p) || !overlap(p.x, p.y, p.wr, p.hr, this.x, this.y, 6, 6)) continue;
        this.destroy();
        g.sfx('freeze');
        // Don't spawn a block on top of a player; just shatter.
        G.shards(g, this.x, this.y, 8, ['#a0e8ff', '#48a0f0', '#f8f8f8']);
        p.takeDamage(this.x, g);
        return;
      }
    }
    draw(ctx) { G.blit(ctx, 'frost_orb' + ((this.t >> 2) & 3), this.x, this.y); }
  }

  // Cloud left behind by a freeze shot that expands and hurts
  class FrostCloud extends BaseObj {
    constructor(game, x, y) { super(game, x, y); this.t = 0; this.always = true; this.z = 2; }
    update() {
      const g = this.game;
      this.t++;
      if (this.t >= 20) { this.destroy(); return; }
      for (const p of this.players) {
        if (touchable(p) && overlap(p.x, p.y, p.wr, p.hr, this.x, this.y, 14, 14)) p.takeDamage(this.x, g);
      }
    }
    draw(ctx) {
      const f = G.anim.at(G.Characters.robotnik.anims.frostCloud, this.t);
      G.blit(ctx, f, this.x, this.y);
    }
  }

  G.registerBoss('eggmobile', Eggmobile);
  G.registerBoss('iczboss', Eggmobile);
  if (G.Objects) {
    G.Objects.Eggmobile = Eggmobile;
    G.Objects.FreezeShot = FreezeShot;
    G.Objects.FrostCloud = FrostCloud;
  }

  // =========================================================================
  // Ice Cap Zone Act 2 Boss — Dr. Robotnik's "EggGlacier" (12 HP, 3 Phases)
  //   Phase 1 (HP 12..9): Cryo Prism Barrage — brisk patrol with 2 orbiting
  //                       cryo prism shields, aimed 2-bolt GlacierBolt spreads,
  //                       telegraphed ceiling GlacierSpike lances, low swoops.
  //   Phase 2 (HP 8..5):  Blizzard Cryo-Storm — blasts intense blowing ice-shard
  //                       flurries (BlizzardShards + howling cryo gusts) across
  //                       the arena while charging & sweeping a floor-skimming
  //                       CryoBeam laser + faster prism dive-swoops (NO darkness!).
  //   Phase 3 (HP 4..1):  Absolute Zero Overdrive — shatters both cryo prisms
  //                       into spinning Debris + explosions, switches hull to
  //                       glacier_hull_hot, unleashes 6-way radial GlacierBolt
  //                       nova rings and aggressive low swoop-ram passes.
  // =========================================================================
  const TAU = Math.PI * 2;
  const CRYO_COLORS = ['#24D8FC', '#90FCFC', '#FCFCFC', '#906CB4', '#6C4890'];
  const BEAM_COLORS = ['#24D8FC', '#90FCFC', '#FCFCFC', '#FC48B4'];

  // --------------------------------------------------------- BlizzardShard --
  // Phase 2 wind-driven razor ice shard blasted across the arena during the Cryo-Storm.
  class BlizzardShard extends BaseObj {
    constructor(game, x, y, xsp, ysp, boss) {
      super(game, x, y);
      this.xsp = xsp;
      this.ysp = ysp;
      this.boss = boss || null;
      this.t = 0;
      this.life = 140;
      this.always = true;
      this.z = 4;
    }

    shatter() {
      if (this.dead) return;
      G.shards(this.game, this.x, this.y, 4, CRYO_COLORS, {
        w: 6, h: 6, speed: 1.5, up: 1.0, size: 2,
      });
      this.destroy();
    }

    update() {
      const g = this.game;
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        this.shatter();
        return;
      }
      this.t++;
      this.x += this.xsp;
      this.y += this.ysp;
      if (--this.life <= 0) {
        this.destroy();
        return;
      }
      const A = (this.boss && this.boss.arena) || g.bossArena;
      if (A) {
        if (this.x < A.x1 - 14 || this.x > A.x2 + 14 || this.y < (A.ceilY || A.floorY - 224) - 16 || this.y >= A.floorY) {
          this.shatter();
          return;
        }
      }
      for (const p of this.players) {
        if (!p.protected && hitsPlayer(p, this.x, this.y, 5, 3)) {
          p.takeDamage(this.x, g);
          g.sfx('freeze');
          this.shatter();
          return;
        }
      }
    }

    draw(ctx) {
      const x = Math.round(this.x), y = Math.round(this.y);
      const dir = this.xsp >= 0 ? 1 : -1;
      const pulse = (this.t >> 1) & 1;
      // Trailing frosted wind streak
      ctx.fillStyle = 'rgba(144, 252, 252, 0.55)';
      ctx.fillRect(dir > 0 ? x - 11 : x + 4, y - 1, 7, 2);
      // Faceted Genesis ice-shard spearhead
      ctx.fillStyle = '#004890';
      ctx.fillRect(x - 5, y - 3, 10, 6);
      ctx.fillStyle = pulse ? '#90FCFC' : '#24D8FC';
      ctx.fillRect(x - 4, y - 2, 8, 4);
      ctx.fillStyle = '#FCFCFC';
      ctx.fillRect(dir > 0 ? x : x - 4, y - 1, 4, 2);
      ctx.fillRect(dir > 0 ? x + 4 : x - 6, y - 1, 2, 2);
    }
  }

  // ----------------------------------------------------------- GlacierBolt --
  class GlacierBolt extends BaseObj {
    constructor(game, x, y, xsp, ysp, boss) {
      super(game, x, y);
      this.xsp = xsp;
      this.ysp = ysp;
      this.boss = boss || null;
      this.t = 0;
      this.life = 180;
      this.always = true;
      this.z = 4;
    }

    shatter() {
      if (this.dead) return;
      G.shards(this.game, this.x, this.y, 5, CRYO_COLORS, {
        w: 8, h: 8, speed: 1.8, up: 1.4, size: 2,
      });
      this.destroy();
    }

    update() {
      const g = this.game;
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        this.shatter();
        return;
      }
      this.t++;
      this.x += this.xsp;
      this.y += this.ysp;
      if (--this.life <= 0) {
        this.destroy();
        return;
      }
      const A = (this.boss && this.boss.arena) || g.bossArena;
      if (A) {
        if (this.x < A.x1 - 12 || this.x > A.x2 + 12 || this.y < (A.ceilY || A.floorY - 224) - 24 || this.y >= A.floorY) {
          this.shatter();
          return;
        }
      }
      for (const p of this.players) {
        if (!p.protected && hitsPlayer(p, this.x, this.y, 5, 5)) {
          p.takeDamage(this.x, g);
          g.sfx('freeze');
          this.shatter();
          return;
        }
      }
    }

    draw(ctx) {
      G.blit(ctx, 'glacier_bolt' + ((this.t >> 2) & 1), this.x, this.y);
    }
  }

  // ---------------------------------------------------------- GlacierSpike --
  // Telegraphed ceiling cryo lance dropped across the boss arena.
  class GlacierSpike extends BaseObj {
    constructor(game, x, ceilY, floorY, boss) {
      super(game, x, ceilY + 14);
      this.ceilY = ceilY;
      this.floorY = floorY;
      this.boss = boss || null;
      this.state = 'telegraph';
      this.t = 0;
      this.ysp = 0;
      this.always = true;
      this.z = 3;
    }

    shatter(silent) {
      if (this.dead) return;
      const g = this.game;
      G.shards(g, this.x, Math.min(this.y + 10, this.floorY - 2), 8, CRYO_COLORS, {
        w: 12, h: 14, speed: 2.3, up: 2.4,
      });
      if (!silent) g.sfx('icecrash');
      this.destroy();
    }

    update() {
      const g = this.game;
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        this.shatter(true);
        return;
      }
      this.t++;
      if (this.state === 'telegraph') {
        if ((this.t % 8) === 0) {
          G.shards(g, this.x, this.y + 12, 2, CRYO_COLORS, {
            w: 8, h: 4, speed: 0.6, up: -0.4, g: 0.08, size: 2,
          });
        }
        if (this.t >= 32) {
          this.state = 'fall';
          this.t = 0;
          this.ysp = 1.4;
        }
        return;
      }

      // Falling cryo lance
      this.ysp = Math.min(this.ysp + 0.30, 8.8);
      this.y += this.ysp;
      if (this.y + 14 >= this.floorY) {
        this.y = this.floorY - 14;
        this.shatter(false);
        return;
      }
      for (const p of this.players) {
        if (!p.protected && hitsPlayer(p, this.x, this.y, 5, 13)) {
          p.takeDamage(this.x, g);
          this.shatter(false);
          return;
        }
      }
    }

    draw(ctx) {
      const off = this.state === 'telegraph' ? (((this.t >> 1) & 1) ? 1 : -1) : 0;
      if (this.state === 'telegraph' && (this.t & 2) === 0) {
        // Subtle vertical cryo targeting laser line down to the arena floor
        ctx.fillStyle = 'rgba(36, 216, 252, 0.35)';
        ctx.fillRect(Math.round(this.x - 1), Math.round(this.y + 14), 2, Math.max(0, Math.round(this.floorY - (this.y + 14))));
      }
      G.blit(ctx, 'glacier_spike', this.x + off, this.y);
    }
  }

  // -------------------------------------------------------------- CryoBeam --
  // Phase 2 floor-skimming cryogenic laser projected from EggGlacier's emitter.
  class CryoBeam extends BaseObj {
    constructor(game, boss, duration) {
      super(game, boss.x, boss.y + 34);
      this.boss = boss;
      this.duration = duration || 76;
      this.t = 0;
      this.always = true;
      this.z = 4;
      this.impactX = boss.x;
      this.floorY = boss.floorY;
    }

    update() {
      const g = this.game;
      const b = this.boss;
      if (!b || b.dead || b.state !== 'beam_sweep') {
        this.destroy();
        return;
      }
      this.t++;
      if (this.t >= this.duration) {
        this.destroy();
        return;
      }
      this.x = b.x;
      this.y = b.y + 34;
      this.floorY = b.floorY;
      // Angle the freeze-beam slightly forward along sweep direction so it skims the floor ahead
      this.impactX = clamp(b.x + b.dir * 26, b.x1 + 16, b.x2 - 16);

      if ((this.t % 4) === 0) {
        G.shards(g, this.impactX, this.floorY - 4, 2, BEAM_COLORS, {
          w: 16, h: 4, speed: 1.5, up: 1.8, g: 0.08, size: 2,
        });
      }

      // Floor-skimming frost surge & narrow beam core damage unprotected players
      const midX = (this.x + this.impactX) * 0.5;
      const midY = (this.y + this.floorY) * 0.5;
      const midHH = Math.max(8, (this.floorY - this.y) * 0.34);
      for (const p of this.players) {
        if (p.protected) continue;
        if (hitsPlayer(p, this.impactX, this.floorY - 7, 16, 7) ||
            hitsPlayer(p, midX, midY, 5, midHH)) {
          p.takeDamage(this.impactX, g);
          g.sfx('freeze');
        }
      }
    }

    draw(ctx) {
      const sx = Math.round(this.x), sy = Math.round(this.y);
      const ex = Math.round(this.impactX), ey = Math.round(this.floorY);
      const pulse = (this.t >> 1) & 1;

      ctx.save();
      ctx.lineCap = 'round';
      // Outer violet-cyan plasma envelope
      ctx.strokeStyle = '#6C48D8';
      ctx.lineWidth = pulse ? 10 : 8;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      // Mid electric cryogenic cyan shaft
      ctx.strokeStyle = '#24D8FC';
      ctx.lineWidth = pulse ? 6 : 5;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      // Blazing white-cyan core
      ctx.strokeStyle = '#FCFCFC';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.restore();

      // Floor-skimming cryo flare crest at impact point
      const fw = pulse ? 34 : 28;
      ctx.fillStyle = '#24D8FC';
      ctx.fillRect(Math.round(ex - fw * 0.5), ey - 7, fw, 7);
      ctx.fillStyle = '#90FCFC';
      ctx.fillRect(Math.round(ex - fw * 0.35), ey - 5, Math.round(fw * 0.7), 4);
      ctx.fillStyle = '#FCFCFC';
      ctx.fillRect(Math.round(ex - 7), ey - 4, 14, 3);
    }
  }

  // ------------------------------------------------------------ EggGlacier --
  class EggGlacier extends BaseBoss {
    constructor(game, arena, props) {
      super(game, arena, props || {});
      this.arena = arena;
      this.x1 = arena.x1;
      this.x2 = arena.x2;
      this.midX = (arena.x1 + arena.x2) * 0.5;
      this.floorY = arena.floorY;
      this.ceilY = arena.ceilY !== undefined ? arena.ceilY : arena.floorY - 224;

      this.x = arena.x2 - 80;
      this.y = this.ceilY - 40;
      this.baseY = this.floorY - 114;

      // 12 HP hard Act 2 boss tuning
      this.hp = (props && props.hp) || 12;
      this.maxHp = this.hp;
      this.flashFrames = 24;
      this.score = 2000;
      this.flash = 0;
      this.phase = 1;
      this.state = 'enter';
      this.t = 0;
      this.phaseT = 0;
      this.dir = -1;
      this.facing = -1;
      this.escaping = false;
      this.escapeY = this.baseY - 40;

      // Orbiting cryo prism shields (active in Phases 1 & 2, shattered in Phase 3)
      this.prismsActive = true;
      this.prismAngle = 0;
      this.prismRadius = 0; // expands smoothly to 44px on enter

      // Phase 1 / 2 / 3 attack trackers
      this.emitterCharge = 0;
      this.overdrive = false;
      this.stormWind = 0;     // 0..1 intensity of Phase 2 Blizzard Cryo-Storm flurry
      this.windDir = -1;      // horizontal gust direction across arena
      this.swoopStartY = this.baseY;
      this.sweepSide = 1;     // +1 starts right & sweeps left, -1 starts left & sweeps right
      this.beamCycles = 0;
      this.novaOffset = 0;
      this.ramStartY = this.floorY - 94;

      // Owned arena projectiles & hazards
      this.bolts = [];
      this.spikes = [];
      this.stormShards = [];
      this.beam = null;
    }

    get flip() { return this.facing > 0; }

    headSprite() {
      const R = G.Characters && G.Characters.robotnik;
      if (this.state === 'defeated' || this.state === 'escape') {
        return R && R.anims && G.anim ? G.anim.at(R.anims.defeated, 0) : 'robotnik_head_defeated';
      }
      if (this.flash > 0) {
        return R && R.anims && G.anim ? G.anim.at(R.anims.hurt, 0) : 'robotnik_head_hurt';
      }
      return R && R.anims && G.anim
        ? G.anim.at(R.anims.head, this.game.frame)
        : (((this.game.frame / 6) | 0) & 1 ? 'robotnik_head1' : 'robotnik_head0');
    }

    prismPositions() {
      const r = this.prismRadius;
      const cy = this.y + 4;
      return [
        { x: this.x + Math.cos(this.prismAngle) * r, y: cy + Math.sin(this.prismAngle) * r },
        { x: this.x + Math.cos(this.prismAngle + Math.PI) * r, y: cy + Math.sin(this.prismAngle + Math.PI) * r },
      ];
    }

    fireAimedSpread(count, spreadRad, speed) {
      const g = this.game, s = g.sonic;
      const ox = this.x, oy = this.y + 26;
      const tx = s && !s.dead ? s.x : this.midX;
      const ty = s && !s.dead ? s.y : this.floorY - 24;
      const baseAngle = Math.atan2(ty - oy, tx - ox);
      this.bolts = this.bolts.filter((b) => !b.dead);
      for (let i = 0; i < count; i++) {
        const off = count === 1 ? 0 : (i / (count - 1) - 0.5) * spreadRad;
        const a = baseAngle + off;
        const bolt = new GlacierBolt(g, ox, oy, Math.cos(a) * speed, Math.sin(a) * speed, this);
        this.bolts.push(bolt);
        g.add(bolt);
      }
      g.sfx('shoot');
    }

    fireRadialNova(count, speed) {
      const g = this.game;
      const ox = this.x, oy = this.y + 20;
      this.bolts = this.bolts.filter((b) => !b.dead);
      for (let i = 0; i < count; i++) {
        const a = this.novaOffset + (i / count) * TAU;
        const bolt = new GlacierBolt(g, ox, oy, Math.cos(a) * speed, Math.sin(a) * speed, this);
        this.bolts.push(bolt);
        g.add(bolt);
      }
      this.novaOffset = (this.novaOffset + Math.PI / count) % TAU;
      g.sfx('freeze');
      g.sfx('shoot');
    }

    dropSpikePair() {
      const g = this.game, s = g.sonic;
      this.spikes = this.spikes.filter((sp) => !sp.dead);
      while (this.spikes.length > 2) this.spikes.shift().shatter(true);
      const lo = this.x1 + 36, hi = this.x2 - 36;
      const xA = clamp(s && !s.dead ? s.x : this.midX, lo, hi);
      const side = xA > this.midX ? -1 : 1;
      const xB = clamp(xA + side * 78, lo, hi);
      const sp1 = new GlacierSpike(g, xA, this.ceilY, this.floorY, this);
      this.spikes.push(sp1);
      g.add(sp1);
      if (Math.abs(xB - xA) >= 48) {
        const sp2 = new GlacierSpike(g, xB, this.ceilY, this.floorY, this);
        this.spikes.push(sp2);
        g.add(sp2);
      }
    }

    fireBlizzardFlurry(dir, heights, speed) {
      const g = this.game;
      const sx = dir > 0 ? this.x1 + 8 : this.x2 - 8;
      this.stormShards = this.stormShards.filter((sh) => !sh.dead);
      while (this.stormShards.length > 4) this.stormShards.shift().shatter();
      for (let i = 0; i < heights.length; i++) {
        const sy = this.floorY - heights[i];
        const shard = new BlizzardShard(g, sx - dir * i * 18, sy, dir * speed, 0.16 + i * 0.04, this);
        this.stormShards.push(shard);
        g.add(shard);
      }
      // Blowing frost burst particles swept sideways across the arena
      G.shards(g, sx, this.floorY - 84, 8, CRYO_COLORS, {
        w: 12, h: 96, speed: 1.4, up: 0.4, vx: dir * 3.6, g: 0.03, size: 2,
      });
    }

    emitStormGust(dir) {
      const g = this.game;
      const sx = dir > 0 ? this.x1 + 6 : this.x2 - 6;
      const sy = this.floorY - 24 - Math.random() * 140;
      G.shards(g, sx, sy, 2, CRYO_COLORS, {
        w: 10, h: 24, speed: 0.9, up: 0.1, vx: dir * 4.4, g: 0.02, size: 2,
      });
    }

    clearHazards() {
      if (this.beam && !this.beam.dead) this.beam.destroy();
      this.beam = null;
      for (const b of this.bolts) if (!b.dead) b.shatter();
      this.bolts.length = 0;
      for (const sp of this.spikes) if (!sp.dead) sp.shatter(true);
      this.spikes.length = 0;
      for (const sh of this.stormShards) if (!sh.dead) sh.shatter();
      this.stormShards.length = 0;
    }

    shatterPrisms() {
      if (!this.prismsActive) return;
      const g = this.game;
      const orbs = this.prismPositions();
      this.prismsActive = false;
      for (let i = 0; i < orbs.length; i++) {
        const o = orbs[i];
        const dir = o.x < this.x ? -1 : 1;
        g.add(new G.Objects.Debris(g, 'glacier_prism0', o.x, o.y, dir * 2.4, -3.4, dir * 0.16, false));
        g.add(new G.Objects.Explosion(g, o.x, o.y, 'boss'));
        G.shards(g, o.x, o.y, 10, CRYO_COLORS, { speed: 2.6, up: 2.8 });
      }
      g.sfx('icecrash');
      g.sfx('explosion');
    }

    enterPhase2() {
      const g = this.game;
      this.phase = 2;
      this.state = 'storm_charge';
      this.t = 0;
      this.emitterCharge = 1;
      this.beamCycles = 0;
      this.sweepSide = this.x >= this.midX ? 1 : -1;
      this.windDir = -this.sweepSide;
      this.stormWind = 0.55;
      // Unleash Phase 2 Blizzard Cryo-Storm flurry (NO darkness/blackout/ghosts!)
      g.sfx('freeze');
      G.shards(g, this.x, this.y + 10, 16, CRYO_COLORS, { w: 44, h: 28, speed: 2.8, up: 2.0, vx: this.windDir * 2.2 });
    }

    enterPhase3() {
      const g = this.game;
      this.phase = 3;
      this.state = 'overdrive_nova';
      this.t = 0;
      this.overdrive = true;
      this.emitterCharge = 1;
      if (this.beam && !this.beam.dead) { this.beam.destroy(); this.beam = null; }
      for (const sh of this.stormShards) if (!sh.dead) sh.shatter();
      this.stormShards.length = 0;
      // Shatter both orbiting cryo prisms into spinning Debris + explosions!
      this.shatterPrisms();
    }

    update() {
      const g = this.game, s = g.sonic;
      this.t++;
      this.phaseT++;
      if (this.flash > 0) this.flash--;

      const stormActive = this.phase === 2 && this.state !== 'defeated' && this.state !== 'escape';
      this.stormWind = clamp(this.stormWind + (stormActive ? 0.04 : -0.04), 0, 1);

      if (this.prismsActive) {
        this.prismAngle = (this.prismAngle + (this.phase === 2 ? 0.078 : 0.055)) % TAU;
        if (this.prismRadius < 44) {
          this.prismRadius = Math.min(44, this.prismRadius + 0.85);
        }
      }

      switch (this.state) {
        case 'enter': {
          this.y = Math.min(this.baseY, this.y + 2.0);
          this.facing = -1;
          if (this.y >= this.baseY) {
            this.y = this.baseY;
            this.state = 'patrol';
            this.t = 0;
          }
          break;
        }

        // ---------------- Phase 1: Cryo Prism Barrage ---------------------
        case 'patrol': {
          this.emitterCharge = 0;
          this.x += this.dir * 2.0;
          if (this.x < this.x1 + 50) { this.x = this.x1 + 50; this.dir = 1; }
          else if (this.x > this.x2 - 50) { this.x = this.x2 - 50; this.dir = -1; }
          this.facing = this.dir;
          this.y = (this.floorY - 110) + Math.sin(this.phaseT * 0.075) * 6;

          if (this.t === 34 || this.t === 84) {
            this.fireAimedSpread(2, 0.46, 3.1);
          }
          if (this.t === 58) {
            this.dropSpikePair();
          }
          if (this.t >= 108) {
            this.state = 'swoop';
            this.t = 0;
            this.swoopStartY = this.y;
          }
          break;
        }

        case 'swoop': {
          // Low counter-attack swoop down to floorY - 82
          this.emitterCharge = 0;
          const lowY = this.floorY - 82;
          const d1 = 22, d2 = d1 + 54, d3 = d2 + 22;
          if (this.t <= d1) {
            const k = this.t / d1;
            this.y = this.swoopStartY + (lowY - this.swoopStartY) * (1 - (1 - k) * (1 - k));
          } else if (this.t <= d2) {
            this.y = lowY + Math.sin((this.t - d1) * 0.16) * 2;
          } else if (this.t <= d3) {
            const k = (this.t - d2) / 22;
            this.y = lowY + (this.baseY - lowY) * (k * k);
          } else {
            this.y = this.baseY;
            this.state = 'patrol';
            this.t = 0;
            break;
          }
          if (this.t <= d2 && s && !s.dead) {
            this.x += clamp(s.x - this.x, -1.45, 1.45);
            if (Math.abs(s.x - this.x) > 8) this.facing = sgn(s.x - this.x);
          }
          if (this.t === 44 && s && !s.dead && Math.abs(s.x - this.x) > 76) {
            this.fireAimedSpread(1, 0, 3.2);
          }
          this.x = clamp(this.x, this.x1 + 48, this.x2 - 48);
          break;
        }

        // ---------------- Phase 2: Blizzard Cryo-Storm & Freeze Beam ------
        case 'storm_charge': {
          this.emitterCharge = 1;
          const targetX = this.sweepSide > 0 ? this.x2 - 54 : this.x1 + 54;
          const targetY = this.floorY - 90;
          this.x += clamp(targetX - this.x, -3.2, 3.2);
          this.y += (targetY - this.y) * 0.14;
          this.dir = -this.sweepSide;
          this.windDir = this.dir;
          this.facing = this.dir;

          if (this.t === 14) g.sfx('beam');
          if (this.t === 18) {
            this.fireBlizzardFlurry(this.windDir, [42, 98], 3.0);
            g.sfx('freeze');
          }
          if ((this.t % 4) === 0) this.emitStormGust(this.windDir);
          if ((this.t % 6) === 0) {
            G.shards(g, this.x, this.y + 30, 2, BEAM_COLORS, { w: 12, h: 6, speed: 1.2, up: 0.4, g: 0.03, size: 2 });
          }
          if (this.t >= 34) {
            this.state = 'beam_sweep';
            this.t = 0;
            this.beam = g.add(new CryoBeam(g, this, 76));
          }
          break;
        }

        case 'beam_sweep': {
          this.emitterCharge = 1;
          this.x += this.dir * 2.55;
          this.y = (this.floorY - 88) + Math.sin(this.t * 0.14) * 3;
          this.windDir = this.dir;
          this.facing = this.dir;

          if ((this.t % 3) === 0) this.emitStormGust(this.windDir);
          if (this.t === 26) this.fireBlizzardFlurry(this.windDir, [82, 134], 3.2);
          if (this.t === 44) this.dropSpikePair();

          const hitEdge = (this.dir < 0 && this.x <= this.x1 + 48) || (this.dir > 0 && this.x >= this.x2 - 48);
          if (hitEdge || this.t >= 76) {
            this.x = clamp(this.x, this.x1 + 48, this.x2 - 48);
            if (this.beam && !this.beam.dead) this.beam.destroy();
            this.beam = null;
            this.emitterCharge = 0;
            this.state = 'phase2_dive';
            this.t = 0;
            this.swoopStartY = this.y;
          }
          break;
        }

        case 'phase2_dive': {
          // Faster prism dive-swoop down to floorY - 78 amid howling ice gusts
          this.emitterCharge = 0;
          const lowY = this.floorY - 78;
          const d1 = 16, d2 = d1 + 44, d3 = d2 + 16;
          if ((this.t % 6) === 0) this.emitStormGust(this.windDir);
          if (this.t <= d1) {
            const k = this.t / d1;
            this.y = this.swoopStartY + (lowY - this.swoopStartY) * (1 - (1 - k) * (1 - k));
          } else if (this.t <= d2) {
            this.y = lowY + Math.sin((this.t - d1) * 0.22) * 2;
          } else if (this.t <= d3) {
            const k = (this.t - d2) / 16;
            this.y = lowY + ((this.floorY - 94) - lowY) * (k * k);
          } else {
            this.beamCycles++;
            this.sweepSide = -this.sweepSide;
            this.state = 'storm_charge';
            this.t = 0;
            break;
          }
          if (this.t <= d2 && s && !s.dead) {
            this.x += clamp(s.x - this.x, -2.05, 2.05);
            if (Math.abs(s.x - this.x) > 8) this.facing = sgn(s.x - this.x);
          }
          if (this.t === 34) {
            this.fireAimedSpread(2, 0.50, 3.4);
          }
          this.x = clamp(this.x, this.x1 + 48, this.x2 - 48);
          break;
        }

        // ---------------- Phase 3: Absolute Zero Overdrive ----------------
        case 'overdrive_nova': {
          // Hover at floorY - 94, drop spikes, unleash 6-way radial GlacierBolt nova ring
          this.emitterCharge = 1;
          const targetY = this.floorY - 94;
          const driftX = this.midX + Math.sin(this.phaseT * 0.045) * 68;
          this.x += clamp(driftX - this.x, -2.4, 2.4);
          this.y += (targetY - this.y) * 0.16;
          if (s && !s.dead && Math.abs(s.x - this.x) > 8) this.facing = sgn(s.x - this.x);

          if (this.t === 14) this.dropSpikePair();
          if (this.t === 28) {
            this.fireRadialNova(6, 3.0);
            G.shards(g, this.x, this.y + 14, 10, BEAM_COLORS, { w: 28, h: 16, speed: 2.4, up: 1.2 });
          }
          if (this.t >= 54) {
            this.state = 'overdrive_ram';
            this.t = 0;
            this.ramStartY = this.y;
            this.dir = (s && !s.dead && s.x !== this.x) ? sgn(s.x - this.x) : -this.dir;
            this.facing = this.dir;
          }
          break;
        }

        case 'overdrive_ram': {
          // Aggressive low swoop-ram pass at floorY - 76 across the arena!
          this.emitterCharge = (this.t & 4) ? 1 : 0;
          const lowY = this.floorY - 76;
          if (this.t <= 16) {
            const k = this.t / 16;
            this.y = this.ramStartY + (lowY - this.ramStartY) * (1 - (1 - k) * (1 - k));
          } else if (this.t <= 76) {
            this.y = lowY + Math.sin(this.t * 0.22) * 3;
            this.x += this.dir * 3.1;
            if (this.x < this.x1 + 46) { this.x = this.x1 + 46; this.dir = 1; }
            else if (this.x > this.x2 - 46) { this.x = this.x2 - 46; this.dir = -1; }
            this.facing = this.dir;
            if ((this.t % 5) === 0) {
              G.shards(g, this.x - this.dir * 22, this.y + 8, 2, CRYO_COLORS, { w: 6, h: 10, speed: 1.4, up: 0.6, size: 2 });
            }
          } else if (this.t <= 92) {
            const k = (this.t - 76) / 16;
            this.y = lowY + ((this.floorY - 94) - lowY) * (k * k);
          } else {
            this.state = 'overdrive_nova';
            this.t = 0;
          }
          break;
        }

        // ---------------- Defeat & Escape Sequence ------------------------
        case 'defeated': {
          if ((this.t % 7) === 0) {
            g.add(new G.Objects.Explosion(
              g,
              this.x + (Math.random() - 0.5) * 56,
              this.y + (Math.random() - 0.3) * 48,
              'boss'
            ));
            g.sfx('explosion');
          }
          this.y += Math.sin(this.t * 0.5) * 0.5;
          if (this.t > 100) this.breakApart();
          return;
        }

        case 'escape': {
          if (this.y > this.escapeY) {
            this.y = Math.max(this.escapeY, this.y - 1.2);
            this.escaping = false;
          } else {
            this.x += 2.3;
            this.escaping = true;
          }
          if (this.x > this.x2 + 120) {
            this.destroy();
            g.bossDefeated();
            return;
          }
          return;
        }
      }

      this.checkCombat();
    }

    checkCombat() {
      const g = this.game;
      if (this.state === 'defeated' || this.state === 'escape') return;

      const orbs = (this.prismsActive && this.state !== 'enter') ? this.prismPositions() : null;
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;
        // Vulnerable EggGlacier hull hitbox
        if (overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, this.y + 4, 26, 22)) {
          if (p.canHurtEnemies) {
            if (this.flash === 0) this.hit(p);
          } else {
            p.takeDamage(this.x, g);
          }
        } else if (orbs && this.flash <= 14 && !p.protected) {
          for (let i = 0; i < orbs.length; i++) {
            const o = orbs[i];
            if (hitsPlayer(p, o.x, o.y, 6, 7)) {
              p.takeDamage(o.x, g);
              break;
            }
          }
        }
      }
    }

    hit(p) {
      const g = this.game;
      this.hp--;
      this.flash = this.flashFrames;
      g.sfx('bosshit');

      // Rebound player cleanly away
      if (p) {
        const away = p.x < this.x ? -1 : 1;
        if (p.grounded) {
          p.gsp = away * Math.max(3, Math.abs(p.gsp));
        } else {
          p.ysp = p.ysp > 0 ? -p.ysp : Math.max(p.ysp, -2) - 1;
          p.xsp = away * Math.max(2, Math.abs(p.xsp));
        }
      }

      if (this.hp <= 0) {
        this.hp = 0;
        this.state = 'defeated';
        this.t = 0;
        this.flash = 0;
        this.emitterCharge = 0;
        this.prismsActive = false;
        this.clearHazards();
        g.addScore(this.score, this.x, this.y - 24);
        g.bossExploding();
        return;
      }

      if (this.hp <= 4 && this.phase < 3) {
        this.enterPhase3();
      } else if (this.hp <= 8 && this.phase < 2) {
        this.enterPhase2();
      }
    }

    breakApart() {
      const g = this.game;
      const f = this.flip ? -1 : 1;
      this.clearHazards();

      const pieces = [
        { sprite: 'glacier_hull_l', dx: -16, dy: 6, xsp: -1.8, ysp: -3.2, spin: -0.08 },
        { sprite: 'glacier_hull_r', dx: 16, dy: 6, xsp: 1.8, ysp: -3.4, spin: 0.08 },
        { sprite: 'glacier_emitter', dx: 0, dy: 26, xsp: 0.4, ysp: -1.8, spin: 0.06 },
      ];
      for (const d of pieces) {
        g.add(new G.Objects.Debris(
          g, d.sprite,
          this.x + d.dx * f, this.y + d.dy,
          d.xsp * f, d.ysp, d.spin * f, this.flip
        ));
      }
      for (let i = 0; i < 4; i++) {
        g.add(new G.Objects.Explosion(
          g,
          this.x + (Math.random() - 0.5) * 48,
          this.y + Math.random() * 40,
          'boss'
        ));
      }
      G.shards(g, this.x, this.y + 8, 16, CRYO_COLORS, { w: 48, h: 32, speed: 3.0, up: 3.0 });
      g.sfx('icecrash');
      g.sfx('explosion');

      this.state = 'escape';
      this.t = 0;
      this.facing = 1;
      this.escaping = false;
      const camY = (g.cam && g.cam.y !== undefined) ? g.cam.y : this.ceilY;
      this.escapeY = Math.max(camY + 40, this.y - 40);
    }

    destroy() {
      this.clearHazards();
      super.destroy();
    }

    draw(ctx) {
      const f = this.flip;
      const fl = this.flash > 0 ? '_flash' : '';

      if (this.state === 'escape') {
        if (!this.escaping || (this.game.frame & 1) === 0) {
          const jitter = this.escaping && (this.game.frame & 2) ? 2 : 0;
          G.blit(ctx, 'eggmobile_flame', this.x - 30 - jitter, this.y, { flip: true });
        }
        const shipSprite = (G.sprites && G.sprites.eggmobile) ? 'eggmobile' : 'eggmobile_cockpit';
        G.blit(ctx, shipSprite, this.x, this.y, { flip: true });
        G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: true });
        return;
      }

      if (this.state === 'defeated') {
        G.blit(ctx, 'glacier_emitter' + fl, this.x, this.y + 24, { flip: f });
        G.blit(ctx, 'glacier_hull_l' + fl, this.x - 16, this.y + 6, { flip: f });
        G.blit(ctx, 'glacier_hull_r' + fl, this.x + 16, this.y + 6, { flip: f });
        G.blit(ctx, 'eggmobile_cockpit', this.x, this.y, { flip: f });
        G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: f });
        return;
      }

      // Phase 2 Blizzard Cryo-Storm howling wind streaks across the arena
      if (this.stormWind > 0.02) {
        const aw = this.x2 - this.x1, ah = this.floorY - this.ceilY;
        const f = this.game.frame;
        ctx.save();
        ctx.globalAlpha = 0.42 * this.stormWind;
        for (let i = 0; i < 18; i++) {
          const spd = 4.2 + (i % 4) * 1.3;
          const rawX = (i * 53 + f * spd * this.windDir) % aw;
          const sx = this.x1 + ((rawX + aw) % aw);
          const sy = this.ceilY + 12 + ((i * 37 + f * 1.1) % Math.max(32, ah - 20));
          const len = 10 + (i % 3) * 6;
          ctx.fillStyle = (i % 3 === 0) ? '#90FCFC' : (i % 3 === 1 ? '#FCFCFC' : '#D8B4FC');
          ctx.fillRect(Math.round(sx), Math.round(sy), len, 1);
          if ((i & 1) === 0) ctx.fillRect(Math.round(sx + this.windDir * 3), Math.round(sy + 1), Math.max(4, len - 5), 1);
        }
        ctx.restore();
      }

      // Bottom cryogenic freeze-beam emitter
      const emJitter = this.state === 'storm_charge' ? ((this.t & 2) ? 1 : -1) : 0;
      const emName = (this.emitterCharge ? 'glacier_emitter_charge' : 'glacier_emitter') + fl;
      G.blit(ctx, emName, this.x + emJitter, this.y + 24, { flip: f });

      // Main armored cryogenic hull (switches to glowing glacier_hull_hot in Phase 3 Overdrive!)
      const hotHull = this.overdrive || (this.state === 'storm_charge' && ((this.game.frame >> 2) & 1));
      G.blit(ctx, (hotHull ? 'glacier_hull_hot' : 'glacier_hull') + fl, this.x, this.y, { flip: f });

      // Authentic S3K Egg Mobile cockpit & animated Robotnik head
      G.blit(ctx, 'eggmobile_cockpit', this.x, this.y, { flip: f });
      G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: f });

      // Orbiting cryogenic prism shields (Phases 1 & 2)
      if (this.prismsActive && this.prismRadius > 2) {
        const orbs = this.prismPositions();
        const pf = (this.game.frame >> 3) & 1;
        for (let i = 0; i < orbs.length; i++) {
          const o = orbs[i];
          const prevA = this.prismAngle + i * Math.PI - 0.24;
          ctx.fillStyle = '#24D8FC';
          ctx.fillRect(
            Math.round(this.x + Math.cos(prevA) * this.prismRadius - 1),
            Math.round(this.y + 4 + Math.sin(prevA) * this.prismRadius - 1),
            2, 2
          );
          G.blit(ctx, 'glacier_prism' + pf, o.x, o.y);
        }
      }
    }
  }

  G.registerBoss('egg_glacier', EggGlacier);
  if (G.Objects) {
    G.Objects.EggGlacier = EggGlacier;
    G.Objects.GlacierBolt = GlacierBolt;
    G.Objects.BlizzardShard = BlizzardShard;
    G.Objects.CryoBeam = CryoBeam;
    G.Objects.GlacierSpike = GlacierSpike;
  }
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
