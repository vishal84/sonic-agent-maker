// friends/pocky.js — Pocky (Classic Sonic Rabbit).
// Universal freed friend with tall ears, fluffy cotton tail, and energetic high 'bounce' hops.
// Strict 9-bit Sega Genesis quantized palette (00 24 48 6D 91 B6 DA FF). DOM-free on load.
(function (G) {
  'use strict';

  const PAL = {
    K: '#242424', // outline
    B: '#914824', // warm chestnut-brown back & ears
    D: '#6D2400', // deep chestnut shade
    W: '#FFFFFF', // bright white cotton tail & highlight
    C: '#FFFFDA', // warm cream fur
    S: '#DAB691', // soft tan shading
    P: '#FF91B6', // pink inner ear & bunny nose
    E: '#000000', // pupil
  };

  // 16x18 facing RIGHT, anchored bottom-center (8, 18)
  const POCKY_0 = [
    '.....KK.KK......',
    '....KBPKBPK.....',
    '....KBPKBPK.....',
    '....KBPKBPK.....',
    '.....KBCBCK.....',
    '....KBBCCCCK....',
    '....KBCWWECK....',
    '....KBCWEEPK....',
    '....KBBCCCSK....',
    '.KK.KBBBCCSK....',
    'KWWKKBBCCWSK....',
    'KWWKBBBCWSK.....',
    '.KKKDBBBCK......',
    '...KDBSSCK......',
    '..KDBSK.KCK.....',
    '..KSSK..KCK.....',
    '..KWWK...KK.....',
    '...KK...........',
  ];

  const POCKY_1 = [
    '................',
    '....KK..KK......',
    '...KBPKKBPK.....',
    '...KBPKKBPK.....',
    '....KBPKBPK.....',
    '.....KBCBCK.....',
    '....KBBCCCCK....',
    '....KBCWWECK....',
    '....KBCWEEPK....',
    '....KBBCCCSK....',
    '.KK.KBBBCCSK....',
    'KWWKKBBCCWK.....',
    'KWWKBBBCWSK.....',
    '.KKKDBBCCSK.....',
    '...KDBBWWK......',
    '....KSSWWK......',
    '....KWWKK.......',
    '.....KK.........',
  ];

  if (!G.registerFriend) return;

  G.registerFriend('pocky', {
    name: 'Pocky',
    species: 'Rabbit',
    zones: null,
    behavior: 'bounce',
    spritePrefix: 'pocky',
    physics: {
      xspMin: 1.0,
      xspMax: 1.7,
      initialYsp: -4.8,
      bounceY: -4.6,
      gravity: 0.20,
    },
    buildSprites(GG) {
      if (!GG.pixFromGrid || !GG.addSprite) return;
      GG.addSprite('pocky0', GG.pixFromGrid(POCKY_0, PAL), 8, 18);
      GG.addSprite('pocky1', GG.pixFromGrid(POCKY_1, PAL), 8, 18);
    },
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
