// audio.js — Web Audio synthesized SFX and a small original chiptune sequencer (no sampled assets).
(function (G) {
  'use strict';
  const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);

  class Audio {
    constructor() { this.ctx = null; this.muted = false; this.pending = 'level'; this.track = null; this.timer = null; this.step = 0; this.nextTime = 0; }
    resume() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.5; this.master.connect(this.ctx.destination);
        this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master);
        this.musBus = this.ctx.createGain(); this.musBus.gain.value = 0.55; this.musBus.connect(this.master);
        const len = this.ctx.sampleRate * 0.5, buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
        if (this.pending) this.music(this.pending);
      } else if (this.ctx.state === 'suspended') this.ctx.resume();
    }
    toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.5; }

    // ---- primitives ---------------------------------------------------------
    tone(o) {
      const c = this.ctx, t0 = c.currentTime + (o.delay || 0), dur = o.dur || 0.1;
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = o.type || 'square';
      osc.frequency.setValueAtTime(o.f0, t0);
      if (o.f1) { if (o.lin) osc.frequency.linearRampToValueAtTime(o.f1, t0 + dur); else osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + dur); }
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(o.vol || 0.1, t0 + (o.att || 0.005));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(o.bus || this.sfxBus);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
    }
    noise(o) {
      const c = this.ctx, t0 = c.currentTime + (o.delay || 0), dur = o.dur || 0.1;
      const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const f = c.createBiquadFilter(); f.type = o.hp ? 'highpass' : 'lowpass'; f.frequency.value = o.freq || 2000;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(o.vol || 0.1, t0 + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(o.bus || this.sfxBus);
      src.start(t0); src.stop(t0 + dur + 0.02);
    }

    // ---- SFX -------------------------------------------------------------------
    play(name) {
      if (name.indexOf('music:') === 0) { this.music(name.slice(6)); return; }
      if (!this.ctx || this.muted) return;
      const T = (o) => this.tone(o), N = (o) => this.noise(o);
      switch (name) {
        case 'ring': T({ f0: 1976, dur: 0.07, vol: 0.08 }); T({ f0: 2637, dur: 0.18, vol: 0.08, delay: 0.07 }); break;
        case 'jump': T({ f0: 420, f1: 900, dur: 0.16, vol: 0.09 }); break;
        case 'roll': N({ dur: 0.12, vol: 0.05, freq: 1500 }); T({ f0: 300, f1: 160, dur: 0.1, vol: 0.04, type: 'triangle' }); break;
        case 'skid': N({ dur: 0.08, vol: 0.04, freq: 3000, hp: true }); break;
        case 'spindash': T({ f0: 200, f1: 520, dur: 0.18, vol: 0.08, type: 'sawtooth' }); N({ dur: 0.15, vol: 0.03, freq: 1200 }); break;
        case 'dashrelease': T({ f0: 500, f1: 150, dur: 0.3, vol: 0.08, type: 'sawtooth' }); N({ dur: 0.25, vol: 0.05, freq: 2500 }); break;
        case 'spring': T({ f0: 300, f1: 1400, dur: 0.22, vol: 0.1, type: 'triangle' }); T({ f0: 600, f1: 1800, dur: 0.18, vol: 0.05, delay: 0.03 }); break;
        case 'hurt': T({ f0: 500, f1: 120, dur: 0.35, vol: 0.1, type: 'sawtooth' }); break;
        case 'ringloss': for (let i = 0; i < 6; i++) T({ f0: 1500 + i * 180, f1: 900, dur: 0.1, vol: 0.05, delay: i * 0.025 }); N({ dur: 0.2, vol: 0.04, freq: 4000, hp: true }); break;
        case 'die': T({ f0: 400, f1: 80, dur: 0.6, vol: 0.12, type: 'square' }); T({ f0: 300, f1: 60, dur: 0.6, vol: 0.08, type: 'sawtooth', delay: 0.05 }); break;
        case 'badnik': N({ dur: 0.2, vol: 0.12, freq: 1800 }); T({ f0: 220, f1: 60, dur: 0.2, vol: 0.1, type: 'square' }); break;
        case 'explosion': N({ dur: 0.45, vol: 0.14, freq: 900 }); T({ f0: 120, f1: 40, dur: 0.4, vol: 0.1, type: 'triangle' }); break;
        case 'shatter': N({ dur: 0.25, vol: 0.1, freq: 5000, hp: true }); for (let i = 0; i < 4; i++) T({ f0: 2200 + i * 400, f1: 1500, dur: 0.08, vol: 0.03, delay: i * 0.02 }); break;
        case 'freeze': N({ dur: 0.3, vol: 0.08, freq: 6000, hp: true }); T({ f0: 1800, f1: 2600, dur: 0.25, vol: 0.05, type: 'triangle' }); break;
        case 'shoot': T({ f0: 900, f1: 300, dur: 0.15, vol: 0.06, type: 'square' }); break;
        case 'thud': N({ dur: 0.12, vol: 0.1, freq: 400 }); T({ f0: 90, f1: 50, dur: 0.12, vol: 0.1, type: 'triangle' }); break;
        case 'monitor': N({ dur: 0.15, vol: 0.08, freq: 1500 }); T({ f0: 700, f1: 200, dur: 0.15, vol: 0.06 }); break;
        case 'shield': T({ f0: 400, f1: 800, dur: 0.2, vol: 0.06, type: 'triangle' }); T({ f0: 800, f1: 1200, dur: 0.2, vol: 0.05, type: 'triangle', delay: 0.1 }); break;
        case 'shoes': for (let i = 0; i < 4; i++) T({ f0: 600 + i * 200, dur: 0.08, vol: 0.06, delay: i * 0.06 }); break;
        case 'checkpoint': T({ f0: 1047, dur: 0.1, vol: 0.08 }); T({ f0: 1568, dur: 0.1, vol: 0.08, delay: 0.1 }); T({ f0: 2093, dur: 0.2, vol: 0.08, delay: 0.2 }); break;
        case '1up': [784, 988, 1175, 1568, 1175, 1568, 1976].forEach((f, i) => T({ f0: f, dur: 0.12, vol: 0.08, delay: i * 0.09 })); break;
        case 'bosshit': N({ dur: 0.15, vol: 0.1, freq: 2500, hp: true }); T({ f0: 350, f1: 90, dur: 0.25, vol: 0.12, type: 'square' }); T({ f0: 1200, f1: 400, dur: 0.1, vol: 0.05 }); break;
        case 'capsule': N({ dur: 0.3, vol: 0.1, freq: 1200 }); [523, 659, 784, 1047].forEach((f, i) => T({ f0: f, dur: 0.15, vol: 0.07, delay: 0.1 + i * 0.08 })); break;
        case 'tally': T({ f0: 1400, dur: 0.04, vol: 0.05 }); break;
        case 'tallydone': T({ f0: 1047, dur: 0.1, vol: 0.08 }); T({ f0: 1319, dur: 0.1, vol: 0.08, delay: 0.1 }); T({ f0: 1568, dur: 0.3, vol: 0.08, delay: 0.2 }); break;
        case 'pause': T({ f0: 880, dur: 0.06, vol: 0.06 }); T({ f0: 1109, dur: 0.1, vol: 0.06, delay: 0.06 }); break;
        case 'transform': [523, 659, 784, 1047, 1319, 1568, 2093, 2637].forEach((f, i) => T({ f0: f, dur: 0.3, vol: 0.07, delay: i * 0.055 })); N({ dur: 0.6, vol: 0.04, freq: 5000, hp: true }); break;
      }
    }

    // ---- music ----------------------------------------------------------------
    music(kind) {
      this.pending = kind;
      if (!this.ctx) return;
      this.stopMusic();
      if (kind === 'stop') return;
      if (kind === 'clear') { this.jingle([[76, 0], [79, 0.12], [83, 0.24], [88, 0.36], [86, 0.6], [88, 0.72], [91, 0.9]], 0.22); return; }
      if (kind === 'gameover') { this.jingle([[71, 0], [69, 0.25], [67, 0.5], [66, 0.75], [62, 1.1]], 0.45, 'sawtooth'); return; }
      this.track = TRACKS[kind] || TRACKS.level;
      this.step = 0; this.nextTime = this.ctx.currentTime + 0.05;
      this.timer = setInterval(() => this.schedule(), 25);
    }
    stopMusic() { if (this.timer) { clearInterval(this.timer); this.timer = null; } this.track = null; }
    jingle(notes, dur, type) {
      for (const [n, d] of notes) this.tone({ f0: mtof(n), dur, vol: 0.09, delay: d, type: type || 'square', bus: this.musBus });
    }
    schedule() {
      const c = this.ctx, tr = this.track; if (!tr) return;
      const spb = 60 / tr.bpm / 4; // seconds per 16th
      while (this.nextTime < c.currentTime + 0.12) {
        const i = this.step, t = this.nextTime - c.currentTime;
        const lead = tr.lead[i % tr.lead.length], bass = tr.bass[i % tr.bass.length], arp = tr.arp ? tr.arp[i % tr.arp.length] : 0;
        if (lead) this.tone({ f0: mtof(lead), dur: spb * (tr.leadLen || 1.6), vol: 0.07, type: 'square', delay: t, bus: this.musBus, att: 0.01 });
        if (bass) this.tone({ f0: mtof(bass), dur: spb * 1.8, vol: 0.11, type: 'triangle', delay: t, bus: this.musBus });
        if (arp) this.tone({ f0: mtof(arp), dur: spb * 0.9, vol: 0.03, type: 'sawtooth', delay: t, bus: this.musBus });
        if (i % 2 === 0) this.noise({ dur: i % 4 === 0 ? 0.05 : 0.025, vol: i % 4 === 0 ? 0.035 : 0.02, freq: 6000, hp: true, delay: t, bus: this.musBus });
        if (tr.kick && i % 8 === 0) this.tone({ f0: 110, f1: 40, dur: 0.12, vol: 0.12, type: 'sine', delay: t, bus: this.musBus });
        this.nextTime += spb; this.step++;
      }
    }
  }

  // Original compositions (MIDI note numbers; 0 = rest; one entry per 16th note).
  const _ = 0;
  const TRACKS = {
    level: {
      bpm: 126, leadLen: 1.5,
      lead: [
        71, _, 74, _, 76, _, 78, _, 81, _, 78, _, 76, _, 74, _,
        76, _, _, _, 74, _, 71, _, _, _, _, _, 69, _, 71, _,
        71, _, 74, _, 76, _, 78, _, 83, _, 81, _, 78, _, 76, _,
        78, _, _, _, 76, _, 74, _, 71, _, _, _, _, _, _, _,
        74, _, 76, _, 78, _, 81, _, 83, _, _, _, 81, _, 78, _,
        76, _, _, _, 78, _, 74, _, 71, _, _, _, 69, _, 66, _,
        69, _, 71, _, 74, _, 76, _, 78, _, 76, _, 74, _, 71, _,
        69, _, _, _, 71, _, _, _, _, _, _, _, _, _, _, _,
      ],
      bass: [
        47, _, _, _, 47, _, 59, _, 47, _, _, _, 54, _, 55, _,
        43, _, _, _, 43, _, 55, _, 43, _, _, _, 50, _, 52, _,
        45, _, _, _, 45, _, 57, _, 45, _, _, _, 52, _, 54, _,
        42, _, _, _, 42, _, 54, _, 45, _, _, _, 47, _, 50, _,
      ],
      arp: [
        _, 83, _, 86, _, 90, _, 86, _, 83, _, 86, _, 90, _, 86,
        _, 79, _, 83, _, 86, _, 83, _, 79, _, 83, _, 86, _, 83,
        _, 81, _, 84, _, 88, _, 84, _, 81, _, 84, _, 88, _, 84,
        _, 78, _, 81, _, 85, _, 81, _, 78, _, 81, _, 85, _, 81,
      ],
    },
    boss: {
      bpm: 160, leadLen: 1.2, kick: true,
      lead: [
        64, _, 64, _, 67, _, 64, _, 70, _, 69, _, 67, _, 64, _,
        62, _, 62, _, 64, _, 62, _, 59, _, _, _, 62, _, 64, _,
        64, _, 64, _, 67, _, 64, _, 70, _, 72, _, 70, _, 67, _,
        69, _, _, _, 67, _, 64, _, 62, _, _, _, _, _, _, _,
      ],
      bass: [
        40, 40, _, 40, _, 40, 43, _, 40, 40, _, 40, _, 46, 45, _,
        38, 38, _, 38, _, 38, 41, _, 38, 38, _, 38, _, 43, 41, _,
      ],
      arp: [
        _, 76, 79, 82, _, 76, 79, 82, _, 76, 79, 82, _, 76, 79, 82,
        _, 74, 77, 81, _, 74, 77, 81, _, 74, 77, 81, _, 74, 77, 81,
      ],
    },
    super: {   // bright, driving Super Sonic theme
      bpm: 150, leadLen: 1.3, kick: true,
      lead: [
        76, _, 76, _, 80, _, 83, _, 88, _, _, _, 83, _, 80, _,
        81, _, 80, _, 76, _, 80, _, 83, _, _, _, _, _, _, _,
        76, _, 76, _, 80, _, 83, _, 88, _, _, _, 90, _, 88, _,
        83, _, 81, _, 80, _, 76, _, 73, _, _, _, 76, _, _, _,
      ],
      bass: [
        40, _, 40, 52, _, 40, _, 47, 40, _, 40, 52, _, 40, _, 47,
        45, _, 45, 57, _, 45, _, 52, 47, _, 47, 59, _, 47, _, 54,
      ],
      arp: [
        _, 80, 83, 88, _, 80, 83, 88, _, 80, 83, 88, _, 80, 83, 88,
        _, 81, 85, 88, _, 81, 85, 88, _, 83, 86, 90, _, 83, 86, 90,
      ],
    },
  };

  G.Audio = Audio;
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
