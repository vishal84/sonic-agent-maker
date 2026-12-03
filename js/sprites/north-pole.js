// sprites/north-pole.js — North Pole Zone (Acts 1 & 2) 9-bit Sega Genesis procedural sprites.
// Registers holiday decor (Gingerbread House, Holiday Tree, Snowman, waving Santa & Elf cameos,
// sky sleigh silhouette), interactive toys (Candy Cane Bumper, Gift Boxes, Wafer Bridges, Conveyor),
// 4 Christmas Badniks (ElfBot, ReindeerBot, NutcrackerBot, SnowGlobeBot), and Egg-Santa Act 1 & 2
// Boss sprites + _flash hit-flash variants. DOM-free on load (only G.buildSprites() touches Canvas).
(function (G) {
  'use strict';

  const regSprite = G.registerSpriteBuilder || ((fn) => {
    (G.SpriteBuilders = G.SpriteBuilders || []).push(fn);
  });

  // Strict 9-bit Sega Genesis RGB palette (levels: 00 24 48 6D 91 B6 DA FF)
  const C = {
    K:  '#000000',
    DK: '#240024',
    // Gingerbread & warm wood
    GB0: '#482400', GB1: '#6D2400', GB2: '#914824', GB3: '#B66D24', GB4: '#DA9148',
    // Snow & frosting white / ice blue
    WH: '#FFFFFF', IC0: '#DAFFFF', IC1: '#B6DAFF', IC2: '#6DB6FF', IC3: '#246DDA',
    // Holiday crimson & candy red
    RD0: '#6D0000', RD1: '#B60000', RD2: '#DA2424', RD3: '#FF4848', PK: '#FF91B6',
    // Evergreen pine & elf emerald
    GN0: '#002400', GN1: '#004824', GN2: '#009124', GN3: '#24DA48', GN4: '#91FF6D',
    // Festive gold, brass & warm window glow
    GD0: '#914800', GD1: '#DA9100', GD2: '#FFDA24', GD3: '#FFFF91',
    // Steel, bronze & dark trim for mechanized badniks/bosses
    MT0: '#242448', MT1: '#48486D', MT2: '#9191B6', MT3: '#DADAFF',
    // Skin & rosy accents
    SK: '#FFDAB6', SKD: '#DA916D',
  };

  function makeFlash(src) {
    return src.clone().tint((col) => (col === C.K || col === C.DK ? '#6D6D91' : (col === C.WH ? C.GD3 : C.WH)));
  }

  regSprite(function buildNorthPoleSprites(G) {
    if (!G.Pix || !G.addSprite) return;
    const Pix = G.Pix;
    const add = G.addSprite;

    function addWithFlash(name, pix, ax, ay) {
      add(name, pix, ax, ay);
      add(name + '_flash', makeFlash(pix), ax, ay);
    }

    // =========================================================================
    // 1. Holiday Decor, Cottages, Trees, Snowman, Real Santa & Elf Cameos
    // =========================================================================
    (function buildHolidayDecorSprites() {
      // Gingerbread House (64x56, anchor bottom-center 32, 56)
      function makeGingerbreadHouse(flicker) {
        const p = new Pix(64, 56);
        // Chimney on right roof slope
        p.rect(44, 6, 9, 14, C.RD1);
        p.rect(45, 7, 6, 12, C.RD2);
        p.rect(43, 5, 11, 3, C.WH);
        p.rect(44, 8, 9, 1, C.IC1);
        // Main cookie house body
        p.rect(8, 24, 48, 31, C.GB2);
        p.rect(9, 25, 46, 29, C.GB3);
        // Gingerbread brick mortar lines
        for (let y = 30; y < 54; y += 6) {
          p.rect(9, y, 46, 1, C.GB1);
          const off = ((y / 6) & 1) ? 8 : 0;
          for (let x = 12 + off; x < 53; x += 14) p.rect(x, y - 5, 1, 5, C.GB1);
        }
        // Candy-cane corner pillars
        for (let y = 24; y < 54; y += 4) {
          p.rect(8, y, 3, 2, C.RD2); p.rect(8, y + 2, 3, 2, C.WH);
          p.rect(53, y, 3, 2, C.RD2); p.rect(53, y + 2, 3, 2, C.WH);
        }
        // Steep gable gingerbread roof
        p.poly([[3, 26], [32, 4], [61, 26], [56, 28], [32, 9], [8, 28]], C.GB1);
        p.poly([[5, 25], [32, 6], [59, 25], [56, 26], [32, 8], [8, 26]], C.GB4);
        // Thick snow-white frosting roof snowcap + dripping icicle scallops
        p.poly([[4, 24], [32, 3], [60, 24], [58, 26], [32, 7], [6, 26]], C.WH);
        for (let x = 6; x <= 56; x += 5) {
          const drop = (x % 10 === 1) ? 4 : 2;
          p.rect(x, 24, 3, drop, C.WH);
          p.rect(x, 24 + drop, 3, 1, C.IC1);
        }
        // Colorful roof gumdrops (red, emerald, gold)
        const drops = [[16, 16, C.RD3], [24, 11, C.GN3], [32, 8, C.GD2], [40, 11, C.RD3], [48, 16, C.GN3]];
        for (const [gx, gy, gc] of drops) {
          p.circle(gx, gy, 2.2, gc);
          p.set(gx - 1, gy - 1, C.WH);
        }
        // Arched wooden gingerbread door with holiday wreath
        p.rect(26, 36, 12, 18, C.GB0);
        p.rect(27, 37, 10, 17, C.GB1);
        p.ellipse(32, 37, 5, 3, C.GB1);
        p.circle(32, 43, 3.2, C.GN2);
        p.circle(32, 43, 1.5, C.GB1);
        p.set(32, 40, C.RD3); p.set(30, 44, C.GD2); p.set(34, 44, C.RD3);
        p.set(35, 47, C.GD2); // doorknob
        // Warm glowing mullioned windows (left & right)
        const wGlow = flicker ? C.GD3 : C.GD2;
        const wMid = flicker ? C.GD2 : C.GB4;
        for (const wx of [13, 41]) {
          p.rect(wx - 1, 33, 10, 10, C.WH);
          p.rect(wx, 34, 8, 8, wMid);
          p.rect(wx + 1, 35, 6, 6, wGlow);
          p.rect(wx + 3, 34, 2, 8, C.GB1);
          p.rect(wx, 37, 8, 2, C.GB1);
          p.rect(wx - 1, 43, 10, 2, C.IC1); // snowy windowsill
        }
        // Attic round peppermint window
        p.circle(32, 19, 4, C.WH);
        p.circle(32, 19, 2.6, wGlow);
        p.rect(31, 16, 2, 6, C.RD2);
        p.rect(29, 18, 6, 2, C.RD2);
        // Snowy ground base
        p.rect(6, 53, 52, 2, C.WH);
        return p.outline(C.K);
      }
      add('gingerbread_house0', makeGingerbreadHouse(false), 32, 56);
      add('gingerbread_house1', makeGingerbreadHouse(true), 32, 56);

      // Decorated Holiday Pine Tree (32x48, anchor 16, 48)
      function makeHolidayTree(phase) {
        const p = new Pix(32, 48);
        // Trunk & snow base
        p.rect(13, 39, 6, 8, C.GB1);
        p.rect(14, 39, 2, 8, C.GB3);
        p.rect(10, 45, 12, 2, C.WH);
        // 3 layered evergreen boughs
        p.tri(16, 6, 7, 20, 25, 20, C.GN1);
        p.tri(16, 7, 9, 19, 23, 19, C.GN2);
        p.tri(16, 14, 4, 30, 28, 30, C.GN1);
        p.tri(16, 15, 6, 29, 26, 29, C.GN2);
        p.tri(16, 23, 2, 41, 30, 41, C.GN1);
        p.tri(16, 24, 4, 40, 28, 40, C.GN2);
        // Snow-frosted bough tips
        for (const [sx, sy] of [[8, 19], [22, 19], [5, 29], [25, 29], [3, 40], [27, 40]]) {
          p.rect(sx, sy - 1, 3, 2, C.WH);
        }
        // Golden tinsel garland swags
        p.line(11, 17, 21, 19, 1, C.GD1);
        p.line(8, 26, 24, 29, 1, C.GD1);
        p.line(6, 35, 26, 38, 1, C.GD1);
        // Twinkling ornaments (alternating phase)
        const bulbs = [
          [13, 14, C.RD3], [19, 17, C.GD2], [11, 24, C.IC0], [16, 22, C.RD3],
          [22, 26, C.GD2], [8, 34, C.GD2], [14, 32, C.IC0], [20, 35, C.RD3], [24, 38, C.IC0], [10, 38, C.RD3],
        ];
        bulbs.forEach(([bx, by, bc], i) => {
          const lit = ((i + phase) & 1) === 0;
          p.rect(bx, by, 2, 2, lit ? bc : C.GN3);
          if (lit) p.set(bx, by, C.WH);
        });
        // Golden star topper
        const stCol = phase ? C.GD3 : C.GD2;
        p.rect(15, 1, 2, 6, stCol);
        p.rect(13, 3, 6, 2, stCol);
        p.set(15, 3, C.WH); p.set(16, 3, C.WH);
        return p.outline(C.K);
      }
      add('holiday_tree0', makeHolidayTree(0), 16, 48);
      add('holiday_tree1', makeHolidayTree(1), 16, 48);

      // Cheerful Snowman (20x32, anchor 10, 32)
      function makeSnowman(wave) {
        const p = new Pix(20, 32);
        // Twig arms
        p.line(5, 17, 1, wave ? 12 : 15, 1.2, C.GB1);
        p.line(15, 17, 19, wave ? 15 : 12, 1.2, C.GB1);
        // Snow body spheres
        p.ball(10, 24, 6.2, C.WH, C.IC1, C.WH);
        p.ball(10, 16, 4.8, C.WH, C.IC1, C.WH);
        p.ball(10, 9.5, 3.8, C.WH, C.IC1, C.WH);
        // Crimson scarf
        p.rect(6, 12, 8, 2, C.RD2);
        p.rect(12, 14, 2, 4, C.RD3);
        // Coal eyes, carrot nose, buttons
        p.set(8, 8, C.K); p.set(11, 8, C.K);
        p.rect(10, 9, 3, 1, C.GB4); p.set(12, 9, C.RD3);
        p.set(10, 16, C.K); p.set(10, 19, C.K); p.set(10, 23, C.K);
        // Top hat with holly band
        p.rect(5, 5, 10, 2, C.MT0);
        p.rect(7, 1, 6, 4, C.MT0);
        p.rect(7, 4, 6, 1, C.RD2);
        p.set(8, 2, C.MT2);
        return p.outline(C.K);
      }
      add('snowman0', makeSnowman(false), 10, 32);
      add('snowman1', makeSnowman(true), 10, 32);

      // Friendly Waving Real Santa NPC Cameo (24x32, anchor 12, 32)
      function makeSantaNPC(wave) {
        const p = new Pix(24, 32);
        // Black boots
        p.rect(7, 27, 4, 4, C.MT0); p.rect(13, 27, 4, 4, C.MT0);
        // Jolly crimson coat + white fur hem
        p.ellipse(12, 20, 7, 7, C.RD2);
        p.rect(6, 24, 12, 3, C.WH);
        p.rect(11, 15, 2, 10, C.WH);
        // Black belt with golden buckle
        p.rect(5, 20, 14, 2, C.MT0);
        p.rect(10, 19, 4, 4, C.GD2);
        p.rect(11, 20, 2, 2, C.GD0);
        // Waving arms (right arm raised on wave)
        p.line(6, 17, 3, 21, 3, C.RD2);
        p.circle(3, 22, 1.8, C.WH);
        p.line(18, 17, 21, wave ? 10 : 13, 3, C.RD2);
        p.circle(21, wave ? 9 : 12, 2, C.WH);
        // Head, rosy cheeks, fluffy white beard
        p.circle(12, 10, 4.2, C.SK);
        p.ellipse(12, 13.5, 4.6, 3.2, C.WH);
        p.set(10, 9, C.K); p.set(14, 9, C.K);
        p.set(9, 10, C.PK); p.set(15, 10, C.PK);
        p.set(12, 10, C.RD3);
        // Iconic red Santa hat with white cuff & pom-pom
        p.poly([[7, 7], [12, 1], [18, 6]], C.RD2);
        p.rect(7, 6, 10, 2, C.WH);
        p.circle(19, 6, 1.8, C.WH);
        return p.outline(C.K);
      }
      add('santa_npc0', makeSantaNPC(false), 12, 32);
      add('santa_npc1', makeSantaNPC(true), 12, 32);

      // Cheerful Waving Workshop Elf NPC Cameo (16x24, anchor 8, 24)
      function makeElfNPC(wave) {
        const p = new Pix(16, 24);
        // Curled elf boots
        p.rect(4, 20, 3, 3, C.RD2); p.rect(9, 20, 3, 3, C.RD2);
        // Emerald tunic + gold belt
        p.rect(5, 12, 6, 8, C.GN2);
        p.rect(5, 16, 6, 2, C.RD2);
        p.rect(7, 16, 2, 2, C.GD2);
        // Arms (waving)
        p.line(5, 13, 2, 16, 2, C.GN2);
        p.line(11, 13, 14, wave ? 8 : 11, 2, C.GN2);
        p.set(14, wave ? 7 : 10, C.SK);
        // Head + pointy elf ears
        p.circle(8, 8.5, 3, C.SK);
        p.set(4, 8, C.SK); p.set(12, 8, C.SK);
        p.set(7, 8, C.K); p.set(9, 8, C.K);
        // Pointy emerald/red elf hat + gold bell
        p.poly([[4, 6], [8, 1], [12, 6]], C.GN2);
        p.rect(4, 5, 8, 2, C.RD2);
        p.rect(8, 1, 2, 2, C.GD2);
        return p.outline(C.K);
      }
      add('elf_npc0', makeElfNPC(false), 8, 24);
      add('elf_npc1', makeElfNPC(true), 8, 24);

      // Distant Santa & Reindeer Sleigh Silhouette for Twilight/Midnight Sky (52x18)
      function makeSantaSkySleigh() {
        const p = new Pix(52, 18);
        const sil = '#120828';
        // Sleigh body & runners on left (flying right)
        p.rect(3, 13, 16, 1, C.GD1);
        p.line(18, 13, 21, 10, 1, C.GD1);
        p.poly([[4, 12], [5, 7], [10, 7], [12, 9], [18, 9], [17, 12]], sil);
        // Santa silhouette & red hat glint
        p.circle(9, 5, 2.2, sil);
        p.rect(8, 3, 3, 2, C.RD2);
        // Golden harness reins
        p.line(18, 9, 44, 9, 1, C.GD1);
        // 2 reindeer silhouettes ahead
        for (const rx of [28, 42]) {
          p.rect(rx, 8, 7, 3, sil);
          p.rect(rx + 1, 11, 1, 3, sil); p.rect(rx + 5, 11, 1, 3, sil);
          p.rect(rx + 6, 5, 2, 4, sil);
          p.rect(rx + 7, 5, 3, 2, sil);
          // Antlers
          p.set(rx + 6, 3, sil); p.set(rx + 7, 4, sil); p.set(rx + 8, 3, sil);
        }
        // Lead Rudolph glowing red nose!
        p.rect(50, 5, 2, 2, C.RD3);
        p.set(51, 5, C.GD3);
        return p;
      }
      add('santa_sky_sleigh', makeSantaSkySleigh(), 26, 9);

      // Peppermint Candy Cane Bumper (24x24, anchor 12, 12)
      function makeCandyBumper(hit) {
        const p = new Pix(24, 24);
        const r = hit ? 11 : 9.5;
        p.circle(12, 12, r, C.WH);
        // Pinwheel peppermint swirl wedges
        for (let y = 1; y < 23; y++) {
          for (let x = 1; x < 23; x++) {
            const dx = x - 11.5, dy = y - 11.5;
            const d = Math.hypot(dx, dy);
            if (d > r - 1.2 || d < 2.2) continue;
            const a = Math.atan2(dy, dx) + d * 0.24 + (hit ? 0.4 : 0);
            const band = Math.floor(((a + Math.PI * 4) / (Math.PI / 3))) & 1;
            if (band) p.set(x, y, hit ? C.RD3 : C.RD2);
          }
        }
        // Golden center stud & outer sheen
        p.circle(12, 12, 2.5, hit ? C.GD3 : C.GD2);
        p.set(11, 11, C.WH);
        return p.outline(C.RD0);
      }
      add('candy_bumper0', makeCandyBumper(false), 12, 12);
      add('candy_bumper1', makeCandyBumper(true), 12, 12);

      // Wrapped Holiday Gift Boxes (24x24, anchor 12, 24)
      function makeGiftBox(boxC, boxD, ribC, ribHi) {
        const p = new Pix(24, 24);
        // Box body & lid
        p.rect(2, 7, 20, 16, boxC);
        p.rect(2, 20, 20, 3, boxD);
        p.rect(1, 6, 22, 4, boxC);
        p.rect(1, 9, 22, 1, boxD);
        // Vertical & horizontal ribbon
        p.rect(10, 6, 4, 17, ribC);
        p.rect(11, 6, 1, 17, ribHi);
        p.rect(2, 13, 20, 3, ribC);
        p.rect(2, 14, 20, 1, ribHi);
        // Bow loops on top
        p.ellipse(8.5, 4, 3.2, 2.2, ribC);
        p.ellipse(15.5, 4, 3.2, 2.2, ribC);
        p.set(8, 3, ribHi); p.set(15, 3, ribHi);
        p.rect(10, 4, 4, 3, ribHi);
        return p.outline(C.K);
      }
      add('gift_red', makeGiftBox(C.RD2, C.RD0, C.GD2, C.GD3), 12, 24);
      add('gift_green', makeGiftBox(C.GN2, C.GN0, C.RD2, C.RD3), 12, 24);
      add('gift_gold', makeGiftBox(C.GD1, C.GD0, C.RD2, C.WH), 12, 24);

      // Frosted Gingerbread Wafer Crumble Tile (16x16, anchor 0, 0)
      function makeWaferTile(cracked) {
        const p = new Pix(16, 16);
        p.rect(1, 1, 14, 14, C.GB3);
        p.rect(1, 1, 14, 4, C.WH);
        p.rect(1, 5, 14, 1, C.IC1);
        p.rect(1, 13, 14, 2, C.GB1);
        // Wafer grid & colorful sprinkles
        p.set(4, 2, C.RD3); p.set(9, 3, C.GN3); p.set(12, 2, C.GD2);
        p.rect(1, 9, 14, 1, C.GB2);
        p.rect(8, 6, 1, 7, C.GB2);
        if (cracked) {
          p.line(3, 4, 7, 10, 1, C.GB0);
          p.line(12, 5, 9, 13, 1, C.GB0);
          p.rect(1, 1, 14, 1, C.RD3);
        }
        return p.outline(C.K);
      }
      add('wafer_tile', makeWaferTile(false), 0, 0);
      add('wafer_tile_crack', makeWaferTile(true), 0, 0);

      // Toy Workshop Conveyor Belt Tile (16x16, anchor 0, 0)
      for (let f = 0; f < 3; f++) {
        const p = new Pix(16, 16);
        p.rect(0, 1, 16, 14, C.MT0);
        p.rect(0, 2, 16, 4, C.RD2);
        p.rect(0, 12, 16, 3, C.GD1);
        // Animated candy-stripe belt treads on top
        for (let x = 0; x < 16; x++) {
          if (((x + f * 2) % 6) < 3) {
            p.rect(x, 2, 1, 3, C.WH);
          }
        }
        // Brass rollers
        p.circle(4, 9, 2.5, C.GD2); p.set(4 + (f - 1), 9, C.GD0);
        p.circle(12, 9, 2.5, C.GD2); p.set(12 + (f - 1), 9, C.GD0);
        p.rect(0, 0, 16, 1, C.K); p.rect(0, 15, 16, 1, C.K);
        add('conveyor_belt' + f, p, 0, 0);
      }
    })();

    // =========================================================================
    // 2. Christmas Badniks (ElfBot, ReindeerBot, NutcrackerBot, SnowGlobeBot)
    // =========================================================================
    (function buildNorthPoleBadnikSprites() {
      // 1. ElfBot (24x28, facing LEFT, anchor 12, 28)
      function makeElfBot(mode) {
        const p = new Pix(24, 28);
        const step = mode === 'walk1' ? 2 : 0;
        // Clockwork wind-up key on back (right side since facing left)
        p.rect(18, 14, 4, 2, C.GD1);
        p.circle(21, 13, 2, C.GD2); p.circle(21, 17, 2, C.GD2);
        // Curled mechanical boots
        p.rect(6 + step, 23, 5, 4, C.RD2); p.rect(12 - step, 23, 5, 4, C.RD1);
        // Armored emerald elf tunic chassis + brass belt
        p.rect(6, 12, 11, 11, C.GN2);
        p.rect(7, 13, 4, 9, C.GN3);
        p.rect(6, 18, 11, 2, C.MT0);
        p.rect(9, 17, 4, 4, C.GD2);
        // Mechanical head + glowing crimson optic visor
        p.ellipse(11, 9, 5, 4, C.MT2);
        p.rect(6, 8, 6, 3, C.MT0);
        p.rect(7, 9, 2, 1, C.RD3); p.rect(10, 9, 2, 1, C.GD2);
        // Pointed mechanical elf cap with jingle bell
        p.poly([[5, 6], [13, 1], [17, 6]], C.GN2);
        p.rect(5, 5, 12, 2, C.RD2);
        p.circle(14, 2, 1.8, C.GD2);
        // Candy-cane wrench arm (raised on throw)
        if (mode === 'throw') {
          p.line(7, 14, 2, 7, 2, C.WH);
          p.circle(3, 6, 2.5, C.RD3);
        } else {
          p.line(8, 15, 3, 18 - step, 2, C.WH);
          p.set(3, 18 - step, C.RD2);
        }
        return p.outline(C.K);
      }
      add('elfbot_walk0', makeElfBot('walk0'), 12, 28);
      add('elfbot_walk1', makeElfBot('walk1'), 12, 28);
      add('elfbot_throw', makeElfBot('throw'), 12, 28);

      // OrnamentBomb projectile (12x12, anchor 6, 6)
      for (let f = 0; f < 2; f++) {
        const p = new Pix(12, 12);
        p.rect(4, 1, 4, 2, C.GD2);
        p.ball(6, 7, 4.2, f ? C.RD3 : C.RD2, C.RD0, C.WH);
        p.rect(3, 6, 6, 2, f ? C.GD3 : C.GD2);
        add('ornament_bomb' + f, p.outline(C.K), 6, 6);
      }

      // 2. ReindeerBot (34x28, facing LEFT, anchor 17, 28)
      function makeReindeerBot(mode) {
        const p = new Pix(34, 28);
        const charging = mode === 'charge0' || mode === 'charge1';
        const alert = mode === 'alert' || charging;
        const stride = (mode === 'walk1' || mode === 'charge1') ? 3 : -2;
        const headDrop = charging ? 4 : 0;

        // Mechanical bronze legs + hooves
        p.line(11, 20, 9 + stride, 26, 2.5, C.GB2);
        p.line(23, 20, 25 - stride, 26, 2.5, C.GB1);
        p.rect(7 + stride, 25, 4, 2, C.MT0);
        p.rect(23 - stride, 25, 4, 2, C.MT0);

        // Armored reindeer torso + festive red-and-gold saddle harness
        p.ellipse(18, 16, 10, 6, C.GB3);
        p.ellipse(18, 14, 8, 3.5, C.GB4);
        p.rect(13, 11, 9, 8, C.RD2);
        p.rect(14, 12, 7, 2, C.GD2);
        p.rect(14, 16, 7, 1, C.GD2);
        // Fluffy robotic tail
        p.circle(28, 13, 2.5, C.WH);

        // Neck & head
        p.rect(8, 9 + headDrop, 6, 7, C.GB3);
        p.ellipse(8, 10 + headDrop, 5.5, 4, C.GB4);
        p.rect(5, 8 + headDrop, 3, 2, C.GD2); // robot visor eye

        // Metallic spiked antlers (glowing bright gold/red when charging!)
        const antC = charging ? C.GD3 : C.MT2;
        p.line(9, 6 + headDrop, 5, 1 + headDrop, 1.6, antC);
        p.line(11, 6 + headDrop, 13, 1 + headDrop, 1.6, antC);
        p.line(6, 3 + headDrop, 2, 3 + headDrop, 1.4, antC);
        if (charging) {
          p.line(4, 8 + headDrop, 1, 6 + headDrop, 2, C.RD3);
        }

        // Iconic glowing Rudolph nose (blinks bright laser-red on alert/charge)
        p.circle(3, 11 + headDrop, alert ? 2.6 : 1.8, alert ? C.RD3 : C.RD2);
        if (alert) p.set(2, 10 + headDrop, C.WH);

        return p.outline(C.K);
      }
      add('reindeerbot_walk0', makeReindeerBot('walk0'), 17, 28);
      add('reindeerbot_walk1', makeReindeerBot('walk1'), 17, 28);
      add('reindeerbot_alert', makeReindeerBot('alert'), 17, 28);
      add('reindeerbot_charge0', makeReindeerBot('charge0'), 17, 28);
      add('reindeerbot_charge1', makeReindeerBot('charge1'), 17, 28);

      // 3. NutcrackerBot (24x36, facing LEFT, anchor 12, 36)
      function makeNutcracker(wind) {
        const p = new Pix(24, 36);
        // Boots & pedestal base
        p.rect(6, 29, 5, 6, C.MT0); p.rect(13, 29, 5, 6, C.MT0);
        p.rect(5, 33, 14, 2, C.GD1);
        // Tall crimson soldier coat with gold epaulettes & brass frogs
        p.rect(6, 16, 12, 13, C.RD2);
        p.rect(7, 17, 4, 11, C.RD3);
        p.rect(4, 16, 3, 4, C.GD2); p.rect(17, 16, 3, 4, C.GD2);
        for (let y = 18; y <= 24; y += 3) p.rect(8, y, 8, 1, C.GD2);
        p.rect(6, 26, 12, 2, C.MT0);
        // Wooden head + snapping nutcracker jaw (opens when winding up!)
        p.rect(7, 9, 10, 7, C.SK);
        p.rect(8, 11, 3, 2, C.K); // fierce eye
        p.set(8, 11, wind ? C.RD3 : C.IC0);
        p.rect(6, 14, 8, wind ? 3 : 2, C.WH); // mustache/teeth
        if (wind) p.rect(7, 15, 5, 2, C.RD0); // open cannon jaw
        // Tall black shako hat with gold emblem
        p.rect(6, 2, 12, 7, C.MT0);
        p.rect(5, 8, 14, 2, C.GD2);
        p.rect(10, 4, 4, 3, C.GD2);
        p.set(11, 5, C.RD3);
        return p.outline(C.K);
      }
      add('nutcracker_idle', makeNutcracker(0), 12, 36);
      add('nutcracker_wind0', makeNutcracker(1), 12, 36);
      add('nutcracker_wind1', makeNutcracker(2), 12, 36);

      // PeppermintShot projectile (12x12, anchor 6, 6)
      for (let f = 0; f < 2; f++) {
        const p = new Pix(12, 12);
        p.circle(6, 6, 4.5, C.WH);
        if (f === 0) { p.rect(5, 2, 2, 8, C.RD2); p.rect(2, 5, 8, 2, C.RD2); }
        else { p.line(3, 3, 9, 9, 2, C.RD3); p.line(9, 3, 3, 9, 2, C.RD3); }
        p.set(6, 6, C.GD2);
        add('peppermint_shot' + f, p.outline(C.K), 6, 6);
      }

      // 4. SnowGlobeBot (26x26, anchor 13, 13)
      for (let f = 0; f < 2; f++) {
        const p = new Pix(26, 26);
        // Brass ornate snowglobe base
        p.rect(6, 19, 14, 5, C.GD1);
        p.rect(8, 20, 10, 2, C.GD2);
        p.rect(10, 23, 6, 2, C.RD2);
        // Glass frost dome
        p.ball(13, 12, 9, C.IC1, C.IC3, C.WH);
        // Inner swirling cyber-snowflake core + blinking crimson eye
        p.line(13, 6, 13, 18, 1.2, C.WH);
        p.line(7, 12, 19, 12, 1.2, C.WH);
        if (f) { p.line(9, 8, 17, 16, 1, C.IC0); p.line(17, 8, 9, 16, 1, C.IC0); }
        p.circle(13, 12, 3, C.MT0);
        p.circle(13, 12, 1.6, f ? C.RD3 : C.GD2);
        add('snowglobebot_' + f, p.outline(C.K), 13, 13);
      }

      // JingleOrb orbiting frost-bell hazard (10x10, anchor 5, 5)
      for (let f = 0; f < 2; f++) {
        const p = new Pix(10, 10);
        p.ball(5, 5, 3.6, f ? C.GD3 : C.GD2, C.GD0, C.WH);
        p.rect(3, 5, 4, 1, C.GD0);
        p.set(5, 6, C.K);
        add('jingle_orb' + f, p.outline(C.K), 5, 5);
      }
    })();

    // =========================================================================
    // 3. Egg-Santa Boss Sprites (Act 1 EggToyWrecker + Act 2 EggSantaSleigh)
    // =========================================================================
    (function buildNorthPoleBossSprites() {
      // Egg-Santa Hat & Beard overlays (drawn on top of shared Robotnik head)
      const hat = new Pix(34, 22);
      hat.poly([[5, 16], [15, 2], [28, 12], [24, 16]], C.RD2);
      hat.poly([[8, 15], [15, 4], [21, 10]], C.RD3);
      hat.rect(4, 14, 22, 5, C.WH);
      hat.rect(5, 18, 20, 1, C.IC1);
      hat.circle(29, 13, 3.4, C.WH);
      hat.outline(C.K);
      addWithFlash('egg_santa_hat', hat, 17, 19);

      const beard = new Pix(26, 14);
      beard.ellipse(13, 5, 10, 4.5, C.WH);
      beard.poly([[5, 6], [13, 12], [21, 6]], C.WH);
      beard.rect(8, 8, 10, 1, C.IC1);
      beard.outline(C.K);
      addWithFlash('egg_santa_beard', beard, 13, 4);

      // Act 1 Boss Hull: Egg-Santa's Toy-Box Wrecker (60x44, anchor 30, 22)
      const wrecker = new Pix(60, 44);
      // Heavy crimson-and-emerald gift-wrapped armored hull beneath Egg Mobile
      wrecker.rect(6, 10, 48, 28, C.RD2);
      wrecker.rect(8, 12, 44, 6, C.RD3);
      wrecker.rect(6, 32, 48, 6, C.RD0);
      // Emerald festive panels & gold rivet trim
      wrecker.rect(10, 18, 14, 12, C.GN2);
      wrecker.rect(36, 18, 14, 12, C.GN2);
      // Giant golden gift ribbon bands
      wrecker.rect(26, 10, 8, 28, C.GD2);
      wrecker.rect(28, 10, 3, 28, C.GD3);
      wrecker.rect(6, 22, 48, 4, C.GD2);
      // Lower gift-drop chute + gold trim
      wrecker.rect(22, 36, 16, 6, C.MT1);
      wrecker.rect(24, 38, 12, 4, C.MT0);
      // Side candy exhaust pipes
      wrecker.rect(2, 16, 4, 12, C.MT2); wrecker.rect(54, 16, 4, 12, C.MT2);
      wrecker.rect(3, 18, 2, 3, C.RD3); wrecker.rect(55, 18, 2, 3, C.RD3);
      wrecker.outline(C.K);
      addWithFlash('wrecker_hull', wrecker, 30, 22);

      // Giant Spiked Pendulum Bauble (26x26, anchor 13, 13)
      for (let f = 0; f < 2; f++) {
        const p = new Pix(26, 26);
        // Spikes around ornament perimeter
        p.tri(13, 0, 10, 5, 16, 5, C.GD2);
        p.tri(13, 26, 10, 21, 16, 21, C.GD2);
        p.tri(0, 13, 5, 10, 5, 16, C.GD2);
        p.tri(26, 13, 21, 10, 21, 16, C.GD2);
        // Glossy crimson ornament sphere
        p.ball(13, 13, 8.5, f ? C.RD3 : C.RD2, C.RD0, C.WH);
        p.rect(6, 11, 14, 3, C.GD2);
        p.rect(8, 12, 10, 1, C.GD3);
        add('giant_bauble' + f, p.outline(C.K), 13, 13);
      }

      // BossGift crates (28x24, anchor 14, 24)
      function makeBossGift(bodyC, bodyD, ribC, hiC, icon) {
        const p = new Pix(28, 24);
        p.rect(2, 6, 24, 17, bodyC);
        p.rect(2, 20, 24, 3, bodyD);
        p.rect(1, 5, 26, 4, bodyC);
        p.rect(12, 5, 4, 18, ribC);
        p.rect(2, 13, 24, 3, ribC);
        p.ellipse(10, 3.5, 3.5, 2, hiC);
        p.ellipse(18, 3.5, 3.5, 2, hiC);
        if (icon === 'tick') {
          p.rect(10, 10, 8, 8, C.MT0);
          p.rect(13, 11, 2, 4, C.GD3);
          p.set(13, 16, C.RD3);
        }
        return p.outline(C.K);
      }
      add('boss_gift_safe', makeBossGift(C.GN2, C.GN0, C.GD2, C.GD3, 'safe'), 14, 24);
      add('boss_gift_tick0', makeBossGift(C.RD2, C.RD0, C.GD2, C.WH, 'tick'), 14, 24);
      add('boss_gift_tick1', makeBossGift(C.RD3, C.RD1, C.GD3, C.WH, 'tick'), 14, 24);

      // CandyBoomerang (20x20, anchor 10, 10)
      for (let f = 0; f < 2; f++) {
        const p = new Pix(20, 20);
        if (f === 0) {
          p.line(3, 15, 14, 4, 4, C.WH);
          p.line(14, 4, 17, 9, 4, C.WH);
          p.line(5, 13, 8, 10, 4, C.RD2);
          p.line(11, 7, 14, 4, 4, C.RD2);
        } else {
          p.line(4, 5, 15, 16, 4, C.WH);
          p.line(15, 16, 10, 18, 4, C.WH);
          p.line(6, 7, 9, 10, 4, C.RD3);
          p.line(12, 13, 15, 16, 4, C.RD3);
        }
        add('candy_boomerang' + f, p.outline(C.K), 10, 10);
      }

      // Act 2 Boss Hull: Egg-Santa's Crimson & Gold Sleigh (68x44, anchor 34, 22)
      const sleigh = new Pix(68, 44);
      // Curved golden sleigh runners underneath
      sleigh.rect(8, 37, 52, 3, C.GD2);
      sleigh.rect(8, 39, 52, 1, C.GD0);
      sleigh.line(8, 38, 3, 30, 3, C.GD2);
      sleigh.line(59, 38, 63, 32, 3, C.GD2);
      // Runner struts
      sleigh.rect(18, 31, 3, 6, C.GD1);
      sleigh.rect(46, 31, 3, 6, C.GD1);
      // Swept crimson sleigh hull with gold filigree & emerald side crest
      sleigh.poly([[8, 16], [14, 32], [56, 32], [62, 14], [52, 12], [44, 20], [22, 20], [16, 12]], C.RD2);
      sleigh.poly([[11, 17], [16, 29], [54, 29], [59, 16], [52, 15], [44, 22], [22, 22], [16, 15]], C.RD3);
      sleigh.rect(14, 28, 42, 4, C.RD0);
      // Gold trim & toy sack bulge at rear
      sleigh.rect(13, 24, 44, 2, C.GD2);
      sleigh.circle(52, 14, 7, C.GB3);
      sleigh.circle(52, 13, 5, C.GB4);
      sleigh.rect(48, 10, 8, 2, C.GD2);
      // Rear jet thruster nozzle
      sleigh.rect(60, 22, 6, 8, C.MT1);
      sleigh.rect(64, 23, 3, 6, C.IC0);
      sleigh.outline(C.K);
      addWithFlash('egg_sleigh_hull', sleigh, 34, 22);

      // Act 2 Boss Lead Unit: Mecha-Rudolph (42x34, facing LEFT, anchor 21, 17)
      function makeMechaRudolph(mode) {
        const p = new Pix(42, 34);
        const alert = mode === 'alert';
        const kick = mode === 'run1' ? 3 : -2;
        // Rocket hooves / legs
        p.line(15, 22, 11 + kick, 30, 3, C.GB2);
        p.line(29, 22, 33 - kick, 30, 3, C.GB1);
        p.rect(9 + kick, 29, 5, 3, C.GD2);
        p.rect(31 - kick, 29, 5, 3, C.GD2);
        // Armored fuselage + red/gold festive harness
        p.ellipse(23, 18, 13, 7, C.GB3);
        p.ellipse(23, 16, 11, 4, C.GB4);
        p.rect(16, 12, 12, 10, C.RD2);
        p.rect(17, 13, 10, 2, C.GD2);
        p.rect(17, 19, 10, 2, C.GD2);
        // Thruster tail
        p.rect(35, 14, 5, 6, C.MT1);
        p.rect(38, 15, 3, 4, alert ? C.GD3 : C.IC0);
        // Armored head + glowing crimson visor
        p.rect(9, 9, 8, 10, C.GB3);
        p.ellipse(9, 12, 6.5, 4.5, C.GB4);
        p.rect(6, 10, 4, 2, alert ? C.GD3 : C.IC0);
        // Huge gleaming golden-steel battle antlers
        const antC = alert ? C.GD3 : C.GD2;
        p.line(11, 8, 6, 1, 2.2, antC);
        p.line(14, 8, 18, 1, 2.2, antC);
        p.line(7, 4, 2, 4, 2, antC);
        p.line(16, 4, 21, 4, 1.8, antC);
        // Iconic laser Rudolph nose
        p.circle(3, 13, alert ? 3.2 : 2.2, C.RD3);
        p.set(2, 12, C.WH);
        if (alert) p.set(4, 12, C.GD3);
        return p.outline(C.K);
      }
      const r0 = makeMechaRudolph('run0');
      add('mecha_rudolph0', r0, 21, 17);
      add('mecha_rudolph1', makeMechaRudolph('run1'), 21, 17);
      add('mecha_rudolph_alert', makeMechaRudolph('alert'), 21, 17);
      add('mecha_rudolph_flash', makeFlash(r0), 21, 17);

      // FrostSpark projectile (12x12, anchor 6, 6)
      for (let f = 0; f < 2; f++) {
        const p = new Pix(12, 12);
        p.line(6, 1, 6, 11, 2, f ? C.IC0 : C.IC2);
        p.line(1, 6, 11, 6, 2, f ? C.IC0 : C.IC2);
        p.line(3, 3, 9, 9, 1.4, C.WH);
        p.line(9, 3, 3, 9, 1.4, C.WH);
        p.circle(6, 6, 2, C.WH);
        add('frost_spark' + f, p.outline(C.IC3), 6, 6);
      }

      // ChimneyBeam floor telegraph & vertical frost-tinsel beam slice
      for (let f = 0; f < 2; f++) {
        const w = new Pix(24, 12);
        w.rect(2, 6, 20, 5, f ? C.GD2 : C.RD2);
        w.rect(5, 4, 14, 4, f ? C.GD3 : C.IC0);
        w.rect(9, 2, 6, 3, C.WH);
        add('chimney_warn' + f, w.outline(C.K), 12, 12);

        const b = new Pix(18, 32);
        b.rect(2, 0, 14, 32, f ? C.IC2 : C.RD2);
        b.rect(4, 0, 10, 32, f ? C.IC0 : C.GD2);
        b.rect(7, 0, 4, 32, C.WH);
        for (let y = (f * 4); y < 32; y += 8) {
          b.rect(2, y, 14, 2, C.GD3);
        }
        add('chimney_beam' + f, b, 9, 32);
      }
    })();
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
