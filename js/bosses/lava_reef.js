// bosses/lava_reef.js — Dr. Robotnik's "Egg Crucible" (Lava Reef Zone Act 1 end boss).
// Multi-phase volcanic furnace contraption built around the authentic S3K Egg Mobile cockpit:
//   Phase 1 (HP 8..6): Patrol + orbiting obsidian heat-shields, molten SlagAnvil drops (red-hot
//                      hazard that cools into standable crystalline stepping stones), low swoops.
//   Phase 2 (HP 5..3): Rising central Magma Tide + glowing ceiling Lava-Chain pendulum swings
//                      with periodic central SlagAnvil stepping-stone drops.
//   Phase 3 (HP 2..1): Core Meltdown — Magma Tide recedes, heat-shields shatter into Debris,
//                      low figure-8 barrage with telegraphed Volcanic Floor Fissures, followed
//                      by a steam-venting hover window.
// Simulation is 100% DOM-free; custom Genesis 9-bit sprites register via G.registerSpriteBuilder.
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

  const BaseObj = G.Objects.Obj;
  const BaseBoss = G.Boss || G.Objects.Boss;

  const SPARK_COLORS = ['#FC6C00', '#FCB400', '#FCFC48', '#D82400'];
  const CRYSTAL_COLORS = ['#B46CD8', '#6C4890', '#FCB400', '#D8B4FC'];
  const STEAM_COLORS = ['#FCFCFC', '#D8D8FC', '#FCB400', '#9090B4'];

  // --------------------------------------------------- Genesis 9-bit art ---
  const regSprite = G.registerSpriteBuilder || ((fn) => {
    (G.SpriteBuilders = G.SpriteBuilders || []).push(fn);
  });

  regSprite(function buildEggCrucibleSprites(G) {
    if (!G.Pix || !G.addSprite) return;
    const Pix = G.Pix;
    const add = G.addSprite;

    // Authentic 9-bit Genesis palette (channel steps: 00 24 48 6C 90 B4 D8 FC)
    const C = {
      K: '#000000',
      D0: '#242424', D1: '#48486C', D2: '#6C6C90', D3: '#9090B4', D4: '#D8D8FC',
      B0: '#482400', B1: '#904800', B2: '#D89000', B3: '#FCB400',
      M0: '#900000', M1: '#D82400', M2: '#FC6C00', M3: '#FCB400', M4: '#FCFC48', M5: '#FCFCFC',
      O0: '#240048', O1: '#48246C', O2: '#6C4890', O3: '#B46CD8', O4: '#D8B4FC',
    };

    // Crisp white/silver Genesis Pal_Flash variant for vulnerable boss parts
    function makeFlash(src) {
      const p = src.clone();
      p.tint((col) => {
        if (col === C.K) return '#242448';
        if (col === C.D0 || col === C.B0 || col === C.O0 || col === C.M0) return '#9090B4';
        if (col === C.D1 || col === C.B1 || col === C.O1 || col === C.M1) return '#D8D8FC';
        return '#FCFCFC';
      });
      return p;
    }

    function addWithFlash(name, pix, ax, ay) {
      add(name, pix, ax, ay);
      add(name + '_flash', makeFlash(pix), ax, ay);
    }

    // 1. Armored volcanic Crucible furnace hull (64x46, anchor 32, 12 so top meets eggmobile_cockpit)
    function buildHull(hot) {
      const p = new Pix(64, 46);
      // Top collar mount beneath Egg Mobile cockpit
      p.rect(8, 1, 48, 5, C.D1);
      p.rect(10, 1, 44, 2, C.D3);
      p.rect(12, 5, 40, 2, C.B1);
      // Heavy trapezoidal armored furnace belly
      p.poly([[4, 6], [60, 6], [56, 30], [44, 41], [20, 41], [8, 30]], C.D1);
      // Upper beveled steel plate & highlight
      p.poly([[6, 7], [58, 7], [55, 16], [9, 16]], C.D2);
      p.rect(8, 7, 48, 2, C.D3);
      p.rect(10, 8, 22, 1, C.D4);
      // Lower shadow armor plating
      p.poly([[9, 28], [55, 28], [44, 40], [20, 40]], C.D0);
      p.rect(18, 37, 28, 3, C.B0);
      p.rect(20, 38, 24, 1, C.B2);
      // Forged bronze vertical reinforcement bands + gold rivets
      for (const rx of [12, 48]) {
        p.rect(rx, 6, 4, 31, C.B1);
        p.rect(rx + 1, 6, 1, 30, C.B2);
        for (const ry of [9, 17, 25, 33]) {
          p.set(rx + 1, ry, C.B3);
          p.set(rx + 2, ry, C.B0);
        }
      }
      // Side magma vent louvers
      for (const vx of [6, 54]) {
        p.rect(vx, 17, 4, 10, C.D0);
        p.rect(vx + 1, 18, 2, 2, hot ? C.M4 : C.M2);
        p.rect(vx + 1, 21, 2, 2, hot ? C.M5 : C.M3);
        p.rect(vx + 1, 24, 2, 2, hot ? C.M4 : C.M1);
      }
      // Central glowing magma furnace core grate
      p.rect(20, 14, 24, 20, C.K);
      p.rect(21, 15, 22, 18, hot ? C.M2 : C.M0);
      p.rect(22, 16, 20, 16, hot ? C.M3 : C.M1);
      p.ellipse(32, 24, 9, 7, hot ? C.M4 : C.M2);
      p.ellipse(32, 23, 6, 4.5, hot ? C.M5 : C.M3);
      if (hot) p.ellipse(32, 23, 3.5, 2.5, C.M5);
      else p.ellipse(32, 22, 3, 2, C.M4);
      // Heavy iron furnace bars across the molten viewport
      for (const bx of [24, 29, 34, 39]) {
        p.rect(bx, 15, 2, 18, C.D0);
        p.rect(bx, 15, 1, 18, C.D2);
      }
      p.rect(21, 23, 22, 2, C.D0);
      p.rect(21, 23, 22, 1, C.D2);
      // Warning chevron trim under collar
      for (let x = 18; x < 46; x += 6) {
        p.rect(x, 10, 3, 2, C.B3);
        p.rect(x + 3, 10, 3, 2, C.D0);
      }
      return p.outline(C.K);
    }

    const hull = buildHull(false);
    const hullHot = buildHull(true);
    addWithFlash('crucible_hull', hull, 32, 12);
    addWithFlash('crucible_hull_hot', hullHot, 32, 12);

    // 2. Split left & right armor plates for defeated & Debris dispersion
    function buildHullHalf(left) {
      const p = new Pix(32, 36);
      const sx = left ? 0 : 32;
      for (let y = 0; y < 36; y++) {
        for (let x = 0; x < 32; x++) {
          const col = hull.get(sx + x, y + 4);
          if (col) p.set(x, y, col);
        }
      }
      // Jagged fracture seam along the split edge
      const seamX = left ? 30 : 1;
      for (let y = 2; y < 34; y += 3) {
        p.set(seamX, y, C.M3);
        p.set(seamX + (left ? -1 : 1), y + 1, C.K);
      }
      return p;
    }
    addWithFlash('crucible_hull_l', buildHullHalf(true), 16, 18);
    addWithFlash('crucible_hull_r', buildHullHalf(false), 16, 18);

    // 3. Bottom slag-ladle / forge hammer (28x18, anchor 14, 4)
    function buildLadle(glow) {
      const p = new Pix(28, 18);
      // Hydraulic piston neck
      p.rect(10, 1, 8, 5, C.D2);
      p.rect(11, 1, 2, 5, C.D4);
      p.rect(16, 1, 2, 5, C.D0);
      // Heavy cast-iron cauldron ladle
      p.poly([[3, 5], [25, 5], [22, 15], [6, 15]], C.D1);
      p.rect(4, 5, 20, 3, C.D3);
      p.rect(6, 13, 16, 3, C.D0);
      // Molten slag brimming inside the ladle mouth
      p.rect(6, 7, 16, 4, glow ? C.M4 : C.M1);
      p.rect(8, 8, 12, 2, glow ? C.M5 : C.M3);
      if (glow) {
        p.rect(11, 10, 6, 4, C.M4);
        p.rect(12, 11, 4, 2, C.M5);
      }
      // Bronze rim studs
      p.set(5, 9, C.B3); p.set(22, 9, C.B3);
      return p.outline(C.K);
    }
    addWithFlash('crucible_ladle', buildLadle(false), 14, 4);
    addWithFlash('crucible_ladle_glow', buildLadle(true), 14, 4);

    // 4. Side magma exhaust thruster / vent nozzle (14x14, anchor 7, 7)
    function buildVent() {
      const p = new Pix(14, 14);
      p.rect(3, 3, 9, 8, C.D1);
      p.rect(4, 3, 7, 2, C.D3);
      p.rect(2, 4, 3, 6, C.B1);
      p.rect(2, 5, 2, 4, C.M2);
      p.rect(1, 6, 2, 2, C.M4);
      p.rect(9, 4, 2, 6, C.D0);
      return p.outline(C.K);
    }
    addWithFlash('crucible_vent', buildVent(), 7, 7);

    // 5. Orbiting obsidian heat-shield orbs (16x16, anchor 8, 8)
    function buildShield(frame) {
      const p = new Pix(16, 16);
      // Faceted hexagonal obsidian shield casing
      p.poly([[8, 1], [14, 4], [14, 12], [8, 15], [2, 12], [2, 4]], C.O1);
      p.poly([[8, 2], [13, 5], [8, 8], [3, 5]], C.O2);
      p.poly([[8, 2], [11, 4], [8, 6], [5, 4]], C.O3);
      p.poly([[2, 11], [8, 14], [14, 11], [8, 9]], C.O0);
      // Glowing molten rune core
      p.circle(8, 8, 3.2, frame ? C.M2 : C.M1);
      p.circle(8, 8, 2.0, frame ? C.M4 : C.M3);
      if (frame) p.rect(7, 7, 2, 2, C.M5);
      // Metallic corner rivets
      p.set(4, 5, C.D4); p.set(11, 5, C.D4);
      p.set(4, 11, C.B2); p.set(11, 11, C.B2);
      return p.outline(C.K);
    }
    const sh0 = buildShield(0);
    const sh1 = buildShield(1);
    add('crucible_shield0', sh0, 8, 8);
    add('crucible_shield1', sh1, 8, 8);
    add('crucible_shield', sh0, 8, 8); // used for Debris when shields shatter

    // 6. Forged glowing magma-chain link (10x10) & ceiling gantry mount (28x14)
    function buildChainLink() {
      const p = new Pix(10, 10);
      p.circle(5, 5, 4.2, C.D1);
      p.circle(4.5, 4.5, 3.2, C.B2);
      p.circle(5, 5, 2.2, C.M2);
      p.circle(5, 5, 1.2, C.M4);
      p.set(3, 3, C.D4);
      return p.outline(C.K);
    }
    add('crucible_chain', buildChainLink(), 5, 5);

    function buildGantry() {
      const p = new Pix(28, 14);
      p.rect(1, 1, 26, 6, C.D1);
      p.rect(2, 1, 24, 2, C.D3);
      p.rect(6, 6, 16, 5, C.B1);
      p.rect(10, 7, 8, 5, C.D2);
      p.rect(12, 9, 4, 3, C.M3);
      p.set(4, 3, C.B3); p.set(23, 3, C.B3);
      return p.outline(C.K);
    }
    add('crucible_gantry', buildGantry(), 14, 4);

    // 7. SlagAnvil: hot molten boulder (36x24, anchor 18, 22)
    function buildSlagHot(frame) {
      const p = new Pix(36, 24);
      // Blazing molten slag mound with jagged volcanic crust
      p.poly([[3, 22], [1, 14], [5, 4], [14, 2], [23, 2], [31, 5], [35, 14], [33, 22]], C.M0);
      p.poly([[4, 21], [3, 13], [7, 5], [29, 5], [33, 13], [32, 21]], C.M1);
      p.poly([[6, 20], [6, 12], [10, 6], [26, 6], [30, 12], [30, 20]], C.M2);
      // Pulsing glowing magma core veins
      p.ellipse(18, 13, 10, 5.5, frame ? C.M4 : C.M3);
      p.ellipse(18, 12, 6, 3, frame ? C.M5 : C.M4);
      // Dark volcanic slag crust chunks floating on top
      p.rect(6, 5, 7, 3, C.D0);
      p.rect(22, 4, 8, 3, C.D0);
      p.rect(4, 15, 6, 4, C.D0);
      p.rect(26, 14, 6, 4, C.D0);
      p.rect(15, 17, 7, 3, C.D0);
      // Bright pulsing veins cutting across crust
      p.line(12, 5, 16, 11, 1.5, frame ? C.M5 : C.M4);
      p.line(23, 7, 20, 14, 1.5, frame ? C.M5 : C.M3);
      return p.outline(C.K);
    }
    add('slag_anvil_hot0', buildSlagHot(0), 18, 22);
    add('slag_anvil_hot1', buildSlagHot(1), 18, 22);

    // 8. SlagAnvil: cooled crystalline purple-amber obsidian stepping stone (36x24, anchor 18, 22)
    function buildSlagCool(cracked) {
      const p = new Pix(36, 24);
      // Crisp flat top surface at y=1..3 (anchor ay=22 => top at floorY-22, matching solid!)
      p.poly([[2, 22], [1, 11], [3, 2], [33, 2], [35, 11], [34, 22]], C.O0);
      p.poly([[3, 21], [2, 11], [4, 3], [32, 3], [34, 11], [33, 21]], C.O1);
      // Flat beveled crystalline standable top ledge
      p.rect(3, 1, 30, 4, C.O2);
      p.rect(4, 1, 28, 2, C.O3);
      p.rect(6, 1, 18, 1, C.O4);
      // Faceted crystalline body highlights
      p.poly([[6, 6], [15, 6], [12, 16], [5, 14]], C.O2);
      p.poly([[21, 6], [30, 6], [28, 15], [20, 13]], C.O2);
      p.line(8, 6, 12, 14, 1, C.O3);
      p.line(24, 6, 22, 13, 1, C.O3);
      // Warm amber-gold cooled slag seams
      p.line(15, 6, 18, 18, 1.5, C.B2);
      p.line(18, 11, 25, 17, 1.2, C.B3);
      p.set(16, 9, C.M3); p.set(22, 15, C.M3);
      if (cracked) {
        // Fracture telegraph before crumbling
        p.line(10, 2, 15, 13, 1.4, C.M4);
        p.line(25, 2, 20, 15, 1.4, C.M4);
        p.line(15, 13, 21, 21, 1.4, C.M5);
      }
      return p.outline(C.K);
    }
    add('slag_anvil_cool', buildSlagCool(false), 18, 22);
    add('slag_anvil_crack', buildSlagCool(true), 18, 22);

    // 9. Volcanic Floor Fissure warning crack (24x10, anchor 12, 8)
    function buildFissureWarn(frame) {
      const p = new Pix(24, 10);
      p.line(2, 8, 8, 5, 2.2, C.K);
      p.line(8, 5, 13, 7, 2.2, C.K);
      p.line(13, 7, 18, 4, 2.2, C.K);
      p.line(18, 4, 22, 8, 2.2, C.K);
      p.line(3, 8, 8, 5, 1.4, frame ? C.M3 : C.M1);
      p.line(8, 5, 13, 7, 1.4, frame ? C.M4 : C.M2);
      p.line(13, 7, 18, 4, 1.4, frame ? C.M4 : C.M2);
      p.line(18, 4, 21, 8, 1.4, frame ? C.M3 : C.M1);
      p.ellipse(12, 7, 5, 2, frame ? C.M5 : C.M3);
      return p;
    }
    add('fissure_warn0', buildFissureWarn(0), 12, 8);
    add('fissure_warn1', buildFissureWarn(1), 12, 8);

    // 10. Volcanic Floor Fissure narrow 14px erupting magma jet segment (18x32, anchor 9, 32)
    function buildFissureJet(frame) {
      const p = new Pix(18, 32);
      for (let y = 0; y < 32; y++) {
        const wave = Math.round(Math.sin(y * 0.45 + frame * Math.PI) * 1.2);
        p.rect(2 + wave, y, 14, 1, C.M1);
        p.rect(4 + wave, y, 10, 1, C.M2);
        p.rect(6 + wave, y, 6, 1, C.M3);
        p.rect(7 + (frame ? 0 : 1), y, 3, 1, frame ? C.M5 : C.M4);
      }
      // Hot fiery droplets along edges
      for (let y = 3; y < 30; y += 7) {
        p.set(frame ? 1 : 16, y, C.M4);
        p.set(frame ? 16 : 1, y + 3, C.M3);
      }
      return p;
    }
    add('fissure_jet0', buildFissureJet(0), 9, 32);
    add('fissure_jet1', buildFissureJet(1), 9, 32);
  });

  // ----------------------------------------------------------- SlagAnvil ---
  // Dropped from the Egg Crucible's bottom ladle.
  //   'fall' -> slams onto floorY ('slam' SFX + sparks) ->
  //   'hot'  (38f): red-hot molten hazard hurting unprotected players ->
  //   'cool' (240f): solid crystalline purple-amber one-way stepping stone
  //                  (solid(x - 16, floorY - 22, 32, 22, true)) -> crumbles.
  class SlagAnvil extends BaseObj {
    constructor(game, x, y, floorY, boss) {
      super(game, x, y);
      this.floorY = floorY;
      this.boss = boss || null;
      this.state = 'fall';
      this.t = 0;
      this.ysp = 1.0;
      this.always = true;
      this.z = 0; // draw behind players so Sonic stands crisply in front of cooled anvil
    }

    neutralize() {
      if (this.dead) return;
      G.shards(this.game, this.x, Math.min(this.y, this.floorY) - 10, 6, SPARK_COLORS, {
        w: 24, h: 14, speed: 1.8, up: 2,
      });
      this.destroy();
    }

    crumble() {
      if (this.dead) return;
      const g = this.game;
      G.shards(g, this.x, this.floorY - 11, 10, CRYSTAL_COLORS, {
        w: 28, h: 18, speed: 2.2, up: 2.4,
      });
      g.sfx('crumble');
      this.destroy();
    }

    update() {
      const g = this.game;
      // Never allow hot/falling slag hazards to persist after boss defeat
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        if (this.state === 'fall' || this.state === 'hot') {
          this.neutralize();
          return;
        }
      }

      this.t++;
      if (this.state === 'fall') {
        this.ysp = Math.min(this.ysp + 0.24, 8);
        this.y += this.ysp;
        if (this.y >= this.floorY) {
          this.y = this.floorY;
          this.ysp = 0;
          this.state = 'hot';
          this.t = 0;
          g.sfx('slam');
          G.shards(g, this.x, this.floorY - 4, 8, SPARK_COLORS, {
            w: 28, h: 6, speed: 2.2, up: 2.5,
          });
          return;
        }
        // Falling molten boulder hurts unprotected players
        for (const p of this.players) {
          if (!p.protected && hitsPlayer(p, this.x, this.y - 10, 12, 10)) {
            p.takeDamage(this.x, g);
          }
        }
        return;
      }

      if (this.state === 'hot') {
        // Subtle rising molten sparks while red-hot
        if ((this.t % 9) === 0) {
          G.shards(g, this.x, this.floorY - 18, 2, SPARK_COLORS, {
            w: 24, h: 4, speed: 0.8, up: 1.6, g: 0.04, size: 2,
          });
        }
        for (const p of this.players) {
          if (!p.protected && hitsPlayer(p, this.x, this.floorY - 11, 14, 10)) {
            p.takeDamage(this.x, g);
          }
        }
        if (this.t >= 38) {
          this.state = 'cool';
          this.t = 0;
          // One-way standable obsidian anvil stepping stone (32x22)
          this.solid(this.x - 16, this.floorY - 22, 32, 22, true);
          G.shards(g, this.x, this.floorY - 18, 6, CRYSTAL_COLORS, {
            w: 28, h: 8, speed: 1.4, up: 1.8,
          });
        }
        return;
      }

      // state === 'cool': safe crystalline stepping stone for 240 frames
      if (this.t >= 240) {
        this.crumble();
      }
    }

    draw(ctx) {
      if (this.state === 'fall' || this.state === 'hot') {
        const frame = (this.game.frame >> 2) & 1;
        G.blit(ctx, 'slag_anvil_hot' + frame, this.x, this.y);
      } else {
        // Flicker & crack during final 40 frames before crumbling
        if (this.t >= 200 && (this.game.frame & 2)) {
          G.blit(ctx, 'slag_anvil_crack', this.x, this.floorY);
        } else {
          G.blit(ctx, this.t >= 200 ? 'slag_anvil_crack' : 'slag_anvil_cool', this.x, this.floorY);
        }
      }
    }
  }

  // --------------------------------------------------------- LavaFissure ---
  // Phase 3 Volcanic Floor Fissure:
  //   'telegraph' (48f): glowing cracked orange line on floorY (harmless)
  //   'erupt'     (35f): narrow 14px erupting magma jet ('geyser' SFX)
  class LavaFissure extends BaseObj {
    constructor(game, x, floorY, boss) {
      super(game, x, floorY);
      this.floorY = floorY;
      this.boss = boss || null;
      this.state = 'telegraph';
      this.t = 0;
      this.maxHeight = 88;
      this.curHeight = 0;
      this.always = true;
      this.z = 2;
    }

    extinguish() {
      if (this.dead) return;
      G.shards(this.game, this.x, this.floorY - 8, 4, STEAM_COLORS, {
        w: 12, h: 8, speed: 1.2, up: 1.8, g: -0.02,
      });
      this.destroy();
    }

    update() {
      const g = this.game;
      if (this.boss && (this.boss.dead || this.boss.state === 'defeated' || this.boss.state === 'escape')) {
        this.extinguish();
        return;
      }

      this.t++;
      if (this.state === 'telegraph') {
        if ((this.t % 10) === 0) {
          G.shards(g, this.x, this.floorY - 3, 2, SPARK_COLORS, {
            w: 14, h: 4, speed: 0.9, up: 2.0, g: 0.06, size: 2,
          });
        }
        if (this.t >= 48) {
          this.state = 'erupt';
          this.t = 0;
          this.curHeight = 16;
          g.sfx('geyser');
          G.shards(g, this.x, this.floorY - 8, 8, SPARK_COLORS, {
            w: 14, h: 8, speed: 2.2, up: 4.0,
          });
        }
        return;
      }

      // state === 'erupt' (35 frames): fast rise (6f), hold (22f), quick drop (7f)
      if (this.t <= 6) {
        this.curHeight = this.maxHeight * (this.t / 6);
      } else if (this.t <= 28) {
        this.curHeight = this.maxHeight;
      } else if (this.t < 35) {
        this.curHeight = this.maxHeight * (1 - (this.t - 28) / 7);
      } else {
        this.destroy();
        return;
      }

      if (this.curHeight >= 10) {
        const hh = this.curHeight * 0.5;
        const cy = this.floorY - hh;
        for (const p of this.players) {
          if (!p.protected && hitsPlayer(p, this.x, cy, 6, hh)) {
            p.takeDamage(this.x, g);
          }
        }
      }
    }

    draw(ctx) {
      const f = (this.game.frame >> 2) & 1;
      G.blit(ctx, 'fissure_warn' + f, this.x, this.floorY);
      if (this.state === 'erupt' && this.curHeight > 2) {
        const h = Math.round(this.curHeight);
        const topY = Math.round(this.floorY - h);
        // Clip and tile crisp 14px jet sprites from floorY up to topY
        ctx.save();
        ctx.beginPath();
        ctx.rect(Math.round(this.x - 10), topY, 20, h);
        ctx.clip();
        for (let y = this.floorY; y > topY - 32; y -= 30) {
          G.blit(ctx, 'fissure_jet' + ((f + (Math.round(y) & 1)) & 1), this.x, y);
        }
        ctx.restore();
        // Incandescent plume cap at the crest of the magma jet
        ctx.fillStyle = f ? '#FCFC48' : '#FCB400';
        ctx.fillRect(Math.round(this.x - 6), topY - 2, 12, 4);
        ctx.fillStyle = '#FCFCFC';
        ctx.fillRect(Math.round(this.x - 3), topY - 1, 6, 2);
      }
    }
  }

  // ---------------------------------------------------------- EggCrucible ---
  class EggCrucible extends BaseBoss {
    constructor(game, arena, props) {
      super(game, arena, props || {});
      this.arena = arena;
      this.x1 = arena.x1;
      this.x2 = arena.x2;
      this.midX = (arena.x1 + arena.x2) * 0.5;
      this.floorY = arena.floorY;
      this.ceilY = arena.ceilY !== undefined ? arena.ceilY : arena.floorY - 224;

      // Start above ceiling on right side and descend smoothly to baseY
      this.x = arena.x2 - 80;
      this.y = this.ceilY - 40;
      this.baseY = this.floorY - 116;

      this.hp = (props && props.hp) || 8;
      this.maxHp = this.hp;
      this.flashFrames = 32;
      this.score = 1000;
      this.flash = 0;
      this.phase = 1;
      this.state = 'enter';
      this.t = 0;
      this.phaseT = 0;
      this.dir = -1;
      this.facing = -1;
      this.escaping = false;
      this.escapeY = this.baseY - 40;

      // Orbiting obsidian heat-shields (active in Phases 1 & 2)
      this.shieldsActive = true;
      this.shieldAngle = 0;
      this.shieldRadius = 0; // expands smoothly to 38px on enter

      // Phase 1 patrol / drop / swoop timers
      this.ladleGlow = 0;
      this.slagTimer = 60; // first anvil drops quickly (~70f into patrol)
      this.patrolCount = 0;
      this.swoopStartY = this.baseY;

      // Phase 2 Magma Tide & Lava-Chain Pendulum state
      this.magmaHeight = 0;
      this.magmaTarget = 0;
      this.magmaX1 = this.x1 + 58;
      this.magmaX2 = this.x2 - 58;
      this.anchorX = this.midX;
      this.anchorY = this.ceilY + 8;
      this.pendulumLen = Math.max(80, (this.floorY - 70) - this.anchorY);
      const maxSin = Math.min(0.78, Math.max(0.25, ((this.x2 - this.x1) * 0.5 - 52) / this.pendulumLen));
      this.pendulumMaxAngle = Math.asin(maxSin);
      this.pendulumAngle = 0;
      this.pendulumPhase = 0;
      this.chainActive = false;
      this.chainExtend = 0;
      this.tetherStartX = this.x;
      this.tetherStartY = this.y;
      this.tetherTargetX = this.x;
      this.tetherTargetY = this.y;
      this.slagCooldown = 0;

      // Phase 3 figure-8 & steam-vent state
      this.fig8U = 0;
      this.fig8StartX = this.x;
      this.fig8StartY = this.y;
      this.fig8AmpX = Math.max(40, Math.min(108, (this.x2 - this.x1) * 0.5 - 52));
      this.fig8CenterY = this.floorY - 87; // ranges [floorY - 110 .. floorY - 64]

      // Active arena hazards owned by this boss
      this.anvils = [];
      this.fissures = [];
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

    shieldPositions() {
      const r = this.shieldRadius;
      const cy = this.y + 6;
      return [
        { x: this.x + Math.cos(this.shieldAngle) * r, y: cy + Math.sin(this.shieldAngle) * r },
        { x: this.x + Math.cos(this.shieldAngle + Math.PI) * r, y: cy + Math.sin(this.shieldAngle + Math.PI) * r },
      ];
    }

    spawnSlagAnvil(dropX) {
      const g = this.game;
      this.anvils = this.anvils.filter((a) => !a.dead);
      // Enforce max 2 active SlagAnvils at once
      while (this.anvils.length >= 2) {
        const oldest = this.anvils.shift();
        oldest.crumble();
      }
      const ax = clamp(dropX, this.x1 + 78, this.x2 - 78);
      const anvil = new SlagAnvil(g, ax, this.y + 26, this.floorY, this);
      this.anvils.push(anvil);
      g.add(anvil);
      g.sfx('fireball');
    }

    spawnFissurePair() {
      const g = this.game;
      const s = g.sonic;
      this.fissures = this.fissures.filter((f) => !f.dead);
      while (this.fissures.length > 2) {
        this.fissures.shift().extinguish();
      }
      const lo = this.x1 + 42, hi = this.x2 - 42;
      const xA = clamp(s ? s.x : this.midX, lo, hi);
      // Place second fissure with a fair, navigable gap (>= 76px away)
      const dir = xA > this.midX ? -1 : 1;
      let xB = clamp(xA + dir * 82, lo, hi);
      if (Math.abs(xB - xA) < 52) xB = clamp(xA - dir * 82, lo, hi);

      const f1 = new LavaFissure(g, xA, this.floorY, this);
      this.fissures.push(f1);
      g.add(f1);
      if (Math.abs(xB - xA) >= 48) {
        const f2 = new LavaFissure(g, xB, this.floorY, this);
        this.fissures.push(f2);
        g.add(f2);
      }
      g.sfx('quake');
    }

    clearHazards(crumbleCoolAnvils) {
      for (const f of this.fissures) if (!f.dead) f.extinguish();
      this.fissures.length = 0;
      for (const a of this.anvils) {
        if (a.dead) continue;
        if (a.state === 'fall' || a.state === 'hot') a.neutralize();
        else if (crumbleCoolAnvils) a.crumble();
      }
      this.anvils = this.anvils.filter((a) => !a.dead);
    }

    enterPhase2() {
      const g = this.game;
      this.phase = 2;
      this.state = 'pendulum_tether';
      this.t = 0;
      this.ladleGlow = 0;
      this.magmaTarget = 14;
      this.chainActive = true;
      this.chainExtend = 0;
      this.slagCooldown = 45;

      // Compute continuous starting pendulum angle from current X
      const ratio = clamp((this.x - this.anchorX) / this.pendulumLen, -Math.sin(this.pendulumMaxAngle), Math.sin(this.pendulumMaxAngle));
      const a0 = Math.asin(ratio);
      this.pendulumAngle = a0;
      this.pendulumPhase = Math.asin(clamp(a0 / this.pendulumMaxAngle, -1, 1));
      this.tetherStartX = this.x;
      this.tetherStartY = this.y;
      this.tetherTargetX = this.anchorX + Math.sin(a0) * this.pendulumLen;
      this.tetherTargetY = this.anchorY + Math.cos(a0) * this.pendulumLen;
      g.sfx('quake');
    }

    enterPhase3() {
      const g = this.game;
      this.phase = 3;
      this.state = 'meltdown';
      this.t = 0;
      this.ladleGlow = 1;
      this.magmaTarget = 0; // smoothly recede Magma Tide below floorY

      // Break chain links into spinning Debris if chain was active
      if (this.chainActive || this.chainExtend > 0) {
        for (let i = 1; i <= 4; i++) {
          const k = i / 5;
          const cx = this.x + (this.anchorX - this.x) * k;
          const cy = (this.y - 16) + (this.anchorY - (this.y - 16)) * k;
          const vx = (i % 2 ? 1 : -1) * (1.2 + i * 0.25);
          g.add(new G.Objects.Debris(g, 'crucible_chain', cx, cy, vx, -2.6 - i * 0.3, vx * 0.08, false));
        }
        this.chainActive = false;
        this.chainExtend = 0;
      }

      // Shatter both orbiting obsidian heat-shields into spinning Debris!
      if (this.shieldsActive) {
        const orbs = this.shieldPositions();
        this.shieldsActive = false;
        for (let i = 0; i < orbs.length; i++) {
          const o = orbs[i];
          const dir = o.x < this.x ? -1 : 1;
          g.add(new G.Objects.Debris(g, 'crucible_shield', o.x, o.y, dir * 2.2, -3.2, dir * 0.14, false));
          g.add(new G.Objects.Explosion(g, o.x, o.y));
          G.shards(g, o.x, o.y, 8, CRYSTAL_COLORS.concat(SPARK_COLORS), { speed: 2.4, up: 2.5 });
        }
        g.sfx('explosion');
      }

      // Initialize figure-8 from current position smoothly
      this.fig8StartX = this.x;
      this.fig8StartY = this.y;
      this.fig8U = Math.asin(clamp((this.x - this.midX) / this.fig8AmpX, -0.95, 0.95));
    }

    updateMagmaTide() {
      const g = this.game;
      if (this.magmaHeight < this.magmaTarget) {
        this.magmaHeight = Math.min(this.magmaTarget, this.magmaHeight + 0.35);
      } else if (this.magmaHeight > this.magmaTarget) {
        this.magmaHeight = Math.max(this.magmaTarget, this.magmaHeight - 0.45);
      }

      if (this.magmaHeight < 4 || this.state === 'defeated' || this.state === 'escape') return;

      const topY = this.floorY - this.magmaHeight;
      // Decorative rising ember sparks over the molten tide
      if ((g.frame % 12) === 0) {
        const rx = this.magmaX1 + 10 + Math.random() * (this.magmaX2 - this.magmaX1 - 20);
        G.shards(g, rx, topY, 1, SPARK_COLORS, { w: 4, h: 2, speed: 0.6, up: 1.5, g: 0.05, size: 2 });
      }

      for (const p of this.players) {
        if (!touchable(p) || p.protected) continue;
        // Standing on a cooled SlagAnvil island is always completely safe!
        if (p.grounded && p.groundObj && p.groundObj instanceof SlagAnvil) continue;
        // Outer arena floor edges (x1..x1+58 and x2-58..x2) and side basalt ledges are safe!
        if (p.x + 6 > this.magmaX1 && p.x - 6 < this.magmaX2 &&
            p.y + p.hr > topY + 2 && p.y - p.hr < this.floorY + 16) {
          p.takeDamage(p.x, g);
          g.sfx('lava');
          G.shards(g, p.x, topY, 6, SPARK_COLORS, { w: 12, h: 4, speed: 2.0, up: 2.8 });
        }
      }
    }

    update() {
      const g = this.game, s = g.sonic;
      this.t++;
      this.phaseT++;
      if (this.flash > 0) this.flash--;

      if (this.shieldsActive) {
        this.shieldAngle = (this.shieldAngle + (this.phase === 2 ? 0.05 : 0.042)) % TAU;
        if (this.shieldRadius < 38) {
          this.shieldRadius = Math.min(38, this.shieldRadius + 0.65);
        }
      }

      switch (this.state) {
        case 'enter': {
          this.y = Math.min(this.baseY, this.y + 1.8);
          this.facing = -1;
          if (this.y >= this.baseY) {
            this.y = this.baseY;
            this.state = 'patrol';
            this.t = 0;
          }
          break;
        }

        // ---------------- Phase 1: Patrol, SlagAnvil drops, Low Swoops ----
        case 'patrol': {
          this.ladleGlow = 0;
          this.x += this.dir * 1.45;
          if (this.x < this.x1 + 52) { this.x = this.x1 + 52; this.dir = 1; }
          else if (this.x > this.x2 - 52) { this.x = this.x2 - 52; this.dir = -1; }
          this.facing = this.dir;
          this.y = this.baseY + Math.sin(this.phaseT * 0.06) * 7;

          this.slagTimer++;
          if (this.slagTimer >= 130) {
            this.slagTimer = 0;
            this.state = 'telegraph_slag';
            this.t = 0;
            break;
          }
          if (this.t >= 200) {
            this.state = 'swoop';
            this.t = 0;
            this.swoopStartY = this.y;
          }
          break;
        }

        case 'telegraph_slag': {
          // Glow ladle for 24 frames, slowing horizontally inside safe central drop zone
          this.ladleGlow = 1;
          this.x = clamp(this.x + this.dir * 0.4, this.x1 + 78, this.x2 - 78);
          this.y += (this.baseY - this.y) * 0.12;
          if (this.t >= 24) {
            this.spawnSlagAnvil(this.x);
            this.ladleGlow = 0;
            this.patrolCount++;
            // Alternate between continuing patrol and launching a low crucible swoop
            if (this.patrolCount % 2 === 0) {
              this.state = 'swoop';
              this.swoopStartY = this.y;
            } else {
              this.state = 'patrol';
            }
            this.t = 0;
          }
          break;
        }

        case 'swoop': {
          // Periodic low crucible swoop down to floorY - 68 for ~70 frames
          this.ladleGlow = 0;
          const lowY = this.floorY - 68;
          const d1 = 28, d2 = d1 + 70, d3 = d2 + 28;
          if (this.t <= d1) {
            const k = this.t / d1;
            this.y = this.swoopStartY + (lowY - this.swoopStartY) * (1 - (1 - k) * (1 - k));
          } else if (this.t <= d2) {
            this.y = lowY + Math.sin((this.t - d1) * 0.14) * 2;
          } else if (this.t <= d3) {
            const k = (this.t - d2) / 28;
            this.y = lowY + (this.baseY - lowY) * (k * k);
          } else {
            this.y = this.baseY;
            this.state = 'patrol';
            this.t = 0;
            break;
          }
          if (this.t <= d2 && s && !s.dead) {
            this.x += clamp(s.x - this.x, -1.15, 1.15);
            if (Math.abs(s.x - this.x) > 8) this.facing = sgn(s.x - this.x);
          }
          this.x = clamp(this.x, this.x1 + 52, this.x2 - 52);
          break;
        }

        // ---------------- Phase 2: Magma Tide & Lava-Chain Pendulum -------
        case 'pendulum_tether': {
          const dur = 20;
          const k = clamp(this.t / dur, 0, 1);
          const ease = 1 - (1 - k) * (1 - k);
          this.chainExtend = ease;
          this.x = this.tetherStartX + (this.tetherTargetX - this.tetherStartX) * ease;
          this.y = this.tetherStartY + (this.tetherTargetY - this.tetherStartY) * ease;
          if (this.t >= dur) {
            this.chainExtend = 1;
            this.state = 'pendulum';
            this.t = 0;
          }
          break;
        }

        case 'pendulum': {
          this.chainExtend = 1;
          this.pendulumPhase += 0.036;
          this.pendulumAngle = Math.sin(this.pendulumPhase) * this.pendulumMaxAngle;
          this.x = this.anchorX + Math.sin(this.pendulumAngle) * this.pendulumLen;
          this.y = this.anchorY + Math.cos(this.pendulumAngle) * this.pendulumLen;
          this.facing = Math.cos(this.pendulumPhase) >= 0 ? 1 : -1;

          if (this.slagCooldown > 0) this.slagCooldown--;
          // Telegraph ladle glow as Crucible nears center when ready to drop an anvil
          const nearCenter = Math.abs(this.x - this.anchorX) < 42;
          this.anvils = this.anvils.filter((a) => !a.dead);
          const hasCoolAnvil = this.anvils.some((a) => a.state === 'cool');
          const readyToDrop = this.slagCooldown <= 0 && (!hasCoolAnvil || this.anvils.length < 2);
          this.ladleGlow = readyToDrop && Math.abs(this.x - this.anchorX) < 68 ? 1 : 0;

          if (readyToDrop && nearCenter) {
            this.spawnSlagAnvil(clamp(this.x, this.anchorX - 36, this.anchorX + 36));
            this.slagCooldown = 145;
            this.ladleGlow = 0;
          }
          break;
        }

        // ---------------- Phase 3: Core Meltdown & Volcanic Fissures ------
        case 'meltdown': {
          this.ladleGlow = 1;
          this.fig8U += 0.048;
          const tx = this.midX + Math.sin(this.fig8U) * this.fig8AmpX;
          const ty = this.fig8CenterY + Math.sin(this.fig8U * 2) * 23; // [floorY - 110 .. floorY - 64]
          if (this.t <= 18) {
            const k = this.t / 18;
            this.x = this.fig8StartX + (tx - this.fig8StartX) * k;
            this.y = this.fig8StartY + (ty - this.fig8StartY) * k;
          } else {
            this.x = tx;
            this.y = ty;
          }
          this.facing = Math.cos(this.fig8U) >= 0 ? 1 : -1;

          // Telegraph two waves of Volcanic Floor Fissures during the figure-8
          if (this.t === 24 || this.t === 96) {
            this.spawnFissurePair();
          }
          if (this.t >= 165) {
            this.state = 'vent';
            this.t = 0;
          }
          break;
        }

        case 'vent': {
          // 55-frame steam-venting hover right at floorY - 68 (dramatic, fair attack window!)
          this.ladleGlow = (this.t & 4) ? 1 : 0;
          const targetY = this.floorY - 68;
          const targetX = clamp(this.x, this.x1 + 60, this.x2 - 60);
          this.x += (targetX - this.x) * 0.1;
          this.y += (targetY - this.y) * 0.16;
          if ((this.t % 5) === 0) {
            G.shards(g, this.x - 24, this.y + 4, 2, STEAM_COLORS, { w: 4, h: 4, speed: 1.5, up: 1.8, vx: -1.2, g: -0.02 });
            G.shards(g, this.x + 24, this.y + 4, 2, STEAM_COLORS, { w: 4, h: 4, speed: 1.5, up: 1.8, vx: 1.2, g: -0.02 });
          }
          if (this.t >= 55) {
            this.state = 'meltdown';
            this.t = 0;
            this.fig8StartX = this.x;
            this.fig8StartY = this.y;
          }
          break;
        }

        // ---------------- Defeat & Escape Sequence ------------------------
        case 'defeated': {
          if ((this.t % 7) === 0) {
            g.add(new G.Objects.Explosion(
              g,
              this.x + (Math.random() - 0.5) * 56,
              this.y + (Math.random() - 0.3) * 48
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
            this.x += 2.2;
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

      // Magma tide update (rises in Phase 2, smoothly recedes in Phase 3)
      this.updateMagmaTide();

      // Player combat & orbiting shield collisions
      this.checkCombat();
    }

    checkCombat() {
      const g = this.game;
      if (this.state === 'defeated' || this.state === 'escape') return;

      const orbs = (this.shieldsActive && this.state !== 'enter') ? this.shieldPositions() : null;
      for (const p of this.players) {
        if (!touchable(p)) continue;
        const pad = p.attackPad || 0;
        // Vulnerable Crucible body hitbox: { w: 24, h: 22 } around (this.x, this.y + 4)
        if (overlap(p.x, p.y, p.wr + pad, p.hr - 2 + pad, this.x, this.y + 4, 24, 22)) {
          if (p.canHurtEnemies) {
            if (this.flash === 0) this.hit(p);
          } else {
            p.takeDamage(this.x, g);
          }
        } else if (orbs && this.flash <= 20 && !p.protected) {
          for (let i = 0; i < orbs.length; i++) {
            const o = orbs[i];
            if (hitsPlayer(p, o.x, o.y, 6, 6)) {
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

      // Bounce player cleanly away (matching Eggmobile.hit)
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
        this.ladleGlow = 0;
        this.shieldsActive = false;
        this.chainActive = false;
        this.chainExtend = 0;
        this.magmaHeight = 0;
        this.magmaTarget = 0;
        this.clearHazards(false);
        g.addScore(this.score);
        g.bossExploding();
        return;
      }

      if (this.hp <= 2 && this.phase < 3) {
        this.enterPhase3();
      } else if (this.hp <= 5 && this.phase < 2) {
        this.enterPhase2();
      }
    }

    breakApart() {
      const g = this.game;
      const f = this.flip ? -1 : 1;
      // Clear any lingering anvils so the arena floor is clean for the Animal Capsule
      this.clearHazards(true);

      const pieces = [
        { sprite: 'crucible_hull_l', dx: -16, dy: 6, xsp: -1.8, ysp: -3.2, spin: -0.08 },
        { sprite: 'crucible_hull_r', dx: 16, dy: 6, xsp: 1.8, ysp: -3.4, spin: 0.08 },
        { sprite: 'crucible_ladle', dx: 0, dy: 24, xsp: 0.4, ysp: -1.8, spin: 0.05 },
        { sprite: 'crucible_vent', dx: -24, dy: 4, xsp: -2.1, ysp: -3.8, spin: -0.12 },
        { sprite: 'crucible_vent', dx: 24, dy: 4, xsp: 2.1, ysp: -3.6, spin: 0.12 },
        { sprite: 'crucible_chain', dx: -6, dy: -12, xsp: -1.0, ysp: -4.2, spin: -0.14 },
        { sprite: 'crucible_chain', dx: 8, dy: -10, xsp: 1.2, ysp: -4.0, spin: 0.14 },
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
          this.y + Math.random() * 40
        ));
      }
      g.sfx('explosion');

      this.state = 'escape';
      this.t = 0;
      this.facing = 1;
      this.escaping = false;
      const camY = (g.cam && g.cam.y !== undefined) ? g.cam.y : this.ceilY;
      this.escapeY = Math.max(camY + 40, this.y - 40);
    }

    destroy() {
      this.clearHazards(true);
      super.destroy();
    }

    // -------------------------------------------------------------- render ---
    drawMagmaTide(ctx) {
      if (this.magmaHeight <= 0.5) return;
      const f = this.game.frame;
      const x1 = Math.round(this.magmaX1);
      const w = Math.round(this.magmaX2 - this.magmaX1);
      const topY = Math.round(this.floorY - this.magmaHeight);
      const bottomY = Math.round(this.floorY + 1);
      const h = Math.max(0, bottomY - topY);

      // Deep molten crimson body + mid glowing orange layer (clipped cleanly at floorY)
      if (h > 2) {
        ctx.fillStyle = '#900000';
        ctx.fillRect(x1, topY + 2, w, h - 2);
      }
      if (h > 1) {
        ctx.fillStyle = '#D82400';
        ctx.fillRect(x1, topY + 1, w, Math.min(8, h - 1));
      }

      // Animated pixel-stepped molten surface wave & bright yellow-gold crust
      for (let rx = 0; rx < w; rx += 4) {
        const wave = Math.round(Math.sin((rx * 0.08) + f * 0.14) * 1.5);
        const segW = Math.min(4, w - rx);
        const sy = Math.min(bottomY - 1, topY + wave);
        const crustH = Math.min(5, bottomY - sy);
        if (crustH > 0) {
          ctx.fillStyle = '#FC6C00';
          ctx.fillRect(x1 + rx, sy, segW, crustH);
          ctx.fillStyle = '#FCB400';
          ctx.fillRect(x1 + rx, sy, segW, Math.min(2, crustH));
        }
        if (((rx >> 2) + (f >> 2)) % 5 === 0) {
          ctx.fillStyle = '#FCFC48';
          ctx.fillRect(x1 + rx, sy - 1, Math.min(2, segW), Math.min(2, bottomY - (sy - 1)));
        }
      }

      // Bubbling magma blisters along the tide
      for (let i = 0; i < 6; i++) {
        const bx = x1 + 14 + ((i * 33 + Math.floor(f * 0.4)) % (w - 28));
        const pulse = (f + i * 19) % 36;
        if (pulse < 16) {
          const r = pulse < 8 ? 2 : 3;
          ctx.fillStyle = pulse > 11 ? '#FCFCFC' : '#FCFC48';
          ctx.fillRect(bx - (r >> 1), topY - (pulse < 12 ? 2 : 3), r, 2);
        }
      }

      // Glowing obsidian rim markers at edges of the safe floor islands
      ctx.fillStyle = '#48246C';
      ctx.fillRect(x1 - 2, this.floorY - 4, 3, 6);
      ctx.fillRect(x1 + w - 1, this.floorY - 4, 3, 6);
      ctx.fillStyle = '#FCB400';
      ctx.fillRect(x1 - 1, this.floorY - 3, 1, 3);
      ctx.fillRect(x1 + w, this.floorY - 3, 1, 3);
    }

    drawChain(ctx) {
      if (this.chainExtend <= 0.01) return;
      const sx = this.x, sy = this.y - 18;
      const ex = sx + (this.anchorX - sx) * this.chainExtend;
      const ey = sy + (this.anchorY - sy) * this.chainExtend;
      const dx = ex - sx, dy = ey - sy;
      const dist = Math.hypot(dx, dy);
      const steps = Math.max(2, Math.floor(dist / 10));

      // Ceiling gantry clamp
      G.blit(ctx, 'crucible_gantry', this.anchorX, this.anchorY);

      // Glowing molten inner cable + forged chain links
      ctx.save();
      ctx.strokeStyle = '#FC6C00';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.round(sx), Math.round(sy));
      ctx.lineTo(Math.round(ex), Math.round(ey));
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i <= steps; i++) {
        const k = i / steps;
        G.blit(ctx, 'crucible_chain', sx + dx * k, sy + dy * k);
      }
    }

    draw(ctx) {
      // Draw rising Phase 2 Magma Tide first
      this.drawMagmaTide(ctx);

      const f = this.flip;
      const fl = this.flash > 0 ? '_flash' : '';

      if (this.state === 'escape') {
        // Thruster exhaust flame behind bare Egg Mobile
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
        G.blit(ctx, 'crucible_ladle' + fl, this.x, this.y + 24, { flip: f });
        G.blit(ctx, 'crucible_hull_l' + fl, this.x - 16, this.y + 6, { flip: f });
        G.blit(ctx, 'crucible_hull_r' + fl, this.x + 16, this.y + 6, { flip: f });
        G.blit(ctx, 'eggmobile_cockpit', this.x, this.y, { flip: f });
        G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: f });
        return;
      }

      // Phase 2 glowing ceiling lava-chain tether (behind hull)
      this.drawChain(ctx);

      // Bottom slag-ladle (shudders & glows white-hot during slag drop telegraph)
      const ladleJitter = this.state === 'telegraph_slag' ? ((this.t & 2) ? 1 : -1) : 0;
      const ladleName = (this.ladleGlow ? 'crucible_ladle_glow' : 'crucible_ladle') + fl;
      G.blit(ctx, ladleName, this.x + ladleJitter, this.y + 24, { flip: f });

      // Side magma vents
      G.blit(ctx, 'crucible_vent' + fl, this.x - 27, this.y + 4, { flip: false });
      G.blit(ctx, 'crucible_vent' + fl, this.x + 27, this.y + 4, { flip: true });

      // Main armored Crucible furnace hull (glows hot during slag telegraph & Phase 3)
      const hotHull = this.ladleGlow > 0 || (this.phase === 3 && ((this.game.frame >> 2) & 1));
      G.blit(ctx, (hotHull ? 'crucible_hull_hot' : 'crucible_hull') + fl, this.x, this.y, { flip: f });

      // Authentic S3K Egg Mobile cockpit & animated Robotnik head
      G.blit(ctx, 'eggmobile_cockpit', this.x, this.y, { flip: f });
      G.blit(ctx, this.headSprite(), this.x, this.y - 28, { flip: f });

      // Orbiting obsidian heat-shields (Phases 1 & 2)
      if (this.shieldsActive && this.shieldRadius > 2) {
        const orbs = this.shieldPositions();
        const sf = (this.game.frame >> 3) & 1;
        for (let i = 0; i < orbs.length; i++) {
          const o = orbs[i];
          // Subtle ember trail behind each orbiting shield
          const prevA = this.shieldAngle + i * Math.PI - 0.24;
          ctx.fillStyle = '#FC6C00';
          ctx.fillRect(
            Math.round(this.x + Math.cos(prevA) * this.shieldRadius - 1),
            Math.round(this.y + 6 + Math.sin(prevA) * this.shieldRadius - 1),
            2, 2
          );
          G.blit(ctx, 'crucible_shield' + sf, o.x, o.y);
        }
      }
    }
  }

  G.registerBoss('egg_crucible', EggCrucible);
  if (G.Objects) {
    G.Objects.EggCrucible = EggCrucible;
    G.Objects.SlagAnvil = SlagAnvil;
    G.Objects.LavaFissure = LavaFissure;
  }
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
