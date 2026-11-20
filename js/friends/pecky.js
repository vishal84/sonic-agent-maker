// friends/pecky.js — Pecky (Classic Sonic Penguin).
// Ice Cap Zone native freed friend with navy-black tuxedo, snow-white belly, gold beak & feet,
// dedicated belly-slide frame (pecky2), and playful 'slide'-hop behavior.
// Strict 9-bit Sega Genesis quantized palette (00 24 48 6D 91 B6 DA FF). DOM-free on load.
(function (G) {
  'use strict';

  const PAL = {
    K: '#000000', // crisp outline & pupil
    N: '#242448', // deep navy tuxedo plumage
    B: '#484891', // royal navy crown & flipper highlight
    W: '#FFFFFF', // snow-white belly & face
    G: '#B6DAFF', // icy sky-blue belly shadow
    Y: '#FFDA24', // bright gold beak & webbed feet
    O: '#DA6D00', // warm amber beak & foot shade
  };

  // 16x16 facing RIGHT, anchored bottom-center (8, 16)
  // Frame 0: cheerful hop-up with flippers raised
  const PECKY_0 = [
    '.....KKKKKK.....',
    '....KBBBBNNK....',
    '...KBBNNNNNNK...',
    '...KNNNNWWWNK...',
    '..KNNNNWWWKWK...',
    '.KBNKNNWWWKWKK..',
    'KBNKKNNWWWWKYYK.',
    'KBNKNNNWWWWKOYK.',
    '.KKKNNNWWWGKKK..',
    '...KNNNNWWWWK...',
    '...KNNNNWWWGK...',
    '....KNNNWWGGK...',
    '.....KNNWGGK....',
    '.....KKNNNNK....',
    '....KYYKKYYK....',
    '....KOOKKOOK....',
  ];

  // Frame 1: landing / waddle with flippers down
  const PECKY_1 = [
    '................',
    '.....KKKKKK.....',
    '....KBBBBNNK....',
    '...KBBNNNNNNK...',
    '...KNNNNWWWNK...',
    '...KNNNWWWKWK...',
    '...KNNNWWWKWKK..',
    '...KNNNWWWWKYYK.',
    '..KNNNNNWWWKOYK.',
    '..KNNBNNWWWGKK..',
    '..KNNBNWWWGK....',
    '..KNNKKWWGGK....',
    '...KK.KNWGGK....',
    '......KNNNNK....',
    '.....KYYKKYYK...',
    '.....KOOKKOOK...',
  ];

  // Frame 2: joyful Ice Cap belly-slide!
  const PECKY_2 = [
    '................',
    '................',
    '................',
    '................',
    '................',
    '.......KKKKK....',
    '......KBBBNNK...',
    '.....KBBNNWWNK..',
    '.KK.KNNNNWWKWKK.',
    'KYYKKBNNNNWWKYYK',
    'KOOKBNNNNWWWKOYK',
    '.KKKNNBNNWWWWKK.',
    '..KNNNBWWWWWGK..',
    '...KKWWWWWWGGK..',
    '....KGGGGGGGK...',
    '.....KKKKKKK....',
  ];

  if (!G.registerFriend) return;

  G.registerFriend('pecky', {
    name: 'Pecky',
    species: 'Penguin',
    zones: ['ice'],
    behavior: 'slide',
    spritePrefix: 'pecky',
    physics: {
      xspMin: 1.25,
      xspMax: 1.95,
      initialYsp: -3.7,
      bounceY: -2.8,
      gravity: 0.21,
      slideFrames: 12,
      slideBoost: 1.25,
    },
    onHop(f) {
      if (f.game && f.game.particles) {
        for (let i = 0; i < 2; i++) {
          f.game.particles.push({
            x: f.x - f.dir * (3 + i * 2),
            y: f.y - 2,
            xsp: -f.dir * (0.5 + i * 0.4),
            ysp: -0.8 - i * 0.3,
            g: 0.08,
            life: 14,
            col: i === 0 ? '#FFFFFF' : '#B6DAFF',
            sz: 2,
          });
        }
      }
    },
    buildSprites(GG) {
      if (!GG.pixFromGrid || !GG.addSprite) return;
      GG.addSprite('pecky0', GG.pixFromGrid(PECKY_0, PAL), 8, 16);
      GG.addSprite('pecky1', GG.pixFromGrid(PECKY_1, PAL), 8, 16);
      GG.addSprite('pecky2', GG.pixFromGrid(PECKY_2, PAL), 8, 16);
    },
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
