// friends/seal.js — Rocky (authentic Sonic 3 Arctic Seal).
// Ice Cap native freed friend with playful 'slide'-hop behavior and legacy 'rocky' alias.
// Authentic S3 VDP art decoded from General/Sprites/Animals/Seal.nem + Map - Animals 4.asm.
// DOM-free on load.
(function (G) {
  'use strict';

  const SEAL_RLE = {
    seal0: [16, 16, 8, 16, 'A23PO2N2O2A8PON2BN2O2A7O2NB3NBNA7ONB3N2BNPA6ONB3NBPNPA6O2NB2NBPNPA6PO2N3BPBPANOA4ONB3NB2NABO3NOPOB6NBOBN4O3B4NAN3BNB2N2O3P2A4ONB4NOPN2BN2A2ON2B2N2ONB2NOPA3ON5PONOPA6O2NO3P4A2'],
    seal1: [16, 16, 8, 16, 'A6PO2N2O2A8PON2BN2O2A7O2NB3NBNA7ONB3N2BNPA6ONB3NBPNPA6O2NB2NBPNPA6PO2N3BPBPA7ONB3NB2NA7POB6NA6POPOB4NA6PON3O2P2A3BPOPN2B2NO2POPA2NBNONB2N2ONOPOA2PBON2BN2ONBNPOA2N2O2N4PONBNPA2OPAPON2O2PON3A2'],
  };

  if (!G.registerFriend) return;

  G.registerFriend('seal', {
    name: 'Rocky',
    species: 'Seal',
    zones: ['ice'],
    behavior: 'slide',
    spritePrefix: 'seal',
    aliases: ['rocky'],
    physics: {
      xspMin: 1.1,
      xspMax: 1.8,
      initialYsp: -3.6,
      bounceY: -2.9,
      gravity: 0.21,
      slideFrames: 8,
      slideBoost: 1.15,
    },
    onHop(f) {
      if (f.game && f.game.particles && f.level && f.level.theme === 'ice') {
        f.game.particles.push({
          x: f.x - f.dir * 4, y: f.y - 2,
          xsp: -f.dir * 0.6, ysp: -0.9,
          g: 0.08, life: 14, col: '#DADAFF', sz: 2,
        });
      }
    },
    buildSprites(GG) {
      if (!GG.decodeRLE || !GG.addSprite || !GG.Characters || !GG.Characters.sonic) return;
      const pal = GG.Characters.sonic.palettes.main;
      for (const [name, entry] of Object.entries(SEAL_RLE)) {
        const d = GG.decodeRLE(entry, pal);
        GG.addSprite(name, d.pix, d.ax, d.ay);
      }
    },
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
