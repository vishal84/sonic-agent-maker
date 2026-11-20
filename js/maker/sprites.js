// maker/sprites.js — Procedural Sega Genesis Badnik & Boss Attachment Sprite Synthesizer.
// 100% DOM-free on load; compiles G.Pix bitmaps into G.sprites only when running in a browser
// with document.createElement('canvas') available.
(function (G) {
  'use strict';

  const DEFAULT_PAL = {
    primary: '#DA2424',
    shade: '#910000',
    highlight: '#FF6D48',
    accent: '#FFDA24',
    metal: '#B6B6DA',
    eye: '#48FFFF',
  };

  function q(hex, fallback) {
    const h = hex || fallback || '#DA2424';
    return G.quantizeGenesisHex ? G.quantizeGenesisHex(h) : h;
  }

  function normPal(pal) {
    pal = pal || {};
    return {
      primary: q(pal.primary, DEFAULT_PAL.primary),
      shade: q(pal.shade, DEFAULT_PAL.shade),
      highlight: q(pal.highlight, DEFAULT_PAL.highlight),
      accent: q(pal.accent, DEFAULT_PAL.accent),
      metal: q(pal.metal, DEFAULT_PAL.metal),
      eye: q(pal.eye, DEFAULT_PAL.eye),
      K: '#000000',
      W: '#FFFFFF',
    };
  }

  // ------------------------------------------------ Parametric Badnik Pix Composer --
  function drawBadnikFrame(spec, phase) {
    const P = normPal(spec.palette);
    const p = new G.Pix(32, 32);
    const ch = spec.chassis || 'beetle';
    const vis = spec.visor || 'twin_eyes';
    const app = spec.appendage || 'treads';
    const wep = spec.weapon || 'none';
    const bob = phase === 1 ? -1 : 0;
    const atk = phase === 2;

    // 1. Appendages behind body
    if (app === 'wings') {
      const wy = phase === 1 ? 6 : 11;
      p.ellipse(12, wy, 7, 3.5, P.W);
      p.ellipse(20, wy - 1, 6, 3, P.metal);
    } else if (app === 'jet') {
      p.rect(20, 13 + bob, 6, 6, P.metal);
      p.tri(26, 14 + bob, 26, 18 + bob, atk ? 31 : (phase === 1 ? 30 : 28), 16 + bob, P.accent);
    } else if (app === 'spikes') {
      for (let sx = 10; sx <= 22; sx += 4) {
        p.tri(sx - 2, 11 + bob, sx + 2, 11 + bob, sx, 4 + bob, P.metal);
        p.set(sx, 6 + bob, P.W);
      }
    }

    // 2. Chassis body
    if (ch === 'wasp' || ch === 'drone') {
      p.ellipse(16, 16 + bob, 9, 6, P.primary);
      p.ellipse(16, 18 + bob, 8, 3.5, P.shade);
      p.rect(12, 12 + bob, 8, 2, P.highlight);
      // Stripes on abdomen
      p.rect(19, 13 + bob, 2, 6, P.accent);
      p.rect(23, 14 + bob, 2, 4, P.accent);
    } else if (ch === 'crab' || ch === 'spider') {
      p.ellipse(16, 17 + bob, 10, 6.5, P.primary);
      p.ellipse(16, 20 + bob, 9, 3, P.shade);
      p.ellipse(14, 14 + bob, 5, 2, P.highlight);
      // Legs
      const lo = phase === 1 ? 2 : 0;
      p.line(8, 21, 4, 28 - lo, 2, P.metal);
      p.line(12, 22, 10, 29, 2, P.metal);
      p.line(20, 22, 22, 29 - lo, 2, P.metal);
      p.line(24, 21, 28, 28, 2, P.metal);
    } else if (ch === 'turret') {
      p.rect(7, 22, 18, 7, P.metal);
      p.rect(9, 24, 14, 3, P.shade);
      p.ball(16, 16, 8, P.primary, P.shade, P.highlight);
      p.rect(12, 21, 8, 2, P.accent);
    } else if (ch === 'spinner' || ch === 'orb') {
      p.ball(16, 16 + bob, 8.5, P.primary, P.shade, P.highlight);
      p.rect(8, 15 + bob, 16, 2, P.accent);
      if (phase === 1) p.rect(15, 8 + bob, 2, 16, P.accent);
    } else if (ch === 'shark' || ch === 'crawler') {
      p.poly([[6, 18 + bob], [14, 10 + bob], [26, 14 + bob], [28, 20 + bob], [10, 24 + bob]], P.primary);
      p.poly([[8, 19 + bob], [25, 19 + bob], [24, 23 + bob], [10, 23 + bob]], P.shade);
      p.tri(16, 11 + bob, 21, 12 + bob, 19, 5 + bob, P.accent);
    } else if (ch === 'golem') {
      p.rect(8, 9 + bob, 16, 16, P.primary);
      p.rect(8, 19 + bob, 16, 6, P.shade);
      p.rect(10, 10 + bob, 12, 3, P.highlight);
      p.rect(6, 12 + bob, 4, 10, P.metal);
      p.rect(22, 12 + bob, 4, 10, P.metal);
    } else {
      // 'beetle' default — iconic rounded Sega shell
      p.ellipse(16, 17 + bob, 10, 7.5, P.primary);
      p.ellipse(16, 21 + bob, 9.5, 3, P.shade);
      p.ellipse(13, 13 + bob, 5, 2.2, P.highlight);
      p.rect(14, 10 + bob, 2, 13, P.accent);
    }

    // 3. Visor / Eyes (facing right by default; engine flips when dir < 0)
    if (vis === 'cyclops') {
      p.circle(20, 15 + bob, 3.2, P.K);
      p.circle(20, 15 + bob, 2, atk ? P.accent : P.eye);
      p.set(19, 14 + bob, P.W);
    } else if (vis === 'visor_bar' || vis === 'slit') {
      p.rect(16, 14 + bob, 9, 4, P.K);
      p.rect(17, 15 + bob, 7, 2, atk ? P.accent : P.eye);
      p.rect(18, 15 + bob, 2, 1, P.W);
    } else {
      p.rect(16, 13 + bob, 3, 4, P.W); p.rect(17, 14 + bob, 2, 2, atk ? P.accent : P.eye);
      p.rect(21, 13 + bob, 3, 4, P.W); p.rect(22, 14 + bob, 2, 2, atk ? P.accent : P.eye);
    }

    // 4. Ground locomotion appendages
    if (app === 'treads') {
      p.rect(7, 24, 18, 5, P.metal);
      p.rect(8, 25, 16, 3, P.shade);
      const shift = phase === 1 ? 2 : 0;
      for (let wx = 9 + shift; wx <= 22; wx += 4) p.rect(wx, 25, 2, 3, P.accent);
    } else if (app === 'legs' && ch !== 'crab' && ch !== 'spider') {
      const s = phase === 1 ? 2 : -1;
      p.rect(10 + s, 23, 4, 6, P.metal);
      p.rect(18 - s, 23, 4, 6, P.metal);
    }

    // 5. Weapons
    if (wep === 'cannon' || wep === 'laser') {
      p.rect(23, 15 + bob, atk ? 7 : 5, 4, P.metal);
      p.rect(27, 16 + bob, 3, 2, atk ? P.eye : P.accent);
    } else if (wep === 'drill') {
      p.tri(24, 13 + bob, 24, 21 + bob, atk ? 31 : 29, 17 + bob, P.metal);
      p.line(25, 15 + bob, 28, 17 + bob, 1, P.accent);
    } else if (wep === 'claws') {
      p.tri(22, 19 + bob, 29, 15 + bob, 27, 21 + bob, P.accent);
      p.tri(22, 21 + bob, 29, 25 + bob, 27, 19 + bob, P.metal);
    }

    return p.outline(P.K);
  }

  function drawProjectilePix(color) {
    const c = q(color, '#FFDA24');
    const p = new G.Pix(12, 12);
    p.ball(6, 6, 4, c, '#912400', '#FFFFFF');
    return p.outline('#000000');
  }

  function drawOrbPix(color) {
    const c = q(color, '#48FFFF');
    const p = new G.Pix(14, 14);
    p.ball(7, 7, 4.5, c, '#24246D', '#FFFFFF');
    p.set(7, 1, '#FFFFFF'); p.set(7, 12, '#FFFFFF');
    p.set(1, 7, '#FFFFFF'); p.set(12, 7, '#FFFFFF');
    return p.outline('#000000');
  }

  // ------------------------------------------------ Boss Attachment Pix Composer --
  function drawBossAttachment(spec, flash) {
    const P = normPal(spec.palette);
    const pri = flash ? '#FFFFFF' : P.primary;
    const shd = flash ? '#DAFFFF' : P.shade;
    const acc = flash ? '#FFFFB6' : P.accent;
    const met = flash ? '#FFFFFF' : P.metal;
    const glow = flash ? '#FFFFFF' : q((spec.palette && spec.palette.glow) || P.eye, '#48FFFF');
    const att = spec.attachment || 'beam_emitter';
    const p = new G.Pix(64, 40);

    // Armored collar attaching beneath Egg Mobile
    p.rect(14, 4, 36, 12, pri);
    p.rect(14, 12, 36, 4, shd);
    p.rect(16, 5, 32, 2, acc);
    p.rect(10, 6, 6, 10, met);
    p.rect(48, 6, 6, 10, met);

    if (att === 'drill') {
      p.tri(20, 16, 44, 16, 32, 37, met);
      for (let dy = 20; dy < 34; dy += 4) p.line(23 + (dy - 16) * 0.4, dy, 41 - (dy - 16) * 0.4, dy, 1.5, acc);
    } else if (att === 'claws') {
      p.poly([[14, 16], [6, 28], [16, 36], [20, 28]], met);
      p.poly([[50, 16], [58, 28], [48, 36], [44, 28]], met);
      p.ball(32, 20, 6, glow, shd, '#FFFFFF');
    } else if (att === 'turret' || att === 'dropper') {
      p.rect(22, 16, 20, 14, shd);
      p.rect(25, 18, 14, 10, met);
      p.rect(27, 28, 10, 6, acc);
      p.circle(32, 23, 3.5, glow);
    } else if (att === 'shield_orbs') {
      p.ellipse(32, 19, 14, 7, pri);
      p.circle(16, 22, 5, glow);
      p.circle(48, 22, 5, glow);
      p.circle(32, 26, 6, acc);
    } else {
      // 'beam_emitter' / default plasma lens
      p.poly([[18, 16], [46, 16], [40, 28], [24, 28]], met);
      p.ball(32, 26, 7, glow, pri, '#FFFFFF');
      p.rect(24, 16, 16, 3, acc);
    }
    return p.outline('#000000');
  }

  function drawAnvilPix(hot) {
    const p = new G.Pix(32, 22);
    const fill = hot ? '#FF4824' : '#48486D';
    const top = hot ? '#FFDA24' : '#B6B6DA';
    const shd = hot ? '#910000' : '#242448';
    p.rect(2, 2, 28, 18, fill);
    p.rect(2, 2, 28, 4, top);
    p.rect(2, 16, 28, 4, shd);
    p.rect(6, 8, 20, 4, hot ? '#FFB624' : '#6D6D91');
    return p.outline('#000000');
  }

  function hasDOM() {
    return typeof document !== 'undefined' && typeof document.createElement === 'function';
  }

  function compileBadnikSprites(badnikSpec) {
    if (!hasDOM() || !G.addSprite || !badnikSpec || !badnikSpec.id) return;
    const id = badnikSpec.id;
    const sp = badnikSpec.sprite || {};
    if (sp.mode === 'grid' && Array.isArray(sp.frames) && sp.frames.length && G.pixFromGrid) {
      const pal = sp.palette || {};
      const f0 = G.pixFromGrid(sp.frames[0], pal);
      const f1 = sp.frames[1] ? G.pixFromGrid(sp.frames[1], pal) : f0.clone();
      const fa = sp.frames[2] ? G.pixFromGrid(sp.frames[2], pal) : f1.clone();
      const ax = Math.floor(f0.w / 2), ay = f0.h;
      G.addSprite('cb_' + id + '_0', f0, ax, ay);
      G.addSprite('cb_' + id + '_1', f1, ax, ay);
      G.addSprite('cb_' + id + '_atk', fa, ax, ay);
    } else {
      G.addSprite('cb_' + id + '_0', drawBadnikFrame(sp, 0), 16, 29);
      G.addSprite('cb_' + id + '_1', drawBadnikFrame(sp, 1), 16, 29);
      G.addSprite('cb_' + id + '_atk', drawBadnikFrame(sp, 2), 16, 29);
    }
    const projCol = (badnikSpec.attack && badnikSpec.attack.color) || (sp.palette && sp.palette.eye) || '#FFDA24';
    G.addSprite('cb_' + id + '_proj', drawProjectilePix(projCol), 6, 6);
    G.addSprite('cb_' + id + '_orb', drawOrbPix(projCol), 7, 7);
  }

  function compileBossSprites(bossSpec) {
    if (!hasDOM() || !G.addSprite || !bossSpec || !bossSpec.id) return;
    const id = bossSpec.id;
    G.addSprite('cboss_' + id + '_att', drawBossAttachment(bossSpec, false), 32, 6);
    G.addSprite('cboss_' + id + '_att_flash', drawBossAttachment(bossSpec, true), 32, 6);
    const glowCol = (bossSpec.palette && (bossSpec.palette.glow || bossSpec.palette.accent)) || '#48FFFF';
    G.addSprite('cboss_' + id + '_proj', drawProjectilePix(glowCol), 6, 6);
    G.addSprite('cboss_' + id + '_orb', drawOrbPix(glowCol), 7, 7);
    if (!G.sprites.cboss_anvil_hot) {
      G.addSprite('cboss_anvil_hot', drawAnvilPix(true), 16, 22);
      G.addSprite('cboss_anvil_cool', drawAnvilPix(false), 16, 22);
    }
  }

  function compileBlueprintSprites(bp) {
    if (!hasDOM() || !bp) return;
    if (Array.isArray(bp.badniks)) {
      for (let i = 0; i < bp.badniks.length; i++) compileBadnikSprites(bp.badniks[i]);
    }
    if (bp.boss) compileBossSprites(bp.boss);
  }

  G.MakerSprites = {
    compileBadnikSprites,
    compileBossSprites,
    compileBlueprintSprites,
    drawBadnikFrame,
    drawBossAttachment,
  };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
