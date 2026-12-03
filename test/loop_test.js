#!/usr/bin/env node
// Headless physics tests: proves Sonic can run through both loops, falls out safely when too
// slow (never stuck), and can always leave a loop in either direction from any layer state.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['core', 'characters/registry', 'characters/sonic', 'characters/robotnik', 'terrain', 'player', 'levels/registry', 'levels/ice-cap', 'levels/lava-reef', 'levels/north-pole', 'objects/base', 'objects/ice-cap', 'objects/lava-reef', 'objects/north-pole', 'friends/base', 'friends/flicky', 'friends/seal', 'friends/pocky', 'friends/ricky', 'friends/picky', 'friends/cucky', 'friends/pecky', 'friends/tocky', 'friends/emberfox', 'badniks/base', 'badniks/ice-cap', 'badniks/lava-reef', 'badniks/north-pole', 'bosses/base', 'bosses/ice-cap', 'bosses/lava-reef', 'bosses/north-pole']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'), { filename: f + '.js' });
}
const G = globalThis.S3;
const DEG = Math.PI / 180;
const level = G.buildIceCapLevel();
const game = { rings: 10, scatterRings() {} };
let failures = 0, passes = 0;
function assert(cond, msg) { if (cond) { passes++; console.log('  ok   - ' + msg); } else { failures++; console.log('  FAIL - ' + msg); } }
function sonic(x, y, layer) { const p = new G.Player(level, x, y, 'sonic'); p.layer = layer || 1; return p; }
function hold(p, keys) { Object.assign(p.input, { left: false, right: false, up: false, down: false, jump: false }, keys || {}); }
function run(p, frames, keys, onFrame) {
  for (let i = 0; i < frames; i++) {
    hold(p, typeof keys === 'function' ? keys(i, p) : keys);
    p.update(game);
    if (!isFinite(p.x) || !isFinite(p.y)) throw new Error('non-finite position at frame ' + i);
    if (onFrame && onFrame(i, p) === true) return i;
  }
  return frames;
}
const inLoop = (p, L) => Math.abs(p.x - L.cx) < L.R + 24 && p.y > L.cy - L.R - 40 && p.y < L.cy + L.r + 8;
function traverseStats(p, L, frames, keys) {
  const seen = { right: false, top: false, left: false }; let fell = false, minSpeed = Infinity;
  run(p, frames, keys, (i, q) => {
    if (q.grounded && inLoop(q, L)) {
      const d = q.angle / DEG;
      if (d > 75 && d < 105) seen.right = true;
      if (d > 165 && d < 195) seen.top = true;
      if (d > 255 && d < 285) seen.left = true;
      if (Math.abs(q.gsp) < minSpeed) minSpeed = Math.abs(q.gsp);
    }
    if (!q.grounded && inLoop(q, L) && q.y < L.cy + 20) fell = true;
  });
  return { seen, fell, minSpeed };
}

const L1 = level.loop1, L2 = level.loop2;
console.log('Loop 1 @', L1, '\nLoop 2 @', L2);

console.log('\n# 1. Fast run from the cave entry: downhill run-up -> loop 1 -> exit right');
{
  const p = sonic(2500, 1024 - 19);
  const st = traverseStats(p, L1, 420, { right: true });
  assert(st.seen.right && st.seen.top && st.seen.left, 'ran the full circle (wall/ceiling/wall seen) min gsp=' + st.minSpeed.toFixed(2));
  assert(!st.fell, 'never fell off inside the loop');
  assert(p.x > L1.cx + L1.R + 40, 'exited the loop on the right (x=' + p.x.toFixed(1) + ')');
  assert(p.grounded && p.angle < 1 * DEG, 'back on flat ground after the loop');
  assert(p.layer === 1, 'collision layer reset to A after the right swapper');
}

console.log('\n# 2. Too slow (gsp 4.5 at the loop foot): climbs past 45°, falls back inside, lands, walks out LEFT');
{
  const p = sonic(3240, 1152 - 19); p.grounded = true; p.gsp = 4.5;
  let fell = false;
  run(p, 240, { right: true }, (i, q) => { if (!q.grounded && inLoop(q, L1)) { fell = true; } });
  assert(fell, 'detached from the wall when speed dropped below 2.5');
  run(p, 120, {});
  assert(p.grounded, 'landed back on the loop floor (y=' + p.y.toFixed(1) + ')');
  run(p, 300, { left: true });
  assert(p.x < L1.cx - L1.R - 24, 'walked out of the loop to the left (x=' + p.x.toFixed(1) + ')');
}

