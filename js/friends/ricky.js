// friends/ricky.js — Ricky (Classic Sonic Squirrel).
// Universal freed friend with russet-orange coat, big curled bushy tail, and nimble fast 'hop'.
// Strict 9-bit Sega Genesis quantized palette (00 24 48 6D 91 B6 DA FF). DOM-free on load.
(function (G) {
  'use strict';

  const PAL = {
    K: '#240000', // deep espresso outline
    O: '#DA6D24', // russet orange fur
    L: '#FFB648', // bright amber highlight
    D: '#914800', // deep russet shadow
    C: '#FFFFDA', // cream belly & cheek
    S: '#DAB691', // cream shadow
    W: '#FFFFFF', // eye sparkle
    E: '#000000', // eye pupil & nose
  };

  // 16x16 facing RIGHT, anchored bottom-center (8, 16)
  const RICKY_0 = [
    '..KKK...KK.KK...',
    '.KLLOK.KLOKLOK..',
    'KLLOOLKKOOOOOK..',
    'KLOOOLKOOLLOOOK.',
    'KLOODKOOOWEOOOK.',
    'KLODDKOOCEECCEK.',
    '.KODDKOOCCCCSK..',
    '.KODDKOOOCCSK...',
    '..KODKOOOCCK....',
    '..KODDOOOCCK....',
    '...KDDDOOCCSK...',
    '....KDDDOCCK....',
    '....KDOKKOK.....',
    '...KDOK..KOK....',
    '...KOK....KK....',
    '....KK..........',
  ];

  const RICKY_1 = [
    '................',
    '..KKK....KK.KK..',
    '.KLLOK..KLOKLOK.',
    'KLLOOLKKOOOOOOK.',
    'KLOOOLKOOLLOOOK.',
    'KLOODKOOOWEOOOK.',
    'KLODDKOOCEECCEK.',
    '.KODDKOOCCCCSK..',
    '.KODDKOOOCCSK...',
    '..KODKOOOCCK....',
    '..KODDOOOCCK....',
    '...KDDDOCCCK....',
    '....KDDOCCSK....',
    '.....KDOKKOK....',
    '.....KOK.KOK....',
    '......KK..KK....',
  ];

  if (!G.registerFriend) return;

  G.registerFriend('ricky', {
    name: 'Ricky',
    species: 'Squirrel',
    zones: null,
    behavior: 'hop',
    spritePrefix: 'ricky',
    physics: {
      xspMin: 1.3,
      xspMax: 2.1,
      initialYsp: -4.1,
      bounceY: -3.6,
      gravity: 0.21875,
    },
    buildSprites(GG) {
      if (!GG.pixFromGrid || !GG.addSprite) return;
      GG.addSprite('ricky0', GG.pixFromGrid(RICKY_0, PAL), 8, 16);
      GG.addSprite('ricky1', GG.pixFromGrid(RICKY_1, PAL), 8, 16);
    },
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
