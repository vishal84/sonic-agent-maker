// music_test.js — headless checks for the Genesis-style soundtrack (js/synth.js + js/soundtrack.js):
// every game cue has a song, songs compile within the Genesis channel budget, tempo/key match the
// analysed reference tracks, and renders are finite, normalised, stereo, seamless and deterministic.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
for (const f of ['core', 'synth', 'soundtrack']) vm.runInThisContext(fs.readFileSync(path.join(root, 'js', f + '.js'), 'utf8'), { filename: f + '.js' });
const G = globalThis.S3, { Synth, Soundtrack } = G;
let passes = 0, failures = 0;
function assert(cond, msg) { if (cond) { passes++; console.log('  ok   - ' + msg); } else { failures++; console.log('  FAIL - ' + msg); } }

console.log('# 1. Every music cue used by the game has a song');
const cues = ['title', 'level', 'boss', 'icecap2', 'boss2', 'lava', 'lava_boss', 'lavareef2', 'lava_boss2', 'northpole', 'northpole_boss', 'northpole2', 'northpole_boss2', 'super', 'clear', 'oneup', 'gameover'];
assert(cues.every((k) => Soundtrack.songs[k]) && Object.keys(Soundtrack.songs).length >= 17, 'all 17 songs registered: ' + Object.keys(Soundtrack.songs).join(', '));
const audioSrc = fs.readFileSync(path.join(root, 'js', 'audio.js'), 'utf8');
const src = ['game.js', 'objects/base.js', 'objects/ice-cap.js', 'objects/lava-reef.js', 'objects/north-pole.js', 'audio.js'].map((f) => fs.readFileSync(path.join(root, 'js', f), 'utf8')).join('\n');
const used = [...new Set([...src.matchAll(/music:(\w+)/g)].map((m) => m[1]))].filter((k) => k !== 'stop');
assert(used.length >= 4 && used.every((k) => Soundtrack.songs[k]), 'game cues resolve: ' + used.join(', '));
assert(!!Soundtrack.songs.lava && !!Soundtrack.songs.lava_boss, 'Lava Reef Act 1 cues resolve: lava, lava_boss');
const act2Cues = ['icecap2', 'boss2', 'lavareef2', 'lava_boss2'];
assert(act2Cues.every((k) => !!Soundtrack.songs[k]), 'Act 2 zone & boss cues resolve: ' + act2Cues.join(', '));
const xmasCues = ['northpole', 'northpole_boss', 'northpole2', 'northpole_boss2'];
assert(xmasCues.every((k) => !!Soundtrack.songs[k]), 'North Pole Holiday cues resolve: ' + xmasCues.join(', '));
assert(/interrupt\('oneup'\)/.test(src), 'the 1-up plays the extra-life jingle over the music (then resumes it)');
const lavaSfx = ['lava', 'geyser', 'crumble', 'quake', 'slam', 'fireball'];
assert(lavaSfx.every((s) => new RegExp(`case\\s+['"]${s}['"]`).test(audioSrc)), 'volcanic SFX cases present in audio.js: ' + lavaSfx.join(', '));
const act2Sfx = ['switch', 'ghost', 'darkness', 'beam', 'icecrash'];
assert(act2Sfx.every((s) => new RegExp(`case\\s+['"]${s}['"]`).test(audioSrc)), 'Act 2 darkness/boss SFX cases present in audio.js: ' + act2Sfx.join(', '));
const xmasSfx = ['jingle', 'giftpop', 'bumper', 'sleighbell'];
assert(xmasSfx.every((s) => new RegExp(`case\\s+['"]${s}['"]`).test(audioSrc)), 'North Pole holiday SFX cases present in audio.js: ' + xmasSfx.join(', '));

console.log('# 2. Songs compile and fit the Genesis channel budget (6 FM incl. DAC, 3 PSG tones, 1 noise)');
const compiled = {};
for (const [k, song] of Object.entries(Soundtrack.songs)) {
  let c = null, err = null;
  try { c = Synth.compile(song); } catch (e) { err = e.message; }
  compiled[k] = c;
  const count = (t) => (c ? c.channels.filter((ch) => ch.type === t).length : 99);
  assert(c && count('fm') + count('dac') <= 6 && count('psg') <= 3 && count('noise') <= 1,
    `${k}: compiles (${c ? c.channels.length : 0} channels: ${count('fm')} FM + ${count('dac')} DAC, ${count('psg')} PSG, ${count('noise')} noise)` + (err ? ' ERROR ' + err : ''));
}
let threw = false; try { Synth.compile(Object.assign({}, Soundtrack.songs.oneup, { parts: [{ name: 'lead', type: 'fm', patch: 'synthLead', vol: 12, by: { main: { mml: 'o4 c4' } } }] })); } catch (e) { threw = /MML is/.test(e.message); }
assert(threw, 'a melody that does not fill its section is rejected');