console.log('\n# 3. Too slow, then retry RIGHT: not stuck (keeps re-attempting without freezing)');
{
  const p = sonic(3240, 1152 - 19); p.grounded = true; p.gsp = 4.5;
  let stuck = 0, lastX = p.x, still = 0, attempts = 0, wasAir = false;
  run(p, 900, { right: true }, (i, q) => {
    if (!inLoop(q, L1)) return true;
    if (Math.abs(q.x - lastX) < 0.05) still++; else still = 0;
    lastX = q.x; if (still > 120) stuck++;
    if (!q.grounded) wasAir = true; else if (wasAir) { wasAir = false; attempts++; }
  });
  assert(stuck === 0, 'never frozen in place for >2s while holding right (re-attempted ' + attempts + 'x)');
  const p2 = sonic(3240, 1152 - 19); p2.grounded = true; p2.gsp = 4.5;
  run(p2, 200, { right: true });
  // spindash out: wait until he has come to rest, then crouch + mash jump, then release
  run(p2, 400, {}, (i, q) => q.grounded && Math.abs(q.gsp) < 0.01);
  p2.facing = 1;
  const frames = run(p2, 400, (i) => (i < 40 ? { down: true, jump: (i % 6) < 3 } : { right: true }), (i, q) => q.x > L1.cx + L1.R + 40);
  assert(frames < 400, 'spindash from the loop floor clears the loop (frame ' + frames + ')');
}

console.log('\n# 4. Layer B on the loop floor (fell after the top): walking right passes through the A-half');
{
  const p = sonic(L1.cx - 40, 1152 - 19, 2); p.grounded = true;
  run(p, 300, { right: true });
  assert(p.x > L1.cx + L1.R + 40, 'exited right from layer B (x=' + p.x.toFixed(1) + ')');
  assert(p.layer === 1, 'layer reset to A past the right swapper');
  const q = sonic(L1.cx + 40, 1152 - 19, 2); q.grounded = true;
  run(q, 400, { left: true });
  assert(inLoop(q, L1) && q.grounded, 'from layer B with no speed, LEFT is the solid half: he slides back (still inside, x=' + q.x.toFixed(1) + ')');
  run(q, 300, { right: true });
  assert(q.x > L1.cx + L1.R + 40, '...and RIGHT walks him straight out (x=' + q.x.toFixed(1) + ')');
}

console.log('\n# 5. Reverse traversal (enter loop 1 from the right at speed)');
{
  const p = sonic(3650, 1152 - 19); p.grounded = true; p.gsp = -9; p.facing = -1;
  const st = traverseStats(p, L1, 300, { left: true });
  assert(st.seen.left && st.seen.top && st.seen.right, 'full circle counter-direction');
  assert(p.x < L1.cx - L1.R - 40, 'exited on the left (x=' + p.x.toFixed(1) + ')');
}

console.log('\n# 6. Loop 2 from the upper-path drop (run-up slope at 4900..5156)');
{
  const p = sonic(4550, 1152 - 19);
  const st = traverseStats(p, L2, 600, { right: true });
  assert(st.seen.right && st.seen.top && st.seen.left, 'ran the full circle of loop 2 (min gsp=' + st.minSpeed.toFixed(2) + ')');
  assert(p.x > L2.cx + L2.R + 40, 'exited loop 2 on the right (x=' + p.x.toFixed(1) + ')');
}

