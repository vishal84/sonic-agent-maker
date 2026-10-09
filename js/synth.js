// synth.js — a small Genesis-style sound engine for the soundtrack (DOM-free; also runs in Node).
// FM voices are modelled on the YM2612: 4 operators wired by the chip's 8 algorithms, feedback on
// operator 1, per-operator frequency multiple / detune / total level and an ADSR envelope in the
// attenuation (dB) domain, plus a delayed LFO vibrato and optional glide. PSG voices are
// SN76489-style squares (2 dB volume steps) and a 15-bit LFSR noise channel for hi-hats; drums are
// procedurally synthesised 8-bit "DAC" samples. Songs (js/soundtrack.js) are chord charts + 16-step
// patterns + MML melodies; they compile to per-channel note events and render offline into stereo
// PCM, in chunks, so the game can render them in the background.
(function (G) {
  'use strict';
  const PPQ = 48, STEP = PPQ / 4, BAR = PPQ * 4;            // ticks: quarter / 16th / 4-4 bar
  const SIN_N = 8192, SIN_MASK = SIN_N - 1, SIN = new Float32Array(SIN_N);
  for (let i = 0; i < SIN_N; i++) SIN[i] = Math.sin(2 * Math.PI * i / SIN_N);
  const DB_MAX = 96, DB_RES = 10, DB = new Float32Array(DB_MAX * DB_RES + 2);
  for (let i = 0; i < DB.length; i++) DB[i] = i >= DB_MAX * DB_RES ? 0 : Math.pow(10, -i / DB_RES / 20);
  const gainOf = (db) => (db >= DB_MAX ? 0 : db <= 0 ? 1 : DB[(db * DB_RES) | 0]);
  const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const MOD = 4;                                            // full-level modulator = ±4 cycles (±8π), as on the chip
  const CARRIERS = [[3], [3], [3], [3], [1, 3], [1, 2, 3], [1, 2, 3], [0, 1, 2, 3]];

  // deterministic PRNG (renders are reproducible, tests can compare runs)
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 * 2 - 1; }; }

  // ------------------------------------------------------------------ envelope (dB domain) --
  // stage: 0 off, 1 attack (exponential, like the YM2612 EG), 2 decay to sl, 3 sustain decay, 4 release
  function envKey(e, i, p, sr, ks) {
    e.aK[i] = p.ar > 0 ? 1 - Math.exp(-5 * ks / (p.ar / 1000 * sr)) : 1;
    e.d1[i] = (p.d1 || 0) * ks / sr; e.sl[i] = p.sl || 0; e.d2[i] = (p.d2 || 0) * ks / sr; e.rr[i] = (p.rr || 60) * ks / sr;
    e.st[i] = 1;
  }
  function envStep(e, i) {
    switch (e.st[i]) {
      case 1: { const a = e.att[i] - e.att[i] * e.aK[i] - 0.002; if (a <= 0.01) { e.att[i] = 0; e.st[i] = 2; } else e.att[i] = a; break; }
      case 2: { const a = e.att[i] + e.d1[i]; if (a >= e.sl[i]) { e.att[i] = e.sl[i]; e.st[i] = 3; } else e.att[i] = a; break; }
      case 3: if (e.d2[i] > 0) { const a = e.att[i] + e.d2[i]; e.att[i] = a > DB_MAX ? DB_MAX : a; } break;
      case 4: { const a = e.att[i] + e.rr[i]; if (a >= DB_MAX) { e.att[i] = DB_MAX; e.st[i] = 0; } else e.att[i] = a; break; }
    }
  }
  const newEnv = (n) => ({ att: new Float64Array(n).fill(DB_MAX), st: new Int8Array(n), aK: new Float64Array(n), d1: new Float64Array(n), sl: new Float64Array(n), d2: new Float64Array(n), rr: new Float64Array(n) });

  // ----------------------------------------------------------------------------- FM voice --
  class FMVoice {
    constructor(patch, sr) {
      this.sr = sr; this.e = newEnv(4);
      this.ph = new Float64Array(4); this.inc = new Float64Array(4); this.base = new Float64Array(4);
      this.isCar = new Uint8Array(4); this.o1a = 0; this.o1b = 0; this.vol = 0; this.t = 0; this.glide = 1; this.on = false;
      this.setPatch(patch);
    }
    setPatch(p) {
      this.p = p; this.alg = p.alg; this.fbK = p.fb ? Math.pow(2, p.fb - 7) : 0;
      this.isCar.fill(0); for (const c of CARRIERS[p.alg]) this.isCar[c] = 1;
      this.tl = p.ops.map((o) => o.tl || 0); this.tlk = this.tl.slice();
      this.vib = p.vib || null;
    }
    noteOn(n, volDb, legato, long) {
      const f = mtof(n), p = this.p, prev = this.base[3];
      for (let o = 0; o < 4; o++) {
        const op = p.ops[o];
        this.tlk[o] = (op.tl || 0) + Math.max(0, (n - 60) / 12) * (op.kl || 0);   // key level scaling
        this.base[o] = f * (op.mul === 0 ? 0.5 : op.mul) * Math.pow(2, (op.dt || 0) / 1200) / this.sr;
        if (!(legato && this.on)) {
          envKey(this.e, o, op, this.sr, Math.pow(2, (n - 60) / 12 * (op.ks || 0) * 0.5));
          this.ph[o] = 0;                                          // key-on resets the phase (as on the chip)
        }
      }
      // pitch: glide from the previous note (legato) or a short scoop into long notes (SMPS-style bend)
      this.glide = (p.glide && this.on && prev > 0) ? prev / this.base[3] : (p.scoop && long && !legato) ? Math.pow(2, p.scoop / 1200) : 1;
      if (!(legato && this.on)) this.t = 0;
      this.vol = volDb; this.on = true; this.retune();
    }
    noteOff() { for (let o = 0; o < 4; o++) if (this.e.st[o]) this.e.st[o] = 4; this.on = false; }
    retune() {
      let m = this.glide;
      const v = this.vib;
      if (v && v.depth) {
        const ts = this.t / this.sr, dl = (v.delay || 0) / 1000;
        if (ts > dl) m *= Math.pow(2, v.depth * Math.min(1, (ts - dl) / 0.25) * Math.sin(2 * Math.PI * v.rate * (ts - dl)) / 1200);
      }
      for (let o = 0; o < 4; o++) this.inc[o] = this.base[o] * m;
    }
    active() { const s = this.e.st; return s[0] | s[1] | s[2] | s[3]; }
    render(L, R, s0, s1, gl, gr) {
      const e = this.e, att = e.att, ph = this.ph, inc = this.inc, tl = this.tlk, car = this.isCar, alg = this.alg, fbK = this.fbK;
      const glideK = Math.exp(-1 / (((this.p.glide || this.p.scoopMs || 40) / 1000) * this.sr));
      let o1a = this.o1a, o1b = this.o1b;
      for (let i = s0; i < s1; i++) {
        if ((this.t & 31) === 0) { if (this.glide !== 1) { this.glide = 1 + (this.glide - 1) * Math.pow(glideK, 32); if (Math.abs(this.glide - 1) < 1e-4) this.glide = 1; } this.retune(); }
        this.t++;
        envStep(e, 0); envStep(e, 1); envStep(e, 2); envStep(e, 3);
        const g0 = gainOf(tl[0] + att[0] + (car[0] ? this.vol : 0)), g1 = gainOf(tl[1] + att[1] + (car[1] ? this.vol : 0));
        const g2 = gainOf(tl[2] + att[2] + (car[2] ? this.vol : 0)), g3 = gainOf(tl[3] + att[3] + (car[3] ? this.vol : 0));
        let p0 = ph[0] + inc[0]; if (p0 >= 1) p0 -= 1; ph[0] = p0;
        let p1 = ph[1] + inc[1]; if (p1 >= 1) p1 -= 1; ph[1] = p1;
        let p2 = ph[2] + inc[2]; if (p2 >= 1) p2 -= 1; ph[2] = p2;
        let p3 = ph[3] + inc[3]; if (p3 >= 1) p3 -= 1; ph[3] = p3;
        const o1 = g0 ? SIN[(((p0 + (o1a + o1b) * fbK) * SIN_N) | 0) & SIN_MASK] * g0 : 0;
        o1b = o1a; o1a = o1;
        let out, a, b, c;
        switch (alg) {
          case 0: a = SIN[(((p1 + o1 * MOD) * SIN_N) | 0) & SIN_MASK] * g1; b = SIN[(((p2 + a * MOD) * SIN_N) | 0) & SIN_MASK] * g2; out = SIN[(((p3 + b * MOD) * SIN_N) | 0) & SIN_MASK] * g3; break;
          case 1: a = SIN[((p1 * SIN_N) | 0) & SIN_MASK] * g1; b = SIN[(((p2 + (o1 + a) * MOD) * SIN_N) | 0) & SIN_MASK] * g2; out = SIN[(((p3 + b * MOD) * SIN_N) | 0) & SIN_MASK] * g3; break;
          case 2: a = SIN[((p1 * SIN_N) | 0) & SIN_MASK] * g1; b = SIN[(((p2 + a * MOD) * SIN_N) | 0) & SIN_MASK] * g2; out = SIN[(((p3 + (o1 + b) * MOD) * SIN_N) | 0) & SIN_MASK] * g3; break;
          case 3: a = SIN[(((p1 + o1 * MOD) * SIN_N) | 0) & SIN_MASK] * g1; b = SIN[((p2 * SIN_N) | 0) & SIN_MASK] * g2; out = SIN[(((p3 + (a + b) * MOD) * SIN_N) | 0) & SIN_MASK] * g3; break;
          case 4: a = SIN[(((p1 + o1 * MOD) * SIN_N) | 0) & SIN_MASK] * g1; b = SIN[((p2 * SIN_N) | 0) & SIN_MASK] * g2; out = a + SIN[(((p3 + b * MOD) * SIN_N) | 0) & SIN_MASK] * g3; break;
          case 5: c = o1 * MOD; out = SIN[(((p1 + c) * SIN_N) | 0) & SIN_MASK] * g1 + SIN[(((p2 + c) * SIN_N) | 0) & SIN_MASK] * g2 + SIN[(((p3 + c) * SIN_N) | 0) & SIN_MASK] * g3; break;
          case 6: out = SIN[(((p1 + o1 * MOD) * SIN_N) | 0) & SIN_MASK] * g1 + SIN[((p2 * SIN_N) | 0) & SIN_MASK] * g2 + SIN[((p3 * SIN_N) | 0) & SIN_MASK] * g3; break;
          default: out = o1 + SIN[((p1 * SIN_N) | 0) & SIN_MASK] * g1 + SIN[((p2 * SIN_N) | 0) & SIN_MASK] * g2 + SIN[((p3 * SIN_N) | 0) & SIN_MASK] * g3;
        }
        L[i] += out * gl; R[i] += out * gr;
      }
      this.o1a = o1a; this.o1b = o1b;
    }
  }

  // ---------------------------------------------------------------------------- PSG voices --
  const blep = (t, dt) => { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; };
  class SquareVoice {                                          // SN76489 tone channel: 50% square, 2 dB volume steps
    constructor(patch, sr) { this.sr = sr; this.e = newEnv(1); this.ph = 0; this.inc = 0; this.vol = 0; this.setPatch(patch); this.t = 0; this.base = 0; }
    setPatch(p) { this.p = p; }
    noteOn(n, volDb) { this.base = mtof(n) * Math.pow(2, (this.p.dt || 0) / 1200) / this.sr; this.inc = this.base; envKey(this.e, 0, this.p, this.sr, 1); this.vol = volDb; this.t = 0; }
    noteOff() { if (this.e.st[0]) this.e.st[0] = 4; }
    active() { return this.e.st[0]; }
    render(L, R, s0, s1, gl, gr) {
      const e = this.e, tl = this.p.tl || 0, v = this.p.vib;
      let ph = this.ph;
      for (let i = s0; i < s1; i++) {
        if (v && (this.t & 63) === 0) { const ts = this.t / this.sr - (v.delay || 0) / 1000; this.inc = this.base * (ts > 0 ? Math.pow(2, v.depth * Math.sin(2 * Math.PI * v.rate * ts) / 1200) : 1); }
        this.t++;
        envStep(e, 0);
        const g = gainOf(Math.round((tl + e.att[0] + this.vol) / 2) * 2);
        const dt = this.inc; ph += dt; if (ph >= 1) ph -= 1;
        if (!g) continue;
        let s = ph < 0.5 ? 1 : -1;
        s += blep(ph, dt); let q = ph + 0.5; if (q >= 1) q -= 1; s -= blep(q, dt);
        const out = s * g * 0.5;
        L[i] += out * gl; R[i] += out * gr;
      }
      this.ph = ph;
    }
  }
  class NoiseVoice {                                           // SN76489 noise: 15-bit LFSR, used for hi-hats
    constructor(patch, sr) { this.sr = sr; this.e = newEnv(1); this.lfsr = 0x4000; this.acc = 0; this.out = 1; this.hp = 0; this.prev = 0; this.vol = 0; this.kit = patch; this.cur = patch.h; }
    setPatch(p) { this.kit = p; }
    hit(kind, volDb) { this.cur = this.kit[kind.toLowerCase()] || this.kit.h; envKey(this.e, 0, this.cur, this.sr, 1); this.vol = volDb - (kind === kind.toUpperCase() ? 4 : 0); }
    noteOff() { }
    active() { return this.e.st[0]; }
    render(L, R, s0, s1, gl, gr) {
      const e = this.e, c = this.cur, step = c.rate / this.sr, tl = c.tl || 0;
      let lfsr = this.lfsr, acc = this.acc, out = this.out, prev = this.prev, hp = this.hp;
      for (let i = s0; i < s1; i++) {
        envStep(e, 0);
        acc += step;
        while (acc >= 1) { acc -= 1; const bit = (lfsr ^ (lfsr >> 1)) & 1; lfsr = (lfsr >> 1) | (bit << 14); out = lfsr & 1 ? 1 : -1; }
        const g = gainOf(Math.round((tl + e.att[0] + this.vol) / 2) * 2);
        hp = 0.62 * (hp + out - prev); prev = out;              // thin it out like a hi-hat
        const s = hp * g * 0.5;
        L[i] += s * gl; R[i] += s * gr;
      }
      this.lfsr = lfsr; this.acc = acc; this.out = out; this.prev = prev; this.hp = hp;
    }
  }

  // ------------------------------------------------------------------- DAC drum samples --
  const KITS = {};
  function drumKit(sr) {
    if (KITS[sr]) return KITS[sr];
    const mk = (dur, fn, seed) => {
      const n = Math.round(dur * sr), b = new Float32Array(n), r = rng(seed);
      let lp = 0, hp = 0, prev = 0, ph = 0;
      for (let i = 0; i < n; i++) { const t = i / sr; const v = fn(t, r, (f) => { ph += f / sr; return Math.sin(2 * Math.PI * ph); }, (x, a) => (lp += a * (x - lp)), (x, a) => { hp = a * (hp + x - prev); prev = x; return hp; }); b[i] = v; }
      // DAC character: ~11 kHz sample-and-hold + 8-bit quantisation (S3K drum samples are low-rate 8-bit PCM)
      const hold = Math.max(1, Math.round(sr / 11025));
      for (let i = 0; i < n; i++) { const s = b[i - (i % hold)]; b[i] = Math.round(Math.max(-1, Math.min(1, s)) * 127) / 127; }
      return b;
    };
    const sat = (x, d) => Math.tanh(x * d) / Math.tanh(d);             // drive: punch without clipping
    const kit = {
      // kick: beater click + fast pitch drop into a long low thump (2nd mode for body), driven hard
      k: mk(0.36, (t, r, osc, lp) => sat(osc(44 + 150 * Math.exp(-t / 0.018)) * Math.exp(-t / 0.2)
        + Math.sin(2 * Math.PI * 95 * t) * 0.35 * Math.exp(-t / 0.04) + lp(r(), 0.6) * (t < 0.006 ? 0.9 * (1 - t / 0.006) : 0), 2.6), 1),
      // snare: sharp crack, two body modes and a rattling bandpassed-noise tail with a short room
      s: mk(0.34, (t, r, osc, lp, hp) => {
        const n = hp(lp(r(), 0.45), 0.7);
        return sat((Math.sin(2 * Math.PI * 185 * t) * 0.7 + Math.sin(2 * Math.PI * 290 * t) * 0.4) * Math.exp(-t / 0.06)
          + n * (Math.exp(-t / 0.14) * 1.2 + (t < 0.005 ? 1.2 : 0)) + n * 0.2 * Math.exp(-t / 0.3), 2.0);
      }, 2),
      t: mk(0.34, (t, r, osc) => osc(210 * (1 + 0.5 * Math.exp(-t / 0.04))) * Math.exp(-t / 0.16) + r() * 0.12 * Math.exp(-t / 0.02), 3),
      m: mk(0.38, (t, r, osc) => osc(155 * (1 + 0.5 * Math.exp(-t / 0.04))) * Math.exp(-t / 0.18) + r() * 0.12 * Math.exp(-t / 0.02), 4),
      f: mk(0.44, (t, r, osc) => osc(110 * (1 + 0.5 * Math.exp(-t / 0.05))) * Math.exp(-t / 0.22) + r() * 0.12 * Math.exp(-t / 0.02), 5),
      p: mk(0.26, (t, r, osc, lp, hp) => { const bursts = (t < 0.006 || (t > 0.010 && t < 0.016) || (t > 0.020 && t < 0.026)) ? 1 : Math.exp(-(t - 0.026) / 0.07); return hp(lp(r(), 0.35), 0.9) * bursts * 1.3; }, 6),
      c: mk(1.40, (t, r, osc, lp, hp) => hp(r(), 0.96) * Math.exp(-t / 0.45) * 0.8, 7),
      i: mk(0.70, (t, r, osc) => (osc(98 * (1 + 0.04 * Math.exp(-t / 0.08))) + 0.35 * Math.sin(2 * Math.PI * 147 * t)) * Math.exp(-t / 0.35) * 0.9 + r() * 0.05 * Math.exp(-t / 0.01), 8),
      j: mk(0.70, (t, r, osc) => (osc(131 * (1 + 0.04 * Math.exp(-t / 0.08))) + 0.35 * Math.sin(2 * Math.PI * 196 * t)) * Math.exp(-t / 0.35) * 0.9 + r() * 0.05 * Math.exp(-t / 0.01), 9),
    };
    KITS[sr] = kit;
    return kit;
  }
  class DACVoice {                                             // one sample at a time, like the Genesis DAC channel
    constructor(patch, sr) { this.kit = drumKit(sr); this.buf = null; this.pos = 0; this.g = 0; }
    static get GAIN() { return 1.15; }                           // DAC samples sit hotter than the FM channels
    setPatch() { }
    hit(kind, volDb) { this.buf = this.kit[kind.toLowerCase()] || null; this.pos = 0; this.g = DACVoice.GAIN * gainOf(volDb - (kind === kind.toUpperCase() ? 6 : 0)); }
    noteOff() { }
    active() { return this.buf ? 1 : 0; }
    render(L, R, s0, s1, gl, gr) {
      const b = this.buf; if (!b) return;
      let p = this.pos; const g = this.g;
      for (let i = s0; i < s1 && p < b.length; i++, p++) { const s = b[p] * g; L[i] += s * gl; R[i] += s * gr; }
      this.pos = p; if (p >= b.length) this.buf = null;
    }
  }

  // ------------------------------------------------------------------------------ chords --
  const NOTE_PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const QUAL = {
    '': [0, 4, 7], m: [0, 3, 7], '5': [0, 7, 12], '6': [0, 4, 7, 9], m6: [0, 3, 7, 9], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10],
    maj7: [0, 4, 7, 11], '9': [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], add9: [0, 4, 7, 14],
    madd9: [0, 3, 7, 14], sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], dim: [0, 3, 6], dim7: [0, 3, 6, 9],
    aug: [0, 4, 8], m7b5: [0, 3, 6, 10], '7b9': [0, 4, 7, 10, 13], '69': [0, 4, 7, 9, 14],
  };
  function parseChord(sym) {
    const m = /^([A-G])([#b]?)([^/]*)(?:\/([A-G])([#b]?))?$/.exec(sym);
    if (!m || !(m[3] in QUAL)) throw new Error('unknown chord ' + sym);
    const acc = (a) => (a === '#' ? 1 : a === 'b' ? -1 : 0);
    const root = (NOTE_PC[m[1].toLowerCase()] + acc(m[2]) + 12) % 12;
    const bass = m[4] ? (NOTE_PC[m[4].toLowerCase()] + acc(m[5]) + 12) % 12 : root;
    return { sym, root, bass, iv: QUAL[m[3]] };
  }
  // chord tone for a pattern digit: 1 root, 3 third/sus, 5 fifth, 7 seventh (or sixth / octave), 9 ninth, 8 octave
  function tone(ch, d) {
    const iv = ch.iv, has = (x) => iv.indexOf(x) >= 0;
    switch (d) {
      case '1': return 0;
      case '3': return iv[1];
      case '5': return has(7) ? 7 : has(6) ? 6 : has(8) ? 8 : iv[2];
      case '7': return has(10) ? 10 : has(11) ? 11 : has(9) ? 9 : 12;
      case '9': return has(14) ? 14 : has(13) ? 13 : 14;
      case '8': return 12;
    }
    throw new Error('bad chord digit ' + d);
  }

  // -------------------------------------------------------------------------------- MML --
  // o<n> octave (o4 c = middle C), > <, l<n> default length, v<n> volume 0-15, q<n> gate n/8,
  // k<n> transpose, notes a-g with + # - accidentals, length (1 2 4 8 16 32, 3 6 12 24 = triplets)
  // and dots, r rest, ^len tie, & slur into the next note, [ ... ]n repeat. '|' and spaces are ignored.
  function mmlLen(str, i, def) {
    let j = i, num = '';
    while (j < str.length && /[0-9]/.test(str[j])) num += str[j++];
    let t = num ? Math.round(BAR / +num) : def;
    let add = t;
    while (str[j] === '.') { add /= 2; t += add; j++; }
    return [t, j];
  }
  function parseMML(src, opt) {
    const ev = [];
    let oct = 4, len = STEP * 2, vol = opt.vol, gate = opt.gate, tr = 0, slur = false, t = 0;
    const s = src.replace(/[\s|]+/g, '');
    const run = (str) => {
      let i = 0;
      while (i < str.length) {
        const ch = str[i];
        if (ch === '[') {
          let depth = 1, j = i + 1;
          while (j < str.length && depth) { if (str[j] === '[') depth++; else if (str[j] === ']') depth--; j++; }
          const body = str.slice(i + 1, j - 1); let num = '';
          while (j < str.length && /[0-9]/.test(str[j])) num += str[j++];
          for (let k = 0; k < (num ? +num : 2); k++) run(body);
          i = j; continue;
        }
        if (ch === 'o') { const [n, j] = num(str, i + 1); oct = n; i = j; continue; }
        if (ch === 'v') { const [n, j] = num(str, i + 1); vol = n; i = j; continue; }
        if (ch === 'q') { const [n, j] = num(str, i + 1); gate = n / 8; i = j; continue; }
        if (ch === 'k') { const neg = str[i + 1] === '-'; const [n, j] = num(str, i + 1 + (neg ? 1 : 0)); tr = neg ? -n : n; i = j; continue; }
        if (ch === 'l') { const [n, j] = mmlLen(str, i + 1, len); len = n; i = j; continue; }
        if (ch === '>') { oct++; i++; continue; }
        if (ch === '<') { oct--; i++; continue; }
        if (ch === '&') { slur = true; i++; continue; }
        if (ch === '^') { const [d, j] = mmlLen(str, i + 1, len); const last = ev[ev.length - 1]; if (last && last.t + last.full === t) { last.full += d; last.d = Math.max(1, Math.round(last.full * last.gate)); } t += d; i = j; continue; }
        if (ch === 'r') { const [d, j] = mmlLen(str, i + 1, len); t += d; i = j; continue; }
        if (ch in NOTE_PC) {
          let j = i + 1, pc = NOTE_PC[ch];
          while (str[j] === '+' || str[j] === '#' || str[j] === '-') { pc += str[j] === '-' ? -1 : 1; j++; }
          const [d, k] = mmlLen(str, j, len);
          ev.push({ t, full: d, d: Math.max(1, Math.round(d * (slur ? 1 : gate))), n: 12 * (oct + 1) + pc + tr, v: vol, gate: slur ? 1 : gate, legato: slur });
          if (slur && ev.length > 1) ev[ev.length - 2].d = ev[ev.length - 2].full;     // tie into this note
          slur = false; t += d; i = k; continue;
        }
        throw new Error(`MML: unexpected '${ch}' in "${str.slice(Math.max(0, i - 8), i + 8)}"`);
      }
    };
    const num = (str, i) => { let j = i, n = ''; while (j < str.length && /[0-9]/.test(str[j])) n += str[j++]; return [+n, j]; };
    run(s);
    for (const e of ev) e.legato = !!e.legato;
    return { events: ev, length: t };
  }

  // --------------------------------------------------------------------- song compiler --
  const baseName = (s) => s.replace(/\d+$/, '');
  function sectionChords(song, name) {
    let sec = song.sections[name];
    if (!sec) throw new Error('unknown section ' + name);
    let spec = sec.chords;
    if (typeof spec === 'string' && spec[0] === '=') spec = song.sections[spec.slice(1)].chords;
    const bars = spec.split('|').map((b) => b.trim().split(/\s+/).filter(Boolean).map(parseChord));
    if (bars.length !== sec.bars) throw new Error(`${song.title}/${name}: ${bars.length} chord bars for ${sec.bars} bars`);
    return bars;
  }
  const chordAt = (bars, b, step) => { const bar = bars[b]; return bar[Math.min(bar.length - 1, Math.floor(step * bar.length / 16))]; };
  function steps(pat) {                                       // '1^5-9.' -> [{sym:'1', up:12, hold:1}, ...]
    const out = [];
    for (let i = 0; i < pat.length; i++) {
      const c = pat[i];
      if (c === ' ') continue;
      if (c === '^' || c === '_') { out.push({ sym: pat[i + 1], shift: c === '^' ? 12 : -12 }); i++; continue; }
      out.push({ sym: c, shift: 0 });
    }
    return out;
  }
  function barPatterns(spec, nBars, what) {
    const list = spec.split('|').map((p) => steps(p.trim()));
    for (const p of list) if (p.length !== 16 && p.length !== 12) throw new Error(`${what}: pattern needs 16 or 12 steps, got ${p.length}`);
    return (b) => list[b % list.length];
  }
  function voiceLead(prev, ch, k, lo, hi) {
    const pcs = ch.iv.map((x) => (ch.root + x) % 12);
    const pri = [1, 3, 0, 4, 2, 5].map((i) => pcs[i]).filter((x) => x !== undefined);   // 3rd, 7th, root, 9th, 5th
    const chosen = []; for (const pc of pri) if (chosen.indexOf(pc) < 0 && chosen.length < k) chosen.push(pc);
    while (chosen.length < k) chosen.push(pcs[chosen.length % pcs.length]);
    const out = [];
    for (let v = 0; v < k; v++) {
      const target = prev ? prev[v] : lo + (hi - lo) * (v + 1) / (k + 1);
      let best = null, bd = 1e9;
      for (const pc of chosen) for (let n = lo; n <= hi; n++) if (n % 12 === pc && out.indexOf(n) < 0) { const d = Math.abs(n - target) + (out.some((o) => o % 12 === pc) ? 6 : 0); if (d < bd) { bd = d; best = n; } }
      out.push(best);
    }
    return out.sort((a, b) => a - b);
  }
  function compile(song) {
    const form = [], secs = [];
    let bar = 0, loopBar = null;
    for (const f of song.form) {
      if (f === '|:') { loopBar = bar; continue; }
      const s = song.sections[f]; if (!s) throw new Error(`${song.title}: unknown section ${f}`);
      secs.push({ name: f, bar, bars: s.bars, chords: sectionChords(song, f) }); bar += s.bars;
    }
    const endTick = bar * BAR, channels = [];
    // first chord of the following section (wrapping to the loop point) — target of 'A' approach notes
    const loopSec = secs.findIndex((s) => s.bar === loopBar);
    secs.forEach((s, i) => { const nx = secs[i + 1] || (loopSec >= 0 ? secs[loopSec] : null); s.next = nx ? nx.chords[0][0] : s.chords[0][0]; });
    const specFor = (part, name) => (part.by ? (part.by[name] !== undefined ? part.by[name] : part.by[baseName(name)] !== undefined ? part.by[baseName(name)] : part.by['*']) : null);
    const byName = {};
    for (const part of song.parts) {
      const nv = part.voices ? part.voices.length : 1;
      const chans = [];
      for (let v = 0; v < nv; v++) chans.push({ name: part.name + (nv > 1 ? v : ''), type: part.voices ? part.voices[v] : part.type, patch: part.patch, pan: part.voices ? (part.pans ? part.pans[v] : part.pan || 0) : (part.pan || 0), events: [] });
      if (part.copy) {
        const src = byName[part.copy]; if (!src) throw new Error('copy of unknown part ' + part.copy);
        const dl = (part.delay || 3) * STEP;
        for (const e of src[0].events) chans[0].events.push(Object.assign({}, e, { t: e.t + dl, v: e.v + (part.vol || -3), patch: part.patch, n: e.n + (part.transpose || 0) }));
      } else {
        let prevVoicing = null;
        for (const sec of secs) {
          const spec = specFor(part, sec.name);
          if (!spec) continue;
          const t0 = sec.bar * BAR, vol = spec.vol !== undefined ? spec.vol : part.vol, patch = spec.patch || part.patch;
          const oct = spec.oct !== undefined ? spec.oct : part.oct, gate = spec.gate !== undefined ? spec.gate : (part.gate !== undefined ? part.gate : 0.9);
          if (spec.mml !== undefined) {
            const r = parseMML(spec.mml, { vol, gate });
            if (r.length !== sec.bars * BAR) throw new Error(`${song.title}/${part.name}/${sec.name}: MML is ${r.length / BAR} bars, section has ${sec.bars}`);
            for (const e of r.events) chans[0].events.push({ t: t0 + e.t, d: e.d, n: e.n, v: e.v, patch, legato: e.legato });
            continue;
          }
          const kind = spec.bass ? 'bass' : spec.arp ? 'arp' : spec.chord ? 'chord' : spec.drums ? 'drums' : null;
          const pat = barPatterns(spec[kind], sec.bars, `${song.title}/${part.name}/${sec.name}`);
          for (let b = 0; b < sec.bars; b++) {
            const p = pat(b), nSteps = p.length, step = BAR / nSteps, bt = t0 + b * BAR;
            for (let i = 0; i < nSteps; i++) {
              const st = p[i]; if (st.sym === '-' || st.sym === '.') continue;
              let hold = 1; while (i + hold < nSteps && p[i + hold].sym === '-') hold++;
              const t = bt + i * step, d = Math.max(3, Math.round(hold * step * gate)), ch = chordAt(sec.chords, b, i * 16 / nSteps);
              if (kind === 'drums') { chans[0].events.push({ t, d: step, drum: st.sym, v: vol }); continue; }
              const baseC = 12 * (oct + 1);
              if (kind === 'bass') {
                const root = baseC + ch.bass, ghost = st.sym !== st.sym.toUpperCase();   // lower case = ghost note
                let n;
                switch (st.sym.toUpperCase()) {
                  case 'R': n = root; break;
                  case 'O': n = root + 12; break;
                  case 'F': n = baseC + ch.root + tone(ch, '5'); if (n > root + 9) n -= 12; break;
                  case 'T': n = baseC + ch.root + tone(ch, '3'); break;
                  case 'S': n = baseC + ch.root + tone(ch, '7'); break;
                  case 'A': { const nb = b + 1 < sec.bars ? sec.chords[b + 1][0] : sec.next; n = baseC + nb.bass - 1; if (n < root - 6) n += 12; break; }
                  default: throw new Error('bass symbol ' + st.sym);
                }
                chans[0].events.push({ t, d: ghost ? Math.min(d, STEP) : d, n: n + st.shift, v: vol - (ghost ? 4 : 0), patch });
              } else if (kind === 'arp') {
                chans[0].events.push({ t, d, n: baseC + ch.root + tone(ch, st.sym) + st.shift, v: vol, patch });
              } else if (kind === 'chord') {
                const vc = voiceLead(prevVoicing, ch, nv, spec.lo || part.lo || 55, spec.hi || part.hi || 76);
                prevVoicing = vc;
                for (let v = 0; v < nv; v++) chans[v].events.push({ t, d, n: vc[v], v: vol + (part.voices[v] === 'psg' ? (part.psgVol || 0) : 0), patch: (spec.patches || part.patches || [])[v] || patch });
              }
            }
          }
        }
      }
      for (const c of chans) c.events.sort((a, b) => a.t - b.t);
      byName[part.name] = chans;
      channels.push(...chans);
    }
    return { title: song.title, bpm: song.bpm, swing: song.swing || 0, loopTick: loopBar === null ? null : loopBar * BAR, endTick, channels, sections: secs };
  }

  // ------------------------------------------------------------------------- renderer --
  const VOICES = { fm: FMVoice, psg: SquareVoice, noise: NoiseVoice, dac: DACVoice };
  class SongRenderer {
    constructor(song, sr, patches) {
      this.song = song; this.sr = sr; this.c = compile(song);
      const spt = sr * 60 / (song.bpm * PPQ), sw = (this.c.swing || 0) * STEP;
      const at = (tick) => Math.round((tick + ((tick % (2 * STEP)) === STEP ? sw : 0)) * spt);
      this.loopStart = this.c.loopTick === null ? null : at(this.c.loopTick);
      this.loopEnd = at(this.c.endTick);
      this.tail = Math.round(sr * (song.tail || 1.5));
      this.length = this.loopEnd + this.tail;
      this.pos = 0;
      this.chans = this.c.channels.map((ch) => {
        const P = (name) => { const p = patches[name]; if (!p) throw new Error(`${song.title}: unknown patch ${name}`); return p; };
        const first = ch.events.find((e) => e.patch) || {};
        const voice = new VOICES[ch.type](ch.type === 'noise' ? patches.hats : P(first.patch || ch.patch || (ch.type === 'dac' ? 'drums' : '')) || {}, sr);
        const acts = [];
        for (const e of ch.events) {
          const s = at(e.t);
          acts.push({ s, on: true, e });
          if (!e.drum) acts.push({ s: Math.max(s + 1, at(e.t + e.d)), on: false, e });
        }
        acts.sort((a, b) => a.s - b.s || (b.on ? 1 : 0) - (a.on ? 1 : 0));
        const pan = ch.pan || 0;
        return { ch, voice, acts, idx: 0, cur: null, gl: Math.min(1, 1 - pan), gr: Math.min(1, 1 + pan), patchName: null, P };
      });
    }
    // render [this.pos, upto) into L/R (Float32Arrays at least this.length long)
    render(L, R, upto) {
      upto = Math.min(upto, this.length);
      for (const c of this.chans) {
        let s = this.pos;
        while (s < upto) {
          const a = c.acts[c.idx];
          const next = a ? Math.min(a.s, upto) : upto;
          if (next > s && (c.voice.active() || c.cur)) c.voice.render(L, R, s, next, c.gl, c.gr);
          s = next;
          if (a && a.s <= s && s < upto + 1 && a.s < upto) {
            c.idx++;
            const e = a.e;
            if (a.on) {
              if (e.drum) c.voice.hit(e.drum, (15 - e.v) * 2);
              else {
                if (e.patch && e.patch !== c.patchName) { c.voice.setPatch(c.P(e.patch)); c.patchName = e.patch; }
                c.voice.noteOn(e.n, (15 - e.v) * 2, e.legato, e.d >= PPQ); c.cur = e;
              }
            } else if (c.cur === e) { c.voice.noteOff(); c.cur = null; }
          } else if (!a || a.s >= upto) break;
        }
      }
      this.pos = upto;
      return this.pos >= this.length;
    }
    // fold the release tail into the loop start (seamless loop), apply the console's output low-pass
    // (Model 1 Genesis-style roll-off: 2-pole at ~9 kHz) and normalise; returns the final length
    finish(L, R) {
      let n = this.length;
      if (this.loopStart !== null) {
        for (let i = 0; i < this.tail; i++) { L[this.loopStart + i] += L[this.loopEnd + i]; R[this.loopStart + i] += R[this.loopEnd + i]; }
        n = this.loopEnd;
      }
      const w = 2 * Math.PI * Math.min(9000, this.sr * 0.42) / this.sr, al = Math.sin(w) / (2 * Math.SQRT1_2), cw = Math.cos(w), a0 = 1 + al;
      const b0 = (1 - cw) / 2 / a0, b1 = (1 - cw) / a0, a1 = -2 * cw / a0, a2 = (1 - al) / a0;
      for (const X of [L, R]) {
        let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
        const run = (from, to, write) => { for (let i = from; i < to; i++) { const x = X[i], y = b0 * x + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; if (write) X[i] = y; } };
        if (this.loopStart !== null) run(Math.max(this.loopStart, n - 512), n, false);   // warm up on the loop's end so the seam stays continuous
        if (this.loopStart !== null) { const s = x1, t = x2, u = y1, v = y2; run(0, this.loopStart, true); x1 = s; x2 = t; y1 = u; y2 = v; run(this.loopStart, n, true); }
        else run(0, n, true);
      }
      let peak = 1e-9, sum = 0;
      for (let i = 0; i < n; i++) { const a = Math.abs(L[i]), b = Math.abs(R[i]); if (a > peak) peak = a; if (b > peak) peak = b; sum += L[i] * L[i] + R[i] * R[i]; }
      const rms = Math.sqrt(sum / (2 * n)) || 1e-9;
      const g = Math.min(0.92 / peak, (this.song.loudness || 0.2) / rms);
      for (let i = 0; i < n; i++) {
        let a = L[i] * g, b = R[i] * g;
        if (a > 0.9) a = 0.9 + 0.1 * Math.tanh((a - 0.9) / 0.1); else if (a < -0.9) a = -0.9 + 0.1 * Math.tanh((a + 0.9) / 0.1);
        if (b > 0.9) b = 0.9 + 0.1 * Math.tanh((b - 0.9) / 0.1); else if (b < -0.9) b = -0.9 + 0.1 * Math.tanh((b + 0.9) / 0.1);
        L[i] = a; R[i] = b;
      }
      this.finalLength = n;
      return n;
    }
  }

  G.Synth = { PPQ, STEP, BAR, SongRenderer, compile, parseMML, parseChord, drumKit, mtof,
    // convenience: render a whole song synchronously into new Float32Arrays
    renderSong(song, sr, patches) {
      const r = new SongRenderer(song, sr, patches), L = new Float32Array(r.length), R = new Float32Array(r.length);
      r.render(L, R, r.length);
      const n = r.finish(L, R);
      return { left: L.subarray(0, n), right: R.subarray(0, n), sampleRate: sr, loopStart: r.loopStart, length: n };
    },
  };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
