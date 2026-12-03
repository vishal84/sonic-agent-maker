#!/usr/bin/env node
// Headless full-game simulation: boots the real Game class (no DOM), drives Sonic with a simple
// bot through the whole act and asserts the gameplay systems work end to end:
// rings, badniks, monitors, springs, checkpoints, Tails AI/respawn, boss fight, capsule, results.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core', 'characters/registry', 'characters/sonic', 'characters/tails', 'characters/robotnik', 'terrain', 'player', 'levels/registry', 'levels/ice-cap', 'levels/lava-reef', 'levels/north-pole', 'sprites/base', 'sprites/ice-cap', 'sprites/lava-reef', 'sprites/north-pole', 'objects/base', 'objects/ice-cap', 'objects/lava-reef', 'objects/north-pole', 'friends/base', 'friends/flicky', 'friends/seal', 'friends/pocky', 'friends/ricky', 'friends/picky', 'friends/cucky', 'friends/pecky', 'friends/tocky', 'friends/emberfox', 'badniks/base', 'badniks/ice-cap', 'badniks/lava-reef', 'badniks/north-pole', 'bosses/base', 'bosses/ice-cap', 'bosses/lava-reef', 'bosses/north-pole', 'game']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'), { filename: f + '.js' });
}
const G = globalThis.S3;
let failures = 0, passes = 0;
function assert(cond, msg) { if (cond) { passes++; console.log('  ok   - ' + msg); } else { failures++; console.log('  FAIL - ' + msg); } }
const sfxSeen = new Set();

function newGame() {
  const g = new G.Game({ headless: true, skipTitle: true });
  g.restart();
  return g;
}
function press(g, keys) { Object.assign(g.input, { left: false, right: false, up: false, down: false, jump: false, start: false }, keys || {}); }
function run(g, frames, bot) {
  for (let i = 0; i < frames; i++) {
    press(g, bot ? bot(i, g) : {});
    g.step();
    for (const s of g.sfxQueue) sfxSeen.add(s);
    g.sfxQueue.length = 0;
    for (const p of g.players) if (!isFinite(p.x) || !isFinite(p.y)) throw new Error(p.kind + ' non-finite at frame ' + i);
  }
}
// Naive runner bot: hold right; jump when pushing against something, when stuck, or on a timer.
function makeBot() {
  let lastX = 0, stuck = 0, jumpT = 0;
  return (i, g) => {
    const s = g.sonic;
    if (g.state !== 'play') return { start: (i % 40) === 0 };
    if (Math.abs(s.x - lastX) < 0.3 && s.grounded) stuck++; else stuck = 0;
    lastX = s.x;
    if (jumpT > 0) jumpT--;
    if ((s.pushing || stuck > 30) && s.grounded && jumpT === 0) jumpT = 12;
    const inBoss = g.bossArena && s.x > g.bossArena.x1;
    const boss = g.boss;
    let jump = jumpT > 6;
    let right = true, left = false;
    if (inBoss && boss && !boss.dead) {
      // chase the Eggmobile and jump when under it
      const dx = boss.x - s.x;
      right = dx > 6; left = dx < -6;
      if (Math.abs(dx) < 40 && s.grounded && boss.y > s.y - 110) jump = true;
      if (!s.grounded) jump = true;
    } else if (inBoss && !boss) {
      // capsule: run to it and jump on the button
      const cap = g.objs.find((o) => o instanceof G.Objects.Capsule && !o.dead);
      if (cap) { const dx = cap.x - s.x; right = dx > 4; left = dx < -4; if ((Math.abs(dx) < 30 || s.pushing) && s.grounded && !s.prevJump && cap.state === 'idle') jump = true; if (!s.grounded && s.ysp < 0) jump = true; }
    }
    return { right, left, jump };
  };
}

console.log('# 1. Boot + object population');
{
  const g = newGame();
  const types = {};
  for (const o of g.objs) { const n = o.constructor.name; types[n] = (types[n] || 0) + 1; }
  assert(g.objs.length > 100, `objects spawned (${g.objs.length})`);
  assert(types.Ring > 60 && types.Penguinator >= 5 && types.StarPointer >= 3 && types.Monitor >= 5 && types.Checkpoint === 3, 'object mix: ' + JSON.stringify(types));
  assert(g.level.id === 'icecap' && g.level.name === 'ICE CAP ZONE' && g.level.act === 1, `Ice Cap metadata loaded (${g.level.name} Act ${g.level.act})`);
  const swSpawns = g.level.spawns.filter((s) => s.type === 'lightswitch').length;
  assert(!g.level.night && !g.level.darkMechanic && swSpawns === 0 && (types.LightSwitch || 0) === 0,
    `Ice Cap Act 1 is classic sky-blue with no darkness/switches (night=${!!g.level.night}, darkMechanic=${!!g.level.darkMechanic}, lightswitches=${swSpawns})`);
  assert(g.sonic.boarding === true, 'Sonic starts on the snowboard');
  assert(g.level.dyn.length > 0, 'dynamic solids registered');
}

console.log('# 2. Snowboard run smashes the ice wall and ends boarding');
{
  const g = newGame();
  run(g, 600, (i) => ({ right: true }));
  assert(!g.sonic.boarding, 'boarding ended by frame 600 (x=' + g.sonic.x.toFixed(0) + ')');
  assert(!g.objs.some((o) => o instanceof G.Objects.IceWall && !o.dead), 'ice wall destroyed');
  assert(g.rings > 0, 'rings collected on the way (' + g.rings + ')');
  assert(g.sonic.x > 1700, 'Sonic is past the wall');
}

console.log('# 3. Full run to the boss arena, Tails keeps up');
let bossGame;
{
  const g = newGame(); bossGame = g;
  const bot = makeBot();
  let tailsFlights = 0, wasFlying = false, maxTailsGap = 0, checkpointsHit = 0, lastCp = null;
  let frames = 0;
  for (; frames < 9000; frames++) {
    press(g, bot(frames, g)); g.step();
    for (const s of g.sfxQueue) sfxSeen.add(s); g.sfxQueue.length = 0;
    if (g.tails.flying && !wasFlying) tailsFlights++;
    wasFlying = g.tails.flying;
    if (!g.tails.flying) maxTailsGap = Math.max(maxTailsGap, Math.abs(g.tails.x - g.sonic.x));
    if (g.checkpoint && g.checkpoint.id !== lastCp) { lastCp = g.checkpoint.id; checkpointsHit++; }
    if (g.bossArena) break;
  }
  assert(g.bossArena !== null, `reached the boss arena in ${frames} frames (${(frames / 60).toFixed(1)}s), lives=${g.lives}, score=${g.score}`);
  assert(checkpointsHit >= 2, 'checkpoints activated: ' + checkpointsHit);
  assert(g.score > 0, 'score accumulated: ' + g.score);
  assert(!isNaN(g.tails.x), 'Tails position finite; flights=' + tailsFlights + ' maxGap=' + maxTailsGap.toFixed(0));
  assert(g.camBounds.x1 === 7040 && g.camBounds.x2 === 7360, 'camera locked to the arena');
  assert(g.boss && g.boss.hp === 8, 'Eggmobile spawned with 8 HP');
}

console.log('# 4. Boss fight: Eggmobile takes 8 hits, capsule drops, act clears');
{
  const g = bossGame; const bot = makeBot();
  let frames = 0, minHp = 8, hadResults = false;
  for (; frames < 12000; frames++) {
    press(g, bot(frames, g)); g.step();
    for (const s of g.sfxQueue) sfxSeen.add(s); g.sfxQueue.length = 0;
    if (g.boss) minHp = Math.min(minHp, g.boss.hp);
    if (g.state === 'results') hadResults = true;
    if (g.state === 'end' || g.state === 'gameover' || (g.results && g.results.done)) break;
  }
  assert(minHp === 0, `boss defeated (min hp ${minHp}) after ${frames} frames`);
  assert(hadResults, 'results screen reached, state=' + g.state);
  assert(g.results && g.results.done && g.results.total > 0, 'bonus tally completed: ' + JSON.stringify(g.results));
  assert(g.lives >= 1, 'did not game-over during the fight (lives=' + g.lives + ')');
}

console.log('# 5. Damage, ring scatter, death & checkpoint respawn');
{
  const g = newGame();
  run(g, 400, () => ({ right: true }));                    // through the first rings + checkpoint 1
  for (const o of g.objs) if (o instanceof G.Objects.LostRing) o.dead = true;
  g.rings = 12; const ringsBefore = g.rings;
  const pen = g.objs.find((o) => o instanceof G.Objects.Penguinator && !o.dead);
  // Teleport Sonic next to a penguinator while standing: he gets hurt and scatters rings.
  g.sonic.respawn(pen.x - 20, pen.y - 19); g.sonic.boarding = false; g.sonic.layer = 1; g.sonic.input.right = false; g.snapCamera();
  run(g, 60, () => ({}));
  assert(g.rings === 0 && ringsBefore > 0, `rings scattered on hit (${ringsBefore} -> ${g.rings})`);
  const lost = g.objs.filter((o) => o instanceof G.Objects.LostRing && !o.dead).length;
  assert(lost === Math.min(32, ringsBefore), 'lost rings spawned: ' + lost);
  // Die by falling into the void and respawn at the checkpoint with lives-1.
  const cp = g.checkpoint; const lives = g.lives;
  assert(cp && cp.id === 1, 'checkpoint 1 recorded');
  g.sonic.y = g.level.height + 100; g.sonic.ysp = 0;
  run(g, 400, () => ({}));
  assert(g.lives === lives - 1 && !g.sonic.dead && Math.abs(g.sonic.x - cp.x) < 2, `respawned at checkpoint (lives ${lives}->${g.lives}, x=${g.sonic.x.toFixed(0)})`);
  assert(g.objs.some((o) => o instanceof G.Objects.Ring), 'rings re-populated after respawn');
}

console.log('# 6. Monitor smash, spring launch, spikes');
{
  const g = newGame();
  for (const o of g.objs) if (o instanceof G.Objects.Penguinator) o.destroy();   // isolate from badniks
  const mon = g.objs.find((o) => o instanceof G.Objects.Monitor && o.item === 'ring');
  g.sonic.respawn(mon.x - 60, mon.y - 19); g.sonic.boarding = false; g.snapCamera();
  run(g, 20, () => ({}));
  run(g, 30, () => ({ right: true, down: true }));          // walk a bit then roll
  let ringsAtBreak = -1;
  run(g, 160, (i, gg) => { if (mon.broken && ringsAtBreak < 0) ringsAtBreak = gg.rings; return { right: !mon.broken, jump: !mon.broken }; });   // jump into it (ball), then stop
  assert(mon.broken, 'ring monitor broken by a jumping ball');
  assert(g.rings >= ringsAtBreak + 10, `ring monitor awarded 10 rings (${ringsAtBreak} -> ${g.rings})`);
  // Badnik: drop onto a Penguinator as a ball.
  const g2 = newGame(); const pen2 = g2.objs.find((o) => o instanceof G.Objects.Penguinator);
  const score0 = g2.score;
  g2.sonic.respawn(pen2.x + pen2.dir * 22, pen2.y - 70); g2.sonic.boarding = false; g2.sonic.setBall(true); g2.sonic.jumping = true; g2.snapCamera();
  run(g2, 40, () => ({}));
  assert(pen2.dead && g2.score === score0 + 100, `penguinator destroyed by a ball (+100 score: ${g2.score - score0})`);
  const spr = g.objs.find((o) => o instanceof G.Objects.Spring);
  g.sonic.respawn(spr.x - 40, spr.y - 19); g.snapCamera();
  let minY = Infinity; run(g, 150, (i, gg) => { minY = Math.min(minY, gg.sonic.y); return { right: i < 20 }; });
  assert(spr.y - minY > 150, `yellow spring launched Sonic ${(spr.y - minY).toFixed(0)}px up`);
  const spk = g.objs.find((o) => o instanceof G.Objects.Spikes);
  g.rings = 5; g.sonic.respawn(spk.x, spk.y - 60); g.sonic.invuln = 0; g.snapCamera();
  let hurt = false, ringsWhenHurt = -1; run(g, 60, (i, gg) => { if (gg.sonic.hurt && !hurt) { hurt = true; ringsWhenHurt = gg.rings; } return {}; });
  assert(hurt && ringsWhenHurt === 0, 'spikes hurt Sonic and scattered his rings');
}

console.log('# 7. Tails flies back when lost');
{
  const g = newGame();
  run(g, 300, () => ({ right: true }));
  g.tails.x = 10; g.tails.y = 300; g.tails.grounded = false;   // strand Tails far behind
  let flew = false; run(g, 400, (i, gg) => { if (gg.tails.flying) flew = true; return { right: i < 60 }; });
  assert(flew, 'Tails entered flight mode after being off-screen');
  run(g, 900, () => ({}));
  assert(!g.tails.flying && Math.abs(g.tails.x - g.sonic.x) < 64, `Tails landed next to Sonic (gap ${Math.abs(g.tails.x - g.sonic.x).toFixed(0)}px)`);
  assert(g.tails.layer === g.sonic.layer, 'Tails on the same collision layer as Sonic');
}

console.log('# 8. Super Sonic: 50 rings + a second jump press in the air');
{
  const g = newGame();
  for (const o of g.objs) if (o instanceof G.Objects.Penguinator) o.destroy();
  const flat = { x: 1500, y: 1024 - 19 };                   // flat cave floor at y=1024
  const place = (gg) => { gg.sonic.respawn(flat.x, flat.y); gg.sonic.boarding = false; gg.sonic.endBoarding(); gg.snapCamera(); run(gg, 40, () => ({})); };   // 40 frames: title card over
  // double jump = jump, release, press again while still rising
  const doubleJump = (i) => ({ jump: i < 2 || (i >= 8 && i < 10) });
  place(g); g.rings = 20;
  run(g, 40, doubleJump);
  assert(!g.sonic.super && g.sonic.transforming === 0, 'with 20 rings the double jump does nothing');
  place(g); g.rings = 60;
  let frozen = null;
  run(g, 60, (i, gg) => { if (gg.sonic.transforming > 0 && frozen === null) frozen = { x: gg.sonic.x, y: gg.sonic.y, t: i }; return doubleJump(i); });
  assert(frozen && frozen.t < 12, 'transformation started on the second press (frame ' + (frozen && frozen.t) + ')');
  assert(g.sonic.super, 'Sonic is Super Sonic after the transformation freeze');
  assert(g.sonic.anim !== 'transform' && g.sonic.y >= frozen.y, 'he hung in the air during the transformation then dropped out of it');
  assert(sfxSeen.has('transform') && sfxSeen.has('music:super'), 'transform jingle + super music triggered');
  assert(g.sonic.protected && g.sonic.canHurtEnemies, 'Super Sonic is invulnerable and destroys badniks on touch');
  // speed: top ground speed 10 instead of 6
  run(g, 60, () => ({}));
  let maxG = 0; run(g, 150, (i, gg) => { maxG = Math.max(maxG, Math.abs(gg.sonic.gsp)); return { right: true }; });
  assert(maxG > 8.5, `super top speed reached (${maxG.toFixed(2)} px/f)`);
  // ring drain: ~1 ring per second while super (brake to a standstill first so nothing is collected)
  run(g, 60, (i, gg) => ({ left: gg.sonic.gsp > 0.5 }));
  run(g, 30, () => ({}));
  const r0 = g.rings; run(g, 180, () => ({}));
  assert(g.rings <= r0 - 2 && g.rings >= r0 - 4, `rings drain about 1/sec (${r0} -> ${g.rings} in 180 frames)`);
  // contact with a badnik: it dies, Sonic does not get hurt, rings are not scattered
  const g2 = newGame(); const pen = g2.objs.find((o) => o instanceof G.Objects.Penguinator);
  place(g2); g2.rings = 55; run(g2, 60, doubleJump);
  assert(g2.sonic.super, 'second game: transformed');
  run(g2, 60, () => ({}));
  pen.x = g2.sonic.x + 120; pen.y = 1024; pen.dir = -1;      // bring the Penguinator onto the same flat floor
  let hurt = false; run(g2, 150, (i, gg) => { if (gg.sonic.hurt) hurt = true; return { right: !pen.dead }; });
  assert(pen.dead && !hurt && g2.rings > 40, `walked through a Penguinator: destroyed=${pen.dead}, hurt=${hurt}, rings=${g2.rings}`);
  // reverting: rings reach 0 -> normal Sonic, level music back
  g2.rings = 1; sfxSeen.delete('music:level');
  run(g2, 130, () => ({}));
  assert(!g2.sonic.super && g2.rings === 0, 'reverted to normal Sonic when the rings ran out');
  assert(sfxSeen.has('music:level'), 'level music restored after reverting');
  // every frame the renderer can ask for exists in the generated sprite bank (built with a canvas stub)
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, set fillStyle(v) {} }), width: 0, height: 0 }) };
  G.buildSprites();
  const base = ['sonic_idle', 'sonic_walk7', 'sonic_run3', 'sonic_roll4', 'sonic_spindash5', 'sonic_skid3', 'sonic_push3', 'sonic_spring', 'sonic_balance2', 'sonic_impatient1', 'sonic_victory3', 'sonic_transform4', 'sonic_hurt', 'sonic_dead', 'sonic_board0', 'sonic_board2', 'sonic_boardjump'];
  const need = base.slice();
  for (let v = 0; v < 3; v++) for (const n of base) if (!/transform|dead/.test(n)) need.push('super' + v + '_' + n.slice(6));
  const tailsNeed = ['tails_idle', 'tails_idle_blink', 'tails_idle_wag4', 'tails_lookup', 'tails_crouch', 'tails_walk7', 'tails_run3', 'tails_roll3', 'tails_spindash2', 'tails_fly3', 'tails_skid1', 'tails_push3', 'tails_spring1', 'tails_hurt', 'tails_dead'];
  const missing = need.concat(tailsNeed).filter((n) => !G.sprites[n]);
  assert(missing.length === 0, `all ${need.length + tailsNeed.length} Sonic / Super Sonic / Tails Genesis frames generated` + (missing.length ? ' (missing: ' + missing.join(',') + ')' : ''));
  assert(G.sprites.sonic_idle.w === 29 && G.sprites.sonic_idle.h === 39 && G.sprites.tails_idle.w === 33 && G.sprites.tails_idle.h === 31, 'authentic Genesis Sonic (29x39) and Tails (33x31) idle dimensions verified');
}

console.log('# 10. Character profiles (js/characters/*) drive the players');
{
  const C = G.Characters;
  assert(C && C.sonic && C.tails && C.robotnik, 'G.Characters registry has sonic, tails and robotnik');
  for (const k of ['sonic', 'tails']) {
    const d = C[k];
    assert(d.hitbox && d.physics && d.abilities && d.anims && d.sprites && d.palettes && d.palettes.main, k + ' profile: hitbox, physics, abilities, anims, sprites, palettes');
  }
  assert(C.robotnik.boss && C.robotnik.sprites && C.robotnik.palettes && C.robotnik.deathEgg, 'robotnik profile: boss tunables, sprites, palettes, Death Egg');
  const g = newGame();
  assert(g.sonic.def === C.sonic && g.tails.def === C.tails, 'players are bound to their profiles');
  assert(g.sonic.standHR === C.sonic.hitbox.standHR && g.tails.standHR === C.tails.hitbox.standHR && g.tails.standHR === 15 && g.sonic.standHR === 19, 'hitboxes come from the profiles (Sonic 19, Tails 15)');
  assert(g.tails.cpu === true && g.sonic.cpu === false, 'Tails is the CPU sidekick, Sonic the player');
  assert(typeof G.TailsAI === 'function' && C.tails.AI === G.TailsAI && C.tails.ai.delay === 16, 'Tails AI lives in the Tails profile (16-frame follow delay)');
  const flat = { x: 1500, y: 1024 - 19 };
  const place = (gg) => { for (const o of gg.objs) if (o instanceof G.Objects.Penguinator) o.destroy(); gg.sonic.respawn(flat.x, flat.y); gg.sonic.endBoarding(); gg.snapCamera(); run(gg, 40, () => ({})); };
  // live tweak: top speed
  C.sonic.physics.top = 4;
  const g2 = newGame(); place(g2);
  let maxG = 0; run(g2, 200, (i, gg) => { maxG = Math.max(maxG, Math.abs(gg.sonic.gsp)); return { right: true }; });
  delete C.sonic.physics.top;
  assert(maxG > 3.5 && maxG < 4.6, `editing G.Characters.sonic.physics.top changes Sonic's top speed (max ${maxG.toFixed(2)} px/f)`);
  // live tweak: Super form ring threshold
  const sf = C.sonic.abilities.superForm, rings0 = sf.rings; sf.rings = 30;
  const g3 = newGame(); place(g3); g3.rings = 35;
  run(g3, 60, (i) => ({ jump: i < 2 || (i >= 8 && i < 10) }));
  sf.rings = rings0;
  assert(g3.sonic.super, 'superForm.rings is read from the profile (35 rings transform when the threshold is 30)');
  // Tails has no Super form: his double jump does not emit the transformation event
  const t = g3.tails; t.respawn(flat.x - 40, flat.y); run(g3, 20, () => ({}));
  let tailsDouble = false; t.jumping = true; t.grounded = false; t.input.jump = false; t.update(); t.input.jump = true; t.update(); tailsDouble = t.events.includes('doublejump');
  assert(!tailsDouble, 'Tails has no Super-form double jump');
}

