// friends/flicky.js — Flicky (authentic Sonic 3 Blue Flicky bluebird).
// Universal freed friend with classic wing-flapping 'flutter' behavior and legacy 'animal' aliases.
// Authentic S3 VDP art decoded from General/Sprites/Animals/Blue Flicky.nem + Map - Animals 1.asm.
// DOM-free on load.
(function (G) {
  'use strict';

  const FLICKY_RLE = {
    flicky0: [16, 16, 8, 16, 'A22DA16EDC3D2A9DC2BC3DA4DCAEDC5BCDA2EC2E2DC3DMBMDA2EC2DED2CE2BPMEA2EC2DED2E3BPMEAEDEC2ED4EBPME2DC2ECE2D2G2EBIPA2CBCDCE3G2E2I2A2IEC2DEP2E3L2A2I2EP3A10PI2A14PL3A13P3A10'],
    flicky1: [16, 16, 8, 16, 'A6DA16EDC3D2A9DC2BC3DA7EDC5BCDA6EDC3DMBMDEA5ED2CE2BPME2DAD2AE2DE3BPME2D2C2DE2D3EBPMEA2CD4E2DG2EBIPA2C2D3CDEG2E2I2A2IC2D3EPE3L2A2I2LPC2DA9ILPAP2CDA8ILPA2EPCA8P2A5PA23'],
  };

  if (!G.registerFriend) return;

  G.registerFriend('flicky', {
    name: 'Flicky',
    species: 'Bluebird',
    zones: null,
    behavior: 'flutter',
    spritePrefix: 'flicky',
    aliases: ['animal'],
    spriteAliases: {
      animal0: 'flicky0',
      animal1: 'flicky1',
    },
    physics: {
      xspMin: 1.1,
      xspMax: 1.9,
      initialYsp: -3.8,
      bounceY: -3.3,
      gravity: 0.135,
      flapAmp: 0.08,
      flapFreq: 0.28,
      flapSpeed: 4,
    },
    buildSprites(GG) {
      if (!GG.decodeRLE || !GG.addSprite || !GG.Characters || !GG.Characters.sonic) return;
      const pal = GG.Characters.sonic.palettes.main;
      for (const [name, entry] of Object.entries(FLICKY_RLE)) {
        const d = GG.decodeRLE(entry, pal);
        GG.addSprite(name, d.pix, d.ax, d.ay);
      }
    },
  });
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
