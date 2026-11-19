// level.js — "Ice Cap Zone Act 3": a brand-new layout (snowboard run -> ice caves -> two loops ->
// upper/lower split -> launch shaft -> frozen corridor -> boss arena).
(function (G) {
  'use strict';
  const TAU = Math.PI * 2;

  G.buildLevel = function () {
    const W = 7680, H = 1536;
    const L = new G.Level({ width: W, height: H, name: 'ICE CAP ZONE', act: 3 });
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

  G.LevelList = G.LevelList || [];
  G.registerLevel = function (fn) {
    if (G.LevelList.indexOf(fn) < 0) G.LevelList.push(fn);
  };
  G.registerLevel(G.buildLevel);
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