console.log('\n# 7. Speed sweep: for entry speeds 2..14 (both directions) Sonic is never stuck in loop 1');
{
  let bad = 0;
  const near = (q) => Math.abs(q.x - L1.cx) < L1.R + 60;
  for (let v = 2; v <= 14; v += 0.5) {
    for (const dir of [1, -1]) {
      const p = sonic(dir === 1 ? 3060 : 3440, 1152 - 19); p.grounded = true; p.gsp = v * dir; p.facing = dir;
      let lastX = p.x, still = 0, maxStill = 0, exited = false;
      // phase 1: hold the entry direction; stop as soon as he leaves the loop region
      run(p, 600, dir === 1 ? { right: true } : { left: true }, (i, q) => {
        if (near(q) && q.grounded && Math.abs(q.x - lastX) < 0.05) still++; else still = 0;
        lastX = q.x; maxStill = Math.max(maxStill, still);
        if (!near(q)) { exited = true; return true; }
      });
      // phase 2: if still inside, reverse out — must leave within 300 frames
      if (!exited) run(p, 300, dir === 1 ? { left: true } : { right: true }, (i, q) => { if (!near(q)) { exited = true; return true; } });
      if (!exited || maxStill > 90) { bad++; console.log('    speed ' + v * dir + ': exited=' + exited + ' maxStill=' + maxStill + ' x=' + p.x.toFixed(1) + ' y=' + p.y.toFixed(1) + ' layer=' + p.layer); }
    }
  }
  assert(bad === 0, 'all entry speeds leave the loop cleanly (' + bad + ' problems)');
}

console.log('\n# 8. Whole-level smoke run (6000 frames, naive bot) — no exceptions / NaN');
{
  const p = sonic(level.start.x, level.start.y); p.boarding = true;
  let maxX = 0, lastX = 0, stillFrames = 0;
  run(p, 6000, (i, q) => {
    if (q.x > 1700 && q.boarding) q.endBoarding();
    const blocked = stillFrames > 50;
    return { right: !blocked || i % 90 > 30, down: blocked && i % 90 < 20, jump: (blocked && i % 90 < 20 && i % 4 < 2) || (!blocked && i % 180 === 0) };
  }, (i, q) => { if (Math.abs(q.x - lastX) < 0.1) stillFrames++; else stillFrames = 0; lastX = q.x; maxX = Math.max(maxX, q.x); if (q.dead) q.respawn(2000, 1000); });
  assert(maxX > 3400, 'bot progressed past loop 1 (maxX=' + maxX.toFixed(0) + ')');
}

// ---------------------------------------------------------------------------
// Lava Reef Zone Act 1 loops (Loop 1 @ 2950,1056 r=96; Loop 2 @ 5600,1168 r=112)
// ---------------------------------------------------------------------------
const lavaLevel = G.buildLavaReefLevel();
const LL1 = lavaLevel.loop1, LL2 = lavaLevel.loop2;
function lavaSonic(x, y, layer) { const p = new G.Player(lavaLevel, x, y, 'sonic'); p.layer = layer || 1; return p; }
console.log('\nLava Reef Loop 1 @', LL1, '\nLava Reef Loop 2 @', LL2);

console.log('\n# 9. Lava Reef Loop 1: natural downhill run-up -> full 360 -> exit right');
{
  const p = lavaSonic(2300, 1024 - 19);
  const st = traverseStats(p, LL1, 480, { right: true });
  assert(st.seen.right && st.seen.top && st.seen.left, 'Lava Reef Loop 1 full circle (min gsp=' + st.minSpeed.toFixed(2) + ')');
  assert(!st.fell, 'never fell off inside Lava Reef Loop 1');
  assert(p.x > LL1.cx + LL1.R + 40, 'exited Lava Reef Loop 1 on the right (x=' + p.x.toFixed(1) + ')');
  assert(p.grounded && p.angle < 1 * DEG && p.layer === 1, 'back on flat basalt floor on Layer A after Loop 1');
}

console.log('\n# 10. Lava Reef Loop 2: natural downhill run-up -> full 360 -> exit right');
{
  const p = lavaSonic(4900, 1152 - 19);
  const st = traverseStats(p, LL2, 540, { right: true });
  assert(st.seen.right && st.seen.top && st.seen.left, 'Lava Reef Loop 2 full circle (min gsp=' + st.minSpeed.toFixed(2) + ')');
  assert(!st.fell, 'never fell off inside Lava Reef Loop 2');
  assert(p.x > LL2.cx + LL2.R + 40, 'exited Lava Reef Loop 2 on the right (x=' + p.x.toFixed(1) + ')');
  assert(p.grounded && p.angle < 1 * DEG && p.layer === 1, 'back on flat basalt floor on Layer A after Loop 2');
}

