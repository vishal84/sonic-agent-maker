// friends/tocky.js — Tocky (Classic Sonic Turtle).
// Universal freed friend with bright emerald patterned shell, golden head & flippers,
// and sturdy 'bounce' hops.
// Strict 9-bit Sega Genesis quantized palette (00 24 48 6D 91 B6 DA FF). DOM-free on load.
(function (G) {
  'use strict';

  const PAL = {
    K: '#002400', // deep forest-black outline
    G: '#24B648', // bright emerald shell
    L: '#6DFF6D', // lively lime shell highlight
    D: '#006D24', // dark emerald scute ridges
    C: '#FFFFB6', // pale cream shell rim & plastron
    Y: '#FFDA48', // warm golden head & flippers
    O: '#DA9124', // golden-ochre shadow
    W: '#FFFFFF', // eye glint
    E: '#000000', // pupil
  };

  // 16x16 facing RIGHT, anchored bottom-center (8, 16)
  const TOCKY_0 = [
    '................',
    '................',
    '................',
    '...KKKKKK.......',
    '..KLLGGGDK......',
    '.KLGGLGGDDK.KKK.',
    'KGGDDGGDDGKKYYYK',
    'KGLGGDDGGLKYWEOK',
    'KGGGDGGGGDKYEEYK',
    'KDDGDDDDGDKYYOOK',
    '.KCCCCCCCCKYYKK.',
    '..KKCCCCCCCYKK..',
    '..KYYKCCCCKYYK..',
    '.KYYOKKKKKKOYK..',
    '.KOOK......KOK..',
    '..KK........KK..',
  ];

  const TOCKY_1 = [
    '................',
    '................',
    '................',
    '................',
    '...KKKKKK.......',
    '..KLLGGGDK......',
    '.KLGGLGGDDK.KK..',
    'KGGDDGGDDGKKYYK.',
    'KGLGGDDGGLKYWEK.',
    'KGGGDGGGGDKYEEK.',
    'KDDGDDDDGDKYYOK.',
    '.KCCCCCCCCKKYK..',
    '..KCCCCCCCCKK...',
    '...KYYKKKYYK....',
    '...KOOK.KOOK....',
    '....KK...KK.....',
  ];

  if (!G.registerFriend) return;

  G.registerFriend('tocky', {
    name: 'Tocky',
    species: 'Turtle',
    zones: null,
    behavior: 'bounce',
    spritePrefix: 'tocky',
    physics: {
      xspMin: 0.85,
      xspMax: 1.45,
      initialYsp: -4.2,
      bounceY: -3.9,
      gravity: 0.215,
    },
    buildSprites(GG) {
      if (!GG.pixFromGrid || !GG.addSprite) return;
      GG.addSprite('tocky0', GG.pixFromGrid(TOCKY_0, PAL), 8, 16);
      GG.addSprite('tocky1', GG.pixFromGrid(TOCKY_1, PAL), 8, 16);
    },
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