console.log('# 11. Springs: Sonic holds the S3K look-up spring pose ($8E), no twirl');
{
  const g = newGame();
  for (const o of g.objs) if (o instanceof G.Objects.Penguinator) o.destroy();
  const spr = g.objs.find((o) => o instanceof G.Objects.Spring);
  g.sonic.respawn(spr.x, spr.y - 60); g.sonic.boarding = false; g.snapCamera();
  let springFrames = 0, after = null; const names = new Set();
  run(g, 140, (i, gg) => {
    const s = gg.sonic;
    if (s.anim === 'spring') { springFrames++; names.add(G.spriteName(s, gg.frame)); }
    else if (springFrames > 0 && after === null && !s.grounded) after = s.anim;
    return {};
  });
  assert(springFrames >= 40, `spring pose held while rising (${springFrames} frames)`);
  assert(names.size === 1 && names.has('sonic_spring'), 'only the look-up frame is shown: ' + [...names].join(','));
  assert(after === 'fall', 'then he switches to the airborne walk animation (' + after + ')');
  const t = g.tails; t.springUp(t.y, 10); const tn = new Set();
  for (let i = 0; i < 16; i++) { t.updateAnim(); tn.add(G.spriteName(t, i)); }
  assert(tn.size === 2 && tn.has('tails_spring0') && tn.has('tails_spring1'), 'Tails alternates his two spring frames: ' + [...tn].join(','));
}

console.log('# 12. Robotnik: Sonic 3 Egg Mobile + Ice Cap end-boss machine, Death Egg');
{
  const R = G.Characters.robotnik;
  const need = ['robotnik_head0', 'robotnik_head1', 'robotnik_head_hurt', 'robotnik_head_defeated', 'eggmobile', 'eggmobile_cockpit', 'eggmobile_flame',
    'iczboss_body', 'iczboss_body_flash', 'iczboss_pole', 'iczboss_platform', 'iczboss_engine', 'iczboss_engine_broken', 'iczboss_half_l', 'iczboss_half_r', 'frost_ball', 'frost_cloud4', 'deathegg'];
  const missing = need.filter((n) => !G.sprites[n]);
  assert(!missing.length, `all ${need.length} Robotnik / boss / Death Egg frames generated` + (missing.length ? ' (missing: ' + missing.join(',') + ')' : ''));
  assert(!G.sprites.sonic_spring1 && !G.sprites.freezeshot0 && G.sprites.eggmobile.w === 56 && G.sprites.eggmobile.h === 48 && G.sprites.robotnik_head0.w === 32 && G.sprites.deathegg.w === 128 && G.sprites.deathegg.h === 128,
    'authentic dimensions (Egg Mobile 56x48, head 32x16, Death Egg 128x128); old twirl/procedural frames gone');
  const g = newGame(), A = { x1: 7040, x2: 7360, floorY: 768, ceilY: 548 };
  g.sonic.respawn(7100, A.floorY - 19); g.sonic.boarding = false; g.startBoss(A); g.snapCamera();
  run(g, 2, () => ({}));
  const b = g.boss;
  assert(b && b.hp === R.boss.hp && b.hp === 8, 'boss HP comes from G.Characters.robotnik.boss.hp');
  const heads = new Set(); run(g, 30, (i, gg) => { heads.add(b.headSprite()); return {}; });
  assert(heads.size === 2 && heads.has('robotnik_head0') && heads.has('robotnik_head1'), 'Robotnik head animates frames 0/1 (' + [...heads].join(',') + ')');
  b.hit(g.sonic);
  assert(b.headSprite() === 'robotnik_head_hurt' && b.hp === 7, 'hit: hurt head frame while flashing');
  b.flash = 0; b.hp = 1; b.hit(g.sonic);
  assert(b.state === 'defeated' && b.headSprite() === 'robotnik_head_defeated', 'defeat: charred head frame');
  let escaped = false, capsule = false;
  run(g, 600, (i, gg) => { if (b.state === 'escape') escaped = true; if (gg.objs.some((o) => o instanceof G.Objects.Capsule)) capsule = true; return {}; });
  assert(escaped && capsule && b.dead, 'machine breaks apart, Robotnik escapes in the Egg Mobile, capsule drops');
}

console.log('# 13. Getting hit vs dying: S3 hurt frame (falls backwards) and death frame (arms out)');
{
  const S = G.Characters.sonic.sprites, T = G.Characters.tails.sprites;
  assert(S.sonic_hurt[4] !== S.sonic_dead[4] && T.tails_hurt[4] !== T.tails_dead[4], 'hurt and death are different frames for Sonic and Tails');
  // Sonic 3 AniSonic1A / AniTails1A (hurt) = mapping frames $8D / $8A; AniSonic18 / AniTails18 (death) = $A7 / $9C
  assert(S.sonic_hurt[0] === 39 && S.sonic_hurt[1] === 31 && T.tails_hurt[0] === 32 && T.tails_hurt[1] === 31,
    `hurt = knocked-back pose (Sonic $8D ${S.sonic_hurt[0]}x${S.sonic_hurt[1]}, Tails $8A ${T.tails_hurt[0]}x${T.tails_hurt[1]})`);
  assert(S.sonic_dead[0] === 33 && S.sonic_dead[1] === 40 && T.tails_dead[0] === 29 && T.tails_dead[1] === 32,
    `death = arms-out pose (Sonic $A7 ${S.sonic_dead[0]}x${S.sonic_dead[1]}, Tails $9C ${T.tails_dead[0]}x${T.tails_dead[1]})`);
  const g = newGame(), s = g.sonic, flat = { x: 1500, y: 1024 - 19 };
  for (const o of g.objs) if (o instanceof G.Objects.Penguinator) o.destroy();
  s.respawn(flat.x, flat.y); s.endBoarding(); g.snapCamera(); run(g, 40, () => ({}));
  g.rings = 10; s.takeDamage(s.x + 12, g);
  const hurt = new Set(); run(g, 12, (i, gg) => { hurt.add(G.spriteName(gg.sonic, gg.frame)); return {}; });
  assert(hurt.size === 1 && hurt.has('sonic_hurt') && s.xsp < 0 && !s.grounded, 'hit from the right: knocked back left, showing only sonic_hurt (' + [...hurt].join(',') + ')');
  run(g, 120, () => ({}));
  assert(!s.hurt && s.grounded && !s.dead, 'hurt state ends when he lands');
  s.invuln = 0; g.rings = 0; s.takeDamage(s.x + 12, g);
  const dead = new Set(); run(g, 10, (i, gg) => { dead.add(G.spriteName(gg.sonic, gg.frame)); return {}; });
  assert(s.dead && dead.size === 1 && dead.has('sonic_dead'), 'hit with no rings: dies showing the arms-out death frame (' + [...dead].join(',') + ')');
  const g2 = newGame(), t = g2.tails;                     // fresh game: Tails isn't in his fly-back-in mode
  t.respawn(flat.x - 40, flat.y); t.takeDamage(t.x + 12, g2); t.updateAnim();
  assert(t.hurt && G.spriteName(t, g2.frame) === 'tails_hurt', 'Tails shows his own hurt frame when hit (' + G.spriteName(t, g2.frame) + ')');
  // knocked back into a pit: the bottom of the level still kills him (no endless fall while hurt)
  const s2 = g2.sonic;
  for (const o of g2.objs) if (o instanceof G.Objects.Penguinator) o.destroy();
  s2.respawn(flat.x, flat.y); s2.endBoarding(); g2.snapCamera(); run(g2, 40, () => ({}));
  g2.rings = 5; s2.takeDamage(s2.x + 12, g2); s2.y = g2.level.height + 60;
  run(g2, 3, () => ({}));
  assert(s2.dead && G.spriteName(s2, g2.frame) === 'sonic_dead', 'falling out of the level while hurt kills him (death frame), no endless fall');
}

console.log('# 14. Authentic S3 Egg Capsule, Badniks (Penguinator / Star Pointer), Monitors & working Speed Boost');
{
  const S = G.sprites;
  assert(S.capsule && S.capsule.w === 64 && S.capsule.h === 80 && S.capsule.ax === 32 && S.capsule.ay === 80 &&
    S.capsule_open && S.capsule_open.w === 64 && S.capsule_open.h === 73 && S.capsule_door0 && S.capsule_door1,
    `authentic S3 Egg Capsule sprites (closed ${S.capsule && S.capsule.w}x${S.capsule && S.capsule.h}, open ${S.capsule_open && S.capsule_open.w}x${S.capsule_open && S.capsule_open.h})`);
  assert(S.penguinator0 && S.penguinator0.w === 24 && S.penguinator0.h === 32 && S.penguinator1.w === 24 && S.penguinator2 && S.penguinator2.w === 24 &&
    S.penguinator_dive && S.penguinator_dive.w === 40 && S.penguinator_slide.w === 40 && S.penguinator_slide.h === 24 && S.penguinator_slide1,
    `authentic S3 Penguinator sprites (walk 24x32, dive 40x32, slide ${S.penguinator_slide && S.penguinator_slide.w}x${S.penguinator_slide && S.penguinator_slide.h})`);
  assert(S.starpointer && S.starpointer.w === 48 && S.starpointer.h === 48 && S.starpointer_in && S.starpointer_in.w === 16 && S.starpointer_in.h === 16 &&
    S.starpointer_orb && S.starpointer_orb.w === 16 && S.starpointer_orb.h === 16,
    `authentic S3 Star Pointer sprites (full ${S.starpointer && S.starpointer.w}x${S.starpointer && S.starpointer.h}, core 16x16, orb 16x16)`);
  const monItems = ['ring', 'shield', 'shoes', '1up', 'invinc', 'super', 'eggman', 'static'];
  assert(monItems.every((k) => S['monitor_' + k] && S['monitor_' + k].w === 32 && S['monitor_' + k].h === 32 && S['monitor_icon_' + k] && S['monitor_icon_' + k].w === 16) &&
    S.monitor_broken && S.monitor_broken.w === 32 && S.monitor_broken.h === 16,
    'authentic S3 Monitor shells (32x32 intact, 32x16 broken) + 16x16 CRT icons generated');
  assert(S.animal0 && S.animal0.w === 16 && S.animal1 && S.seal0 && S.seal0.w === 16 && S.seal1,
    'authentic S3 Animal sprites (Blue Flicky + Seal 16x16) generated');

  // Speed Boost monitor test: (A) rolling along the ground into a shoes monitor smashes it via onPush without uncurling
  const g = newGame(), flatY = 1024;
  for (const o of g.objs) if (o instanceof G.Objects.Penguinator || o instanceof G.Objects.Monitor) o.destroy();
  const s = g.sonic;
  s.respawn(1500, flatY - 19); s.endBoarding(); g.snapCamera(); run(g, 40, () => ({}));
  const mRoll = new G.Objects.Monitor(g, 1580, flatY, 'shoes'); g.add(mRoll);
  s.gsp = 5; s.rolling = true; s.setBall(true);
  run(g, 30, () => ({ right: true }));
  assert(mRoll.broken && s.speedShoes > 1100 && s.gsp >= 9, `rolling into Speed Shoes monitor smashes it and boosts Sonic immediately (speedShoes=${s.speedShoes}, gsp=${s.gsp.toFixed(2)})`);
  s.rolling = false; s.setBall(false);
  let maxG = 0;
  run(g, 60, (i, gg) => { maxG = Math.max(maxG, gg.sonic.gsp); return { right: true }; });
  assert(maxG > 10.5, `Speed Shoes top speed reached (${maxG.toFixed(2)} px/f > normal 6.0)`);

  // (B) landing on top of a shoes monitor smashes it and rebounds Sonic
  s.speedShoes = 0; s.respawn(1500, flatY - 80); s.grounded = false; s.jumping = true; s.setBall(true); s.ysp = 4;
  const mLand = new G.Objects.Monitor(g, 1500, flatY, 'shoes'); g.add(mLand);
  run(g, 20, () => ({}));
  assert(mLand.broken && s.speedShoes > 1100, `landing on Speed Shoes monitor smashes it and grants Speed Shoes (${s.speedShoes})`);

  // (C) jumping into a monitor from below (onBump) smashes it
  s.speedShoes = 0; s.respawn(1500, flatY - 19); s.grounded = false; s.jumping = true; s.setBall(true); s.ysp = -6;
  const mBump = new G.Objects.Monitor(g, 1500, flatY - 28, 'shoes'); g.add(mBump);
  run(g, 10, () => ({}));
  assert(mBump.broken && s.speedShoes > 1100, `bumping Speed Shoes monitor from below smashes it and grants Speed Shoes (${s.speedShoes})`);

  // (D) if CPU Tails smashes a monitor, Sonic receives the power-up
  s.speedShoes = 0;
  const mTails = new G.Objects.Monitor(g, 1650, flatY, 'shoes'); g.add(mTails);
  mTails.smash(g.tails);
  assert(s.speedShoes === 1200, 'CPU Tails smashing a Speed Shoes monitor grants the boost to Sonic');
}

console.log('# 15. Double jump + Sonic 3 Jump Shield (Insta-Shield) + Chaos Emeralds & Super Sonic');
{
  const S = G.sprites, CS = G.Characters.sonic;
  assert([0, 1, 2, 3, 4, 5].every((i) => CS.sprites['sonic_doublejump' + i] && S['sonic_doublejump' + i] && S['instashield' + i]) &&
    S.sonic_doublejump3.w === 40 && S.sonic_doublejump3.h === 40 && S.instashield3.w === 32 && S.instashield3.h === 40,
    'authentic Sonic 3 Insta-Shield / double-jump frames (sonic_doublejump0..5 + instashield0..5) generated');
  assert([0, 1, 2, 3, 4, 5, 6].every((i) => S['emerald' + i] && S['emerald' + i].w === 8 && S['emerald' + i].h === 8),
    'all 7 authentic Sonic 3 Chaos Emerald sprites (emerald0..6, 8x8) generated');

  const g = newGame(), s = g.sonic, flat = { x: 1500, y: 1024 - 19 };
  for (const o of g.objs) if (o instanceof G.Objects.Penguinator || o instanceof G.Objects.Monitor) o.destroy();
  const place = () => { s.respawn(flat.x, flat.y); s.endBoarding(); g.snapCamera(); run(g, 40, () => ({})); };

  // (A) Single jump height baseline vs mid-air Jump Shield (Insta-Shield): shows flash without boosting height
  place(); g.rings = 10; s.shield = null;
  let singleMinY = Infinity;
  run(g, 60, (i) => { singleMinY = Math.min(singleMinY, s.y); return { jump: i < 12 }; });
  const singleJumpHeight = flat.y - singleMinY;

  place(); g.rings = 10; s.shield = null;
  let doubleMinY = Infinity, sawJumpShield = false, yspBefore = null, yspAfter = null;
  const djSprites = new Set();
  run(g, 90, (i, gg) => {
    doubleMinY = Math.min(doubleMinY, s.y);
    if (i === 17) yspBefore = s.ysp;
    if (i === 18) yspAfter = s.ysp;
    if (s.hasJumpShield) { sawJumpShield = true; djSprites.add(G.spriteName(s, gg.frame)); }
    return { jump: i < 12 || (i >= 18 && i < 26) };
  });
  const doubleJumpHeight = flat.y - doubleMinY;
  assert(sawJumpShield && s.doubleJumped === false && Math.abs(doubleJumpHeight - singleJumpHeight) <= 1,
    `Insta-Shield activates in mid-air with no upward boost (single=${singleJumpHeight.toFixed(1)}px, with Insta-Shield=${doubleJumpHeight.toFixed(1)}px)`);
  assert(yspBefore !== null && yspAfter !== null && yspAfter >= yspBefore,
    `Insta-Shield does not impart upward velocity (ysp ${yspBefore.toFixed(2)} -> ${yspAfter.toFixed(2)})`);
  assert(djSprites.has('sonic_doublejump0') && djSprites.has('sonic_doublejump3') && sfxSeen.has('instashield'),
    'Jump Shield animates authentic sonic_doublejump0..5 frames and emits instashield sfx: ' + [...djSprites].join(','));

  // (B) Jump Shield protects Sonic and expands his attack reach (24px radius) to destroy nearby badniks
  place(); g.rings = 10; s.shield = null;
  const pen = new G.Objects.Penguinator(g, flat.x + 21, flat.y - 44, { dir: -1 });
  pen.move = () => true; g.add(pen);
  run(g, 1, () => ({ jump: true }));
  run(g, 5, () => ({}));
  run(g, 1, () => ({ jump: true })); // activate Jump Shield in mid-air near the Penguinator
  assert(s.hasJumpShield && s.protected && s.canHurtEnemies && s.attackPad >= 10,
    `Jump Shield grants temporary invulnerability and +${s.attackPad}px attack reach`);
  run(g, 12, () => ({}));
  assert(pen.dead && !s.hurt && g.rings === 10, 'expanded Jump Shield slash destroyed nearby Penguinator without Sonic taking damage');

  // (C) When Sonic has a power-up shield, pressing jump in the air does NOT activate the Jump Shield
  place(); g.rings = 10; s.shield = 'basic';
  let shieldJumpShield = false;
  run(g, 30, (i) => { if (s.hasJumpShield || s.anim === 'doublejump') shieldJumpShield = true; return { jump: i < 2 || (i >= 8 && i < 10) }; });
  assert(!shieldJumpShield && s.shield === 'basic', 'Jump Shield does NOT activate when Sonic is using a power-up shield');

  // (D) With 50+ rings but fewer than 7 Chaos Emeralds, double-jumping uses Jump Shield instead of Super Sonic;
  //     once all 7 Chaos Emeralds are held + 50+ rings, double-jumping transforms into Super Sonic!
  place(); s.shield = null; g.rings = 60; g.emeralds = 6;
  let djWith6Emeralds = false;
  run(g, 30, (i) => { if (s.hasJumpShield) djWith6Emeralds = true; return { jump: i < 2 || (i >= 8 && i < 10) }; });
  assert(!s.super && s.transforming === 0 && djWith6Emeralds,
    'with 60 rings but only 6/7 Chaos Emeralds, double jump activates Jump Shield instead of Super Sonic');
  run(g, 40, () => ({}));
  // Collect the 7th Chaos Emerald object, then double-jump with 60 rings -> Super Sonic!
  const em = new G.Objects.ChaosEmerald(g, s.x, s.y, 6); g.add(em);
  run(g, 5, () => ({}));
  assert(em.dead && g.emeralds === 7, 'collecting the 7th Chaos Emerald brings g.emeralds to 7/7');
  run(g, 60, (i) => ({ jump: i < 2 || (i >= 8 && i < 10) }));
  assert(s.super, 'with 50+ rings AND all 7 Chaos Emeralds, double-jumping transforms Sonic into Super Sonic');
}

console.log('# 16. Modularity: Pluggable Badnik, Boss and Object registries');
{
  assert(typeof G.registerBadnik === 'function' && typeof G.Badniks === 'object', 'Badnik registry G.Badniks and G.registerBadnik exist');
  assert(G.Badniks.penguinator && G.Badniks.starpointer, 'default Badniks (Penguinator, StarPointer) registered in G.Badniks');
  assert(G.Objects.Penguinator.prototype instanceof G.Badnik, 'Penguinator extends G.Badnik base class');
  assert(G.Objects.StarPointer.prototype instanceof G.Badnik, 'StarPointer extends G.Badnik base class');

  assert(typeof G.registerBoss === 'function' && typeof G.Bosses === 'object', 'Boss registry G.Bosses and G.registerBoss exist');
  assert(G.Bosses.eggmobile && G.Bosses.iczboss, 'default Boss (Eggmobile) registered in G.Bosses');
  assert(G.Objects.Eggmobile.prototype instanceof G.Boss, 'Eggmobile extends G.Boss base class');

  // Test dynamic Badnik registration and factory dispatch
  class MockBadnik extends G.Badnik {
    constructor(game, x, y, props) { super(game, x, y, props); this.custom = true; }
  }
  G.registerBadnik('mock_badnik', MockBadnik);
  const mb = G.makeObject({}, { type: 'mock_badnik', x: 100, y: 200 });
  assert(mb instanceof MockBadnik && mb.custom && mb.x === 100, 'G.makeObject dynamically instantiates new badniks from G.Badniks');

  // Test dynamic Boss registration and factory dispatch
  class MockBoss extends G.Boss {
    constructor(game, arena, props) { super(game, arena, props); this.customBoss = true; }
  }
  G.registerBoss('mock_boss', MockBoss);
  const testG = newGame();
  testG.startBoss({ x1: 7000, x2: 7300, floorY: 768 }, 'mock_boss');
  assert(testG.boss instanceof MockBoss && testG.boss.customBoss, 'startBoss dynamically instantiates new bosses from G.Bosses');

  // Test dynamic Object registration
  G.registerObject('custom_item', (game, s) => ({ customItem: true, x: s.x, y: s.y }));
  const ci = G.makeObject({}, { type: 'custom_item', x: 50, y: 75 });
  assert(ci && ci.customItem && ci.x === 50, 'G.registerObject custom factories dispatch via G.makeObject');
}

function advanceResults(g) {
  const transitionSfx = new Set();
  // Wait for results post-tally lock (stateT > 60), then press Enter cleanly
  for (let i = 0; i < 80; i++) {
    press(g, { start: i === 70 || i === 71 });
    g.step();
    for (const s of g.sfxQueue) { sfxSeen.add(s); transitionSfx.add(s); }
    g.sfxQueue.length = 0;
  }
  return transitionSfx;
}

