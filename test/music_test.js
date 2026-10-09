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
const cues = ['title', 'level', 'boss', 'super', 'clear', 'oneup', 'gameover'];
assert(cues.every((k) => Soundtrack.songs[k]), 'songs: ' + Object.keys(Soundtrack.songs).join(', '));
const src = ['game.js', 'objects.js', 'audio.js'].map((f) => fs.readFileSync(path.join(root, 'js', f), 'utf8')).join('\n');
const used = [...new Set([...src.matchAll(/music:(\w+)/g)].map((m) => m[1]))].filter((k) => k !== 'stop');
assert(used.length >= 5 && used.every((k) => Soundtrack.songs[k]), 'game cues resolve: ' + used.join(', '));
assert(/interrupt\('oneup'\)/.test(src), 'the 1-up plays the extra-life jingle over the music (then resumes it)');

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
  assert(jingle ? r.loopStart === null : r.loopStart !== null && r.loopStart < r.length, `${k}: ${jingle ? 'one-shot jingle' : 'loops from ' + (r.loopStart / sr).toFixed(2) + ' s'}`);
}
assert(renders.oneup.length / sr <= 5 && renders.clear.length / sr <= 7.5 && renders.gameover.length / sr <= 11, 'jingle lengths close to the originals (1-up ≈3 s, act clear ≈5 s, game over ≈8 s, + release tail)');

console.log('# 6. Deterministic output');
const again = Synth.renderSong(Soundtrack.songs.boss, sr, Soundtrack.patches);
let same = again.length === renders.boss.length;
for (let i = 0; same && i < again.length; i += 97) if (again.left[i] !== renders.boss.left[i]) same = false;
assert(same, 'rendering the same song twice gives identical samples');

console.log(`\n${passes} passed, ${failures} failed`);
process.exit(failures ? 1 : 0);
