// maker/nlp.js — Hybrid NLP Chat Engine for Sonic Agent Maker Level Studio.
// Supports 3 seamless modes:
//   1) Local Node Bridge (/api/maker/chat when served via tools/maker_server.js)
//   2) Direct Browser Gemini v1 Interactions API (BYO API key in localStorage; default gemini-4-hydrogen)
//   3) Offline Deterministic NLP Parser (zero-key fallback covering themes, terrain, loops, badniks, bosses, music)
// 100% DOM-free on load.
(function (G) {
  'use strict';

  const DEFAULT_MODEL = 'gemini-4-hydrogen';
  const MODELS = ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-3.5-flash-lite'];
  const KEY_STORAGE = 's3_maker_gemini_key';
  const MODEL_STORAGE = 's3_maker_gemini_model';

  const SYSTEM_INSTRUCTION = [
    'You are the Sonic Agent Maker Level Architect. Convert user natural-language requests into structured JSON patches or complete ZoneBlueprint objects (schemaVersion: 1) for a Sega Genesis Sonic 3 engine.',
    'Output ONLY raw valid JSON matching this schema (no markdown fences or commentary outside JSON):',
    '{"reply":"concise 1-2 sentence summary","mode":"create"|"patch","blueprint":{...when mode=create...},"ops":[...when mode=patch...]}',
    'Allowed patch ops:',
    '- {"op":"update_meta","patch":{"name","act","snowboardIntro","darkMechanic","darkStartX","lightDuration"}}',
    '- {"op":"update_theme","patch":{"preset","tileStyle","weather","palette":{"sky":[3 hex],"ground":[4 hex],"accent":[4 hex],"rock":[4 hex],"cap":[2 hex],"edge","loopRim","dust":[2 hex],"titleCard":{}},"backdrop":{"mode":"outdoor"|"cavern"|"hybrid","stars","celestial":"none"|"sun"|"moon"|"death_egg"|"planet_ring","clouds","aurora","farLayer":"mountains"|"cityscape"|"pyramids"|"jungle_canopy"|"volcanoes"|"arches","midLayer":"cliffs"|"pillars"|"towers"|"ruins"|"trees","liquidHorizon":null|{"colorTop","colorBot","shimmer"}},"lighting":{"night","glowColor"}}}',
    '- {"op":"upsert_segment","index":optional_num,"segment":{"id","kind":"flat"|"slope"|"loop"|"split_path"|"gap_bridge"|"terraces"|"launch_shaft"|"boss_arena",...}}',
    '- {"op":"modify_segment","id":"seg_N","patch":{...}}',
    '- {"op":"remove_segment","id":"seg_N"}',
    '- {"op":"upsert_badnik","badnik":{"id","name","behavior":"patrol_walk"|"patrol_charge"|"hover_sine"|"dive_bomber"|"turret"|"burrow_leap"|"orbit_shield"|"hopper","stats":{},"attack":{"type":"none"|"projectile"|"aimed_shot"|"spread_shot"|"drop_bomb"|"shield_orbs"|"spiky_top","speed","count","interval","color"},"sprite":{"mode":"composer","chassis":"beetle"|"wasp"|"drone"|"crab"|"spider"|"turret"|"spinner"|"shark"|"golem","visor":"twin_eyes"|"cyclops"|"visor_bar","appendage":"treads"|"legs"|"wings"|"jet"|"spikes"|"orbs","weapon":"none"|"cannon"|"laser"|"drill"|"claws","palette":{"primary","shade","highlight","accent","metal","eye"}}}}',
    '- {"op":"remove_badnik","id":"..."}',
    '- {"op":"update_boss","patch":{"name","hp":4..16,"attachment":"beam_emitter"|"drill"|"claws"|"turret"|"dropper"|"shield_orbs","palette":{"primary","shade","accent","glow"},"arena":{"width","ceilH","ledges","darkPhase"},"phases":[{"hpMin","move":"hover_sweep"|"figure8"|"swoop_dash"|"slam_bounce"|"orbit_center","speed","attacks":[{"type":"aimed_orb"|"spread_fan"|"falling_platform_anvil"|"sweeping_beam"|"floor_shockwave"|"summon_badnik"|"orbit_shields"|"blackout_pulse","interval","count","speed","telegraph","badnikId"}]}]}}',
    '- {"op":"update_music","patch":{"level":{"mode":"synth"|"preset","style":"upbeat_island"|"funk_night"|"synthwave_city"|"industrial_rock"|"mystic_ruins"|"boss_frantic"|"boss_epic","key","scale":"major"|"minor"|"dorian"|"phrygian","bpm":112..168,"seed"},"boss":{...}}}',
    'Rules: Always use 9-bit Sega Genesis hex colors (channels 00,24,48,6D,91,B6,DA,FF). Keep loops r=96 or r=112 with sufficient runupDrop>=144. Never remove the final boss_arena segment.',
  ].join('\n');

  const COLOR_MAP = {
    red: ['#DA2424', '#910000', '#FF6D48'],
    crimson: ['#B60024', '#6D0000', '#FF486D'],
    orange: ['#FF6D24', '#B64800', '#FFB648'],
    sunset: ['#B64824', '#480024', '#FFDA48'],
    gold: ['#FFDA24', '#B69100', '#FFFF91'],
    yellow: ['#FFDA24', '#B69100', '#FFFF91'],
    green: ['#24B648', '#006D24', '#6DFF6D'],
    emerald: ['#24DA6D', '#006D48', '#91FFB6'],
    toxic: ['#91FF24', '#489100', '#DAFF6D'],
    cyan: ['#24DAFF', '#006DB6', '#B6FFFF'],
    teal: ['#24B691', '#004848', '#6DFFDA'],
    blue: ['#246DDA', '#002491', '#6DB6FF'],
    purple: ['#9124DA', '#48006D', '#DA6DFF'],
    violet: ['#6D24B6', '#24006D', '#B66DFF'],
    pink: ['#FF48B6', '#91006D', '#FF91DA'],
    magenta: ['#DA24B6', '#6D0048', '#FF6DDA'],
    silver: ['#B6B6DA', '#6D6D91', '#FFFFFF'],
    white: ['#FFFFFF', '#B6B6DA', '#FFFFFF'],
    black: ['#242448', '#000024', '#48486D'],
    dark: ['#240048', '#000024', '#482491'],
  };

  function detectPreset(low) {
    if (/\b(cyber|neon|city|metro|synth|future|techno)\b/.test(low)) return 'cyber-city';
    if (/\b(jungle|forest|canopy|vine|swamp|amazon|rainforest)\b/.test(low)) return 'emerald-jungle';
    if (/\b(starlight|ruin|ruins|ancient|cosmic|space|galaxy|astral)\b/.test(low)) return 'starlight-ruins';
    if (/\b(sky|cloud|sanctuary|heaven|floating|angel)\b/.test(low)) return 'sky-sanctuary';
    if (/\b(toxic|factory|chemical|foundry|industrial|metal|oil|acid|sludge)\b/.test(low)) return 'toxic-factory';
    if (/\b(sunken|ocean|water|coral|reef|underwater|aquatic|hydro|sea)\b/.test(low)) return 'sunken-temple';
    if (/\b(desert|sand|canyon|pyramid|egypt|pharaoh|dune|sunset)\b/.test(low)) return 'sunset-desert';
    if (/\b(green\s*hill|island|beach|tropical|meadow|grass|coast|palm)\b/.test(low)) return 'green-hill';
    return null;
  }

  function detectColor(low) {
    for (const name of Object.keys(COLOR_MAP)) {
      if (new RegExp('\\b' + name + '\\b').test(low)) return { name, cols: COLOR_MAP[name] };
    }
    return null;
  }

  function extractQuotedName(text) {
    const m = text.match(/["']([^"']{2,28})["']/) || text.match(/(?:named|called|rename(?:\s+(?:zone|level|boss|it))?\s+to)\s+([A-Za-z0-9][A-Za-z0-9 _-]{1,24})/i);
    return m ? m[1].trim() : null;
  }

  // ------------------------------------------------ Offline Deterministic NLP Engine --
  function processOffline(prompt, currentBp) {
    const raw = String(prompt || '').trim();
    const low = raw.toLowerCase();
    const MB = G.MakerBlueprint;
    const presetHit = detectPreset(low);

    const wantsCreate = !currentBp
      || /\b(create|generate|make\s+a\s+new|build\s+a\s+new|new\s+zone|new\s+level|start\s+from\s+scratch)\b/.test(low)
      || (/^(create|build|make|design)\s+(?:a|an)\s+/.test(low) && !!presetHit && !/\b(enemy|badnik|boss|loop|bridge|path|platform|segment)\b/.test(low.split(/\bwith\b/)[0]));

    let bp = wantsCreate
      ? MB.createStarterBlueprint(presetHit || 'cyber-city')
      : MB.deepClone(currentBp);

    const ops = [];
    const notes = [];

    if (wantsCreate) {
      notes.push(`Created ${bp.meta.name} (${presetHit || 'cyber-city'} theme)`);
    }

    // 1. Zone name / Act / Flags
    const actMatch = low.match(/\bact\s*([1-9])\b/);
    const metaPatch = {};
    if (actMatch) { metaPatch.act = parseInt(actMatch[1], 10); notes.push('Set Act ' + metaPatch.act); }
    if (/\bsnowboard\b/.test(low)) {
      metaPatch.snowboardIntro = !/\b(no|remove|disable)\s+snowboard\b/.test(low);
      notes.push(metaPatch.snowboardIntro ? 'Enabled snowboard intro' : 'Disabled snowboard intro');
    }
    if (/\b(darkness|dark\s*mechanic|haunted|ghosts?|light\s*switch)\b/.test(low)) {
      metaPatch.darkMechanic = !/\b(no|remove|disable|turn\s*off)\s+(?:darkness|ghosts?|dark)\b/.test(low);
      notes.push(metaPatch.darkMechanic ? 'Enabled darkness & pullable light switches' : 'Disabled darkness mechanic');
    }
    const named = extractQuotedName(raw);
    if (named && !/\b(boss|enemy|badnik)\b/.test(low.slice(0, Math.max(0, low.indexOf(named.toLowerCase()))))) {
      const zName = /\bzone\b/i.test(named) ? named.toUpperCase() : (named.toUpperCase() + ' ZONE');
      metaPatch.name = zName;
      if (wantsCreate) bp.id = MB.slugify(named + '-' + (metaPatch.act || 1));
      notes.push('Renamed zone to ' + zName);
    }
    if (Object.keys(metaPatch).length) {
      ops.push({ op: 'update_meta', patch: metaPatch });
    }

    // 2. Theme, sky, weather, tiles, backdrop
    const themePatch = {};
    if (!wantsCreate && presetHit && /\b(theme|biome|style|switch\s+to|change\s+to|make\s+it)\b/.test(low)) {
      themePatch.preset = presetHit;
      notes.push('Switched theme preset to ' + presetHit);
    }
    if (/\b(rain|rainy|storm)\b/.test(low)) { themePatch.weather = 'rain'; notes.push('Set weather to rain'); }
    else if (/\bblizzard\b/.test(low)) { themePatch.weather = 'blizzard'; notes.push('Set weather to blizzard'); }
    else if (/\b(snow|snowfall|snowing)\b/.test(low)) { themePatch.weather = 'snow'; notes.push('Set weather to snow'); }
    else if (/\b(embers?|sparks?|volcanic\s+ash)\b/.test(low)) { themePatch.weather = 'embers'; notes.push('Set weather to rising embers'); }
    else if (/\b(firefl(?:y|ies)|glowing\s+motes|glowbugs)\b/.test(low)) { themePatch.weather = 'fireflies'; notes.push('Set weather to fireflies'); }
    else if (/\b(leaves|petals|windy)\b/.test(low)) { themePatch.weather = 'leaves'; notes.push('Set weather to drifting leaves'); }
    else if (/\b(spores?|bubbles?|toxic\s+mist)\b/.test(low)) { themePatch.weather = 'spores'; notes.push('Set weather to floating spores'); }
    else if (/\b(ash|sandstorm|dust)\b/.test(low)) { themePatch.weather = 'ash'; notes.push('Set weather to drifting ash'); }
    else if (/\b(clear\s+weather|no\s+weather|stop\s+rain|stop\s+snow)\b/.test(low)) { themePatch.weather = 'none'; notes.push('Cleared weather'); }

    // Tile style
    if (/\bchecker(board)?\b/.test(low)) { themePatch.tileStyle = 'checker_grass'; notes.push('Tile style: checkerboard'); }
    else if (/\b(crystal|crystalline|ice\s+tiles?)\b/.test(low)) { themePatch.tileStyle = 'crystalline'; notes.push('Tile style: crystalline'); }
    else if (/\b(cyber|neon\s+tiles?|circuit)\b/.test(low)) { themePatch.tileStyle = 'cyber_neon'; notes.push('Tile style: cyber neon'); }
    else if (/\b(tech|metal\s+tiles?|steel|industrial\s+tiles?)\b/.test(low)) { themePatch.tileStyle = 'tech_grid'; notes.push('Tile style: tech grid'); }
    else if (/\b(temple|ruin\s+tiles?|carved)\b/.test(low)) { themePatch.tileStyle = 'temple_ruin'; notes.push('Tile style: temple ruin'); }
    else if (/\b(bark|wood|fungal)\b/.test(low)) { themePatch.tileStyle = 'fungal_bark'; notes.push('Tile style: fungal bark'); }
    else if (/\b(coral|reef\s+tiles?)\b/.test(low)) { themePatch.tileStyle = 'coral_reef'; notes.push('Tile style: coral reef'); }
    else if (/\b(stone|brick|masonry)\b/.test(low)) { themePatch.tileStyle = 'masonry'; notes.push('Tile style: masonry'); }

    // Sky / night / day / backdrop modifiers
    const bdPatch = {};
    const lightPatch = {};
    const palPatch = {};
    if (/\b(night|midnight|nocturnal|starry)\b/.test(low)) {
      lightPatch.night = true;
      bdPatch.stars = true;
      bdPatch.celestial = 'moon';
      if (!themePatch.preset && !wantsCreate) palPatch.sky = ['#000024', '#240048', '#482491'];
      notes.push('Switched atmosphere to night');
    } else if (/\b(daytime|bright\s+sky|sunny|blue\s+sky)\b/.test(low)) {
      lightPatch.night = false;
      bdPatch.stars = false;
      bdPatch.celestial = 'sun';
      bdPatch.clouds = true;
      palPatch.sky = ['#002491', '#246DDA', '#91DAFF'];
      notes.push('Switched atmosphere to bright daytime');
    }
    if (/\b(sunset|dusk|twilight|orange\s+sky|crimson\s+sky)\b/.test(low)) {
      palPatch.sky = ['#480024', '#B64824', '#FFDA48'];
      bdPatch.celestial = 'sun';
      bdPatch.clouds = true;
      notes.push('Set sky gradient to sunset');
    } else if (/\bsky\b/.test(low)) {
      const skyCol = detectColor(low.slice(Math.max(0, low.indexOf('sky') - 24), low.indexOf('sky') + 24));
      if (skyCol) {
        palPatch.sky = [skyCol.cols[1], skyCol.cols[0], skyCol.cols[2]];
        notes.push('Tinted sky ' + skyCol.name);
      }
    }
    if (/\baurora\b/.test(low)) { bdPatch.aurora = !/\bno\s+aurora\b/.test(low); notes.push(bdPatch.aurora ? 'Added aurora' : 'Removed aurora'); }
    if (/\bdeath\s*egg\b/.test(low)) { bdPatch.celestial = 'death_egg'; notes.push('Placed Death Egg in sky'); }
    if (/\b(ringed\s+planet|saturn|planet)\b/.test(low)) { bdPatch.celestial = 'planet_ring'; notes.push('Placed ringed planet in sky'); }
    if (/\b(underground|cavern|indoor|cave\s+only)\b/.test(low)) { bdPatch.mode = 'cavern'; notes.push('Backdrop mode: cavern'); }
    else if (/\b(outdoor|open\s+sky)\b/.test(low)) { bdPatch.mode = 'outdoor'; notes.push('Backdrop mode: outdoor'); }

    if (Object.keys(bdPatch).length) themePatch.backdrop = bdPatch;
    if (Object.keys(lightPatch).length) themePatch.lighting = lightPatch;
    if (Object.keys(palPatch).length) themePatch.palette = palPatch;
    if (Object.keys(themePatch).length) ops.push({ op: 'update_theme', patch: themePatch });

    // 3. Badnik / Enemy creation & tuning
    const enemyMatch = low.match(/\b(add|create|new|make)\s+(?:a|an|\d+)?\s*[a-z0-9\s-]{0,36}\b(enemy|enemies|badnik|badniks|drone|wasp|beetle|crab|spider|turret|shark|golem|hopper|bot|crawler)\b/);
    const wantsNewEnemy = !!enemyMatch
      && !/\b(boss)\b/.test(low.match(/.{0,15}(drone|wasp|beetle|crab|spider|turret|shark|golem|hopper|bot|crawler)/)?.[0] || '');
    if (wantsNewEnemy) {
      const enemyClause = enemyMatch[0];
      const colHit = detectColor(enemyClause) || detectColor(low);
      const pal = colHit
        ? { primary: colHit.cols[0], shade: colHit.cols[1], highlight: colHit.cols[2], accent: '#FFDA24', metal: '#B6B6DA', eye: '#48FFFF' }
        : { primary: '#DA2424', shade: '#910000', highlight: '#FF6D48', accent: '#FFDA24', metal: '#B6B6DA', eye: '#48FFFF' };

      let chassis = 'beetle', behavior = 'patrol_charge', appendage = 'treads', weapon = 'none';
      if (/\b(wasp|hornet|bee|flying|air|hover|drone)\b/.test(low)) { chassis = /\bdrone\b/.test(low) ? 'drone' : 'wasp'; behavior = /\bdiv(e|ing)\b/.test(low) ? 'dive_bomber' : 'hover_sine'; appendage = /\bdrone\b/.test(low) ? 'jet' : 'wings'; weapon = 'cannon'; }
      else if (/\b(spider|crab)\b/.test(low)) { chassis = /\bspider\b/.test(low) ? 'spider' : 'crab'; behavior = 'patrol_walk'; appendage = 'legs'; weapon = 'claws'; }
      else if (/\b(turret|cannon|sniper)\b/.test(low)) { chassis = 'turret'; behavior = 'turret'; appendage = 'treads'; weapon = 'cannon'; }
      else if (/\b(hop|hopper|jump|frog)\b/.test(low)) { chassis = 'crab'; behavior = 'hopper'; appendage = 'legs'; }
      else if (/\b(burrow|worm|leap|mole)\b/.test(low)) { chassis = 'crawler'; behavior = 'burrow_leap'; appendage = 'spikes'; }
      else if (/\b(shield|orbit|orb|spinner)\b/.test(low)) { chassis = 'spinner'; behavior = 'orbit_shield'; appendage = 'orbs'; }
      else if (/\b(shark|fish)\b/.test(low)) { chassis = 'shark'; behavior = 'hover_sine'; appendage = 'jet'; weapon = 'drill'; }
      else if (/\b(golem|mech|robot)\b/.test(low)) { chassis = 'golem'; behavior = 'patrol_charge'; appendage = 'treads'; weapon = 'cannon'; }

      let atkType = 'none';
      if (/\b(spread|triple|3-way|fan)\b/.test(low)) { atkType = 'spread_shot'; weapon = 'cannon'; }
      else if (/\b(bomb|drop)\b/.test(low)) { atkType = 'drop_bomb'; }
      else if (/\b(laser|shoot|fire|fireball|plasma|sniper|aimed)\b/.test(low)) { atkType = 'aimed_shot'; weapon = /\blaser\b/.test(low) ? 'laser' : 'cannon'; }
      else if (/\b(spik(y|e|ed))\b/.test(low)) { atkType = 'spiky_top'; appendage = 'spikes'; }
      else if (behavior === 'orbit_shield') { atkType = 'shield_orbs'; }
      else if (behavior === 'turret') { atkType = 'aimed_shot'; }

      const labelPrefix = colHit ? (colHit.name.charAt(0).toUpperCase() + colHit.name.slice(1) + ' ') : 'Cyber ';
      const bName = (named && /\b(enemy|badnik)\b/.test(low)) ? named : (labelPrefix + chassis.charAt(0).toUpperCase() + chassis.slice(1));
      const bId = MB.slugify(bName).replace(/-/g, '_');
      const newBadnik = {
        id: bId,
        name: bName,
        behavior,
        stats: { speed: 1.4, chargeSpeed: 3.6, aggroRange: 155, patrolRange: 64, ampY: 16 },
        attack: { type: atkType, speed: 2.7, count: 3, interval: 105, color: pal.eye },
        sprite: { mode: 'composer', chassis, visor: /\blaser|drone\b/.test(low) ? 'visor_bar' : 'twin_eyes', appendage, weapon, palette: pal },
      };
      ops.push({ op: 'upsert_badnik', badnik: newBadnik });
      // Also sprinkle the new badnik onto 2 playable segments so it appears right away!
      const nonBoss = bp.segments.filter((s) => s.kind !== 'boss_arena');
      for (const idx of [0, Math.min(2, nonBoss.length - 1)]) {
        const seg = nonBoss[idx];
        if (!seg) continue;
        const curList = Array.isArray(seg.badniks) ? seg.badniks.slice() : [];
        const isAir = behavior === 'hover_sine' || behavior === 'dive_bomber' || behavior === 'orbit_shield';
        curList.push({ id: bId, dx: 280 + idx * 80, dy: isAir ? -58 : 0 });
        ops.push({ op: 'modify_segment', id: seg.id, patch: { badniks: curList } });
      }
      notes.push(`Added ${bName} (${behavior}${atkType !== 'none' ? ', ' + atkType : ''})`);
    } else if (/\b(more\s+enemies|more\s+badniks)\b/.test(low)) {
      const bid = bp.badniks[0].id;
      for (const s of bp.segments) {
        if (s.kind === 'flat' || s.kind === 'slope') {
          const list = (s.badniks || []).slice();
          list.push({ id: bid, dx: Math.round((s.len || 500) * 0.45) });
          ops.push({ op: 'modify_segment', id: s.id, patch: { badniks: list } });
        }
      }
      notes.push('Increased badnik density across segments');
    } else if (/\b(faster\s+enemies|faster\s+badniks|harder\s+enemies)\b/.test(low)) {
      for (const b of bp.badniks) {
        const st = Object.assign({}, b.stats, { speed: Math.min(2.6, (b.stats.speed || 1.2) + 0.5), chargeSpeed: Math.min(5.0, (b.stats.chargeSpeed || 3.4) + 0.7) });
        ops.push({ op: 'upsert_badnik', badnik: Object.assign({}, b, { stats: st }) });
      }
      notes.push('Boosted badnik speed & aggression');
    } else if (/\b(slower\s+enemies|easier\s+enemies|fewer\s+enemies)\b/.test(low)) {
      for (const b of bp.badniks) {
        const st = Object.assign({}, b.stats, { speed: Math.max(0.6, (b.stats.speed || 1.2) - 0.35) });
        ops.push({ op: 'upsert_badnik', badnik: Object.assign({}, b, { stats: st }) });
      }
      notes.push('Reduced badnik speed');
    }

    // 4. Layout / Segment additions & edits
    const segIdxMatch = low.match(/\b(?:after|before|at)\s+seg(?:ment)?\s*#?(\d+)\b/);
    const insIdx = segIdxMatch ? parseInt(segIdxMatch[1], 10) : undefined;
    if (/\badd\s+(?:a\s+|an\s+|another\s+|two\s+|2\s+)?(?:giant\s+|big\s+|huge\s+|mega\s+)?loops?\b/.test(low)) {
      const big = /\b(giant|big|huge|mega|large|112)\b/.test(low);
      const cnt = /\b(two|2)\s+(?:giant\s+|big\s+)?loops\b/.test(low) ? 2 : 1;
      for (let i = 0; i < cnt; i++) {
        ops.push({
          op: 'upsert_segment',
          index: insIdx,
          segment: {
            id: 'seg_loop_' + (bp.segments.length + 1 + i),
            kind: 'loop',
            r: big ? 112 : 96,
            runupLen: big ? 340 : 300,
            runupDrop: big ? 160 : 144,
            material: 'accent',
            rings: true,
            speedShoes: true,
          },
        });
      }
      notes.push(`Added ${cnt} ${big ? 'giant (r=112)' : 'classic (r=96)'} loop${cnt > 1 ? 's' : ''}`);
    }
    if (/\badd\s+(?:a\s+)?split\s*(?:path|route)\b/.test(low)) {
      ops.push({
        op: 'upsert_segment',
        index: insIdx,
        segment: {
          id: 'seg_split_' + (bp.segments.length + 1),
          kind: 'split_path', len: 920, upperDy: -176, entrySpring: 'yellow', material: 'ground',
          upper: { badniks: [bp.badniks[0].id], monitors: ['shoes'], rings: 7 },
          lower: { badniks: [bp.badniks[bp.badniks.length - 1].id], hazard: 'spikes', monitors: ['shield'], rings: 5 },
        },
      });
      notes.push('Added upper/lower split-path segment');
    }
    if (/\badd\s+(?:a\s+)?(?:lava\s+|spike\s+)?(?:crumbling\s+|moving\s+)?(?:bridge|gap|pit|basin)\b/.test(low)) {
      const bType = /\bmoving\b/.test(low) ? 'moving_platform' : (/\bslab|platform\b/.test(low) ? 'slab' : 'crumble');
      const haz = /\blava|magma\b/.test(low) ? 'lava' : (/\bspike\b/.test(low) ? 'spikes' : 'none');
      ops.push({
        op: 'upsert_segment',
        index: insIdx,
        segment: {
          id: 'seg_gap_' + (bp.segments.length + 1),
          kind: 'gap_bridge', len: 460, depth: 72, bridgeType: bType, hazard: haz, catchFloor: true, rings: 6,
        },
      });
      notes.push(`Added ${bType} bridge segment (hazard: ${haz})`);
    }
    if (/\badd\s+(?:a\s+)?(?:terraces?|stairs|steps|launch\s+shaft|elevator|(?:red|yellow)\s+(?:diagonal\s+|horizontal\s+)?springs?)\b/.test(low)) {
      const isShaft = /\b(shaft|elevator)\b/.test(low) || /\bred\s+springs?\b/.test(low);
      const isDiagRed = /\bdiagonal\s+red\s+springs?|red\s+diagonal\s+springs?\b/.test(low);
      ops.push({
        op: 'upsert_segment',
        index: insIdx,
        segment: isShaft
          ? { id: 'seg_shaft_' + (bp.segments.length + 1), kind: 'launch_shaft', rise: 260, material: 'ground' }
          : {
              id: 'seg_terrace_' + (bp.segments.length + 1), kind: 'terraces', steps: 3, stepLen: 260,
              stepDy: isDiagRed ? -120 : -96, springs: true, material: 'ground',
            },
      });
      notes.push(isShaft ? 'Added vertical launch shaft with red spring' : 'Added ascending stepped terraces with springs');
    }
    if (/\b(?:make|change|upgrade)\s+(?:all\s+)?springs?\s+(?:to\s+)?(red|yellow)\b/.test(low)) {
      const spCol = RegExp.$1;
      for (const s of bp.segments) {
        if (s.kind === 'split_path') ops.push({ op: 'upsert_segment', segment: Object.assign({}, s, { entrySpring: spCol }) });
        else if (s.kind === 'terraces') ops.push({ op: 'upsert_segment', segment: Object.assign({}, s, { stepDy: spCol === 'red' ? -112 : -96, springs: true }) });
      }
      notes.push(`Updated springs to ${spCol}`);
    }
    if (/\b(make\s+(?:it|level|zone)\s+longer|extend\s+(?:level|zone))\b/.test(low)) {
      ops.push({
        op: 'upsert_segment',
        segment: { id: 'seg_ext_' + (bp.segments.length + 1), kind: 'slope', len: 680, dy: 96, curve: 'wave', material: 'ground', rings: { pattern: 'slope', count: 8 }, badniks: [{ id: bp.badniks[0].id, dx: 360 }] },
      });
      notes.push('Extended level with rolling wave runway');
    }
    if (/\b(make\s+(?:it|level|zone)\s+shorter|shorten)\b/.test(low)) {
      const removable = bp.segments.filter((s) => s.kind !== 'boss_arena');
      if (removable.length > 2) {
        const lastRem = removable[removable.length - 1];
        ops.push({ op: 'remove_segment', id: lastRem.id });
        notes.push('Shortened level by removing ' + lastRem.id);
      }
    }
    const rmMatch = low.match(/\b(?:remove|delete)\s+seg(?:ment)?\s*#?(\d+)\b/);
    if (rmMatch) {
      const targetId = 'seg_' + rmMatch[1];
      ops.push({ op: 'remove_segment', id: targetId });
      notes.push('Removed ' + targetId);
    }

    // 5. Boss iteration (HP, name, attachment, phase attacks, difficulty)
    const bossPatch = {};
    const hpMatch = low.match(/\b(\d{1,2})\s*hp\b/) || low.match(/\bboss\s+hp\s*(?:to|=)?\s*(\d{1,2})\b/);
    if (hpMatch) {
      bossPatch.hp = Math.max(4, Math.min(16, parseInt(hpMatch[1], 10)));
      notes.push('Set boss HP to ' + bossPatch.hp);
    }
    const eggName = raw.match(/\b(Egg\s+[A-Z][A-Za-z0-9-]{1,18})\b/);
    if (eggName) {
      bossPatch.name = eggName[1];
      notes.push('Named boss ' + eggName[1]);
    }
    if (/\bboss\b/.test(low)) {
      if (/\bdrill\b/.test(low)) bossPatch.attachment = 'drill';
      else if (/\bclaws?\b/.test(low)) bossPatch.attachment = 'claws';
      else if (/\bturret|cannon\b/.test(low)) bossPatch.attachment = 'turret';
      else if (/\bshield\s*orbs?\b/.test(low)) bossPatch.attachment = 'shield_orbs';
      else if (/\blaser|beam\b/.test(low)) bossPatch.attachment = 'beam_emitter';
      else if (/\banvil|dropper\b/.test(low)) bossPatch.attachment = 'dropper';
    }

    // Phase-targeted boss attack additions
    const phaseMatch = low.match(/\bphase\s*([1-3])\b/);
    const pIdx = phaseMatch ? (parseInt(phaseMatch[1], 10) - 1) : (bp.boss.phases.length - 1);
    const bossAtkHits = [];
    if (/\b(sweeping\s+beam|laser\s+beam|cryo\s*beam|beam\s+attack)\b/.test(low)) bossAtkHits.push({ type: 'sweeping_beam', interval: 140, telegraph: 36 });
    if (/\b(spread|fan|5-way|triple\s+laser|barrage)\b/.test(low) && /\bboss|phase\b/.test(low)) bossAtkHits.push({ type: 'spread_fan', count: 5, interval: 88, speed: 2.8 });
    if (/\b(anvils?|stepping\s+stones?|falling\s+blocks?|drop\s+anvils?)\b/.test(low)) bossAtkHits.push({ type: 'falling_platform_anvil', interval: 120 });
    if (/\b(shockwave|ground\s+slam|quake)\b/.test(low)) bossAtkHits.push({ type: 'floor_shockwave', interval: 115 });
    if (/\b(summon|minions?|spawn\s+(?:drones?|enemies|badniks?))\b/.test(low)) bossAtkHits.push({ type: 'summon_badnik', badnikId: bp.badniks[0].id, interval: 210 });
    if (/\b(orbit\s+shield|shield\s+orbs?)\b/.test(low) && /\bboss|phase\b/.test(low)) bossAtkHits.push({ type: 'orbit_shields', count: 4, interval: 200 });
    if (/\b(blackout)\b/.test(low) && /\bboss|phase\b/.test(low)) bossAtkHits.push({ type: 'blackout_pulse', interval: 220 });

    if (bossAtkHits.length || /\b(harder\s+boss|boss\s+harder|easier\s+boss|boss\s+easier|faster\s+boss)\b/.test(low)) {
      const nextPhases = MB.deepClone(bp.boss.phases);
      while (nextPhases.length <= pIdx) {
        nextPhases.push({ hpMin: Math.max(1, Math.floor((bossPatch.hp || bp.boss.hp) / (nextPhases.length + 1))), move: 'swoop_dash', speed: 2.6, attacks: [] });
      }
      if (bossAtkHits.length) {
        nextPhases[pIdx].attacks = (nextPhases[pIdx].attacks || []).concat(bossAtkHits);
        notes.push(`Added ${bossAtkHits.map((a) => a.type).join(' + ')} to Boss Phase ${pIdx + 1}`);
      }
      if (/\b(harder\s+boss|boss\s+harder|faster\s+boss)\b/.test(low)) {
        for (const ph of nextPhases) ph.speed = Math.min(3.5, (ph.speed || 2.0) + 0.5);
        bossPatch.hp = Math.min(16, (bossPatch.hp || bp.boss.hp) + 2);
        notes.push('Boosted boss speed & +2 HP');
      } else if (/\b(easier\s+boss|boss\s+easier)\b/.test(low)) {
        for (const ph of nextPhases) ph.speed = Math.max(1.2, (ph.speed || 2.0) - 0.4);
        bossPatch.hp = Math.max(4, (bossPatch.hp || bp.boss.hp) - 2);
        notes.push('Lowered boss speed & -2 HP');
      }
      bossPatch.phases = nextPhases;
    }
    if (Object.keys(bossPatch).length) ops.push({ op: 'update_boss', patch: bossPatch });

    // 6. Music edits
    const musLevel = {};
    const musBoss = {};
    const bpmMatch = low.match(/\b(\d{3})\s*bpm\b/) || low.match(/\bbpm\s*(?:to|=)?\s*(\d{3})\b/);
    if (bpmMatch) {
      const bpm = Math.max(112, Math.min(168, parseInt(bpmMatch[1], 10)));
      if (/\bboss\s+music\b/.test(low)) musBoss.bpm = bpm;
      else musLevel.bpm = bpm;
      notes.push('Set music tempo to ' + bpm + ' BPM');
    } else if (/\b(faster\s+music|speed\s+up\s+music)\b/.test(low)) {
      musLevel.bpm = Math.min(166, (bp.music.level.bpm || 138) + 12);
      notes.push('Increased music BPM to ' + musLevel.bpm);
    } else if (/\b(slower\s+music|chill\s+music)\b/.test(low)) {
      musLevel.bpm = Math.max(114, (bp.music.level.bpm || 138) - 12);
      notes.push('Lowered music BPM to ' + musLevel.bpm);
    }
    if (/\b(synthwave|cyber\s+music)\b/.test(low)) musLevel.style = 'synthwave_city';
    else if (/\b(island|upbeat|happy)\b/.test(low) && /\bmusic|track|song\b/.test(low)) musLevel.style = 'upbeat_island';
    else if (/\b(funk|groovy)\b/.test(low)) musLevel.style = 'funk_night';
    else if (/\b(industrial|rock|heavy)\b/.test(low) && /\bmusic|track|song\b/.test(low)) musLevel.style = 'industrial_rock';
    else if (/\b(mystic|eerie|spooky|temple)\b/.test(low) && /\bmusic|track|song\b/.test(low)) musLevel.style = 'mystic_ruins';
    if (/\b(reroll|new\s+melody|different\s+melody|remix\s+music)\b/.test(low)) {
      musLevel.seed = ((bp.music.level.seed || 42) + 37) % 9973;
      notes.push('Synthesized new YM2612 melody seed #' + musLevel.seed);
    }
    const keyMatch = raw.match(/\bkey\s+of\s+([A-G][#b]?)\b/i);
    if (keyMatch) musLevel.key = keyMatch[1].charAt(0).toUpperCase() + keyMatch[1].slice(1);
    if (/\b(major|minor|dorian|phrygian)\b/.test(low) && /\b(music|key|scale|song|track)\b/.test(low)) {
      musLevel.scale = low.match(/\b(major|minor|dorian|phrygian)\b/)[1];
    }
    if (Object.keys(musLevel).length || Object.keys(musBoss).length) {
      const mp = {};
      if (Object.keys(musLevel).length) mp.level = Object.assign({ mode: 'synth' }, musLevel);
      if (Object.keys(musBoss).length) mp.boss = Object.assign({ mode: 'synth' }, musBoss);
      ops.push({ op: 'update_music', patch: mp });
    }

    // Apply collected ops cleanly onto starter or current blueprint
    if (wantsCreate) {
      const applied = ops.length ? MB.applyPatch(bp, ops) : MB.sanitizeAndRepair(bp);
      return {
        reply: notes.length ? notes.join(' · ') + '.' : `Created ${applied.bp.meta.name}.`,
        mode: 'create',
        blueprint: applied.bp,
        ops,
        source: 'offline',
      };
    }

    if (!ops.length) {
      return {
        reply: 'Try prompts like: "Create a Neon Cyber City zone with rain", "Add a giant loop", "Add a flying laser wasp enemy", "Give the boss 12 HP and a sweeping beam in phase 2", or "Make the sky sunset orange".',
        mode: 'noop',
        ops: [],
        source: 'offline',
      };
    }

    return {
      reply: notes.join(' · ') + '.',
      mode: 'patch',
      ops,
      source: 'offline',
    };
  }

  // ------------------------------------------------ JSON Extraction & Compact Context --
  function extractJson(text) {
    if (!text) return null;
    const trimmed = String(text).trim();
    try { return JSON.parse(trimmed); } catch (e) {}
    const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) {
      try { return JSON.parse(fence[1].trim()); } catch (e) {}
    }
    const first = trimmed.indexOf('{'), last = trimmed.lastIndexOf('}');
    if (first >= 0 && last > first) {
      try { return JSON.parse(trimmed.slice(first, last + 1)); } catch (e) {}
    }
    return null;
  }

  function compactContext(bp) {
    if (!bp) return 'No active custom zone yet (return mode:"create" with a complete ZoneBlueprint).';
    return JSON.stringify({
      id: bp.id,
      meta: bp.meta,
      theme: { id: bp.theme.id, tileStyle: bp.theme.tileStyle, weather: bp.theme.weather, backdrop: bp.theme.backdrop, lighting: bp.theme.lighting },
      music: bp.music,
      badniks: bp.badniks.map((b) => ({ id: b.id, name: b.name, behavior: b.behavior, attack: b.attack })),
      boss: bp.boss,
      segments: bp.segments,
    });
  }

  // ------------------------------------------------ Browser Direct Gemini v1 API --
  async function callGeminiDirect(prompt, currentBp, opts) {
    opts = opts || {};
    const apiKey = opts.apiKey || getSavedKey();
    if (!apiKey) throw new Error('No Gemini API key configured');
    const model = opts.model || getSavedModel();
    const fullInput = `CURRENT_ZONE_CONTEXT:\n${compactContext(currentBp)}\n\nUSER_REQUEST:\n${prompt}`;

    const res = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        model,
        system_instruction: SYSTEM_INSTRUCTION,
        input: fullInput,
        store: false,
      }),
    });
    if (!res.ok) {
      const errTxt = await res.text().catch(() => res.statusText);
      throw new Error(`Gemini API ${res.status}: ${errTxt.slice(0, 160)}`);
    }
    const data = await res.json();
    let outText = data.output_text || '';
    if (!outText && Array.isArray(data.outputs)) {
      outText = data.outputs.map((o) => o.text || '').join('\n');
    }
    if (!outText && Array.isArray(data.steps)) {
      for (const st of data.steps) {
        if (st.type === 'model_output' && st.text) outText += st.text;
        if (Array.isArray(st.parts)) for (const pt of st.parts) if (pt.text) outText += pt.text;
      }
    }
    const parsed = extractJson(outText);
    if (!parsed || (!parsed.blueprint && !Array.isArray(parsed.ops))) {
      throw new Error('Model response did not contain valid JSON blueprint/ops');
    }
    parsed.source = 'gemini:' + model;
    return parsed;
  }

  // ------------------------------------------------ Optional Local Node Bridge --
  let serverStatus = null;
  async function probeLocalServer(force) {
    if (serverStatus && !force) return serverStatus;
    if (typeof fetch !== 'function' || typeof location === 'undefined' || !/^https?:$/.test(location.protocol)) {
      serverStatus = { available: false };
      return serverStatus;
    }
    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 1200) : null;
      const res = await fetch('/api/maker/health', ctrl ? { signal: ctrl.signal } : undefined);
      if (timer) clearTimeout(timer);
      if (res.ok) {
        const info = await res.json();
        serverStatus = Object.assign({ available: true }, info);
        return serverStatus;
      }
    } catch (e) {}
    serverStatus = { available: false };
    return serverStatus;
  }

  async function callLocalServer(prompt, currentBp, opts) {
    const res = await fetch('/api/maker/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, blueprint: currentBp, model: (opts && opts.model) || getSavedModel() }),
    });
    if (!res.ok) throw new Error('Local server error ' + res.status);
    const data = await res.json();
    data.source = data.source || 'local-server';
    return data;
  }

  function getSavedKey() {
    try { return (typeof localStorage !== 'undefined' && localStorage.getItem(KEY_STORAGE)) || ''; } catch (e) { return ''; }
  }
  function setSavedKey(k) {
    try { if (typeof localStorage !== 'undefined') { if (k) localStorage.setItem(KEY_STORAGE, k.trim()); else localStorage.removeItem(KEY_STORAGE); } } catch (e) {}
  }
  function getSavedModel() {
    try { return (typeof localStorage !== 'undefined' && localStorage.getItem(MODEL_STORAGE)) || DEFAULT_MODEL; } catch (e) { return DEFAULT_MODEL; }
  }
  function setSavedModel(m) {
    try { if (typeof localStorage !== 'undefined' && m) localStorage.setItem(MODEL_STORAGE, m); } catch (e) {}
  }

  // ------------------------------------------------ Unified Hybrid Dispatch --
  async function processPrompt(prompt, currentBp, opts) {
    opts = opts || {};
    const pref = opts.backend || 'auto'; // 'auto' | 'server' | 'gemini' | 'offline'

    // 1. Local Node server bridge (when running tools/maker_server.js)
    if (pref === 'auto' || pref === 'server') {
      const srv = await probeLocalServer();
      if (srv.available && (srv.authMode !== 'offline' || pref === 'server')) {
        try { return await callLocalServer(prompt, currentBp, opts); }
        catch (e) { if (pref === 'server') throw e; }
      }
    }

    // 2. Direct Browser Gemini v1 API (when BYO API key is saved)
    if (pref === 'auto' || pref === 'gemini') {
      const key = opts.apiKey || getSavedKey();
      if (key) {
        try { return await callGeminiDirect(prompt, currentBp, opts); }
        catch (e) {
          const fallback = processOffline(prompt, currentBp);
          fallback.reply = `[Gemini fallback: ${e.message}] ` + fallback.reply;
          return fallback;
        }
      }
    }

    // 3. Always-available Deterministic Offline NLP
    return processOffline(prompt, currentBp);
  }

  G.MakerNLP = {
    DEFAULT_MODEL,
    MODELS,
    SYSTEM_INSTRUCTION,
    extractJson,
    compactContext,
    processOffline,
    callGeminiDirect,
    probeLocalServer,
    callLocalServer,
    processPrompt,
    getSavedKey,
    setSavedKey,
    getSavedModel,
    setSavedModel,
  };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