function act2BossKeys(g, boss, allowSwitch) {
  const s = g.sonic;
  if (g.state === 'play' && boss && !boss.dead) {
    let right = false, left = false, jump = false;
    const danger = g.objs.find((o) =>
      (G.Objects.LavaFissure && o instanceof G.Objects.LavaFissure && Math.abs(o.x - s.x) < 28 && (o.state === 'erupt' || o.t > 28)) ||
      (G.Objects.CalderaFlame && o instanceof G.Objects.CalderaFlame && Math.abs(o.x - s.x) < 22 && Math.abs(o.y - s.y) < 36) ||
      (G.Objects.CryoBeam && o instanceof G.Objects.CryoBeam && Math.abs(o.x - s.x) < 36)
    );
    const sw = allowSwitch && g.darknessStage >= 2
      ? g.objs.find((o) => G.Objects.LightSwitch && o instanceof G.Objects.LightSwitch && !o.dead && o.cool === 0 && g.bossArena && o.x >= g.bossArena.x1 && o.x <= g.bossArena.x2)
      : null;
    if (danger) {
      right = s.x >= danger.x; left = s.x < danger.x;
      if (s.grounded) jump = true;
    } else if (sw) {
      const dx = sw.x - s.x;
      right = dx > 4; left = dx < -4;
      if (Math.abs(dx) < 28 && sw.y < s.y - 12 && s.grounded) jump = true;
    } else if (boss.flash > 4) {
      const waitX = s.x < boss.x ? Math.max(g.bossArena.x1 + 28, boss.x - 58) : Math.min(g.bossArena.x2 - 28, boss.x + 58);
      right = waitX - s.x > 6; left = waitX - s.x < -6;
    } else {
      const dx = boss.x - s.x;
      right = dx > 6; left = dx < -6;
      if (Math.abs(dx) < 48 && s.grounded && boss.y > s.y - 126) jump = true;
    }
    if (!s.grounded) jump = true;
    return { right, left, jump };
  }
  if (g.state === 'play' && g.bossArena && !boss) {
    const cap = g.objs.find((o) => o instanceof G.Objects.Capsule && !o.dead);
    let right = false, left = false, jump = false;
    if (cap) {
      const dx = cap.x - s.x;
      right = dx > 4; left = dx < -4;
      if ((Math.abs(dx) < 52 || s.pushing) && s.grounded && !s.prevJump && cap.state === 'idle') jump = true;
      if (!s.grounded && s.ysp < 0) jump = true;
    }
    return { right, left, jump };
  }
  return {};
}

console.log('# 17. Ice Cap Act 1 clear -> Enter advances cleanly to Ice Cap Zone Act 2 + population');
let ic2Game;
{
  const g = bossGame; ic2Game = g;
  const scoreBefore = g.score, livesBefore = g.lives;
  const transitionSfx = advanceResults(g);
  assert(g.state === 'play' && g.levelIndex === 1, `advanced to Ice Cap Act 2 (levelIndex=${g.levelIndex}, state=${g.state})`);
  assert(g.level.id === 'icecap2' && g.level.theme === 'ice' && g.level.name === 'ICE CAP ZONE' && g.level.act === 2,
    `Ice Cap Act 2 metadata loaded (${g.level.name} Act ${g.level.act}, id=${g.level.id}, theme=${g.level.theme})`);
  assert(g.level.night === true && g.level.blizzard === true && !g.level.darkMechanic,
    `Ice Cap Act 2 flags: night=${g.level.night}, blizzard=${g.level.blizzard}, darkMechanic=${!!g.level.darkMechanic}`);
  assert(g.level.caveMouthX >= 3500 && g.level.loop1 && g.level.loop1.cx < g.level.caveMouthX,
    `Ice Cap Act 2 distinct outdoor alpine first half (caveMouthX=${g.level.caveMouthX}, outdoor loop1.cx=${g.level.loop1 && g.level.loop1.cx}, cathedral loop2.cx=${g.level.loop2 && g.level.loop2.cx})`);
  assert(g.sonic.boarding === false, 'Sonic starts on foot (no snowboard intro in Ice Cap Act 2)');
  assert(g.score === scoreBefore && g.lives === livesBefore, `score (${g.score}) and lives (${g.lives}) preserved across Act 1 -> Act 2 transition`);
  assert(transitionSfx.has('music:icecap2'), 'music:icecap2 cued on Ice Cap Act 2 start');

  const types = {};
  for (const o of g.objs) { const n = o.constructor.name; types[n] = (types[n] || 0) + 1; }
  const swSpawns = g.level.spawns.filter((s) => s.type === 'lightswitch').length;
  assert(swSpawns === 0 && (types.LightSwitch || 0) === 0, `Ice Cap Act 2 has 0 LightSwitches (spawns=${swSpawns}, objs=${types.LightSwitch || 0})`);
  assert((types.Ring || 0) >= 60 && (types.Monitor || 0) >= 4 && (types.Checkpoint || 0) >= 2,
    `Ice Cap Act 2 pickups/checkpoints: Ring=${types.Ring}, Monitor=${types.Monitor}, Checkpoint=${types.Checkpoint}`);
  assert(typeof G.Bosses.egg_glacier === 'function' && !!G.Objects.EggGlacier, 'egg_glacier boss registered in G.Bosses');
}

console.log('# 18. Darkness, Pull Switches & Unhittable Sandopolis Ghosts (Lava Reef Act 2 exclusive)');
{
  const g = newGame();
  g.loadLevel(3, false);
  assert(g.levelIndex === 3 && g.level.id === 'lavareef2' && g.level.darkMechanic === true,
    `g.loadLevel(3, false) loaded Lava Reef Act 2 with darkMechanic=${g.level.darkMechanic}`);
  assert(g.lightLevel === 1 && g.darknessStage === 0,
    `lights start full bright (lightLevel=${g.lightLevel}, darknessStage=${g.darknessStage})`);

  // Remove unrelated enemies/hazards/pickups so darkness decay & ghost rules are tested cleanly
  for (const o of g.objs) {
    if (o instanceof G.Badnik || o instanceof G.Objects.Spikes ||
      o instanceof G.Objects.Ring || o instanceof G.Objects.Monitor ||
      (G.Objects.LavaPool && o instanceof G.Objects.LavaPool) ||
      (G.Objects.LavaGeyser && o instanceof G.Objects.LavaGeyser) ||
      (G.Objects.CrumbleBlock && o instanceof G.Objects.CrumbleBlock)) o.destroy();
  }
  const darkX = g.level.darkStartX || 1100;
  const bossTrig = g.level.spawns.find((s) => s.type === 'bosstrigger');
  const maxSafeX = bossTrig ? bossTrig.x1 - 200 : g.level.width - 600;
  const sw = g.objs.find((o) => G.Objects.LightSwitch && o instanceof G.Objects.LightSwitch && !o.dead && o.x >= darkX + 120 && o.x < maxSafeX)
    || g.objs.find((o) => G.Objects.LightSwitch && o instanceof G.Objects.LightSwitch && !o.dead);
  assert(!!sw, 'reachable LightSwitch exists in Lava Reef Act 2 haunted volcanic ruins');

  let standX = sw ? sw.x - 110 : darkX + 150;
  if (standX < darkX + 20) standX = sw ? sw.x + 110 : darkX + 150;
  let floorHit = g.level.raycast(standX, (sw ? sw.y : 900) - 40, 0, 1, 320, 1, { noPlatform: true });
  if (!floorHit && sw) {
    standX = sw.x + 110;
    floorHit = g.level.raycast(standX, sw.y - 40, 0, 1, 320, 1, { noPlatform: true });
  }
  const standY = floorHit ? floorHit.y : (sw ? sw.y + 36 : 1024);
  g.sonic.respawn(standX, standY - 19); g.sonic.boarding = false; g.snapCamera();
  g.titleCardT = 0;

  // Observe full darkness decay 0 -> 1 -> 2 -> 3 and automatic Ghost spawning
  const stagesSeen = new Set([g.darknessStage]);
  let sawSpawnedGhost = false;
  const decayFrames = Math.ceil((g.lightDuration || 780) + 220);
  for (let i = 0; i < decayFrames; i++) {
    g.rings = 20; g.sonic.invuln = 30;
    press(g, {}); g.step();
    for (const q of g.sfxQueue) sfxSeen.add(q);
    g.sfxQueue.length = 0;
    stagesSeen.add(g.darknessStage);
    if (g.objs.some((o) => G.Objects.Ghost && o instanceof G.Objects.Ghost && !o.dead && !o.banished)) sawSpawnedGhost = true;
    if (g.darknessStage === 3 && sawSpawnedGhost && stagesSeen.size === 4) break;
  }
  assert(stagesSeen.has(0) && stagesSeen.has(1) && stagesSeen.has(2) && stagesSeen.has(3),
    `darkness decayed through stages 0->1->2->3 (seen=${[...stagesSeen].sort().join(',')}, lightLevel=${g.lightLevel.toFixed(2)})`);
  assert(sawSpawnedGhost, 'darkness progression automatically spawned G.Objects.Ghost');

  // CRITICAL: Stage-3 Ghost is STRICTLY UNHITTABLE by jumping/rolling Sonic (canHurtEnemies===true)
  for (const o of g.objs) {
    if ((G.Objects.Ghost && o instanceof G.Objects.Ghost) || o instanceof G.Objects.LostRing) o.destroy();
  }
  g.lightTimer = 0; g.lightLevel = 0; g.darknessStage = 3;
  const s = g.sonic;
  s.respawn(standX, standY - 40); s.boarding = false; s.grounded = false;
  s.setBall(true); s.jumping = true; s.super = false; s.shield = null;
  s.invuln = 0; s.invincible = 0; s.jumpShield = 0; s.hurt = false; s.ysp = 2;
  g.rings = 10; g.snapCamera();
  assert(s.canHurtEnemies === true && !s.protected && !s.super,
    `precondition: jumping/rolling Sonic has canHurtEnemies=${s.canHurtEnemies}, protected=${s.protected}, super=${s.super}`);
  const scoreBefore = g.score;
  const ghost = new G.Objects.Ghost(g, s.x, s.y, { minStage: 3 });
  g.objs.push(ghost);
  let sonicHurt = false, ringsScattered = false;
  for (let i = 0; i < 20; i++) {
    press(g, {}); g.step();
    for (const q of g.sfxQueue) sfxSeen.add(q);
    g.sfxQueue.length = 0;
    if (s.hurt) sonicHurt = true;
    if (g.rings === 0 && g.objs.some((o) => o instanceof G.Objects.LostRing && !o.dead)) ringsScattered = true;
    if (sonicHurt && ringsScattered) break;
  }
  assert(!ghost.dead && !ghost.banished, `Ghost was NOT destroyed by jumping/rolling Sonic (dead=${ghost.dead}, banished=${ghost.banished})`);
  assert(g.score === scoreBefore, `score did NOT increase from contacting Ghost (${scoreBefore} -> ${g.score})`);
  assert(sonicHurt && ringsScattered, `Ghost damaged Sonic and scattered rings (hurt=${sonicHurt}, rings=${g.rings}, scattered=${ringsScattered})`);

  // Super Sonic: passes through Ghost undamaged AND keeps lightLevel >= 0.85
  s.respawn(standX, standY - 19); s.boarding = false; s.super = true; s.invuln = 0; s.hurt = false;
  g.rings = 55; g.lightTimer = 0; g.snapCamera();
  const superScore0 = g.score;
  const superGhost = new G.Objects.Ghost(g, s.x, s.y, { minStage: 3 });
  g.objs.push(superGhost);
  let superHurt = false, minSuperLight = Infinity;
  for (let i = 0; i < 20; i++) {
    press(g, {}); g.step();
    for (const q of g.sfxQueue) sfxSeen.add(q);
    g.sfxQueue.length = 0;
    if (s.hurt) superHurt = true;
    minSuperLight = Math.min(minSuperLight, g.lightLevel);
  }
  assert(!superHurt && g.rings >= 50 && g.score === superScore0,
    `Super Sonic passed through Ghost undamaged (hurt=${superHurt}, rings=${g.rings}, scoreDelta=${g.score - superScore0})`);
  assert(minSuperLight >= 0.85, `Super Sonic glow kept lightLevel >= 0.85 (min=${minSuperLight.toFixed(2)})`);

  // Pull LightSwitch: lightLevel -> 1, darknessStage -> 0, 'switch' SFX emitted, active ghosts banished & disappear
  s.super = false; s.invuln = 0; s.hurt = false;
  for (const o of g.objs) if (G.Objects.Ghost && o instanceof G.Objects.Ghost) o.destroy();
  g.lightTimer = 0; g.lightLevel = 0; g.darknessStage = 3;
  const hauntGhost = new G.Objects.Ghost(g, (sw ? sw.x : standX) + 40, (sw ? sw.y : standY - 40) - 20);
  g.objs.push(hauntGhost);
  assert(!hauntGhost.dead && !hauntGhost.banished, 'haunting Ghost active before LightSwitch pull');

  if (sw) {
    sw.cool = 0;
    const swSfx = new Set();
    let maxLightAfterPull = 0, sawStage0 = false, sawBanished = false;
    s.respawn(sw.x, sw.y); s.boarding = false; s.grounded = false; s.ysp = 0; g.snapCamera();
    for (let i = 0; i < 25; i++) {
      press(g, {}); g.step();
      for (const q of g.sfxQueue) { sfxSeen.add(q); swSfx.add(q); }
      g.sfxQueue.length = 0;
      if (g.lightLevel > maxLightAfterPull) maxLightAfterPull = g.lightLevel;
      if (g.darknessStage === 0) sawStage0 = true;
      if (hauntGhost.banished) sawBanished = true;
    }
    assert(maxLightAfterPull >= 0.99 && sawStage0 && swSfx.has('switch'),
      `LightSwitch pull restored light (peak=${maxLightAfterPull.toFixed(2)}, stage0=${sawStage0}, switchSfx=${swSfx.has('switch')})`);
    assert(sawBanished, 'active Ghost marked banished=true upon LightSwitch pull');
    run(g, 160, () => ({}));
    assert(hauntGhost.dead, 'banished Ghost fled off-screen and disappeared (dead=true)');
  }
}

console.log('# 19. Full Ice Cap Zone Act 2 traversal to EggGlacier boss arena');
{
  const g = ic2Game;
  if (g.lives < 3) g.lives = 3;
  const bot = makeBot();
  const arenaSfx = new Set();
  const trig = g.level.spawns.find((s) => s.type === 'bosstrigger');
  let checkpointsHit = 0, lastCp = null, maxX = 0, frames = 0;
  let sawDarkOrGhost = false;
  for (; frames < 12000; frames++) {
    press(g, bot(frames, g)); g.step();
    for (const s of g.sfxQueue) { sfxSeen.add(s); arenaSfx.add(s); }
    g.sfxQueue.length = 0;
    maxX = Math.max(maxX, g.sonic.x);
    if (g.lightLevel < 1 || g.darknessStage > 0 || g.objs.some((o) => G.Objects.Ghost && o instanceof G.Objects.Ghost)) sawDarkOrGhost = true;
    if (g.checkpoint && g.checkpoint.id !== lastCp) { lastCp = g.checkpoint.id; checkpointsHit++; }
    if (g.bossArena) break;
  }
  assert(g.bossArena !== null, `reached Ice Cap Act 2 boss arena in ${frames} frames (${(frames / 60).toFixed(1)}s, maxX=${maxX.toFixed(0)}, lives=${g.lives})`);
  assert(checkpointsHit >= 2, 'Ice Cap Act 2 checkpoints activated: ' + checkpointsHit);
  assert(!sawDarkOrGhost, `Ice Cap Act 2 traversal stayed bright with 0 darkness/ghosts (lightLevel=${g.lightLevel}, stage=${g.darknessStage})`);
  if (!g.bossArena && trig) {
    g.sonic.respawn(trig.x1 + 64, trig.floorY - 19); g.sonic.boarding = false; g.startBoss(trig, trig.bossType || 'egg_glacier'); g.snapCamera();
    for (const s of g.sfxQueue) { sfxSeen.add(s); arenaSfx.add(s); }
    g.sfxQueue.length = 0;
  }
  assert(trig && g.camBounds.x1 === trig.x1 && g.camBounds.x2 === trig.x2,
    `camera locked to Ice Cap Act 2 arena (${g.camBounds.x1}..${g.camBounds.x2})`);
  assert(arenaSfx.has('music:boss2'), 'music:boss2 cued on Ice Cap Act 2 arena entry');
  assert(g.boss instanceof G.Objects.EggGlacier && g.boss.hp === 12,
    `EggGlacier spawned with 12 HP (hp=${g.boss && g.boss.hp})`);
}

console.log('# 20. Full 12-HP 3-phase EggGlacier boss fight -> Capsule -> Results -> Enter -> Lava Reef Act 1');
let lavaGame;
{
  const g = ic2Game; lavaGame = g;
  let activeBoss = g.boss;
  const bot = makeBot();
  const bossSfx = new Set();
  let frames = 0, minHp = activeBoss ? activeBoss.hp : 12, minBossLight = 1, phase2MinLight = 1, maxBossDarkStage = 0;
  let sawPhase1 = false, sawPhase2 = false, bossGhosts = 0;
  let sawPhase3 = false, sawPhase3Debris = false;
  let sawDefeatDebris = false, sawEscape = false, sawCapsule = false, sawResults = false;

  for (; frames < 20000; frames++) {
    if (g.state === 'play' && g.boss && !g.sonic.hurt && g.rings < 5) g.rings = 5;
    const keys = g.state === 'play' ? act2BossKeys(g, g.boss, false) : bot(frames, g);
    press(g, keys); g.step();
    for (const s of g.sfxQueue) { sfxSeen.add(s); bossSfx.add(s); }
    g.sfxQueue.length = 0;

    minBossLight = Math.min(minBossLight, g.lightLevel);
    maxBossDarkStage = Math.max(maxBossDarkStage, g.darknessStage);
    if (g.boss) activeBoss = g.boss;
    if (activeBoss) {
      minHp = Math.min(minHp, activeBoss.hp);
      if (activeBoss.hp >= 9) sawPhase1 = true;
      if (activeBoss.hp <= 8 && activeBoss.hp >= 5) {
        sawPhase2 = true;
        phase2MinLight = Math.min(phase2MinLight, g.lightLevel);
      }
      if (activeBoss.hp <= 4 && activeBoss.hp >= 1) sawPhase3 = true;
      if (activeBoss.state === 'escape') sawEscape = true;
    }
    for (const o of g.objs) {
      if (G.Objects.Ghost && o instanceof G.Objects.Ghost) bossGhosts++;
      if (o instanceof G.Objects.Debris) {
        if (activeBoss && activeBoss.hp >= 1 && activeBoss.hp <= 4) sawPhase3Debris = true;
        if (activeBoss && (activeBoss.state === 'defeated' || activeBoss.state === 'escape' || activeBoss.hp <= 0)) sawDefeatDebris = true;
      }
      if (o instanceof G.Objects.Capsule) sawCapsule = true;
    }
    if (g.state === 'results') sawResults = true;
    if (g.state === 'gameover' || (g.results && g.results.done)) break;
  }

  assert(sawPhase1 && sawPhase2 && sawPhase3,
    `EggGlacier progressed through all 3 phases (P1=${sawPhase1}, P2=${sawPhase2}, P3=${sawPhase3}, minHp=${minHp})`);
  assert(minBossLight === 1 && phase2MinLight === 1 && maxBossDarkStage === 0 && bossGhosts === 0 && !bossSfx.has('darkness'),
    `EggGlacier Phase 2 kept full brightness with 0 Ghosts (minLight=${minBossLight}, phase2MinLight=${phase2MinLight}, maxStage=${maxBossDarkStage}, ghosts=${bossGhosts}, darknessSfx=${bossSfx.has('darkness')})`);
  assert(sawPhase3Debris, 'EggGlacier Phase 3 shattered cryo prisms into Debris');
  assert(minHp === 0 && sawDefeatDebris && sawEscape && activeBoss && activeBoss.dead && sawCapsule,
    `EggGlacier defeated (minHp=${minHp}), exploded into Debris, escaped, and dropped Capsule in ${frames} frames`);
  assert(sawResults && g.results && g.results.done && g.results.total > 0,
    'Ice Cap Act 2 results tally completed: ' + JSON.stringify(g.results));

  // Press Enter after Ice Cap Act 2 results -> advances cleanly to Lava Reef Zone Act 1 (levelIndex === 2)
  const scoreBefore = g.score, livesBefore = g.lives;
  const transitionSfx = advanceResults(g);
  assert(g.state === 'play' && g.levelIndex === 2, `advanced to Lava Reef Act 1 (levelIndex=${g.levelIndex}, state=${g.state})`);
  assert(g.level.id === 'lavareef' && g.level.theme === 'lava' && g.level.name === 'LAVA REEF ZONE' && g.level.act === 1,
    `Lava Reef Act 1 metadata loaded (${g.level.name} Act ${g.level.act}, id=${g.level.id}, theme=${g.level.theme})`);
  assert(!g.level.darkMechanic && g.level.spawns.filter((s) => s.type === 'lightswitch').length === 0,
    `Lava Reef Act 1 has no darkness/switches (darkMechanic=${!!g.level.darkMechanic})`);
  assert(g.sonic.boarding === false, 'Sonic starts on foot (no snowboard intro in Lava Reef Act 1)');
  assert(g.score === scoreBefore && g.lives === livesBefore, `score (${g.score}) and lives (${g.lives}) preserved across zone transition`);
  assert(transitionSfx.has('music:lava'), 'music:lava cued on Lava Reef Act 1 start');

  const types = {};
  for (const o of g.objs) { const n = o.constructor.name; types[n] = (types[n] || 0) + 1; }
  assert(types.Magmaworm >= 3 && types.Pyrexon >= 3 && types.Cindermister >= 3,
    `Lava Reef badnik population: Magmaworm=${types.Magmaworm}, Pyrexon=${types.Pyrexon}, Cindermister=${types.Cindermister}`);
  assert(types.LavaPool >= 5 && types.LavaGeyser >= 3 && types.CrumbleBlock >= 5,
    `Lava Reef hazard population: LavaPool=${types.LavaPool}, LavaGeyser=${types.LavaGeyser}, CrumbleBlock=${types.CrumbleBlock}`);
  assert(types.Ring >= 60 && types.Monitor >= 5 && types.Checkpoint === 3,
    `Lava Reef pickups/checkpoints: Ring=${types.Ring}, Monitor=${types.Monitor}, Checkpoint=${types.Checkpoint}`);
  assert(G.Badniks.magmaworm && G.Badniks.pyrexon && G.Badniks.cindermister && G.Bosses.egg_crucible,
    'Lava Reef badniks and egg_crucible boss registered in registries');
}

