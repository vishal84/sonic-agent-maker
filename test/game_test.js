#!/usr/bin/env node
// Headless full-game simulation: boots the real Game class (no DOM), drives Sonic with a simple
// bot through the whole act and asserts the gameplay systems work end to end:
// rings, badniks, monitors, springs, checkpoints, Tails AI/respawn, boss fight, capsule, results.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core', 'terrain', 'player', 'level', 'objects', 'tails', 'game']) {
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
  const base = ['sonic_idle', 'sonic_walk7', 'sonic_run3', 'sonic_roll4', 'sonic_spindash5', 'sonic_skid3', 'sonic_push3', 'sonic_spring3', 'sonic_balance2', 'sonic_impatient1', 'sonic_victory3', 'sonic_transform4', 'sonic_hurt', 'sonic_dead', 'sonic_board0', 'sonic_board2', 'sonic_boardjump'];
  const need = base.slice();
  for (let v = 0; v < 3; v++) for (const n of base) if (!/transform|dead/.test(n)) need.push('super' + v + '_' + n.slice(6));
  const tailsNeed = ['tails_idle', 'tails_idle_blink', 'tails_idle_wag4', 'tails_lookup', 'tails_crouch', 'tails_walk7', 'tails_run3', 'tails_roll3', 'tails_spindash2', 'tails_fly3', 'tails_skid1', 'tails_push3', 'tails_spring1', 'tails_hurt', 'tails_dead'];
  const missing = need.concat(tailsNeed).filter((n) => !G.sprites[n]);
  assert(missing.length === 0, `all ${need.length + tailsNeed.length} Sonic / Super Sonic / Tails Genesis frames generated` + (missing.length ? ' (missing: ' + missing.join(',') + ')' : ''));
  assert(G.sprites.sonic_idle.w === 29 && G.sprites.sonic_idle.h === 39 && G.sprites.tails_idle.w === 33 && G.sprites.tails_idle.h === 31, 'authentic Genesis Sonic (29x39) and Tails (33x31) idle dimensions verified');
}

console.log('# 9. Sound events emitted');
assert(['ring', 'jump', 'badnik', 'checkpoint', 'spring', 'monitor', 'bosshit', 'music:boss', 'shatter', 'transform'].every((s) => sfxSeen.has(s)), 'sfx seen: ' + [...sfxSeen].sort().join(','));

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
