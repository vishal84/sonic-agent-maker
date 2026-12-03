#!/usr/bin/env node
// Headless test suite for the Dynamic Zone & Level Maker subsystem (js/maker/* & tools/maker_server.js).
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const http = require('http');

const ROOT = path.join(__dirname, '..');
const CORE_FILES = [
  'core', 'characters/registry', 'characters/sonic', 'characters/tails', 'characters/robotnik',
  'terrain', 'player', 'levels/registry', 'levels/ice-cap', 'levels/lava-reef', 'levels/north-pole',
  'sprites/base', 'sprites/ice-cap', 'sprites/lava-reef', 'sprites/north-pole',
  'objects/base', 'objects/ice-cap', 'objects/lava-reef', 'objects/north-pole',
  'friends/base', 'friends/flicky', 'friends/seal', 'friends/pocky', 'friends/ricky',
  'friends/picky', 'friends/cucky', 'friends/pecky', 'friends/tocky', 'friends/emberfox',
  'badniks/base', 'badniks/ice-cap', 'badniks/lava-reef', 'badniks/north-pole',
  'bosses/base', 'bosses/ice-cap', 'bosses/lava-reef', 'bosses/north-pole',
  'synth', 'soundtrack', 'game',
  'maker/themes', 'maker/sprites', 'maker/badniks', 'maker/bosses',
  'maker/music', 'maker/blueprint', 'maker/nlp', 'maker/ui',
];
for (const f of CORE_FILES) {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, 'js', f + '.js'), 'utf8'), { filename: f + '.js' });
}

const G = globalThis.S3;
let passes = 0, failures = 0;
function assert(cond, msg) {
  if (cond) { passes++; console.log('  ok   - ' + msg); }
  else { failures++; console.log('  FAIL - ' + msg); }
}

