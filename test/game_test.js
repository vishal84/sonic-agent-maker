#!/usr/bin/env node
// Headless full-game simulation: boots the real Game class (no DOM), drives Sonic with a simple
// bot through the whole act and asserts the gameplay systems work end to end:
// rings, badniks, monitors, springs, checkpoints, Tails AI/respawn, boss fight, capsule, results.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core', 'characters/registry', 'characters/sonic', 'characters/tails', 'characters/robotnik', 'terrain', 'player', 'level', 'objects', 'badniks/base', 'bosses/base', 'game']) {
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
      if (cap) { const dx = cap.x - s.x; right = dx > 4; left = dx < -4; if (Math.abs(dx) < 30 && s.grounded && cap.state === 'idle') jump = true; }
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
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'sprites.js'), 'utf8'), { filename: 'sprites.js' });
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

  // (A) Single jump height baseline vs Double jump + Jump Shield (without power-up shield)
  place(); g.rings = 10; s.shield = null;
  let singleMinY = Infinity;
  run(g, 60, (i) => { singleMinY = Math.min(singleMinY, s.y); return { jump: i < 12 }; });
  const singleJumpHeight = flat.y - singleMinY;

  place(); g.rings = 10; s.shield = null;
  let doubleMinY = Infinity, sawJumpShield = false;
  const djSprites = new Set();
  run(g, 90, (i, gg) => {
    doubleMinY = Math.min(doubleMinY, s.y);
    if (s.hasJumpShield) { sawJumpShield = true; djSprites.add(G.spriteName(s, gg.frame)); }
    return { jump: i < 12 || (i >= 18 && i < 26) };
  });
  const doubleJumpHeight = flat.y - doubleMinY;
  assert(sawJumpShield && s.doubleJumped === false && doubleJumpHeight > singleJumpHeight + 18,
    `double jump without power-up shield boosts height (${singleJumpHeight.toFixed(0)}px -> ${doubleJumpHeight.toFixed(0)}px) and activates Jump Shield`);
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

console.log('# 9. Sound events emitted');
assert(['ring', 'jump', 'badnik', 'checkpoint', 'spring', 'monitor', 'bosshit', 'music:boss', 'shatter', 'transform'].every((s) => sfxSeen.has(s)), 'sfx seen: ' + [...sfxSeen].sort().join(','));

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
