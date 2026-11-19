// levels/ice-cap.js — "Ice Cap Zone Act 1": snowboard run -> ice caves -> two loops ->
// upper/lower split -> launch shaft -> frozen corridor -> boss arena.
(function (G) {
  'use strict';
  const TAU = Math.PI * 2;

  G.buildIceCapLevel = function () {
    const W = 7680, H = 1536;
    const L = new G.Level({ width: W, height: H, name: 'ICE CAP ZONE', act: 1 });
    L.id = 'icecap';
    L.theme = 'ice';
    L.music = 'level';
    L.bossMusic = 'boss';
    L.snowboardIntro = true;
    const arc = G.arcPts;
    L.start = { x: 96, y: 300 };
    L.bounds = { x1: 0, y1: 0, x2: 7360, y2: H };

    // ------------------------------------------------------------ terrain --
    // Outdoor snowboard slope (open sky).
    L.ground([[-64, 320], [160, 320], [420, 480], [560, 540], [680, 560], [800, 660], [960, 780],
              [1120, 920], [1280, 1000], [1400, 1024]], { kind: 'snow' });
    // Cave floor A: entry corridor, bump, downhill run-up into loop 1, loop 1 floor.
    const bump = arc(2150, 1096, 120, Math.PI + Math.asin(0.6), TAU - Math.asin(0.6), 14);
    L.ground([[1400, 1024], [2054, 1024]].concat(bump, [[2246, 1024], [2700, 1024], [2956, 1152], [3700, 1152]]), { kind: 'ice' });
    // Cave floor B: lower corridor, run-up into loop 2, loop 2 floor, launch shaft floor.
    L.ground([[3700, 1152], [4900, 1152], [5156, 1280], [6300, 1280]], { kind: 'ice' });
    // Lower right mass (wall at x=6300 under the upper slab).
    L.block(6300, 1100, 1380, H + 64 - 1100, { kind: 'ice' });
    // Upper path slab over the lower corridor.
    L.poly([[3760, 960], [4500, 960], [4500, 1056], [3760, 1056]], { kind: 'ice' });
    // Upper frozen corridor slab + boss arena floor.
    L.poly([[5940, 768], [7680, 768], [7680, 1100], [5940, 1100]], { kind: 'ice' });
    L.block(7360, 448, 320, 320, { kind: 'rock' });          // arena right wall
    // Ceilings.
    L.ceiling([[1760, 824], [1900, 840], [2000, 812], [2200, 844], [2400, 808], [2600, 836], [2700, 824]], -64, { kind: 'rock' });
    L.ceiling([[2700, 824], [2800, 760], [3100, 772], [3400, 752], [3800, 768], [4200, 748], [4600, 772], [5000, 752], [5300, 768], [5600, 760]], -64, { kind: 'rock' });
    L.ceiling([[5600, 544], [5900, 556], [6200, 536], [6500, 552], [6800, 532], [7040, 548], [7360, 544]], -64, { kind: 'rock' });
    // Decorative (non-colliding) cliff face around the cave mouth.
    L.poly([[1560, -64], [1760, -64], [1760, 824], [1716, 850], [1680, 760], [1640, 600], [1600, 400], [1580, 200]], { kind: 'rock', collide: false, deco: false });
    // Loops (inner radius: running path).
    const loop1 = L.loop(3250, 1056, 96);
    const loop2 = L.loop(5400, 1168, 112);
    L.loop1 = loop1; L.loop2 = loop2;
    // Non-colliding rock buttresses so the loops look carved into the cave wall.
    for (const [lp, fy] of [[loop1, 1152], [loop2, 1280]]) {
      const { cx, cy, R } = lp;
      L.poly([[cx - R - 90, fy], [cx - R - 90, cy + 50], [cx - R + 12, cy - 36], [cx - R + 12, fy]], { kind: 'rock', collide: false, deco: false });
      L.poly([[cx + R - 12, fy], [cx + R - 12, cy - 36], [cx + R + 90, cy + 50], [cx + R + 90, fy]], { kind: 'rock', collide: false, deco: false });
    }
    // Decorative little ice steps / crystals.
    const crystals = [[1850, 1024], [2450, 1024], [2880, 1114], [3600, 1152], [4150, 960], [4650, 1152], [5700, 1280], [6100, 768], [6950, 768], [4780, 1152]];
    for (const c of crystals) L.decorate('crystal', c[0], c[1], { size: 10 + Math.round(G.hash(c[0], c[1]) * 10) });

    // ------------------------------------------------------------ objects --
    const ring = (x, y) => L.spawn('ring', Math.round(x), Math.round(y));
    const row = (x, y, n, dx) => { dx = dx || 24; for (let i = 0; i < n; i++) ring(x + i * dx, y); };
    const col = (x, y, n, dy) => { dy = dy || 24; for (let i = 0; i < n; i++) ring(x, y + i * dy); };
    const arcRings = (cx, cy, r, a0, a1, n) => { for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / (n - 1); ring(cx + r * Math.cos(a), cy + r * Math.sin(a)); } };
    const circleRings = (cx, cy, r, n) => { for (let i = 0; i < n; i++) { const a = i / n * TAU - Math.PI / 2; ring(cx + r * Math.cos(a), cy + r * Math.sin(a)); } };

    // Snowboard run: rings floating over the jumps.
    arcRings(700, 470, 60, Math.PI * 1.15, Math.PI * 1.85, 5);
    arcRings(1150, 830, 60, Math.PI * 1.15, Math.PI * 1.85, 5);
    row(1480, 992, 4);
    L.spawn('icewall', 1700, 1024);
    // Cave entry.
    row(1800, 992, 5);
    L.spawn('icicle', 1900, 838);
    L.spawn('checkpoint', 1990, 1024);
    L.spawn('monitor', 2150, 976, { item: 'ring' });
    arcRings(2150, 1000, 90, Math.PI * 1.2, Math.PI * 1.8, 6);
    L.spawn('icicle', 2300, 843);
    L.spawn('penguinator', 2520, 1024, { dir: -1 });
    row(2560, 992, 4);
    L.spawn('icicle', 2600, 836);
    // Run-up & loop 1.
    L.spawn('monitor', 2920, 1024, { item: 'shoes' });
    L.spawn('monitor', 3800, 960, { item: 'shoes' });
    circleRings(3250, 1056, 72, 8);
    row(3420, 1120, 5);
    L.spawn('penguinator', 3560, 1152, { dir: -1 });
    // Split: yellow spring up to the slab or continue below.
    L.spawn('spring', 3722, 1152, { dir: 'up', color: 'yellow' });
    // Lower corridor.
    L.spawn('penguinator', 4000, 1152, { dir: -1 });
    L.spawn('spikes', 4208, 1152);
    row(4270, 1120, 5);
    L.spawn('monitor', 4440, 1152, { item: 'ring' });
    // Upper slab.
    row(3880, 928, 6);
    L.spawn('starpointer', 4040, 755);
    L.spawn('starpointer', 4340, 760);
    row(4160, 928, 6);
    L.spawn('monitor', 4460, 960, { item: '1up' });
    // Drop, run-up & loop 2.
    L.spawn('penguinator', 4760, 1152, { dir: -1 });
    row(4600, 1120, 4);
    for (let i = 0; i < 5; i++) ring(4940 + i * 40, 1152 + (4940 + i * 40 - 4900) * 0.5 - 36);
    circleRings(5400, 1168, 86, 10);
    L.spawn('checkpoint', 5590, 1280);
    L.spawn('platform', 5840, 1040, { w: 64, amp: 190, period: 300, axis: 'y' });
    L.spawn('spring', 5660, 1280, { dir: 'up', color: 'red' });
    col(5660, 960, 4);
    row(5740, 880, 4);
    // Alcove under the slab.
    row(6000, 1248, 4);
    L.spawn('monitor', 6150, 1280, { item: 'shield' });
    L.spawn('penguinator', 6220, 1280, { dir: -1 });
    // Upper frozen corridor.
    L.spawn('checkpoint', 6060, 768);
    row(6120, 736, 5);
    L.spawn('icicle', 6230, 537);
    L.spawn('spikes', 6304, 768);
    L.spawn('starpointer', 6420, 547);
    row(6400, 720, 4);
    L.spawn('penguinator', 6620, 768, { dir: -1 });
    L.spawn('icicle', 6720, 536);
    L.spawn('starpointer', 6830, 534);
    row(6700, 736, 6);
    L.spawn('monitor', 6960, 768, { item: 'ring' });
    // Boss.
    L.spawn('bosstrigger', 7040, 768, { x1: 7040, x2: 7360, floorY: 768, ceilY: 548 });
    L.finalize();
    return L;
  };

  // "Ice Cap Zone Act 2": stormy night blizzard ridge -> dark crystal cavern mouth ->
  // pullable light switches & ghost haunting zones -> Loop 1 -> Upper Crystal Gallery /
  // Lower Frozen Chasm split -> Loop 2 -> Cryo Launch Shaft -> Glacial Gauntlet ->
  // 12-HP EggGlacier Boss Arena.
  G.buildIceCapAct2Level = function () {
    const W = 8320, H = 1536;
    const L = new G.Level({ width: W, height: H, name: 'ICE CAP ZONE', act: 2 });
    L.id = 'icecap2';
    L.theme = 'ice';
    L.night = true;
    L.blizzard = true;
    L.music = 'icecap2';
    L.bossMusic = 'boss2';
    L.snowboardIntro = false;
    L.darkMechanic = true;
    L.darkStartX = 1400;
    L.lightDuration = 780;
    L.caveMouthX = 1400;
    const arc = G.arcPts;
    L.start = { x: 96, y: 460 };
    L.bounds = { x1: 0, y1: 0, x2: 8000, y2: H };

    // ------------------------------------------------------------ terrain --
    // Zone 1: Stormy night blizzard outdoor mountain ridge (open sky, x -64..1400).
    L.ground([
      [-64, 480], [220, 480], [420, 560], [580, 592], [720, 624],
      [880, 744], [1040, 848], [1200, 960], [1300, 1024], [1400, 1024],
    ], { kind: 'snow' });

    // Zone 2: Dark crystal cavern floor, smooth ice arch bump, downhill run-up & Loop 1 floor (y=1152).
    const bump = arc(2020, 1096, 120, Math.PI + Math.asin(0.6), TAU - Math.asin(0.6), 14);
    L.ground([[1400, 1024], [1924, 1024]].concat(bump, [
      [2116, 1024], [2620, 1024], [2876, 1152], [3640, 1152],
    ]), { kind: 'ice' });

    // Zone 3 (Lower) & Zone 4: Frozen chasm corridor, downhill run-up & Loop 2 floor (y=1280), launch shaft floor.
    L.ground([
      [3640, 1152], [5000, 1152], [5256, 1280], [6340, 1280],
    ], { kind: 'ice' });

    // Zone 3 (Upper): Upper Crystal Gallery slab (one-way landing lip + solid ice floor at y=960).
    L.slab(3720, 960, 140, 24, { kind: 'ice' });
    L.poly([[3860, 960], [4720, 960], [4720, 1040], [3860, 1040]], { kind: 'ice' });

    // Lower right glacial wall under the upper corridor.
    L.block(6340, 1120, 1980, H + 64 - 1120, { kind: 'ice' });

    // Cryo Launch Shaft one-way landing lip (pass-through from below at any speed).
    L.slab(6160, 832, 184, 20, { kind: 'ice' });

    // Zone 5 & 6: Upper glacial gauntlet + EggGlacier boss arena floor (y=832).
    L.poly([[6340, 832], [8320, 832], [8320, 1120], [6340, 1120]], { kind: 'ice' });
    L.block(8000, 480, 320, 352, { kind: 'rock' }); // boss arena right wall

    // Cavern ceilings.
    L.ceiling([
      [1560, 816], [1760, 832], [1980, 804], [2200, 836], [2440, 804], [2680, 824],
    ], -64, { kind: 'rock' });
    L.ceiling([
      [2680, 824], [2800, 760], [3120, 768], [3440, 752], [3800, 764],
      [4200, 748], [4600, 768], [5000, 752], [5340, 764], [5740, 756],
    ], -64, { kind: 'rock' });
    L.ceiling([
      [5740, 756], [5840, 560], [6120, 548], [6420, 560],
    ], -64, { kind: 'rock' });
    L.ceiling([
      [6420, 560], [6560, 608], [6840, 596], [7120, 612], [7400, 600],
      [7680, 608], [8000, 608], [8320, 608],
    ], -64, { kind: 'rock' });

    // Decorative (non-colliding) rocky cliff overhang framing the cave mouth at x=1400.
    L.poly([
      [1360, -64], [1560, -64], [1560, 816], [1512, 844],
      [1472, 740], [1432, 580], [1396, 380], [1376, 180],
    ], { kind: 'rock', collide: false, deco: false });

    // Loops: floors meet y=1152 (Loop 1, r=96) and y=1280 (Loop 2, r=112).
    const loop1 = L.loop(3180, 1056, 96);
    const loop2 = L.loop(5560, 1168, 112);
    L.loop1 = loop1;
    L.loop2 = loop2;

    // Non-colliding rock buttresses framing both loops.
    for (const [lp, fy] of [[loop1, 1152], [loop2, 1280]]) {
      const { cx, cy, R } = lp;
      L.poly([[cx - R - 90, fy], [cx - R - 90, cy + 50], [cx - R + 12, cy - 36], [cx - R + 12, fy]], { kind: 'rock', collide: false, deco: false });
      L.poly([[cx + R - 12, fy], [cx + R - 12, cy - 36], [cx + R + 90, cy + 50], [cx + R + 90, fy]], { kind: 'rock', collide: false, deco: false });
    }

    // Decorative nocturnal ice crystal clusters across the caverns and arena.
    const crystals = [
      [1480, 1024], [1740, 1024], [2320, 1024], [2820, 1124], [3520, 1152],
      [3960, 960], [4480, 960], [4560, 1152], [4920, 1152], [5840, 1280],
      [6480, 832], [6960, 832], [7520, 832], [7706, 832], [7974, 832],
    ];
    for (const c of crystals) L.decorate('crystal', c[0], c[1], { size: 10 + Math.round(G.hash(c[0], c[1]) * 10) });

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

    // Zone 1: Outdoor blizzard ridge (x 0..1400).
    L.spawn('monitor', 210, 480, { item: 'ring' });
    arcRings(490, 540, 56, Math.PI * 1.15, Math.PI * 1.85, 5);
    L.spawn('penguinator', 640, 606, { dir: -1 });
    for (let i = 0; i < 6; i++) {
      const rx = 770 + i * 48;
      const ry = rx <= 880 ? 624 + (rx - 720) * 0.75 : 744 + (rx - 880) * 0.65;
      ring(rx, ry - 32);
    }
    arcRings(1120, 860, 56, Math.PI * 1.15, Math.PI * 1.85, 5);
    L.spawn('icewall', 1360, 1024);

    // Zone 2: Dark crystal cavern entry, Light Switch #1, Checkpoint 1, ice bump, run-up & Loop 1.
    row(1460, 992, 4);
    L.spawn('lightswitch', 1620, 1024 - 36, { ceilY: 822, duration: 780 });
    L.spawn('icicle', 1730, 828);
    L.spawn('checkpoint', 1840, 1024);
    L.spawn('monitor', 2020, 976, { item: 'ring' });
    arcRings(2020, 1000, 90, Math.PI * 1.2, Math.PI * 1.8, 6);
    L.spawn('icicle', 2220, 832);
    L.spawn('penguinator', 2380, 1024, { dir: -1 });
    row(2420, 992, 4);
    L.spawn('icicle', 2520, 812);
    L.spawn('monitor', 2600, 1024, { item: 'shoes' });
    for (let i = 0; i < 5; i++) {
      const rx = 2660 + i * 44;
      ring(rx, 1024 + (rx - 2620) * 0.5 - 34);
    }
    // Light Switch #2 at bottom of Loop 1 run-up (~1280px from Switch #1).
    L.spawn('lightswitch', 2900, 1152 - 36, { ceilY: 762, duration: 780 });
    circleRings(3180, 1056, 72, 8);
    row(3360, 1120, 5);
    L.spawn('penguinator', 3510, 1152, { dir: -1 });

    // Zone 3: Upper Crystal Gallery / Lower Frozen Chasm split.
    L.spawn('spring', 3680, 1152, { dir: 'up', color: 'yellow' });

    // Upper Crystal Gallery (y=960).
    L.spawn('monitor', 3780, 960, { item: 'shoes' });
    row(3850, 928, 6);
    L.spawn('starpointer', 4020, 756);
    L.spawn('lightswitch', 4220, 960 - 36, { ceilY: 754, duration: 780 });
    row(4270, 928, 5);
    L.spawn('starpointer', 4420, 760);
    L.spawn('penguinator', 4540, 960, { dir: -1 });
    L.spawn('monitor', 4660, 960, { item: '1up' });

    // Lower Frozen Chasm (y=1152).
    L.spawn('penguinator', 3920, 1152, { dir: -1 });
    L.spawn('spikes', 4050, 1152);
    // Light Switch #3 under upper slab (~1260px from Switch #2).
    L.spawn('lightswitch', 4160, 1152 - 36, { ceilY: 1040, duration: 780 });
    row(4200, 1120, 4);
    L.spawn('icewall', 4360, 1152);
    L.spawn('penguinator', 4520, 1152, { dir: -1 });
    L.spawn('monitor', 4660, 1152, { item: 'ring' });

    // Zone 4: Rejoin, Loop 2 run-up, Light Switch #4, Loop 2, Checkpoint 2 & Cryo Launch Shaft.
    L.spawn('penguinator', 4840, 1152, { dir: -1 });
    row(4740, 1120, 4);
    for (let i = 0; i < 5; i++) {
      const rx = 5040 + i * 44;
      ring(rx, 1152 + (rx - 5000) * 0.5 - 34);
    }
    // Light Switch #4 before Loop 2 (~1180px from Switch #3).
    L.spawn('lightswitch', 5340, 1280 - 36, { ceilY: 764, duration: 780 });
    circleRings(5560, 1168, 86, 10);
    L.spawn('checkpoint', 5790, 1280);
    L.spawn('spring', 5900, 1280, { dir: 'up', color: 'red' });
    col(5900, 960, 4);
    row(6000, 820, 4);
    L.spawn('platform', 6080, 1056, { w: 64, amp: 196, period: 260, axis: 'y' });
    row(6000, 1248, 3);
    L.spawn('monitor', 6180, 1280, { item: 'shield' });
    L.spawn('spring', 6260, 1280, { dir: 'up', color: 'red' });

    // Zone 5: Upper Glacial Gauntlet (x 6340..7680, floorY=832).
    L.spawn('checkpoint', 6440, 832);
    row(6500, 800, 5);
    L.spawn('icicle', 6600, 606);
    L.spawn('penguinator', 6660, 832, { dir: -1 });
    // Light Switch #5 mid-gauntlet (~1420px from Switch #4).
    L.spawn('lightswitch', 6760, 832 - 36, { ceilY: 600, duration: 780 });
    L.spawn('spikes', 6880, 832);
    L.spawn('starpointer', 7000, 606);
    row(6950, 784, 4);
    L.spawn('icewall', 7120, 832);
    L.spawn('monitor', 7200, 832, { item: 'shield' });
    L.spawn('icicle', 7280, 606);
    L.spawn('penguinator', 7360, 832, { dir: -1 });
    L.spawn('starpointer', 7460, 604);
    L.spawn('icicle', 7520, 606);
    row(7480, 800, 5);
    L.spawn('monitor', 7610, 832, { item: 'ring' });

    // Zone 6: EggGlacier Boss Arena (x 7680..8000, floorY=832, ceilY=608) + reachable arena Light Switch.
    L.spawn('lightswitch', 7840, 832 - 36, { ceilY: 608, duration: 780 });
    L.spawn('bosstrigger', 7680, 832, {
      x1: 7680, x2: 8000, floorY: 832, ceilY: 608, bossType: 'egg_glacier',
    });

    L.finalize();
    return L;
  };

  // Backwards-compatible alias for single-level callers & loop tests
  G.buildLevel = G.buildIceCapLevel;
  if (G.registerLevel) {
    G.registerLevel(G.buildIceCapLevel);
    G.registerLevel(G.buildIceCapAct2Level);
  }
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