async function main() {
  console.log('# 1. DOM-free Maker module loading & 9-bit Genesis palette quantization');
  {
    assert(!!G.Themes && !!G.registerTheme && !!G.MakerThemes, 'Theme registry loaded cleanly without DOM');
    assert(Object.keys(G.MakerThemes.PRESETS).length === 8, '8 starter Genesis theme presets registered');
    const q1 = G.quantizeGenesisHex('#123456');
    assert(/^#[0-9A-F]{6}$/.test(q1), 'quantizeGenesisHex returns valid uppercase hex (' + q1 + ')');
    const validCh = new Set(['00', '24', '48', '6D', '91', 'B6', 'DA', 'FF']);
    assert(validCh.has(q1.slice(1, 3)) && validCh.has(q1.slice(3, 5)) && validCh.has(q1.slice(5, 7)), 'channels snapped to 9-bit Genesis levels (' + q1 + ')');
    assert(typeof G.MakerSprites.compileBlueprintSprites === 'function', 'MakerSprites is DOM-free safe on load');
    assert(typeof G.MakerUI.mount === 'function', 'MakerUI is DOM-free safe on load');
  }

  console.log('\n# 2. All 8 Genesis starter blueprints compile & pass headless loop/physics validation');
  {
    for (const presetKey of Object.keys(G.MakerThemes.PRESETS)) {
      const bp = G.MakerBlueprint.createStarterBlueprint(presetKey);
      const val = G.MakerBlueprint.validateBlueprint(bp);
      assert(val.ok && val.errors.length === 0, `${presetKey} validated OK (loops=${val.stats.loops}, rings=${val.stats.rings}, badniks=${val.stats.badniks}, bossHP=${val.stats.bossHp})`);
      assert(val.warnings.length === 0, `${presetKey} has 0 physics/loop warnings${val.warnings.length ? ': ' + val.warnings.join('; ') : ''}`);
      assert(val.level.segmentMap.length === bp.segments.length, `${presetKey} segmentMap covers all ${bp.segments.length} segments`);
      // Verify ring heights on flat segment 1 sit at rolling Sonic height (floorY - 16)
      const seg1 = val.level.segmentMap[0];
      const seg1Rings = val.level.spawns.filter((s) => s.type === 'ring' && s.x >= seg1.x1 && s.x <= seg1.x2);
      const floorHit = val.level.floorBelow(seg1Rings[0].x, seg1.y1 - 40, 120, 1);
      assert(seg1Rings.length >= 4 && floorHit && Math.abs((floorHit.y - seg1Rings[0].y) - 16) <= 1, `${presetKey} ground rings sit at floorY - 16 (rolling height)`);
    }
  }

  console.log('\n# 3. All 8 CustomBadnik behaviors step cleanly & drop freed friends on defeat');
  {
    const bp = G.MakerBlueprint.createStarterBlueprint('cyber-city');
    const L = G.MakerBlueprint.compileBlueprint(bp);
    const g = new G.Game({ headless: true, skipTitle: true });
    g.loadCustomLevel(L, { skipTitleCard: true, silent: true });

    for (const beh of G.MakerBadniks.BEHAVIORS) {
      const id = 'test_' + beh;
      const spec = {
        id, name: 'Test ' + beh, behavior: beh,
        stats: { speed: 1.2, chargeSpeed: 3.2, aggroRange: 140, patrolRange: 64, ampY: 14 },
        attack: { type: beh === 'orbit_shield' ? 'shield_orbs' : (beh === 'turret' ? 'spread_shot' : 'aimed_shot'), speed: 2.5, interval: 60 },
        sprite: { mode: 'composer', chassis: 'beetle' },
      };
      const Cls = G.MakerBadniks.register(spec);
      const bx = 360, floorY = L.floorBelow(bx, 0, L.height, 1).y;
      const air = beh === 'hover_sine' || beh === 'dive_bomber' || beh === 'orbit_shield';
      // Park Sonic safely away (within aggro/camera range but not overlapping) during warmup
      g.sonic.respawn(120, L.floorBelow(120, 0, L.height, 1).y - 20);
      g.sonic.setBall(false); g.sonic.rolling = false; g.sonic.hurt = false; g.sonic.invuln = 0;
      g.tails.respawn(80, g.sonic.y);
      const bot = new Cls(g, bx, air ? floorY - 52 : floorY, { dir: -1 });
      g.objs.push(bot);
      for (let f = 0; f < 45; f++) bot.update();
      assert(!bot.dead && isFinite(bot.x) && isFinite(bot.y), `badnik behavior "${beh}" updated 45f cleanly`);
      // Simulate rolling Sonic destroying the badnik
      const scoreBefore = g.score;
      const friendsBefore = g.pending.filter((o) => o instanceof G.Friend).length;
      if (beh === 'burrow_leap') { bot.state = 'leap'; bot.t = 32; bot.update(); }
      g.sonic.x = bot.x; g.sonic.y = bot.cy; g.sonic.setBall(true); g.sonic.rolling = true; g.sonic.grounded = true;
      bot.update();
      const friendsAfter = g.pending.filter((o) => o instanceof G.Friend).length;
      assert(bot.dead && g.score > scoreBefore && friendsAfter > friendsBefore, `badnik "${beh}" destroyed by rolling Sonic (+score & freed friend)`);
    }
  }

  console.log('\n# 4. Multi-phase CustomBoss end-to-end fight -> defeat -> Capsule drop');
  {
    const bp = G.MakerBlueprint.createStarterBlueprint('cyber-city');
    bp.boss.hp = 6;
    bp.boss.phases = [
      { hpMin: 6, move: 'hover_sweep', speed: 1.8, attacks: [{ type: 'aimed_orb', interval: 40, speed: 2.5 }, { type: 'falling_platform_anvil', interval: 50 }, { type: 'orbit_shields', count: 3, interval: 180 }] },
      { hpMin: 3, move: 'slam_bounce', speed: 2.4, attacks: [{ type: 'sweeping_beam', interval: 60, telegraph: 24 }, { type: 'floor_shockwave', interval: 55 }, { type: 'spread_fan', count: 3, interval: 50, speed: 2.5 }, { type: 'summon_badnik', badnikId: 'neon_drone', interval: 90 }] },
    ];
    const L = G.MakerBlueprint.compileBlueprint(bp);
    const g = new G.Game({ headless: true, skipTitle: true });
    g.loadCustomLevel(L, { skipTitleCard: true, silent: true });
    const bt = L.spawns.find((s) => s.type === 'bosstrigger');
    g.warpTo(bt.x1 + 60, bt.floorY - 24);
    for (let f = 0; f < 90; f++) g.step();
    assert(!!g.boss && g.boss.state === 'fight', `CustomBoss spawned & entered fight state (hp=${g.boss && g.boss.hp})`);

    // Step through attacks + deal 6 hits cleanly across both phases
    let sawPhase2 = false;
    g.rings = 50;
    for (let hit = 0; hit < 6; hit++) {
      g.godMode = true;
      for (let f = 0; f < 45; f++) g.step();
      if (g.boss && g.boss.phaseIdx >= 1) sawPhase2 = true;
      if (g.boss && g.boss.state === 'fight') {
        g.boss.invuln = 0;
        g.sonic.hurt = false; g.sonic.dead = false;
        g.sonic.x = g.boss.x; g.sonic.y = g.boss.y;
        g.sonic.grounded = false; g.sonic.jumping = true; g.sonic.setBall(true); g.sonic.ysp = -2;
        g.step();
      }
    }
    assert(sawPhase2, 'CustomBoss transitioned from Phase 1 into Phase 2');
    assert(g.boss && g.boss.state === 'exploding', 'CustomBoss entered exploding state at 0 HP');
    for (let f = 0; f < 220; f++) g.step();
    const cap = g.objs.find((o) => o instanceof G.Objects.Capsule && !o.dead);
    assert(!g.boss && !!cap, 'CustomBoss escaped and dropped Egg Capsule');
  }

  console.log('\n# 5. Procedural YM2612/PSG Music Composer meets Genesis channel budgets');
  {
    for (const style of Object.keys(G.MakerMusic.STYLES)) {
      const cue = 'test_mus_' + style;
      G.MakerMusic.register(cue, { mode: 'synth', style, key: 'D', scale: 'minor', bpm: 142, seed: 77 });
      const song = G.Soundtrack.songs[cue];
      const compiled = G.Synth.compile(song);
      const fm = compiled.channels.filter((c) => c.type === 'fm' || c.type === 'dac').length;
      const psg = compiled.channels.filter((c) => c.type === 'psg').length;
      const noise = compiled.channels.filter((c) => c.type === 'noise').length;
      assert(fm <= 6 && psg <= 3 && noise <= 1 && compiled.loopTick !== null, `style "${style}" compiled (${fm} FM/DAC, ${psg} PSG, ${noise} noise, looping)`);
    }
  }

  console.log('\n# 6. Multi-turn Offline NLP iteration, Undo/Redo, JSON round-trip & Repo JS Export');
  {
    const r1 = await G.MakerNLP.processPrompt('Create a Neon Cyber City zone at night with rain and snowboard intro', null, { backend: 'offline' });
    assert(r1.mode === 'create' && r1.blueprint && r1.blueprint.theme.weather === 'rain' && r1.blueprint.meta.snowboardIntro === true, 'Turn 1: created Cyber City zone with rain + snowboard');
    let bp = r1.blueprint;

    const r2 = await G.MakerNLP.processPrompt('Make the sky sunset orange and change weather to fireflies', bp, { backend: 'offline' });
    assert(r2.mode === 'patch' && r2.ops.length > 0, 'Turn 2: parsed sky + weather patch');
    bp = G.MakerBlueprint.applyPatch(bp, r2.ops).bp;
    assert(bp.theme.weather === 'fireflies' && bp.theme.palette.sky[2] === '#FFDA48', 'Turn 2: applied sunset sky & fireflies');

    const r3 = await G.MakerNLP.processPrompt('Add a giant loop and add a purple flying laser wasp enemy that shoots spread shots', bp, { backend: 'offline' });
    const prevLoops = bp.segments.filter((s) => s.kind === 'loop').length;
    bp = G.MakerBlueprint.applyPatch(bp, r3.ops).bp;
    assert(bp.segments.filter((s) => s.kind === 'loop').length === prevLoops + 1, 'Turn 3: inserted new giant loop segment');
    assert(bp.badniks.some((b) => b.attack && b.attack.type === 'spread_shot'), 'Turn 3: added custom spread-shot flying wasp badnik');

    const r4 = await G.MakerNLP.processPrompt('Give the boss 14 HP, name it Egg Volt, and add a sweeping laser beam and falling anvils to phase 2', bp, { backend: 'offline' });
    bp = G.MakerBlueprint.applyPatch(bp, r4.ops).bp;
    assert(bp.boss.hp === 14 && bp.boss.name === 'Egg Volt', `Turn 4: updated boss (${bp.boss.name}, ${bp.boss.hp} HP)`);
    const p2Atks = (bp.boss.phases[1] && bp.boss.phases[1].attacks || []).map((a) => a.type);
    assert(p2Atks.includes('sweeping_beam') && p2Atks.includes('falling_platform_anvil'), 'Turn 4: added sweeping_beam + falling_platform_anvil to boss phase 2');

    const r5 = await G.MakerNLP.processPrompt('Set music to 156 bpm and remix music', bp, { backend: 'offline' });
    bp = G.MakerBlueprint.applyPatch(bp, r5.ops).bp;
    assert(bp.music.level.bpm === 156, 'Turn 5: updated music tempo to 156 BPM');

    const finalVal = G.MakerBlueprint.validateBlueprint(bp);
    assert(finalVal.ok && finalVal.errors.length === 0, 'Iterated zone passes full physics/loop/music validation');

    // Secret stripping, sandboxed localStorage fallback & Repo JS Module export
    const dirty = Object.assign({ apiKey: 'SECRET-KEY-123' }, bp);
    const cleaned = G.MakerBlueprint.stripSecrets(dirty);
    assert(cleaned.apiKey === undefined, 'stripSecrets removes API keys before save/export');
    const prevDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError: sandboxed iframe'); } });
    let sbOk = false;
    try {
      G.MakerBlueprint.Storage.save(bp);
      const listed = G.MakerBlueprint.Storage.list();
      sbOk = Array.isArray(listed) && listed.some((z) => z.id === bp.id);
      G.MakerBlueprint.Storage.remove(bp.id);
    } finally {
      if (prevDesc) Object.defineProperty(globalThis, 'localStorage', prevDesc);
      else delete globalThis.localStorage;
    }
    assert(sbOk, 'Storage falls back cleanly to in-memory store when localStorage getter throws SecurityError');
    const exp = G.MakerBlueprint.exportToRepoModules(bp);
    assert(Object.keys(exp.files).length === 5 && !!exp.files['js/levels/' + exp.slug + '.js'] && !!exp.files['zones/' + exp.slug + '.zone.json'], 'exportToRepoModules produces 5 symmetric zone files');
  }

  console.log('\n# 7. Local Node Bridge (tools/maker_server.js) API & security checks');
  {
    const { createServer } = require(path.join(ROOT, 'tools', 'maker_server.js'));
    const srv = createServer();
    await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
    const port = srv.address().port;

    const reqJson = (method, urlPath, body) => new Promise((resolve, reject) => {
      const data = body ? JSON.stringify(body) : null;
      const req = http.request({ hostname: '127.0.0.1', port, path: urlPath, method, headers: data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {} }, (res) => {
        let out = '';
        res.on('data', (c) => out += c);
        res.on('end', () => { try { resolve({ status: res.statusCode, json: JSON.parse(out) }); } catch (e) { resolve({ status: res.statusCode, text: out }); } });
      });
      req.on('error', reject);
      if (data) req.write(data);
      req.end();
    });

    const health = await reqJson('GET', '/api/maker/health');
    assert(health.status === 200 && health.json.ok === true && health.json.repoWritable === true, 'GET /api/maker/health returns ok');

    const chat = await reqJson('POST', '/api/maker/chat', { prompt: 'Create a Sunken Temple zone with 10 HP boss' });
    assert(chat.status === 200 && chat.json.mode === 'create' && chat.json.blueprint && chat.json.blueprint.boss.hp === 10, 'POST /api/maker/chat returns created blueprint');

    const trav = await reqJson('POST', '/api/maker/save-json', { blueprint: { id: '../escape' } });
    assert(trav.status === 400 && trav.json.ok === false, 'Path traversal slug rejected (400)');

    const resv = await reqJson('POST', '/api/maker/export-repo', { blueprint: { id: 'ice-cap' } });
    assert(resv.status === 400 && resv.json.ok === false, 'Reserved built-in slug "ice-cap" protected from overwrite (400)');

    await new Promise((resolve) => srv.close(resolve));
  }

  console.log(`\nSummary: ${passes} passed, ${failures} failed`);
  process.exit(failures > 0 ? 1 : 0);
}

main().catch((err) => { console.error(err); process.exit(1); });