console.log('# 21. Lava Reef & Act 2 sprites generated via G.SpriteBuilders');
{
  const S = G.sprites;
  const lavaNeed = [
    'crumble_tile', 'crumble_tile_hot', 'lava_vent', 'lava_vent_hot', 'lava_bubble0', 'lava_bubble1',
    'magmaworm_head0', 'magmaworm_head1', 'magmaworm_body0', 'magmaworm_body1', 'magmaworm_ember', 'magmaworm_ripple0', 'magmaworm_ripple1',
    'pyrexon_base', 'pyrexon_neck', 'pyrexon_head', 'pyrexon_head_charge', 'cinder_ball0', 'cinder_ball1',
    'cindermister_idle', 'cindermister_charge0', 'cindermister_charge1', 'cindermister_vent', 'cinder_cloud0', 'cinder_cloud1', 'cinder_cloud2',
    'crucible_hull', 'crucible_hull_flash', 'crucible_hull_hot', 'crucible_hull_hot_flash',
    'crucible_hull_l', 'crucible_hull_r', 'crucible_ladle', 'crucible_ladle_glow', 'crucible_vent',
    'crucible_shield0', 'crucible_shield1', 'crucible_shield', 'crucible_chain', 'crucible_gantry',
    'slag_anvil_hot0', 'slag_anvil_hot1', 'slag_anvil_cool', 'slag_anvil_crack', 'fissure_warn0', 'fissure_jet0',
  ];
  const missingLava = lavaNeed.filter((n) => !S[n]);
  assert(missingLava.length === 0, `all ${lavaNeed.length} Lava Reef Act 1 sprites generated` + (missingLava.length ? ' (missing: ' + missingLava.join(',') + ')' : ''));

  const darkNeed = [
    'lightswitch_mount', 'lightswitch_chain', 'lightswitch_handle', 'lightswitch_handle_on',
    'ghost_small0', 'ghost_small1', 'ghost_med0', 'ghost_med1', 'ghost_large0', 'ghost_large1',
  ];
  const glacierNeed = [
    'glacier_hull', 'glacier_hull_flash', 'glacier_hull_hot', 'glacier_hull_hot_flash',
    'glacier_hull_l', 'glacier_hull_l_flash', 'glacier_hull_r', 'glacier_hull_r_flash',
    'glacier_emitter', 'glacier_emitter_flash', 'glacier_emitter_charge', 'glacier_emitter_charge_flash',
    'glacier_prism0', 'glacier_prism1', 'glacier_bolt0', 'glacier_bolt1', 'glacier_spike',
  ];
  const calderaNeed = [
    'caldera_hull', 'caldera_hull_flash', 'caldera_hull_hot', 'caldera_hull_hot_flash',
    'caldera_hull_l', 'caldera_hull_l_flash', 'caldera_hull_r', 'caldera_hull_r_flash',
    'caldera_drill', 'caldera_drill_flash', 'caldera_cannon', 'caldera_cannon_flash',
    'caldera_bomb0', 'caldera_bomb1', 'caldera_wave0', 'caldera_wave1', 'caldera_flame0', 'caldera_flame1',
  ];
  const checkGroup = (label, list) => {
    const bad = list.filter((n) => !S[n] || !(S[n].w > 0 && S[n].h > 0));
    assert(bad.length === 0, `all ${list.length} ${label} sprites generated with valid dimensions` + (bad.length ? ' (bad/missing: ' + bad.join(',') + ')' : ''));
  };
  checkGroup('LightSwitch & Ghost', darkNeed);
  checkGroup('EggGlacier', glacierNeed);
  checkGroup('EggCaldera', calderaNeed);
}

console.log('# 22. Lava Reef badnik mechanics & combat + lava hazards');
{
  function newLavaGame() {
    const g = new G.Game({ headless: true, skipTitle: true, level: 2 });
    g.restart();
    for (const o of g.objs) o.destroy();
    g.objs.length = 0;
    return g;
  }

  // (A) Magmaworm: submerge -> parabolic leap -> apex MagmaEmber -> ball kill
  {
    const g = newLavaGame();
    g.sonic.respawn(1750, 960 - 19); g.snapCamera(); run(g, 40, () => ({}));
    const mw = g.add(new G.Objects.Magmaworm(g, 1880, 960, { dir: -1, ampY: 72, period: 150, offset: 0 }));
    let sawLeap = false, sawEmber = false, minY = Infinity;
    run(g, 90, () => {
      if (mw.state === 'leap') { sawLeap = true; minY = Math.min(minY, mw.y); }
      if (g.objs.some((o) => o instanceof G.Objects.MagmaEmber)) sawEmber = true;
      return {};
    });
    assert(sawLeap && minY < 960 - 50 && sawEmber, `Magmaworm leaped (minY=${minY.toFixed(0)}) and shed falling MagmaEmber`);
    const mw2 = g.add(new G.Objects.Magmaworm(g, 1880, 960, { dir: -1, ampY: 72, period: 150, offset: 60 }));
    const score0 = g.score;
    g.sonic.respawn(mw2.x, mw2.y - 8); g.sonic.setBall(true); g.sonic.jumping = true; g.sonic.grounded = false; g.sonic.ysp = 2; g.snapCamera();
    run(g, 10, () => ({}));
    assert(mw2.dead && g.score === score0 + 100, `Magmaworm killed by rolling/jumping Sonic (+${g.score - score0} score)`);
  }

  // (B) Pyrexon: charge -> fire bouncing CinderBall -> ball kill on head
  {
    const g = newLavaGame();
    // Place Sonic & Tails 170px left (within 190px aggro, past first floor bounce ~105px out)
    g.sonic.respawn(1710, 960 - 19); g.tails.respawn(1680, 960 - 19); g.snapCamera(); run(g, 40, () => ({}));
    const px = g.add(new G.Objects.Pyrexon(g, 1880, 960, { dir: -1 }));
    let sawCharge = false, ball = null, sawBounce = false;
    run(g, 120, () => {
      if (px.state === 'charge') sawCharge = true;
      if (!ball) ball = g.objs.find((o) => o instanceof G.Objects.CinderBall);
      if (ball && ball.bounces >= 1) sawBounce = true;
      return {};
    });
    assert(sawCharge && !!ball && sawBounce, `Pyrexon charged, spat CinderBall, and CinderBall bounced on basalt terrain`);
    const score0 = g.score;
    g.sonic.respawn(px.headX, px.headY - 8); g.sonic.setBall(true); g.sonic.jumping = true; g.sonic.grounded = false; g.sonic.ysp = 2; g.snapCamera();
    run(g, 10, () => ({}));
    assert(px.dead && g.score === score0 + 100, `Pyrexon head destroyed by Sonic (+${g.score - score0} score)`);
  }

  // (C) Cindermister: idle -> pressurize -> vent plume (upward thermal launch) -> pod kill
  {
    const g = newLavaGame();
    g.sonic.respawn(1760, 960 - 19); g.snapCamera(); run(g, 40, () => ({}));
    const cm = g.add(new G.Objects.Cindermister(g, 1880, 960, { period: 170, offset: 60 }));
    let sawPress = false, sawVent = false;
    run(g, 70, () => {
      if (cm.state === 'pressurize') sawPress = true;
      if (cm.state === 'vent') sawVent = true;
      return {};
    });
    assert(sawPress && sawVent, 'Cindermister cycled pressurize -> vent');
    // Unprotected Sonic entering active plume takes damage & upward thermal launch
    g.rings = 5; g.sonic.respawn(cm.x, cm.y - 44); g.sonic.invuln = 0; g.sonic.grounded = false; g.sonic.ysp = 0; g.snapCamera();
    run(g, 2, () => ({}));
    assert(g.sonic.hurt && g.sonic.ysp <= -6.0, `Cindermister plume damaged & launched Sonic upward (ysp=${g.sonic.ysp.toFixed(2)})`);
    // Ball Sonic destroys pod dome
    const score0 = g.score;
    g.sonic.respawn(cm.x, cm.y - 14); g.sonic.hurt = false; g.sonic.setBall(true); g.sonic.jumping = true; g.sonic.grounded = false; g.sonic.ysp = 2; g.snapCamera();
    run(g, 10, () => ({}));
    assert(cm.dead && g.score === score0 + 100, `Cindermister pod destroyed by Sonic (+${g.score - score0} score)`);
  }

  // (D) CrumbleBlock shudders -> shatters -> reforms, and LavaGeyser erupts & damages
  {
    const g = newLavaGame();
    const cb = g.add(new G.Objects.CrumbleBlock(g, 1800, 920, { w: 64, h: 16 }));
    g.sonic.respawn(1832, 920 - 19); g.snapCamera(); run(g, 40, () => ({}));
    const shook = cb.state === 'shake' || cb.state === 'broken';
    run(g, 30, () => ({}));
    const broke = cb.state === 'broken' && cb.dyn && !cb.dyn.active;
    run(g, 200, () => ({}));
    const reformed = cb.state === 'idle' && cb.dyn && cb.dyn.active;
    assert(shook && broke && reformed, `CrumbleBlock shuddered, shattered, and reformed cleanly (state=${cb.state})`);

    const lg = g.add(new G.Objects.LavaGeyser(g, 1950, 960, { height: 84, period: 180, offset: 50 }));
    let sawTele = false, sawErupt = false, maxH = 0;
    run(g, 90, () => {
      if (lg.state === 'telegraph') sawTele = true;
      if (lg.state === 'erupt') { sawErupt = true; maxH = Math.max(maxH, lg.curHeight); }
      return {};
    });
    assert(sawTele && sawErupt && maxH > 70, `LavaGeyser telegraphed and erupted (maxHeight=${maxH.toFixed(0)}px)`);
    g.rings = 5; g.sonic.respawn(lg.x, lg.y - 40); g.sonic.invuln = 0; g.sonic.grounded = false; g.snapCamera();
    let lgHurt = false;
    run(g, 5, (i, gg) => { if (gg.sonic.hurt) lgHurt = true; return {}; });
    assert(lgHurt && g.rings === 0, 'erupting LavaGeyser damaged Sonic and scattered rings');
  }
}

console.log('# 23. Full Lava Reef Zone Act 1 traversal to Egg Crucible boss arena');
{
  const g = lavaGame;
  if (g.lives < 3) g.lives = 3;
  const bot = makeBot();
  const arenaSfx = new Set();
  let checkpointsHit = 0, lastCp = null, frames = 0;
  for (; frames < 9000; frames++) {
    press(g, bot(frames, g)); g.step();
    for (const s of g.sfxQueue) { sfxSeen.add(s); arenaSfx.add(s); }
    g.sfxQueue.length = 0;
    if (g.checkpoint && g.checkpoint.id !== lastCp) { lastCp = g.checkpoint.id; checkpointsHit++; }
    if (g.bossArena) break;
  }
  assert(g.bossArena !== null, `reached Lava Reef Act 1 boss arena in ${frames} frames (${(frames / 60).toFixed(1)}s), lives=${g.lives}, score=${g.score}`);
  assert(checkpointsHit >= 2, 'Lava Reef Act 1 checkpoints activated: ' + checkpointsHit);
  assert(g.camBounds.x1 === 7680 && g.camBounds.x2 === 8000, `camera locked to Lava Reef Act 1 arena (${g.camBounds.x1}..${g.camBounds.x2})`);
  assert(arenaSfx.has('music:lava_boss'), 'music:lava_boss cued on arena entry');
  assert(g.boss instanceof G.Objects.EggCrucible && g.boss.hp === 8, 'EggCrucible spawned with 8 HP');
}

console.log('# 24. Full 3-phase Egg Crucible boss fight -> Capsule -> Results -> Enter -> Lava Reef Act 2');
let lr2Game;
{
  const g = lavaGame; lr2Game = g;
  let activeBoss = g.boss;
  const bot = makeBot();
  let frames = 0, minHp = 8;
  let sawAnvilCool = false, sawPhase2 = false, sawMagmaTide = false, sawChain = false;
  let sawPhase3 = false, sawShieldsShattered = false, sawFissureErupt = false;
  let sawDebris = false, sawEscape = false, sawCapsule = false, sawResults = false;

  // Give the bot enough rings/safety so it finishes all 3 phases even after the traversal run
  if (g.rings < 10) g.rings = 10;

  for (; frames < 14000; frames++) {
    const boss = g.boss;
    const s = g.sonic;
    let keys;
    if (g.state === 'play' && boss && !boss.dead && boss.phase === 1 && !sawAnvilCool && frames < 260) {
      // Hold safe outer edge while waiting for Phase 1 SlagAnvil to drop & cool into a solid stepping stone
      const dx = (g.bossArena.x1 + 28) - s.x;
      keys = { right: dx > 4, left: dx < -4, jump: false };
    } else if (g.state === 'play' && boss && !boss.dead) {
      const dx = boss.x - s.x;
      let right = false, left = false, jump = false;
      if (boss.magmaHeight > 4) {
        // Phase 2 Magma Tide: stay on safe left basalt island, strike pendulum when it swings left
        const safeX = g.bossArena.x1 + 36;
        if (Math.abs(dx) < 56 && boss.x < g.bossArena.x1 + 100 && boss.y > s.y - 115) {
          right = dx > 4; left = dx < -4;
          if (s.grounded) jump = true;
        } else {
          right = safeX - s.x > 4; left = safeX - s.x < -4;
          if (s.grounded && s.x > boss.magmaX1 - 6 && s.x < boss.magmaX2 + 6) jump = true;
        }
      } else {
        // Phase 1 & Phase 3: dodge erupting LavaFissures, chase boss and jump when under it
        const dangerFissure = g.objs.find((o) => o instanceof G.Objects.LavaFissure && Math.abs(o.x - s.x) < 26 && (o.state === 'erupt' || o.t > 30));
        if (dangerFissure) {
          right = s.x >= dangerFissure.x; left = s.x < dangerFissure.x;
        } else {
          right = dx > 6; left = dx < -6;
          if (Math.abs(dx) < 44 && s.grounded && boss.y > s.y - 115) jump = true;
        }
      }
      if (!s.grounded) jump = true;
      keys = { right, left, jump };
    } else if (g.state === 'play' && g.bossArena && !boss) {
      // Capsule: run to it and hold full jump onto the top release button
      const cap = g.objs.find((o) => o instanceof G.Objects.Capsule && !o.dead);
      let right = false, left = false, jump = false;
      if (cap) {
        const dx = cap.x - s.x;
        right = dx > 4; left = dx < -4;
        if ((Math.abs(dx) < 52 || s.pushing) && s.grounded && !s.prevJump && cap.state === 'idle') jump = true;
        if (!s.grounded && s.ysp < 0) jump = true;
      }
      keys = { right, left, jump };
    } else {
      keys = bot(frames, g);
    }

    press(g, keys);
    g.step();
    for (const s of g.sfxQueue) sfxSeen.add(s);
    g.sfxQueue.length = 0;

    if (g.boss) activeBoss = g.boss;
    if (activeBoss) {
      minHp = Math.min(minHp, activeBoss.hp);
      if (activeBoss.phase === 2) sawPhase2 = true;
      if (activeBoss.magmaHeight > 4) sawMagmaTide = true;
      if (activeBoss.chainActive) sawChain = true;
      if (activeBoss.phase === 3) sawPhase3 = true;
      if (activeBoss.phase === 3 && !activeBoss.shieldsActive) sawShieldsShattered = true;
      if (activeBoss.state === 'escape') sawEscape = true;
    }
    for (const o of g.objs) {
      if (o instanceof G.Objects.SlagAnvil && o.state === 'cool' && o.dyn && o.dyn.active) sawAnvilCool = true;
      if (o instanceof G.Objects.LavaFissure && o.state === 'erupt') sawFissureErupt = true;
      if (o instanceof G.Objects.Debris) sawDebris = true;
      if (o instanceof G.Objects.Capsule) sawCapsule = true;
    }
    if (g.state === 'results') sawResults = true;
    if (g.state === 'gameover' || (g.results && g.results.done)) break;
  }

  assert(sawAnvilCool, 'Phase 1: SlagAnvil dropped and cooled into a solid stepping stone');
  assert(sawPhase2 && sawMagmaTide && sawChain, 'Phase 2: Magma Tide rose and Lava-Chain pendulum activated');
  assert(sawPhase3 && sawShieldsShattered && sawFissureErupt, 'Phase 3: shields shattered and LavaFissures erupted');
  assert(minHp === 0 && sawDebris && sawEscape && activeBoss && activeBoss.dead && sawCapsule, `Egg Crucible defeated (minHp=${minHp}), exploded into Debris, escaped, and dropped Capsule in ${frames} frames`);
  assert(sawResults && g.results && g.results.done && g.results.total > 0, 'Lava Reef Act 1 results tally completed: ' + JSON.stringify(g.results));

  // Press Enter after Lava Reef Act 1 results -> advances cleanly to Lava Reef Zone Act 2 (levelIndex === 3)
  const scoreBefore = g.score, livesBefore = g.lives;
  const transitionSfx = advanceResults(g);
  assert(g.state === 'play' && g.levelIndex === 3, `advanced to Lava Reef Act 2 (levelIndex=${g.levelIndex}, state=${g.state})`);
  assert(g.level.id === 'lavareef2' && g.level.theme === 'lava' && g.level.name === 'LAVA REEF ZONE' && g.level.act === 2,
    `Lava Reef Act 2 metadata loaded (${g.level.name} Act ${g.level.act}, id=${g.level.id}, theme=${g.level.theme})`);
  assert(g.level.darkMechanic === true && g.sonic.boarding === false,
    `Lava Reef Act 2 flags: darkMechanic=${g.level.darkMechanic}, boarding=${g.sonic.boarding}`);
  assert(g.score === scoreBefore && g.lives === livesBefore, `score (${g.score}) and lives (${g.lives}) preserved across Act 1 -> Act 2 transition`);
  assert(transitionSfx.has('music:lavareef2'), 'music:lavareef2 cued on Lava Reef Act 2 start');

  const types = {};
  for (const o of g.objs) { const n = o.constructor.name; types[n] = (types[n] || 0) + 1; }
  const swSpawns = g.level.spawns.filter((s) => s.type === 'lightswitch').length;
  assert(swSpawns >= 5 && (types.LightSwitch || 0) >= 5, `Lava Reef Act 2 LightSwitch count >= 5 (spawns=${swSpawns}, objs=${types.LightSwitch || 0})`);
  assert((types.Ring || 0) >= 60 && (types.Checkpoint || 0) >= 2 && (types.Monitor || 0) >= 4,
    `Lava Reef Act 2 pickups/checkpoints: Ring=${types.Ring}, Monitor=${types.Monitor}, Checkpoint=${types.Checkpoint}`);
  assert(typeof G.Bosses.egg_caldera === 'function' && !!G.Objects.EggCaldera, 'egg_caldera boss registered in G.Bosses');
}

console.log('# 25. Full Lava Reef Zone Act 2 traversal to EggCaldera boss arena');
{
  const g = lr2Game;
  if (g.lives < 3) g.lives = 3;
  const bot = makeBot();
  const arenaSfx = new Set();
  const trig = g.level.spawns.find((s) => s.type === 'bosstrigger');
  let checkpointsHit = 0, lastCp = null, maxX = 0, frames = 0;
  for (; frames < 12000; frames++) {
    const keys = bot(frames, g);
    const s = g.sonic;
    if (!s.grounded && !g.bossArena) {
      const cp = g.objs.find((o) => o instanceof G.Objects.Checkpoint && !o.on && s.x > o.x - 70 && s.x < o.x + 120 && s.y < o.y - 32 && s.y > o.y - 260);
      if (cp) { keys.right = cp.x - s.x > 6; keys.left = cp.x - s.x < -6; }
    }
    press(g, keys); g.step();
    for (const s of g.sfxQueue) { sfxSeen.add(s); arenaSfx.add(s); }
    g.sfxQueue.length = 0;
    maxX = Math.max(maxX, g.sonic.x);
    if (g.checkpoint && g.checkpoint.id !== lastCp) { lastCp = g.checkpoint.id; checkpointsHit++; }
    if (g.bossArena) break;
  }
  assert(g.bossArena !== null, `reached Lava Reef Act 2 boss arena in ${frames} frames (${(frames / 60).toFixed(1)}s, maxX=${maxX.toFixed(0)}, lives=${g.lives})`);
  assert(checkpointsHit >= 2, 'Lava Reef Act 2 checkpoints activated: ' + checkpointsHit);
  if (!g.bossArena && trig) {
    g.sonic.respawn(trig.x1 + 64, trig.floorY - 19); g.sonic.boarding = false; g.startBoss(trig, trig.bossType || 'egg_caldera'); g.snapCamera();
    for (const s of g.sfxQueue) { sfxSeen.add(s); arenaSfx.add(s); }
    g.sfxQueue.length = 0;
  }
  assert(trig && g.camBounds.x1 === trig.x1 && g.camBounds.x2 === trig.x2,
    `camera locked to Lava Reef Act 2 arena (${g.camBounds.x1}..${g.camBounds.x2})`);
  assert(arenaSfx.has('music:lava_boss2'), 'music:lava_boss2 cued on Lava Reef Act 2 arena entry');
  assert(g.boss instanceof G.Objects.EggCaldera && g.boss.hp === 12,
    `EggCaldera spawned with 12 HP (hp=${g.boss && g.boss.hp})`);
}

