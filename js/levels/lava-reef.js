// levels/lava-reef.js — "Lava Reef Zone Act 1": subterranean volcanic slopes -> crumbling basalt
// lava basins -> high-speed Loop 1 -> Upper Crystal Gallery vs Lower Magma-River Speedway split ->
// Loop 2 -> Volcanic Launch Shaft -> Upper Volcanic Gauntlet -> Egg Crucible Boss Arena.
(function (G) {
  'use strict';
  const TAU = Math.PI * 2;

  G.buildLavaReefLevel = function () {
    const W = 8320, H = 1536;
    const L = new G.Level({ width: W, height: H, name: 'LAVA REEF ZONE', act: 1 });
    L.id = 'lavareef';
    L.theme = 'lava';
    L.music = 'lava';
    L.bossMusic = 'lava_boss';
    L.snowboardIntro = false;
    L.lavaBgY = 1280;
    L.start = { x: 96, y: 500 };
    L.bounds = { x1: 0, y1: 0, x2: 8000, y2: H };

    // ------------------------------------------------------------ terrain --
    // Zone 1: Entry volcanic basalt slope (x -64..1400).
    L.ground([
      [-64, 528], [220, 528], [440, 624], [620, 672], [760, 704],
      [920, 816], [1080, 912], [1240, 960], [1400, 960],
    ], { kind: 'basalt' });

    // Shallow volcanic lava basin #1 (x 1400..1704): gentle 38-deg exit ramp so players/bots never get trapped.
    L.ground([
      [1400, 960], [1424, 1004], [1648, 1004], [1704, 960],
    ], { kind: 'magma_rock' });

    // Zone 2: Cavern floor, downhill run-up into Loop 1, and Loop 1 floor (y=1152).
    L.ground([
      [1704, 960], [2060, 960], [2188, 1024], [2380, 1024], [2636, 1152], [3520, 1152],
    ], { kind: 'basalt' });

    // Zone 3 (Lower): Magma-river speedway with recessed shallow basin (x 3520..4236).
    L.ground([
      [3520, 1152], [3820, 1152], [3844, 1196], [4184, 1196], [4236, 1152],
    ], { kind: 'magma_rock' });

    // Zone 3 exit -> Zone 4: Loop 2 downhill run-up, Loop 2 floor (y=1280), and launch shaft floor.
    L.ground([
      [4236, 1152], [5050, 1152], [5306, 1280], [6340, 1280],
    ], { kind: 'basalt' });

    // Zone 3 (Upper): Upper Crystal Gallery obsidian slab (one-way landing lip + solid gallery floor).
    L.slab(3580, 960, 164, 24, { kind: 'obsidian' });
    L.poly([[3740, 960], [4760, 960], [4760, 1020], [3740, 1020]], { kind: 'obsidian' });

    // Lower right wall supporting the upper volcanic gauntlet.
    L.block(6340, 1140, 1980, H + 64 - 1140, { kind: 'basalt' });

    // Launch shaft one-way obsidian landing lip (pass-through from below at any speed).
    L.slab(6160, 896, 184, 20, { kind: 'obsidian' });

    // Zone 5 & 6: Upper volcanic gauntlet & Boss Arena obsidian floor (y=896).
    L.poly([[6340, 896], [8320, 896], [8320, 1140], [6340, 1140]], { kind: 'obsidian' });

    // Boss Arena right wall (x=8000) and elevated one-way side basalt/obsidian ledges.
    L.block(8000, 540, 320, 356, { kind: 'rock' });
    L.slab(7696, 838, 48, 12, { kind: 'obsidian' });
    L.slab(7936, 838, 48, 12, { kind: 'obsidian' });

    // Cavern ceilings (rock -> rendered as volcanic lava_rock + jagged basalt stalactites).
    L.ceiling([
      [-64, 240], [280, 260], [560, 360], [880, 480], [1160, 620], [1400, 710], [1600, 720],
    ], -64, { kind: 'rock' });
    L.ceiling([
      [1600, 720], [1900, 704], [2200, 736], [2500, 728], [2800, 740], [3100, 748],
      [3400, 724], [3700, 732], [4100, 716], [4500, 736], [4900, 724], [5200, 732],
    ], -64, { kind: 'rock' });
    L.ceiling([
      [5200, 732], [5420, 724], [5640, 716], [5800, 588], [6100, 576], [6420, 592],
    ], -64, { kind: 'rock' });
    L.ceiling([
      [6420, 592], [6560, 672], [6840, 664], [7120, 676], [7400, 668], [7680, 672], [8000, 672], [8320, 672],
    ], -64, { kind: 'rock' });

    // Loops: floors cleanly meet y=1152 (Loop 1) and y=1280 (Loop 2).
    const loop1 = L.loop(2950, 1056, 96);
    const loop2 = L.loop(5600, 1168, 112);
    L.loop1 = loop1;
    L.loop2 = loop2;

    // Non-colliding volcanic rock buttresses framing both loops.
    for (const [lp, fy] of [[loop1, 1152], [loop2, 1280]]) {
      const { cx, cy, R } = lp;
      L.poly([[cx - R - 90, fy], [cx - R - 90, cy + 50], [cx - R + 12, cy - 36], [cx - R + 12, fy]], { kind: 'rock', collide: false, deco: false });
      L.poly([[cx + R - 12, fy], [cx + R - 12, cy - 36], [cx + R + 90, cy + 50], [cx + R + 90, fy]], { kind: 'rock', collide: false, deco: false });
    }

    // --------------------------------------------------------- decorations --
    const lavaFalls = [
      [340, 290, 34, 330], [1120, 600, 44, 360], [1510, 710, 38, 290],
      [2520, 728, 36, 400], [3980, 720, 42, 460], [4960, 724, 40, 430],
      [6020, 576, 44, 704], [7040, 672, 34, 224], [7756, 672, 28, 224], [7896, 672, 28, 224],
    ];
    for (const [fx, fy, fw, fh] of lavaFalls) L.decorate('lava_fall', fx, fy, { w: fw, h: fh });

    const crystals = [
      [180, 528], [1340, 960], [1860, 960], [2280, 1024], [2720, 1152], [3260, 1152],
      [3680, 960], [4060, 960], [4420, 960], [4640, 960], [4460, 1152], [4960, 1152],
      [5880, 1280], [6580, 896], [7100, 896], [7540, 896], [7710, 896], [7970, 896],
    ];
    for (const c of crystals) {
      L.decorate('lava_crystal', c[0], c[1], { size: 10 + Math.round(G.hash(c[0], c[1]) * 10) });
    }

    // ------------------------------------------------------------ objects --
    const ring = (x, y) => L.spawn('ring', Math.round(x), Math.round(y));
    const row = (x, y, n, dx) => { dx = dx || 24; for (let i = 0; i < n; i++) ring(x + i * dx, y); };
    const col = (x, y, n, dy) => { dy = dy || 24; for (let i = 0; i < n; i++) ring(x, y + i * dy); };
    const arcRings = (cx, cy, r, a0, a1, n) => {
      for (let i = 0; i < n; i++) {
        const a = a0 + (a1 - a0) * i / (n - 1);
        ring(cx + r * Math.cos(a), cy + r * Math.sin(a));
      }
    };
    const circleRings = (cx, cy, r, n) => {
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU - Math.PI / 2;
        ring(cx + r * Math.cos(a), cy + r * Math.sin(a));
      }
    };

    // Zone 1: Volcanic descent rings, monitors, crumbling bridge over lava pool #1, badniks.
    for (let i = 0; i < 4; i++) {
      const rx = 240 + i * 24;
      ring(rx, 528 + (rx - 220) * (96 / 220) - 16);
    }
    arcRings(540, 620, 56, Math.PI * 1.15, Math.PI * 1.85, 5);
    for (let i = 0; i < 6; i++) {
      const rx = 800 + i * 44;
      const ry = rx <= 920 ? 704 + (rx - 760) * 0.7 : 816 + (rx - 920) * 0.6;
      ring(rx, ry - 16);
    }
    for (let i = 0; i < 3; i++) {
      const rx = 1220 + i * 24;
      const ry = rx < 1240 ? 912 + (rx - 1080) * 0.3 : 960;
      ring(rx, ry - 16);
    }
    L.spawn('monitor', 1310, 960, { item: 'ring' });

    // Shallow lava pool #1 (contiguous seamless segments) + crumbling basalt slabs at y=960.
    L.spawn('lavapool', 1424, 980, { w: 80, h: 28 });
    L.spawn('lavapool', 1504, 980, { w: 80, h: 28 });
    L.spawn('lavapool', 1584, 980, { w: 80, h: 28 });
    L.spawn('crumbleblock', 1404, 960, { w: 64, h: 16 });
    L.spawn('crumbleblock', 1480, 960, { w: 64, h: 16 });
    L.spawn('crumbleblock', 1556, 960, { w: 64, h: 16 });
    L.spawn('crumbleblock', 1632, 960, { w: 68, h: 16 });
    row(1456, 944, 6, 36);

    L.spawn('cindermister', 1750, 960, { period: 170, offset: 0 });
    L.spawn('monitor', 1820, 960, { item: 'shield' });
    L.spawn('pyrexon', 1930, 960, { dir: -1 });

    // Zone 2: Checkpoint 1, magmaworm, speed shoes monitor, downhill run-up & Loop 1.
    L.spawn('checkpoint', 2040, 960);
    L.spawn('magmaworm', 2240, 1024, { dir: -1, ampY: 72, period: 150, offset: 0 });
    L.spawn('monitor', 2320, 1024, { item: 'shoes' });
    for (let i = 0; i < 5; i++) {
      const rx = 2410 + i * 44;
      ring(rx, 1024 + (rx - 2380) * 0.5 - 16);
    }
    circleRings(2950, 1056, 78, 8);
    row(3140, 1136, 5);
    L.spawn('magmaworm', 3320, 1152, { dir: -1, ampY: 72, period: 150, offset: 40 });
    L.spawn('lavageyser', 3430, 1152, { height: 76, period: 180, offset: 0 });

    // Zone 3: Split — yellow spring up to Upper Crystal Gallery OR continue on Lower Magma-River Speedway.
    L.spawn('spring', 3560, 1152, { dir: 'up', color: 'yellow' });

    // Upper Crystal Gallery (y=960, obsidian slab).
    L.spawn('monitor', 3640, 960, { item: 'shoes' });
    row(3720, 944, 6);
    L.spawn('pyrexon', 3980, 960, { dir: -1 });
    arcRings(4160, 928, 52, Math.PI * 1.15, Math.PI * 1.85, 5);
    row(4320, 944, 5);
    L.spawn('pyrexon', 4500, 960, { dir: -1 });
    L.spawn('monitor', 4680, 960, { item: '1up' });

    // Lower Magma-River Speedway (y=1152, basalt + magma_rock basin).
    L.spawn('cindermister', 3740, 1152, { period: 170, offset: 50 });
    L.spawn('lavapool', 3844, 1176, { w: 88, h: 24 });
    L.spawn('lavapool', 3932, 1176, { w: 88, h: 24 });
    L.spawn('lavapool', 4020, 1176, { w: 88, h: 24 });
    L.spawn('lavapool', 4108, 1176, { w: 88, h: 24 });
    L.spawn('crumbleblock', 3824, 1152, { w: 72, h: 16 });
    L.spawn('crumbleblock', 3908, 1152, { w: 72, h: 16 });
    L.spawn('crumbleblock', 3992, 1152, { w: 72, h: 16 });
    L.spawn('crumbleblock', 4076, 1152, { w: 72, h: 16 });
    L.spawn('crumbleblock', 4160, 1152, { w: 76, h: 16 });
    row(3870, 1136, 6, 48);
    L.spawn('lavageyser', 4340, 1152, { height: 76, period: 180, offset: 60 });
    row(4390, 1136, 4);
    L.spawn('magmaworm', 4540, 1152, { dir: -1, ampY: 72, period: 150, offset: 20 });
    L.spawn('monitor', 4680, 1152, { item: 'ring' });

    // Rejoin & Loop 2 run-up (x 4760..5820).
    L.spawn('cindermister', 4880, 1152, { period: 170, offset: 90 });
    for (let i = 0; i < 5; i++) {
      const rx = 5080 + i * 44;
      ring(rx, 1152 + (rx - 5050) * 0.5 - 16);
    }
    circleRings(5600, 1168, 94, 10);

    // Zone 4: Checkpoint 2 & Volcanic Launch Shaft (y=1280 -> y=896).
    L.spawn('checkpoint', 5820, 1280);
    L.spawn('spring', 5920, 1280, { dir: 'up', color: 'red' });
    col(5920, 960, 4);
    row(6020, 860, 4);
    L.spawn('platform', 6090, 1088, { w: 64, amp: 180, period: 260, axis: 'y' });
    row(6000, 1264, 3);
    L.spawn('monitor', 6190, 1280, { item: 'shield' });
    L.spawn('spring', 6280, 1280, { dir: 'up', color: 'red' });

    // Zone 5: Upper Volcanic Gauntlet (x 6400..7680, y=896).
    L.spawn('checkpoint', 6440, 896);
    row(6500, 880, 5);
    L.spawn('lavageyser', 6660, 896, { height: 84, period: 180, offset: 0 });
    L.spawn('cindermister', 6820, 896, { period: 170, offset: 85 });
    L.spawn('monitor', 6930, 896, { item: 'shield' });
    row(6990, 880, 5);
    L.spawn('magmaworm', 7160, 896, { dir: -1, ampY: 72, period: 150, offset: 60 });
    L.spawn('lavageyser', 7300, 896, { height: 84, period: 180, offset: 90 });
    L.spawn('pyrexon', 7420, 896, { dir: -1 });
    row(7480, 880, 5);
    L.spawn('monitor', 7610, 896, { item: 'ring' });

    // Zone 6: Egg Crucible Boss Arena (x 7680..8000, y=896, ceiling y=672).
    L.spawn('bosstrigger', 7680, 896, {
      x1: 7680, x2: 8000, floorY: 896, ceilY: 672, bossType: 'egg_crucible', lavaY: 912,
    });

    L.finalize();
    return L;
  };

  // =========================================================================
  // Lava Reef Zone Act 2: deep ash-choked obsidian volcanic ruins, pullable
  // light switches & haunted darkness sections, 2 obsidian loops, upper/lower
  // split routes, volcanic hazards & badniks, and 12-HP EggCaldera boss arena.
  // =========================================================================
  G.buildLavaReefAct2Level = function () {
    const W = 8640, H = 1536;
    const L = new G.Level({ width: W, height: H, name: 'LAVA REEF ZONE', act: 2 });
    L.id = 'lavareef2';
    L.theme = 'lava';
    L.act2 = true;
    L.music = 'lavareef2';
    L.bossMusic = 'lava_boss2';
    L.snowboardIntro = false;
    L.darkMechanic = true;
    L.darkStartX = 1100;
    L.lightDuration = 780;
    L.lavaBgY = 1320;
    L.start = { x: 96, y: 500 };
    L.bounds = { x1: 0, y1: 0, x2: 8320, y2: H };

    // ------------------------------------------------------------ terrain --
    // Zone 1: Entry ash-choked obsidian ruins descent (x -64..1520).
    L.ground([
      [-64, 528], [260, 528], [460, 608], [640, 656], [820, 752],
      [1000, 848], [1160, 928], [1520, 928],
    ], { kind: 'obsidian' });

    // Shallow lava basin #1 (x 1520..1880): gentle 36-deg exit ramp so players/bots never get trapped.
    L.ground([
      [1520, 928], [1548, 972], [1820, 972], [1880, 928],
    ], { kind: 'magma_rock' });

    // Zone 2: Obsidian ruins floor, downhill run-up into Loop 1, and Loop 1 flat floor (y=1136).
    L.ground([
      [1880, 928], [2280, 928], [2440, 1008], [2620, 1008], [2876, 1136], [3720, 1136],
    ], { kind: 'basalt' });

    // Zone 3 (Lower): Haunted magma catacombs with recessed shallow basin #2 (x 3720..4524, 38-deg exit).
    L.ground([
      [3720, 1136], [4060, 1136], [4088, 1180], [4468, 1180], [4524, 1136],
    ], { kind: 'magma_rock' });

    // Zone 3 exit -> Zone 4: Loop 2 downhill run-up, Loop 2 flat floor (y=1280), and launch shaft floor.
    L.ground([
      [4524, 1136], [5220, 1136], [5508, 1280], [6580, 1280],
    ], { kind: 'basalt' });

    // Zone 3 (Upper): Ancient Obsidian Temple Gallery (one-way landing lip + solid obsidian gallery).
    L.slab(3760, 944, 180, 22, { kind: 'obsidian' });
    L.poly([[3936, 944], [5000, 944], [5000, 1004], [3936, 1004]], { kind: 'obsidian' });

    // Lower right wall supporting the upper volcanic gauntlet.
    L.block(6580, 1140, 2060, H + 64 - 1140, { kind: 'basalt' });

    // Launch shaft one-way obsidian landing lip (pass-through from below at any speed).
    L.slab(6400, 896, 184, 20, { kind: 'obsidian' });

    // Zone 5 & 6: Upper haunted obsidian gauntlet (with shallow magma trench #3, 32-deg exit) & Boss Arena floor (y=896).
    L.poly([
      [6580, 896], [7040, 896], [7064, 934], [7200, 934], [7260, 896],
      [8640, 896], [8640, 1140], [6580, 1140],
    ], { kind: 'obsidian' });

    // Boss Arena right wall (x=8320) and 2 elevated one-way obsidian side ledges (for dodging floor surges).
    L.block(8320, 540, 320, 356, { kind: 'rock' });
    L.slab(8020, 838, 56, 12, { kind: 'obsidian' });
    L.slab(8244, 838, 56, 12, { kind: 'obsidian' });

    // Cavern ceilings (aligned cleanly with all lightswitch ceilY anchor points).
    L.ceiling([
      [-64, 240], [280, 260], [560, 360], [880, 480], [1160, 620], [1280, 668], [1560, 704], [1760, 712],
    ], -64, { kind: 'rock' });
    L.ceiling([
      [1760, 712], [2160, 708], [2520, 716], [2880, 712], [3200, 720],
      [3560, 704], [3880, 700], [4300, 696], [4720, 704], [5120, 712], [5480, 716],
    ], -64, { kind: 'rock' });
    L.ceiling([
      [5480, 716], [5840, 712], [6040, 580], [6360, 576], [6660, 588],
    ], -64, { kind: 'rock' });
    L.ceiling([
      [6660, 588], [6800, 668], [7320, 668], [7680, 668], [8000, 672], [8320, 672], [8640, 672],
    ], -64, { kind: 'rock' });

    // Obsidian Loops: floors cleanly meet y=1136 (Loop 1, r=96) and y=1280 (Loop 2, r=112).
    const loop1 = L.loop(3180, 1040, 96);
    const loop2 = L.loop(5840, 1168, 112);
    L.loop1 = loop1;
    L.loop2 = loop2;

    // Non-colliding obsidian ruin buttresses framing both loops.
    for (const [lp, fy] of [[loop1, 1136], [loop2, 1280]]) {
      const { cx, cy, R } = lp;
      L.poly([[cx - R - 90, fy], [cx - R - 90, cy + 50], [cx - R + 12, cy - 36], [cx - R + 12, fy]], { kind: 'obsidian', collide: false, deco: false });
      L.poly([[cx + R - 12, fy], [cx + R - 12, cy - 36], [cx + R + 90, cy + 50], [cx + R + 90, fy]], { kind: 'obsidian', collide: false, deco: false });
    }

    // --------------------------------------------------------- decorations --
    const lavaFalls = [
      [360, 296, 36, 312], [1080, 580, 42, 348], [1660, 708, 40, 264],
      [2740, 712, 38, 410], [4260, 696, 44, 480], [5180, 712, 42, 424],
      [6260, 576, 44, 704], [7120, 668, 36, 266], [8080, 672, 28, 224], [8212, 672, 28, 224],
    ];
    for (const [fx, fy, fw, fh] of lavaFalls) L.decorate('lava_fall', fx, fy, { w: fw, h: fh });

    const crystals = [
      [200, 528], [1220, 928], [1480, 928], [1920, 928], [2340, 958], [2940, 1136], [3440, 1136],
      [3820, 944], [4120, 944], [4520, 944], [4860, 944], [4580, 1136], [5060, 1136],
      [6020, 1280], [6700, 896], [7010, 896], [7360, 896], [7820, 896], [8032, 896], [8288, 896],
    ];
    for (const c of crystals) {
      L.decorate('lava_crystal', c[0], c[1], { size: 11 + Math.round(G.hash(c[0], c[1]) * 11) });
    }

    // ------------------------------------------------------------ objects --
    const ring = (x, y) => L.spawn('ring', Math.round(x), Math.round(y));
    const row = (x, y, n, dx) => { dx = dx || 24; for (let i = 0; i < n; i++) ring(x + i * dx, y); };
    const col = (x, y, n, dy) => { dy = dy || 24; for (let i = 0; i < n; i++) ring(x, y + i * dy); };
    const arcRings = (cx, cy, r, a0, a1, n) => {
      for (let i = 0; i < n; i++) {
        const a = a0 + (a1 - a0) * i / (n - 1);
        ring(cx + r * Math.cos(a), cy + r * Math.sin(a));
      }
    };
    const circleRings = (cx, cy, r, n) => {
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU - Math.PI / 2;
        ring(cx + r * Math.cos(a), cy + r * Math.sin(a));
      }
    };

    // Zone 1: Obsidian descent rings, LightSwitch #1 (entering darkness), monitors, lava basin #1.
    for (let i = 0; i < 4; i++) {
      const rx = 250 + i * 24;
      const ry = rx <= 260 ? 528 : 528 + (rx - 260) * 0.4;
      ring(rx, ry - 16);
    }
    arcRings(550, 610, 56, Math.PI * 1.15, Math.PI * 1.85, 5);
    for (let i = 0; i < 6; i++) {
      const rx = 840 + i * 48;
      const ry = rx <= 1000 ? 752 + (rx - 820) * (96 / 180) : 848 + (rx - 1000) * (80 / 160);
      ring(rx, ry - 16);
    }
    row(1190, 912, 3);
    L.spawn('lightswitch', 1280, 928 - 36, { ceilY: 668, duration: 780 });
    L.spawn('monitor', 1360, 928, { item: 'ring' });
    L.spawn('pyrexon', 1460, 928, { dir: -1 });

    // Shallow lava basin #1 (x 1548..1820) + crumbling basalt bridge at y=928.
    L.spawn('lavapool', 1548, 950, { w: 92, h: 28 });
    L.spawn('lavapool', 1640, 950, { w: 92, h: 28 });
    L.spawn('lavapool', 1732, 950, { w: 88, h: 28 });
    L.spawn('crumbleblock', 1524, 928, { w: 68, h: 16 });
    L.spawn('crumbleblock', 1596, 928, { w: 68, h: 16 });
    L.spawn('crumbleblock', 1668, 928, { w: 68, h: 16 });
    L.spawn('crumbleblock', 1740, 928, { w: 68, h: 16 });
    L.spawn('crumbleblock', 1812, 928, { w: 68, h: 16 });
    row(1570, 912, 6, 44);

    L.spawn('cindermister', 1960, 928, { period: 160, offset: 0 });
    L.spawn('monitor', 2050, 928, { item: 'shield' });
    L.spawn('pyrexon', 2160, 928, { dir: -1 });

    // Zone 2: Checkpoint #1, LightSwitch #2, speed shoes, downhill run-up & Obsidian Loop 1.
    L.spawn('checkpoint', 2240, 928);
    L.spawn('lightswitch', 2520, 1008 - 36, { ceilY: 716, duration: 780 });
    L.spawn('monitor', 2590, 1008, { item: 'shoes' });
    for (let i = 0; i < 5; i++) {
      const rx = 2650 + i * 46;
      ring(rx, 1008 + (rx - 2620) * 0.5 - 16);
    }
    circleRings(3180, 1040, 78, 8);
    row(3360, 1120, 5);
    L.spawn('magmaworm', 3500, 1136, { dir: -1, ampY: 72, period: 145, offset: 30 });
    L.spawn('lavageyser', 3620, 1136, { height: 80, period: 170, offset: 0 });

    // Zone 3: Split — yellow spring up to Upper Obsidian Temple Gallery OR Lower Haunted Magma Catacombs.
    L.spawn('spring', 3740, 1136, { dir: 'up', color: 'yellow' });

    // Upper Ancient Obsidian Temple Gallery (y=944).
    L.spawn('monitor', 3820, 944, { item: 'ring' });
    L.spawn('lightswitch', 3880, 944 - 36, { ceilY: 700, duration: 780 });
    row(3960, 928, 6);
    L.spawn('pyrexon', 4180, 944, { dir: -1 });
    L.spawn('lavageyser', 4340, 944, { height: 70, period: 175, offset: 40 });
    arcRings(4480, 912, 52, Math.PI * 1.15, Math.PI * 1.85, 5);
    L.spawn('cindermister', 4620, 944, { period: 160, offset: 60 });
    L.spawn('pyrexon', 4780, 944, { dir: -1 });
    L.spawn('monitor', 4920, 944, { item: '1up' });

    // Lower Haunted Magma Catacombs (y=1136, with recessed shallow lava basin #2 & staggered geysers).
    L.spawn('cindermister', 3840, 1136, { period: 165, offset: 45 });
    L.spawn('lightswitch', 3980, 1136 - 36, { ceilY: 1004, duration: 780 });
    L.spawn('lavapool', 4088, 1158, { w: 95, h: 26 });
    L.spawn('lavapool', 4183, 1158, { w: 95, h: 26 });
    L.spawn('lavapool', 4278, 1158, { w: 95, h: 26 });
    L.spawn('lavapool', 4373, 1158, { w: 95, h: 26 });
    L.spawn('crumbleblock', 4064, 1136, { w: 80, h: 16 });
    L.spawn('crumbleblock', 4152, 1136, { w: 80, h: 16 });
    L.spawn('crumbleblock', 4240, 1136, { w: 80, h: 16 });
    L.spawn('crumbleblock', 4328, 1136, { w: 80, h: 16 });
    L.spawn('crumbleblock', 4416, 1136, { w: 84, h: 16 });
    row(4110, 1120, 6, 56);
    L.spawn('lavageyser', 4620, 1136, { height: 80, period: 170, offset: 0 });
    row(4670, 1120, 3);
    L.spawn('lavageyser', 4760, 1136, { height: 80, period: 170, offset: 85 });
    L.spawn('magmaworm', 4900, 1136, { dir: -1, ampY: 72, period: 145, offset: 20 });
    L.spawn('monitor', 5020, 1136, { item: 'shield' });

    // Rejoin, LightSwitch #4 & Obsidian Loop 2 downhill run-up (x 5050..6020).
    L.spawn('lightswitch', 5120, 1136 - 36, { ceilY: 712, duration: 780 });
    for (let i = 0; i < 5; i++) {
      const rx = 5260 + i * 50;
      ring(rx, 1136 + (rx - 5220) * 0.5 - 16);
    }
    circleRings(5840, 1168, 94, 10);

    // Zone 4: Checkpoint #2, LightSwitch #5 & Volcanic Ascent Shaft (y=1280 -> y=896).
    L.spawn('checkpoint', 6040, 1280);
    L.spawn('lightswitch', 6120, 1280 - 36, { ceilY: 580, duration: 780 });
    L.spawn('spring', 6180, 1280, { dir: 'up', color: 'red' });
    col(6180, 960, 4);
    row(6280, 860, 4);
    L.spawn('platform', 6340, 1088, { w: 64, amp: 180, period: 260, axis: 'y' });
    row(6240, 1264, 3);
    L.spawn('monitor', 6430, 1280, { item: 'shield' });
    L.spawn('spring', 6520, 1280, { dir: 'up', color: 'red' });

    // Zone 5: Upper Haunted Obsidian Ruin Gauntlet (x 6600..8000, y=896).
    L.spawn('checkpoint', 6660, 896);
    row(6720, 880, 5);
    L.spawn('lavageyser', 6880, 896, { height: 84, period: 170, offset: 0 });
    L.spawn('cindermister', 6980, 896, { period: 160, offset: 40 });

    // Shallow magma trench #3 (x 7064..7200) + crumbling basalt slabs at y=896.
    L.spawn('lavapool', 7064, 916, { w: 68, h: 22 });
    L.spawn('lavapool', 7132, 916, { w: 68, h: 22 });
    L.spawn('crumbleblock', 7044, 896, { w: 72, h: 16 });
    L.spawn('crumbleblock', 7116, 896, { w: 72, h: 16 });
    L.spawn('crumbleblock', 7188, 896, { w: 72, h: 16 });
    row(7076, 880, 5, 36);

    L.spawn('lightswitch', 7320, 896 - 36, { ceilY: 668, duration: 780 });
    L.spawn('monitor', 7400, 896, { item: 'shield' });
    L.spawn('magmaworm', 7520, 896, { dir: -1, ampY: 72, period: 145, offset: 20 });
    L.spawn('lavageyser', 7660, 896, { height: 84, period: 170, offset: 85 });
    L.spawn('pyrexon', 7780, 896, { dir: -1 });
    row(7830, 880, 5);
    L.spawn('monitor', 7950, 896, { item: 'ring' });

    // Zone 6: EggCaldera Boss Arena (x 8000..8320, y=896, ceiling y=672).
    // Reachable center lightswitch (clear of Capsule drop points x1+96=8096 and x2-96=8224).
    L.spawn('lightswitch', 8160, 896 - 36, { ceilY: 672, duration: 780 });
    L.spawn('bosstrigger', 8000, 896, {
      x1: 8000, x2: 8320, floorY: 896, ceilY: 672, bossType: 'egg_caldera', lavaY: 912,
    });

    L.finalize();
    return L;
  };

  G.LevelList = G.LevelList || [];
  G.registerLevel = G.registerLevel || function (fn) {
    if (G.LevelList.indexOf(fn) < 0) G.LevelList.push(fn);
  };
  G.registerLevel(G.buildLavaReefLevel);
  G.registerLevel(G.buildLavaReefAct2Level);
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
