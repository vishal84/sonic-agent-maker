// maker/blueprint.js — Canonical ZoneBlueprint (schemaVersion 1) compiler, immutable patch reducer,
// auto-repair & headless loop/physics validator, localStorage Zone Pack store, and JS module exporter.
// 100% DOM-free on load (localStorage and sprites are guarded for pure Node headless runs).
(function (G) {
  'use strict';

  const TAU = Math.PI * 2;
  const DEG = Math.PI / 180;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const STORAGE_KEY = 's3_custom_zones_v1';

  function deepClone(x) { return JSON.parse(JSON.stringify(x)); }
  function slugify(str) {
    const s = String(str || 'custom-zone').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return s || 'custom-zone';
  }

  // ------------------------------------------------ Curated Starter Blueprint Factory --
  const PRESET_STARTERS = {
    'green-hill': {
      name: 'EMERALD COAST ZONE', style: 'upbeat_island', key: 'C', scale: 'major', bpm: 138,
      badniks: [
        { id: 'moto_shell', name: 'Moto Shell', behavior: 'patrol_charge', stats: { speed: 1.2, chargeSpeed: 3.4, aggroRange: 140 }, attack: { type: 'none' }, sprite: { mode: 'composer', chassis: 'beetle', visor: 'twin_eyes', appendage: 'treads', weapon: 'none', palette: { primary: '#DA2424', shade: '#910000', highlight: '#FF6D48', accent: '#FFDA24', metal: '#B6B6DA', eye: '#48FFFF' } } },
        { id: 'breeze_wasp', name: 'Breeze Wasp', behavior: 'hover_sine', stats: { speed: 1.3, ampY: 16, patrolRange: 56 }, attack: { type: 'aimed_shot', speed: 2.4, interval: 120, color: '#FFDA24' }, sprite: { mode: 'composer', chassis: 'wasp', visor: 'twin_eyes', appendage: 'wings', weapon: 'cannon', palette: { primary: '#246DDA', shade: '#002491', highlight: '#48B6FF', accent: '#FFDA24', metal: '#DAFFFF', eye: '#FF4824' } } },
      ],
      boss: { id: 'egg_wrecker', name: 'Egg Wrecker', hp: 8, attachment: 'claws', palette: { primary: '#DA2424', shade: '#910000', accent: '#FFDA24', glow: '#48FF6D' }, arena: { width: 320, ceilH: 224, ledges: true }, phases: [
        { hpMin: 8, move: 'hover_sweep', speed: 1.7, attacks: [{ type: 'aimed_orb', interval: 85, speed: 2.5 }] },
        { hpMin: 4, move: 'figure8', speed: 2.3, attacks: [{ type: 'falling_platform_anvil', interval: 140 }, { type: 'spread_fan', count: 3, interval: 95, speed: 2.5 }] },
      ] },
    },
    'cyber-city': {
      name: 'NEON CIRCUIT ZONE', style: 'synthwave_city', key: 'A', scale: 'minor', bpm: 144,
      badniks: [
        { id: 'neon_drone', name: 'Neon Drone', behavior: 'hover_sine', stats: { speed: 1.5, ampY: 18, patrolRange: 64 }, attack: { type: 'aimed_shot', speed: 2.8, interval: 105, color: '#48FFFF' }, sprite: { mode: 'composer', chassis: 'drone', visor: 'visor_bar', appendage: 'jet', weapon: 'laser', palette: { primary: '#9124DA', shade: '#48006D', highlight: '#DA6DFF', accent: '#48FFFF', metal: '#B6B6DA', eye: '#FF48DA' } } },
        { id: 'volt_crawler', name: 'Volt Crawler', behavior: 'patrol_charge', stats: { speed: 1.3, chargeSpeed: 3.8, aggroRange: 150 }, attack: { type: 'spiky_top' }, sprite: { mode: 'composer', chassis: 'spider', visor: 'cyclops', appendage: 'spikes', weapon: 'claws', palette: { primary: '#2448B6', shade: '#00246D', highlight: '#4891FF', accent: '#48FFFF', metal: '#9191B6', eye: '#FF48DA' } } },
      ],
      boss: { id: 'egg_prism', name: 'Egg Prism', hp: 10, attachment: 'beam_emitter', palette: { primary: '#6D24B6', shade: '#240048', accent: '#48FFFF', glow: '#FF48DA' }, arena: { width: 320, ceilH: 224, ledges: true }, phases: [
        { hpMin: 10, move: 'hover_sweep', speed: 1.9, attacks: [{ type: 'aimed_orb', interval: 78, speed: 2.8 }, { type: 'orbit_shields', count: 4, interval: 220 }] },
        { hpMin: 6, move: 'figure8', speed: 2.4, attacks: [{ type: 'sweeping_beam', interval: 145, telegraph: 38 }, { type: 'spread_fan', count: 3, interval: 95, speed: 2.7 }] },
        { hpMin: 3, move: 'swoop_dash', speed: 2.9, attacks: [{ type: 'spread_fan', count: 5, interval: 88, speed: 2.8 }, { type: 'summon_badnik', badnikId: 'neon_drone', interval: 230 }] },
      ] },
    },
    'emerald-jungle': {
      name: 'EMERALD CANOPY ZONE', style: 'mystic_ruins', key: 'D', scale: 'dorian', bpm: 132,
      badniks: [
        { id: 'vine_wasp', name: 'Vine Wasp', behavior: 'dive_bomber', stats: { speed: 1.4, aggroRange: 150, patrolRange: 56 }, attack: { type: 'drop_bomb', speed: 2.2, interval: 115, color: '#B6FF48' }, sprite: { mode: 'composer', chassis: 'wasp', visor: 'twin_eyes', appendage: 'wings', weapon: 'cannon', palette: { primary: '#249124', shade: '#004824', highlight: '#6DDA48', accent: '#FFDA24', metal: '#91B691', eye: '#FF4824' } } },
        { id: 'moss_hopper', name: 'Moss Hopper', behavior: 'hopper', stats: { speed: 1.3, jumpPower: 5.5, cooldown: 80 }, attack: { type: 'none' }, sprite: { mode: 'composer', chassis: 'crab', visor: 'twin_eyes', appendage: 'legs', weapon: 'claws', palette: { primary: '#916D24', shade: '#482400', highlight: '#DA9148', accent: '#48FF6D', metal: '#B6B691', eye: '#FFDA24' } } },
      ],
      boss: { id: 'egg_totem', name: 'Egg Totem', hp: 10, attachment: 'turret', palette: { primary: '#249148', shade: '#004824', accent: '#FFDA24', glow: '#B6FF48' }, arena: { width: 320, ceilH: 224, ledges: true }, phases: [
        { hpMin: 10, move: 'hover_sweep', speed: 1.8, attacks: [{ type: 'falling_platform_anvil', interval: 120 }, { type: 'aimed_orb', interval: 80, speed: 2.6 }] },
        { hpMin: 5, move: 'slam_bounce', speed: 2.2, attacks: [{ type: 'floor_shockwave', interval: 130 }, { type: 'spread_fan', count: 4, interval: 96, speed: 2.6 }] },
      ] },
    },
    'starlight-ruins': {
      name: 'STARLIGHT RUIN ZONE', style: 'funk_night', key: 'E', scale: 'dorian', bpm: 136,
      badniks: [
        { id: 'astro_orb', name: 'Astro Orb', behavior: 'orbit_shield', stats: { speed: 1.2, aggroRange: 135, patrolRange: 44 }, attack: { type: 'shield_orbs', count: 4, color: '#FFDA48' }, sprite: { mode: 'composer', chassis: 'spinner', visor: 'cyclops', appendage: 'orbs', weapon: 'none', palette: { primary: '#4848B6', shade: '#24246D', highlight: '#9191FF', accent: '#FFDA48', metal: '#DADAFF', eye: '#48FFFF' } } },
        { id: 'relic_golem', name: 'Relic Golem', behavior: 'turret', stats: { speed: 0.8, aggroRange: 170 }, attack: { type: 'spread_shot', count: 3, speed: 2.4, interval: 125, color: '#FFDA48' }, sprite: { mode: 'composer', chassis: 'golem', visor: 'visor_bar', appendage: 'treads', weapon: 'cannon', palette: { primary: '#6D4891', shade: '#240048', highlight: '#B691DA', accent: '#FFDA48', metal: '#B6B6DA', eye: '#FF4824' } } },
      ],
      boss: { id: 'egg_astrolabe', name: 'Egg Astrolabe', hp: 10, attachment: 'shield_orbs', palette: { primary: '#4848B6', shade: '#240048', accent: '#FFDA48', glow: '#48FFFF' }, arena: { width: 320, ceilH: 224, ledges: true }, phases: [
        { hpMin: 10, move: 'orbit_center', speed: 1.8, attacks: [{ type: 'orbit_shields', count: 4, interval: 200 }, { type: 'aimed_orb', interval: 78, speed: 2.7 }] },
        { hpMin: 5, move: 'figure8', speed: 2.5, attacks: [{ type: 'sweeping_beam', interval: 145, telegraph: 36 }, { type: 'spread_fan', count: 5, interval: 96, speed: 2.6 }] },
      ] },
    },
    'sky-sanctuary': {
      name: 'SKY SANCTUARY ZONE', style: 'upbeat_island', key: 'G', scale: 'major', bpm: 140,
      badniks: [
        { id: 'cloud_rob', name: 'Cloud Lancer', behavior: 'dive_bomber', stats: { speed: 1.5, aggroRange: 155, patrolRange: 64 }, attack: { type: 'aimed_shot', speed: 2.7, interval: 110, color: '#FFFF91' }, sprite: { mode: 'composer', chassis: 'wasp', visor: 'visor_bar', appendage: 'wings', weapon: 'drill', palette: { primary: '#DA6D24', shade: '#912400', highlight: '#FFB66D', accent: '#FFFF91', metal: '#FFFFFF', eye: '#48FFFF' } } },
        { id: 'marble_guard', name: 'Marble Guard', behavior: 'patrol_charge', stats: { speed: 1.1, chargeSpeed: 3.3, aggroRange: 135 }, attack: { type: 'projectile', speed: 2.5, interval: 120, color: '#48FFFF' }, sprite: { mode: 'composer', chassis: 'golem', visor: 'cyclops', appendage: 'legs', weapon: 'cannon', palette: { primary: '#91B6DA', shade: '#486D91', highlight: '#FFFFFF', accent: '#FFDA48', metal: '#DADAFF', eye: '#DA2424' } } },
      ],
      boss: { id: 'egg_paladin', name: 'Egg Paladin', hp: 10, attachment: 'drill', palette: { primary: '#DA6D24', shade: '#6D2400', accent: '#FFFF91', glow: '#48FFFF' }, arena: { width: 320, ceilH: 224, ledges: true }, phases: [
        { hpMin: 10, move: 'hover_sweep', speed: 1.9, attacks: [{ type: 'aimed_orb', interval: 76, speed: 2.8 }] },
        { hpMin: 5, move: 'swoop_dash', speed: 2.7, attacks: [{ type: 'falling_platform_anvil', interval: 135 }, { type: 'spread_fan', count: 4, interval: 90, speed: 2.7 }] },
      ] },
    },
    'toxic-factory': {
      name: 'TOXIC FOUNDRY ZONE', style: 'industrial_rock', key: 'F', scale: 'phrygian', bpm: 148,
      badniks: [
        { id: 'sludge_bot', name: 'Sludge Bot', behavior: 'burrow_leap', stats: { speed: 1.2, ampY: 18 }, attack: { type: 'drop_bomb', speed: 2.2, interval: 100, color: '#91FF24' }, sprite: { mode: 'composer', chassis: 'crawler', visor: 'cyclops', appendage: 'spikes', weapon: 'none', palette: { primary: '#6D6D24', shade: '#242400', highlight: '#B6DA24', accent: '#91FF24', metal: '#6D6D91', eye: '#FF4824' } } },
        { id: 'hazard_turret', name: 'Hazard Turret', behavior: 'turret', stats: { aggroRange: 175 }, attack: { type: 'spread_shot', count: 3, speed: 2.6, interval: 115, color: '#91FF24' }, sprite: { mode: 'composer', chassis: 'turret', visor: 'visor_bar', appendage: 'treads', weapon: 'cannon', palette: { primary: '#48486D', shade: '#242448', highlight: '#9191B6', accent: '#91FF24', metal: '#B6B6DA', eye: '#FFDA24' } } },
      ],
      boss: { id: 'egg_reactor', name: 'Egg Reactor', hp: 12, attachment: 'dropper', palette: { primary: '#48486D', shade: '#242448', accent: '#91FF24', glow: '#91FF24' }, arena: { width: 320, ceilH: 224, ledges: true }, phases: [
        { hpMin: 12, move: 'hover_sweep', speed: 1.8, attacks: [{ type: 'falling_platform_anvil', interval: 115 }, { type: 'aimed_orb', interval: 78, speed: 2.8 }] },
        { hpMin: 7, move: 'slam_bounce', speed: 2.4, attacks: [{ type: 'floor_shockwave', interval: 115 }, { type: 'summon_badnik', badnikId: 'sludge_bot', interval: 220 }] },
        { hpMin: 3, move: 'figure8', speed: 2.9, attacks: [{ type: 'sweeping_beam', interval: 135, telegraph: 36 }, { type: 'spread_fan', count: 5, interval: 86, speed: 2.8 }] },
      ] },
    },
    'sunken-temple': {
      name: 'SUNKEN TEMPLE ZONE', style: 'funk_night', key: 'C', scale: 'dorian', bpm: 130,
      badniks: [
        { id: 'reef_shark', name: 'Reef Shark', behavior: 'hover_sine', stats: { speed: 1.4, ampY: 14, patrolRange: 76 }, attack: { type: 'projectile', speed: 2.5, interval: 115, color: '#48FFDA' }, sprite: { mode: 'composer', chassis: 'shark', visor: 'twin_eyes', appendage: 'jet', weapon: 'drill', palette: { primary: '#246DB6', shade: '#00246D', highlight: '#48B6FF', accent: '#48FFDA', metal: '#B6FFFF', eye: '#FFDA24' } } },
        { id: 'coral_crab', name: 'Coral Crab', behavior: 'patrol_walk', stats: { speed: 1.1, patrolRange: 64 }, attack: { type: 'spread_shot', count: 3, speed: 2.2, interval: 130, color: '#48FFDA' }, sprite: { mode: 'composer', chassis: 'crab', visor: 'twin_eyes', appendage: 'legs', weapon: 'claws', palette: { primary: '#9148B6', shade: '#48246D', highlight: '#DA91FF', accent: '#48FFDA', metal: '#B6B6DA', eye: '#FFDA24' } } },
      ],
      boss: { id: 'egg_nautilus', name: 'Egg Nautilus', hp: 10, attachment: 'shield_orbs', palette: { primary: '#246D91', shade: '#002448', accent: '#48FFDA', glow: '#48FFDA' }, arena: { width: 320, ceilH: 224, ledges: true }, phases: [
        { hpMin: 10, move: 'orbit_center', speed: 1.8, attacks: [{ type: 'orbit_shields', count: 4, interval: 210 }, { type: 'aimed_orb', interval: 80, speed: 2.6 }] },
        { hpMin: 5, move: 'figure8', speed: 2.4, attacks: [{ type: 'spread_fan', count: 4, interval: 90, speed: 2.6 }, { type: 'sweeping_beam', interval: 150, telegraph: 38 }] },
      ] },
    },
    'sunset-desert': {
      name: 'SUNSET CANYON ZONE', style: 'industrial_rock', key: 'D', scale: 'phrygian', bpm: 142,
      badniks: [
        { id: 'dune_beetle', name: 'Dune Beetle', behavior: 'patrol_charge', stats: { speed: 1.3, chargeSpeed: 3.7, aggroRange: 145 }, attack: { type: 'none' }, sprite: { mode: 'composer', chassis: 'beetle', visor: 'visor_bar', appendage: 'treads', weapon: 'drill', palette: { primary: '#DA6D24', shade: '#6D2400', highlight: '#FFB648', accent: '#FFFF91', metal: '#B6916D', eye: '#48FFFF' } } },
        { id: 'sand_hopper', name: 'Sand Hopper', behavior: 'hopper', stats: { speed: 1.4, jumpPower: 5.6, cooldown: 75 }, attack: { type: 'aimed_shot', speed: 2.5, interval: 120, color: '#FFDA48' }, sprite: { mode: 'composer', chassis: 'spider', visor: 'twin_eyes', appendage: 'legs', weapon: 'claws', palette: { primary: '#B64824', shade: '#6D0000', highlight: '#FF9148', accent: '#FFDA48', metal: '#DA916D', eye: '#48FFFF' } } },
      ],
      boss: { id: 'egg_pharaoh', name: 'Egg Pharaoh', hp: 10, attachment: 'drill', palette: { primary: '#DA9124', shade: '#6D2400', accent: '#FFFF91', glow: '#FF6D24' }, arena: { width: 320, ceilH: 224, ledges: true }, phases: [
        { hpMin: 10, move: 'hover_sweep', speed: 1.9, attacks: [{ type: 'falling_platform_anvil', interval: 120 }, { type: 'aimed_orb', interval: 80, speed: 2.7 }] },
        { hpMin: 5, move: 'slam_bounce', speed: 2.4, attacks: [{ type: 'floor_shockwave', interval: 115 }, { type: 'spread_fan', count: 4, interval: 90, speed: 2.7 }] },
      ] },
    },
  };

  function createStarterBlueprint(presetKey, opts) {
    opts = opts || {};
    const key = (presetKey && PRESET_STARTERS[presetKey]) ? presetKey : 'cyber-city';
    const st = PRESET_STARTERS[key];
    const themePreset = (G.MakerThemes && G.MakerThemes.PRESETS[key]) || G.MakerThemes.PRESETS['cyber-city'];
    const themeCopy = deepClone(themePreset);
    const id = slugify(opts.id || (key + '-' + (opts.act || 1)));
    themeCopy.id = 'custom_' + id.replace(/-/g, '_');
    const b1 = st.badniks[0].id, b2 = st.badniks[1].id;

    return {
      schemaVersion: 1,
      id,
      meta: {
        name: (opts.name || st.name).toUpperCase(),
        act: opts.act || 1,
        snowboardIntro: !!opts.snowboardIntro,
        darkMechanic: !!opts.darkMechanic,
        darkStartX: 1600,
        lightDuration: 780,
      },
      theme: themeCopy,
      music: {
        level: { mode: 'synth', style: st.style, key: st.key, scale: st.scale, bpm: st.bpm, seed: 42 },
        boss: { mode: 'synth', style: 'boss_epic', key: st.key, scale: 'minor', bpm: Math.min(164, st.bpm + 16), seed: 99 },
      },
      badniks: deepClone(st.badniks),
      boss: deepClone(st.boss),
      segments: [
        {
          id: 'seg_1', kind: 'flat', len: 680, material: 'ground',
          rings: { pattern: 'row', count: 5, dx: 180 },
          badniks: [{ id: b1, dx: 480 }],
          spawns: [{ type: 'monitor', dx: 360, item: 'ring' }],
        },
        {
          id: 'seg_2', kind: 'slope', len: 560, dy: 128, curve: 'wave', material: 'ground',
          rings: { pattern: 'slope', count: 6, dx: 90 },
          badniks: [{ id: b2, dx: 340, dy: -56 }],
          spawns: [{ type: 'checkpoint', dx: 510 }],
        },
        {
          id: 'seg_3', kind: 'loop', r: 96, runupLen: 300, runupDrop: 144,
          material: 'accent', rings: true, speedShoes: true,
          badniks: [{ id: b1, dx: 720 }],
        },
        {
          id: 'seg_4', kind: 'split_path', len: 920, upperDy: -176, entrySpring: 'yellow',
          material: 'ground',
          upper: { badniks: [b2], monitors: ['1up'], rings: 6 },
          lower: { badniks: [b1], hazard: 'spikes', monitors: ['shield'], rings: 5 },
        },
        {
          id: 'seg_5', kind: 'gap_bridge', len: 420, depth: 64,
          bridgeType: 'crumble', hazard: key === 'toxic-factory' ? 'lava' : 'spikes',
          catchFloor: true, rings: 5,
          spawns: [{ type: 'checkpoint', dx: 390 }],
        },
        {
          id: 'seg_6', kind: 'loop', r: 112, runupLen: 340, runupDrop: 160,
          material: 'accent', rings: true, speedShoes: true,
          badniks: [{ id: b2, dx: 790, dy: -56 }],
        },
        {
          id: 'seg_7', kind: 'terraces', steps: 3, stepLen: 260, stepDy: -96,
          material: 'ground', springs: true,
          badniks: [{ id: b1, dx: 160 }, { id: b2, dx: 520, dy: -56 }],
          spawns: [{ type: 'monitor', dx: 680, item: 'ring' }],
        },
        {
          id: 'seg_8', kind: 'boss_arena', width: 320, ceilH: 224,
          bossId: st.boss.id, ledges: true, material: 'accent',
        },
      ],
    };
  }

  // ------------------------------------------------ Sanitize & Auto-Repair Blueprint --
  function sanitizeAndRepair(rawBp) {
    const bp = deepClone(rawBp || createStarterBlueprint('cyber-city'));
    const autoFixes = [];
    bp.schemaVersion = 1;
    bp.id = slugify(bp.id || (bp.meta && bp.meta.name) || 'custom-zone');
    bp.meta = Object.assign({
      name: 'CUSTOM ZONE', act: 1, snowboardIntro: false,
      darkMechanic: false, darkStartX: 1600, lightDuration: 780,
    }, bp.meta || {});
    bp.meta.name = String(bp.meta.name || 'CUSTOM ZONE').toUpperCase().slice(0, 28);
    bp.meta.act = clamp((bp.meta.act | 0) || 1, 1, 9);

    // Theme normalization & Genesis quantization
    const themeId = 'custom_' + bp.id.replace(/-/g, '_');
    bp.theme = G.MakerThemes
      ? G.MakerThemes.normalizeTheme(themeId, Object.assign({}, bp.theme || {}, { id: themeId }))
      : Object.assign({ id: themeId }, bp.theme || {});

    // Badniks
    if (!Array.isArray(bp.badniks) || !bp.badniks.length) {
      bp.badniks = deepClone(PRESET_STARTERS['cyber-city'].badniks);
      autoFixes.push('Added default zone badniks');
    }
    const validBadnikIds = new Set();
    bp.badniks = bp.badniks.slice(0, 6).map((b, idx) => {
      const id = slugify(b.id || b.name || ('badnik_' + (idx + 1))).replace(/-/g, '_');
      validBadnikIds.add(id);
      return Object.assign({
        id,
        name: b.name || ('Badnik ' + (idx + 1)),
        behavior: b.behavior || 'patrol_walk',
        stats: Object.assign({ speed: 1.2, chargeSpeed: 3.4, aggroRange: 140, patrolRange: 64, ampY: 16 }, b.stats || {}),
        attack: Object.assign({ type: 'none', speed: 2.5, interval: 110 }, b.attack || {}),
        sprite: Object.assign({ mode: 'composer', chassis: 'beetle', visor: 'twin_eyes', appendage: 'treads', weapon: 'none' }, b.sprite || {}),
      }, b, { id });
    });

    // Boss
    if (!bp.boss || typeof bp.boss !== 'object') {
      bp.boss = deepClone(PRESET_STARTERS['cyber-city'].boss);
      autoFixes.push('Added default Robotnik boss');
    }
    bp.boss.id = slugify(bp.boss.id || bp.boss.name || 'egg_custom').replace(/-/g, '_');
    bp.boss.name = String(bp.boss.name || 'Egg Machine').slice(0, 28);
    bp.boss.hp = clamp((bp.boss.hp | 0) || 8, 4, 16);
    if (!Array.isArray(bp.boss.phases) || !bp.boss.phases.length) {
      bp.boss.phases = [
        { hpMin: bp.boss.hp, move: 'hover_sweep', speed: 1.8, attacks: [{ type: 'aimed_orb', interval: 80, speed: 2.6 }] },
        { hpMin: Math.max(1, Math.floor(bp.boss.hp / 2)), move: 'figure8', speed: 2.4, attacks: [{ type: 'spread_fan', count: 3, interval: 90, speed: 2.6 }] },
      ];
      autoFixes.push('Added default boss phases');
    }
    bp.boss.phases.sort((a, b) => (b.hpMin || 1) - (a.hpMin || 1));

    // Music
    bp.music = Object.assign({
      level: { mode: 'synth', style: 'synthwave_city', key: 'C', scale: 'minor', bpm: 138, seed: 42 },
      boss: { mode: 'synth', style: 'boss_epic', key: 'C', scale: 'minor', bpm: 156, seed: 99 },
    }, bp.music || {});

    // Segments
    if (!Array.isArray(bp.segments) || !bp.segments.length) {
      bp.segments = deepClone(createStarterBlueprint('cyber-city').segments);
      autoFixes.push('Restored default segments');
    }

    // Separate boss arenas so exactly one sits at the end
    const nonBoss = [];
    let bossSeg = null;
    for (let i = 0; i < bp.segments.length; i++) {
      const seg = bp.segments[i];
      if (!seg || typeof seg !== 'object') continue;
      if (seg.kind === 'boss_arena') { bossSeg = seg; continue; }
      nonBoss.push(seg);
    }
    if (!nonBoss.length) nonBoss.push({ id: 'seg_1', kind: 'flat', len: 640, material: 'ground' });
    if (!bossSeg) {
      bossSeg = { id: 'seg_boss', kind: 'boss_arena', width: 320, ceilH: 224, bossId: bp.boss.id, ledges: true, material: 'accent' };
      autoFixes.push('Appended missing Boss Arena segment');
    }
    bossSeg.width = Math.max(320, clamp((bossSeg.width | 0) || 320, 320, 480));
    bossSeg.ceilH = Math.max(204, clamp((bossSeg.ceilH | 0) || 224, 204, 280));
    bossSeg.bossId = bp.boss.id;

    const allSegs = nonBoss.concat([bossSeg]);
    const fallbackBadnik = bp.badniks[0].id;
    let estY = 480;
    for (let i = 0; i < allSegs.length; i++) {
      const s = allSegs[i];
      if (!s.id) s.id = 'seg_' + (i + 1);
      if (s.kind === 'loop') {
        s.r = s.r >= 104 ? 112 : 96;
        const minDrop = s.r === 112 ? 152 : 136;
        const minRun = s.r === 112 ? 320 : 280;
        if ((s.runupDrop || 0) < minDrop) { s.runupDrop = minDrop; autoFixes.push(`Increased ${s.id} loop run-up drop to ${minDrop}px`); }
        if ((s.runupLen || 0) < minRun) { s.runupLen = minRun; autoFixes.push(`Increased ${s.id} loop run-up length to ${minRun}px`); }
        estY += s.runupDrop;
      } else if (s.kind === 'slope') {
        s.len = clamp((s.len | 0) || 480, 180, 1200);
        s.dy = clamp(s.dy || 0, -180, 260);
        if (estY + s.dy > 1220) { s.dy = 1220 - estY; autoFixes.push(`Clamped ${s.id} slope floor within level height`); }
        if (estY + s.dy < 280) { s.dy = 280 - estY; }
        estY += s.dy;
      } else if (s.kind === 'terraces') {
        s.steps = clamp((s.steps | 0) || 3, 2, 5);
        s.stepLen = clamp((s.stepLen | 0) || 260, 180, 420);
        s.stepDy = clamp(s.stepDy !== undefined ? s.stepDy : -96, -112, 112);
        if (estY + s.steps * s.stepDy < 320) s.stepDy = -Math.max(48, Math.floor((estY - 320) / s.steps));
        if (estY + s.steps * s.stepDy > 1240) s.stepDy = Math.max(48, Math.floor((1240 - estY) / s.steps));
        estY += s.steps * s.stepDy;
      } else if (s.kind === 'launch_shaft') {
        s.rise = clamp((s.rise | 0) || 280, 140, 440);
        if (estY - s.rise < 320) s.rise = Math.max(140, estY - 320);
        estY -= s.rise;
      } else if (s.kind === 'flat' || s.kind === 'split_path' || s.kind === 'gap_bridge') {
        s.len = clamp((s.len | 0) || 640, 240, 1400);
        // Prevent height runaway before later loops
        if (estY > 1120 && i < allSegs.length - 2 && s.kind === 'flat') {
          // fine — launch shaft or terraces can lift
        }
      }
      // Clean orphan badnik IDs
      if (Array.isArray(s.badniks)) {
        s.badniks = s.badniks.slice(0, 6).map((b) => {
          const obj = typeof b === 'string' ? { id: b, dx: 240 } : Object.assign({}, b);
          if (!validBadnikIds.has(obj.id)) obj.id = fallbackBadnik;
          return obj;
        });
      }
    }
    bp.segments = allSegs;
    return { bp, autoFixes };
  }

  // ------------------------------------------------ Blueprint -> G.Level Compiler --
  function compileBlueprint(rawBp, opts) {
    opts = opts || {};
    const { bp, autoFixes } = sanitizeAndRepair(rawBp);

    // 1. Register theme, badniks, boss, sprites, music
    if (G.registerTheme) G.registerTheme(bp.theme.id, bp.theme);
    if (G.MakerBadniks) for (const b of bp.badniks) G.MakerBadniks.register(b);
    if (G.MakerBosses) G.MakerBosses.register(bp.boss);
    if (G.MakerSprites) G.MakerSprites.compileBlueprintSprites(bp);

    const lvlCue = 'maker_' + bp.id + '_lvl';
    const bossCue = 'maker_' + bp.id + '_boss';
    const musicCue = G.MakerMusic ? G.MakerMusic.register(lvlCue, bp.music.level, opts.audio) : 'level';
    const bossMusicCue = G.MakerMusic ? G.MakerMusic.register(bossCue, bp.music.boss, opts.audio) : 'boss';

    // Pre-calculate total width & vertical bounds so L.height always fits comfortably
    let estW = 320, curY = 480, minY = 480, maxY = 480;
    for (const s of bp.segments) {
      if (s.kind === 'loop') {
        const R = s.r + 28;
        estW += s.runupLen + R * 2 + 260;
        curY += s.runupDrop;
      } else if (s.kind === 'terraces') {
        estW += s.steps * s.stepLen + 120;
        curY += s.steps * s.stepDy;
      } else if (s.kind === 'launch_shaft') {
        estW += 420;
        curY -= s.rise;
      } else if (s.kind === 'boss_arena') {
        estW += 360 + s.width + 320;
      } else {
        estW += (s.len || 640);
        if (s.kind === 'slope') curY += (s.dy || 0);
      }
      if (curY < minY) minY = curY;
      if (curY > maxY) maxY = curY;
    }
    const yShift = minY < 340 ? (340 - minY) : 0;
    const startY = 480 + yShift;
    const H = Math.max(1536, maxY + yShift + 380);
    const W = Math.max(2400, estW + 400);

    const L = new G.Level({ width: W, height: H, name: bp.meta.name, act: bp.meta.act });
    L.id = bp.id;
    L.theme = bp.theme.id;
    L.night = !!(bp.theme.lighting && bp.theme.lighting.night);
    L.blizzard = bp.theme.weather === 'blizzard';
    L.darkMechanic = !!bp.meta.darkMechanic;
    L.darkStartX = bp.meta.darkStartX || 1600;
    L.lightDuration = bp.meta.lightDuration || 780;
    L.snowboardIntro = !!bp.meta.snowboardIntro;
    L.music = musicCue;
    L.bossMusic = bossMusicCue;
    if (bp.theme.backdrop && bp.theme.backdrop.caveMouthX !== undefined) {
      L.caveMouthX = bp.theme.backdrop.caveMouthX;
    }
    L.start = { x: 96, y: startY - 24 };
    L.blueprint = bp;
    L.blueprintId = bp.id;
    L.segmentMap = [];

    const ring = (x, y) => L.spawn('ring', Math.round(x), Math.round(y));
    const row = (x, y, n, dx) => { dx = dx || 24; for (let i = 0; i < n; i++) ring(x + i * dx, y); };
    const col = (x, y, n, dy) => { dy = dy || 24; for (let i = 0; i < n; i++) ring(x, y + i * dy); };
    const circleRings = (cx, cy, r, n) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU - Math.PI / 2;
        ring(cx + r * Math.cos(a), cy + r * Math.sin(a));
      }
    };
    const wavePts = (x0, y0, x1, y1, n) => {
      const out = [[x0, y0]];
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        out.push([
          Math.round((x0 + (x1 - x0) * t) * 100) / 100,
          Math.round((y0 + (y1 - y0) * (1 - Math.cos(Math.PI * t)) * 0.5) * 100) / 100,
        ]);
      }
      return out;
    };

    const pendingGroundSpawns = [];
    const scheduleSpawn = (type, x, yHint, props, aerial) => {
      pendingGroundSpawns.push({ type, x: Math.round(x), yHint: Math.round(yHint), props: props || {}, aerial: !!aerial });
    };
    const isAerialBadnik = (bid) => {
      const def = bp.badniks.find((b) => b.id === bid);
      return !!(def && (def.behavior === 'hover_sine' || def.behavior === 'dive_bomber' || def.behavior === 'orbit_shield'));
    };

    // Lead-in solid shelf behind x=0
    let cx = 0, cy = startY;
    L.ground([[-64, cy], [0, cy]], { kind: 'ground' });
    const isCavern = bp.theme.backdrop && bp.theme.backdrop.mode === 'cavern';
    const caveStart = isCavern ? -64 : ((bp.theme.backdrop && bp.theme.backdrop.mode === 'hybrid') ? (L.caveMouthX || 3200) : Infinity);

    const addCeilingIfCavern = (x1, x2, floorRefY, hClear) => {
      const clear = hClear || 280;
      if (x2 <= caveStart) return;
      const sx = Math.max(x1, caveStart);
      const ceilY = Math.max(48, floorRefY - clear);
      L.ceiling([[sx, ceilY], [(sx + x2) * 0.5, ceilY - 12], [x2, ceilY]], -64, { kind: 'rock' });
    };

    let arenaX2 = W - 320;
    let darkSwitchX = L.darkStartX + 420;

    for (let si = 0; si < bp.segments.length; si++) {
      const s = bp.segments[si];
      const segX1 = cx, segY1 = cy;
      const mat = s.material || 'ground';

      if (s.kind === 'flat') {
        const x2 = cx + s.len;
        L.ground([[cx, cy], [x2, cy]], { kind: mat });
        addCeilingIfCavern(cx, x2, cy, 270);
        if (s.rings) {
          const cnt = clamp((s.rings.count | 0) || 5, 1, 12);
          row(cx + (s.rings.dx || 140), cy - 16, cnt, 24);
        }
        L.decorate('crystal', cx + s.len * 0.5, cy, { size: 12 });
        if (Array.isArray(s.badniks)) {
          for (const b of s.badniks) {
            const bx = cx + clamp(b.dx || (s.len * 0.6), 80, s.len - 60);
            const air = isAerialBadnik(b.id);
            scheduleSpawn(b.id, bx, air ? cy + (b.dy || -58) : cy, { dir: -1 }, air);
          }
        }
        if (Array.isArray(s.spawns)) {
          for (const sp of s.spawns) scheduleSpawn(sp.type, cx + clamp(sp.dx || 240, 48, s.len - 48), cy, sp, false);
        }
        cx = x2;
      } else if (s.kind === 'slope') {
        const x2 = cx + s.len, y2 = cy + (s.dy || 0);
        const pts = s.curve === 'bump'
          ? [[cx, cy], [cx + s.len * 0.3, cy], [cx + s.len * 0.5, cy - 48], [cx + s.len * 0.7, y2], [x2, y2]]
          : (s.curve === 'linear' ? [[cx, cy], [x2, y2]] : wavePts(cx, cy, x2, y2, 10));
        L.ground(pts, { kind: mat });
        addCeilingIfCavern(cx, x2, Math.min(cy, y2), 290);
        const rCnt = (s.rings && s.rings.count) || 5;
        for (let i = 0; i < rCnt; i++) {
          const u = 0.16 + (i / Math.max(1, rCnt)) * 0.68;
          const rx = cx + s.len * u;
          const ry = s.curve === 'linear'
            ? cy + (y2 - cy) * u
            : cy + (y2 - cy) * (1 - Math.cos(Math.PI * u)) * 0.5;
          ring(rx, ry - 16);
        }
        if (Array.isArray(s.badniks)) {
          for (const b of s.badniks) {
            const u = clamp((b.dx || s.len * 0.55) / s.len, 0.15, 0.85);
            const bx = cx + s.len * u;
            const by = cy + (y2 - cy) * u;
            const air = isAerialBadnik(b.id);
            scheduleSpawn(b.id, bx, air ? by + (b.dy || -58) : by, { dir: -1 }, air);
          }
        }
        if (Array.isArray(s.spawns)) {
          for (const sp of s.spawns) {
            const bx = cx + clamp(sp.dx || s.len - 64, 48, s.len - 40);
            scheduleSpawn(sp.type, bx, y2, sp, false);
          }
        }
        cx = x2; cy = y2;
      } else if (s.kind === 'loop') {
        const r = s.r || 96, band = 28, R = r + band;
        const runEnd = cx + s.runupLen;
        const floorY = cy + s.runupDrop;
        const loopCX = runEnd + R + 76;
        const x2 = loopCX + R + 160;
        // Downhill run-up + long flat loop apron (both sides >= R + 60)
        L.ground([[cx, cy], [cx + 48, cy], [runEnd, floorY], [x2, floorY]], { kind: mat });
        addCeilingIfCavern(cx, x2, floorY - R * 2 - 40, 80);
        const lp = L.loop(loopCX, floorY - r, r);
        if (!L.loop1) L.loop1 = lp; else if (!L.loop2) L.loop2 = lp;
        // Decorative buttresses framing the loop
        L.poly([[loopCX - R - 70, floorY], [loopCX - R - 70, lp.cy + 44], [loopCX - R + 10, lp.cy - 34], [loopCX - R + 10, floorY]], { kind: 'rock', collide: false, deco: false });
        L.poly([[loopCX + R - 10, floorY], [loopCX + R - 10, lp.cy - 34], [loopCX + R + 70, lp.cy + 44], [loopCX + R + 70, floorY]], { kind: 'rock', collide: false, deco: false });
        if (s.speedShoes) scheduleSpawn('monitor', cx + 32, cy, { item: 'shoes' }, false);
        // Run-up slope rings
        for (let i = 0; i < 4; i++) {
          const u = 0.25 + i * 0.16;
          const rx = cx + 48 + (runEnd - (cx + 48)) * u;
          const ry = cy + (floorY - cy) * u;
          ring(rx, ry - 16);
        }
        if (s.rings !== false) circleRings(loopCX, lp.cy, r - 18, r === 112 ? 10 : 8);
        row(loopCX + R + 24, floorY - 16, 4, 24);
        if (Array.isArray(s.badniks)) {
          for (const b of s.badniks) {
            const bx = clamp(cx + (b.dx || (x2 - cx - 72)), loopCX + R + 40, x2 - 48);
            const air = isAerialBadnik(b.id);
            scheduleSpawn(b.id, bx, air ? floorY + (b.dy || -58) : floorY, { dir: -1 }, air);
          }
        }
        cx = x2; cy = floorY;
      } else if (s.kind === 'split_path') {
        const x2 = cx + s.len;
        const upperY = cy + (s.upperDy || -176);
        // Lower route solid floor
        L.ground([[cx, cy], [x2, cy]], { kind: mat });
        addCeilingIfCavern(cx, x2, upperY, 210);
        // Entry spring up to upper deck
        scheduleSpawn('spring', cx + 48, cy, { dir: 'up', color: s.entrySpring || 'yellow' }, false);
        // Upper one-way landing lip + solid deck
        L.slab(cx + 88, upperY, 128, 18, { kind: 'accent' });
        L.poly([[cx + 216, upperY], [x2 - 84, upperY], [x2 - 84, upperY + 40], [cx + 216, upperY + 40]], { kind: 'accent' });
        // Upper contents
        const up = s.upper || {};
        row(cx + 240, upperY - 16, clamp(up.rings || 6, 3, 10), 26);
        if (Array.isArray(up.badniks)) {
          up.badniks.forEach((bid, idx) => {
            const id = typeof bid === 'string' ? bid : bid.id;
            const air = isAerialBadnik(id);
            scheduleSpawn(id, cx + 360 + idx * 180, air ? upperY - 56 : upperY, { dir: -1 }, air);
          });
        }
        if (Array.isArray(up.monitors)) {
          up.monitors.forEach((item, idx) => scheduleSpawn('monitor', x2 - 140 - idx * 60, upperY, { item }, false));
        }
        // Lower contents
        const lo = s.lower || {};
        row(cx + 260, cy - 16, clamp(lo.rings || 5, 3, 10), 26);
        if (lo.hazard === 'spikes') scheduleSpawn('spikes', cx + s.len * 0.48, cy, {}, false);
        if (Array.isArray(lo.badniks)) {
          lo.badniks.forEach((bid, idx) => {
            const id = typeof bid === 'string' ? bid : bid.id;
            const air = isAerialBadnik(id);
            scheduleSpawn(id, cx + 300 + idx * 200, air ? cy - 56 : cy, { dir: -1 }, air);
          });
        }
        if (Array.isArray(lo.monitors)) {
          lo.monitors.forEach((item, idx) => scheduleSpawn('monitor', x2 - 140 - idx * 60, cy, { item }, false));
        }
        cx = x2;
      } else if (s.kind === 'gap_bridge') {
        const x2 = cx + s.len;
        const depth = clamp(s.depth || 64, 36, 112);
        const basinY = cy + depth;
        const bStart = cx + 56, bEnd = x2 - 84;
        // Gentle entry + exit slopes so Sonic can NEVER soft-lock in the basin
        L.ground([[cx, cy], [bStart, cy], [bStart + 28, basinY], [bEnd - 36, basinY], [bEnd + 16, cy], [x2, cy]], { kind: 'rock' });
        addCeilingIfCavern(cx, x2, cy, 260);
        const span = Math.max(80, bEnd - bStart);
        if (s.bridgeType === 'moving_platform') {
          L.spawn('platform', Math.round((bStart + bEnd) * 0.5), cy, { w: 64, amp: Math.round(span * 0.34), period: 200, axis: 'x' });
        } else if (s.bridgeType === 'slab') {
          for (let bx = bStart + 12; bx < bEnd - 64; bx += 116) L.slab(bx, cy, 88, 16, { kind: 'accent' });
        } else {
          // Crumbling blocks bridge
          for (let bx = bStart; bx < bEnd - 40; bx += 76) L.spawn('crumbleblock', Math.round(bx), cy, { w: 68, h: 16 });
        }
        if (s.hazard === 'lava') {
          for (let lx = bStart + 28; lx < bEnd - 44; lx += 80) {
            L.spawn('lavapool', Math.round(lx), basinY - 22, { w: Math.min(80, bEnd - 36 - lx), h: 24 });
          }
        } else if (s.hazard === 'spikes') {
          L.spawn('spikes', Math.round((bStart + bEnd) * 0.5), basinY);
        }
        row(bStart + 32, cy - 16, clamp(s.rings || 5, 3, 8), Math.max(24, Math.floor((span - 64) / 5)));
        if (Array.isArray(s.spawns)) {
          for (const sp of s.spawns) scheduleSpawn(sp.type, cx + clamp(sp.dx || (s.len - 40), 24, s.len - 24), cy, sp, false);
        }
        cx = x2;
      } else if (s.kind === 'terraces') {
        const steps = s.steps || 3, stepLen = s.stepLen || 260, stepDy = s.stepDy !== undefined ? s.stepDy : -96;
        for (let k = 0; k < steps; k++) {
          const sx = cx + k * stepLen;
          const nextY = cy + stepDy;
          if (stepDy < 0) {
            // Rising step: spring on current floor + one-way lip + solid terrace block
            L.ground([[sx, cy], [sx + 72, cy]], { kind: mat });
            if (s.springs !== false) scheduleSpawn('spring', sx + 32, cy, { dir: 'up', color: Math.abs(stepDy) > 100 ? 'red' : 'yellow' }, false);
            L.slab(sx + 40, nextY, 72, 16, { kind: 'accent' });
            L.ground([[sx + 72, nextY], [sx + stepLen, nextY]], { kind: mat });
          } else {
            L.ground([[sx, cy], [sx + 64, nextY], [sx + stepLen, nextY]], { kind: mat });
          }
          row(sx + 100, nextY - 16, 4, 24);
          cy = nextY;
        }
        const x2 = cx + steps * stepLen;
        addCeilingIfCavern(cx, x2, Math.min(segY1, cy), 250);
        if (Array.isArray(s.badniks)) {
          for (const b of s.badniks) {
            const bx = cx + clamp(b.dx || 160, 80, steps * stepLen - 60);
            const air = isAerialBadnik(b.id);
            scheduleSpawn(b.id, bx, air ? cy + (b.dy || -58) : cy, { dir: -1 }, air);
          }
        }
        if (Array.isArray(s.spawns)) {
          for (const sp of s.spawns) scheduleSpawn(sp.type, cx + clamp(sp.dx || (steps * stepLen - 48), 48, steps * stepLen - 32), cy, sp, false);
        }
        cx = x2;
      } else if (s.kind === 'launch_shaft') {
        const rise = s.rise || 260;
        const topY = cy - rise;
        L.ground([[cx, cy], [cx + 220, cy]], { kind: mat });
        scheduleSpawn('spring', cx + 80, cy, { dir: 'up', color: 'red' }, false);
        col(cx + 80, topY + 48, Math.min(5, Math.floor(rise / 44)), 32);
        L.spawn('platform', cx + 160, Math.round((cy + topY) * 0.5), { w: 64, amp: Math.round(rise * 0.45), period: 240, axis: 'y' });
        L.slab(cx + 180, topY, 120, 18, { kind: 'accent' });
        L.ground([[cx + 220, topY], [cx + 420, topY]], { kind: mat });
        addCeilingIfCavern(cx, cx + 420, topY, 240);
        cx += 420; cy = topY;
      } else if (s.kind === 'boss_arena') {
        // Pre-boss checkpoint + flat approach runway + 320+px vaulted Boss Arena
        const approach = 280;
        const arenaX1 = cx + approach;
        const arenaW = s.width || 320;
        arenaX2 = arenaX1 + arenaW;
        const ceilY = cy - (s.ceilH || 224);

        L.ground([[cx, cy], [arenaX2 + 320, cy]], { kind: s.material || 'accent' });
        L.block(arenaX2, ceilY - 64, 320, cy - ceilY + 96, { kind: 'rock' });
        L.ceiling([[cx, ceilY], [arenaX1, ceilY], [arenaX2 + 320, ceilY]], -64, { kind: 'rock' });

        scheduleSpawn('checkpoint', cx + 72, cy, {}, false);
        row(cx + 112, cy - 16, 4, 24);
        scheduleSpawn('monitor', cx + 228, cy, { item: 'ring' }, false);

        if (s.ledges !== false) {
          L.slab(arenaX1 + 24, cy - 58, 48, 12, { kind: 'accent' });
          L.slab(arenaX2 - 72, cy - 58, 48, 12, { kind: 'accent' });
        }
        L.decorate('crystal', arenaX1 + 20, cy, { size: 12 });
        L.decorate('crystal', arenaX2 - 20, cy, { size: 12 });
        L.spawn('bosstrigger', arenaX1, cy, {
          x1: arenaX1, x2: arenaX2, floorY: cy, ceilY, bossType: s.bossId || bp.boss.id,
        });
        cx = arenaX2;
      }

      L.segmentMap.push({ id: s.id, kind: s.kind, x1: Math.round(segX1), x2: Math.round(cx), y1: Math.round(segY1), y2: Math.round(cy) });

      // Auto-place LightSwitches across darkMechanic zones
      if (L.darkMechanic && s.kind !== 'boss_arena') {
        while (darkSwitchX < cx - 80) {
          const sy = Math.round((segY1 + cy) * 0.5) - 96;
          L.spawn('lightswitch', Math.round(darkSwitchX), sy, { chainLen: 72 });
          darkSwitchX += 820;
        }
      }
    }

    L.width = Math.max(arenaX2 + 320, cx + 320);
    L.bounds = { x1: 0, y1: 0, x2: arenaX2, y2: H };
    L.finalize();

    // Snap grounded spawns cleanly to exact terrain height via raycast
    for (const sp of pendingGroundSpawns) {
      let y = sp.yHint;
      if (!sp.aerial) {
        const hit = L.floorBelow(sp.x, Math.max(0, sp.yHint - 120), 280, 1);
        if (hit) y = Math.round(hit.y);
      }
      L.spawn(sp.type, sp.x, y, sp.props);
    }

    L._autoFixes = autoFixes;
    return L;
  }

  // ------------------------------------------------ Headless Physics & Loop Validator --
  function validateBlueprint(rawBp) {
    const errors = [], warnings = [];
    const { bp, autoFixes } = sanitizeAndRepair(rawBp);
    let L;
    try {
      L = compileBlueprint(bp);
    } catch (e) {
      return { ok: false, errors: ['Compile failed: ' + e.message], warnings, autoFixes, stats: null };
    }

    // 1. Start grounded check
    const startFloor = L.floorBelow(L.start.x, L.start.y, 160, 1);
    if (!startFloor) errors.push('Player start position has no solid ground underneath.');

    // 2. Boss trigger check
    const bt = L.spawns.find((s) => s.type === 'bosstrigger');
    if (!bt) errors.push('Missing boss arena trigger.');
    else if ((bt.x2 - bt.x1) < 320) errors.push('Boss arena width < 320px.');

    // 3. Real Sonic physics loop traversal & non-sticking check
    if (G.Player && L.loops.length) {
      const dummyGame = { rings: 10, scatterRings() {} };
      for (let li = 0; li < L.loops.length; li++) {
        const lp = L.loops[li];
        const floorY = lp.cy + lp.r;
        // Fast traversal test
        const p = new G.Player(L, lp.cx - lp.R - 50, floorY - 19, 'sonic');
        p.grounded = true; p.gsp = lp.r >= 112 ? 10.5 : 9.5;
        let seenTop = false, exitedRight = false;
        for (let f = 0; f < 220; f++) {
          p.input = { left: false, right: true, up: false, down: false, jump: false };
          p.update(dummyGame);
          if (p.grounded && p.angle / DEG > 160 && p.angle / DEG < 200) seenTop = true;
          if (p.x > lp.cx + lp.R + 30) { exitedRight = true; break; }
        }
        if (!seenTop || !exitedRight) {
          warnings.push(`Loop ${li + 1} (r=${lp.r}) traversal warning: top=${seenTop}, exit=${exitedRight}`);
        }
        // Slow entry fall-out + walk left check
        const p2 = new G.Player(L, lp.cx - 8, floorY - 19, 'sonic');
        p2.grounded = true; p2.gsp = 4.5;
        for (let f = 0; f < 160; f++) {
          p2.input = { left: false, right: true, up: false, down: false, jump: false };
          p2.update(dummyGame);
        }
        for (let f = 0; f < 260; f++) {
          p2.input = { left: true, right: false, up: false, down: false, jump: false };
          p2.update(dummyGame);
          if (p2.x < lp.cx - lp.R - 20) break;
        }
        if (p2.x >= lp.cx - lp.R - 20) {
          warnings.push(`Loop ${li + 1} slow exit left check did not clear apron`);
        }
      }
    }

    // 4. Procedural music channel budget check
    if (G.Synth && G.Soundtrack && G.Soundtrack.songs) {
      for (const cue of [L.music, L.bossMusic]) {
        const song = G.Soundtrack.songs[cue];
        if (!song) { warnings.push('Missing soundtrack cue: ' + cue); continue; }
        try {
          const compiled = G.Synth.compile(song);
          const fm = compiled.channels.filter((c) => c.type === 'fm' || c.type === 'dac').length;
          const psg = compiled.channels.filter((c) => c.type === 'psg').length;
          const noise = compiled.channels.filter((c) => c.type === 'noise').length;
          if (fm > 6 || psg > 3 || noise > 1) errors.push(`Music "${cue}" exceeds Genesis budget (${fm} FM, ${psg} PSG, ${noise} noise)`);
        } catch (e) {
          errors.push(`Music "${cue}" failed compile: ${e.message}`);
        }
      }
    }

    const ringCount = L.spawns.filter((s) => s.type === 'ring').length;
    const badnikCount = L.spawns.filter((s) => G.Badniks && G.Badniks[s.type]).length;
    return {
      ok: errors.length === 0,
      errors,
      warnings,
      autoFixes,
      level: L,
      blueprint: bp,
      stats: {
        width: L.bounds.x2,
        segments: bp.segments.length,
        loops: L.loops.length,
        rings: ringCount,
        badniks: badnikCount,
        bossHp: bp.boss.hp,
      },
    };
  }

  // ------------------------------------------------ Immutable Patch Reducer --
  function applyPatch(currentBp, ops) {
    let bp = deepClone(currentBp);
    const changes = [];
    if (!Array.isArray(ops)) return { bp, changes };

    for (const op of ops) {
      if (!op || !op.op) continue;
      switch (op.op) {
        case 'update_meta':
          Object.assign(bp.meta, op.patch || {});
          changes.push('Meta updated');
          break;
        case 'update_theme': {
          const p = op.patch || {};
          if (p.preset && G.MakerThemes && G.MakerThemes.PRESETS[p.preset]) {
            const keepId = bp.theme.id;
            bp.theme = deepClone(G.MakerThemes.PRESETS[p.preset]);
            bp.theme.id = keepId;
          }
          if (p.tileStyle) bp.theme.tileStyle = p.tileStyle;
          if (p.weather) bp.theme.weather = p.weather;
          if (p.friends) bp.theme.friends = p.friends;
          if (p.palette) {
            bp.theme.palette = Object.assign({}, bp.theme.palette, p.palette);
            if (p.palette.titleCard) bp.theme.palette.titleCard = Object.assign({}, bp.theme.palette.titleCard, p.palette.titleCard);
          }
          if (p.backdrop) bp.theme.backdrop = Object.assign({}, bp.theme.backdrop, p.backdrop);
          if (p.lighting) bp.theme.lighting = Object.assign({}, bp.theme.lighting, p.lighting);
          changes.push('Theme updated');
          break;
        }
        case 'upsert_segment': {
          const seg = deepClone(op.segment || {});
          if (!seg.id) seg.id = 'seg_' + (bp.segments.length + 1);
          const idx = bp.segments.findIndex((s) => s.id === seg.id);
          if (idx >= 0) {
            bp.segments[idx] = seg;
            changes.push('Replaced ' + seg.id);
          } else {
            // Insert before boss_arena by default
            const bossIdx = bp.segments.findIndex((s) => s.kind === 'boss_arena');
            const insAt = op.index !== undefined ? clamp(op.index, 0, bossIdx >= 0 ? bossIdx : bp.segments.length) : (bossIdx >= 0 ? bossIdx : bp.segments.length);
            bp.segments.splice(insAt, 0, seg);
            changes.push('Added ' + seg.kind + ' (' + seg.id + ')');
          }
          break;
        }
        case 'modify_segment': {
          const idx = bp.segments.findIndex((s) => s.id === op.id);
          if (idx >= 0) {
            bp.segments[idx] = Object.assign({}, bp.segments[idx], op.patch || {});
            changes.push('Modified ' + op.id);
          }
          break;
        }
        case 'remove_segment': {
          const idx = bp.segments.findIndex((s) => s.id === op.id && s.kind !== 'boss_arena');
          if (idx >= 0 && bp.segments.length > 2) {
            bp.segments.splice(idx, 1);
            changes.push('Removed ' + op.id);
          }
          break;
        }
        case 'upsert_badnik': {
          const b = deepClone(op.badnik || {});
          if (!b.id) b.id = slugify(b.name || 'custom_bot').replace(/-/g, '_');
          const idx = bp.badniks.findIndex((x) => x.id === b.id);
          if (idx >= 0) { bp.badniks[idx] = Object.assign({}, bp.badniks[idx], b); changes.push('Updated badnik ' + b.name); }
          else { bp.badniks.push(b); changes.push('Added badnik ' + (b.name || b.id)); }
          break;
        }
        case 'remove_badnik': {
          if (bp.badniks.length > 1) {
            const idx = bp.badniks.findIndex((x) => x.id === op.id);
            if (idx >= 0) { bp.badniks.splice(idx, 1); changes.push('Removed badnik ' + op.id); }
          }
          break;
        }
        case 'update_boss': {
          const p = op.patch || {};
          if (p.arena) bp.boss.arena = Object.assign({}, bp.boss.arena, p.arena);
          if (p.palette) bp.boss.palette = Object.assign({}, bp.boss.palette, p.palette);
          const rest = Object.assign({}, p);
          delete rest.arena; delete rest.palette;
          Object.assign(bp.boss, rest);
          changes.push('Updated boss ' + bp.boss.name);
          break;
        }
        case 'update_music': {
          const p = op.patch || {};
          if (p.level) bp.music.level = Object.assign({}, bp.music.level, p.level);
          if (p.boss) bp.music.boss = Object.assign({}, bp.music.boss, p.boss);
          changes.push('Updated music');
          break;
        }
      }
    }
    const res = sanitizeAndRepair(bp);
    return { bp: res.bp, changes, autoFixes: res.autoFixes };
  }

  // ------------------------------------------------ localStorage Persistence & Campaign --
  function stripSecrets(obj) {
    const clean = deepClone(obj);
    delete clean.apiKey;
    delete clean.geminiApiKey;
    return clean;
  }

  let memZones = [];
  function getSafeStorage() {
    try {
      const s = typeof localStorage !== 'undefined' ? localStorage : null;
      if (!s) return null;
      // Probe read access inside try/catch (throws SecurityError in sandboxed iframes)
      s.getItem(STORAGE_KEY);
      return s;
    } catch (e) {
      return null;
    }
  }

  const Storage = {
    list() {
      const store = getSafeStorage();
      if (!store) return memZones.slice();
      try {
        const raw = store.getItem(STORAGE_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return Array.isArray(arr) ? arr : [];
      } catch (e) { return memZones.slice(); }
    },
    save(bp) {
      const clean = stripSecrets(sanitizeAndRepair(bp).bp);
      clean.updatedAt = new Date().toISOString();
      const list = Storage.list();
      const idx = list.findIndex((z) => z.id === clean.id);
      if (idx >= 0) list[idx] = clean; else list.push(clean);
      memZones = list.slice();
      const store = getSafeStorage();
      if (store) {
        try { store.setItem(STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
      }
      return clean;
    },
    remove(id) {
      const list = Storage.list().filter((z) => z.id !== id);
      memZones = list.slice();
      const store = getSafeStorage();
      if (store) {
        try { store.setItem(STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
      }
      if (G.unregisterCustomLevel) G.unregisterCustomLevel(id);
      return true;
    },
    registerAllInCampaign(audio) {
      const list = Storage.list();
      for (const bp of list) {
        if (G.registerCustomLevel) {
          G.registerCustomLevel(bp.id, () => compileBlueprint(bp, { audio }), {
            id: bp.id, name: bp.meta.name, act: bp.meta.act, custom: true,
          });
        }
      }
      return list;
    },
  };

  // ------------------------------------------------ Export to Repo Symmetric JS Modules --
  function exportToRepoModules(rawBp) {
    const bp = stripSecrets(sanitizeAndRepair(rawBp).bp);
    const slug = slugify(bp.id);
    const fnName = 'build' + slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('') + 'Level';
    const bpJson = JSON.stringify(bp, null, 2);

    const files = {};
    files['zones/' + slug + '.zone.json'] = bpJson + '\n';
    files['js/levels/' + slug + '.js'] = [
      `// levels/${slug}.js — Generated by Sonic Agent Maker Level Studio (${bp.meta.name} Act ${bp.meta.act}).`,
      `(function (G) {`,
      `  'use strict';`,
      `  const BLUEPRINT = ${bpJson};`,
      `  G.${fnName} = function () {`,
      `    return G.MakerBlueprint.compileBlueprint(BLUEPRINT);`,
      `  };`,
      `  if (G.registerLevel) G.registerLevel(G.${fnName});`,
      `})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));`,
      '',
    ].join('\n');

    files['js/sprites/' + slug + '.js'] = [
      `// sprites/${slug}.js — Procedural Genesis sprites for ${bp.meta.name}.`,
      `(function (G) {`,
      `  'use strict';`,
      `  const SPEC = ${JSON.stringify({ theme: bp.theme, badniks: bp.badniks, boss: bp.boss }, null, 2)};`,
      `  if (G.registerTheme) G.registerTheme(SPEC.theme.id, SPEC.theme);`,
      `  if (G.registerSpriteBuilder) G.registerSpriteBuilder(function (GG) {`,
      `    if (GG.MakerSprites) GG.MakerSprites.compileBlueprintSprites(SPEC);`,
      `  });`,
      `})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));`,
      '',
    ].join('\n');

    files['js/badniks/' + slug + '.js'] = [
      `// badniks/${slug}.js — Custom badniks for ${bp.meta.name}.`,
      `(function (G) {`,
      `  'use strict';`,
      `  const BADNIKS = ${JSON.stringify(bp.badniks, null, 2)};`,
      `  if (G.MakerBadniks) for (const b of BADNIKS) G.MakerBadniks.register(b);`,
      `})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));`,
      '',
    ].join('\n');

    files['js/bosses/' + slug + '.js'] = [
      `// bosses/${slug}.js — Custom Robotnik boss (${bp.boss.name}) for ${bp.meta.name}.`,
      `(function (G) {`,
      `  'use strict';`,
      `  const BOSS = ${JSON.stringify(bp.boss, null, 2)};`,
      `  if (G.MakerBosses) G.MakerBosses.register(BOSS);`,
      `})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));`,
      '',
    ].join('\n');

    return { slug, fnName, files };
  }

  G.MakerBlueprint = {
    PRESET_STARTERS,
    slugify,
    deepClone,
    createStarterBlueprint,
    sanitizeAndRepair,
    compileBlueprint,
    validateBlueprint,
    applyPatch,
    stripSecrets,
    Storage,
    exportToRepoModules,
  };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
