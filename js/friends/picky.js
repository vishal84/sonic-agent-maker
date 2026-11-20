// friends/picky.js — Picky (Classic Sonic Pig).
// Universal freed friend with rosy pink coat, snout, perky ears, curly tail, and jaunty 'hop'.
// Strict 9-bit Sega Genesis quantized palette (00 24 48 6D 91 B6 DA FF). DOM-free on load.
(function (G) {
  'use strict';

  const PAL = {
    K: '#240024', // dark plum outline
    P: '#FF91B6', // rosy pig pink
    L: '#FFDADA', // light pink highlight
    D: '#DA486D', // deep rose shadow & snout rim
    M: '#912448', // dark rose nostril / inner ear
    H: '#482424', // dark trotters
    W: '#FFFFFF', // eye glint
    E: '#000000', // pupil
  };

  // 16x16 facing RIGHT, anchored bottom-center (8, 16)
  const PICKY_0 = [
    '................',
    '.....KK..KK.....',
    '....KLPKKLPK....',
    '....KPMKKMPK....',
    '...KPLLLLLPPK...',
    '..KPLPPPPPWEPK..',
    '..KPPPPPPPEEPKK.',
    '.KKPPPPPPPPPDMDK',
    'KDKPPPPPPPPPDDDK',
    '.K.KPPPPPPPPPPK.',
    '..KPPPPPPPPPDDK.',
    '..KPPDDDDPPDDK..',
    '...KKDDDDDDKK...',
    '...KHK....KHK...',
    '..KHK......KHK..',
    '...KK......KK...',
  ];

  const PICKY_1 = [
    '................',
    '................',
    '....KK...KK.....',
    '...KLPKKKLPK....',
    '...KPMKKKMPK....',
    '..KPLLLLLPPPK...',
    '.KKPLPPPPPWEPK..',
    'KDKPPPPPPPEEPKK.',
    '.K.KPPPPPPPPDMDK',
    '..KPPPPPPPPPDDDK',
    '..KPPPPPPPPPPPK.',
    '..KPPDDDDPPPDDK.',
    '...KKDDDDDDDKK..',
    '....KHK..KHK....',
    '....KHK..KHK....',
    '.....KK...KK....',
  ];

  if (!G.registerFriend) return;

  G.registerFriend('picky', {
    name: 'Picky',
    species: 'Pig',
    zones: null,
    behavior: 'hop',
    spritePrefix: 'picky',
    physics: {
      xspMin: 0.95,
      xspMax: 1.65,
      initialYsp: -3.9,
      bounceY: -3.4,
      gravity: 0.21875,
    },
    buildSprites(GG) {
      if (!GG.pixFromGrid || !GG.addSprite) return;
      GG.addSprite('picky0', GG.pixFromGrid(PICKY_0, PAL), 8, 16);
      GG.addSprite('picky1', GG.pixFromGrid(PICKY_1, PAL), 8, 16);
    },
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