console.log('\n# 11. Lava Reef Loop 1 & Loop 2 bidirectional speed sweep (2..14 px/f, never stuck)');
{
  for (const [label, L, floorY, dxIn] of [['Loop 1', LL1, 1152, 190], ['Loop 2', LL2, 1280, 210]]) {
    let bad = 0;
    const near = (q) => Math.abs(q.x - L.cx) < L.R + 60;
    for (let v = 2; v <= 14; v += 0.5) {
      for (const dir of [1, -1]) {
        const p = lavaSonic(L.cx - dir * dxIn, floorY - 19);
        p.grounded = true; p.gsp = v * dir; p.facing = dir;
        let lastX = p.x, still = 0, maxStill = 0, exited = false;
        run(p, 600, dir === 1 ? { right: true } : { left: true }, (i, q) => {
          if (near(q) && q.grounded && Math.abs(q.x - lastX) < 0.05) still++; else still = 0;
          lastX = q.x; maxStill = Math.max(maxStill, still);
          if (!near(q)) { exited = true; return true; }
        });
        if (!exited) run(p, 300, dir === 1 ? { left: true } : { right: true }, (i, q) => { if (!near(q)) { exited = true; return true; } });
        if (!exited || maxStill > 90) {
          bad++;
          console.log(`    Lava Reef ${label} speed ${v * dir}: exited=${exited} maxStill=${maxStill} x=${p.x.toFixed(1)} y=${p.y.toFixed(1)} layer=${p.layer}`);
        }
      }
    }
    assert(bad === 0, `Lava Reef ${label}: all entry speeds 2..14 both directions leave cleanly (${bad} problems)`);
  }
}

// ---------------------------------------------------------------------------
// Adaptive helpers for Act 2 loop tests (Ice Cap Act 2 & Lava Reef Act 2)
// ---------------------------------------------------------------------------
function floorYAt(lvl, x, hintY) {
  const hit = lvl.raycast(x, hintY - 96, 0, 1, 192, 1, { noPlatform: true });
  return hit ? hit.y : hintY;
}
function findRunupStart(lvl, L) {
  const floorY = L.cy + L.r;
  let x = Math.round(L.cx - L.R - 40);
  let curY = floorYAt(lvl, x, floorY);
  let rampTopX = x, sawSlope = false, sawPlateau = false;
  let bestX = x, bestY = curY;
  for (let step = 0; step < 52 && x > 80; step++) {
    x -= 16;
    const hit = lvl.raycast(x, curY - 96, 0, 1, 192, 1, { noPlatform: true });
    if (!hit) break;
    const y = hit.y;
    if (y > curY + 4) break;
    if (sawPlateau && Math.abs(y - curY) > 1.5) break;
    if (y < curY - 1) {
      sawSlope = true;
      curY = y;
      rampTopX = x;
      bestX = x;
      bestY = y;
    } else {
      curY = y;
      bestX = x;
      bestY = y;
      if (sawSlope) {
        sawPlateau = true;
        if (rampTopX - x >= 180) break;
      }
    }
    if (L.cx - x >= 760) break;
  }
  return { x: bestX, y: Math.round(bestY) };
}
function traverseStatsExit(p, L, frames, keys) {
  const seen = { right: false, top: false, left: false }; let fell = false, minSpeed = Infinity;
  run(p, frames, keys, (i, q) => {
    if (q.grounded && inLoop(q, L)) {
      const d = q.angle / DEG;
      if (d > 75 && d < 105) seen.right = true;
      if (d > 165 && d < 195) seen.top = true;
      if (d > 255 && d < 285) seen.left = true;
      if (Math.abs(q.gsp) < minSpeed) minSpeed = Math.abs(q.gsp);
    }
    if (!q.grounded && inLoop(q, L) && q.y < L.cy + 20) fell = true;
    if (seen.left && q.grounded && q.x > L.cx + L.R + 44) return true;
  });
  return { seen, fell, minSpeed };
}
function runAct2LoopSuite(zoneLabel, lvl, startNum) {
  const mkSonic = (x, y, layer) => { const p = new G.Player(lvl, x, y, 'sonic'); p.layer = layer || 1; return p; };
  const A1 = lvl.loop1, A2 = lvl.loop2;
  console.log(`\n${zoneLabel} Loop 1 @`, A1, `\n${zoneLabel} Loop 2 @`, A2);
  assert(!!A1 && !!A2 && (lvl.act === 1 || lvl.act === 2), `${zoneLabel} exposes loop1 & loop2 (act=${lvl.act}, id=${lvl.id})`);
  if (!A1 || !A2) return;

  for (const [idx, label, L] of [[0, 'Loop 1', A1], [1, 'Loop 2', A2]]) {
    console.log(`\n# ${startNum + idx}. ${zoneLabel} ${label}: natural downhill run-up -> full 360 -> exit right`);
    const st0 = findRunupStart(lvl, L);
    const p = mkSonic(st0.x, st0.y - 19);
    const st = traverseStatsExit(p, L, 600, { right: true });
    assert(st.seen.right && st.seen.top && st.seen.left, `${zoneLabel} ${label} full circle from x=${st0.x} (min gsp=${st.minSpeed.toFixed(2)})`);
    assert(!st.fell, `never fell off inside ${zoneLabel} ${label}`);
    assert(p.x > L.cx + L.R + 40, `exited ${zoneLabel} ${label} on the right (x=${p.x.toFixed(1)})`);
    assert(p.grounded && p.angle < 1 * DEG && p.layer === 1, `back on flat floor on Layer A after ${zoneLabel} ${label}`);
  }

  console.log(`\n# ${startNum + 2}. ${zoneLabel} Loop 1 & Loop 2 bidirectional speed sweep (2..14 px/f, never stuck)`);
  for (const [label, L] of [['Loop 1', A1], ['Loop 2', A2]]) {
    let bad = 0;
    const floorY = L.cy + L.r;
    const dxIn = L.R + 50;
    const near = (q) => Math.abs(q.x - L.cx) < L.R + 58;
    for (let v = 2; v <= 14; v += 0.5) {
      for (const dir of [1, -1]) {
        const sx = L.cx - dir * dxIn;
        const sy = floorYAt(lvl, sx, floorY);
        const p = mkSonic(sx, sy - 19);
        p.grounded = true; p.gsp = v * dir; p.facing = dir;
        let lastX = p.x, still = 0, maxStill = 0, exited = false;
        run(p, 600, dir === 1 ? { right: true } : { left: true }, (i, q) => {
          if (near(q) && q.grounded && Math.abs(q.x - lastX) < 0.05) still++; else still = 0;
          lastX = q.x; maxStill = Math.max(maxStill, still);
          if (!near(q)) { exited = true; return true; }
        });
        if (!exited) run(p, 300, dir === 1 ? { left: true } : { right: true }, (i, q) => { if (!near(q)) { exited = true; return true; } });
        if (!exited || maxStill > 90) {
          bad++;
          console.log(`    ${zoneLabel} ${label} speed ${v * dir}: exited=${exited} maxStill=${maxStill} x=${p.x.toFixed(1)} y=${p.y.toFixed(1)} layer=${p.layer}`);
        }
      }
    }
    assert(bad === 0, `${zoneLabel} ${label}: all entry speeds 2..14 both directions leave cleanly (${bad} problems)`);
  }
}

