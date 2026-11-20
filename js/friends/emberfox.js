// friends/emberfox.js — Emberfox (Original Lava Reef Volcanic Kit Fox).
// Lava Reef Zone native freed friend with crimson-orange coat, cream ruff, large fox ears,
// glowing gold-amber tail tip, agile 'bounce' leaps, and custom ember sparkle particles!
// Strict 9-bit Sega Genesis quantized palette (00 24 48 6D 91 B6 DA FF). DOM-free on load.
(function (G) {
  'use strict';

  const PAL = {
    K: '#240024', // volcanic obsidian outline
    R: '#DA2424', // crimson fox coat
    F: '#FF6D24', // bright flame-orange highlight
    M: '#910000', // deep ember shadow
    C: '#FFFFDA', // warm cream ruff & muzzle
    S: '#DAB691', // cream shadow
    Y: '#FFDA24', // glowing gold-amber tail tip & inner ear warmth
    W: '#FFFFFF', // white-hot tail core & eye sparkle
    E: '#000000', // dark eye & fox nose
  };

  // 16x16 facing RIGHT, anchored bottom-center (8, 16)
  // Frame 0: agile spring upward
  const EMBERFOX_0 = [
    '.......KK..KK...',
    '......KFYKKFYK..',
    '......KRYKKRYK..',
    '.KK...KFFRFFRK..',
    'KWWK.KFRRFRRRK..',
    'KWYKKKFRRWWEFK..',
    'KYYFKKRRREECCKK.',
    '.KFFRKKRRCCCCEK.',
    '..KFFRKRRCCCSK..',
    '..KFFRRRRCCSK...',
    '...KMRRRRCCK....',
    '....KMRRMRK.....',
    '...KMRK.KMK.....',
    '..KMFK...KFK....',
    '..KMK....KMK....',
    '...KK.....KK....',
  ];

  // Frame 1: bounding descent with tail flicked high
  const EMBERFOX_1 = [
    '................',
    '..KK..KK..KK....',
    '.KWWKKFYKKFYK...',
    'KWWYKKRYKKRYK...',
    'KYYFKKFFRFFRK...',
    '.KFFRKFRRFRRRK..',
    '.KFFRKFRRWWEFK..',
    '..KFRKKRREECCKK.',
    '..KMRRKKRCCCCEK.',
    '...KMRRRRCCCSK..',
    '....KMRRRCCSK...',
    '....KMRRRCCK....',
    '.....KMRKMK.....',
    '....KMFKKFK.....',
    '....KMK.KMK.....',
    '.....KK..KK.....',
  ];

  // Frame 2: sleek mid-air apex stretch with glowing tail flare
  const EMBERFOX_2 = [
    '................',
    '................',
    '.......KK..KK...',
    '......KFYKKFYK..',
    '......KRYKKRYK..',
    '..KK..KFFRFFRK..',
    '.KWWKKFRRFRRRK..',
    'KWWYYKFRRWWEFK..',
    'KYYFFKRRREECCKK.',
    '.KFFRRRRRCCCCEK.',
    '..KKMRRRRCCCSK..',
    '...KMFKMRCCKK...',
    '..KMK..KKKFK....',
    '..KK.....KMK....',
    '..........KK....',
    '................',
  ];

  const SPARK_COLORS = ['#FFDA24', '#FF6D24', '#FFFFB6'];

  if (!G.registerFriend) return;

  G.registerFriend('emberfox', {
    name: 'Emberfox',
    species: 'Volcanic Kit Fox',
    zones: ['lava'],
    behavior: 'bounce',
    spritePrefix: 'emberfox',
    physics: {
      xspMin: 1.2,
      xspMax: 1.9,
      initialYsp: -4.6,
      bounceY: -4.3,
      gravity: 0.195,
    },
    onHop(f) {
      if (!f.game || !f.game.particles) return;
      for (let i = 0; i < 3; i++) {
        f.game.particles.push({
          x: f.x - f.dir * (4 + i * 2) + (Math.random() - 0.5) * 3,
          y: f.y - 4 - Math.random() * 4,
          xsp: -f.dir * (0.4 + Math.random() * 0.7),
          ysp: -0.7 - Math.random() * 0.9,
          g: 0.04,
          life: 16 + Math.floor(Math.random() * 10),
          col: SPARK_COLORS[i % SPARK_COLORS.length],
          sz: i === 0 ? 2 : 1,
        });
      }
    },
    onUpdate(f) {
      if (!f.game || !f.game.particles) return;
      if ((f.t % 7) === 0) {
        f.game.particles.push({
          x: f.x - f.dir * 6,
          y: f.y - 8 + (Math.random() - 0.5) * 2,
          xsp: -f.dir * 0.25,
          ysp: -0.35 - Math.random() * 0.25,
          g: 0.02,
          life: 14,
          col: (f.t & 1) ? '#FFDA24' : '#FF6D24',
          sz: 1,
        });
      }
    },
    buildSprites(GG) {
      if (!GG.pixFromGrid || !GG.addSprite) return;
      GG.addSprite('emberfox0', GG.pixFromGrid(EMBERFOX_0, PAL), 8, 16);
      GG.addSprite('emberfox1', GG.pixFromGrid(EMBERFOX_1, PAL), 8, 16);
      GG.addSprite('emberfox2', GG.pixFromGrid(EMBERFOX_2, PAL), 8, 16);
    },
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
