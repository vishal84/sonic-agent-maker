// soundtrack.js — the game's music: FM/PSG instrument patches and original songs written in the
// style of the Sega Genesis Sonic 3 & Knuckles soundtrack (no SEGA melodies are reproduced). Each
// song's tempo (onset autocorrelation) and key centre (bass-root motion + chroma) were measured from
// the matching reference track on the sonichq.net track list (`ref`) with tools/analyze_reference.py;
// test/music_test.js checks the songs against them. Rendered by js/synth.js.
//
// Song format: sections = chord charts (bars split by '|'; several chords share a bar evenly);
// form = section order, '|:' marks the loop point; parts = one entry per instrument:
//   bass  16-step pattern: R root, O octave, F fifth, T third, S seventh, A approach note,
//         '-' hold, '.' rest (several bars: 'pattern|pattern|...', cycled)
//   arp   16-step pattern of chord tones 1 3 5 7 9 8(octave); '^' / '_' shift an octave
//   chord X = strike the chord (voice-led over the part's voices), '-' hold, '.' rest
//   drums k kick, s snare, t m f toms, p clap, c crash, i j timpani (DAC); h o hats (PSG noise);
//         upper case = accent
//   mml   melody for the section (see js/synth.js parseMML); copy: echo of another part
(function (G) {
  'use strict';
  const op = (mul, tl, ar, d1, sl, d2, rr, dt, ks, kl) => ({ mul, tl, ar, d1, sl, d2, rr, dt: dt || 0, ks: ks || 0, kl: kl || 0 });

  // ------------------------------------------------------------------------------ patches --
  // FM ops: op(mul, total level dB, attack ms, decay dB/s, sustain level dB, sustain decay dB/s,
  // release dB/s, detune cents, rate key scaling, level key scaling dB/octave above C4). Algorithms as on
  // the YM2612 (op1 has the feedback).
  const P = {
    slapBass: { alg: 4, fb: 6, ops: [op(1, 10, 0, 300, 20, 30, 900), op(1, 0, 0, 60, 12, 40, 900), op(3, 12, 0, 1200, 60, 0, 1200), op(2, 6, 0, 120, 20, 60, 900, 4)] },
    pluckBass: { alg: 0, fb: 5, ops: [op(1, 30, 0, 60, 12, 10, 300), op(1, 24, 0, 400, 26, 20, 400), op(2, 22, 0, 900, 34, 0, 500), op(1, 0, 0, 60, 18, 40, 700)] },
    ePiano: { alg: 4, fb: 0, ops: [op(14, 34, 0, 400, 80, 0, 400), op(1, 2, 0, 18, 22, 8, 220, 0, 1), op(1, 26, 0, 50, 24, 4, 220), op(1, 4, 0, 18, 18, 8, 220, 6, 1)] },
    clav: { alg: 4, fb: 3, ops: [op(3, 22, 0, 300, 40, 20, 400), op(1, 3, 0, 50, 24, 20, 400), op(5, 28, 0, 600, 60, 0, 500), op(2, 10, 0, 80, 28, 20, 400, 5)] },
    iceLead: { alg: 4, fb: 3, glide: 12, scoop: -40, scoopMs: 45, vib: { depth: 20, rate: 5.5, delay: 240 }, ops: [op(1, 20, 4, 40, 8, 4, 160, 0, 0, 4), op(1, 1, 3, 5, 5, 3, 170, 0, 0, 3), op(3, 26, 0, 60, 26, 8, 200, 0, 0, 6), op(1, 7, 0, 20, 12, 6, 160, 6, 0, 3)] },
    iceBell: { alg: 4, fb: 0, vib: { depth: 9, rate: 5.2, delay: 260 }, ops: [op(7, 24, 0, 40, 30, 12, 60), op(2, 7, 0, 16, 26, 6, 40), op(1, 30, 0, 20, 30, 4, 40), op(1, 4, 2, 6, 12, 3, 50, 3)] },
    strings: { alg: 5, fb: 3, vib: { depth: 12, rate: 5.5, delay: 350 }, ops: [op(1, 25, 200, 0, 0, 0, 80), op(1, 6, 160, 1, 2, 0, 60, -7), op(2, 17, 200, 1, 2, 0, 60, 5), op(1, 7, 180, 1, 2, 0, 60, 8)] },
    brass: { alg: 4, fb: 6, ops: [op(1, 16, 25, 30, 6, 8, 200), op(1, 0, 6, 8, 4, 4, 220), op(1, 20, 30, 20, 6, 6, 200), op(1, 4, 8, 8, 4, 4, 220, 7)] },
    brassLead: { alg: 4, fb: 6, glide: 18, scoop: -50, scoopMs: 50, vib: { depth: 14, rate: 6, delay: 150 }, ops: [op(1, 20, 20, 24, 6, 4, 140, 0, 0, 2), op(1, 0, 4, 6, 4, 2, 160, 0, 0, 2), op(1, 24, 25, 16, 6, 4, 140, 0, 0, 2), op(1, 5, 6, 6, 4, 2, 160, 7, 0, 2)] },
    synthLead: { alg: 4, fb: 4, glide: 15, scoop: -40, scoopMs: 45, vib: { depth: 22, rate: 5.8, delay: 200 }, ops: [op(1, 21, 0, 10, 6, 2, 120, 0, 0, 2), op(1, 0, 2, 4, 4, 2, 140, 0, 0, 2), op(1, 24, 0, 12, 8, 2, 120, 0, 0, 2), op(1, 5, 2, 4, 6, 2, 140, 7, 0, 2)] },
    // PSG square tones (single envelope) and the noise kit for hi-hats
    psgArp: { tl: 5, ar: 0, d1: 90, sl: 24, d2: 30, rr: 200 },
    psgEcho: { tl: 8, ar: 0, d1: 10, sl: 8, d2: 3, rr: 70 },
    psgPad: { tl: 9, ar: 40, d1: 4, sl: 6, d2: 1, rr: 40 },
    hats: { h: { rate: 12000, tl: 8, ar: 0, d1: 1100, sl: 96, rr: 900 }, o: { rate: 12000, tl: 8, ar: 0, d1: 260, sl: 96, rr: 400 }, x: { rate: 11000, tl: 8, ar: 0, d1: 40, sl: 96, rr: 200 } },
    drums: {},
  };

  const chordsPart = (by, extra) => Object.assign({ name: 'chords', voices: ['fm', 'fm', 'psg'], pans: [-1, 1, 0], patch: 'ePiano', patches: [null, null, 'psgPad'], vol: 10, psgVol: -3, lo: 60, hi: 79, by }, extra || {});

  // --------------------------------------------------------------------------------- songs --
  const S = {};

  // Level — reference: Ice Cap Zone Act 1/2 (≈138.75 BPM, key centre C, bass roots C–Bb–Ab–Bb,
  // mellow FM bells + slap bass, PSG arps/echo, kick 1-7-9 / snare 5-13 groove).
  S.level = {
    title: 'Ice Cap Zone Act 3', bpm: 138, swing: 0.28, loudness: 0.14,
    ref: { track: 'Ice Cap Act 1 / Act 2', file: '12-ice_cap_act_1.mp3', bpm: 138.75, key: 'C minor' },
    sections: {
      intro: { bars: 4, chords: 'Cm9 | Abmaj9 | Bb9 | G7sus4 G7' },
      A: { bars: 8, chords: 'Cm9 | Bb9 | Abmaj9 | G7sus4 G7 | Cm9 | Cm9/Bb | Abmaj9 | G7sus4 G7b9' },
      B: { bars: 8, chords: 'Ebmaj9 | Bb/D Bdim7 | Cm9 | Gm7 C7 | Abmaj9 | Ebmaj7/G | Fm9 | G7sus4 G7' },
      A2: { bars: 8, chords: '=A' },
      C: { bars: 8, chords: 'Abmaj9 | Fm9 | Ebmaj7 | Cm9 | Abmaj9 | Fm9 | Dm7b5 | G7sus4 G7b9' },
    },
    form: ['intro', '|:', 'A', 'B', 'A2', 'C'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'slapBass', vol: 15, oct: 2, gate: 0.45, by: {
        intro: { bass: '................|................|R---------------|R-------R---F---', gate: 0.9 },
        A: { bass: 'R.rO.rR.R-.OrRA.' }, B: { bass: 'R.rO.rR.R-.OrRA.' },
        C: { bass: 'R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------R---F-A-', gate: 0.85 } } },
      { name: 'lead', type: 'fm', patch: 'iceLead', vol: 12, by: {
        intro: { mml: 'r1 r1 r1 r1' },
        A: { mml: `o4 r8. g16 >c8 d8^16 e-8. d8 c8 | d4^16 <b-16 >c8 d8. f8. d8 | e-8. c8. <a-8 >c8. e-8 g16 r8 | f2 r8 d16 e-16 f8 g8 |
                   g8. b-16^8 g8 f8 e-8. d16 e-8 | f4. d8 <b-8 r16 b-8 >d16 f8 | a-4 g8 f16 e-16 f8 g8 a-8 b-8 | >c4 <b8 g8 f+16 g16 b8 >d8 <g8` },
        B: { mml: `o5 b-8. g16 b-8 >d8^16 <b-16 g8 f8 g8 | f4^16 d16 <b-8 >d8. f16^8 d8 | e-8. g16^8 b-8 >d8. c16 <b-8 g8 | f2 r8 d16 f16 g8 b-8 |
                   >c8. <a-16^8 >c8 e-8. d16 c8 <a-8 | b-4^16 g16 b-8 >e-8. d16^8 <b-8 | >c8 <a-8 f16 a-16 >c8 e-8. d16 c8 <a-8 | b-4. a-8 g8 f16 a-16 b8 >d8` },
        A2: { mml: `o4 r8. g16 >c8 d8^16 e-8. d8 c8 | d4^16 <b-16 >c8 d8. f8. d8 | e-8. c8. <a-8 >c8. e-8 g16 r8 | f2 r8 d16 e-16 f8 g8 |
                    g8. >c16^8 d8 e-8 d8. c16 <b-8 | >d4. <b-8 f8 r16 f8 g16 b-8 | >c8. <b-16 a-8 g8 f16 e-16 f8 g8 a-8 | g4 b8 >d8 f8 e-16 d16 <b8 g8` },
        C: { patch: 'iceBell', mml: 'o5 g1 | f1 | d2 f2 | e-1 | c2 e-2 | d2 f4 g4 | a-2 f2 | g2 b2' } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 3, vol: -6, patch: 'psgEcho', pan: -1 },
      chordsPart({
        intro: { chord: 'X-------X-------', patch: 'strings', vol: 9, gate: 1 },
        A: { chord: '..X..X....X..X..', patch: 'clav', vol: 10, gate: 0.4 },
        B: { chord: 'X..X..X...X..X..', patch: 'ePiano', vol: 10, gate: 0.35 },
        C: { chord: 'X-------X-------', patch: 'strings', vol: 9, gate: 1 } }),
      { name: 'arp', type: 'psg', patch: 'psgArp', vol: 13, oct: 4, gate: 0.6, pan: 1, by: {
        intro: { arp: '1 3 5 ^1 ^3 ^1 5 3 1 3 5 ^1 ^3 ^1 5 3' }, A: null,
        B: { arp: '1 5 ^1 5 3 5 ^1 5 1 5 ^1 5 3 5 ^1 5' }, A2: null,
        C: { arp: '1 3 5 ^1 ^3 ^1 5 3 1 3 5 ^1 ^3 ^1 5 3' } } },
      { name: 'drums', type: 'dac', vol: 12, by: {
        intro: { drums: '................|................|................|............S.SS' },
        A: { drums: 'C..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S.S.|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.S.TMFF' },
        B: { drums: 'K..kP.k.K.k.P..k|K..kP.k.K.k.P..k|K..kP.k.K.k.P..k|K..kP.k.K.k.P.PP|K..kP.k.K.k.P..k|K..kP.k.K.k.P..k|K..kP.k.K.k.P..k|K..kP.k.K.PPP.PP' },
        C: { drums: 'K.......S.......|K.......S.......|K.......S.......|K.....k.S...S.s.|K.......S.......|K.......S.......|K.......S.......|K.k.S.s.T.T.M.FF' } } },
      { name: 'hats', type: 'noise', vol: 12, pan: 0.2, by: {
        intro: { drums: '................|................|H.h.H.h.H.h.H.h.|H.h.H.h.H.hhHhho' },
        A: { drums: 'HhHhHhHhHhHhHhHo' }, C: { drums: 'h.h.h.h.h.h.h.h.' } } },
    ],
  };

  // Boss — reference: Act 2 Boss (≈149.75 BPM, bass centred on B, driving pluck bass, brass stabs,
  // 8th-note PSG hats, kick 1-3-9-11 / snare 5-13).
  S.boss = {
    title: 'Ice Cap Boss', bpm: 150, loudness: 0.2,
    ref: { track: 'Act 2 Boss', file: '52-act_2_boss.mp3', bpm: 149.75, key: 'B minor' },
    sections: {
      intro: { bars: 2, chords: 'Bm | C' },
      A: { bars: 8, chords: 'Bm | Bm | C | C | Bm | Bm | C | F#7' },
      B: { bars: 8, chords: 'Em | F#m | G | A | Em | F#m | G | F#7' },
    },
    form: ['intro', '|:', 'A', 'B'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'pluckBass', vol: 15, oct: 2, gate: 0.7, by: {
        intro: { bass: 'R.R.R.R.R.R.RRRR' }, A: { bass: 'R.RO.RR.R.RO.ROA' } } },
      { name: 'lead', type: 'fm', patch: 'brassLead', vol: 11, gate: 0.8, by: {
        intro: { mml: 'r1 | r2 o4 f+8 g8 a8 a+8' },
        A: { mml: `o4 b8 b8 >d8 <b8 >f+8 <b8 >e8 d8 | c+4 d8 e8 f+4 a8 f+8 | g4. e8 c4 e8 g8 | b2 a4 g4 |
                   f+8 f+8 a8 f+8 b8 f+8 a8 f+8 | e4 d8 c+8 d4 f+4 | g4 b8 >d8 <b4 g8 b8 | a+2 >c+4 e4` },
        B: { mml: `o5 e4 g8 b8 >e4 <b8 g8 | a4 f+8 c+8 f+4 a8 >c+8 | d4 <b8 g8 b8 >d8 g8 f+8 | e2 c+4 <a4 |
                   g8 f+8 e8 d8 e4 b8 >e8 | c+4 <a8 f+8 a4 >c+8 e8 | <g4 b8 >d8 <b4 >d4 | <a+2 f+4 >c+4` } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 2, vol: -6, patch: 'psgEcho', pan: -1 },
      chordsPart({ intro: { chord: 'X...............' }, A: { chord: 'X..X..X...X..X..' } }, { patch: 'brass', patches: [null, null, 'psgPad'], vol: 10, gate: 0.45, lo: 54, hi: 74 }),
      { name: 'arp', type: 'psg', patch: 'psgArp', vol: 11, oct: 4, gate: 0.5, pan: 1, by: {
        A: null, B: { arp: '1 3 5 ^1 5 3 1 3 5 ^1 5 3 1 3 5 3' } } },
      { name: 'drums', type: 'dac', vol: 13, by: {
        intro: { drums: 'I...I...I.I.J.JJ|K.......S.s.Ssss' },
        A: { drums: 'C..kS..kK.k.S..k|K..kS..kK.k.S..k|K..kS..kK.k.S..k|K..kS..kK.k.S.ss|K..kS..kK.k.S..k|K..kS..kK.k.S..k|K..kS..kK.k.S..k|K.k.S.s.tttmmmff' } } },
      { name: 'hats', type: 'noise', vol: 11, pan: -0.2, by: {
        intro: { drums: '................|h.h.h.h.h.h.h.h.' }, A: { drums: 'HhhhHhhhHhhhHhhh' }, B: { drums: 'HhhhHhhoHhhhHhho' } } },
    ],
  };

  // Super Sonic — reference: S3 Super Sonic (≈124.5 BPM, D centre with G/E/F#/A roots, heroic).
  S.super = {
    title: 'Super Sonic', bpm: 124, swing: 0.2, loudness: 0.2,
    ref: { track: 'S3 Super Sonic', file: '36-s3_super_sonic.mp3', bpm: 124.5, key: 'D major' },
    sections: {
      intro: { bars: 2, chords: 'G | A' },
      A: { bars: 8, chords: 'Dmaj9 | C9 | G/B | A7sus4 A7 | Dmaj9 | C9 | Gmaj9 | A7sus4 A9' },
      B: { bars: 8, chords: 'Bm9 | Gmaj9 | D/F# | A9 | Bm9 | Gmaj9 | Em9 | A7sus4 A7' },
    },
    form: ['intro', '|:', 'A', 'B'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'slapBass', vol: 15, oct: 2, gate: 0.75, by: {
        intro: { bass: 'R.R.R.R.R.RRR.RR|R.R.R.R.RRRRRRRR' }, A: { bass: 'R.rO.rR.R.rOrRA.' } } },
      { name: 'lead', type: 'fm', patch: 'synthLead', vol: 11, by: {
        intro: { mml: 'o4 g8 b8 >d8 g8 b4 a8 g8 | a2. r4' },
        A: { mml: `o5 d8 f+8 a8 >d4 <a8 >d8 e8 | e4 d8 c8 <g4 a8 b8 | >d4. <b8 g4 b8 >d8 | e2 c+4 e4 |
                   <f+8 e8 d8 e8 f+4 a8 f+8 | g4 e8 c8 d4 e8 g8 | b4. a8 g4 d8 g8 | a2 r4 a8 b8` },
        B: { mml: `o5 f+4 d8 f+8 b4 a8 f+8 | g4 d8 g8 b4 >d8 <b8 | a4 f+8 d8 f+4 a8 >d8 | c+2 <a4 e4 |
                   >d8 c+8 <b8 a8 b4 >d8 f+8 | <g4 f+8 e8 d4 <b8 >d8 | e4 g8 b8 >d4 <b8 g8 | a2 g4 c+4` } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 3, vol: -6, patch: 'psgEcho', pan: -1 },
      chordsPart({ intro: { chord: 'X.......X.......' }, A: { chord: 'X..X..X...X.X...' } }, { patch: 'brass', vol: 10, gate: 0.5, lo: 55, hi: 76 }),
      { name: 'arp', type: 'psg', patch: 'psgArp', vol: 13, oct: 4, gate: 0.5, pan: 1, by: {
        A: null, B: { arp: '1 3 5 ^1 3 5 ^1 ^3 1 3 5 ^1 3 5 ^1 ^3' } } },
      { name: 'drums', type: 'dac', vol: 14, by: {
        intro: { drums: 'K...S...K...S.ss|K.k.S.s.KkssSsss' },
        A: { drums: 'C..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S.ss|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K...S.s.Ksssttff' } } },
      { name: 'hats', type: 'noise', vol: 10, pan: 0.2, by: { intro: { drums: 'h.h.h.h.h.h.h.h.' }, A: { drums: 'HhhhHhhhHhhhHhho' } } },
    ],
  };

  // Title — reference: S3 Title Screen (≈148.75 BPM fanfare).
  S.title = {
    title: 'Title', bpm: 150, loudness: 0.2,
    ref: { track: 'S3 Title Screen', file: '01-s3_title_screen.mp3', bpm: 148.75, key: 'D major' },
    sections: {
      intro: { bars: 2, chords: 'D | A/C#' },
      body: { bars: 8, chords: 'D | Bm | G | A | D | Bm | Em7 | A7' },
    },
    form: ['intro', '|:', 'body'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'slapBass', vol: 13, oct: 2, gate: 0.8, by: {
        intro: { bass: 'R.......R.....RR|R.......R.R.R.R.' }, body: { bass: 'R.RO.R.OR.RO.R.A' } } },
      { name: 'lead', type: 'fm', patch: 'synthLead', vol: 12, by: {
        intro: { mml: 'o5 d4 a4 >d2 | c+4 <a4 e2' },
        body: { mml: `o5 a4 >d8. e16 f+4 e8 d8 | d4 <b8 a8 b2 | g4 b8 >d8 g4. f+8 | e2 c+4 <a4 |
                      a4 >d8. e16 f+4 a8 f+8 | e4 d8 c+8 d2 | <e8 f+8 g8 a8 b4 a8 g8 | f+4 e4 c+4 e4` } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 3, vol: -6, patch: 'psgEcho', pan: -1 },
      chordsPart({ intro: { chord: 'X---------------' }, body: { chord: 'X..X..X.X...X...' } }, { patch: 'brass', vol: 10, gate: 0.6, lo: 55, hi: 76 }),
      { name: 'arp', type: 'psg', patch: 'psgArp', vol: 13, oct: 4, gate: 0.5, pan: 1, by: { body: { arp: '1 5 ^1 5 1 5 ^1 5 1 5 ^1 5 1 5 ^1 5' } } },
      { name: 'drums', type: 'dac', vol: 13, by: {
        intro: { drums: 'C...........S.ss|K.......S.s.Ssss' },
        body: { drums: 'C...S...K.k.S...|K...S...K.k.S...|K...S...K.k.S...|K...S...K.k.S.ss|K...S...K.k.S...|K...S...K.k.S...|K...S...K.k.S...|K.k.S.s.Ksssttff' } } },
      { name: 'hats', type: 'noise', vol: 12, by: { body: { drums: 'h.h.h.h.h.h.h.ho' } } },
    ],
  };

  // Act Clear jingle — reference: Act Cleared (≈4.9 s, G major).
  S.clear = {
    title: 'Act Clear', bpm: 150, tail: 2.0, loudness: 0.2,
    ref: { track: 'Act Cleared', file: '28-act_cleared.mp3', key: 'G major' },
    sections: { main: { bars: 3, chords: 'G | C D | G' } },
    form: ['main'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'slapBass', vol: 15, oct: 2, gate: 0.8, by: { main: { bass: 'R.R.R.R.R.R.R.R.|R.R.R.R.R.R.R.R.|R---------------' } } },
      { name: 'lead', type: 'fm', patch: 'synthLead', vol: 11, by: { main: { mml: 'o5 d8 g8 b8 >d8 g4 f+8 g8 | e8 g8 e8 c8 d8 f+8 a8 f+8 | g2. r4' } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 2, vol: -6, patch: 'psgEcho', pan: -1 },
      chordsPart({ main: { chord: 'X.......X.......|X.......X.......|X---------------' } }, { patch: 'brass', vol: 10, gate: 0.7, lo: 55, hi: 76 }),
      { name: 'drums', type: 'dac', vol: 13, by: { main: { drums: 'K...S...K...S.ss|K...S...K.s.Ssss|C...............' } } },
      { name: 'hats', type: 'noise', vol: 12, by: { main: { drums: 'h.h.h.h.h.h.h.h.|h.h.h.h.h.h.h.h.|................' } } },
    ],
  };

  // 1-Up jingle — reference: S3 Extra Life (≈3 s, G major). Interrupts the music, which then resumes.
  S.oneup = {
    title: 'Extra Life', bpm: 150, tail: 1.4, loudness: 0.2,
    ref: { track: 'S3 Extra Life', file: '38-s3_extra_life.mp3', key: 'G major' },
    sections: { main: { bars: 2, chords: 'G C | D G' } },
    form: ['main'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'slapBass', vol: 15, oct: 2, gate: 0.8, by: { main: { bass: 'R.R.R.R.R.R.R.R.|R.R.R.R.R-------' } } },
      { name: 'lead', type: 'fm', patch: 'synthLead', vol: 11, by: { main: { mml: 'o4 g8 b8 >d8 <b8 >c8 e8 g8 e8 | f+8 a8 >d8 c8 <b2' } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 2, vol: -6, patch: 'psgEcho', pan: -1 },
      chordsPart({ main: { chord: 'X...X...X...X...|X...X...X-------' } }, { patch: 'brass', vol: 10, gate: 0.6, lo: 55, hi: 76 }),
      { name: 'drums', type: 'dac', vol: 13, by: { main: { drums: 'K...S...K...S...|K...S...C.......' } } },
    ],
  };

  // Game Over — reference: Game Over (≈8.3 s, C centre, chromatic bass C–B–(Bb)–Ab, half-time).
  S.gameover = {
    title: 'Game Over', bpm: 147, tail: 2.5, loudness: 0.18,
    ref: { track: 'Game Over', file: '49-game_over.mp3', bpm: 146.75, key: 'C minor' },
    sections: { main: { bars: 5, chords: 'Cm | Cm/B | Cm/Bb | Abmaj7 G7 | Cm' } },
    form: ['main'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'slapBass', vol: 15, oct: 2, gate: 0.95, by: { main: { bass: 'R---------------|R---------------|R---------------|R-------R-------|R---------------' } } },
      { name: 'lead', type: 'fm', patch: 'iceBell', vol: 10, by: { main: { mml: 'o5 c4 e-4 g2 | f4 e-4 d2 | e-4 d4 c4 <b-4 | a-2 g2 | >c1' } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 3, vol: -5, patch: 'psgEcho', pan: 0.45 },
      chordsPart({ main: { chord: 'X---------------|X---------------|X---------------|X-------X-------|X---------------' } }, { patch: 'strings', vol: 9, gate: 1, lo: 52, hi: 72 }),
      { name: 'drums', type: 'dac', vol: 13, by: { main: { drums: '................|................|................|I.......I.I.J.JJ|I...............' } } },
    ],
  };

  G.Soundtrack = { patches: P, songs: S, sampleRate: 32000,
    // which songs loop, and which are one-shot jingles (the 1-up jingle resumes the music after it)
    jingles: ['clear', 'oneup', 'gameover'] };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