console.log('# 3. Tempo and key centre match the analysed reference tracks (sonichq.net track list)');
const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88], MIN = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const PC = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
function corr(a, b) { const ma = a.reduce((s, x) => s + x, 0) / 12, mb = b.reduce((s, x) => s + x, 0) / 12; let n = 0, da = 0, db = 0; for (let i = 0; i < 12; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return n / Math.sqrt(da * db); }
function keyOf(c) {                                          // Krumhansl-Schmuckler on duration-weighted pitch classes
  const h = new Array(12).fill(0);
  for (const ch of c.channels) if (ch.type === 'fm' || ch.type === 'psg') for (const e of ch.events) if (e.n !== undefined) h[e.n % 12] += e.d * (/^bass/.test(ch.name) ? 2 : 1);
  let best = null;
  for (let t = 0; t < 12; t++) for (const [prof, mode] of [[MAJ, 'major'], [MIN, 'minor']]) {
    const r = corr(h, prof.map((_, i) => prof[(i - t + 12) % 12]));
    if (!best || r > best.r) best = { r, key: PC[t] + ' ' + mode };
  }
  return best.key;
}
for (const [k, song] of Object.entries(Soundtrack.songs)) {
  const ref = song.ref || {};
  if (ref.bpm) assert(Math.abs(song.bpm - ref.bpm) / ref.bpm <= 0.02, `${k}: ${song.bpm} BPM vs reference "${ref.track}" ${ref.bpm} BPM`);
  if (ref.key && compiled[k]) { const key = keyOf(compiled[k]); assert(key === ref.key, `${k}: key centre ${key} (reference ${ref.key})`); }
}
assert(act2Cues.every((k) => Soundtrack.songs[k] && Soundtrack.songs[k].ref && Soundtrack.songs[k].ref.bpm && Soundtrack.songs[k].ref.key),
  'all 4 Act 2 tracks declare ref.bpm and ref.key metadata');

console.log('# 4. Renders are finite, normalised, stereo, loop seamlessly and render fast');
const sr = Soundtrack.sampleRate, renders = {};
let totalMs = 0, totalSec = 0;
for (const [k, song] of Object.entries(Soundtrack.songs)) {
  const t0 = Date.now(), r = Synth.renderSong(song, sr, Soundtrack.patches), ms = Date.now() - t0;
  renders[k] = r; totalMs += ms; totalSec += r.length / sr;
  let peak = 0, sum = 0, finite = true, sLR = 0, sLL = 0, sRR = 0;
  for (let i = 0; i < r.length; i++) {
    const a = r.left[i], b = r.right[i];
    if (!Number.isFinite(a) || !Number.isFinite(b)) { finite = false; break; }
    peak = Math.max(peak, Math.abs(a), Math.abs(b)); sum += a * a + b * b; sLR += a * b; sLL += a * a; sRR += b * b;
  }
  const rms = Math.sqrt(sum / (2 * r.length)), lr = sLR / Math.sqrt(sLL * sRR);
  assert(finite && peak <= 0.95 && rms > 0.05 && rms < 0.3 && lr < 0.995,
    `${k}: ${(r.length / sr).toFixed(1)} s, peak ${peak.toFixed(2)}, rms ${rms.toFixed(3)}, L/R correlation ${lr.toFixed(3)}, ${ms} ms`);
  if (r.loopStart !== null) {
    const X = r.left, n = r.length; let diffs = [];
    for (let i = r.loopStart; i < n - 1; i += 7) diffs.push(Math.abs(X[i + 1] - X[i]));
    diffs.sort((a, b) => a - b);
    const p99 = diffs[Math.floor(diffs.length * 0.99)], seam = Math.abs(X[r.loopStart] - X[n - 1]);
    assert(seam <= p99 * 1.5 + 0.02, `${k}: loop seam continuous (jump ${seam.toFixed(3)} vs 99th-percentile step ${p99.toFixed(3)})`);
  }
}
assert(totalMs < 20000 && totalSec / (totalMs / 1000) > 5, `whole soundtrack renders ${(totalSec / (totalMs / 1000)).toFixed(0)}x faster than real time (${totalSec.toFixed(0)} s of music in ${totalMs} ms)`);

console.log('# 5. Looping music vs one-shot jingles');
for (const k of cues) {
  const jingle = Soundtrack.jingles.indexOf(k) >= 0, r = renders[k];
  if (!r) { assert(false, `${k}: missing render`); continue; }
  assert(jingle ? r.loopStart === null : r.loopStart !== null && r.loopStart < r.length, `${k}: ${jingle ? 'one-shot jingle' : 'loops from ' + (r.loopStart / sr).toFixed(2) + ' s'}`);
}
const musDur = (k) => compiled[k].endTick * 60 / (Soundtrack.songs[k].bpm * Synth.PPQ);
assert(musDur('oneup') >= 2.7 && musDur('oneup') <= 3.3 && renders.oneup.length / sr <= 3.5,
  `oneup: musical length ${musDur('oneup').toFixed(2)} s (S3 ref 3.03 s), total ${(renders.oneup.length / sr).toFixed(2)} s`);
assert(musDur('clear') >= 6.8 && musDur('clear') <= 7.8 && renders.clear.length / sr <= 8.8,
  `clear: majestic 4-bar musical length ${musDur('clear').toFixed(2)} s, total ${(renders.clear.length / sr).toFixed(2)} s`);
assert(musDur('gameover') >= 7.8 && musDur('gameover') <= 8.6 && renders.gameover.length / sr <= 8.8,
  `gameover: musical length ${musDur('gameover').toFixed(2)} s (S3 ref 8.29 s), total ${(renders.gameover.length / sr).toFixed(2)} s`);

// Structural checks: each jingle shares classic Sonic orchestration while using an original melody
const chanOf = (k, name) => compiled[k].channels.find((c) => c.name === name);
const drumsOf = (k) => (chanOf(k, 'drums') || { events: [] }).events.map((e) => e.drum.toLowerCase());
const leadOf = (k) => (chanOf(k, 'lead') || { events: [] }).events;
assert(compiled.clear.endTick === 4 * Synth.BAR &&
  leadOf('clear').some((e) => e.t === 3 * Synth.BAR && e.d >= Synth.BAR * 0.85) &&
  !!chanOf('clear', 'horns1') && !!chanOf('clear', 'horns2') &&
  (chanOf('clear', 'harp') || { events: [] }).events.length >= 48 &&
  !!chanOf('clear', 'pad1') && !!chanOf('clear', 'pad2') &&
  ['i', 'j', 't', 'm', 'f', 'c'].every((d) => drumsOf('clear').includes(d)) &&
  chanOf('clear', 'drums').events.some((e) => e.t === 3 * Synth.BAR && e.drum.toLowerCase() === 'c'),
  'clear: majestic 4-bar orchestral brass + stereo horns + harp glissando + PSG choir + concert timpani/toms/crash climax');
assert(leadOf('oneup').some((e) => e.legato) &&
  (chanOf('oneup', 'sparkle') || { events: [] }).events.length >= 24 &&
  ['i', 'j'].every((d) => drumsOf('oneup').includes(d)) &&
  chanOf('oneup', 'drums').events.every((e) => e.t >= Synth.BAR),
  'oneup: Bar 1 chromatic legato scoop + Bar 2 fanfare with high/low DAC timpani and glissando');
assert(leadOf('gameover').slice(0, 6).length === 6 &&
  leadOf('gameover')[1].t - leadOf('gameover')[0].t === Synth.BAR / 2 &&
  leadOf('gameover')[2].t - leadOf('gameover')[1].t === Synth.BAR / 3 &&
  leadOf('gameover').filter((e) => e.t >= 2 * Synth.BAR && e.t < 4 * Synth.BAR).length === 24 &&
  chanOf('gameover', 'drums').events.some((e) => e.t === 4 * Synth.BAR && e.drum.toLowerCase() === 'c'),
  'gameover: Bars 1-2 (2-3-6) triplet drag + Bars 3-4 24-triplet descent/fill + Bar 5 crash resolution');
// Verify melodies are not 1:1 copies of the original S3 SMPS lead pitch sequences
const s3ClearLead = [74, 74, 74, 74, 74, 76, 76, 76, 76, 79, 81, 84, 86];
const s3OneupLead = [71, 71, 72, 72, 74, 75, 76, 77, 78, 74, 79, 79, 79, 79, 79, 79];
const s3GameoverLead = [72, 77, 72, 71, 77, 71];
assert(JSON.stringify(leadOf('clear').map((e) => e.n)) !== JSON.stringify(s3ClearLead) &&
  JSON.stringify(leadOf('oneup').map((e) => e.n)) !== JSON.stringify(s3OneupLead) &&
  JSON.stringify(leadOf('gameover').slice(0, 6).map((e) => e.n)) !== JSON.stringify(s3GameoverLead),
  'jingles use distinct melodic intervals (very similar feel, not identical to Sonic 3)');

console.log('# 6. Deterministic output');
for (const k of ['clear', 'boss', 'icecap2', 'boss2', 'lava', 'lava_boss', 'lavareef2', 'lava_boss2', 'northpole', 'northpole_boss', 'northpole2', 'northpole_boss2']) {
  if (!Soundtrack.songs[k] || !renders[k]) { assert(false, `${k}: missing song/render for determinism check`); continue; }
  const again = Synth.renderSong(Soundtrack.songs[k], sr, Soundtrack.patches);
  let same = again.length === renders[k].length;
  for (let i = 0; same && i < again.length; i += 97) if (again.left[i] !== renders[k].left[i]) same = false;
  assert(same, `${k}: rendering the same song twice gives identical samples`);
}

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
