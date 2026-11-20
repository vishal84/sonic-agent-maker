// friends/cucky.js — Cucky (Classic Sonic Chicken).
// Universal freed friend with white plumage, red comb/wattle, gold beak, and low-gravity 'flutter'.
// Strict 9-bit Sega Genesis quantized palette (00 24 48 6D 91 B6 DA FF). DOM-free on load.
(function (G) {
  'use strict';

  const PAL = {
    K: '#242424', // outline
    W: '#FFFFFF', // bright white plumage
    G: '#DADAFF', // soft feather shadow
    S: '#9191B6', // under-wing & belly shade
    R: '#DA2424', // bright red comb & wattle
    M: '#910000', // deep red shade
    Y: '#FFDA24', // gold beak & feet
    O: '#DA6D00', // amber beak/foot shadow
    E: '#000000', // eye
  };

  // 16x16 facing RIGHT, anchored bottom-center (8, 16)
  const CUCKY_0 = [
    '......KK.KK.....',
    '.....KRRKRRK....',
    '.KK..KMRRMRK....',
    'KWWK.KWWWWWK....',
    'KWGGKKWWWWEWK...',
    'KWGSWKWWWWEWKK..',
    '.KWSSKWWWWWKYYK.',
    '.KKWWKWWWWWKOYK.',
    'KWKWWWWWWWWWKKRK',
    'KWGGWWWWWWWWKRMK',
    '.KGGWWWWWWGGKKK.',
    '..KSSGGGGSSK....',
    '...KKSSSSKK.....',
    '....KYK.KYK.....',
    '...KOYK.KOYK....',
    '....KK...KK.....',
  ];

  const CUCKY_1 = [
    '................',
    '......KK.KK.....',
    '.....KRRKRRK....',
    '.....KMRRMRK....',
    '.....KWWWWWK....',
    '.KK.KWWWWWEWK...',
    'KWWKWWWWWWWEWKK.',
    'KWGGWWWWWWWWKYYK',
    '.KGGKWWWWWGGKOYK',
    '..KKWWGWWWGWKKRK',
    '..KWWGGWWGSSKRMK',
    '..KWGGSSGGSSKKK.',
    '...KKSSSSSSK....',
    '....KKYKKYK.....',
    '.....KOYKOYK....',
    '......KK.KK.....',
  ];

  if (!G.registerFriend) return;

  G.registerFriend('cucky', {
    name: 'Cucky',
    species: 'Chicken',
    zones: null,
    behavior: 'flutter',
    spritePrefix: 'cucky',
    physics: {
      xspMin: 1.0,
      xspMax: 1.75,
      initialYsp: -3.7,
      bounceY: -3.2,
      gravity: 0.14,
      flapAmp: 0.09,
      flapFreq: 0.30,
      flapSpeed: 4,
    },
    buildSprites(GG) {
      if (!GG.pixFromGrid || !GG.addSprite) return;
      GG.addSprite('cucky0', GG.pixFromGrid(CUCKY_0, PAL), 8, 16);
      GG.addSprite('cucky1', GG.pixFromGrid(CUCKY_1, PAL), 8, 16);
    },
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
