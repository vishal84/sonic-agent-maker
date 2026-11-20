// maker/music.js — Procedural Sega Genesis YM2612 + SN76489 Soundtrack Composer (100% DOM-free).
// Generates valid G.Soundtrack.songs entries compliant with js/synth.js:
// <= 6 FM channels (incl. DAC), <= 3 PSG square channels, <= 1 noise channel, exact bar-aligned MML.
(function (G) {
  'use strict';

  const NOTE_NAMES = ['c', 'c+', 'd', 'e-', 'e', 'f', 'f+', 'g', 'a-', 'a', 'b-', 'b'];
  const KEY_PC = {
    C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5,
    'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
  };
  const CHORD_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

  const SCALES = {
    major:    [0, 2, 4, 5, 7, 9, 11],
    minor:    [0, 2, 3, 5, 7, 8, 10],
    dorian:   [0, 2, 3, 5, 7, 9, 10],
    phrygian: [0, 1, 3, 5, 7, 8, 10],
  };

  const STYLES = {
    upbeat_island: {
      bpm: 138, swing: 0.2, scale: 'major',
      bassPatch: 'slapBass', leadPatch: 'synthLead', chordPatch: 'ePiano', arpPatch: 'psgArp',
      bassPat: 'R.rO.rR.R-.OrRA.',
      chordPat: '..X..X....X..X..',
      arpPat: '1 3 5 ^1 5 3 1 5 1 3 5 ^1 ^3 ^1 5 3',
      drumA: 'C..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.S.TMFF',
      hatA: 'HhHhHhHhHhHhHhHo',
      progA: [[0, 'maj7'], [5, 'm7'], [3, 'maj7'], [4, '7'], [0, 'maj7'], [2, 'm7'], [3, 'maj7'], [4, '7']],
      progB: [[3, 'maj7'], [4, '7'], [2, 'm7'], [5, 'm7'], [1, 'm7'], [4, '7'], [0, 'maj7'], [4, '7']],
    },
    funk_night: {
      bpm: 134, swing: 0.28, scale: 'dorian',
      bassPatch: 'slapBass', leadPatch: 'iceLead', chordPatch: 'clav', arpPatch: 'psgCrystal',
      bassPat: 'R.rO.rR.R-.OrRA.',
      chordPat: '..X..X....X..X..',
      arpPat: '1 3 5 7 ^1 7 5 3 1 3 5 7 ^1 5 3 1',
      drumA: 'C..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S..k|K..kS.k.K.k.S.S.',
      hatA: 'HhHhHhHhHhHhHhHo',
      progA: [[0, 'm9'], [6, '9'], [3, '7'], [4, 'm7'], [0, 'm9'], [6, '9'], [5, 'm7'], [4, '7']],
      progB: [[2, 'maj7'], [6, '9'], [0, 'm9'], [3, '7'], [5, 'm7'], [3, '7'], [1, 'm7'], [4, '7']],
    },
    synthwave_city: {
      bpm: 142, swing: 0.08, scale: 'minor',
      bassPatch: 'nocturneBass', leadPatch: 'cryoLead', chordPatch: 'strings', arpPatch: 'psgCrystal',
      bassPat: 'R.O.R.O.R.O.R.FA',
      chordPat: 'X-------X-------',
      arpPat: '1 5 ^1 5 3 5 ^1 5 1 5 ^1 5 3 5 ^1 5',
      drumA: 'C.k.S.k.K.k.S.k.|K.k.S.k.K.k.S.k.|K.k.S.k.K.k.S.k.|K.k.S.k.K.S.TTFF',
      hatA: 'HhhhHhhhHhhhHhho',
      progA: [[0, 'm7'], [5, 'maj7'], [6, '7'], [4, 'm7'], [0, 'm7'], [5, 'maj7'], [2, 'maj7'], [6, '7']],
      progB: [[3, 'm7'], [5, 'maj7'], [0, 'm7'], [6, '7'], [3, 'm7'], [2, 'maj7'], [5, 'maj7'], [4, '7']],
    },
    industrial_rock: {
      bpm: 148, swing: 0, scale: 'phrygian',
      bassPatch: 'magmaBass', leadPatch: 'lavaLead', chordPatch: 'anvilChord', arpPatch: 'psgArp',
      bassPat: 'R.RO.RR.R.RF.ROA',
      chordPat: 'X..X..X...X..X..',
      arpPat: '1 5 1 5 3 5 1 5 1 5 ^1 5 3 5 1 5',
      drumA: 'C.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.kKS..kK.kKS..k|K.k.S.s.tttmmmff',
      hatA: 'HhhhHhhhHhhhHhhh',
      progA: [[0, 'm'], [1, 'maj7'], [0, 'm'], [6, 'm'], [0, 'm'], [1, 'maj7'], [3, 'm'], [4, '7']],
      progB: [[3, 'm'], [0, 'm'], [1, 'maj7'], [6, 'm'], [3, 'm'], [1, 'maj7'], [0, 'm'], [4, '7']],
    },
    mystic_ruins: {
      bpm: 128, swing: 0.14, scale: 'dorian',
      bassPatch: 'cryptBass', leadPatch: 'hauntBell', chordPatch: 'ePiano', arpPatch: 'psgHaunt',
      bassPat: 'R---O---R---F-A-',
      chordPat: 'X.......X.......',
      arpPat: '1 3 5 ^1 ^3 ^1 5 3 1 3 5 ^1 ^3 ^1 5 3',
      drumA: 'C...S...K.k.S...|K...S...K.k.S...|K...S...K.k.S...|K.k.S...T.M.F.S.',
      hatA: 'h.h.h.h.h.h.h.o.',
      progA: [[0, 'm7'], [3, '7'], [0, 'm7'], [6, 'maj7'], [5, 'm7'], [3, '7'], [2, 'maj7'], [4, '7']],
      progB: [[5, 'm7'], [2, 'maj7'], [0, 'm7'], [6, 'maj7'], [3, '7'], [1, 'm7'], [5, 'm7'], [4, '7']],
    },
    boss_frantic: {
      bpm: 154, swing: 0, scale: 'minor',
      bassPatch: 'pluckBass', leadPatch: 'brassLead', chordPatch: 'brass', arpPatch: 'psgArp',
      bassPat: 'R.R.O.R.R.R.F.A.',
      chordPat: 'X..X..X...X.X...',
      arpPat: '1 3 5 ^1 5 3 1 5 1 3 5 ^1 5 3 5 3',
      drumA: 'C.kKS.k.K.kKS.k.|K.kKS.k.K.kKS.k.|K.kKS.k.K.kKS.k.|K.kKS.s.K.S.TTFF',
      hatA: 'HhHhHhHoHhHhHhHo',
      progA: [[0, 'm'], [0, 'm'], [5, 'maj7'], [6, '7'], [0, 'm'], [3, 'm'], [5, 'maj7'], [4, '7']],
      progB: [[3, 'm'], [0, 'm'], [5, 'maj7'], [2, 'maj7'], [3, 'm'], [0, 'm'], [1, 'm'], [4, '7']],
    },
    boss_epic: {
      bpm: 160, swing: 0, scale: 'minor',
      bassPatch: 'magmaBass', leadPatch: 'calderaLead', chordPatch: 'calderaBrass', arpPatch: 'psgCrystal',
      bassPat: 'R.RO.RR.R.RO.RFA',
      chordPat: 'X.X.X..XX.X.X...',
      arpPat: '1 3 5 ^1 ^3 ^1 5 3 1 3 5 ^1 ^3 ^1 5 3',
      drumA: 'C.kKS.k.K.kKS.k.|K.kKS.k.K.kKS.k.|K.kKS.k.K.kKS.k.|K.k.S.S.TTMMFFSS',
      hatA: 'HhHhHhHoHhHhHhHo',
      progA: [[0, 'm'], [5, 'maj7'], [3, 'm'], [4, '7'], [0, 'm'], [5, 'maj7'], [6, '7'], [4, '7']],
      progB: [[3, 'm'], [6, '7'], [2, 'maj7'], [5, 'maj7'], [3, 'm'], [0, 'm'], [5, 'maj7'], [4, '7']],
    },
  };

  // Rhythmic templates where every array sums to EXACTLY 8 eighth-notes (= 1 bar of 4/4)
  const RHYTHMS = [
    [2, 1, 1, 2, 2],
    [1, 1, 2, 1, 1, 2],
    [3, 1, 2, 2],
    [2, 2, 1, 1, 2],
    [1, 1, 1, 1, 2, 2],
    [4, 2, 2],
  ];

  function durToMML(eighths, noteName) {
    // Converts 1, 2, 3, or 4 eighth-notes into exact MML token(s)
    if (eighths === 1) return noteName + '8';
    if (eighths === 2) return noteName + '4';
    if (eighths === 3) return noteName + '4.';
    if (eighths === 4) return noteName + '2';
    return noteName + '8';
  }

  function chordStr(rootPc, scaleArr, deg, qual) {
    const pc = (rootPc + scaleArr[((deg % scaleArr.length) + scaleArr.length) % scaleArr.length]) % 12;
    return CHORD_NAMES[pc] + qual;
  }

  function buildMelodyMML(rootPc, scaleArr, prog, seed, octBase) {
    const rand = G.rng((seed | 0) || 1337);
    const bars = [];
    let curOct = octBase;
    const prefix = 'o' + curOct + ' ';
    // Build a 2-bar motif and vary it across 8 bars for genuine catchy musicality
    const motifSteps = [];
    for (let m = 0; m < 8; m++) motifSteps.push(Math.floor(rand() * 7));

    for (let b = 0; b < prog.length; b++) {
      const degRoot = prog[b][0];
      const rhy = RHYTHMS[(Math.floor(rand() * RHYTHMS.length) + (b & 1)) % RHYTHMS.length];
      const toks = [];
      for (let i = 0; i < rhy.length; i++) {
        const d8 = rhy[i];
        // Occasional short rest on weak beat
        if (i > 0 && i === rhy.length - 1 && rand() < 0.22) {
          toks.push(durToMML(d8, 'r'));
          continue;
        }
        const scaleDeg = i === 0
          ? degRoot
          : (degRoot + motifSteps[(b * 2 + i) % motifSteps.length]) % 7;
        const semi = rootPc + scaleArr[scaleDeg];
        const targetOct = octBase + (semi >= 12 ? 1 : 0);
        const pc = semi % 12;
        let octMove = '';
        while (curOct < targetOct) { octMove += '>'; curOct++; }
        while (curOct > targetOct) { octMove += '<'; curOct--; }
        toks.push(octMove + durToMML(d8, NOTE_NAMES[pc]));
      }
      bars.push(toks.join(' '));
    }
    return prefix + bars.join(' | ');
  }

  function buildSong(spec) {
    spec = spec || {};
    const style = STYLES[spec.style] || STYLES.upbeat_island;
    const keyName = (spec.key && KEY_PC[spec.key] !== undefined) ? spec.key : 'C';
    const rootPc = KEY_PC[keyName];
    const scaleName = SCALES[spec.scale] ? spec.scale : style.scale;
    const scaleArr = SCALES[scaleName];
    const bpm = Math.max(112, Math.min(168, Math.round(spec.bpm || style.bpm)));
    const seed = (spec.seed | 0) || 42;

    const introProg = [style.progA[0], style.progA[style.progA.length - 1]];
    const chordsIntro = introProg.map(([d, q]) => chordStr(rootPc, scaleArr, d, q)).join(' | ');
    const chordsA = style.progA.map(([d, q]) => chordStr(rootPc, scaleArr, d, q)).join(' | ');
    const chordsB = style.progB.map(([d, q]) => chordStr(rootPc, scaleArr, d, q)).join(' | ');

    const mmlA = buildMelodyMML(rootPc, scaleArr, style.progA, seed + 17, 4);
    const mmlB = buildMelodyMML(rootPc, scaleArr, style.progB, seed + 53, 5);

    const bassPatch = (spec.bassPatch && G.Soundtrack && G.Soundtrack.patches[spec.bassPatch]) ? spec.bassPatch : style.bassPatch;
    const leadPatch = (spec.leadPatch && G.Soundtrack && G.Soundtrack.patches[spec.leadPatch]) ? spec.leadPatch : style.leadPatch;

    return {
      title: spec.title || ('Custom ' + (spec.style || 'Zone') + ' (' + keyName + ' ' + scaleName + ')'),
      bpm,
      swing: style.swing || 0,
      loudness: 0.16,
      ref: { bpm, key: keyName + ' ' + scaleName, track: 'Procedural Maker Track' },
      sections: {
        intro: { bars: 2, chords: chordsIntro },
        A: { bars: 8, chords: chordsA },
        B: { bars: 8, chords: chordsB },
      },
      form: ['intro', '|:', 'A', 'B'],
      parts: [
        {
          name: 'bass', type: 'fm', patch: bassPatch, vol: 14.5, oct: 2, gate: 0.55,
          by: {
            intro: { bass: 'R-------O-------|R-------R---F-A-', gate: 0.85 },
            A: { bass: style.bassPat },
            B: { bass: style.bassPat },
          },
        },
        {
          name: 'lead', type: 'fm', patch: leadPatch, vol: 12, pan: -0.15, gate: 0.85,
          by: {
            intro: { mml: 'r1 | r1' },
            A: { mml: mmlA },
            B: { mml: mmlB },
          },
        },
        { name: 'echo', type: 'psg', copy: 'lead', delay: 3, vol: -6, patch: 'psgEcho', pan: -1 },
        {
          name: 'chords', voices: ['fm', 'fm', 'psg'], pans: [-0.8, 0.8, 0],
          patch: style.chordPatch, patches: [null, null, 'psgPad'],
          vol: 10, psgVol: -3, lo: 58, hi: 78,
          by: {
            intro: { chord: 'X-------X-------', gate: 0.9 },
            A: { chord: style.chordPat, gate: 0.45 },
            B: { chord: style.chordPat, gate: 0.45 },
          },
        },
        {
          name: 'arp', type: 'psg', patch: style.arpPatch, vol: 12.5, oct: 4, gate: 0.55, pan: 1,
          by: {
            intro: { arp: style.arpPat },
            A: null,
            B: { arp: style.arpPat },
          },
        },
        {
          name: 'drums', type: 'dac', vol: 12,
          by: {
            intro: { drums: 'K.......S.......|K.k.S...T.M.F.SS' },
            A: { drums: style.drumA },
            B: { drums: style.drumA },
          },
        },
        {
          name: 'hats', type: 'noise', vol: 12, pan: 0.2,
          by: {
            intro: { drums: 'h.h.h.h.h.h.h.h.|H.h.H.h.H.h.H.ho' },
            A: { drums: style.hatA },
            B: { drums: style.hatA },
          },
        },
      ],
    };
  }

  function register(cue, musicSpec, audio) {
    if (!musicSpec) return 'level';
    if (musicSpec.mode === 'preset') {
      const k = musicSpec.track || 'level';
      return (G.Soundtrack && G.Soundtrack.songs && G.Soundtrack.songs[k]) ? k : 'level';
    }
    const song = buildSong(musicSpec);
    if (G.Soundtrack && G.Soundtrack.songs) {
      G.Soundtrack.songs[cue] = song;
    }
    if (audio && typeof audio.invalidateTrack === 'function') {
      audio.invalidateTrack(cue);
    }
    return cue;
  }

  G.MakerMusic = {
    STYLES,
    SCALES,
    KEY_PC,
    buildSong,
    register,
  };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
