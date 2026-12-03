// levels/north-pole.js — "North Pole Zone Act 1 & Act 2":
//   Act 1 (Twilight Gingerbread Village): snowy village hillside -> Gingerbread Lane (cottages,
//         holiday trees, string lights, waving Santa & Elves) -> Candy Cane Loop 1 -> Upper
//         Rooftop Sleigh-Way vs Lower Town Square split -> Candy Cane Loop 2 -> Festive Launch
//         Tower -> Gingerbread Gauntlet -> Egg-Santa's Toy-Box Wrecker Boss Arena.
//   Act 2 (Starry Midnight -> Santa's Toy Workshop): midnight village & holiday aurora ->
//         Grand Workshop Archway (caveMouthX=2200) -> Conveyor Assembly Lanes & Frosted Wafer
//         Bridges -> Candy Cane Loop 1 -> Upper Toy Rafters vs Lower Conveyor Speedway ->
//         Candy Cane Loop 2 -> Workshop Ascent -> Egg-Santa's Mecha-Reindeer Sleigh Finale!
(function (G) {
  'use strict';
  const TAU = Math.PI * 2;

  // =========================================================================
  // ACT 1: SNOWY GINGERBREAD VILLAGE (TWILIGHT)
  // =========================================================================
  G.buildNorthPoleLevel = function () {
    const W = 8320, H = 1536;
    const L = new G.Level({ width: W, height: H, name: 'NORTH POLE ZONE', act: 1 });
    L.id = 'northpole';
    L.theme = 'xmas';
    L.music = 'northpole';
    L.bossMusic = 'northpole_boss';
    L.night = false;
    L.darkMechanic = false;
    L.snowboardIntro = false;
    L.caveMouthX = 99999; // outdoor twilight Gingerbread Village throughout Act 1
    L.start = { x: 96, y: 500 };
    L.bounds = { x1: 0, y1: 0, x2: 8000, y2: H };

    // ------------------------------------------------------------ terrain --
    // Zone 1: Snowy village entry hillside descending into Gingerbread Lane (x -64..2060).
    L.ground([
      [-64, 528], [260, 528], [480, 624], [660, 672], [820, 720],
      [980, 816], [1140, 912], [1300, 960], [2060, 960],
    ], { kind: 'xmas_snow' });

    // Zone 2: Gingerbread promenade, downhill run-up into Candy Cane Loop 1, and Loop 1 floor (y=1152).
    L.ground([
      [2060, 960], [2188, 1024], [2380, 1024], [2636, 1152], [3520, 1152],
    ], { kind: 'gingerbread' });

    // Zone 3 (Lower): Bustling Gingerbread Town Square (x 3520..5050, y=1152).
    L.ground([
      [3520, 1152], [5050, 1152],
    ], { kind: 'gingerbread' });

    // Zone 3 (Upper): Frosted Gingerbread Rooftop Sleigh-Way (one-way landing lip + rooftop slab).
    L.slab(3580, 960, 164, 24, { kind: 'gingerbread' });
    L.poly([[3740, 960], [4760, 960], [4760, 1020], [3740, 1020]], { kind: 'gingerbread' });

    // Zone 4: Downhill run-up into Candy Cane Loop 2, Loop 2 floor (y=1280), and Ascent Tower base.
    L.ground([
      [5050, 1152], [5306, 1280], [6340, 1280],
    ], { kind: 'xmas_snow' });

    // Right wall supporting upper festive ridge & boss arena.
    L.block(6340, 1140, 1980, H + 64 - 1140, { kind: 'gingerbread' });

    // Launch tower one-way frosted landing lip (pass-through from below at any speed).
    L.slab(6160, 896, 184, 20, { kind: 'candy' });

    // Zone 5 & 6: Upper Festive Gauntlet & Town Square Boss Arena (y=896).
    L.poly([[6340, 896], [8320, 896], [8320, 1140], [6340, 1140]], { kind: 'gingerbread' });

    // Boss Arena right gingerbread tower wall (x=8000) & elevated one-way candy balconies.
    L.block(8000, 540, 320, 356, { kind: 'gingerbread' });
    L.slab(7704, 836, 48, 12, { kind: 'candy' });
    L.slab(7928, 836, 48, 12, { kind: 'candy' });

    // Candy Cane 360° Loops: floors cleanly meet y=1152 (Loop 1) and y=1280 (Loop 2).
    const loop1 = L.loop(2950, 1056, 96);
    const loop2 = L.loop(5580, 1168, 112);
    L.loop1 = loop1;
    L.loop2 = loop2;

    // ------------------------------------------------------------ helpers --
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

    // ------------------------------------------- holiday scenery & props --
    // Friendly Real Santa waving Sonic off at the village entrance!
    L.spawn('holidaytree', 64, 528, { phase: 0 });
    L.spawn('gingerbreadhouse', 176, 528, { roofSolid: true, npc: 'santa' });
    L.spawn('snowman', 248, 528);
    L.spawn('stringlights', 96, 468, { w: 180, y2: 468, sag: 14 });

    // Gingerbread Lane village cottages, trees, lights & elves
    L.spawn('gingerbreadhouse', 1420, 960, { roofSolid: true, npc: 'elf' });
    L.spawn('holidaytree', 1510, 960, { phase: 1 });
    L.spawn('snowman', 1570, 960);
    L.spawn('gingerbreadhouse', 1680, 960, { roofSolid: true });
    L.spawn('stringlights', 1400, 892, { w: 290, y2: 892, sag: 18 });
    L.spawn('holidaytree', 1840, 960, { phase: 0 });
    L.spawn('santacameo', 1970, 960, { who: 'elf', flip: true });

    // Village Town Square (Zone 3 Lower) & Upper Rooftop decorations
    L.spawn('gingerbreadhouse', 3820, 1152, { roofSolid: false, npc: 'elf' });
    L.spawn('holidaytree', 3960, 1152, { phase: 0 });
    L.spawn('gingerbreadhouse', 4220, 1152, { roofSolid: false });
    L.spawn('snowman', 4350, 1152);
    L.spawn('holidaytree', 4620, 1152, { phase: 1 });
    L.spawn('stringlights', 3820, 1084, { w: 420, y2: 1084, sag: 16 });
    // Upper Rooftop Sleigh-Way festive trees & lights
    L.spawn('holidaytree', 3820, 960, { phase: 1 });
    L.spawn('snowman', 4160, 960);
    L.spawn('holidaytree', 4560, 960, { phase: 0 });
    L.spawn('stringlights', 3820, 898, { w: 360, y2: 898, sag: 14 });

    // Zone 5 & Boss Arena festive framing
    L.spawn('gingerbreadhouse', 6560, 896, { roofSolid: true, npc: 'elf' });
    L.spawn('holidaytree', 6940, 896, { phase: 0 });
    L.spawn('gingerbreadhouse', 7220, 896, { roofSolid: true });
    L.spawn('snowman', 7480, 896);
    L.spawn('stringlights', 6560, 826, { w: 400, y2: 826, sag: 16 });
    // Boss Arena holiday framing (trees + garland + cheering Santa behind arena edge)
    L.spawn('holidaytree', 7706, 896, { phase: 0 });
    L.spawn('holidaytree', 7972, 896, { phase: 1 });
    L.spawn('stringlights', 7690, 740, { w: 300, y2: 740, sag: 18 });
    L.spawn('santacameo', 7650, 896, { who: 'santa' });

    // ----------------------------------------- rings, objects & badniks --
    // Zone 1: Entry descent rings (floorY - 16), gifts, badniks
    for (let i = 0; i < 4; i++) {
      const rx = 280 + i * 24;
      ring(rx, 528 + (rx - 260) * (96 / 220) - 16);
    }
    arcRings(570, 620, 56, Math.PI * 1.15, Math.PI * 1.85, 5);
    for (let i = 0; i < 6; i++) {
      const rx = 850 + i * 44;
      const ry = rx <= 980 ? 720 + (rx - 820) * 0.6 : 816 + (rx - 980) * 0.6;
      ring(rx, ry - 16);
    }
    row(1320, 944, 4);
    L.spawn('giftbox', 1480, 960, { color: 'red', reward: 'rings' });
    L.spawn('elfbot', 1620, 960, { dir: -1 });
    L.spawn('monitor', 1760, 960, { item: 'shield' });
    L.spawn('reindeerbot', 1900, 960, { dir: -1 });

    // Zone 2: Star Post 1, SnowGlobeBot, Speed Shoes, downhill run-up & Candy Cane Loop 1
    L.spawn('checkpoint', 2030, 960);
    L.spawn('snowglobebot', 2250, 948);
    L.spawn('monitor', 2330, 1024, { item: 'shoes' });
    for (let i = 0; i < 5; i++) {
      const rx = 2410 + i * 44;
      ring(rx, 1024 + (rx - 2380) * 0.5 - 16);
    }
    circleRings(2950, 1056, 78, 8);
    row(3140, 1136, 5);
    L.spawn('elfbot', 3340, 1152, { dir: -1 });
    L.spawn('giftbox', 3450, 1152, { color: 'green', reward: 'rings' });

    // Zone 3: Split — yellow spring up to Upper Rooftop Sleigh-Way OR Lower Village Square
    L.spawn('spring', 3556, 1152, { dir: 'up', color: 'yellow' });

    // Upper Rooftop Sleigh-Way (y=960)
    L.spawn('monitor', 3640, 960, { item: 'shoes' });
    row(3720, 944, 6);
    L.spawn('nutcracker', 3980, 960, { dir: -1 });
    L.spawn('candybumper', 4110, 912);
    arcRings(4160, 918, 52, Math.PI * 1.15, Math.PI * 1.85, 5);
    L.spawn('giftbox', 4280, 960, { color: 'gold', reward: 'shield' });
    row(4340, 944, 5);
    L.spawn('elfbot', 4520, 960, { dir: -1 });
    L.spawn('monitor', 4680, 960, { item: '1up' });

    // Lower Village Square (y=1152)
    row(3700, 1136, 4);
    L.spawn('reindeerbot', 3890, 1152, { dir: -1 });
    L.spawn('candybumper', 4060, 1086);
    L.spawn('candybumper', 4140, 1072);
    row(4040, 1136, 5, 32);
    L.spawn('nutcracker', 4420, 1152, { dir: -1 });
    L.spawn('snowglobebot', 4560, 1084);
    L.spawn('giftbox', 4700, 1152, { color: 'red', reward: 'rings' });
    L.spawn('monitor', 4840, 1152, { item: 'ring' });

    // Zone 4: Rejoin -> downhill run-up -> Candy Cane Loop 2 -> Ascent Tower
    for (let i = 0; i < 5; i++) {
      const rx = 5080 + i * 44;
      ring(rx, 1152 + (rx - 5050) * 0.5 - 16);
    }
    circleRings(5580, 1168, 94, 10);
    L.spawn('checkpoint', 5790, 1280);
    L.spawn('spring', 5910, 1280, { dir: 'up', color: 'red' });
    col(5910, 976, 4);
    row(6000, 868, 4);
    L.spawn('platform', 6090, 1088, { w: 64, amp: 180, period: 260, axis: 'y' });
    row(5980, 1264, 4);
    L.spawn('monitor', 6150, 1280, { item: 'shield' });
    L.spawn('spring', 6260, 1280, { dir: 'up', color: 'red' });

    // Zone 5: Upper Festive Gauntlet (x 6340..7680, y=896)
    L.spawn('checkpoint', 6420, 896);
    row(6480, 880, 5);
    L.spawn('elfbot', 6680, 896, { dir: -1 });
    L.spawn('giftbox', 6820, 896, { color: 'green', reward: 'rings' });
    L.spawn('reindeerbot', 7040, 896, { dir: -1 });
    L.spawn('snowglobebot', 7180, 824);
    L.spawn('monitor', 7280, 896, { item: 'shield' });
    L.spawn('nutcracker', 7410, 896, { dir: -1 });
    row(7470, 880, 5);
    L.spawn('monitor', 7600, 896, { item: 'ring' });

    // Zone 6: Act 1 Boss Trigger — Egg-Santa's Toy-Box Wrecker (x 7680..8000, y=896)
    L.spawn('bosstrigger', 7680, 896, {
      x1: 7680, x2: 8000, floorY: 896, ceilY: 672, bossType: 'egg_nutcracker',
    });

    L.finalize();
    return L;
  };

  // =========================================================================
  // ACT 2: SANTA'S TOY WORKSHOP (STARRY MIDNIGHT -> WORKSHOP INTERIOR)
  // =========================================================================
  G.buildNorthPoleAct2Level = function () {
    const W = 8640, H = 1536;
    const L = new G.Level({ width: W, height: H, name: 'NORTH POLE ZONE', act: 2 });
    L.id = 'northpole2';
    L.theme = 'xmas';
    L.music = 'northpole2';
    L.bossMusic = 'northpole_boss2';
    L.night = true;
    L.darkMechanic = false; // Strictly keep darkness/ghosts isolated to Lava Reef Act 2
    L.snowboardIntro = false;
    L.caveMouthX = 2200; // Starry midnight village -> Toy Workshop interior at x=2200
    L.start = { x: 96, y: 500 };
    L.bounds = { x1: 0, y1: 0, x2: 8320, y2: H };

    // ------------------------------------------------------------ terrain --
    // Zone 1 (Outdoor Starry Midnight Approach, x -64..2200)
    L.ground([
      [-64, 528], [260, 528], [500, 640], [740, 736],
      [980, 848], [1220, 944], [1400, 960], [2200, 960],
    ], { kind: 'xmas_snow' });

    // Zone 2 (Workshop Entry & Candy Cane Loop 1, x 2200..3680)
    L.ground([
      [2200, 960], [2340, 1024], [2540, 1024], [2796, 1152], [3680, 1152],
    ], { kind: 'workshop' });

    // Zone 3 (Lower Toy Chute & Conveyor Speedway, x 3680..5220)
    // Shallow recessed toy-chute trough (safe gentle 38-deg exit ramp so nobody gets trapped)
    L.ground([
      [3680, 1152], [4040, 1152], [4072, 1192], [4420, 1192], [4468, 1152], [5220, 1152],
    ], { kind: 'workshop' });

    // Zone 3 (Upper Toy Rafters, y=960)
    L.slab(3740, 960, 164, 24, { kind: 'candy' });
    L.poly([[3900, 960], [4960, 960], [4960, 1016], [3900, 1016]], { kind: 'workshop' });

    // Zone 4 (Candy Cane Loop 2 run-up, Loop 2 floor y=1280, & Workshop Ascent)
    L.ground([
      [5220, 1152], [5476, 1280], [6620, 1280],
    ], { kind: 'workshop' });

    // Right wall supporting upper workshop gauntlet & rooftop/workshop finale arena
    L.block(6620, 1140, 2020, H + 64 - 1140, { kind: 'workshop' });
    L.slab(6440, 896, 184, 20, { kind: 'candy' });

    // Zone 5 & 6: Upper Toy Assembly Gauntlet & Egg-Santa Sleigh Boss Arena (y=896)
    L.poly([[6620, 896], [8640, 896], [8640, 1140], [6620, 1140]], { kind: 'workshop' });
    L.block(8320, 540, 320, 356, { kind: 'workshop' });
    L.slab(8024, 836, 48, 12, { kind: 'candy' });
    L.slab(8248, 836, 48, 12, { kind: 'candy' });

    // Workshop timber ceilings (interior only: x >= 2200)
    L.ceiling([
      [2200, 680], [2600, 696], [3100, 712], [3600, 704], [4200, 708], [4800, 704], [5360, 712],
    ], -64, { kind: 'workshop' });
    L.ceiling([
      [5360, 712], [5680, 680], [6060, 584], [6480, 588], [6760, 672], [7300, 668], [8000, 672], [8640, 672],
    ], -64, { kind: 'workshop' });

    // Decorative archway pillar framing the Workshop entrance at x=2200
    L.poly([[2120, -64], [2240, -64], [2240, 680], [2160, 696], [2120, 540]], { kind: 'gingerbread', collide: false, deco: false });

    // Candy Cane Loops (floors meet y=1152 and y=1280)
    const loop1 = L.loop(3120, 1056, 96);
    const loop2 = L.loop(5800, 1168, 112);
    L.loop1 = loop1;
    L.loop2 = loop2;

    // ------------------------------------------------------------ helpers --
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

    // ------------------------------------------- holiday scenery & props --
    L.spawn('gingerbreadhouse', 170, 528, { roofSolid: true, npc: 'elf' });
    L.spawn('holidaytree', 240, 528, { phase: 1 });
    L.spawn('stringlights', 90, 466, { w: 180, y2: 466, sag: 14 });
    L.spawn('gingerbreadhouse', 1560, 960, { roofSolid: true });
    L.spawn('holidaytree', 1660, 960, { phase: 0 });
    L.spawn('snowman', 1720, 960);
    L.spawn('holidaytree', 2100, 960, { phase: 1 });
    L.spawn('stringlights', 1540, 888, { w: 560, y2: 888, sag: 18 });

    // Workshop Interior garlands, trees & cheering Elves
    L.spawn('stringlights', 2380, 740, { w: 340, y2: 740, sag: 16 });
    L.spawn('santacameo', 2320, 1024, { who: 'elf' });
    L.spawn('holidaytree', 3820, 1152, { phase: 0 });
    L.spawn('stringlights', 3960, 738, { w: 460, y2: 738, sag: 16 });
    L.spawn('santacameo', 4910, 960, { who: 'elf', flip: true });
    L.spawn('holidaytree', 6720, 896, { phase: 1 });
    L.spawn('stringlights', 6740, 706, { w: 520, y2: 706, sag: 16 });
    L.spawn('holidaytree', 8024, 896, { phase: 0 });
    L.spawn('holidaytree', 8292, 896, { phase: 1 });
    L.spawn('stringlights', 8010, 712, { w: 300, y2: 712, sag: 16 });
    L.spawn('santacameo', 7960, 896, { who: 'santa' });

    // ----------------------------------------- rings, objects & badniks --
    // Zone 1: Starry Midnight village approach
    for (let i = 0; i < 5; i++) {
      const rx = 280 + i * 44;
      ring(rx, 528 + (rx - 260) * (112 / 240) - 16);
    }
    arcRings(620, 640, 56, Math.PI * 1.15, Math.PI * 1.85, 5);
    for (let i = 0; i < 6; i++) {
      const rx = 1000 + i * 44;
      const ry = rx <= 1220 ? 848 + (rx - 980) * (96 / 240) : 944 + (rx - 1220) * (16 / 180);
      ring(rx, ry - 16);
    }
    row(1430, 944, 4);
    L.spawn('reindeerbot', 1640, 960, { dir: -1 });
    L.spawn('giftbox', 1780, 960, { color: 'gold', reward: 'rings' });
    L.spawn('monitor', 1860, 960, { item: 'shield' });
    L.spawn('elfbot', 1980, 960, { dir: -1 });

    // Zone 2: Workshop Entry, Star Post 1, Conveyor Boost, Candy Cane Loop 1
    L.spawn('checkpoint', 2240, 960);
    L.spawn('conveyorbelt', 2370, 1008, { w: 144, h: 16, dir: 1, speed: 1.5 });
    L.spawn('monitor', 2490, 1024, { item: 'shoes' });
    for (let i = 0; i < 5; i++) {
      const rx = 2570 + i * 44;
      ring(rx, 1024 + (rx - 2540) * 0.5 - 16);
    }
    circleRings(3120, 1056, 78, 8);
    row(3310, 1136, 5);
    L.spawn('nutcracker', 3510, 1152, { dir: -1 });
    L.spawn('snowglobebot', 3620, 1076);

    // Zone 3: Split — yellow spring up to Upper Toy Rafters OR Lower Conveyor & Wafer Speedway
    L.spawn('spring', 3716, 1152, { dir: 'up', color: 'yellow' });

    // Upper Toy Rafters (y=960)
    L.spawn('monitor', 3800, 960, { item: 'shoes' });
    L.spawn('conveyorbelt', 3940, 944, { w: 160, h: 16, dir: 1, speed: 1.4 });
    row(3960, 928, 6);
    L.spawn('elfbot', 4200, 960, { dir: -1 });
    L.spawn('candybumper', 4340, 908);
    arcRings(4400, 916, 52, Math.PI * 1.15, Math.PI * 1.85, 5);
    L.spawn('reindeerbot', 4580, 960, { dir: -1 });
    L.spawn('giftbox', 4740, 960, { color: 'green', reward: 'shield' });
    L.spawn('monitor', 4860, 960, { item: '1up' });

    // Lower Conveyor & Crumbling Gingerbread Wafer Speedway (y=1152)
    L.spawn('conveyorbelt', 3860, 1136, { w: 144, h: 16, dir: 1, speed: 1.3 });
    L.spawn('wafercrumble', 4048, 1152, { w: 72, h: 16 });
    L.spawn('wafercrumble', 4132, 1152, { w: 72, h: 16 });
    L.spawn('wafercrumble', 4216, 1152, { w: 72, h: 16 });
    L.spawn('wafercrumble', 4300, 1152, { w: 72, h: 16 });
    L.spawn('wafercrumble', 4384, 1152, { w: 76, h: 16 });
    row(4090, 1136, 6, 48);
    L.spawn('nutcracker', 4580, 1152, { dir: -1 });
    L.spawn('reindeerbot', 4780, 1152, { dir: -1 });
    L.spawn('giftbox', 4940, 1152, { color: 'red', reward: 'rings' });
    L.spawn('monitor', 5060, 1152, { item: 'shield' });

    // Zone 4: Rejoin -> Candy Cane Loop 2 -> Workshop Ascent
    for (let i = 0; i < 5; i++) {
      const rx = 5250 + i * 44;
      ring(rx, 1152 + (rx - 5220) * 0.5 - 16);
    }
    circleRings(5800, 1168, 94, 10);
    L.spawn('checkpoint', 6020, 1280);
    L.spawn('spring', 6170, 1280, { dir: 'up', color: 'red' });
    col(6170, 976, 4);
    row(6260, 868, 4);
    L.spawn('platform', 6360, 1088, { w: 64, amp: 180, period: 260, axis: 'y' });
    row(6240, 1264, 4);
    L.spawn('monitor', 6430, 1280, { item: 'shield' });
    L.spawn('spring', 6540, 1280, { dir: 'up', color: 'red' });

    // Zone 5: Upper Workshop Assembly Gauntlet (x 6620..8000, y=896)
    L.spawn('checkpoint', 6690, 896);
    L.spawn('conveyorbelt', 6760, 880, { w: 144, h: 16, dir: 1, speed: 1.4 });
    row(6780, 864, 5);
    L.spawn('elfbot', 7020, 896, { dir: -1 });
    L.spawn('snowglobebot', 7180, 822);
    L.spawn('giftbox', 7300, 896, { color: 'gold', reward: 'rings' });
    L.spawn('monitor', 7400, 896, { item: 'shield' });
    L.spawn('reindeerbot', 7560, 896, { dir: -1 });
    L.spawn('nutcracker', 7760, 896, { dir: -1 });
    row(7820, 880, 4);
    L.spawn('monitor', 7930, 896, { item: 'ring' });

    // Zone 6: Act 2 Boss Trigger — Egg-Santa's Mecha-Reindeer Sleigh (x 8000..8320, y=896)
    L.spawn('bosstrigger', 8000, 896, {
      x1: 8000, x2: 8320, floorY: 896, ceilY: 672, bossType: 'egg_sleigh',
    });

    L.finalize();
    return L;
  };

  G.LevelList = G.LevelList || [];
  G.registerLevel = G.registerLevel || function (fn) {
    if (G.LevelList.indexOf(fn) < 0) G.LevelList.push(fn);
  };
  G.registerLevel(G.buildNorthPoleLevel);
  G.registerLevel(G.buildNorthPoleAct2Level);
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
