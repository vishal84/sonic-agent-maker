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
    row(1480, 1008, 4);
    L.spawn('icewall', 1700, 1024);
    // Cave entry.
    row(1800, 1008, 5);
    L.spawn('icicle', 1900, 838);
    L.spawn('checkpoint', 1990, 1024);
    L.spawn('monitor', 2150, 976, { item: 'ring' });
    arcRings(2150, 1000, 90, Math.PI * 1.2, Math.PI * 1.8, 6);
    L.spawn('icicle', 2300, 843);
    L.spawn('penguinator', 2520, 1024, { dir: -1 });
    row(2560, 1008, 4);
    L.spawn('icicle', 2600, 836);
    // Run-up & loop 1.
    L.spawn('monitor', 2920, 1024, { item: 'shoes' });
    L.spawn('monitor', 3800, 960, { item: 'shoes' });
    circleRings(3250, 1056, 78, 8);
    row(3420, 1136, 5);
    L.spawn('penguinator', 3560, 1152, { dir: -1 });
    L.spawn('monitor', 3640, 1152, { item: 'shield' });
    // Split: yellow spring up to the slab or continue below.
    L.spawn('spring', 3722, 1152, { dir: 'up', color: 'yellow' });
    // Lower corridor.
    L.spawn('penguinator', 4000, 1152, { dir: -1 });
    L.spawn('spikes', 4208, 1152);
    row(4270, 1136, 5);
    L.spawn('monitor', 4440, 1152, { item: 'ring' });
    // Upper slab.
    row(3880, 944, 6);
    L.spawn('starpointer', 4040, 755);
    L.spawn('monitor', 4080, 960, { item: 'shield' });
    L.spawn('starpointer', 4340, 760);
    row(4160, 944, 6);
    L.spawn('monitor', 4460, 960, { item: '1up' });
    // Drop, run-up & loop 2.
    L.spawn('penguinator', 4760, 1152, { dir: -1 });
    row(4600, 1136, 4);
    for (let i = 0; i < 5; i++) ring(4940 + i * 40, 1152 + (4940 + i * 40 - 4900) * 0.5 - 16);
    circleRings(5400, 1168, 94, 10);
    L.spawn('checkpoint', 5590, 1280);
    L.spawn('platform', 5840, 1040, { w: 64, amp: 190, period: 300, axis: 'y' });
    L.spawn('spring', 5660, 1280, { dir: 'up', color: 'red' });
    col(5660, 960, 4);
    row(5740, 880, 4);
    // Alcove under the slab.
    row(6000, 1264, 4);
    L.spawn('monitor', 6150, 1280, { item: 'shield' });
    L.spawn('penguinator', 6220, 1280, { dir: -1 });
    L.spawn('spring', 6300, 1264, { dir: 'left', color: 'red' });
    // Upper frozen corridor.
    L.spawn('checkpoint', 6060, 768);
    row(6120, 752, 5);
    L.spawn('icicle', 6230, 537);
    L.spawn('spikes', 6304, 768);
    L.spawn('starpointer', 6420, 547);
    row(6400, 752, 4);
    L.spawn('penguinator', 6620, 768, { dir: -1 });
    L.spawn('icicle', 6720, 536);
    L.spawn('starpointer', 6830, 534);
    row(6700, 752, 6);
    L.spawn('monitor', 6960, 768, { item: 'ring' });
    // Boss.
    L.spawn('bosstrigger', 7040, 768, { x1: 7040, x2: 7360, floorY: 768, ceilY: 548 });
    L.finalize();
    return L;
  };

  // "Ice Cap Zone Act 2": nocturnal purple/black outdoor alpine peaks & ice bridges ->
  // OUTDOOR Blizzard Loop 1 under the aurora & Death Egg -> 3-tier Frozen Canyon ->
  // crystal cave mouth (x=4300) -> Amethyst Crystal Cathedral rollercoaster & icicle gauntlet ->
  // subterranean Cathedral Loop 2 -> ascending stepped glacial terraces ->
  // 12-HP EggGlacier Boss Arena (with twin CryoBeam dodging ledges; NO darkness/switches/ghosts).
  G.buildIceCapAct2Level = function () {
    const W = 8640, H = 1536;
    const L = new G.Level({ width: W, height: H, name: 'ICE CAP ZONE', act: 2 });
    L.id = 'icecap2';
    L.theme = 'ice';
    L.night = true;
    L.blizzard = true;
    L.music = 'icecap2';
    L.bossMusic = 'boss2';
    L.snowboardIntro = false;
    L.darkMechanic = false;
    L.caveMouthX = 4300;
    L.start = { x: 96, y: 616 };
    L.bounds = { x1: 0, y1: 0, x2: 8320, y2: H };

    const wavePts = (x0, y0, x1, y1, n) => {
      const out = [];
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const x = Math.round((x0 + (x1 - x0) * t) * 100) / 100;
        const y = Math.round((y0 + (y1 - y0) * (1 - Math.cos(Math.PI * t)) * 0.5) * 100) / 100;
        out.push([x, y]);
      }
      return out;
    };

    // ------------------------------------------------------------ terrain --
    // ZONE 1 (0..2200): Outdoor nocturnal alpine peaks, suspended ice bridges,
    // spring-assisted aerial gaps with safe lower snow catch gorges, and speed chutes.
    // Alpine Summit 1 (start ledge -> takeoff cliff at x=520).
    L.ground([[-64, 640], [260, 640], [380, 688], [520, 688]], { kind: 'snow' });
    // High suspended ice bridge over Alpine Gorge 1 + safe lower snow catch floor.
    L.slab(560, 584, 176, 16, { kind: 'ice' });
    L.ground([[520, 816], [840, 816]], { kind: 'snow' });

    // Alpine Peak 2 (one-way crystal entry overhang + snowy ridge + ski-jump ramp).
    L.slab(740, 656, 100, 18, { kind: 'ice' });
    L.ground([[840, 656], [1000, 656], [1140, 736], [1260, 736], [1380, 672]], { kind: 'snow' });
    // Twin suspended ice bridges across Alpine Chasm 2 + safe lower snow catch valley.
    L.slab(1440, 624, 112, 16, { kind: 'ice' });
    L.slab(1600, 656, 116, 16, { kind: 'ice' });
    L.ground([[1380, 848], [1780, 848]], { kind: 'snow' });

    // Alpine Peak 3 + exhilarating downhill speed chute onto the Loop 1 plateau (y=944).
    L.slab(1704, 768, 76, 18, { kind: 'ice' });
    L.ground([[1780, 768], [1900, 768], [2140, 944], [2360, 944]], { kind: 'snow' });

    // ZONE 2 (2200..4300): Fast alpine plunge into OUTDOOR Blizzard Loop 1 (cx=2860, cy=992, r=96)
    // right under the purple/magenta aurora & Death Egg, followed by a 3-tier Frozen Canyon
    // converging at the towering amethyst crystal cave mouth (x=4300).
    // Downhill plunge & flat ice floor for Loop 1 (y=1088, extending >= R+60 on both sides).
    L.ground([[2360, 944], [2640, 1088], [3120, 1088]], { kind: 'ice' });

    // 3-Tier Frozen Canyon: Low Snowy Gorge floor (y=1152) ramping back up to Cave Mouth (y=1088).
    L.ground([[3120, 1088], [3220, 1152], [3980, 1152], [4120, 1088], [4300, 1088]], { kind: 'snow' });
    // Mid tier: Smashable IceWall speedway (y=976) with one-way landing lip.
    L.slab(3260, 976, 120, 16, { kind: 'ice' });
    L.poly([[3380, 976], [4080, 976], [4080, 1024], [3380, 1024]], { kind: 'ice' });
    // High tier: Moving-platform alpine skywalk (y=816) + optional stepping ledge (y=896).
    L.slab(3316, 896, 60, 14, { kind: 'ice' });
    L.slab(3420, 816, 132, 14, { kind: 'snow' });
    L.slab(3816, 816, 152, 14, { kind: 'snow' });

    // ZONE 3 (4300..6500): Deep Amethyst Crystal Cathedral — rolling crystalline rollercoaster
    // hills, icicle gauntlet, downhill plunge into subterranean Cathedral Loop 2 (cx=5620, cy=1168, r=112).
    const hill1Up = wavePts(4400, 1088, 4530, 1048, 8);
    const hill1Dn = wavePts(4530, 1048, 4670, 1120, 8);
    const hill2Up = wavePts(4670, 1120, 4790, 1088, 8);
    const hill2Dn = wavePts(4790, 1088, 4900, 1136, 8);
    L.ground(
      [[4300, 1088], [4400, 1088]]
        .concat(hill1Up, hill1Dn, hill2Up, hill2Dn, [[5100, 1136], [5380, 1280], [6660, 1280]]),
      { kind: 'ice' }
    );
    // Optional upper crystal balcony overlooking the post-Loop-2 cathedral runway.
    L.slab(6000, 1164, 180, 16, { kind: 'ice' });

    // ZONE 4 (6500..8320): Ascending stepped glacial terraces & spring-launch steps
    // (NO single vertical elevator shaft!) rising from y=1280 up to the vaulted EggGlacier Boss Arena (y=832).
    // Terrace 1 (y=1168)
    L.slab(6590, 1168, 70, 16, { kind: 'ice' });
    L.block(6660, 1168, 340, H + 64 - 1168, { kind: 'ice' });
    // Terrace 2 (y=1056)
    L.slab(6930, 1056, 70, 16, { kind: 'ice' });
    L.block(7000, 1056, 340, H + 64 - 1056, { kind: 'ice' });
    // Terrace 3 (y=944) + high crystal shortcut balcony (y=832) reachable via red spring
    L.slab(7270, 944, 70, 16, { kind: 'ice' });
    L.block(7340, 944, 340, H + 64 - 944, { kind: 'ice' });
    L.slab(7420, 832, 160, 16, { kind: 'ice' });
    // Boss Antechamber & Vaulted EggGlacier Boss Arena (x1=8000, x2=8320, floorY=832, ceilY=608)
    L.slab(7610, 832, 70, 16, { kind: 'ice' });
    L.block(7680, 832, W - 7680, H + 64 - 832, { kind: 'ice' });
    L.block(8320, 480, 320, 352, { kind: 'rock' }); // arena right wall
    // Twin elevated one-way ice dodging ledges inside the boss arena (for dodging CryoBeam!)
    L.slab(8024, 774, 48, 12, { kind: 'ice' });
    L.slab(8248, 774, 48, 12, { kind: 'ice' });

    // Subterranean Amethyst Crystal Cathedral ceilings (begin ONLY after caveMouthX=4300!).
    L.ceiling([
      [4460, 844], [4620, 832], [4790, 848], [5000, 816],
      [5260, 780], [5620, 764], [5960, 780],
    ], -64, { kind: 'rock' });
    L.ceiling([
      [5960, 780], [6240, 804], [6520, 788], [6780, 740],
      [7040, 688], [7300, 636], [7600, 608], [8000, 608], [8640, 608],
    ], -64, { kind: 'rock' });

    // Decorative (non-colliding) rocky cliff overhang framing the cave mouth at x=4300.
    L.poly([
      [4260, -64], [4460, -64], [4460, 844], [4412, 872],
      [4372, 756], [4332, 576], [4296, 368], [4276, 168],
    ], { kind: 'rock', collide: false, deco: false });

    // Loops: Outdoor Blizzard Loop 1 (cx=2860, cy=992, r=96, floorY=1088)
    // and Subterranean Cathedral Loop 2 (cx=5620, cy=1168, r=112, floorY=1280).
    const loop1 = L.loop(2860, 992, 96);
    const loop2 = L.loop(5620, 1168, 112);
    L.loop1 = loop1;
    L.loop2 = loop2;
    // Redundant top-seam swappers inside the layer-0 apex (±5px of cx) prevent single-frame
    // floorCheckGround tangent snaps from skipping the center swapper at any entry phase.
    for (const lp of [loop1, loop2]) {
      L.swapper({ x: lp.cx - 5, y1: lp.cy - lp.R + 8, y2: lp.cy - 8, right: 1, left: 2, loop: true });
      L.swapper({ x: lp.cx + 5, y1: lp.cy - lp.R + 8, y2: lp.cy - 8, right: 1, left: 2, loop: true });
    }

    // Low crystal anchor piers at the base of Outdoor Loop 1 (keeps upper arch open to starry aurora sky).
    L.poly([
      [loop1.cx - loop1.R - 48, 1088], [loop1.cx - loop1.R - 18, 1044],
      [loop1.cx - loop1.R + 8, 1054], [loop1.cx - loop1.R + 8, 1088],
    ], { kind: 'ice', collide: false, deco: false });
    L.poly([
      [loop1.cx + loop1.R - 8, 1088], [loop1.cx + loop1.R - 8, 1054],
      [loop1.cx + loop1.R + 18, 1044], [loop1.cx + loop1.R + 48, 1088],
    ], { kind: 'ice', collide: false, deco: false });

    // Tall rock buttresses framing Subterranean Cathedral Loop 2.
    L.poly([
      [loop2.cx - loop2.R - 90, 1280], [loop2.cx - loop2.R - 90, loop2.cy + 40],
      [loop2.cx - loop2.R + 12, loop2.cy - 44], [loop2.cx - loop2.R + 12, 1280],
    ], { kind: 'rock', collide: false, deco: false });
    L.poly([
      [loop2.cx + loop2.R - 12, 1280], [loop2.cx + loop2.R - 12, loop2.cy - 44],
      [loop2.cx + loop2.R + 90, loop2.cy + 40], [loop2.cx + loop2.R + 90, 1280],
    ], { kind: 'rock', collide: false, deco: false });

    // Decorative amethyst-ice crystal spires across the alpine cliffs, canyon, cathedral, and arena.
    const crystals = [
      [170, 640], [640, 816], [960, 656], [1540, 848], [1820, 768],
      [2260, 944], [2680, 1088], [3060, 1088], [3500, 1152], [3880, 1152],
      [4240, 1088], [4340, 1088], [4530, 1048], [4790, 1088], [5040, 1136],
      [5920, 1280], [6340, 1280], [6760, 1168], [7120, 1056], [7480, 944],
      [7860, 832], [8014, 832], [8304, 832],
    ];
    for (const c of crystals) L.decorate('crystal', c[0], c[1], { size: 10 + Math.round(G.hash(c[0], c[1]) * 12) });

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

    // ZONE 1 (0..2200): Outdoor Alpine Peaks & Ice Bridges.
    L.spawn('monitor', 210, 640, { item: 'ring' });
    for (let i = 0; i < 4; i++) {
      const rx = 290 + i * 28;
      ring(rx, 640 + (rx - 260) * (48 / 120) - 16);
    }
    // Takeoff spring over Alpine Gorge 1 onto High Ice Bridge 1 (y=584).
    L.spawn('spring', 492, 688, { dir: 'up', color: 'yellow' });
    arcRings(648, 576, 62, Math.PI * 1.15, Math.PI * 1.85, 5);
    L.spawn('monitor', 648, 584, { item: 'shield' });
    // Safe lower catch gorge 1 rings + rescue spring up to Peak 2.
    row(580, 800, 5);
    L.spawn('penguinator', 680, 816, { dir: -1 });
    L.spawn('spring', 818, 816, { dir: 'up', color: 'yellow' });

    // Alpine Peak 2: Penguinator, Star Pointer overhead, ski-jump launch rings.
    row(860, 640, 4);
    L.spawn('penguinator', 960, 656, { dir: -1 });
    L.spawn('starpointer', 1120, 620);
    row(1150, 720, 4);
    arcRings(1496, 600, 64, Math.PI * 1.15, Math.PI * 1.85, 5);
    row(1624, 640, 4);
    // Safe lower catch valley 2 + red super-spring up to Peak 3.
    row(1460, 832, 5);
    L.spawn('penguinator', 1620, 848, { dir: -1 });
    L.spawn('spring', 1758, 848, { dir: 'up', color: 'red' });

    // Alpine Peak 3: Downhill snow speed chute onto the Loop 1 plateau.
    row(1816, 752, 4);
    for (let i = 0; i < 6; i++) {
      const rx = 1924 + i * 38;
      ring(rx, 768 + (rx - 1900) * (176 / 240) - 16);
    }
    L.spawn('starpointer', 2080, 800);

    // ZONE 2 (2200..4300): Outdoor Blizzard Loop 1 & 3-Tier Frozen Canyon.
    L.spawn('penguinator', 2220, 944, { dir: -1 });
    L.spawn('monitor', 2310, 944, { item: 'shoes' });
    for (let i = 0; i < 5; i++) {
      const rx = 2400 + i * 48;
      ring(rx, 944 + (rx - 2360) * (144 / 280) - 16);
    }
    circleRings(2860, 992, 78, 8);
    row(3012, 1072, 3);
    L.spawn('checkpoint', 3080, 1088);

    // 3-Tier Frozen Canyon entry spring (launches cleanly onto Mid IceWall Speedway).
    L.spawn('spring', 3252, 1152, { dir: 'up', color: 'yellow' });

    // Low Snowy Gorge (y=1152): rings, badniks, spikes, and Shield monitor.
    row(3340, 1136, 5);
    L.spawn('penguinator', 3480, 1152, { dir: -1 });
    L.spawn('monitor', 3620, 1152, { item: 'shield' });
    L.spawn('spikes', 3720, 1152);
    row(3780, 1136, 5);
    L.spawn('penguinator', 3920, 1152, { dir: -1 });

    // Mid Smashable IceWall Speedway (y=976): Speed Shoes + 3 consecutive breakable IceWalls!
    L.spawn('monitor', 3420, 976, { item: 'shoes' });
    row(3480, 960, 3);
    L.spawn('icewall', 3580, 976);
    row(3640, 960, 4);
    L.spawn('icewall', 3760, 976);
    row(3820, 960, 4);
    L.spawn('icewall', 3940, 976);
    row(4000, 960, 3);

    // High Moving-Platform Alpine Skywalk (y=816): Star Pointer, horizontal platform, 1-UP!
    row(3444, 800, 4);
    L.spawn('starpointer', 3580, 740);
    L.spawn('platform', 3680, 816, { w: 64, amp: 72, period: 220, axis: 'x' });
    row(3836, 800, 3);
    L.spawn('monitor', 3920, 816, { item: '1up' });
    arcRings(4040, 900, 68, Math.PI * 1.45, Math.PI * 1.95, 5);

    // Cave Mouth convergence apron (x=4140..4300).
    row(4160, 1072, 5);

    // ZONE 3 (4300..6500): Deep Amethyst Crystal Cathedral.
    // Rolling crystalline rollercoaster rings + icicle gauntlet + Star Pointer.
    L.spawn('icicle', 4530, 836);
    L.spawn('monitor', 4530, 1048, { item: 'ring' });
    arcRings(4530, 1068, 72, Math.PI * 1.25, Math.PI * 1.75, 5);
    L.spawn('starpointer', 4660, 980);
    L.spawn('icicle', 4790, 848);
    arcRings(4790, 1104, 68, Math.PI * 1.25, Math.PI * 1.75, 5);
    L.spawn('checkpoint', 4940, 1136);
    L.spawn('penguinator', 5010, 1136, { dir: -1 });
    L.spawn('monitor', 5072, 1136, { item: 'shoes' });
    for (let i = 0; i < 5; i++) {
      const rx = 5140 + i * 48;
      ring(rx, 1136 + (rx - 5100) * (144 / 280) - 16);
    }

    // Subterranean Cathedral Loop 2 (cx=5620, cy=1168, r=112).
    circleRings(5620, 1168, 94, 10);
    row(5860, 1264, 5);
    // Optional upper balcony (y=1164) & lower IceWall crystal runway (y=1280).
    row(6032, 1148, 4);
    L.spawn('monitor', 6140, 1164, { item: 'shield' });
    L.spawn('icewall', 6100, 1280);
    L.spawn('icicle', 6220, 802);
    L.spawn('penguinator', 6280, 1280, { dir: -1 });
    row(6320, 1264, 4);

    // ZONE 4 (6500..8320): Ascending Stepped Glacial Terraces -> EggGlacier Boss Arena.
    row(6480, 1264, 5);
    // Terrace 0 -> Terrace 1 (y=1280 -> y=1168).
    L.spawn('spring', 6638, 1280, { dir: 'up', color: 'yellow' });
    col(6638, 1152, 3);
    row(6700, 1152, 5);
    L.spawn('penguinator', 6820, 1168, { dir: -1 });
    L.spawn('icicle', 6840, 728);
    L.spawn('monitor', 6910, 1168, { item: 'ring' });

    // Terrace 1 -> Terrace 2 (y=1168 -> y=1056).
    L.spawn('spring', 6978, 1168, { dir: 'up', color: 'yellow' });
    col(6978, 1040, 3);
    L.spawn('icewall', 7060, 1056);
    row(7110, 1040, 4);
    L.spawn('starpointer', 7180, 940);
    L.spawn('monitor', 7250, 1056, { item: 'shield' });

    // Terrace 2 -> Terrace 3 (y=1056 -> y=944) via RED spring (can also vault onto y=832 sky balcony!).
    L.spawn('spring', 7318, 1056, { dir: 'up', color: 'red' });
    col(7318, 864, 4);
    // High crystal shortcut balcony over Terrace 3.
    row(7448, 816, 5);
    // Terrace 3 main floor (y=944).
    row(7400, 928, 5);
    L.spawn('penguinator', 7540, 944, { dir: -1 });
    L.spawn('spring', 7658, 944, { dir: 'up', color: 'yellow' });

    // Boss Antechamber (x=7680..8000, floorY=832).
    L.spawn('icewall', 7724, 832);
    L.spawn('checkpoint', 7788, 832);
    row(7820, 816, 5);
    L.spawn('monitor', 7948, 832, { item: 'shield' });

    // EggGlacier Boss Arena (x1=8000, x2=8320, floorY=832, ceilY=608, NO lightswitch!).
    L.spawn('bosstrigger', 8000, 832, {
      x1: 8000, x2: 8320, floorY: 832, ceilY: 608, bossType: 'egg_glacier',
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
