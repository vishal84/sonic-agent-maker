// audio.js — Web Audio output: synthesized SFX, and the Genesis-style FM soundtrack (js/synth.js +
// js/soundtrack.js) rendered to PCM in the background and played as looping buffers. Jingles (act
// clear, game over) replace the music; the 1-up jingle interrupts it and the music then resumes.
(function (G) {
  'use strict';

  class Audio {
    constructor() {
      this.ctx = null; this.muted = false; this.pending = 'title'; this.cur = null; this.resumeTimer = null;
      this.bank = new MusicBank(); this.bank.start(() => this.pending);
    }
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
      const f = c.createBiquadFilter(); f.type = o.hp ? 'highpass' : (o.bp ? 'bandpass' : 'lowpass');
      f.frequency.setValueAtTime(o.freq || 2000, t0);
      if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(40, o.f1), t0 + dur);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(o.vol || 0.1, t0 + (o.att || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(o.bus || this.sfxBus);
      src.start(t0); src.stop(t0 + dur + 0.02);
    }
    fm(o) {
      const c = this.ctx, t0 = c.currentTime + (o.delay || 0), dur = o.dur || 0.3;
      const car = c.createOscillator(), mod = c.createOscillator(), modG = c.createGain(), g = c.createGain();
      car.type = o.type || 'sine'; mod.type = o.modType || 'sine';
      car.frequency.setValueAtTime(o.f0, t0);
      if (o.fMid) car.frequency.exponentialRampToValueAtTime(Math.max(20, o.fMid), t0 + dur * (o.midAt || 0.45));
      if (o.f1) car.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t0 + dur);
      mod.frequency.setValueAtTime(o.modF || 7, t0);
      if (o.modF1) mod.frequency.exponentialRampToValueAtTime(Math.max(0.5, o.modF1), t0 + dur);
      modG.gain.setValueAtTime(o.depth || 40, t0);
      if (o.depth1 !== undefined) modG.gain.linearRampToValueAtTime(o.depth1, t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(o.vol || 0.08, t0 + (o.att || 0.02));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      mod.connect(modG); modG.connect(car.frequency); car.connect(g); g.connect(o.bus || this.sfxBus);
      mod.start(t0); car.start(t0); mod.stop(t0 + dur + 0.02); car.stop(t0 + dur + 0.02);
    }

    // ---- SFX -------------------------------------------------------------------
    play(name) {
      if (name.indexOf('music:') === 0) { this.music(name.slice(6)); return; }
      if (!this.ctx || this.muted) return;
      const T = (o) => this.tone(o), N = (o) => this.noise(o), F = (o) => this.fm(o);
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
        case 'shield_bubble':
          F({ f0: 360, fMid: 780, midAt: 0.55, f1: 1120, dur: 0.28, vol: 0.085, type: 'sine', modF: 18, modF1: 28, depth: 70, depth1: 30, att: 0.01 });
          T({ f0: 520, f1: 1040, dur: 0.16, vol: 0.055, type: 'triangle', delay: 0.08 });
          break;
        case 'shield_thunder':
          N({ dur: 0.18, vol: 0.085, freq: 3800, f1: 1800, bp: true });
          T({ f0: 1480, f1: 620, dur: 0.09, vol: 0.07, type: 'square' });
          T({ f0: 980, f1: 2150, dur: 0.16, vol: 0.065, type: 'sawtooth', delay: 0.06 });
          break;
        case 'shield_flame':
          N({ dur: 0.28, vol: 0.1, freq: 2600, f1: 480 });
          T({ f0: 260, f1: 640, dur: 0.18, vol: 0.07, type: 'sawtooth' });
          N({ dur: 0.14, vol: 0.05, freq: 4200, hp: true, delay: 0.04 });
          break;
        case 'bubble_bounce':
          T({ f0: 520, f1: 220, dur: 0.06, vol: 0.09, type: 'sine' });
          T({ f0: 260, f1: 960, dur: 0.15, vol: 0.09, type: 'triangle', delay: 0.045 });
          break;
        case 'thunder_jump':
          N({ dur: 0.14, vol: 0.085, freq: 4800, f1: 2200, hp: true });
          T({ f0: 1240, f1: 2480, dur: 0.14, vol: 0.075, type: 'square' });
          T({ f0: 760, f1: 1560, dur: 0.12, vol: 0.05, type: 'triangle', delay: 0.03 });
          break;
        case 'flame_dash':
          N({ dur: 0.34, vol: 0.12, freq: 3200, f1: 520 });
          T({ f0: 540, f1: 160, dur: 0.28, vol: 0.085, type: 'sawtooth' });
          N({ dur: 0.18, vol: 0.06, freq: 4600, hp: true, delay: 0.02 });
          break;
        case 'shoes': for (let i = 0; i < 4; i++) T({ f0: 600 + i * 200, dur: 0.08, vol: 0.06, delay: i * 0.06 }); break;
        case 'checkpoint': T({ f0: 1047, dur: 0.1, vol: 0.08 }); T({ f0: 1568, dur: 0.1, vol: 0.08, delay: 0.1 }); T({ f0: 2093, dur: 0.2, vol: 0.08, delay: 0.2 }); break;
        case 'bonus_halo':
          [880, 1175, 1397, 1760, 2349, 2794].forEach((f, i) => T({ f0: f, dur: 0.14, vol: 0.065, type: i % 2 ? 'triangle' : 'square', delay: i * 0.038 }));
          N({ dur: 0.28, vol: 0.04, freq: 5200, hp: true, delay: 0.04 });
          break;
        case '1up': this.interrupt('oneup'); break;
        case 'bosshit': N({ dur: 0.15, vol: 0.1, freq: 2500, hp: true }); T({ f0: 350, f1: 90, dur: 0.25, vol: 0.12, type: 'square' }); T({ f0: 1200, f1: 400, dur: 0.1, vol: 0.05 }); break;
        case 'capsule': N({ dur: 0.3, vol: 0.1, freq: 1200 }); [523, 659, 784, 1047].forEach((f, i) => T({ f0: f, dur: 0.15, vol: 0.07, delay: 0.1 + i * 0.08 })); break;
        case 'tally': T({ f0: 1568, dur: 0.035, vol: 0.045 }); break;
        case 'tallydone':
          // Classic Genesis cash-register bell chime ("ka-ching!")
          T({ f0: 1568, dur: 0.075, vol: 0.085, type: 'square' });
          T({ f0: 2093, dur: 0.34, vol: 0.09, type: 'square', delay: 0.065 });
          T({ f0: 3136, dur: 0.36, vol: 0.055, type: 'triangle', delay: 0.065 });
          T({ f0: 4186, dur: 0.22, vol: 0.03, type: 'sine', delay: 0.07 });
          N({ dur: 0.08, vol: 0.035, freq: 5200, hp: true, delay: 0.065 });
          break;
        case 'pause': T({ f0: 880, dur: 0.06, vol: 0.06 }); T({ f0: 1109, dur: 0.1, vol: 0.06, delay: 0.06 }); break;
        case 'instashield': N({ dur: 0.14, vol: 0.09, freq: 3200, hp: true }); T({ f0: 1150, f1: 380, dur: 0.13, vol: 0.08, type: 'sawtooth' }); T({ f0: 760, f1: 1680, dur: 0.11, vol: 0.06, type: 'triangle', delay: 0.02 }); break;
        case 'emerald': [659, 784, 988, 1319, 1568, 1976].forEach((f, i) => T({ f0: f, dur: 0.18, vol: 0.07, delay: i * 0.045 })); break;
        case 'transform': [523, 659, 784, 1047, 1319, 1568, 2093, 2637].forEach((f, i) => T({ f0: f, dur: 0.3, vol: 0.07, delay: i * 0.055 })); N({ dur: 0.6, vol: 0.04, freq: 5000, hp: true }); break;
        case 'lava':
          N({ dur: 0.32, vol: 0.09, freq: 3800, f1: 1400, hp: true });
          N({ dur: 0.24, vol: 0.08, freq: 900, f1: 320 });
          T({ f0: 110, f1: 42, dur: 0.34, vol: 0.1, type: 'triangle' });
          T({ f0: 950, f1: 420, dur: 0.07, vol: 0.04, type: 'sawtooth', delay: 0.04 });
          break;
        case 'geyser':
          N({ dur: 0.48, vol: 0.12, freq: 320, f1: 3400, att: 0.06 });
          N({ dur: 0.38, vol: 0.06, freq: 2400, f1: 4800, hp: true, delay: 0.08 });
          T({ f0: 68, f1: 155, dur: 0.44, vol: 0.1, type: 'sawtooth', att: 0.05 });
          break;
        case 'crumble':
          N({ dur: 0.14, vol: 0.1, freq: 2600, hp: true });
          for (let i = 0; i < 3; i++) {
            N({ dur: 0.12, vol: 0.09 - i * 0.02, freq: 520 - i * 80, delay: i * 0.075 });
            T({ f0: 135 - i * 20, f1: 48, dur: 0.12, vol: 0.09 - i * 0.02, type: 'triangle', delay: i * 0.075 });
          }
          break;
        case 'quake':
          N({ dur: 0.72, vol: 0.13, freq: 220, f1: 110, att: 0.04 });
          T({ f0: 78, f1: 42, dur: 0.65, vol: 0.06, type: 'sawtooth', att: 0.03 });
          for (let i = 0; i < 4; i++) T({ f0: 64 - i * 4, f1: 34, dur: 0.22, vol: 0.11, type: 'triangle', delay: i * 0.14 });
          break;
        case 'slam':
          N({ dur: 0.26, vol: 0.14, freq: 650, f1: 160 });
          N({ dur: 0.1, vol: 0.08, freq: 3600, hp: true });
          T({ f0: 150, f1: 38, dur: 0.28, vol: 0.14, type: 'triangle' });
          T({ f0: 540, f1: 240, dur: 0.18, vol: 0.07, type: 'square' });
          T({ f0: 1180, f1: 890, dur: 0.22, vol: 0.05, type: 'sawtooth' });
          break;
        case 'fireball':
          T({ f0: 780, f1: 190, dur: 0.18, vol: 0.08, type: 'sawtooth' });
          N({ dur: 0.22, vol: 0.1, freq: 3400, f1: 650 });
          N({ dur: 0.12, vol: 0.05, freq: 4200, hp: true, delay: 0.02 });
          break;
        case 'switch':
          N({ dur: 0.045, vol: 0.09, freq: 4200, hp: true });
          T({ f0: 1580, f1: 640, dur: 0.04, vol: 0.08, type: 'square' });
          N({ dur: 0.055, vol: 0.08, freq: 3200, hp: true, delay: 0.045 });
          T({ f0: 2100, f1: 1180, dur: 0.045, vol: 0.07, type: 'triangle', delay: 0.045 });
          [587, 880, 1175, 1760].forEach((f, i) => T({ f0: f, dur: 0.14, vol: 0.07, type: i < 2 ? 'triangle' : 'square', delay: 0.08 + i * 0.045 }));
          break;
        case 'ghost':
          F({ f0: 540, fMid: 880, midAt: 0.4, f1: 370, dur: 0.62, vol: 0.085, type: 'sine', modF: 7.5, modF1: 5.2, depth: 52, depth1: 75, att: 0.08 });
          F({ f0: 810, fMid: 1320, midAt: 0.42, f1: 560, dur: 0.56, vol: 0.04, type: 'triangle', modF: 8.2, depth: 42, att: 0.1, delay: 0.03 });
          N({ dur: 0.48, vol: 0.045, freq: 1400, f1: 720, bp: true, att: 0.08 });
          break;
        case 'darkness':
          F({ f0: 195, f1: 42, dur: 0.72, vol: 0.09, type: 'sawtooth', modF: 18, modF1: 4, depth: 16, depth1: 4, att: 0.03 });
          T({ f0: 115, f1: 36, dur: 0.78, vol: 0.11, type: 'triangle', att: 0.04 });
          T({ f0: 320, f1: 72, dur: 0.24, vol: 0.055, type: 'square', delay: 0.08 });
          N({ dur: 0.65, vol: 0.07, freq: 520, f1: 95, att: 0.04 });
          break;
        case 'beam':
          F({ f0: 1180, fMid: 2950, midAt: 0.5, f1: 1640, dur: 0.44, vol: 0.075, type: 'triangle', modF: 26, modF1: 16, depth: 95, depth1: 45, att: 0.025 });
          T({ f0: 2100, f1: 3650, dur: 0.34, vol: 0.045, type: 'sine', delay: 0.03, att: 0.02 });
          N({ dur: 0.42, vol: 0.075, freq: 2400, f1: 6400, bp: true, att: 0.03 });
          N({ dur: 0.3, vol: 0.055, freq: 5200, hp: true, delay: 0.06 });
          break;
        case 'icecrash':
          N({ dur: 0.24, vol: 0.12, freq: 720, f1: 180 });
          T({ f0: 145, f1: 40, dur: 0.24, vol: 0.11, type: 'triangle' });
          N({ dur: 0.36, vol: 0.11, freq: 6200, f1: 2600, hp: true });
          [2480, 3320, 2890, 4150, 3640, 2240].forEach((f, i) => T({ f0: f, f1: f * 0.58, dur: 0.095, vol: 0.048 - i * 0.004, type: i % 2 ? 'triangle' : 'square', delay: i * 0.024 }));
          break;
        case 'jingle':
          [1568, 1976, 2349, 3136].forEach((f, i) => T({ f0: f, dur: 0.18, vol: 0.055, type: 'triangle', delay: i * 0.022 }));
          N({ dur: 0.14, vol: 0.035, freq: 6400, hp: true });
          break;
        case 'giftpop':
          N({ dur: 0.09, vol: 0.1, freq: 2400, hp: true });
          T({ f0: 260, f1: 680, dur: 0.08, vol: 0.09, type: 'triangle' });
          [1047, 1319, 1568, 2093].forEach((f, i) => T({ f0: f, dur: 0.14, vol: 0.06, type: i % 2 ? 'triangle' : 'square', delay: 0.04 + i * 0.035 }));
          break;
        case 'bumper':
          T({ f0: 360, f1: 1120, dur: 0.14, vol: 0.1, type: 'triangle' });
          T({ f0: 1568, f1: 2093, dur: 0.12, vol: 0.055, type: 'square', delay: 0.02 });
          break;
        case 'sleighbell':
          [2093, 2637, 3136, 3951, 2637, 3136].forEach((f, i) => T({ f0: f, dur: 0.11, vol: 0.05, type: 'triangle', delay: i * 0.032 }));
          N({ dur: 0.24, vol: 0.04, freq: 5800, hp: true });
          break;
      }
    }

    // ---- music ----------------------------------------------------------------
    music(kind) {
      this.pending = kind;
      if (this.resumeTimer) { clearTimeout(this.resumeTimer); this.resumeTimer = null; }
      this.resumeAfter = null;
      if (!this.ctx) return;
      this.stopMusic();
      if (kind === 'stop' || !G.Soundtrack.songs[kind]) return;
      this.startTrack(kind, 0);
    }
    startTrack(kind, offset, fadeIn) {
      const c = this.ctx, tr = this.bank.get(kind, c), t0 = c.currentTime + 0.02;
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = tr.buffer;
      if (tr.loopStart !== null) { src.loop = true; src.loopStart = tr.loopStart / tr.sampleRate; src.loopEnd = tr.length / tr.sampleRate; }
      if (fadeIn) { g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(1, t0 + fadeIn); }
      src.connect(g); g.connect(this.musBus);
      src.start(t0, offset);
      this.cur = { kind, src, track: tr, startedAt: t0 - offset };
      return tr;
    }
    stopMusic() { if (this.cur) { try { this.cur.src.stop(); } catch (e) { /* already stopped */ } this.cur = null; } }
    invalidateTrack(kind) {
      if (!kind || !this.bank) return;
      delete this.bank.done[kind];
      delete this.bank.jobs[kind];
      if (this.cur && this.cur.kind === kind && this.ctx && G.Soundtrack && G.Soundtrack.songs[kind]) {
        this.music(kind);
      } else if (this.bank && !this.bank.timer && G.Soundtrack && G.Soundtrack.songs[kind]) {
        this.bank.start(() => this.pending);
      }
    }
    // playback position of the current track in seconds (wrapped into the loop)
    position() {
      const cur = this.cur; if (!cur) return 0;
      const tr = cur.track, sr = tr.sampleRate, end = tr.length / sr;
      let t = this.ctx.currentTime - cur.startedAt;
      if (tr.loopStart !== null && t >= end) { const ls = tr.loopStart / sr; t = ls + (t - ls) % (end - ls); }
      return Math.max(0, Math.min(t, end));
    }
    // play a jingle instead of the music, then fade the music back in where it stopped (S3K 1-up)
    interrupt(kind) {
      if (!this.ctx) return;
      const looping = this.cur && G.Soundtrack.jingles.indexOf(this.cur.kind) < 0;
      const prev = looping ? { kind: this.cur.kind, at: this.position() } : this.resumeAfter || null;
      this.stopMusic();
      const tr = this.startTrack(kind, 0);
      if (this.resumeTimer) clearTimeout(this.resumeTimer);
      this.resumeAfter = prev;
      if (!prev) return;
      this.resumeTimer = setTimeout(() => {                  // at the jingle's last bar line; its tail keeps ringing
        this.resumeTimer = null; this.resumeAfter = null;
        if (this.cur && this.cur.kind === kind) { this.cur = null; this.startTrack(prev.kind, prev.at, 0.6); }
      }, tr.musicalEnd / tr.sampleRate * 1000);
    }
  }

  // Renders the soundtrack in the background (a few ms per tick, the requested song first) and
  // hands out AudioBuffers; a song that isn't finished when it's needed is completed synchronously.
  class MusicBank {
    constructor() { this.jobs = {}; this.done = {}; this.timer = null; }
    start(wanted) {
      this.wanted = wanted;
      const tick = () => {
        this.timer = null;
        const next = this.next();
        if (!next) return;
        const t0 = (typeof performance !== 'undefined' ? performance : Date).now();
        while ((typeof performance !== 'undefined' ? performance : Date).now() - t0 < 6) { if (this.step(next, 4096)) break; }
        this.timer = setTimeout(tick, 4);
      };
      this.timer = setTimeout(tick, 0);
    }
    next() {
      const priority = [this.wanted && this.wanted(), 'title', 'level', 'boss', 'icecap2', 'boss2', 'lava', 'lava_boss', 'lavareef2', 'lava_boss2', 'super', 'clear', 'oneup', 'gameover'];
      const order = priority.concat(Object.keys(G.Soundtrack.songs));
      return order.find((k) => k && G.Soundtrack.songs[k] && !this.done[k]) || null;
    }
    job(kind) {
      let j = this.jobs[kind];
      if (!j) {
        const r = new G.Synth.SongRenderer(G.Soundtrack.songs[kind], G.Soundtrack.sampleRate, G.Soundtrack.patches);
        j = this.jobs[kind] = { r, L: new Float32Array(r.length), R: new Float32Array(r.length) };
      }
      return j;
    }
    // render up to n more samples of a song; returns true when it is complete
    step(kind, n) {
      if (this.done[kind]) return true;
      const j = this.job(kind), r = j.r;
      if (!r.render(j.L, j.R, r.pos + n)) return false;
      const len = r.finish(j.L, j.R);
      // keep 16-bit PCM until an AudioBuffer is needed (half the memory of Float32)
      const q = (x) => { const o = new Int16Array(len); for (let i = 0; i < len; i++) o[i] = Math.round(x[i] * 32767); return o; };
      this.done[kind] = { L: q(j.L), R: q(j.R), length: len, loopStart: r.loopStart, musicalEnd: r.loopEnd, sampleRate: r.sr, buffer: null };
      delete this.jobs[kind];
      return true;
    }
    get(kind, ctx) {
      while (!this.step(kind, 1 << 16)) { /* finish synchronously */ }
      const d = this.done[kind];
      if (!d.buffer) {
        const buf = ctx.createBuffer(2, d.length, d.sampleRate);
        for (const [ch, src] of [[0, d.L], [1, d.R]]) { const o = buf.getChannelData(ch); for (let i = 0; i < d.length; i++) o[i] = src[i] / 32767; }
        d.buffer = buf; d.L = d.R = null;
      }
      return d;
    }
  }

  G.Audio = Audio;
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
