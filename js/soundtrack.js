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
    mournLead: { alg: 4, fb: 4, glide: 16, scoop: -25, scoopMs: 45, vib: { depth: 24, rate: 5.2, delay: 150 }, ops: [op(2, 21, 12, 20, 10, 3, 140, 0, 0, 3), op(1, 2, 10, 8, 5, 2, 150, 0, 0, 2), op(4, 27, 8, 30, 16, 4, 150, 0, 0, 5), op(1, 6, 10, 10, 6, 2, 150, 6, 0, 2)] },
    // Volcanic / industrial FM patches for Lava Reef Zone Act 1 & Egg Crucible Boss
    magmaBass: { alg: 4, fb: 6, ops: [op(1, 12, 0, 220, 18, 22, 700), op(1, 0, 0, 45, 10, 28, 700), op(3, 14, 0, 950, 50, 0, 1000), op(2, 5, 0, 110, 18, 45, 700, 5)] },
    lavaLead: { alg: 4, fb: 6, glide: 14, scoop: -45, scoopMs: 45, vib: { depth: 18, rate: 5.8, delay: 190 }, ops: [op(1, 17, 4, 32, 8, 4, 160, 0, 0, 3), op(1, 0, 3, 6, 4, 3, 160, 0, 0, 2), op(2, 20, 6, 48, 16, 6, 180, 0, 0, 5), op(1, 4, 4, 10, 8, 4, 160, 7, 0, 2)] },
    cavernBell: { alg: 4, fb: 2, vib: { depth: 10, rate: 5.0, delay: 240 }, ops: [op(5, 22, 0, 38, 28, 10, 70, 0, 0, 4), op(2, 6, 0, 14, 24, 6, 50, -4, 0, 2), op(3, 28, 0, 26, 26, 6, 60, 0, 0, 4), op(1, 2, 2, 6, 10, 3, 60, 4, 0, 1)] },
    anvilChord: { alg: 4, fb: 5, ops: [op(1, 18, 0, 80, 14, 14, 320, 0, 0, 3), op(1, 2, 0, 24, 14, 14, 300, -5, 0, 2), op(4, 20, 0, 420, 48, 0, 400, 0, 0, 5), op(1, 6, 0, 42, 22, 16, 300, 6, 0, 2)] },
    // Nocturnal cryo, haunted cavern, and final-boss FM patches for Act 2 zones & bosses
    nocturneBass: { alg: 4, fb: 5, ops: [op(1, 11, 0, 260, 18, 26, 800), op(1, 0, 0, 52, 10, 32, 800), op(3, 15, 0, 1050, 54, 0, 1100), op(2, 5, 0, 110, 18, 50, 800, 5)] },
    cryoLead: { alg: 4, fb: 5, glide: 12, scoop: -35, scoopMs: 42, vib: { depth: 18, rate: 5.8, delay: 200 }, ops: [op(1, 18, 2, 36, 8, 4, 160, 0, 0, 4), op(1, 0, 2, 6, 5, 3, 170, 0, 0, 3), op(4, 24, 0, 75, 28, 8, 200, 0, 0, 6), op(1, 5, 0, 22, 10, 6, 170, 7, 0, 3)] },
    cryoBrass: { alg: 4, fb: 6, ops: [op(1, 15, 14, 36, 8, 8, 220, 0, 0, 2), op(1, 0, 4, 10, 5, 4, 240, -5, 0, 2), op(2, 19, 18, 28, 10, 6, 220, 0, 0, 4), op(1, 4, 6, 10, 6, 4, 240, 7, 0, 2)] },
    cryptBass: { alg: 0, fb: 5, ops: [op(1, 28, 0, 70, 14, 12, 320), op(1, 22, 0, 360, 24, 18, 420), op(2, 20, 0, 820, 32, 0, 500), op(1, 0, 0, 55, 16, 34, 700)] },
    hauntBell: { alg: 4, fb: 2, glide: 10, vib: { depth: 14, rate: 5.4, delay: 180 }, ops: [op(5, 20, 0, 46, 26, 10, 90, 0, 0, 4), op(1, 2, 2, 12, 14, 5, 80, -4, 0, 2), op(3, 24, 0, 32, 24, 6, 80, 0, 0, 4), op(2, 6, 0, 18, 20, 6, 70, 5, 0, 2)] },
    calderaLead: { alg: 4, fb: 7, glide: 14, scoop: -50, scoopMs: 44, vib: { depth: 20, rate: 6.2, delay: 140 }, ops: [op(1, 15, 2, 28, 6, 4, 150, 0, 0, 3), op(1, 0, 2, 5, 4, 2, 160, 0, 0, 2), op(2, 18, 4, 40, 14, 5, 170, 0, 0, 5), op(1, 4, 3, 8, 6, 3, 160, 8, 0, 2)] },
    calderaBrass: { alg: 4, fb: 6, ops: [op(1, 14, 18, 26, 6, 6, 210, 0, 0, 2), op(1, 0, 5, 8, 4, 4, 220, -6, 0, 2), op(1, 18, 22, 18, 6, 6, 210, 0, 0, 2), op(1, 4, 6, 8, 5, 4, 220, 8, 0, 2)] },
    // Majestic orchestral Act Clear fanfare patches
    fanfareBrass: { alg: 4, fb: 5, glide: 16, scoop: -35, scoopMs: 55, vib: { depth: 16, rate: 5.8, delay: 170 }, ops: [op(1, 17, 12, 22, 7, 2, 55, 0, 0, 3), op(1, 0, 6, 5, 3, 2, 52, -4, 0, 3), op(2, 22, 16, 28, 12, 3, 55, 0, 0, 5), op(1, 3, 8, 6, 4, 2, 52, 6, 0, 3)] },
    royalHorns: { alg: 4, fb: 5, vib: { depth: 12, rate: 5.4, delay: 210 }, ops: [op(1, 19, 18, 20, 8, 2, 48, 0, 0, 3), op(1, 2, 10, 4, 3, 2, 48, -6, 0, 2), op(1, 23, 20, 18, 10, 2, 48, 0, 0, 3), op(1, 4, 12, 5, 4, 2, 48, 7, 0, 2)] },
    fanfareBass: { alg: 4, fb: 5, ops: [op(1, 14, 4, 120, 14, 10, 90, 0, 0, 2), op(1, 0, 2, 24, 6, 6, 80, -3, 0, 1), op(2, 18, 6, 220, 28, 12, 95, 0, 0, 3), op(1, 4, 4, 32, 10, 8, 80, 4, 0, 1)] },
    royalHarp: { alg: 4, fb: 1, vib: { depth: 6, rate: 5.0, delay: 240 }, ops: [op(7, 25, 0, 48, 32, 12, 40, 0, 0, 5), op(2, 8, 0, 18, 26, 6, 32, -3, 0, 3), op(1, 30, 0, 22, 28, 5, 32, 0, 0, 2), op(1, 3, 2, 10, 14, 4, 34, 4, 0, 2)] },
    // North Pole Holiday Zone FM & PSG patches (sparkling sleigh bells, music-box celesta, festive brass)
    sleighBell: { alg: 4, fb: 0, vib: { depth: 8, rate: 5.5, delay: 220 }, ops: [op(7, 20, 0, 48, 32, 14, 75, 0, 0, 4), op(2, 4, 0, 18, 22, 6, 55, -3, 0, 2), op(4, 24, 0, 34, 28, 8, 65, 0, 0, 4), op(1, 2, 0, 10, 14, 4, 55, 4, 0, 2)] },
    toyBoxEP: { alg: 4, fb: 1, ops: [op(9, 28, 0, 260, 66, 0, 260, 0, 1, 3), op(1, 2, 0, 24, 22, 7, 140, -5, 0, 2), op(3, 22, 0, 95, 32, 8, 180, 0, 0, 3), op(1, 4, 0, 20, 18, 7, 140, 5, 0, 2)] },
    xmasBrass: { alg: 4, fb: 6, glide: 12, scoop: -30, scoopMs: 36, vib: { depth: 12, rate: 6.0, delay: 160 }, ops: [op(1, 16, 12, 34, 8, 6, 180, 0, 0, 2), op(1, 0, 4, 8, 4, 3, 180, -4, 0, 2), op(2, 20, 14, 42, 14, 6, 180, 0, 0, 4), op(1, 4, 5, 10, 6, 4, 180, 6, 0, 2)] },
    // PSG square tones (single envelope) and the noise kit for hi-hats
    psgArp: { tl: 5, ar: 0, d1: 90, sl: 24, d2: 30, rr: 200 },
    psgJingle: { tl: 5, ar: 0, d1: 120, sl: 28, d2: 32, rr: 180 },
    psgCrystal: { tl: 6, ar: 0, d1: 65, sl: 20, d2: 20, rr: 140 },
    psgHaunt: { tl: 7, ar: 0, d1: 36, sl: 14, d2: 10, rr: 95, vib: { depth: 11, rate: 5.5, delay: 90 } },
    psgEcho: { tl: 8, ar: 0, d1: 10, sl: 8, d2: 3, rr: 70 },
    psgPad: { tl: 9, ar: 40, d1: 4, sl: 6, d2: 1, rr: 40 },
    psgChoir: { tl: 6, ar: 45, d1: 4, sl: 5, d2: 1, rr: 24, vib: { depth: 8, rate: 5.2, delay: 190 } },
    hats: { h: { rate: 12000, tl: 8, ar: 0, d1: 1100, sl: 96, rr: 900 }, o: { rate: 12000, tl: 8, ar: 0, d1: 260, sl: 96, rr: 400 }, x: { rate: 11000, tl: 8, ar: 0, d1: 40, sl: 96, rr: 200 } },
    drums: {},
  };

  const chordsPart = (by, extra) => Object.assign({ name: 'chords', voices: ['fm', 'fm', 'psg'], pans: [-1, 1, 0], patch: 'ePiano', patches: [null, null, 'psgPad'], vol: 10, psgVol: -3, lo: 60, hi: 79, by }, extra || {});

  // --------------------------------------------------------------------------------- songs --
  const S = {};

  // Level — reference: Ice Cap Zone Act 1/2 (≈138.75 BPM, key centre C, bass roots C–Bb–Ab–Bb,
  // mellow FM bells + slap bass, PSG arps/echo, kick 1-7-9 / snare 5-13 groove).
  S.level = {
    title: 'Ice Cap Zone Act 1', bpm: 138, swing: 0.28, loudness: 0.14,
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

  // Act Clear fanfare — majestic 4-bar Genesis orchestral fanfare in G major (≈7.27 s + 1.05 s tail):
  // royal FM brass call + stereo ensemble horns + shimmering harp arpeggios + heroic Eb->F->G
  // (bVI->bVII->I) cadence over concert DAC timpani, tom crescendo, crash, and wide PSG choir pads.
  S.clear = {
    title: 'Act Clear', bpm: 132, tail: 1.05, loudness: 0.2,
    ref: { track: 'Act Cleared', file: '28-act_cleared.mp3', key: 'G major' },
    sections: { main: { bars: 4, chords: 'G D/F# | Em7 C | Eb F | G' } },
    form: ['main'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'fanfareBass', vol: 14, gate: 0.92, by: {
        main: { mml: 'o2 g4. g16 >d16 <f+4. f+16 >d16 | <e4. e16 b16 >c4. c16 g16 | e-4. <b-16 >e-16 f4. c16 f16 | <g1' } } },
      { name: 'lead', type: 'fm', patch: 'fanfareBrass', vol: 14, pan: -0.1, gate: 0.92, by: {
        main: { mml: 'o4 g16 b16 >d8 g4 f+8. e16 d8. f+16 | g4. b8 a8. b16 >c4 | <b-4. g16 b-16 >c4. <a16 >c16 | d1' } } },
      { name: 'horns1', type: 'fm', patch: 'royalHorns', vol: 13, pan: 0.38, gate: 0.92, by: {
        main: { mml: 'o4 d16 g16 b8 >d4 d8. <b16 a8. >d16 | e4. g8 e8. g16 g4 | g4. e-16 g16 a4. f16 a16 | b1' } } },
      { name: 'horns2', type: 'fm', patch: 'royalHorns', vol: 13, pan: -0.38, gate: 0.92, by: {
        main: { mml: 'o3 b16 >d16 g8 b4 a4. a8 | b4. >e8 c4. e8 | e-4. <b-16 >e-16 f4. c16 f16 | g1' } } },
      { name: 'harp', type: 'fm', patch: 'royalHarp', vol: 11, pan: 0.45, gate: 0.92, by: {
        main: { mml: 'o4 l16 g b >d g <b >d g b a f+ d <a >d f+ a >d | <b g e <b >e g b >e c <g e c e g >c e | o4 l16 e- g b- >e- <g b- >e- g f c <a f a >c f a | o3 l32 g a b >d f+ g a b >d f+ g a b >d e f+ l16 g d <b >d g4' } } },
      { name: 'pad1', type: 'psg', patch: 'psgChoir', vol: 13, pan: -0.55, gate: 0.95, by: {
        main: { mml: 'o4 g2 f+2 | e2 e2 | g2 a2 | b1' } } },
      { name: 'pad2', type: 'psg', patch: 'psgChoir', vol: 13, pan: 0.55, gate: 0.95, by: {
        main: { mml: 'o4 b2 a2 | b2 >c2 | <b-2 >c2 | d1' } } },
      { name: 'sparkle', type: 'psg', patch: 'psgCrystal', vol: 13, pan: -0.35, gate: 0.85, by: {
        main: { mml: 'o5 r1 | r2 l16 c e g >c <g e c e | o5 l16 e- g b- >e- <b- g e- g f a >c f c <a f a | o5 l16 g b >d g b >d g d b g d <b g4' } } },
      { name: 'drums', type: 'dac', vol: 14, by: {
        main: { drums: 'I...s.ssI.i.s.ss|I...s...J.j.s.ss|J.i.s.ssJ.tmftmf|C...............' } } },
      { name: 'hats', type: 'noise', vol: 12, pan: 0.15, by: {
        main: { drums: 'o...h...o...h.h.|o...h...o...h.h.|O..hO..hO.h.O.h.|O...............' } } },
    ],
  };

  // 1-Up jingle — reference: S3 Extra Life (≈3.0 s, G major; bouncy step-up + chromatic legato scoop
  // in bar 1, then repeated-note fanfare with high/low DAC timpani and 32nd-note glissando in bar 2).
  S.oneup = {
    title: 'Extra Life', bpm: 165, tail: 0.3, loudness: 0.2,
    ref: { track: 'S3 Extra Life', file: '38-s3_extra_life.mp3', key: 'G major' },
    sections: { main: { bars: 2, chords: 'G A | Bm D7' } },
    form: ['main'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'slapBass', vol: 15, gate: 0.82, by: {
        main: { mml: 'o2 l16 g r >g g <a r >a a <b r >b b <a r >a a | l8 g d g d g4. r8' } } },
      { name: 'lead', type: 'fm', patch: 'synthLead', vol: 13, pan: -0.15, gate: 0.8, by: {
        main: { mml: 'o5 d16 r16 d8 e16 r16 e8 f+16 &g24 &g+24 &a24 &b8. a8 | b16 r16 b16 b16 b8 a8 g4. r8' } } },
      { name: 'harm', type: 'fm', patch: 'brass', vol: 9, pan: 0.25, gate: 0.8, by: {
        main: { mml: 'o4 b16 r16 b8 >c+16 r16 c+8 d8. r16 f+8. r16 | g16 r16 g16 g16 g8 f+8 d4. r8' } } },
      { name: 'sparkle', type: 'fm', patch: 'iceBell', vol: 10, pan: 0.4, gate: 0.85, by: {
        main: { mml: 'o6 l16 d <b g b >d <b g b >d <b g b >e c+ <a >c+ | o5 l32 g &a &b &>c &d &e &f+ &g &a &g &f+ &e &d &c &<b &a g4. r8' } } },
      { name: 'leadDbl', type: 'fm', copy: 'lead', delay: 1, vol: -4, patch: 'synthLead', pan: 0.2 },
      { name: 'pad1', type: 'psg', patch: 'psgPad', vol: 10, pan: -0.3, gate: 0.95, by: {
        main: { mml: 'o4 g2 a2 | b2. r4' } } },
      { name: 'pad2', type: 'psg', patch: 'psgPad', vol: 10, pan: 0.3, gate: 0.95, by: {
        main: { mml: 'o5 d2 f+2 | g2. r4' } } },
      { name: 'drums', type: 'dac', vol: 14, by: {
        main: { drums: '................|J.i.J.i.J.......' } } },
      { name: 'hats', type: 'noise', vol: 10, by: {
        main: { drums: 'HhxxHhxxHhxxHhxx|HhxxHhxxH.......' } } },
    ],
  };

  // Game Over — reference: Game Over (≈8.29 s, C minor, 146.75 BPM; slow 2-3-6 triplet drag in
  // bars 1-2, chromatic 8th-triplet descent in bar 3, 12-triplet cascade + tom fill in bar 4, crash in bar 5).
  S.gameover = {
    title: 'Game Over', bpm: 147, tail: 0.3, loudness: 0.18,
    ref: { track: 'Game Over', file: '49-game_over.mp3', bpm: 146.75, key: 'C minor' },
    sections: { main: { bars: 5, chords: 'Cm | Dm7b5 G7 | Abmaj7 G7 | Fm7 G7b9 | Cm' } },
    form: ['main'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'slapBass', vol: 15, pan: -0.2, gate: 0.92, by: {
        main: { mml: 'o2 c2 g3 c6 | d2 a3 d6 | o3 l4 a- g f+ f | l12 e e- d d- c <b b- a a- g f+ g | c2. r4' } } },
      { name: 'bassR', type: 'fm', patch: 'ePiano', vol: 12, pan: 0.25, gate: 0.9, by: {
        main: { mml: 'o3 c2 g3 c6 | d2 a3 d6 | o4 l4 c <b b- a | l12 g f+ f e e- d d- c <b b- a b | <g2. r4' } } },
      { name: 'lead', type: 'fm', patch: 'mournLead', vol: 11, pan: 0, gate: 0.92, by: {
        main: { mml: 'o4 g2 >e-3 <g6 | f+2 >e-3 <f+6 | l12 f >c <a- e b g e- b- g- d a f | >e- d d- c <b b- a a- g f+ f d | c2. r4' } } },
      { name: 'cascade', type: 'fm', patch: 'iceBell', vol: 10, pan: -0.45, gate: 0.9, by: {
        main: { mml: 'o3 g2 >e-3 <g6 | f+2 >e-3 <f+6 | l12 f >c <a- e b g e- b- g- d a f | o6 l12 c <g >e- <d a- >c <<g >d b <c g >d | e-2. r4' } } },
      { name: 'shimmer', type: 'fm', patch: 'strings', vol: 9, pan: 0.45, gate: 0.92, by: {
        main: { mml: 'o5 c2 g3 c6 | <b2 >g3 <b6 | l12 c g e- <b >f+ d <b- >f d- <a >e c | g d b a- c f+ g <b >f e- <g >d | g2. r4' } } },
      { name: 'psg1', type: 'psg', patch: 'psgPad', vol: 10, pan: -0.35, gate: 0.9, by: {
        main: { mml: 'o4 e-1 | d1 | l12 f >c <a- e b g e- b- g- d a f | >e- d d- c <b b- a a- g f+ f d | c2. r4' } } },
      { name: 'psg2', type: 'psg', patch: 'psgEcho', vol: 10, pan: 0.35, gate: 0.9, by: {
        main: { mml: 'o4 g2 >e-3 <g6 | f+2 >e-3 <f+6 | r1 | r1 | e-2. r4' } } },
      { name: 'drums', type: 'dac', vol: 12, by: {
        main: { drums: 'K.....S...k.|K...k.S.k.k.|KsskttkmMkff|ttkSmmkffSff|C...........' } } },
      { name: 'hats', type: 'noise', vol: 10, by: {
        main: { drums: 'H.h.h.H.h.o.|H.h.h.H.h.o.|H..h..H..h..|H..h..H..h..|o...........' } } },
    ],
  };

  // Lava Reef Zone Act 1 — original subterranean volcanic rock theme inspired by S&K Lava Reef
  // Act 1 (driving industrial rock groove, gritty FM bass, metallic stabs) & Act 2 (crystalline
  // subterranean chimes and shimmering PSG arps in the contrast section). D minor with bII drama.
  S.lava = {
    title: 'Lava Reef Zone Act 1', bpm: 138, swing: 0.1, loudness: 0.16,
    ref: { track: 'Lava Reef Act 1 / Act 2 (inspired)', bpm: 138, key: 'D minor' },
    sections: {
      intro: { bars: 4, chords: 'Dm | Dm | Bbmaj7 | A7sus4 A7' },
      A: { bars: 8, chords: 'Dm | Bb | C | Dm | Gm7 | Bb | Ebmaj7 | A7sus4 A7' },
      B: { bars: 8, chords: 'Fmaj7 | C/E | Dm7 | Bbmaj7 | Gm7 | Dm/F | Em7b5 | A7sus4 A7' },
      A2: { bars: 8, chords: '=A' },
      C: { bars: 8, chords: 'Dm9 | Bbmaj7 | Gm9 | Dm9 | Ebmaj7 | Gm7 | Em7b5 | A7sus4 A7b9' },
    },
    form: ['intro', '|:', 'A', 'B', 'A2', 'C'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'magmaBass', vol: 14, oct: 2, gate: 0.55, by: {
        intro: { bass: 'R-------O-------|R-------O---F---|R-------O---F---|R.R.R.R.R.R.F.A.', gate: 0.85 },
        A: { bass: 'R.R.O.R.R.F.O.FA|R.R.O.R.R.F.O.rA' },
        B: { bass: 'R.rO.RR.R.F.O.RA|R.rO.RR.R.F.O.FA' },
        C: { bass: 'R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------R.R.F.A.', gate: 0.85 } } },
      { name: 'lead', type: 'fm', patch: 'lavaLead', vol: 12, by: {
        intro: { mml: 'r1 | r1 | o4 d4. f8 g8 a8 b-8 >c8 | <a2 r8 e8 g8 a8' },
        A: { mml: `o4 d8. f16 a8 >d8^16 c16 <a8 f8 g8 | f4. d8 f8. g16 a8 f8 | g8. e16 c8 g8 a8. g16 e8 g8 | a4 f8 d8^4 r8 a8 |
                   b-8. a16 g8 b-8 >d8. c16 <b-8 g8 | a4 f8 d8 f8. g16 a8 >d8 | e-4. d8 c8 <b-8 g8 b-8 | a4. g8 e8 &g8 a8 >c+8` },
        B: { mml: `o5 c4. <a8 >c8 d8 f8 e8 | e4. c8 <g8 >c8 d8 e8 | f8. e16 d8 f8 a8. g16 f8 d8 | d4 <b-8 f8 b-4 >c8 d8 |
                   g4. f8 d8 <b-8 >d8 g8 | f4. d8 <a8 >d8 f8 a8 | g8. f16 e8 d8 <b-8 >d8 e8 g8 | a4. g8 e8 f8 e8 c+8` },
        A2: { mml: `o4 d8. f16 a8 >d8^16 c16 <a8 f8 g8 | f4. d8 f8. g16 a8 f8 | g8. e16 c8 g8 a8. g16 e8 g8 | a4 f8 d8^4 r8 a8 |
                    o5 d8. c16 <b-8 >d8 g8. f16 d8 <b-8 | >f4 d8 <b-8 >d8. c16 <b-8 a8 | b-8. a16 g8 e-8 g8 b-8 >e-8 d8 | c+4. <a8 g8 f8 e8 c+8` },
        C: { patch: 'cavernBell', vol: 12, mml: 'o5 a2. f4 | d2 f4 a4 | g2. d4 | f2 e4 d4 | g2. e-4 | f2 d4 <b-4 | >e2 d4 <b-4 | a4 >d4 c+4 <a4' } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 3, vol: -5, patch: 'psgEcho', pan: -1 },
      chordsPart({
        intro: { chord: 'X-------X-------', patch: 'strings', vol: 10.5, gate: 1 },
        A: { chord: 'X..X..X...X..X..', patch: 'anvilChord', vol: 11.5, gate: 0.48 },
        B: { chord: 'X..X..X...X.X...', patch: 'anvilChord', vol: 11.5, gate: 0.5 },
        C: { chord: 'X-------X-------', patch: 'strings', vol: 10, gate: 1 } }, { lo: 55, hi: 76 }),
      { name: 'arp', type: 'psg', patch: 'psgArp', vol: 13, oct: 4, gate: 0.55, pan: 1, by: {
        intro: { arp: '1 3 5 ^1 5 3 1 5 1 3 5 ^1 5 3 1 5', patch: 'psgCrystal' },
        A: null,
        B: { arp: '1 5 ^1 5 3 5 ^1 5 1 5 ^1 5 3 5 ^1 5' },
        A2: null,
        C: { arp: '1 3 5 ^1 ^3 ^1 5 3 1 5 ^1 ^3 ^5 ^3 ^1 5', patch: 'psgCrystal', vol: 13.5 } } },
      { name: 'drums', type: 'dac', vol: 12, by: {
        intro: { drums: 'I...............|I.......J.......|I...J...I...J...|K...S.k.T.T.S.SS' },
        A: { drums: 'C..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S.S.|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.S.TMFF' },
        B: { drums: 'C..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K..kP.k.K.k.P.SS|K..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K.k.S.s.TTMMFFSS' },
        C: { drums: 'I.......S.......|K.......S.......|I.......S.......|K.....k.S...S.s.|I.......S.......|K.......S.......|K.......S.......|K.k.S.s.T.T.M.FF' } } },
      { name: 'hats', type: 'noise', vol: 13, pan: 0.25, by: {
        intro: { drums: '................|................|H.h.H.h.H.h.H.h.|H.h.H.h.H.hhHhho' },
        A: { drums: 'HhHhHhHhHhHhHhHo' },
        B: { drums: 'HhhhHhhoHhhhHhho' },
        C: { drums: 'h.h.h.h.h.h.h.h.' } } },
    ],
  };

  // Egg Crucible Boss — original urgent volcanic boss showdown (152 BPM, E minor with fiery
  // Phrygian bII tension, driving FM bass ostinato, overdriven lead/brass duels, double-kick DAC).
  S.lava_boss = {
    title: 'Egg Crucible Boss', bpm: 152, loudness: 0.2,
    ref: { track: 'Lava Reef Boss (original)', bpm: 152, key: 'E minor' },
    sections: {
      intro: { bars: 2, chords: 'Em | F B7' },
      A: { bars: 8, chords: 'Em | Em | F | B7 | Em | Em | C | B7' },
      B: { bars: 8, chords: 'Am | Em | C | D | Am | Em | F | B7' },
    },
    form: ['intro', '|:', 'A', 'B'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'magmaBass', vol: 14, oct: 2, gate: 0.68, by: {
        intro: { bass: 'R.R.R.R.R.R.RRRR|R.R.R.R.R.R.RRRR' },
        A: { bass: 'R.RO.RR.R.RF.ROA' },
        B: { bass: 'R.RO.RR.R.RO.RFA' } } },
      { name: 'lead', type: 'fm', patch: 'lavaLead', vol: 12.5, gate: 0.82, by: {
        intro: { mml: 'r2 o4 e8 g8 b8 >e8 | f4 e8 d+8 <b8 >d+8 f+8 a8' },
        A: { mml: `o4 e8 e8 g8 e8 b8 e8 a8 g8 | f+4 g8 a8 b4 >e8 <b8 | >c4. <a8 f4 a8 >c8 | d+4 c8 <b8 a4 f+4 |
                   e8 e8 b8 g8 >e8 <b8 >d8 c8 | <b4 a8 g8 b4 >e4 | g4 e8 c8 e8 g8 >c8 <b8 | a4 f+8 d+8 f+4 b4` },
        B: { patch: 'brassLead', vol: 12.5, mml: `o5 a4 e8 c8 e8 a8 >c8 <a8 | b4 g8 e8 g8 b8 >e8 <b8 | >c4 <g8 e8 g8 >c8 d8 c8 | d2 <a4 f+4 |
                   >c8 <b8 a8 g8 a4 >c8 e8 | g4 e8 <b8 >e4 g8 e8 | f4 c8 <a8 >c4 f8 e8 | d+4 <b8 f+8 b4 >d+4` } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 2, vol: -5, patch: 'psgEcho', pan: -1 },
      chordsPart({
        intro: { chord: 'X.......X.......' },
        A: { chord: 'X..X..X...X..X..' },
        B: { chord: 'X..X..X...X.X...' } }, { patch: 'anvilChord', patches: [null, null, 'psgPad'], vol: 12, gate: 0.5, lo: 55, hi: 76 }),
      { name: 'arp', type: 'psg', patch: 'psgArp', vol: 13.5, oct: 4, gate: 0.5, pan: 1, by: {
        A: { arp: '................|................|................|................|1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5|1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5|1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5|1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5', vol: 11.5 },
        B: { arp: '1 3 5 ^1 5 3 1 5 1 3 5 ^1 5 3 5 3' } } },
      { name: 'drums', type: 'dac', vol: 12, by: {
        intro: { drums: 'I...I...I.I.J.JJ|K.k.K.k.S.s.Ssss' },
        A: { drums: 'C.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS.k.K.k.S.ss|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.k.S.s.tttmmmff' },
        B: { drums: 'C.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS.k.K.k.P.SS|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.k.S.s.tttmmmff' } } },
      { name: 'hats', type: 'noise', vol: 13, pan: -0.25, by: {
        intro: { drums: '................|h.h.h.h.h.h.h.h.' },
        A: { drums: 'HhhhHhhhHhhhHhhh' },
        B: { drums: 'HhhhHhhoHhhhHhho' } } },
    ],
  };

  // Ice Cap Zone Act 2 — original darker nocturnal synthwave/funk groove in F minor (142 BPM):
  // midnight slap-synth bass, icy cryo lead, crisp clav/ePiano stabs, and moonlit crystal bell breakdown.
  S.icecap2 = {
    title: 'Ice Cap Zone Act 2', bpm: 142, swing: 0.24, loudness: 0.15,
    ref: { bpm: 142, key: 'F minor', track: 'Ice Cap Act 2 (nocturnal)' },
    sections: {
      intro: { bars: 4, chords: 'Fm9 | Dbmaj9 | Eb9 | C7sus4 C7' },
      A: { bars: 8, chords: 'Fm9 | Fm7/Eb | Dbmaj9 | C7sus4 C7 | Fm9 | Bbm9 | Dbmaj9 | C7sus4 C7b9' },
      B: { bars: 8, chords: 'Bbm9 | Eb9 | Fm9 | Fm7/Eb | Dbmaj9 | Bbm9 | Gm7b5 | C7sus4 C7' },
      A2: { bars: 8, chords: '=A' },
      C: { bars: 8, chords: 'Fm9 | Dbmaj9 | Bbm9 | Fm9 | Dbmaj9 | Bbm9 | Gm7b5 | C7sus4 C7b9' },
    },
    form: ['intro', '|:', 'A', 'B', 'A2', 'C'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'nocturneBass', vol: 15, oct: 2, gate: 0.5, by: {
        intro: { bass: 'R---------------|R---------------|R-------O---F---|R-------R.R.F.A.', gate: 0.85 },
        A: { bass: 'R.rO.RR.R-.OrRA.|R.rO.rR.R-.OFRA.' },
        B: { bass: 'R.rO.RR.R-.OrFA.|R.rO.RR.R-.OrRA.' },
        C: { bass: 'R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------R---F-A-', gate: 0.85 } } },
      { name: 'lead', type: 'fm', patch: 'cryoLead', vol: 12, by: {
        intro: { mml: 'r1 | r1 | o5 r2 e-8 d-8 c8 <b-8 | >c2 r8 <g8 a-8 b-8' },
        A: { mml: `o5 c8. <a-16 f8 >c8^16 <b-16 a-8 g8 f8 | g4^16 e-16 c8 g8. f16^8 e-8 | f8. d-16^8 <a-8 >c8. d-16 e-8 f8 | g2 r8 e8 f8 g8 |
                   a-8. g16 f8 c8^16 <a-16 >c8 f8 a-8 | b-4. f8 d-8 r16 d-16 f8 b-8 | a-4 g8 f16 e-16 f8 g8 a-8 f8 | g4. e8 c8 <b-8 a-8 g8` },
        B: { mml: `o5 d-8. c16 <b-8 >d-8 f8. e-16 d-8 c8 | <b-4^16 g16 e-8 g8. b-16 >d-8 c8 | c8. <a-16^8 f8 >c8. <b-16 a-8 g8 | f2 r8 c8 e-8 g8 |
                   a-8. f16^8 d-8 f8. a-16 >c8 <a-8 | b-4^16 f16 d-8 f8. b-16 a-8 f8 | g8. f16 d-8 <b-8 >d-8 f8 g8 a-8 | g4. e8 c8 &e8 g8 b-8` },
        A2: { mml: `o5 c8. <a-16 f8 >c8^16 <b-16 a-8 g8 f8 | g4^16 e-16 c8 g8. a-16 g8 e-8 | f8. d-16^8 <a-8 >c8. d-16 f8 a-8 | g2 r8 e8 g8 b-8 |
                    >c8. <b-16 a-8 f8 c8. f16 a-8 >c8 | d-4. <b-8 f8 r16 f16 b-8 >d-8 | c8. <b-16 a-8 f8 d-16 e-16 f8 a-8 >c8 | <b-4 g8 e8 g8 b-8 >c8 <g8` },
        C: { patch: 'iceBell', vol: 12, mml: 'o5 c2. <a-4 | f2 a-4 >c4 | d-2. <b-4 | >c2 <a-4 f4 | a-2. f4 | b-2 f4 d-4 | g2 f4 d-4 | c4 g4 e4 c4' } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 3, vol: -6, patch: 'psgEcho', pan: -1 },
      chordsPart({
        intro: { chord: 'X-------X-------', patch: 'strings', vol: 9.5, gate: 1 },
        A: { chord: '..X..X....X..X..', patch: 'clav', vol: 10.5, gate: 0.42 },
        B: { chord: 'X..X..X...X..X..', patch: 'ePiano', vol: 10.5, gate: 0.38 },
        C: { chord: 'X-------X-------', patch: 'strings', vol: 9.5, gate: 1 } }, { lo: 56, hi: 77 }),
      { name: 'arp', type: 'psg', patch: 'psgCrystal', vol: 13, oct: 4, gate: 0.58, pan: 1, by: {
        intro: { arp: '1 3 5 ^1 ^3 ^1 5 3 1 3 5 ^1 ^3 ^1 5 3' },
        A: null,
        B: { arp: '1 5 ^1 5 3 5 ^1 5 1 5 ^1 5 3 5 ^1 5', patch: 'psgArp' },
        A2: null,
        C: { arp: '1 3 5 ^1 ^3 ^5 ^3 ^1 1 3 5 ^1 ^3 ^1 5 3' } } },
      { name: 'drums', type: 'dac', vol: 12, by: {
        intro: { drums: '................|................|K.......K.......|K...S.k.T.T.S.SS' },
        A: { drums: 'C..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S.S.|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.S.TMFF' },
        B: { drums: 'C..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K..kP.k.K.k.P.SS|K..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K.k.S.s.TTMMFFSS' },
        C: { drums: 'K.......S.......|K.......S.......|K.......S.......|K.....k.S...S.s.|K.......S.......|K.......S.......|K.......S.......|K.k.S.s.T.T.M.FF' } } },
      { name: 'hats', type: 'noise', vol: 12, pan: 0.25, by: {
        intro: { drums: '................|................|H.h.H.h.H.h.H.h.|H.h.H.h.H.hhHhho' },
        A: { drums: 'HhHhHhHhHhHhHhHo' },
        B: { drums: 'HhhhHhhoHhhhHhho' },
        C: { drums: 'h.h.h.h.h.h.h.h.' } } },
    ],
  };

  // Egg Glacier Boss — original aggressive ice-cavern Act 2 boss theme in C# minor (156 BPM):
  // driving pluck bass, piercing cryo lead & brass stabs, shimmering icicle arps, double-kick DAC.
  S.boss2 = {
    title: 'Egg Glacier Boss', bpm: 156, loudness: 0.2,
    ref: { bpm: 156, key: 'C# minor', track: 'Act 2 Cryo Boss (original)' },
    sections: {
      intro: { bars: 2, chords: 'C#m | D G#7' },
      A: { bars: 8, chords: 'C#m | C#m | D | G#7 | C#m | F#m | A | G#7' },
      B: { bars: 8, chords: 'F#m | C#m | A | B | F#m | C#m | D#m7b5 | G#7' },
    },
    form: ['intro', '|:', 'A', 'B'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'pluckBass', vol: 15, oct: 2, gate: 0.68, by: {
        intro: { bass: 'R.R.R.R.R.R.RRRR|R.R.R.R.R.R.RRRR' },
        A: { bass: 'R.RO.RR.R.RF.ROA' },
        B: { bass: 'R.RO.RR.R.RO.RFA' } } },
      { name: 'lead', type: 'fm', patch: 'cryoLead', vol: 12.5, gate: 0.82, by: {
        intro: { mml: 'r2 o4 c+8 e8 g+8 >c+8 | d4 c+8 c8 <g+8 >c8 d+8 f+8' },
        A: { mml: `o4 c+8 c+8 e8 c+8 g+8 c+8 f+8 e8 | d+4 e8 f+8 g+4 >c+8 <g+8 | a4. f+8 d4 f+8 a8 | >c4 <a8 g+8 f+4 d+4 |
                   c+8 c+8 g+8 e8 >c+8 <g+8 b8 a8 | f+4 a8 >c+8 <a4 f+8 a8 | e4 c+8 <a8 >c+8 e8 a8 g+8 | f+4 d+8 c8 d+4 g+4` },
        B: { patch: 'brassLead', vol: 12.5, mml: `o5 f+4 c+8 <a8 >c+8 f+8 a8 f+8 | g+4 e8 c+8 e8 g+8 >c+8 <g+8 | a4 e8 c+8 e8 a8 b8 a8 | b2 f+4 d+4 |
                   a8 g+8 f+8 e8 f+4 a8 >c+8 | e4 c+8 <g+8 >c+4 e8 c+8 | d+4 <a8 f+8 a4 >d+8 c+8 | c4 <g+8 d+8 g+4 >c4` } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 2, vol: -5, patch: 'psgEcho', pan: -1 },
      chordsPart({
        intro: { chord: 'X.......X.......' },
        A: { chord: 'X..X..X...X..X..' },
        B: { chord: 'X..X..X...X.X...' } }, { patch: 'cryoBrass', patches: [null, null, 'psgPad'], vol: 11.5, gate: 0.46, lo: 54, hi: 75 }),
      { name: 'arp', type: 'psg', patch: 'psgCrystal', vol: 13, oct: 4, gate: 0.5, pan: 1, by: {
        A: { arp: '................|................|................|................|1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5|1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5|1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5|1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5', vol: 11 },
        B: { arp: '1 3 5 ^1 5 3 1 5 1 3 5 ^1 5 3 5 3' } } },
      { name: 'drums', type: 'dac', vol: 13, by: {
        intro: { drums: 'I...I...I.I.J.JJ|K.k.K.k.S.s.Ssss' },
        A: { drums: 'C.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS.k.K.k.S.ss|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.k.S.s.tttmmmff' },
        B: { drums: 'C.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS.k.K.k.P.SS|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.k.S.s.tttmmmff' } } },
      { name: 'hats', type: 'noise', vol: 12, pan: -0.25, by: {
        intro: { drums: '................|h.h.h.h.h.h.h.h.' },
        A: { drums: 'HhhhHhhhHhhhHhhh' },
        B: { drums: 'HhhhHhhoHhhhHhho' } } },
    ],
  };

  // Lava Reef Zone Act 2 — moody, mysterious subterranean Sandopolis-meets-Lava-Reef groove in
  // E minor (132 BPM): woody crypt bass, hollow haunt bells, vibrato PSG echoes, eerie bII color.
  S.lavareef2 = {
    title: 'Lava Reef Zone Act 2', bpm: 132, swing: 0.22, loudness: 0.16,
    ref: { bpm: 132, key: 'E minor', track: 'Lava Reef Act 2 (haunted cavern)' },
    sections: {
      intro: { bars: 4, chords: 'Em9 | Cmaj7 | Am9 | B7sus4 B7' },
      A: { bars: 8, chords: 'Em | Em | Cmaj7 | B7 | Em | Am7 | F#m7b5 | B7sus4 B7' },
      B: { bars: 8, chords: 'Am9 | Em9 | Cmaj7 | B7 | Am9 | Em9 | Fmaj7 | B7sus4 B7' },
      A2: { bars: 8, chords: '=A' },
      C: { bars: 8, chords: 'Em9 | Cmaj7 | Am9 | Em9 | Fmaj7 | Am9 | F#m7b5 | B7sus4 B7b9' },
    },
    form: ['intro', '|:', 'A', 'B', 'A2', 'C'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'cryptBass', vol: 15, oct: 2, gate: 0.56, by: {
        intro: { bass: 'R-------F-------|R-------F-------|R-------O---F---|R.R.R.R.R.R.F.A.', gate: 0.85 },
        A: { bass: 'R.rO.rR.R-.OrFA.|R.rO.RR.R-.OFRA.' },
        B: { bass: 'R.rO.RR.R.F.O.RA|R.rO.RR.R.F.O.FA' },
        C: { bass: 'R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------O---F---|R-------R.R.F.A.', gate: 0.85 } } },
      { name: 'lead', type: 'fm', patch: 'hauntBell', vol: 12.5, by: {
        intro: { mml: 'o5 b4. g8 e4 r4 | g4. e8 c4 r4 | a4. e8 c8 d8 e8 g8 | f+2 r8 <b8 >d+8 f+8' },
        A: { mml: `o4 e8. g16 b8 >e8^16 d16 <b8 g8 f+8 | e4^16 g16 b8 >d8. c16 <b8 g8 | g8. e16 c8 g8 b8. a16 g8 e8 | f+2 r8 d+8 f+8 a8 |
                   g8. f+16 e8 b8 >e8. d16 <b8 g8 | a4. e8 c8 r16 c16 e8 a8 | a4 g8 f+16 e16 f+8 a8 >c8 <a8 | b4. f+8 d+8 &f+8 a8 b8` },
        B: { patch: 'mournLead', vol: 12, mml: `o5 c8. <b16 a8 >c8 e8. d16 c8 <a8 | b4^16 g16 e8 g8. b16 >e8 d8 | c8. <g16^8 e8 g8. >c16 <b8 g8 | f+2 r8 d+8 f+8 b8 |
                   >c8. <a16^8 e8 a8. >c16 e8 c8 | <b4^16 g16 e8 g8. b16 a8 g8 | f8. e16 c8 <a8 >c8 f8 a8 g8 | f+4. d+8 <b8 >d+8 f+8 a8` },
        A2: { mml: `o5 e8. g16 b8 >e8^16 d16 <b8 g8 f+8 | e4^16 g16 b8 >d8. c16 <b8 g8 | g8. e16 c8 g8 b8. a16 g8 e8 | f+4. d+8 <b8 >d+8 f+8 a8 |
                    g8. b16 >e8 d8 c8 <b8 g8 e8 | a4. c8 e8 r16 e16 c8 <a8 | >c8. <b16 a8 f+8 a8 >c8 d+8 c8 | <b4 f+8 d+8 f+8 a8 b8 f+8` },
        C: { patch: 'cavernBell', vol: 12, mml: 'o5 b2. g4 | e2 g4 b4 | a2. e4 | g2 f+4 e4 | a2. f4 | e2 c4 <a4 | >c2 <a4 f+4 | b4 f+4 d+4 <b4' } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 3, vol: -5, patch: 'psgHaunt', pan: -1 },
      chordsPart({
        intro: { chord: 'X-------X-------', patch: 'strings', vol: 10, gate: 1 },
        A: { chord: '..X..X....X..X..', patch: 'clav', vol: 11, gate: 0.44 },
        B: { chord: 'X..X..X...X.X...', patch: 'anvilChord', vol: 11, gate: 0.48 },
        C: { chord: 'X-------X-------', patch: 'strings', vol: 10, gate: 1 } }, { lo: 55, hi: 76 }),
      { name: 'arp', type: 'psg', patch: 'psgHaunt', vol: 12.5, oct: 4, gate: 0.56, pan: 1, by: {
        intro: { arp: '1 3 5 ^1 5 3 1 5 1 3 5 ^1 5 3 1 5' },
        A: null,
        B: { arp: '1 5 ^1 5 3 5 ^1 5 1 5 ^1 5 3 5 ^1 5', patch: 'psgCrystal' },
        A2: null,
        C: { arp: '1 3 5 ^1 ^3 ^1 5 3 1 5 ^1 ^3 ^5 ^3 ^1 5', patch: 'psgCrystal', vol: 13 } } },
      { name: 'drums', type: 'dac', vol: 12, by: {
        intro: { drums: 'I...............|I.......J.......|I...J...I...J...|K...S.k.T.T.S.SS' },
        A: { drums: 'C..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K..kP.k.K.k.S.S.|K..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K..kS.k.K.S.TMFF' },
        B: { drums: 'C..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.P.SS|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K.k.S.s.TTMMFFSS' },
        C: { drums: 'I.......P.......|K.......P.......|I.......P.......|K.....k.S...S.s.|I.......P.......|K.......P.......|K.......S.......|K.k.S.s.T.T.M.FF' } } },
      { name: 'hats', type: 'noise', vol: 12.5, pan: 0.25, by: {
        intro: { drums: '................|................|H.h.H.h.H.h.H.h.|H.h.H.h.H.hhHhho' },
        A: { drums: 'HhHhHhHhHhHhHhHo' },
        B: { drums: 'HhhhHhhoHhhhHhho' },
        C: { drums: 'h.h.h.h.h.h.h.h.' } } },
    ],
  };

  // Egg Caldera Boss — intense climactic final-boss showdown in D minor (160 BPM):
  // full 6-channel YM2612 (5 FM + DAC) + 3 PSG + noise assault with multi-section escalation.
  S.lava_boss2 = {
    title: 'Egg Caldera Boss', bpm: 160, loudness: 0.2,
    ref: { bpm: 160, key: 'D minor', track: 'Final Boss (original)' },
    sections: {
      intro: { bars: 2, chords: 'Dm | Eb A7' },
      A: { bars: 8, chords: 'Dm | Dm | Bb | A7 | Dm | Gm | Eb | A7' },
      B: { bars: 8, chords: 'Gm | Dm | Bb | C | Gm | Dm | Em7b5 | A7' },
      C: { bars: 8, chords: 'Dm | Bb | Gm | A7 | Eb | Gm | Em7b5 | A7' },
    },
    form: ['intro', '|:', 'A', 'B', 'C'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'magmaBass', vol: 14.5, oct: 2, gate: 0.66, by: {
        intro: { bass: 'R.R.R.R.R.R.RRRR|R.R.R.R.R.R.RRRR' },
        A: { bass: 'R.RO.RR.R.RF.ROA' },
        B: { bass: 'R.RO.RR.R.RO.RFA' },
        C: { bass: 'R.R.O.R.R.F.O.FA|R.R.O.R.R.F.O.RA' } } },
      { name: 'lead', type: 'fm', patch: 'calderaLead', vol: 12.5, pan: -0.18, gate: 0.84, by: {
        intro: { mml: 'o4 d8 d8 f8 a8 >d4 c8 <a8 | b-4 a8 g8 a8 >c+8 e8 g8' },
        A: { mml: `o4 d8 d8 f8 d8 a8 d8 g8 f8 | e4 f8 g8 a4 >d8 <a8 | b-4. f8 d4 f8 b-8 | >c+4 <b-8 a8 g4 e4 |
                   d8 d8 a8 f8 >d8 <a8 >c8 <b-8 | g4 b-8 >d8 <b-4 g8 b-8 | >e-4 <b-8 g8 b-8 >e-8 d8 c8 | c+4 <a8 e8 a4 >c+4` },
        B: { patch: 'brassLead', vol: 12.5, mml: `o5 g4 d8 <b-8 >d8 g8 b-8 g8 | a4 f8 d8 f8 a8 >d8 <a8 | b-4 f8 d8 f8 b-8 >c8 <b-8 | >c2 <g4 e4 |
                   b-8 a8 g8 f8 g4 b-8 >d8 | f4 d8 <a8 >d4 f8 d8 | e4 <b-8 g8 b-4 >e8 d8 | c+4 <a8 e8 a4 >c+4` },
        C: { mml: `o5 d8 f8 a8 >d8 c8 <a8 f8 d8 | f8 d8 <b-8 >d8 f8 b-8 >d8 <b-8 | g8 b-8 >d8 g8 f8 d8 <b-8 g8 | a4 e8 c+8 e8 a8 >c+8 e8 |
                   e-8 d8 <b-8 g8 b-8 >e-8 g8 e-8 | d8 c8 <b-8 g8 b-8 >d8 f8 d8 | e8 d8 <b-8 g8 b-8 >e8 g8 f8 | e4 c+8 <a8 >c+8 e8 a4` } } },
      { name: 'counter', type: 'fm', patch: 'calderaBrass', vol: 9.5, pan: 0.25, gate: 0.78, by: {
        intro: { mml: 'o3 r1 | e-2 a2' },
        A: { mml: 'o3 d2. a4 | d2 f4 e4 | b-2. f4 | a2 e4 c+4 | d2. f4 | g2 d4 b-4 | e-2. b-4 | a2 e4 c+4' },
        B: { mml: 'o4 g2. d4 | f2 d4 <a4 | b-2. f4 | >c2 <g4 e4 | g2. d4 | f2 d4 <a4 | b-2 g4 e4 | a2 e4 c+4' },
        C: { mml: 'o4 d4 a4 f4 d4 | f4 d4 <b-4 >d4 | g4 d4 <b-4 g4 | a2 e4 c+4 | >e-4 <b-4 g4 b-4 | >d4 <b-4 g4 b-4 | >e4 <b-4 g4 e4 | a4 e4 c+4 <a4' } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 2, vol: -5.5, patch: 'psgEcho', pan: -1 },
      chordsPart({
        intro: { chord: 'X.......X.......' },
        A: { chord: 'X..X..X...X..X..' },
        B: { chord: 'X..X..X...X.X...' },
        C: { chord: 'X.X.X..XX.X.X...' } }, { patch: 'anvilChord', patches: [null, null, 'psgPad'], vol: 11, gate: 0.45, lo: 53, hi: 74 }),
      { name: 'arp', type: 'psg', patch: 'psgArp', vol: 13, oct: 4, gate: 0.48, pan: 1, by: {
        A: { arp: '................|................|................|................|1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5|1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5|1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5|1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5', vol: 11 },
        B: { arp: '1 3 5 ^1 5 3 1 5 1 3 5 ^1 5 3 5 3' },
        C: { arp: '1 3 5 ^1 ^3 ^1 5 3 1 3 5 ^1 ^3 ^1 5 3', patch: 'psgCrystal', vol: 13.5 } } },
      { name: 'drums', type: 'dac', vol: 12.5, by: {
        intro: { drums: 'I...I...I.I.J.JJ|K.k.K.k.S.s.Ssss' },
        A: { drums: 'C.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS.k.K.k.S.ss|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.k.S.s.tttmmmff' },
        B: { drums: 'C.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS.k.K.k.P.SS|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.k.S.s.tttmmmff' },
        C: { drums: 'C.kKS.k.K.kKS.k.|K.kKS.k.K.kKS.k.|K.kKS.k.K.kKS.k.|K.kKS.s.K.k.S.SS|C.kKS.k.K.kKS.k.|K.kKS.k.K.kKS.k.|K.kKS.k.K.kKS.k.|K.k.S.S.TTMMFFSS' } } },
      { name: 'hats', type: 'noise', vol: 13, pan: -0.25, by: {
        intro: { drums: '................|h.h.h.h.h.h.h.h.' },
        A: { drums: 'HhhhHhhhHhhhHhhh' },
        B: { drums: 'HhhhHhhoHhhhHhho' },
        C: { drums: 'HhHhHhHoHhHhHhHo' } } },
    ],
  };

  // North Pole Zone Act 1 — Gingerbread Village (original S3&K-style holiday groove, 134 BPM, G major)
  S.northpole = {
    title: 'North Pole Zone Act 1', bpm: 134, swing: 0.22, loudness: 0.15,
    ref: { bpm: 134, key: 'G major', track: 'Gingerbread Village (original)' },
    sections: {
      intro: { bars: 4, chords: 'G | Em7 | Cmaj7 | D7' },
      A: { bars: 8, chords: 'G | G | Cmaj7 | D7 | Em7 | Cmaj7 | Am7 | D7' },
      B: { bars: 8, chords: 'Cmaj7 | D7 | Bm7 | Em7 | Am7 | D7 | G | D7' },
    },
    form: ['intro', '|:', 'A', 'B'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'slapBass', vol: 14, oct: 2, gate: 0.64, by: {
        intro: { bass: 'R...R.O.F...T.O.|R...R.O.F...T.O.|R...R.O.F...T.O.|R.R.O.F.R.O.F.A.' },
        A: { bass: 'R..RO.F.R..OT.FA|R..RO.F.R.O.F.TA' },
        B: { bass: 'R..RO.F.R.T.O.FA' } } },
      { name: 'lead', type: 'fm', patch: 'sleighBell', vol: 12.5, pan: -0.18, gate: 0.85, by: {
        intro: { mml: 'o5 g4 b8 >d8 <b4 g4 | e4 g8 b8 g4 e4 | c4 e8 g8 >c4 <g4 | a4 f+8 d8 a4 d4' },
        A: { mml: `o5 g8 b8 >d4 <b8 g8 d4 | g8 a8 b8 >d8 <b4 g4 | c8 e8 g4 e8 c8 g4 | f+8 a8 >d4 <a4 f+4 |
                   e8 g8 b4 g8 e8 b4 | c8 e8 g4 >c8 <b8 g4 | a8 >c8 e4 c8 <a8 e4 | f+8 a8 >d8 c8 <a4 f+4` },
        B: { patch: 'xmasBrass', vol: 12, mml: `o5 e4 g8 >c8 <g4 e4 | f+4 a8 >d8 <a4 f+4 | d4 f+8 b8 f+4 d4 | e4 g8 b8 g4 e4 |
                   c4 e8 a8 e4 c4 | d4 f+8 a8 >d4 c4 | <b4 g8 d8 g4 b4 | a4 f+8 d8 a4 f+4` } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 3, vol: -5.5, patch: 'psgJingle', pan: 1 },
      chordsPart({
        intro: { chord: 'X---..X-..X---..', patch: 'toyBoxEP', vol: 10.5, gate: 0.72 },
        A: { chord: '..X...X...X..X..', patch: 'toyBoxEP', vol: 10.5, gate: 0.56 },
        B: { chord: 'X..X..X...X.X...', patch: 'ePiano', vol: 10.5, gate: 0.58 } }, { lo: 55, hi: 79 }),
      { name: 'arp', type: 'psg', patch: 'psgJingle', vol: 12, oct: 5, gate: 0.5, pan: -1, by: {
        intro: { arp: '1 3 5 ^1 5 3 1 5 1 3 5 ^1 5 3 5 3' },
        A: { arp: '1 5 3 5 ^1 5 3 5 1 5 3 5 ^1 5 3 5' },
        B: { arp: '1 3 5 ^1 ^3 ^1 5 3 1 3 5 ^1 ^3 ^1 5 3' } } },
      { name: 'drums', type: 'dac', vol: 12, by: {
        intro: { drums: 'K...S...K...S...|K...S...K...S...|K...S...K...S...|K.k.S.s.T.M.F.SS' },
        A: { drums: 'C...S..kK.k.S...|K...S..kK.k.S...|K...S..kK.k.S...|K...S..kK.k.S.S.|K...S..kK.k.S...|K...S..kK.k.S...|K...S..kK.k.S...|K.k.S.s.T.M.FFSS' },
        B: { drums: 'C..kP..kK.k.S..k|K..kP..kK.k.S..k|K..kP..kK.k.S..k|K..kP..kK.k.S.S.|K..kP..kK.k.S..k|K..kP..kK.k.S..k|K..kP..kK.k.S..k|K.k.S.s.TTMMFFSS' } } },
      { name: 'hats', type: 'noise', vol: 12, pan: 0.25, by: {
        intro: { drums: 'H.h.H.h.H.h.H.ho' },
        A: { drums: 'HhHhHhHoHhHhHhHo' },
        B: { drums: 'HhhhHhhoHhhhHhho' } } },
    ],
  };

  // Egg-Santa's Toy-Box Wrecker — Act 1 Boss (original mischievous holiday boss, 148 BPM, E minor)
  S.northpole_boss = {
    title: 'Egg-Santa Wrecker Boss', bpm: 148, loudness: 0.17,
    ref: { bpm: 148, key: 'E minor', track: 'Egg-Santa Act 1 Boss (original)' },
    sections: {
      intro: { bars: 2, chords: 'Em | B7' },
      A: { bars: 8, chords: 'Em | Em | C | B7 | Em | Am | C | B7' },
      B: { bars: 8, chords: 'Am | Em | C | D | Am | Em | F#m7b5 | B7' },
    },
    form: ['intro', '|:', 'A', 'B'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'pluckBass', vol: 14.5, oct: 2, gate: 0.65, by: {
        intro: { bass: 'R.R.R.R.R.R.RRRR|R.R.R.R.R.R.RRRR' },
        A: { bass: 'R.RO.RR.R.RF.ROA' },
        B: { bass: 'R.RO.RR.R.RO.RFA' } } },
      { name: 'lead', type: 'fm', patch: 'xmasBrass', vol: 12.5, pan: -0.18, gate: 0.82, by: {
        intro: { mml: 'o4 e8 e8 g8 b8 >e4 d8 <b8 | b4 a8 f+8 d+4 f+4' },
        A: { mml: `o4 e8 g8 b8 g8 e8 b8 a8 g8 | f+4 g8 a8 b4 >e8 <b8 | >c4. <g8 e4 g8 >c8 | <b4 a8 f+8 d+4 f+4 |
                   e8 g8 b8 >e8 d8 c8 <b8 g8 | a4 >c8 e8 c4 <a8 >c8 | <g4 e8 g8 >c4 <g4 | b4 f+8 d+8 f+4 b4` },
        B: { patch: 'sleighBell', vol: 12.5, mml: `o5 a4 e8 c8 e8 a8 >c8 <a8 | b4 g8 e8 g8 b8 >e8 <b8 | >c4 <g8 e8 g8 >c8 d8 c8 | d2 <a4 f+4 |
                   a8 g8 f+8 e8 a4 >c8 <a8 | g4 e8 <b8 >e4 g8 e8 | f+4 c8 <a8 >c4 f+8 e8 | d+4 <b8 f+8 b4 >d+4` } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 2, vol: -5.5, patch: 'psgEcho', pan: 1 },
      chordsPart({
        intro: { chord: 'X.......X.......' },
        A: { chord: 'X..X..X...X..X..' },
        B: { chord: 'X..X..X...X.X...' } }, { patch: 'clav', patches: [null, null, 'psgPad'], vol: 10.5, gate: 0.48, lo: 52, hi: 76 }),
      { name: 'arp', type: 'psg', patch: 'psgJingle', vol: 12.5, oct: 4, gate: 0.48, pan: -1, by: {
        A: { arp: '1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5' },
        B: { arp: '1 3 5 ^1 5 3 1 5 1 3 5 ^1 5 3 5 3' } } },
      { name: 'drums', type: 'dac', vol: 12, by: {
        intro: { drums: 'I...I...I.I.J.JJ|K.k.K.k.S.s.Ssss' },
        A: { drums: 'C.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS.k.K.k.S.ss|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.k.S.s.tttmmmff' },
        B: { drums: 'C.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS.k.K.k.P.SS|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.k.S.S.TTMMFFSS' } } },
      { name: 'hats', type: 'noise', vol: 12.5, pan: 0.25, by: {
        intro: { drums: '................|h.h.h.h.h.h.h.h.' },
        A: { drums: 'HhhhHhhhHhhhHhhh' },
        B: { drums: 'HhHhHhHoHhHhHhHo' } } },
    ],
  };

  // North Pole Zone Act 2 — Santa's Toy Workshop (magical high-speed workshop groove, 140 BPM, D major)
  S.northpole2 = {
    title: 'North Pole Zone Act 2', bpm: 140, swing: 0.18, loudness: 0.15,
    ref: { bpm: 140, key: 'D major', track: 'Toy Workshop (original)' },
    sections: {
      intro: { bars: 4, chords: 'D | Bm7 | Gmaj7 | A7' },
      A: { bars: 8, chords: 'D | D | Gmaj7 | A7 | Bm7 | Gmaj7 | Em7 | A7' },
      B: { bars: 8, chords: 'Gmaj7 | A7 | F#m7 | Bm7 | Em7 | A7 | D | A7' },
    },
    form: ['intro', '|:', 'A', 'B'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'slapBass', vol: 14, oct: 2, gate: 0.62, by: {
        intro: { bass: 'R..RO.F.R..OT.FA|R..RO.F.R..OT.FA|R..RO.F.R..OT.FA|R.R.O.F.R.O.F.A.' },
        A: { bass: 'R.RO.F.RR.OT.F.A|R.RO.F.RR.O.F.TA' },
        B: { bass: 'R.RO.F.RR.T.O.FA' } } },
      { name: 'lead', type: 'fm', patch: 'sleighBell', vol: 12.5, pan: -0.18, gate: 0.84, by: {
        intro: { mml: 'o5 d4 f+8 a8 f+4 d4 | b4 f+8 d8 f+4 b4 | g4 b8 >d8 <b4 g4 | a4 e8 c+8 e4 a4' },
        A: { mml: `o5 d8 f+8 a4 f+8 d8 a4 | d8 e8 f+8 a8 f+4 d4 | g8 b8 >d4 <b8 g8 d4 | e8 a8 >c+4 <a4 e4 |
                   f+8 b8 >d4 <b8 f+8 d4 | g8 b8 >d4 g8 f+8 d4 | e8 g8 b4 g8 e8 b4 | a8 >c+8 e8 d8 c+4 <a4` },
        B: { patch: 'xmasBrass', vol: 12, mml: `o5 g4 b8 >d8 <b4 g4 | a4 >c+8 e8 c+4 <a4 | f+4 a8 >c+8 <a4 f+4 | b4 >d8 f+8 d4 <b4 |
                   g4 b8 >e8 <b4 g4 | a4 >c+8 e8 g4 e4 | f+4 d8 <a8 >d4 f+4 | e4 c+8 <a8 >e4 c+4` } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 3, vol: -5.5, patch: 'psgJingle', pan: 1 },
      chordsPart({
        intro: { chord: 'X---..X-..X---..', patch: 'toyBoxEP', vol: 10.5, gate: 0.7 },
        A: { chord: '..X..X....X..X..', patch: 'toyBoxEP', vol: 10.5, gate: 0.5 },
        B: { chord: 'X..X..X...X.X...', patch: 'ePiano', vol: 10.5, gate: 0.54 } }, { lo: 54, hi: 78 }),
      { name: 'arp', type: 'psg', patch: 'psgCrystal', vol: 12.5, oct: 5, gate: 0.48, pan: -1, by: {
        intro: { arp: '1 3 5 ^1 5 3 1 5 1 3 5 ^1 5 3 5 3' },
        A: { arp: '1 5 3 5 ^1 5 3 5 1 5 3 5 ^1 5 3 5' },
        B: { arp: '1 3 5 ^1 ^3 ^1 5 3 1 3 5 ^1 ^3 ^1 5 3' } } },
      { name: 'drums', type: 'dac', vol: 12, by: {
        intro: { drums: 'K..kS...K..kS...|K..kS...K..kS...|K..kS...K..kS...|K.k.S.s.T.M.F.SS' },
        A: { drums: 'C..kS..kK.k.S..k|K..kS..kK.k.S..k|K..kS..kK.k.S..k|K..kS..kK.k.S.S.|K..kS..kK.k.S..k|K..kS..kK.k.S..k|K..kS..kK.k.S..k|K.k.S.s.TTMMFFSS' },
        B: { drums: 'C..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K..kP.k.K.k.S.S.|K..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K..kP.k.K.k.S..k|K.k.S.s.TTMMFFSS' } } },
      { name: 'hats', type: 'noise', vol: 12.5, pan: 0.25, by: {
        intro: { drums: 'HhHhHhHoHhHhHhHo' },
        A: { drums: 'HhhhHhhoHhhhHhho' },
        B: { drums: 'HhHhHhHoHhHhHhHo' } } },
    ],
  };

  // Egg-Santa's Mecha-Reindeer Sleigh — Act 2 Finale Boss (156 BPM, D minor)
  S.northpole_boss2 = {
    title: 'Egg-Santa Sleigh Finale', bpm: 156, loudness: 0.18,
    ref: { bpm: 156, key: 'D minor', track: 'Egg-Santa Act 2 Boss (original)' },
    sections: {
      intro: { bars: 2, chords: 'Dm | A7' },
      A: { bars: 8, chords: 'Dm | Dm | Bb | A7 | Dm | Gm | Bb | A7' },
      B: { bars: 8, chords: 'Gm | Dm | Bb | C | Gm | Dm | Em7b5 | A7' },
    },
    form: ['intro', '|:', 'A', 'B'],
    parts: [
      { name: 'bass', type: 'fm', patch: 'magmaBass', vol: 14.5, oct: 2, gate: 0.65, by: {
        intro: { bass: 'R.R.R.R.R.R.RRRR|R.R.R.R.R.R.RRRR' },
        A: { bass: 'R.RO.RR.R.RF.ROA' },
        B: { bass: 'R.RO.RR.R.RO.RFA' } } },
      { name: 'lead', type: 'fm', patch: 'xmasBrass', vol: 12.5, pan: -0.18, gate: 0.84, by: {
        intro: { mml: 'o4 d8 f8 a8 >d8 c8 <a8 f8 d8 | a4 g8 e8 c+4 e4' },
        A: { mml: `o4 d8 f8 a8 f8 d8 a8 g8 f8 | e4 f8 g8 a4 >d8 <a8 | b-4. f8 d4 f8 b-8 | >c+4 <b-8 a8 g4 e4 |
                   d8 f8 a8 >d8 c8 <b-8 a8 f8 | g4 b-8 >d8 <b-4 g8 b-8 | >d4 <b-8 f8 d4 f8 b-8 | >c+4 <a8 e8 a4 >c+4` },
        B: { patch: 'sleighBell', vol: 12.5, mml: `o5 g4 d8 <b-8 >d8 g8 b-8 g8 | a4 f8 d8 f8 a8 >d8 <a8 | b-4 f8 d8 f8 b-8 >c8 <b-8 | >c2 <g4 e4 |
                   b-8 a8 g8 f8 g4 b-8 >d8 | f4 d8 <a8 >d4 f8 d8 | e4 <b-8 g8 b-4 >e8 d8 | c+4 <a8 e8 a4 >c+4` } } },
      { name: 'echo', type: 'psg', copy: 'lead', delay: 2, vol: -5.5, patch: 'psgJingle', pan: 1 },
      chordsPart({
        intro: { chord: 'X.......X.......' },
        A: { chord: 'X..X..X...X..X..' },
        B: { chord: 'X..X..X...X.X...' } }, { patch: 'anvilChord', patches: [null, null, 'psgPad'], vol: 10.5, gate: 0.46, lo: 53, hi: 74 }),
      { name: 'arp', type: 'psg', patch: 'psgCrystal', vol: 13, oct: 4, gate: 0.48, pan: -1, by: {
        A: { arp: '1 5 3 5 1 5 3 5 1 5 3 5 1 5 3 5' },
        B: { arp: '1 3 5 ^1 ^3 ^1 5 3 1 3 5 ^1 ^3 ^1 5 3' } } },
      { name: 'drums', type: 'dac', vol: 12.5, by: {
        intro: { drums: 'I...I...I.I.J.JJ|K.k.K.k.S.s.Ssss' },
        A: { drums: 'C.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS.k.K.k.S.ss|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.k.S.s.tttmmmff' },
        B: { drums: 'C.kKS.k.K.kKS.k.|K.kKS.k.K.kKS.k.|K.kKS.k.K.kKS.k.|K.kKS.s.K.k.S.SS|C.kKS.k.K.kKS.k.|K.kKS.k.K.kKS.k.|K.kKS.k.K.kKS.k.|K.k.S.S.TTMMFFSS' } } },
      { name: 'hats', type: 'noise', vol: 13, pan: 0.25, by: {
        intro: { drums: '................|h.h.h.h.h.h.h.h.' },
        A: { drums: 'HhhhHhhhHhhhHhhh' },
        B: { drums: 'HhHhHhHoHhHhHhHo' } } },
    ],
  };

  G.Soundtrack = { patches: P, songs: S, sampleRate: 32000,
    // which songs loop, and which are one-shot jingles (the 1-up jingle resumes the music after it)
    jingles: ['clear', 'oneup', 'gameover'] };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