console.log('# 26. Full 12-HP 3-phase EggCaldera boss fight -> Capsule -> Results -> Enter -> Campaign End');
{
  const g = lr2Game;
  let activeBoss = g.boss;
  const bot = makeBot();
  const bossSfx = new Set();
  let frames = 0, minHp = activeBoss ? activeBoss.hp : 12, minPhase2Light = 1;
  let sawPhase1 = false, sawPhase2 = false, sawPhase2Dim = false;
  let sawPhase3 = false, sawPhase3Debris = false, sawPhase3Fissure = false;
  let sawDefeatDebris = false, sawEscape = false, sawCapsule = false, sawResults = false;
  let swSeekFrames = 0;

  for (; frames < 20000; frames++) {
    if (g.state === 'play' && g.boss && !g.sonic.hurt && g.rings < 5) g.rings = 5;
    const allowSw = sawPhase2Dim && swSeekFrames < 180;
    if (allowSw && g.darknessStage >= 2) swSeekFrames++;
    const keys = g.state === 'play' ? act2BossKeys(g, g.boss, allowSw) : bot(frames, g);
    press(g, keys); g.step();
    for (const s of g.sfxQueue) { sfxSeen.add(s); bossSfx.add(s); }
    g.sfxQueue.length = 0;

    if (g.boss) activeBoss = g.boss;
    if (activeBoss) {
      minHp = Math.min(minHp, activeBoss.hp);
      if (activeBoss.hp >= 9) sawPhase1 = true;
      if (activeBoss.hp <= 8 && activeBoss.hp >= 5) sawPhase2 = true;
      if (activeBoss.hp <= 8 && activeBoss.hp >= 1) {
        minPhase2Light = Math.min(minPhase2Light, g.lightLevel);
        if (g.lightLevel < 0.7 || bossSfx.has('darkness')) sawPhase2Dim = true;
      }
      if (activeBoss.hp <= 4 && activeBoss.hp >= 1) sawPhase3 = true;
      if (activeBoss.state === 'escape') sawEscape = true;
    }
    for (const o of g.objs) {
      if (o instanceof G.Objects.Debris) {
        if (activeBoss && activeBoss.hp >= 1 && activeBoss.hp <= 4) sawPhase3Debris = true;
        if (activeBoss && (activeBoss.state === 'defeated' || activeBoss.state === 'escape' || activeBoss.hp <= 0)) sawDefeatDebris = true;
      }
      if (o instanceof G.Objects.LavaFissure && activeBoss && activeBoss.hp >= 1 && activeBoss.hp <= 4) sawPhase3Fissure = true;
      if (o instanceof G.Objects.Capsule) sawCapsule = true;
    }
    if (g.state === 'results') sawResults = true;
    if (g.state === 'gameover' || (g.results && g.results.done)) break;
  }

  assert(sawPhase1 && sawPhase2 && sawPhase3,
    `EggCaldera progressed through all 3 phases (P1=${sawPhase1}, P2=${sawPhase2}, P3=${sawPhase3}, minHp=${minHp})`);
  assert(sawPhase2Dim, `EggCaldera Phase 2 dimmed arena lights (minLight=${minPhase2Light.toFixed(2)}, darknessSfx=${bossSfx.has('darkness')})`);
  assert(sawPhase3Debris || sawPhase3Fissure,
    `EggCaldera Phase 3 triggered Supernova Meltdown (debris=${sawPhase3Debris}, fissures=${sawPhase3Fissure})`);
  assert(minHp === 0 && sawDefeatDebris && sawEscape && activeBoss && activeBoss.dead && sawCapsule,
    `EggCaldera defeated (minHp=${minHp}), exploded into Debris, escaped, and dropped Capsule in ${frames} frames`);
  assert(sawResults && g.results && g.results.done && g.results.total > 0,
    'Lava Reef Act 2 results tally completed: ' + JSON.stringify(g.results));

  // Wait > 60 frames after tally done, then press Enter -> advances cleanly into North Pole Zone Act 1
  advanceResults(g);
  assert(g.state === 'play' && g.level.id === 'northpole' && g.level.act === 1,
    `pressing Enter after Lava Reef Act 2 results advances to North Pole Act 1 (state='${g.state}', id='${g.level.id}', act=${g.level.act})`);
}

console.log('# 9. Sound events emitted');
assert(['ring', 'jump', 'badnik', 'checkpoint', 'spring', 'monitor', 'bosshit', 'music:boss', 'shatter', 'transform'].every((s) => sfxSeen.has(s)), 'sfx seen: ' + [...sfxSeen].sort().join(','));
assert(['lava', 'geyser', 'crumble', 'quake', 'slam', 'fireball', 'music:lava', 'music:lava_boss'].every((s) => sfxSeen.has(s)),
  'Lava Reef volcanic SFX & music cues emitted');
assert(['switch', 'ghost', 'darkness', 'beam', 'icecrash', 'music:icecap2', 'music:boss2', 'music:lavareef2', 'music:lava_boss2'].every((s) => sfxSeen.has(s)),
  'Act 2 darkness/switch/ghost/boss SFX & music cues emitted');

console.log('# 27. Symmetric per-zone architecture, 6-level campaign & character extensions');
{
  assert(Array.isArray(G.LevelList) && G.LevelList.length === 6,
    `G.LevelList has 6 campaign levels registered (${G.LevelList && G.LevelList.length})`);
  if (G.LevelList && G.LevelList.length === 6) {
    const levels = G.LevelList.map((fn) => fn());
    const meta = levels.map((L) => `${L.id}:act${L.act}`);
    assert(meta.join(',') === 'icecap:act1,icecap2:act2,lavareef:act1,lavareef2:act2,northpole:act1,northpole2:act2',
      '6-level campaign order verified: ' + meta.join(' -> '));
    const darkIds = levels.filter((L) => L.darkMechanic).map((L) => L.id);
    const nightIds = levels.filter((L) => L.night).map((L) => L.id);
    assert(darkIds.join(',') === 'lavareef2', `darkMechanic exclusively enabled on Lava Reef Act 2 (${darkIds.join(',')})`);
    assert(nightIds.join(',') === 'icecap2,northpole2', `night mode enabled on Ice Cap Act 2 & North Pole Act 2 (${nightIds.join(',')})`);
  }
  assert(typeof G.extendCharacter === 'function', 'G.extendCharacter is a function');
  assert(Array.isArray(G.SpriteBuilders) && G.SpriteBuilders.length >= 2,
    `G.SpriteBuilders has per-zone sprite builders registered (${G.SpriteBuilders && G.SpriteBuilders.length})`);

  const sharedObjects = ['lightswitch', 'ghost'];
  const icObjects = ['icicle', 'icewall', 'iceblock'];
  const lrObjects = ['lavapool', 'lavageyser', 'crumbleblock'];
  assert(sharedObjects.every((k) => typeof G.CustomObjects[k] === 'function') && G.Objects.Hyudoro === G.Objects.Ghost,
    'Shared darkness objects (lightswitch, ghost/Hyudoro) registered in G.CustomObjects & G.Objects');
  assert(icObjects.every((k) => typeof G.CustomObjects[k] === 'function'),
    'Ice Cap objects registered in G.CustomObjects: ' + icObjects.join(', '));
  assert(lrObjects.every((k) => typeof G.CustomObjects[k] === 'function'),
    'Lava Reef objects registered in G.CustomObjects: ' + lrObjects.join(', '));

  const icBadniks = ['penguinator', 'starpointer'];
  const lrBadniks = ['magmaworm', 'pyrexon', 'cindermister'];
  assert(icBadniks.every((k) => typeof G.Badniks[k] === 'function'),
    'Ice Cap badniks registered in G.Badniks: ' + icBadniks.join(', '));
  assert(lrBadniks.every((k) => typeof G.Badniks[k] === 'function'),
    'Lava Reef badniks registered in G.Badniks: ' + lrBadniks.join(', '));

  const icBosses = ['eggmobile', 'iczboss', 'egg_glacier'];
  const lrBosses = ['egg_crucible', 'egg_caldera'];
  assert(icBosses.every((k) => typeof G.Bosses[k] === 'function') && lrBosses.every((k) => typeof G.Bosses[k] === 'function'),
    'Ice Cap (eggmobile, iczboss, egg_glacier) and Lava Reef (egg_crucible, egg_caldera) bosses registered in G.Bosses');
  assert(G.Objects.EggGlacier && G.Objects.EggGlacier.prototype instanceof G.Boss &&
    G.Objects.EggCaldera && G.Objects.EggCaldera.prototype instanceof G.Boss,
    'EggGlacier and EggCaldera both extend G.Boss');

  const R = G.Characters.robotnik;
  const shipSprites = ['robotnik_head0', 'robotnik_head1', 'robotnik_head_hurt', 'robotnik_head_defeated', 'eggmobile', 'eggmobile_cockpit', 'eggmobile_flame'];
  const iczSprites = ['iczboss_body', 'iczboss_pole', 'iczboss_platform', 'iczboss_engine', 'iczboss_engine_broken', 'iczboss_half_l', 'iczboss_half_r', 'iczboss_bottom', 'frost_ball', 'frost_cloud0', 'deathegg'];
  assert(R && R.palettes && R.palettes.ship && shipSprites.every((k) => !!R.sprites[k]),
    'G.Characters.robotnik has shared ship palette & sprites');
  assert(R && R.palettes && R.palettes.icz && R.palettes.iczFlash && R.palettes.deathegg &&
    R.deathEgg && R.deathEgg.sprite === 'deathegg' && iczSprites.every((k) => !!R.sprites[k]),
    'G.Characters.robotnik extended with ICZ boss sprites, palettes, and deathEgg');
  assert(R && R.boss && R.boss.hp === 8 && R.boss.parts && Array.isArray(R.boss.debris),
    'G.Characters.robotnik extended with ICZ boss tunables');
}

console.log('# 28. Spin-dash / rolling ring height across all 4 acts (flat, sloped, and loop rings)');
{
  function testSpinDashRings(levelIdx, startX, floorY, filter, maxFrames, expectedMin) {
    const g = new G.Game({ headless: true, skipTitle: true, level: levelIdx });
    g.restart();
    g.titleCardT = 0;
    for (const o of g.objs) {
      if (!(o instanceof G.Objects.Ring)) o.destroy();
    }
    // Isolate Sonic so Tails never collects rings on Sonic's behalf
    g.players = [g.sonic];
    const targets = g.objs.filter((o) => o instanceof G.Objects.Ring && !o.dead && filter(o));
    const s = g.sonic;
    s.respawn(startX, floorY - 19);
    s.boarding = false;
    s.facing = 1;
    g.snapCamera();
    const collected = new Set();
    let allRollingHr14 = true;
    for (let i = 0; i < maxFrames; i++) {
      const keys = i < 24 ? { down: true, jump: (i % 4) === 1 } : {};
      press(g, keys);
      g.step();
      for (const r of targets) {
        if (r.dead && !collected.has(r)) {
          collected.add(r);
          if (!s.rolling || s.hr !== 14) allRollingHr14 = false;
        }
      }
      if (collected.size === targets.length) break;
    }
    return { id: g.level.id, total: targets.length, got: collected.size, allRollingHr14, okCount: targets.length >= expectedMin };
  }

  const cases = [
    // Ice Cap Act 1: flat floor, downhill slope, Loop 1 & Loop 2
    [0, 1730, 1024, (r) => r.x >= 1800 && r.x <= 1900 && r.y === 1008, 120, 5, 'icecap flat row'],
    [0, 4860, 1152, (r) => r.x >= 4940 && r.x <= 5110 && r.y > 1100 && r.y < 1270, 160, 5, 'icecap sloped row'],
    [0, 2956, 1152, (r) => Math.hypot(r.x - 3250, r.y - 1056) < 90, 220, 8, 'icecap Loop 1 circleRings'],
    [0, 5180, 1280, (r) => Math.hypot(r.x - 5400, r.y - 1168) < 105, 240, 10, 'icecap Loop 2 circleRings'],
    // Ice Cap Act 2: flat floor, opening & Loop 1 slopes, Loop 1 & Loop 2
    [1, 3290, 1152, (r) => r.x >= 3340 && r.x <= 3440 && r.y === 1136, 120, 5, 'icecap2 flat row'],
    [1, 220, 640, (r) => r.x >= 285 && r.x <= 380 && r.y >= 620 && r.y <= 680, 140, 4, 'icecap2 opening sloped row'],
    [1, 2320, 944, (r) => r.x >= 2400 && r.x <= 2600 && r.y >= 920 && r.y <= 1080, 160, 5, 'icecap2 downhill sloped row'],
    [1, 2680, 1088, (r) => Math.hypot(r.x - 2860, r.y - 992) < 90, 220, 8, 'icecap2 Loop 1 circleRings'],
    [1, 5400, 1280, (r) => Math.hypot(r.x - 5620, r.y - 1168) < 105, 240, 10, 'icecap2 Loop 2 circleRings'],
    // Lava Reef Act 1: flat floor, entry & Loop 1 slopes, Loop 1 & Loop 2
    [2, 3090, 1152, (r) => r.x >= 3140 && r.x <= 3240 && r.y === 1136, 120, 5, 'lavareef flat row'],
    [2, 180, 528, (r) => r.x >= 240 && r.x <= 320 && r.y >= 510 && r.y <= 570, 140, 4, 'lavareef entry sloped row'],
    [2, 2340, 1024, (r) => r.x >= 2410 && r.x <= 2595 && r.y >= 1000 && r.y <= 1130, 160, 5, 'lavareef downhill sloped row'],
    [2, 2660, 1152, (r) => Math.hypot(r.x - 2950, r.y - 1056) < 90, 220, 8, 'lavareef Loop 1 circleRings'],
    [2, 5350, 1280, (r) => Math.hypot(r.x - 5600, r.y - 1168) < 105, 240, 10, 'lavareef Loop 2 circleRings'],
    // Lava Reef Act 2: flat floor, entry & Loop 1 slopes, Loop 1 & Loop 2
    [3, 3310, 1136, (r) => r.x >= 3360 && r.x <= 3460 && r.y === 1120, 120, 5, 'lavareef2 flat row'],
    [3, 200, 528, (r) => r.x >= 250 && r.x <= 330 && r.y >= 505 && r.y <= 560, 140, 4, 'lavareef2 entry sloped row'],
    [3, 2580, 1008, (r) => r.x >= 2650 && r.x <= 2840 && r.y >= 990 && r.y <= 1120, 160, 5, 'lavareef2 downhill sloped row'],
    [3, 2890, 1136, (r) => Math.hypot(r.x - 3180, r.y - 1040) < 90, 220, 8, 'lavareef2 Loop 1 circleRings'],
    [3, 5560, 1280, (r) => Math.hypot(r.x - 5840, r.y - 1168) < 105, 240, 10, 'lavareef2 Loop 2 circleRings'],
  ];
  for (const [lvl, sx, fy, flt, mf, minN, label] of cases) {
    const res = testSpinDashRings(lvl, sx, fy, flt, mf, minN);
    assert(res.okCount && res.got === res.total && res.allRollingHr14,
      `rolling Sonic (hr=14) collected 100% of ${label} (${res.got}/${res.total}, allRollingHr14=${res.allRollingHr14})`);
  }
}

console.log('# 29. Egg Capsule yellow switch landing, depression, 10 freed friends & collider cleanup');
{
  function makeCapsuleSandbox(levelIdx) {
    const g = new G.Game({ headless: true, skipTitle: true, level: levelIdx || 0 });
    g.restart();
    g.titleCardT = 0;
    for (const o of g.objs) o.destroy();
    g.objs.length = 0;
    g.players = [g.sonic];
    const capX = 1600, floorY = levelIdx === 2 ? 960 : 1024;
    const cap = g.add(new G.Objects.Capsule(g, capX, floorY));
    g.sonic.respawn(capX - 120, floorY - 19);
    g.sonic.boarding = false;
    g.snapCamera();
    // Let Capsule fall until settled on the floor
    run(g, 80, () => ({}));
    return { g, cap, capX, floorY };
  }

  // (A) Standing on outer metal egg shoulders (cap.x ± 22) rests at cap.y - 64 and does NOT open
  for (const dx of [-22, 22]) {
    const { g, cap } = makeCapsuleSandbox(0);
    assert(cap.state === 'idle' && cap.buttonTopY === cap.y - 80,
      `settled capsule (dx=${dx} test) starts idle with buttonTopY=${cap.buttonTopY} (expected ${cap.y - 80})`);
    const s = g.sonic;
    s.respawn(cap.x + dx, cap.y - 104);
    s.boarding = false; s.grounded = false; s.setBall(false); s.ysp = 2;
    g.snapCamera();
    run(g, 35, () => ({}));
    const feetY = Math.round(s.y + s.hr);
    assert(cap.state === 'idle' && s.grounded && feetY === cap.y - 64 && cap.buttonTopY === cap.y - 80,
      `standing on outer metal shoulder (dx=${dx}) leaves feet at cap.y-64 (${feetY} vs ${cap.y - 64}) and does NOT open capsule (state=${cap.state})`);
  }

  // (B) Landing on the yellow switch (cap.x, cap.x - 15, cap.x + 15) opens capsule, depresses buttonTopY
  //     from cap.y - 80 -> cap.y - 73, and keeps Sonic's feet flush at cap.y - 73 (NOT cap.y - 64)
  for (const dx of [0, -15, 15]) {
    const { g, cap } = makeCapsuleSandbox(0);
    const topBefore = cap.buttonTopY;
    const s = g.sonic;
    s.respawn(cap.x + dx, cap.y - 110);
    s.boarding = false; s.grounded = false; s.setBall(true); s.jumping = true; s.ysp = 2;
    g.snapCamera();
    run(g, 40, () => ({}));
    const feetY = Math.round(s.y + s.hr);
    assert(topBefore === cap.y - 80 && cap.state === 'open' && cap.buttonTopY === cap.y - 73,
      `landing on yellow switch (dx=${dx}) opened capsule and depressed buttonTopY (${topBefore} -> ${cap.buttonTopY})`);
    assert(s.grounded && feetY === cap.y - 73 && feetY !== cap.y - 64,
      `Sonic's feet rest flush on depressed switch at cap.y-73 (dx=${dx}, feetY=${feetY}, expected=${cap.y - 73}, bodyTop=${cap.y - 64})`);
  }

  // (C) Opened capsule bursts out 10 varied freed friends (>= 4 distinct species)
  {
    const { g, cap } = makeCapsuleSandbox(0);
    const s = g.sonic;
    s.respawn(cap.x, cap.y - 110);
    s.boarding = false; s.grounded = false; s.setBall(true); s.jumping = true; s.ysp = 2;
    g.snapCamera();
    const spawned = [];
    const seenObjs = new Set();
    run(g, 160, () => {
      for (const o of g.objs) {
        if (o instanceof G.Friend && !seenObjs.has(o)) {
          seenObjs.add(o);
          spawned.push(o);
        }
      }
      return {};
    });
    const species = new Set(spawned.map((f) => f.kind));
    assert(cap.animals === 10 && spawned.length === 10,
      `opened capsule burst out exactly 10 freed friends (animals=${cap.animals}, spawned=${spawned.length})`);
    assert(species.size >= 4,
      `capsule released >= 4 distinct species (${species.size}: ${[...species].join(', ')})`);

    // (D) cap.destroy() removes BOTH dyn and buttonDyn from level.dyn
    const dynRef = cap.dyn;
    const btnRef = cap.buttonDyn;
    assert(!!dynRef && !!btnRef && g.level.dyn.includes(dynRef) && g.level.dyn.includes(btnRef),
      'both capsule body dyn and yellow switch buttonDyn are registered in level.dyn before destroy');
    cap.destroy();
    assert(cap.dead && cap.buttonDyn === null && !g.level.dyn.includes(dynRef) && !g.level.dyn.includes(btnRef),
      'cap.destroy() cleanly removed both dyn and buttonDyn from level.dyn');
  }
}

