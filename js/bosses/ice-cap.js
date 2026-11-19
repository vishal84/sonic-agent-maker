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
          if (this.t % B.explodeEvery === 0) { g.add(new G.Objects.Explosion(g, this.x + (Math.random() - 0.5) * 56, this.y + (Math.random() - 0.3) * 48)); g.sfx('explosion'); }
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
      if (this.hp <= 0) { this.state = 'defeated'; this.t = 0; this.flash = 0; this.game.addScore(B.score); this.game.bossExploding(); }
    }
    // the machine falls apart and Robotnik flies off in the bare Egg Mobile
    breakApart() {
      const g = this.game, f = this.flip ? -1 : 1;
      for (const d of this.B.debris) {
        const ext = d.sprite === 'iczboss_platform' ? this.ext : 0;
        g.add(new G.Objects.Debris(g, d.sprite, this.x + d.dx * f, this.y + d.dy + ext, d.xsp * f, d.ysp, d.spin * f, this.flip));
      }
      for (let i = 0; i < 4; i++) g.add(new G.Objects.Explosion(g, this.x + (Math.random() - 0.5) * 48, this.y + Math.random() * 40));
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
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