// ---------------------------------------------------------------------------
// Ice Cap Zone Act 2 loops
// ---------------------------------------------------------------------------
if (typeof G.buildIceCapAct2Level === 'function') {
  runAct2LoopSuite('Ice Cap Act 2', G.buildIceCapAct2Level(), 12);
} else {
  assert(false, 'G.buildIceCapAct2Level is defined');
}

// ---------------------------------------------------------------------------
// Lava Reef Zone Act 2 loops
// ---------------------------------------------------------------------------
if (typeof G.buildLavaReefAct2Level === 'function') {
  runAct2LoopSuite('Lava Reef Act 2', G.buildLavaReefAct2Level(), 15);
} else {
  assert(false, 'G.buildLavaReefAct2Level is defined');
}

// ---------------------------------------------------------------------------
// North Pole Zone Act 1 & Act 2 loops
// ---------------------------------------------------------------------------
if (typeof G.buildNorthPoleLevel === 'function') {
  runAct2LoopSuite('North Pole Act 1', G.buildNorthPoleLevel(), 18);
} else {
  assert(false, 'G.buildNorthPoleLevel is defined');
}
if (typeof G.buildNorthPoleAct2Level === 'function') {
  runAct2LoopSuite('North Pole Act 2', G.buildNorthPoleAct2Level(), 21);
} else {
  assert(false, 'G.buildNorthPoleAct2Level is defined');
}

console.log('\n' + passes + ' passed, ' + failures + ' failed');
process.exit(failures ? 1 : 0);