console.log('# 30. Freed Friends (js/friends/) registry, zone filtering, 5 behaviors, sprites & dynamic extensibility');
{
  const expectedFriends = ['flicky', 'seal', 'pocky', 'ricky', 'picky', 'cucky', 'pecky', 'tocky', 'emberfox'];
  assert(Array.isArray(G.FriendList) && G.FriendList.length === 9 &&
    expectedFriends.every((id) => G.FriendList.includes(id) && !!G.Friends[id]),
    `G.FriendList contains all 9 registered species (${G.FriendList.join(', ')})`);

  // Zone filtering: ice vs lava
  const icePool = G.getFriendPool('ice');
  const lavaPool = G.getFriendPool('lava');
  assert(icePool.includes('seal') && icePool.includes('pecky') && icePool.includes('flicky') && !icePool.includes('emberfox'),
    `ice friend pool includes seal/pecky/universals and excludes emberfox (${icePool.join(', ')})`);
  assert(lavaPool.includes('emberfox') && lavaPool.includes('flicky') && !lavaPool.includes('seal') && !lavaPool.includes('pecky'),
    `lava friend pool includes emberfox/universals and excludes seal/pecky (${lavaPool.join(', ')})`);

  let icePicksValid = true, lavaPicksValid = true;
  for (let i = 0; i < 40; i++) {
    if (!icePool.includes(G.pickFriend('ice'))) icePicksValid = false;
    if (!lavaPool.includes(G.pickFriend('lava'))) lavaPicksValid = false;
    if (!icePool.includes(G.pickFriend('ice', { index: i }))) icePicksValid = false;
    if (!lavaPool.includes(G.pickFriend('lava', { index: i }))) lavaPicksValid = false;
  }
  assert(icePicksValid && lavaPicksValid,
    'G.pickFriend("ice") and G.pickFriend("lava") strictly respect zone filtering across random & indexed picks');

  // All 22 friend sprites + animal0/1 aliases exist with valid dimensions
  const S = G.sprites;
  const friendSprites = [
    'flicky0', 'flicky1', 'seal0', 'seal1', 'pocky0', 'pocky1',
    'ricky0', 'ricky1', 'picky0', 'picky1', 'cucky0', 'cucky1',
    'pecky0', 'pecky1', 'pecky2', 'tocky0', 'tocky1',
    'emberfox0', 'emberfox1', 'emberfox2',
    'animal0', 'animal1',
  ];
  const missingFS = friendSprites.filter((k) => !S[k] || !(S[k].w > 0 && S[k].h > 0));
  assert(missingFS.length === 0 && S.animal0 === S.flicky0 && S.animal1 === S.flicky1,
    `all 22 friend sprites (20 species frames + animal0/1 aliases to flicky0/1) generated` +
    (missingFS.length ? ' (missing: ' + missingFS.join(',') + ')' : ''));

  // All 5 movement behaviors (hop, flutter, fly, bounce, slide) step cleanly
  {
    const g = newGame();
    g.titleCardT = 0;
    for (const o of g.objs) o.destroy();
    g.objs.length = 0;
    const flatX = 1520, flatY = 1024;
    const behaviorSamples = [
      ['hop', 'ricky'],
      ['flutter', 'flicky'],
      ['bounce', 'pocky'],
      ['slide', 'pecky'],
    ];
    let allBehaviorsOk = true, sawPeckySlideSprite = false;
    for (const [beh, kind] of behaviorSamples) {
      const f = new G.Friend(g, flatX, flatY - 24, 1, kind);
      const startX = f.x;
      let sawSlide = false;
      for (let i = 0; i < 120; i++) {
        f.update();
        if (!isFinite(f.x) || !isFinite(f.y)) { allBehaviorsOk = false; break; }
        if (f.sliding > 0) {
          sawSlide = true;
          if (kind === 'pecky' && f.getSpriteName() === 'pecky2') sawPeckySlideSprite = true;
        }
      }
      if (f.behavior !== beh || f.x <= startX + 30) allBehaviorsOk = false;
      if (beh === 'slide' && !sawSlide) allBehaviorsOk = false;
      if (beh !== 'slide' && f.hops < 1) allBehaviorsOk = false;
    }
    // Also exercise 'fly' behavior directly via a fly-configured Friend instance
    const flyer = new G.Friend(g, flatX, flatY - 40, 1, 'flicky');
    flyer.behavior = 'fly';
    flyer.phys = Object.assign({}, G.FriendBehaviors.fly);
    let sawCruise = false;
    for (let i = 0; i < 120; i++) {
      flyer.update();
      if (!isFinite(flyer.x) || !isFinite(flyer.y)) { allBehaviorsOk = false; break; }
      if (flyer.cruising) sawCruise = true;
    }
    if (!sawCruise || flyer.x <= flatX + 60) allBehaviorsOk = false;
    assert(allBehaviorsOk && sawCruise && sawPeckySlideSprite,
      `all 5 movement behaviors (hop, flutter, fly, bounce, slide) stepped cleanly (flyCruised=${sawCruise}, peckySlideSprite=${sawPeckySlideSprite})`);
  }

  // killBadnik spawns a zone-valid G.Friend in both Ice Cap and Lava Reef
  {
    const gIce = newGame();
    gIce.titleCardT = 0;
    const pen = gIce.objs.find((o) => o instanceof G.Objects.Penguinator && !o.dead);
    const friendsBeforeIce = gIce.objs.filter((o) => o instanceof G.Friend).length;
    gIce.killBadnik(pen, gIce.sonic);
    gIce.step();
    const newIceFriends = gIce.objs.filter((o) => o instanceof G.Friend);
    const iceFriend = newIceFriends[newIceFriends.length - 1];
    assert(newIceFriends.length === friendsBeforeIce + 1 && iceFriend instanceof G.Friend && icePool.includes(iceFriend.kind),
      `killBadnik in Ice Cap spawned a zone-valid G.Friend (kind=${iceFriend && iceFriend.kind})`);

    const gLava = new G.Game({ headless: true, skipTitle: true, level: 2 });
    gLava.restart(); gLava.titleCardT = 0;
    const px = gLava.objs.find((o) => o instanceof G.Objects.Pyrexon && !o.dead);
    const friendsBeforeLava = gLava.objs.filter((o) => o instanceof G.Friend).length;
    gLava.killBadnik(px, gLava.sonic);
    gLava.step();
    const newLavaFriends = gLava.objs.filter((o) => o instanceof G.Friend);
    const lavaFriend = newLavaFriends[newLavaFriends.length - 1];
    assert(newLavaFriends.length === friendsBeforeLava + 1 && lavaFriend instanceof G.Friend && lavaPool.includes(lavaFriend.kind),
      `killBadnik in Lava Reef spawned a zone-valid G.Friend (kind=${lavaFriend && lavaFriend.kind})`);
  }

  // Backwards-compatible new G.Objects.Animal(...) + 'animal' / 'rocky' aliases
  {
    const g = newGame();
    const a1 = new G.Objects.Animal(g, 1500, 1000, 1, 'animal');
    const a2 = new G.Objects.Animal(g, 1520, 1000, -1, 'rocky');
    assert(G.Objects.Animal === G.Friend && a1 instanceof G.Friend && a1.kind === 'flicky' && a2.kind === 'seal',
      `backwards-compatible G.Objects.Animal + aliases resolve cleanly (animal->${a1.kind}, rocky->${a2.kind})`);
  }

  // Dynamic extensibility: G.registerFriend('test_critter', ...) + buildSprites + spawn + clean teardown
  {
    const buildersBefore = G.SpriteBuilders.length;
    const def = G.registerFriend('test_critter', {
      name: 'Test Critter',
      species: 'Test Moth',
      zones: ['ice'],
      behavior: 'fly',
      aliases: ['test_moth'],
      buildSprites(GG) {
        const pal = { K: '#000000', C: '#48DAFF', W: '#FFFFFF' };
        const grid = ['....KKKK....', '...KCCCCK...', '..KCWWWWCK..', '...KCCCCK...', '....KKKK....'];
        GG.addSprite('test_critter0', GG.pixFromGrid(grid, pal), 6, 5);
        GG.addSprite('test_critter1', GG.pixFromGrid(grid, pal), 6, 5);
      },
    });
    G.buildSprites();
    const g = newGame();
    const spawned = G.spawnFriend(g, 1500, 980, { kind: 'test_moth', dir: 1 });
    let cruised = false;
    for (let i = 0; i < 60; i++) {
      spawned.update();
      if (spawned.cruising) cruised = true;
    }
    const okDyn = !!def && G.FriendList.includes('test_critter') &&
      !!G.sprites.test_critter0 && !!G.sprites.test_critter1 &&
      spawned instanceof G.Friend && spawned.kind === 'test_critter' &&
      spawned.behavior === 'fly' && cruised &&
      G.getFriendPool('ice').includes('test_critter') && !G.getFriendPool('lava').includes('test_critter');

    // Clean teardown so global registries remain spotless
    delete G.Friends.test_critter;
    const idx = G.FriendList.indexOf('test_critter');
    if (idx >= 0) G.FriendList.splice(idx, 1);
    delete G.FriendAliases.test_moth;
    G.SpriteBuilders.length = buildersBefore;
    delete G.sprites.test_critter0;
    delete G.sprites.test_critter1;

    assert(okDyn, 'dynamic G.registerFriend("test_critter", ...) registered, built sprites, spawned via alias, flew, and zone-filtered');
    assert(G.FriendList.length === 9 && !G.Friends.test_critter && !G.FriendAliases.test_moth && !G.sprites.test_critter0 && G.SpriteBuilders.length === buildersBefore,
      'test_critter cleaned up cleanly from G.Friends, G.FriendList, G.FriendAliases, G.SpriteBuilders, and G.sprites');
  }
}

console.log('# 31. Snowboard & slope ground alignment (no double-tilt or inverted left-facing rotation)');
{
  // 1. Grounded boarding uses only the flat sonic_board0 frame (render.js rotates smoothly by p.angle)
  const boardFrames = G.Characters.sonic.anims.board.frames;
  assert(boardFrames.length === 1 && boardFrames[0] === 'sonic_board0',
    `anims.board uses only flat sonic_board0 frame (got ${boardFrames.join(',')})`);

  const g = newGame();
  const seenGroundedSprites = new Set();
  const sonicDef = G.Characters.sonic;
  const { pix, ax, ay } = G.decodeRLE(sonicDef.sprites.sonic_board0, sonicDef.palettes.main);
  const bottomByLocalX = new Map();
  for (let x = 0; x < pix.w; x++) {
    for (let y = pix.h - 1; y >= 0; y--) {
      if (pix.get(x, y)) { bottomByLocalX.set(x - ax, y - ay + 1); break; }
    }
  }
  let maxSteadyGap = 0;
  for (let f = 1; f <= 240; f++) {
    g.step();
    const p = g.sonic;
    if (!p.boarding || !p.grounded) continue;
    seenGroundedSprites.add(G.spriteName(p, g.frame));
    // On steady slope sections around TIME 0:02 (f=155, 175, 185), check tail/mid/front flush contact
    if (f === 155 || f === 175 || f === 185) {
      const rot = -p.angle, c = Math.cos(rot), s = Math.sin(rot);
      const nx = -Math.sin(p.angle), ny = -Math.cos(p.angle);
      for (const lx of [-18, 0, 14]) {
        const ly = bottomByLocalX.get(lx);
        const wx = p.x + lx * c - ly * s;
        const wy = p.y + lx * s + ly * c;
        const hit = g.level.raycast(wx + nx * 24, wy + ny * 24, -nx, -ny, 64, p.layer);
        const gap = hit ? Math.abs(hit.t - 24) : 99;
        if (gap > maxSteadyGap) maxSteadyGap = gap;
      }
    }
  }
  assert(seenGroundedSprites.size === 1 && seenGroundedSprites.has('sonic_board0'),
    `grounded snowboard run only renders sonic_board0 (seen: ${[...seenGroundedSprites].join(',')})`);
  assert(maxSteadyGap <= 1.5,
    `snowboard bottom stays flush on snow slope across tail/mid/front (max |gap|=${maxSteadyGap.toFixed(2)} px)`);

  // 2. Renderer.drawPlayer rotates by -angle for both right-facing and left-facing players (since G.blit uses pre-flipped s.flip)
  if (!G.Renderer) {
    vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'render.js'), 'utf8'), { filename: 'render.js' });
  }
  const origBlit = G.blit;
  const calls = [];
  G.blit = (ctx, name, x, y, opts) => calls.push({ name, x, y, opts: opts || {} });
  try {
    const fakeRenderer = { game: g, speedTrails: new Map() };
    const slopeAng = Math.PI / 4; // +45° uphill slope
    for (const facing of [1, -1]) {
      const p = g.sonic;
      p.dead = false; p.invuln = 0; p.hurt = false; p.speedShoes = 0; p.spindash = -1;
      p.transforming = 0; p.shield = null; p.boarding = false; p.grounded = true;
      p.facing = facing; p.angle = slopeAng; p.spriteAngle = slopeAng;
      G.Renderer.prototype.drawPlayer.call(fakeRenderer, {}, p, null);
    }
  } finally {
    G.blit = origBlit;
  }
  assert(calls.length === 2 &&
    Math.abs(calls[0].opts.angle - (-Math.PI / 4)) < 1e-6 && calls[0].opts.flip === false &&
    Math.abs(calls[1].opts.angle - (-Math.PI / 4)) < 1e-6 && calls[1].opts.flip === true,
    `drawPlayer passes identical -angle rotation for right-facing (${calls[0] && calls[0].opts.angle.toFixed(3)}) and left-facing (${calls[1] && calls[1].opts.angle.toFixed(3)})`);
}

console.log('# 32. Authentic Sonic 3 & Knuckles Red & Yellow Springs (sprites, 3-state bounce, power, directions)');
{
  // 1. Verify all 24 authentic S3K red & yellow spring sprites exist with exact VDP dimensions and anchors
  const colors = ['yellow', 'red'];
  const orients = [
    ['', 32, 16, 16, 16],
    ['_comp', 32, 8, 16, 8],
    ['_up', 32, 32, 16, 32],
    ['_down', 32, 16, 16, 0],
    ['_down_comp', 32, 8, 16, 0],
    ['_down_up', 32, 32, 16, 0],
    ['_side', 16, 32, 0, 16],
    ['_side_comp', 8, 32, 0, 16],
    ['_side_up', 32, 32, 0, 16],
    ['_diag', 32, 32, 21, 27],
    ['_diag_comp', 32, 32, 26, 21],
    ['_diag_up', 36, 32, 14, 38],
  ];
  const bad = [];
  for (const col of colors) {
    for (const [suf, w, h, ax, ay] of orients) {
      const nm = 'spring_' + col + suf;
      const sp = G.sprites[nm];
      if (!sp || sp.w !== w || sp.h !== h || sp.ax !== ax || sp.ay !== ay) {
        bad.push(`${nm}(got=${sp ? `${sp.w}x${sp.h}@${sp.ax},${sp.ay}` : 'MISSING'} want=${w}x${h}@${ax},${ay})`);
      }
    }
  }
  assert(bad.length === 0, `all 24 authentic S3K red & yellow spring sprites match VDP dimensions & anchors` + (bad.length ? ' (bad: ' + bad.join(', ') + ')' : ''));

  // 2. Every campaign act includes both yellow and red springs
  for (let li = 0; li < G.LevelList.length; li++) {
    const L = G.LevelList[li]();
    const sprs = L.spawns.filter((s) => s.type === 'spring');
    const hasY = sprs.some((s) => (s.color || 'yellow') === 'yellow');
    const hasR = sprs.some((s) => s.color === 'red');
    assert(hasY && hasR, `${L.name} Act ${L.act} includes both yellow and red springs (total=${sprs.length})`);
  }

  // 3. Authentic 3-state bounce animation (compressed -> rest -> extended -> rest) and Red (16) vs Yellow (10) launch power
  {
    const g = newGame();
    const sy = new G.Objects.Spring(g, 1900, 1024, { dir: 'up', color: 'yellow' });
    const sr = new G.Objects.Spring(g, 2000, 1024, { dir: 'up', color: 'red' });
    g.objs.push(sy, sr);
    assert(sy.power === 10 && sr.power === 16, `authentic Genesis launch powers (yellow=${sy.power}, red=${sr.power})`);

    // Trigger yellow spring and verify 3-state Anim - Spring sequence
    g.sonic.respawn(1900, 1024 - 19); g.sonic.boarding = false; g.snapCamera();
    const seq = [];
    for (let i = 0; i < 15; i++) {
      g.step();
      seq.push(sy.spriteName());
    }
    const yspAfterYellow = g.sonic.ysp;
    assert(seq.includes('spring_yellow_comp') && seq.includes('spring_yellow_up') && seq[seq.length - 1] === 'spring_yellow',
      `yellow spring cycles authentic S3K comp -> rest -> extended -> rest (${[...new Set(seq)].join(' -> ')})`);

    // Measure peak height: red spring launches significantly higher than yellow spring (open sky x=1520)
    const measurePeak = (color) => {
      const gg = newGame();
      for (const o of gg.objs) if (o instanceof G.Objects.Penguinator || o instanceof G.Objects.IceWall) o.destroy();
      gg.objs.push(new G.Objects.Spring(gg, 1520, 1024, { dir: 'up', color }));
      gg.sonic.respawn(1520, 1024 - 19); gg.sonic.boarding = false; gg.snapCamera();
      let minY = Infinity;
      run(gg, 100, (i, gcur) => { minY = Math.min(minY, gcur.sonic.y); return {}; });
      return 1024 - minY;
    };
    const hYellow = measurePeak('yellow'), hRed = measurePeak('red');
    assert(hYellow > 200 && hRed > 500 && hRed > hYellow * 1.8,
      `red spring launches much higher than yellow (yellow=${hYellow.toFixed(0)}px, red=${hRed.toFixed(0)}px)`);
    assert(yspAfterYellow < 0, 'yellow spring imparted upward velocity');
  }

  // 4. Tails (hr=15) and rolling Sonic (hr=14) bounce cleanly on floor springs, plus horizontal, ceiling & diagonal red springs
  {
    const g = newGame();
    for (const o of g.objs) if (o instanceof G.Objects.Penguinator) o.destroy();
    const sUp = new G.Objects.Spring(g, 1520, 1024, { dir: 'up', color: 'red' });
    const sLeft = new G.Objects.Spring(g, 1960, 1008, { dir: 'left', color: 'red' });
    const sDown = new G.Objects.Spring(g, 2100, 880, { dir: 'down', color: 'red' });
    const sDiag = new G.Objects.Spring(g, 2240, 1024, { dir: 'diag_ur', color: 'red' });
    g.objs.push(sUp, sLeft, sDown, sDiag);

    // Rolling Sonic walking into upright red spring
    g.sonic.respawn(1488, 1024 - 14); g.sonic.boarding = false; g.sonic.setBall(true); g.sonic.rolling = true; g.sonic.gsp = 5; g.sonic.grounded = true; g.snapCamera();
    let rolledBounce = false;
    run(g, 25, (i, gg) => { if (!gg.sonic.grounded && gg.sonic.ysp <= -10) rolledBounce = true; return { right: true }; });
    assert(rolledBounce, 'rolling Sonic bounces cleanly off upright 32x16 red spring');

    // Horizontal red wall spring (dir: 'left') blasts Sonic left at -16 px/f
    g.sonic.respawn(1936, 1005); g.sonic.boarding = false; g.sonic.setBall(false); g.sonic.grounded = true; g.sonic.gsp = 4; g.snapCamera();
    let sideBlasted = false;
    run(g, 15, (i, gg) => { if (gg.sonic.gsp <= -12 || gg.sonic.xsp <= -12) sideBlasted = true; return { right: i < 5 }; });
    assert(sideBlasted && sLeft.spriteName().startsWith('spring_red_side'),
      `horizontal red spring launched Sonic left at high speed (sprite=${sLeft.spriteName()})`);

    // Ceiling red spring (dir: 'down') launches rising Sonic downward
    g.sonic.respawn(2100, 920); g.sonic.boarding = false; g.sonic.grounded = false; g.sonic.ysp = -10; g.snapCamera();
    let downBlasted = false;
    run(g, 15, (i, gg) => { if (gg.sonic.ysp >= 12) downBlasted = true; return {}; });
    assert(downBlasted && sDown.spriteName().startsWith('spring_red_down'),
      `ceiling red spring launched rising Sonic downward (sprite=${sDown.spriteName()})`);

    // Diagonal red spring (dir: 'diag_ur') launches Sonic up-right
    g.sonic.respawn(2238, 1005); g.sonic.boarding = false; g.sonic.grounded = true; g.sonic.gsp = 2; g.snapCamera();
    let diagBlasted = false;
    run(g, 15, (i, gg) => { if (!gg.sonic.grounded && gg.sonic.xsp >= 12 && gg.sonic.ysp <= -12) diagBlasted = true; return {}; });
    assert(diagBlasted && sDiag.spriteName().startsWith('spring_red_diag'),
      `diagonal red spring launched Sonic up-right (sprite=${sDiag.spriteName()})`);
  }
}

console.log('# 33. Authentic Sonic 3 Elemental Shields (Bubble, Lightning, Flame)');
{
  // 1. All 30 authentic S3K elemental shield sprites + 3 authentic monitor icons exist; procedural shield0/1 gone
  const needShields = [
    'shield_bubble_shell', 'shield_bubble0', 'shield_bubble1', 'shield_bubble2', 'shield_bubble3', 'shield_bubble4',
    'shield_bubble_bounce0', 'shield_bubble_bounce1',
    'shield_thunder0', 'shield_thunder1', 'shield_thunder2', 'shield_thunder3', 'shield_thunder4',
    'shield_thunder_burst0', 'shield_thunder_burst1', 'shield_spark0', 'shield_spark1',
    'shield_flame_front0', 'shield_flame_front1', 'shield_flame_front2', 'shield_flame_front3', 'shield_flame_front4',
    'shield_flame_back0', 'shield_flame_back1', 'shield_flame_back2', 'shield_flame_back3', 'shield_flame_back4',
    'shield_flame_dash0', 'shield_flame_dash1', 'shield_flame_dash2',
    'monitor_shield', 'monitor_bubble', 'monitor_thunder', 'monitor_flame',
    'monitor_icon_shield', 'monitor_icon_bubble', 'monitor_icon_thunder', 'monitor_icon_flame',
  ];
  const missShields = needShields.filter((n) => !G.sprites[n]);
  assert(missShields.length === 0 && !G.sprites.shield0 && !G.sprites.shield1,
    `all ${needShields.length} authentic S3K elemental shield & monitor sprites built; old procedural shield0/1 removed` +
    (missShields.length ? ' (missing: ' + missShields.join(',') + ')' : ''));
  assert(G.sprites.shield_bubble_shell.w === 48 && G.sprites.shield_bubble_shell.h === 48 &&
    G.sprites.shield_flame_dash0.w === 48 && G.sprites.shield_flame_dash0.h === 48 &&
    G.sprites.shield_spark1.w === 16 && G.sprites.shield_spark1.h === 16,
    `verified S3K VDP dimensions (bubble=${G.sprites.shield_bubble_shell.w}x${G.sprites.shield_bubble_shell.h}, flameDash=${G.sprites.shield_flame_dash0.w}x${G.sprites.shield_flame_dash0.h}, spark1=${G.sprites.shield_spark1.w}x${G.sprites.shield_spark1.h})`);

  // 2. Random elemental shield monitor distribution + explicit shield monitors award correct shield & SFX
  {
    const g = newGame();
    const seen = new Set();
    for (let i = 0; i < 60; i++) {
      const m = new G.Objects.Monitor(g, 1500, 1024, 'shield');
      seen.add(m.item);
      m.destroy();
    }
    assert(seen.has('bubble') && seen.has('thunder') && seen.has('flame') && seen.size === 3,
      'random shield monitors distribute across all 3 elemental shields: ' + [...seen].sort().join(','));

    for (const [raw, wantShield, wantIcon, wantSfx] of [
      ['bubble', 'bubble', 'shield', 'shield_bubble'],
      ['thunder', 'thunder', 'thunder', 'shield_thunder'],
      ['flame', 'flame', 'flame', 'shield_flame'],
    ]) {
      const gg = newGame();
      gg.sonic.respawn(1500, 1024 - 19); gg.sonic.boarding = false; gg.snapCamera();
      const m = new G.Objects.Monitor(gg, 1540, 1024, raw);
      gg.objs.push(m);
      sfxSeen.delete(wantSfx);
      m.smash(gg.sonic);
      for (const s of gg.sfxQueue) sfxSeen.add(s); gg.sfxQueue.length = 0;
      assert(m.iconKey() === wantIcon && gg.sonic.shield === wantShield && sfxSeen.has(wantSfx),
        `explicit "${raw}" monitor displays monitor_${wantIcon}, equips "${wantShield}", and plays ${wantSfx}`);
    }
  }

  // 3. Water / Bubble Shield: mid-air downward bounce slam (+8 px/f) -> automatic 7.5 px/f rebound & chain-bounce
  {
    const g = newGame();
    for (const o of g.objs) if (o instanceof G.Objects.Penguinator || o instanceof G.Objects.IceWall) o.destroy();
    const s = g.sonic;
    s.respawn(1500, 1024 - 19); s.boarding = false; s.equipShield('bubble'); g.snapCamera();
    run(g, 35, () => ({})); // finish title card
    sfxSeen.delete('bubble_bounce');
    let sawSlam = false, sawRebound = false, reboundYsp = 0, reboundDoubleJumped = true;
    run(g, 55, (i, gg) => {
      if (i === 11 && gg.sonic.bubbleBouncing && gg.sonic.ysp >= 7.5 && Math.abs(gg.sonic.xsp) < 0.01) sawSlam = true;
      if (i > 12 && !gg.sonic.grounded && !gg.sonic.bubbleBouncing && gg.sonic.ysp <= -6.0 && !sawRebound) {
        sawRebound = true; reboundYsp = gg.sonic.ysp; reboundDoubleJumped = gg.sonic.doubleJumped;
      }
      return { jump: i < 2 || (i >= 10 && i < 12) };
    });
    assert(sawSlam && sawRebound && reboundDoubleJumped === false && sfxSeen.has('bubble_bounce'),
      `Bubble Shield slammed down at +8 px/f, rebounded upward (ysp=${reboundYsp.toFixed(2)}), reset doubleJumped for chain bounce, and played bubble_bounce`);
  }

  // 4. Electric / Lightning Shield: ring magnet follows Sonic + LostRing conversion on shield loss + double jump w/ 4 sparks
  {
    const g = newGame();
    for (const o of g.objs) if (o instanceof G.Objects.Penguinator || o instanceof G.Objects.IceWall || o instanceof G.Objects.Ring) o.destroy();
    const s = g.sonic;
    s.respawn(1500, 1024 - 19); s.boarding = false; s.equipShield('thunder'); g.rings = 0; g.snapCamera();
    run(g, 35, () => ({}));
    // Place 3 rings 48px away (within 64px magnet range) and move Sonic right so rings actively follow him
    const magRings = [
      new G.Objects.Ring(g, s.x + 48, s.y - 24),
      new G.Objects.Ring(g, s.x - 48, s.y - 24),
      new G.Objects.Ring(g, s.x, s.y - 52),
    ];
    for (const r of magRings) g.objs.push(r);
    run(g, 3, () => ({}));
    assert(magRings.every((r) => r.attracted), 'Electric Shield magnetized all 3 rings within ±64px');
    run(g, 50, () => ({ right: true }));
    assert(g.rings >= 3, `magnetized rings tracked moving Sonic and were collected (rings=${g.rings})`);

    // Shield loss converts active attracted rings into bouncing LostRings (S3K loc_1A88C)
    const rDrop = new G.Objects.Ring(g, s.x + 52, s.y - 48);
    g.objs.push(rDrop);
    run(g, 3, () => ({}));
    assert(rDrop.attracted && !rDrop.dead, 'new nearby ring magnetized before shield loss');
    const lostBefore = g.objs.filter((o) => o instanceof G.Objects.LostRing && !o.dead).length;
    s.shield = null;
    run(g, 2, () => ({}));
    const lostAfter = g.objs.filter((o) => o instanceof G.Objects.LostRing && !o.dead).length;
    assert(rDrop.dead && lostAfter > lostBefore, 'losing Electric Shield converted magnetized ring into bouncing LostRing');

    // Mid-air Lightning Double Jump (-5.5 px/f) + 4 diagonal LightningSparks
    s.respawn(1500, 1024 - 19); s.boarding = false; s.equipShield('thunder'); g.snapCamera();
    run(g, 5, () => ({})); // settle onto floor
    sfxSeen.delete('thunder_jump');
    let djYsp = 0, sparksSpawned = 0;
    run(g, 30, (i, gg) => {
      if (i === 12) {
        djYsp = gg.sonic.ysp;
        sparksSpawned = gg.objs.filter((o) => o instanceof G.Objects.LightningSpark && !o.dead).length;
      }
      return { jump: i < 2 || (i >= 11 && i < 13) };
    });
    assert(djYsp <= -5.0 && sparksSpawned === 4 && sfxSeen.has('thunder_jump'),
      `Lightning Shield double-jumped upward (ysp=${djYsp.toFixed(2)}), emitted ${sparksSpawned} LightningSparks, and played thunder_jump`);
  }

  // 5. Flame / Fire Shield: complete fire & lava immunity + blazing horizontal Fireball Dash destroying badniks
  {
    const g = newGame(2); // Lava Reef Act 1
    const s = g.sonic;
    s.respawn(1460, 960 - 19); s.boarding = false; s.equipShield('flame'); g.rings = 10; g.snapCamera();
    run(g, 35, () => ({}));

    // Test LavaPool, LavaGeyser, CinderBall, and Cindermister plume all deal 0 damage with Flame Shield
    const pool = new G.Objects.LavaPool(g, s.x - 32, s.y - 10, { w: 64, h: 32 });
    const geyser = new G.Objects.LavaGeyser(g, s.x, s.y + 30, { height: 80, period: 180, offset: 96 });
    const cb = new G.Objects.CinderBall(g, s.x, s.y, 0, 0);
    const cm = new G.Objects.Cindermister(g, s.x, s.y + 43, { period: 170, offset: 0 });
    cm.state = 'vent'; cm.ventT = 10;
    g.objs.push(pool, geyser, cb, cm);
    run(g, 6, () => ({}));
    assert(s.shield === 'flame' && !s.hurt && g.rings === 10,
      `Flame Shield gave complete immunity to LavaPool, LavaGeyser, CinderBall & Cindermister plume (shield=${s.shield}, hurt=${s.hurt}, rings=${g.rings})`);

    // Non-fire hazard (Spikes) still consumes Flame Shield normally
    const spk = new G.Objects.Spikes(g, s.x, s.y + 24);
    g.objs.push(spk);
    const hurtBySpikes = s.takeDamage(spk.x, g);
    assert(hurtBySpikes && s.shield === null && s.hurt, 'non-fire damage still breaks Flame Shield normally');

    // Mid-air Fireball Dash: xsp = +8 px/f, ysp = 0, streaks forward and destroys badnik without hurt
    const gDash = newGame();
    for (const o of gDash.objs) if (o instanceof G.Objects.Penguinator || o instanceof G.Objects.IceWall) o.destroy();
    const sd = gDash.sonic;
    sd.respawn(1500, 1024 - 19); sd.boarding = false; sd.facing = 1; sd.equipShield('flame'); gDash.snapCamera();
    run(gDash, 35, () => ({}));
    const target = new G.Objects.Penguinator(gDash, sd.x + 88, 1024, { dir: -1 });
    gDash.objs.push(target);
    sfxSeen.delete('flame_dash');
    let dashXsp = 0, dashTimerSeen = 0;
    run(gDash, 35, (i, gg) => {
      if (gg.sonic.flameDashTimer > dashTimerSeen) { dashTimerSeen = gg.sonic.flameDashTimer; dashXsp = gg.sonic.xsp; }
      return { jump: i < 1 || (i >= 3 && i < 5) };
    });
    assert(dashXsp >= 7.8 && dashTimerSeen >= 20 && target.dead && !sd.hurt && sfxSeen.has('flame_dash'),
      `Flame Shield Fireball Dash streaked at ${dashXsp.toFixed(2)} px/f (timer=${dashTimerSeen}), destroyed badnik without damage, and played flame_dash`);
  }

  // 6. 3D Layered shield rendering verification (back pass + front pass)
  {
    if (!G.Renderer) {
      vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'render.js'), 'utf8'), { filename: 'render.js' });
    }
    const g = newGame();
    const origBlit = G.blit;
    const blits = [];
    G.blit = (ctx, name, x, y, opts) => blits.push(name);
    const fakeCtx = { save() {}, restore() {}, beginPath() {}, arc() {}, fill() {}, fillRect() {} };
    const fakeR = { game: g, speedTrails: new Map() };
    try {
      const p = g.sonic;
      p.dead = false; p.invuln = 0; p.hurt = false; p.super = false; p.spindash = -1; p.transforming = 0; p.speedShoes = 0;
      g.frame = 8;
      // Flame idle: renders back flame BEFORE sonic and front flame AFTER sonic
      blits.length = 0; p.equipShield('flame');
      G.Renderer.prototype.drawPlayer.call(fakeR, fakeCtx, p, null);
      assert(blits.length === 3 && blits[0].startsWith('shield_flame_back') && blits[1].startsWith('sonic_') && blits[2].startsWith('shield_flame_front'),
        'Flame Shield renders 3D back layer behind Sonic and front layer ahead: ' + blits.join(' -> '));
      // Flame dash: renders shield_flame_dash comet
      blits.length = 0; p.flameDashTimer = 16;
      G.Renderer.prototype.drawPlayer.call(fakeR, fakeCtx, p, null);
      assert(blits.some((n) => n.startsWith('shield_flame_dash')), 'Flame Dash renders comet sprite: ' + blits.join(', '));
      // Bubble shell + wave
      blits.length = 0; p.equipShield('bubble');
      G.Renderer.prototype.drawPlayer.call(fakeR, fakeCtx, p, null);
      assert(blits.includes('shield_bubble_shell') && blits.some((n) => /^shield_bubble\d$/.test(n)),
        'Bubble Shield renders glossy shell + rolling wave: ' + blits.join(', '));
      // Lightning back/front orbit
      blits.length = 0; p.equipShield('thunder'); g.frame = 12; // step = 6 -> back layer
      G.Renderer.prototype.drawPlayer.call(fakeR, fakeCtx, p, null);
      assert(blits[0].startsWith('shield_thunder') && blits[1].startsWith('sonic_'),
        'Lightning Shield orbits behind Sonic on rear frames: ' + blits.join(' -> '));
    } finally {
      G.blit = origBlit;
    }
  }
}

console.log('# 34. Authentic Sonic 3 & Knuckles Explosions (Monitors, Badniks, Capsules & Bosses)');
{
  // 1. All 11 authentic Genesis VDP explosion sprites match exact skdisasm dimensions & anchors
  const specs = [
    ['explosion0', 16, 16, 8, 8],
    ['explosion1', 32, 32, 16, 16],
    ['explosion2', 32, 32, 16, 16],
    ['explosion3', 32, 32, 16, 16],
    ['explosion4', 32, 32, 16, 16],
    ['boss_explosion0', 16, 16, 8, 8],
    ['boss_explosion1', 24, 24, 12, 12],
    ['boss_explosion2', 24, 24, 12, 12],
    ['boss_explosion3', 24, 24, 12, 12],
    ['boss_explosion4', 24, 24, 12, 13],
    ['boss_explosion5', 24, 16, 12, 10],
  ];
  const bad = [];
  for (const [nm, w, h, ax, ay] of specs) {
    const sp = G.sprites[nm];
    if (!sp || sp.w !== w || sp.h !== h || sp.ax !== ax || sp.ay !== ay) {
      bad.push(`${nm}(got=${sp ? `${sp.w}x${sp.h}@${sp.ax},${sp.ay}` : 'MISSING'} want=${w}x${h}@${ax},${ay})`);
    }
  }
  assert(bad.length === 0, `all 11 authentic S3K enemy/monitor & boss explosion sprites match exact Genesis VDP dimensions & anchors` + (bad.length ? ' (bad: ' + bad.join(', ') + ')' : ''));

  // 2. Enemy / Monitor Explosion steps through explosion0..4 over exact 36-frame S3K Obj_Explosion timeline (4+8+8+8+8)
  {
    const g = newGame();
    const exp = new G.Objects.Explosion(g, 1500, 1000);
    const frames = [];
    for (let i = 0; i < 36; i++) {
      assert(!exp.dead, `enemy explosion alive at t=${i}`);
      frames.push(exp.spriteName());
      exp.update();
    }
    const uniq = [...new Set(frames)];
    assert(exp.dead && uniq.join(',') === 'explosion0,explosion1,explosion2,explosion3,explosion4' &&
      frames[0] === 'explosion0' && frames[3] === 'explosion0' && frames[4] === 'explosion1' && frames[35] === 'explosion4',
      `enemy/monitor explosion cycles all 5 S3K frames over 36f (4+8+8+8+8): ${uniq.join(' -> ')}`);
  }

  // 3. Boss / Capsule Explosion steps through boss_explosion0..5 over exact 21-frame S3K byte_6914C timeline (2+2+3+4+5+5)
  {
    const g = newGame();
    const bexp = new G.Objects.BossExplosion(g, 1500, 1000);
    const frames = [];
    for (let i = 0; i < 21; i++) {
      assert(!bexp.dead, `boss explosion alive at t=${i}`);
      frames.push(bexp.spriteName());
      bexp.update();
    }
    const uniq = [...new Set(frames)];
    assert(bexp.dead && bexp.kind === 'boss' &&
      uniq.join(',') === 'boss_explosion0,boss_explosion1,boss_explosion2,boss_explosion3,boss_explosion4,boss_explosion5' &&
      frames[0] === 'boss_explosion0' && frames[2] === 'boss_explosion1' && frames[4] === 'boss_explosion2' &&
      frames[7] === 'boss_explosion3' && frames[11] === 'boss_explosion4' && frames[16] === 'boss_explosion5',
      `boss explosion cycles all 6 S3K frames over 21f (2+2+3+4+5+5): ${uniq.join(' -> ')}`);
  }

  // 4. Monitors, Badniks, Egg Capsules, and Bosses spawn the authentic explosion variant
  {
    const g = newGame();
    const mon = new G.Objects.Monitor(g, 1540, 1024, 'ring');
    g.objs.push(mon);
    mon.smash(g.sonic);
    const monExp = g.pending.find((o) => o instanceof G.Objects.Explosion);
    assert(monExp && monExp.kind === 'enemy' && monExp.spriteName() === 'explosion0',
      'smashing a Monitor spawns authentic S3K enemy/monitor Explosion (explosion0..4)');

    g.pending.length = 0;
    const pen = new G.Objects.Penguinator(g, 1580, 1024, { dir: -1 });
    g.objs.push(pen);
    g.killBadnik(pen, g.sonic);
    const badExp = g.pending.find((o) => o instanceof G.Objects.Explosion);
    assert(badExp && badExp.kind === 'enemy' && badExp.spriteName() === 'explosion0',
      'destroying a Badnik spawns authentic S3K enemy/monitor Explosion (explosion0..4)');

    g.pending.length = 0;
    const cap = new G.Objects.Capsule(g, 1620, 1024);
    cap.y = 1024; cap.state = 'idle';
    cap.open();
    const capExp = g.pending.find((o) => o instanceof G.Objects.Explosion);
    assert(capExp && capExp.kind === 'boss' && capExp.spriteName() === 'boss_explosion0',
      'opening an Egg Capsule spawns authentic S3K BossExplosion (boss_explosion0..5)');

    g.pending.length = 0;
    const arena = { x1: 7040, x2: 7360, floorY: 768, ceilY: 548 };
    const boss = new G.Bosses.eggmobile(g, arena);
    boss.state = 'defeated'; boss.t = boss.B.explodeEvery - 1;
    boss.update();
    const bossExp = g.pending.find((o) => o instanceof G.Objects.Explosion);
    assert(bossExp && bossExp.kind === 'boss' && bossExp.spriteName() === 'boss_explosion0',
      'defeating a Boss spawns authentic S3K BossExplosion chain (boss_explosion0..5)');
  }
}

console.log('# 35. Majestic Act Clear Cue & Classic Sonic Scoring System');
{
  // 1. music:clear triggers on levelClear() rather than prematurely in bossDefeated()
  {
    const g = newGame();
    g.bossArena = { x1: 7040, x2: 7360, floorY: 768, ceilY: 548 };
    g.sfxQueue.length = 0;
    g.bossDefeated();
    assert(!g.sfxQueue.includes('music:clear'), 'bossDefeated() does not play music:clear prematurely while capsule falls');
    g.sfxQueue.length = 0;
    g.levelClear();
    assert(g.state === 'results' && g.sfxQueue.includes('music:clear'), 'levelClear() opens results screen and triggers music:clear fanfare');
  }

  // 2. ScorePopup spawns with classic Sonic color styles, rises smoothly, and expires over 42 frames
  {
    const g = newGame();
    g.pending.length = 0;
    g.addScore(100, 1000, 500);
    g.addScore(500, 1020, 500);
    g.addScore(1000, 1040, 500);
    g.addScore(10000, 1060, 500);
    const pops = g.pending.filter((o) => o instanceof G.Objects.ScorePopup);
    assert(pops.length === 4 &&
      pops[0].style === 'chrome' && pops[1].style === 'sonicBlue' &&
      pops[2].style === 'gold' && pops[3].style === 'crimson',
      'ScorePopup maps classic Sonic colors: 100->chrome, 500->sonicBlue, 1000->gold, 10000->crimson');
    const y0 = pops[0].y;
    for (let i = 0; i < 42; i++) pops[0].update();
    assert(pops[0].y < y0 && pops[0].dead, `ScorePopup rises (${y0} -> ${pops[0].y.toFixed(1)}) and expires after 42f`);
  }

  // 3. Crossing 50,000 points awards a classic Sonic 1-UP extra life & triggers HUD score flash
  {
    const g = newGame();
    const livesBefore = g.lives;
    g.score = 49500; g.sfxQueue.length = 0;
    g.addScore(1000);
    assert(g.lives === livesBefore + 1 && g.sfxQueue.includes('1up') && g.scoreFlashT > 0,
      `crossing 50,000 pts grants 1-UP (lives ${livesBefore} -> ${g.lives}), plays 1up, and flashes score HUD`);
  }

  // 4. Fast-tally skip on Jump banks remaining timeBonus + ringBonus cleanly and plays tallydone
  {
    const g = newGame();
    g.time = 60 * 40; // < 45s -> 10,000 time bonus
    g.rings = 25;     // 2,500 ring bonus
    g.levelClear();
    const scoreStart = g.score;
    for (let i = 0; i < 152; i++) g.step();
    assert(!g.results.done && (g.results.timeBonus > 0 || g.results.ringBonus > 0), 'results tally starts after slide-in wait');
    g.sfxQueue.length = 0;
    press(g, { jump: true }); g.step();
    assert(g.results.done && g.results.timeBonus === 0 && g.results.ringBonus === 0 &&
      g.results.total === 12500 && g.score === scoreStart + 12500 && g.sfxQueue.includes('tallydone'),
      `fast-tally skip banks full 12,500 bonus into score (${g.score - scoreStart}) and plays tallydone`);
  }

  // 5. Speedrun dynamic bonus acceleration (500/200 step) & pixel spark bursts on row zero-out and completion
  {
    const g = newGame();
    g.sonic.boarding = false; g.sonic.respawn(7200, 749); g.snapCamera();
    g.time = 60 * 24; // < 30s -> 50,000 speedrun time bonus
    g.rings = 85;     // 8,500 ring bonus
    g.levelClear();
    const scoreStart = g.score;
    for (let i = 0; i < 120; i++) g.step(); // wait slide-in (120f)
    const tbBefore = g.results.timeBonus, rbBefore = g.results.ringBonus;
    g.step(); // first tally tick: should step by 500 (time) and 200 (rings)
    assert(tbBefore - g.results.timeBonus === 500 && rbBefore - g.results.ringBonus === 200 && g.results.ticking,
      `speedrun tally accelerates large bonuses (time step ${tbBefore - g.results.timeBonus}, ring step ${rbBefore - g.results.ringBonus})`);
    let sawRingSparks = false;
    for (let i = 0; i < 300 && !g.results.done; i++) {
      g.step();
      if (g.results.ringZeroed && g.results.sparks.length > 0) sawRingSparks = true;
    }
    assert(g.results.done && g.results.total === 58500 && g.score === scoreStart + 58500 &&
      sawRingSparks && g.results.sparks.length > 0 && g.results.animT > 200,
      `speedrun tally completes cleanly (+58,500) with zero-out/finish sparks (${g.results.sparks.length} active) and monotonic animT=${g.results.animT}`);
  }

  // 6. S3&K x Mania Genesis display fonts exported, HUD shifts clear of sash, and drawResults/drawEndScreen render cleanly
  {
    const styles = ['gold', 'chrome', 'sonicBlue', 'crimson', 'emerald'];
    assert(G.TEXT_STYLES && styles.every((k) => G.TEXT_STYLES[k] && G.TEXT_STYLES[k].rows.length === 7) &&
      G.TALL_DIGITS && G.TALL_DIGITS['0'].length === 10 && G.BOLD_FONT && G.BOLD_FONT.S.length === 8 &&
      typeof G.drawBoldText === 'function' && typeof G.drawTallNumber === 'function',
      'Genesis text palettes (5x7), tall score numerals (7x10), and bold title glyphs (6x8) exported');
    const g = newGame();
    g.time = 60 * 50; g.rings = 15; g.score = 12340;
    const playScoreXs = [], resScoreXs = [];
    const shadedCalls = [], boldCalls = [], tallCalls = [];
    const origShaded = G.drawShadedText, origBold = G.drawBoldText, origTall = G.drawTallNumber, origText = G.drawText, origBlit = G.blit;
    G.drawShadedText = (ctx, text, x, y, style, scale) => {
      const t = String(text);
      shadedCalls.push({ text: t, x, y, style, scale: scale || 1 });
      if (t === 'SCORE') (g.state === 'results' ? resScoreXs : playScoreXs).push(x);
    };
    G.drawBoldText = (ctx, text, x, y, style, opts) => boldCalls.push({ text: String(text), style, opts: opts || {} });
    G.drawTallNumber = (ctx, val, rx, y, style, opts) => tallCalls.push({ val: Number(val), rx, y, style });
    G.drawText = () => {};
    G.blit = () => {};
    const fakeCtx = {
      fillStyle: '', fillRect() {}, beginPath() {}, arc() {}, ellipse() {}, fill() {}, stroke() {},
      moveTo() {}, lineTo() {}, closePath() {}, save() {}, restore() {}, translate() {}, scale() {}, clip() {},
    };
    const fakeR = { game: g };
    try {
      G.Renderer.prototype.drawHUD.call(fakeR, fakeCtx); // play state
      g.levelClear(); g.stateT = 160; g.results.animT = 160; g.results.done = true; g.results.total = 6500; g.frame = 32;
      G.Renderer.prototype.drawResults.call(fakeR, fakeCtx, null);
      G.Renderer.prototype.drawHUD.call(fakeR, fakeCtx); // results state (shifted clear of left sash)
      g.state = 'end'; g.stateT = 80;
      G.Renderer.prototype.drawEndScreen.call(fakeR, fakeCtx);
    } finally {
      G.drawShadedText = origShaded; G.drawBoldText = origBold; G.drawTallNumber = origTall; G.drawText = origText; G.blit = origBlit;
    }
    assert(playScoreXs[0] === 16 && resScoreXs[0] >= 54,
      `drawHUD shifts SCORE clear of left checkered sash during results (play x=${playScoreXs[0]} -> results x=${resScoreXs[0]})`);
    assert(boldCalls.some((c) => c.text === 'SONIC' && c.opts.italic) &&
      boldCalls.some((c) => c.text === 'GOT THROUGH' && c.style === 'gold') &&
      tallCalls.length === 3 && tallCalls[2].style === 'gold' && tallCalls[2].val === 6500 &&
      shadedCalls.some((c) => c.text === 'TIME BONUS') &&
      shadedCalls.some((c) => c.text === 'RING BONUS') &&
      shadedCalls.some((c) => c.text === 'TOTAL' && c.style === 'gold') &&
      shadedCalls.some((c) => c.text === 'FINAL SCORE' && c.style === 'gold'),
      `S3&K x Mania drawResults & drawEndScreen invoke bold headers (${boldCalls.length}), tall numerals (${tallCalls.length}), and shaded labels (${shadedCalls.length})`);
  }
}

console.log('# 36. Authentic Sonic 3 Star Post Checkpoints & Bonus Stage Star Halos');
{
  // 1. All 14 authentic S3K Star Post & Bonus Halo star sprites match exact Genesis VDP dimensions & anchors
  const specs = [
    ['checkpoint_off', 16, 64, 8, 64],
    ['checkpoint_on', 16, 64, 8, 64],
    ['checkpoint_headless', 16, 48, 8, 48],
    ['checkpoint_ball', 16, 16, 8, 8],
    ['checkpoint_ball_lit', 16, 16, 8, 8],
    ['starpost_star_white0', 16, 16, 7, 7],
    ['starpost_star_white1', 8, 8, 3, 3],
    ['starpost_star_white2', 8, 8, 3, 3],
    ['starpost_star_red0', 16, 16, 7, 7],
    ['starpost_star_red1', 8, 8, 3, 3],
    ['starpost_star_red2', 8, 8, 3, 3],
    ['starpost_star_blue0', 16, 16, 7, 7],
    ['starpost_star_blue1', 8, 8, 3, 3],
    ['starpost_star_blue2', 8, 8, 3, 3],
  ];
  const bad = [];
  for (const [nm, w, h, ax, ay] of specs) {
    const sp = G.sprites[nm];
    if (!sp || sp.w !== w || sp.h !== h || sp.ax !== ax || sp.ay !== ay) {
      bad.push(`${nm}(got=${sp ? `${sp.w}x${sp.h}@${sp.ax},${sp.ay}` : 'MISSING'} want=${w}x${h}@${ax},${ay})`);
    }
  }
  assert(bad.length === 0 && !G.sprites.checkpoint_spin0,
    'all 14 authentic S3K Star Post & Halo sprites match VDP dimensions & anchors and old procedural checkpoint_spin0 is removed' +
    (bad.length ? ' (bad: ' + bad.join(', ') + ')' : ''));

  // 2. Authentic S3K Star Post spin (32f, 2 full orbits around y-44) & red/gold 4-frame flash; <20 rings spawns no halo
  {
    const g = newGame();
    g.titleCardT = 0;
    const cp = new G.Objects.Checkpoint(g, 1600, 1024, { id: 99 });
    g.objs.push(cp);
    g.rings = 19;
    assert(cp.spriteName() === 'checkpoint_off', 'unactivated Star Post renders authentic red-orb checkpoint_off');
    g.sonic.respawn(1585, 1024 - 19); g.sonic.boarding = false; g.snapCamera();
    run(g, 20, () => ({ right: true }));
    assert(cp.on && cp.spinning && cp.spriteName() === 'checkpoint_headless',
      `passing Star Post triggers 32f spin over checkpoint_headless (spinT=${cp.spinT})`);
    const bp = cp.ballPos();
    const dist = Math.hypot(bp.x - cp.x, bp.y - (cp.y - 44));
    assert(Math.abs(dist - 12) < 0.01, `detached orb orbits at exact 12px S3K radius around (x, y-44): r=${dist.toFixed(2)}`);
    assert(!cp.halo && !g.objs.some((o) => o instanceof G.Objects.StarPostHalo),
      'passing Star Post with 19 rings (< 20) spawns NO bonus halo');
    // Finish the 32-frame spin and verify alternating checkpoint_off <-> checkpoint_on flash every 4 frames
    run(g, 40, () => ({}));
    assert(!cp.spinning, 'Star Post finishes spin cleanly after 32 frames');
    const flashSeq = [];
    for (let f = 0; f < 12; f++) { cp.update(); flashSeq.push(cp.spriteName()); }
    assert(flashSeq.includes('checkpoint_on') && flashSeq.includes('checkpoint_off'),
      `activated Star Post flashes red/gold every 4 frames (${[...new Set(flashSeq)].join(' <-> ')})`);
  }

  // 3. Ring-band mapping for all 3 distinct bonus halos (pure white, alternating white & red, blue)
  {
    const H = G.Objects.StarPostHalo;
    assert(H.bonusTypeForRings(0) === null && H.bonusTypeForRings(19) === null,
      'StarPostHalo.bonusTypeForRings returns null below 20 rings');
    const checks = [
      [20, 'white'], [34, 'white'],
      [35, 'red_white'], [49, 'red_white'],
      [50, 'blue'], [64, 'blue'],
      [65, 'white'], [80, 'red_white'], [95, 'blue'],
    ];
    assert(checks.every(([r, want]) => H.bonusTypeForRings(r) === want),
      'ring bands cycle every 15 rings: 20-34 white, 35-49 red_white, 50-64 blue (repeating every 45 rings)');

    // Verify star color composition for each of the 3 halo styles
    const g = newGame();
    const hWhite = new H(g, 1600, 952, 'white');
    const hRedWhite = new H(g, 1600, 952, 'red_white');
    const hBlue = new H(g, 1600, 952, 'blue');
    const wCols = hWhite.starPositions().map((s) => s.color);
    const rwCols = hRedWhite.starPositions().map((s) => s.color);
    const bCols = hBlue.starPositions().map((s) => s.color);
    assert(wCols.every((c) => c === 'white'), `pure white halo renders 4 white stars (${wCols.join(',')})`);
    assert(rwCols.join(',') === 'white,red,white,red',
      `alternating white & red halo renders white,red,white,red (${rwCols.join(',')})`);
    assert(bCols.every((c) => c === 'blue'), `blue halo renders 4 blue stars (${bCols.join(',')})`);
  }

  // 4. Passing with 20 / 35 / 50 rings spawns matching halo; jumping in awards +20 placeholder rings, 1-UP at 100, and bonus_halo SFX
  {
    for (const [startRings, wantType] of [[20, 'white'], [35, 'red_white'], [50, 'blue']]) {
      const g = newGame();
      g.titleCardT = 0;
      for (const o of g.objs) if (o instanceof G.Objects.Penguinator || o instanceof G.Objects.Ring) o.destroy();
      const cp = new G.Objects.Checkpoint(g, 1600, 1024, { id: 77 });
      g.objs.push(cp);
      g.rings = startRings;
      g.sonic.respawn(1588, 1024 - 19); g.sonic.boarding = false; g.snapCamera();
      run(g, 20, () => ({ right: true }));
      const halo = g.objs.find((o) => o instanceof G.Objects.StarPostHalo && !o.dead);
      assert(halo && halo.bonusType === wantType && halo.x === cp.x && halo.y === cp.y - 78,
        `passing Star Post with ${startRings} rings spawns '${wantType}' StarPostHalo above post`);

      // Wait until halo opens (32f), verify CPU Tails overlapping halo does NOT steal it
      run(g, 35, () => ({}));
      assert(halo.isEnterable(), `'${wantType}' halo is enterable after expansion`);
      g.tails.x = halo.x; g.tails.y = halo.y;
      g.step();
      assert(!halo.entered && g.rings === startRings, `CPU Tails does not trigger Sonic's '${wantType}' bonus halo`);

      // Now jump Sonic into the halo -> placeholder awards +20 rings, records lastBonusHalo, emits bonus_halo SFX, consumes halo
      g.sfxQueue.length = 0;
      g.sonic.respawn(halo.x, halo.y); g.sonic.boarding = false; g.snapCamera();
      g.step();
      assert(halo.entered && halo.dead && g.rings === startRings + 20 &&
        g.lastBonusHalo && g.lastBonusHalo.type === wantType && g.lastBonusHalo.ringsAwarded === 20 &&
        g.sfxQueue.includes('bonus_halo') && g.objs.some((o) => o instanceof G.Objects.BonusPopup),
        `entering '${wantType}' halo grants +20 placeholder rings (${startRings} -> ${g.rings}), bonus_halo SFX & BonusPopup`);
    }

    // Crossing 100 rings via placeholder +20 bonus grants an extra life
    const gLife = newGame();
    gLife.titleCardT = 0;
    gLife.rings = 85;
    const livesBefore = gLife.lives;
    const h = new G.Objects.StarPostHalo(gLife, 1600, 952, 'red_white');
    h.timer = 40;
    gLife.objs.push(h);
    gLife.sonic.respawn(1600, 952); gLife.sonic.boarding = false; gLife.snapCamera();
    gLife.step();
    assert(gLife.rings === 105 && gLife.lives === livesBefore + 1,
      `placeholder +20 ring halo crossing 100 rings awards 1-UP (rings=${gLife.rings}, lives=${livesBefore}->${gLife.lives})`);

    // Unentered halo expires cleanly after its lifetime
    const gExp = newGame();
    const hExp = new G.Objects.StarPostHalo(gExp, 1600, 952, 'blue');
    for (let i = 0; i < 465; i++) hExp.update();
    assert(hExp.dead && !hExp.entered, 'unentered StarPostHalo shrinks and expires cleanly');
  }

  // 5. audio.js defines the bonus_halo SFX case
  const audioSrc = fs.readFileSync(path.join(__dirname, '..', 'js', 'audio.js'), 'utf8');
  assert(/case\s+['"]bonus_halo['"]/.test(audioSrc), 'audio.js includes bonus_halo SFX case');
}

console.log('# 37. North Pole Zone (Act 1 & Act 2): Holiday Props, 4 Badniks, Egg-Santa Bosses & Sprites');
{
  // 1. Metadata, theme isolation & sprite registration (incl. boss _flash variants)
  const np1 = G.buildNorthPoleLevel();
  const np2 = G.buildNorthPoleAct2Level();
  assert(np1.id === 'northpole' && np1.name === 'NORTH POLE ZONE' && np1.act === 1 && np1.theme === 'xmas' && !np1.night && !np1.darkMechanic && np1.music === 'northpole' && np1.bossMusic === 'northpole_boss',
    `North Pole Act 1 metadata & isolation OK (theme=${np1.theme}, night=${np1.night}, dark=${np1.darkMechanic})`);
  assert(np2.id === 'northpole2' && np2.name === 'NORTH POLE ZONE' && np2.act === 2 && np2.theme === 'xmas' && np2.night === true && !np2.darkMechanic && np2.caveMouthX === 2200 && np2.music === 'northpole2' && np2.bossMusic === 'northpole_boss2',
    `North Pole Act 2 metadata & isolation OK (theme=${np2.theme}, night=${np2.night}, caveMouthX=${np2.caveMouthX})`);

  // Verify all key North Pole sprites & boss _flash variants registered cleanly
  const reqSprites = [
    'gingerbread_house0', 'gingerbread_house1', 'holiday_tree0', 'holiday_tree1',
    'snowman0', 'santa_npc0', 'elf_npc0', 'santa_sky_sleigh',
    'candy_bumper0', 'candy_bumper1', 'gift_red', 'gift_green', 'gift_gold',
    'wafer_tile', 'wafer_tile_crack', 'conveyor_belt0',
    'elfbot_walk0', 'ornament_bomb0', 'reindeerbot_walk0', 'reindeerbot_alert', 'reindeerbot_charge0',
    'nutcracker_idle', 'peppermint_shot0', 'snowglobebot_0', 'jingle_orb0',
    'egg_santa_hat', 'egg_santa_hat_flash', 'egg_santa_beard', 'egg_santa_beard_flash',
    'wrecker_hull', 'wrecker_hull_flash', 'giant_bauble0', 'boss_gift_safe', 'candy_boomerang0',
    'egg_sleigh_hull', 'egg_sleigh_hull_flash', 'mecha_rudolph0', 'mecha_rudolph_flash',
    'frost_spark0', 'chimney_warn0', 'chimney_beam0',
  ];
  const missingSprites = reqSprites.filter((n) => !G.sprites[n]);
  assert(missingSprites.length === 0, 'all North Pole holiday, badnik & boss _flash sprites registered' + (missingSprites.length ? ' (missing: ' + missingSprites.join(', ') + ')' : ''));

  // 2. Interactive holiday objects (CandyCaneBumper, GiftBox, SantaCameo, ConveyorBelt, CrumbleGingerbread)
  {
    const g = new G.Game({ headless: true, skipTitle: true, level: 4 });
    g.restart(); g.titleCardT = 0;
    assert(g.objs.some((o) => o instanceof G.Objects.GingerbreadHouse) &&
           g.objs.some((o) => o instanceof G.Objects.HolidayTree) &&
           g.objs.some((o) => o instanceof G.Objects.StringLights) &&
           g.objs.some((o) => o instanceof G.Objects.SantaCameo),
      'North Pole Act 1 populates GingerbreadHouse, HolidayTree, StringLights, and SantaCameo');

    // GiftBox smash grants +5 rings, +100 score, and giftpop SFX
    const gb = new G.Objects.GiftBox(g, 1480, 960, { color: 'red', reward: 'rings' });
    g.objs.push(gb);
    const r0 = g.rings, s0 = g.score;
    g.sfxQueue.length = 0;
    g.sonic.respawn(1480, 948); g.sonic.setBall(true); g.sonic.rolling = true; g.snapCamera();
    gb.update();
    assert(gb.opened && gb.dead && g.rings === r0 + 5 && g.score >= s0 + 100 && g.sfxQueue.includes('giftpop'),
      `GiftBox smash awards +5 rings, +100 score & giftpop SFX (rings ${r0}->${g.rings})`);

    // CandyCaneBumper bounces Sonic & emits bumper SFX
    const bmp = new G.Objects.CandyCaneBumper(g, 1600, 930);
    g.objs.push(bmp);
    g.sfxQueue.length = 0;
    g.sonic.respawn(1592, 928); g.sonic.setBall(false); g.snapCamera();
    bmp.update();
    assert(bmp.hitT > 0 && Math.hypot(g.sonic.xsp, g.sonic.ysp) >= 6 && g.sfxQueue.includes('bumper'),
      'CandyCaneBumper radially bounces Sonic and emits bumper SFX');

    // SantaCameo cheers Sonic with jingle SFX
    const santa = new G.Objects.SantaCameo(g, 1700, 960, { who: 'santa' });
    g.objs.push(santa);
    g.sfxQueue.length = 0;
    g.sonic.respawn(1705, 942); g.snapCamera();
    santa.update();
    assert(santa.cheered && g.sfxQueue.includes('jingle'), 'SantaCameo cheers Sonic with jingle SFX');

    // ConveyorBelt pushes grounded Sonic & CrumbleGingerbread shatters + reforms in Act 2
    const g2 = new G.Game({ headless: true, skipTitle: true, level: 5 });
    g2.restart(); g2.titleCardT = 0;
    const conv = g2.objs.find((o) => o instanceof G.Objects.ConveyorBelt);
    const wafer = g2.objs.find((o) => o instanceof G.Objects.CrumbleGingerbread);
    assert(!!conv && !!wafer, 'North Pole Act 2 spawns ConveyorBelt & CrumbleGingerbread');
    if (conv) {
      g2.sonic.respawn(conv.x + 20, conv.y - 19);
      g2.sonic.grounded = true; g2.sonic.groundObj = conv;
      const xBefore = g2.sonic.x;
      conv.update();
      assert(g2.sonic.x > xBefore, `ConveyorBelt moves grounded Sonic (${xBefore.toFixed(1)} -> ${g2.sonic.x.toFixed(1)})`);
    }
    if (wafer) {
      wafer.onLand();
      for (let f = 0; f < 30; f++) wafer.update();
      assert(wafer.state === 'broken' && wafer.dyn && !wafer.dyn.active, 'CrumbleGingerbread shatters after shaking');
      for (let f = 0; f < 185; f++) wafer.update();
      assert(wafer.state === 'idle' && wafer.dyn && wafer.dyn.active, 'CrumbleGingerbread reforms cleanly after 180f');
    }
  }

  // 3. All 4 Christmas Badniks update cleanly and drop freed friends on defeat
  {
    const g = new G.Game({ headless: true, skipTitle: true, level: 4 });
    g.restart(); g.titleCardT = 0;
    for (const type of ['elfbot', 'reindeerbot', 'nutcracker', 'snowglobebot']) {
      const Cls = G.Badniks[type];
      assert(typeof Cls === 'function', `G.Badniks.${type} registered`);
      const by = type === 'snowglobebot' ? 890 : 960;
      const bot = new Cls(g, 1600, by, { dir: -1 });
      g.objs.push(bot);
      g.sonic.respawn(1460, 941); g.sonic.setBall(false); g.sonic.rolling = false; g.sonic.hurt = false; g.snapCamera();
      for (let f = 0; f < 40; f++) bot.update();
      assert(!bot.dead && isFinite(bot.x) && isFinite(bot.y), `${type} steps 40f cleanly (state=${bot.state})`);
      const sc0 = g.score;
      const fr0 = g.pending.filter((o) => o instanceof G.Friend).length;
      g.sonic.x = bot.x; g.sonic.y = bot.cy; g.sonic.setBall(true); g.sonic.rolling = true; g.sonic.grounded = true;
      bot.update();
      const fr1 = g.pending.filter((o) => o instanceof G.Friend).length;
      assert(bot.dead && g.score > sc0 && fr1 > fr0, `${type} destroyed by rolling Sonic (+score & freed friend)`);
    }
  }

  // 4. Act 1 End-to-End Boss Fight (egg_nutcracker) -> Capsule -> Act 2 Transition
  {
    const g = new G.Game({ headless: true, skipTitle: true, level: 4 });
    g.restart(); g.titleCardT = 0;
    const bt = g.level.spawns.find((s) => s.type === 'bosstrigger');
    g.sonic.respawn(bt.x1 + 56, bt.floorY - 20); g.snapCamera();
    run(g, 90, () => ({}));
    assert(g.boss instanceof G.Objects.EggToyWrecker && g.boss.hp === 8,
      `Act 1 Boss EggToyWrecker spawned with 8 HP (hp=${g.boss && g.boss.hp})`);
    const bot = makeBot();
    let sawPhase2 = false, minHp = 8, cleared = false;
    g.rings = 20;
    for (let f = 0; f < 9000; f++) {
      press(g, bot(f, g)); g.step();
      if (g.sonic.hurt) g.rings = Math.max(g.rings, 10);
      if (g.boss) {
        minHp = Math.min(minHp, g.boss.hp);
        if (g.boss.phase === 2) sawPhase2 = true;
      }
      if (g.state === 'results' && g.results && g.results.done) { cleared = true; break; }
    }
    assert(minHp === 0 && sawPhase2 && cleared,
      `EggToyWrecker Phase 1->2 defeated, Capsule smashed & Act 1 results cleared (minHp=${minHp}, phase2=${sawPhase2})`);
    // Press Enter from results -> transitions cleanly into North Pole Act 2!
    advanceResults(g);
    assert(g.level.id === 'northpole2' && g.level.act === 2,
      `Act 1 results advance directly into North Pole Act 2 (${g.level.id} act=${g.level.act})`);
  }

  // 5. Act 2 End-to-End 3-Phase Boss Fight (egg_sleigh) -> Capsule -> Campaign Clear
  {
    const g = new G.Game({ headless: true, skipTitle: true, level: 5 });
    g.restart(); g.titleCardT = 0;
    const bt = g.level.spawns.find((s) => s.type === 'bosstrigger');
    g.sonic.respawn(bt.x1 + 56, bt.floorY - 20); g.snapCamera();
    run(g, 90, () => ({}));
    assert(g.boss instanceof G.Objects.EggSantaSleigh && g.boss.hp === 10,
      `Act 2 Boss EggSantaSleigh spawned with 10 HP (hp=${g.boss && g.boss.hp})`);
    const bot = makeBot();
    let sawP2 = false, sawP3 = false, minHp = 10, cleared = false;
    g.rings = 20;
    for (let f = 0; f < 12000; f++) {
      press(g, bot(f, g)); g.step();
      if (g.sonic.hurt) g.rings = Math.max(g.rings, 10);
      if (g.boss) {
        minHp = Math.min(minHp, g.boss.hp);
        if (g.boss.phase === 2) sawP2 = true;
        if (g.boss.phase === 3) sawP3 = true;
      }
      if (g.state === 'results' && g.results && g.results.done) { cleared = true; break; }
    }
    assert(minHp === 0 && sawP2 && sawP3 && cleared,
      `EggSantaSleigh 3-phase finale defeated, Capsule smashed & Act 2 cleared (minHp=${minHp}, p2=${sawP2}, p3=${sawP3})`);
    advanceResults(g);
    assert(g.state === 'end', `pressing Enter after North Pole Act 2 results finishes 6-act campaign (state='${g.state}')`);
  }
}

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
