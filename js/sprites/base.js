// sprites/base.js — core sprite bank, Pix procedural canvas helper, RLE decoder, bitmap font,
// character sprite builder, and shared/core object sprites (rings, sparkles, monitors, springs,
// spikes, checkpoints, moving platforms, explosions, capsule, animals, chaos emeralds, shields).
// Zone-specific sprites live in js/sprites/<zone>.js and register via G.registerSpriteBuilder.
// DOM-free on load (only G.buildSprites() and G.drawText() touch Canvas).
(function (G) {
  'use strict';
  const PAL = G.PAL = {              // Genesis-quantised (channel levels 00 24 48 6D 91 B6 DA FF)
    K: '#000000',                                  // outline
    B: '#2448DA', D: '#0024B6', L: '#486DFF',      // Sonic blues
    S: '#FFDAB6', T: '#DA916D',                    // skin
    W: '#FFFFFF', G: '#B6B6DA', H: '#6D6D91',      // white / greys
    R: '#DA2424', M: '#912400', P: '#FF6D48',      // shoe reds
    Y: '#FFDA24', Z: '#B69100',                    // gold
    O: '#FFB624', N: '#DA6D00', C: '#FFFFDA',      // Tails orange / dark / cream
    I: '#B6FFFF', J: '#48B6FF', Q: '#2448B6',      // ice cyan / blue / deep
    E: '#FF4824', F: '#FFB648',                    // fire / orange
    V: '#242448', U: '#4848B6',                    // badnik navy / mid
    X: '#000000',
  };

  class Pix {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Array(w * h).fill(null); }
    set(x, y, c) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.d[y * this.w + x] = c; }
    get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null; return this.d[y * this.w + x]; }
    ellipse(cx, cy, rx, ry, c) {
      const x0 = Math.max(0, Math.floor(cx - rx - 1)), x1 = Math.min(this.w - 1, Math.ceil(cx + rx + 1));
      const y0 = Math.max(0, Math.floor(cy - ry - 1)), y1 = Math.min(this.h - 1, Math.ceil(cy + ry + 1));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.d[y * this.w + x] = c;
      }
      return this;
    }
    circle(cx, cy, r, c) { return this.ellipse(cx, cy, r, r, c); }
    // shaded ball: light from upper-left
    ball(cx, cy, r, c, dark, light) {
      this.circle(cx, cy, r, c);
      const x0 = Math.max(0, Math.floor(cx - r - 1)), x1 = Math.min(this.w - 1, Math.ceil(cx + r + 1));
      const y0 = Math.max(0, Math.floor(cy - r - 1)), y1 = Math.min(this.h - 1, Math.ceil(cy + r + 1));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const nx = (x + 0.5 - cx) / r, ny = (y + 0.5 - cy) / r;
        if (nx * nx + ny * ny > 1) continue;
        const d = nx * 0.55 + ny * 0.83;
        if (dark && d > 0.5) this.d[y * this.w + x] = dark;
        else if (light && d < -0.72) this.d[y * this.w + x] = light;
      }
      return this;
    }
    poly(pts, c) {
      let y0 = Infinity, y1 = -Infinity;
      for (const p of pts) { if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
      for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(this.h - 1, Math.ceil(y1)); y++) {
        const yc = y + 0.5, xs = [];
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
        }
        xs.sort((p, q) => p - q);
        for (let i = 0; i + 1 < xs.length; i += 2) {
          for (let x = Math.max(0, Math.round(xs[i])); x < Math.min(this.w, Math.round(xs[i + 1])); x++) this.d[y * this.w + x] = c;
        }
      }
      return this;
    }
    tri(ax, ay, bx, by, cx, cy, c) { return this.poly([[ax, ay], [bx, by], [cx, cy]], c); }
    line(x1, y1, x2, y2, w, c) {
      const r = w / 2, x0 = Math.max(0, Math.floor(Math.min(x1, x2) - r - 1)), xe = Math.min(this.w - 1, Math.ceil(Math.max(x1, x2) + r + 1));
      const y0 = Math.max(0, Math.floor(Math.min(y1, y2) - r - 1)), ye = Math.min(this.h - 1, Math.ceil(Math.max(y1, y2) + r + 1));
      const dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy || 1;
      for (let y = y0; y <= ye; y++) for (let x = x0; x <= xe; x++) {
        const px = x + 0.5, py = y + 0.5;
        let t = ((px - x1) * dx + (py - y1) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = x1 + dx * t - px, ey = y1 + dy * t - py;
        if (ex * ex + ey * ey <= r * r) this.d[y * this.w + x] = c;
      }
      return this;
    }
    rect(x, y, w, h, c) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, c); return this; }
    outline(c) {
      const src = this.d.slice(), w = this.w, h = this.h;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (src[y * w + x]) continue;
        if ((x > 0 && src[y * w + x - 1]) || (x < w - 1 && src[y * w + x + 1]) || (y > 0 && src[(y - 1) * w + x]) || (y < h - 1 && src[(y + 1) * w + x])) this.d[y * w + x] = c;
      }
      return this;
    }
    blit(p, dx, dy) { for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const c = p.d[y * p.w + x]; if (c) this.set(x + dx, y + dy, c); } return this; }
    flipX() { const o = new Pix(this.w, this.h); for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) o.d[y * this.w + (this.w - 1 - x)] = this.d[y * this.w + x]; return o; }
    clone() { const o = new Pix(this.w, this.h); o.d = this.d.slice(); return o; }
    tint(fn) { for (let i = 0; i < this.d.length; i++) if (this.d[i]) this.d[i] = fn(this.d[i]); return this; }
    toCanvas() {
      const cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h;
      const ctx = cv.getContext('2d');
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const c = this.d[y * this.w + x]; if (c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); } }
      return cv;
    }
  }
  G.Pix = Pix;


  // ------------------------------------------------ character frame decoding --
  // Profile entries are [w, h, ax, ay, runs, paletteKey?]: row-major pixels, letter A..P = palette
  // index 0..15 (A = transparent) followed by an optional repeat count.
  function decodeRLE(entry, pal) {
    const w = entry[0], h = entry[1], ax = entry[2], ay = entry[3], rle = entry[4];
    const p = new Pix(w, h);
    let idx = 0;
    rle.replace(/([A-P])(\d*)/g, (_, ch, cnt) => {
      const c = ch.charCodeAt(0) - 65;
      const n = cnt ? parseInt(cnt, 10) : 1;
      const col = c ? pal[c] : null;
      for (let k = 0; k < n; k++) p.d[idx++] = col;
    });
    return { pix: p, ax, ay };
  }
  G.decodeRLE = decodeRLE;
  const paletteOf = (def, entry) => def.palettes[entry[5] || 'main'];
  // 18x18 HUD / monitor life icon cropped from a character frame (profile.hud.lifeIcon)
  function lifeIcon(def) {
    const li = def.hud.lifeIcon, e = def.sprites[li.sprite];
    const src = decodeRLE(e, paletteOf(def, e)).pix, p = new Pix(18, 18);
    for (let y = 0; y < 18; y++) for (let x = 0; x < 18; x++) {
      const c = src.get(li.x + x, li.y + y);
      if (c) p.set(x, y, c);
    }
    return p;
  }
  const P = PAL;

  // ---------------------------------------------------------------- objects --
  function ring(frame) {
    const p = new Pix(16, 16), rx = [7.5, 5.2, 2.2, 5.2][frame % 4];
    p.ellipse(8, 8, rx, 7.5, P.Y);
    if (rx > 3) p.ellipse(8, 8, rx - 2.6, 4.9, null);
    // highlights
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (p.get(x, y) === P.Y) { const d = (x - 8) * 0.6 + (y - 8) * 0.8; if (d < -4) p.set(x, y, '#fff8c0'); else if (d > 4) p.set(x, y, P.Z); }
    return p.outline('#806000');
  }
  function sparkle(frame) {
    const p = new Pix(16, 16), r = [7, 5, 3, 1.5][frame % 4];
    p.line(8, 8 - r, 8, 8 + r, 1.2, P.W); p.line(8 - r, 8, 8 + r, 8, 1.2, P.W);
    if (frame % 2 === 0) { p.line(8 - r * 0.6, 8 - r * 0.6, 8 + r * 0.6, 8 + r * 0.6, 1, P.Y); p.line(8 - r * 0.6, 8 + r * 0.6, 8 + r * 0.6, 8 - r * 0.6, 1, P.Y); }
    return p;
  }
  function spikes() {
    const p = new Pix(32, 32);
    for (let k = 0; k < 4; k++) { const x = 4 + k * 8; p.tri(x - 3.5, 28, x + 3.5, 28, x, 6, P.G); p.tri(x - 3.5, 28, x, 28, x, 6, P.W); p.tri(x + 1, 28, x + 3.5, 28, x, 10, P.H); }
    p.rect(0, 28, 32, 4, P.H); p.rect(0, 28, 32, 1, P.G);
    return p.outline(P.K);
  }
  function platform(w) {
    const p = new Pix(w, 18);
    p.rect(1, 4, w - 2, 12, '#88b8f0'); p.rect(1, 3, w - 2, 4, '#f0f8ff'); p.rect(2, 2, w - 4, 2, P.W); p.rect(1, 12, w - 2, 4, '#5080d0');
    for (let x = 6; x < w - 6; x += 11) p.tri(x, 16, x + 5, 16, x + 2.5, 17.8, '#a8d0ff');
    return p.outline('#1a3a90');
  }
  function checkpoint(active, frame) {
    const p = new Pix(24, 56);
    p.rect(10, 14, 4, 40, P.G); p.rect(11, 14, 1, 40, P.W); p.rect(13, 14, 1, 40, P.H);
    p.rect(5, 52, 14, 4, P.H); p.rect(5, 52, 14, 1, P.G);
    const spinning = frame !== undefined && frame >= 0;
    const ox = spinning ? Math.round(7 * Math.sin(frame * 0.5)) : 0;
    const rx = spinning ? Math.max(1.5, 6 * Math.abs(Math.cos(frame * 0.5))) : 6;
    p.ellipse(12 + ox, 9, rx, 6, active ? P.R : '#2060e0');
    p.ellipse(12 + ox - rx * 0.3, 7, Math.max(1, rx * 0.4), 1.8, P.W);
    if (rx > 3) { p.line(12 + ox, 6, 12 + ox, 12, 1, P.Y); p.line(12 + ox - 3, 9, 12 + ox + 3, 9, 1, P.Y); }
    return p.outline(P.K);
  }
  // Authentic Sonic 3 VDP shared object art decoded from sonicretro/skdisasm:
  //   Egg Capsule: General/Sprites/Egg Capsule/Egg Capsule.nem + Map - Egg Capsule.asm
  //   Monitors:    General/Sprites/Monitors/Monitors.nem + Sonic Life Icon.nem + Map - Monitor.asm
  //   Springs:     General/Sprites/Level Misc/{Vertical,Horizontal,Diagonal} Spring.nem + Map/Anim - Spring.asm
  //   InstaShield: General/Sprites/Shields/Insta-Shield.unc + Map/DPLC - Insta-Shield.asm
  //   Emeralds:    Levels/AIZ/KosinskiM Art/Intro Emeralds.kosm + Map - Intro Emeralds.asm + Intro Emeralds.bin
  //   (Freed friend sprites — Flicky, Rocky/Seal, Pocky, Ricky, Picky, Cucky, Pecky, Tocky, Emberfox — live in js/friends/.)
  const PAL_OBJ_1 = [null, "#fcfcfc", "#00d8fc", "#006cfc", "#2424d8", "#fcfc00", "#909000", "#fc9000", "#d82400", "#242490", "#000000", "#002400", "#b4b4d8", "#6c6c90", "#48486c", "#484800"];
  const PAL_EMERALDS = [null, '#fcfcfc', '#b4b4b4', '#48fc00', '#009000', '#fcb400', '#fc6c00', '#fc0000', '#fc4848', '#48fcfc', '#006cfc', '#0000fc', '#fc90d8', '#fc48fc', '#9000d8', '#484848'];
  // Yellow spring palette combines S3K Palette Line 1 yellow bumper (#fcfc00/#909000/#484800) with Line 0 metallic coil/base greys
  const PAL_SPRING_YELLOW = [null, '#fcfcfc', '#6c6cfc', '#2448d8', '#242490', '#fcfc00', '#909000', '#484800', '#fcb400', '#fc9000', '#fcb490', '#b46c48', '#d8d8fc', '#b4b4d8', '#6c6c90', '#242424'];
  const S3_OBJ_SPRITES = {
    capsule: [64, 80, 32, 80, "A16I8B16I8A32K3JKJ4I2BIB6IBI2J4KJK3A32K4J4IJI2B8I2JIJ4K4A32K3JKJ4I2BIB6IBI2J4KJK3A32K4J4IJI2B8I2JIJ4K4A32K3JKJ4I2BIB6IBI2J4KJK3A32P32A40P2O3N6O3P2A48P16A52PO2M2O2PA56PO2M2O2PA56PO2M2O2PA56PO2M2O2PA56PO2M2O2PA56PO2B2O2PA56PO2B2O2PA55P10A49P4O4N4O4P4A41P3O4N4M4N4O4P3A35P3O4N4M10N4O4P3A30P2O5N5M12N5O5P2A26P3O5N4M4O8M4N4O5P3A23P2O5N5M4ONMB4MNOM4N5O5P2A20P3O5N5M3NONMB6MNONM3N5O5P3A17P3O5N5M3NONM2B6M2NONM3N5O5P3A15P3O6N5M2NON2M2B6M2N2ONM2N5O6P3A13P3O5N3O2M3N2ONM2B2NP2NB2M2NON2M3O2N3O5P3A9M2OP2ONMO3N2OB2OM2N2ONM4P4M4NON2M2OB2ON2O3MNOP2OM2A6MOP2O2N2O2N3OM2OMN3ONM3BP4BM3NON3MOM2ON3O2N2O2P2OMA6P3O3P2O2N3OP2OMN3ONM4NP2NM4NON3MOP2ON3O2P2O3P3A6O5N6M7N3ONM4B4M4NON3M7N6O5A5P60A4O3N6M11BOPONON3B2N3ONOPOBM11N6O3A3P4OPO5N4M7BPONO2N2B2N2O2NOPBM7N4O5POP4A2P5OPO4N5MNP2NMBPONO2N2M2N2O2NOPBMNP2NMN5O4POP5A2PO3N4M2B3MN2MP4MBPONO2N2M2N2O2NOPBMP4MN2MB3M2N4O3PA2PO3N9MN2MP4MBPONO2N2M2N2O2NOPBMP4MN2MN9O3PAP5OPO8N2MNP2NMBPONO2N2M2N2O2NOPBMNP2NMN2O8POP11OPO3N6M6BPONO2N2M2N2O2NOPBM6N6O3POP11OPO3NON5M6BP16BM6N5ONO3POP7O3N4M2B3MN2M6PO2POPOPO2POPOPO2PM6N2MB3M2N4O3P4O3N9MN2M6PO5N2B2N2O5PM6N2MN9O3P7OPO8N2M6P18M6N2O8POP11OPO3N6M6PO2POPOPO2POPOPO2PM6N6O3POP11OPO3NON5M6PO5N2B2N2O5PM6N5ONO3POP7O3N4M2B3MN2M6P18M6N2MB3M2N4O3P4O3N9MN2M6PO2POPOPO2POPOPO2PM6N2MN9O3P7OPO8N2M6PO5N2B2N2O5PM6N2O8POP11OPO3N6M6BP16BM6N6O3POP11OPO3NON5M6BPNO3N2B2N2O3NPBM6N5ONO3POP7O3N4M2B3MN2MNP2NMBPOP2O2NM2NO2P2OPBMNP2NMN2MB3M2N4O3P4O3N9MNM2P4MBP2O2PO2M2O2PO2P2BMP4M2NMN9O3P7OPO8N2MP4MBPOBMOPON2OPOMBOPBMP4MN2O8POP11OPO4N4MN2P2NMBPOM2OPON2OPOM2OPBMNP2N2MN4O4POP9O2NONONONON3MBMBMB2OP2O2P2ON2OP2O2P2OB2MBMBMN3ONONONONO2P67AP2H2LP4I4P6IB5LP2ONB2NOP2LB5IP6I4P4LH2P2A2P3HP4J4P6I6PLP2ONB2NOP2LPI6P6J4P4HP3A2P7L2J2P6I6P2LP2ONB2NOP2LP2I6P6J2L2P7A3P5HL3P6I6P3LP10LP3I6P6L3HP5A4P4H3LP6I6P4LP3OB2OP3LP4I6P6LH3P4A5P3H3P6J2I4P5LP3ON2OP3LP5I4J2P6H3P3A7P3HP6LJ3I2P6IP3ON2OP3IP6I2J3LP6HP3A8P9L3J3P6I2P3ON2OP3I2P6J3L3P9A9P6O2N2MB10P4ON2OP4B10MN2O2P6A10POP4O3N3M8OP4O4P4OM8N3O3P4OPA10PNOP4O3N3M7OP2OMB4MOP2OM7N3O3P4ONPA10PMNOP4O3N3M6OP2ON2M2N2OP2OM6N3O3P4ONMPA10PO5P4O3N7OP2ON2M2N2OP2ON7O3P4O5PA10P12O3N5P14N5O3P12A9PNBP4N2P13BPON2M2N2OPBP13N2P4BNPA8PO2PAP8NP8BP10BP8NP8APO2PA8PNPA2POB2OPAPONP26NOPAPOB2OPA2PNPA7PNOPA2POM2OPAP2ONP2O3MON2M2B2M2N2OMO3P2NOP2APOM2OPA2PONPA5P2OP14OP2O3MON2M2B2M2N2OMO3P2OP14OP2A4PBP3O2M2B2M2O2P3BP22BP3O2M2B2M2O2P3BPA4P3AP12AP3A6PO6PA6P3AP12AP3A2N7BN8BN7A4PBNM2NBPA4N7BN8BN7P3O4NM8NO4P3A5P6A5P3O4NM8NO4P27A16P24", 0],
    capsule_open: [64, 73, 32, 73, "A16I8B16I8A32K3JKJ4I2BIB6IBI2J4KJK3A32K4J4IJI2B8I2JIJ4K4A32K3JKJ4I2BIB6IBI2J4KJK3A32K4J4IJI2B8I2JIJ4K4A32K3JKJ4I2BIB6IBI2J4KJK3A32P32A40P2O3N6O3P2A48P16A51P2O2M2O2P2A49P4O2PO2M2O2PO2P4A41P3O4N2PO2M2O2PN2O4P3A35P3O4N4MPO2M2O2PMN4O4P3A30P2O5N5M2PO2M2O2PM2N5O5P2A26P3O5N2O2N2M2PO2B2O2PM2N2O2N2O5P3A23P2O5N2MO3BM3PO2B2O2PM3BO3MN2O5P2A20P3O5N4MB2MNO2MB6MO2NMB2MN4O5P3A17P3O5N9ONM2B6M2NON9O5P3A15P3O6NO2N5ON6O2N6ON5O2NO6P3A13P3ON2O5B2O6N4OP4ON4O6B2O5N2OP3A9M2OP2O2MNO5BMO4NON2O3P4O3N2ONO4MBO5NMO2P2OM2A6MOP2O10P2O2N3ONO2MB2O2B2MO2NON3O2P2O10P2OMA6P3O3N2ON4O4MNOPONM4B4M4NOPONMO4N4ON2O3P3A6P8O2NMOM4OPA2ONO2P8O2NOA2POM4OMNO2P8A6P2A6P10A3P16A3P10A6P2A20O4A22O4A34ON2OA22ON2OA34ON2OA22ON2OA34ON2OA22ON2OA34ON2OA22ON2OA34ON2OA22ON2OA34ON2OA22ON2OA34P4A22P4A34OB2OA22OB2OA34OM2OA22OM2OA34ON2OA22ON2OA34ON2OA22ON2OA34ON2OA22ON2OA34ON2OA22ON2OA34ON2OA22ON2OA34ON2OA22ON2OA34O4A22O4A17PA16P4A22P4A16P3A2P3A10PMOBA22BOMPA10P3A2P4AP4A4PN2MNM2P3BA2P2OP10OP2A2BP3M2NMN2PA4P4AP6O2P4OMO5MP3OBAPOMOP2OP2OP2OMOPABOP3MO5MOP4O2P9OM5ON3O4POMBP2OBMOPON2OPOMBOP2BMOPO4N3OM5OP13ONONO5POBMB2P3O2P2ON2OP2O2P3B2MBOPO5NONOP72AP2H2LP4I4P6IB5LP2ONB2NOP2LB5IP6I4P4LH2P2A2P3HP4J4P6I6PLP2ONB2NOP2LPI6P6J4P4HP3A2P7L2J2P6I6P2LP2ONB2NOP2LP2I6P6J2L2P7A3P5HL3P6I6P3LP10LP3I6P6L3HP5A4P4H3LP6I6P4LP3OB2OP3LP4I6P6LH3P4A5P3H3P6J2I4P5LP3ON2OP3LP5I4J2P6H3P3A7P3HP6LJ3I2P6IP3ON2OP3IP6I2J3LP6HP3A8P9L3J3P6I2P3ON2OP3I2P6J3L3P9A9P6O2N2MB10P4ON2OP4B10MN2O2P6A10POP4O3N3M8OP4O4P4OM8N3O3P4OPA10PNOP4O3N3M7OP2OMB4MOP2OM7N3O3P4ONPA10PMNOP4O3N3M6OP2ON2M2N2OP2OM6N3O3P4ONMPA10PO5P4O3N7OP2ON2M2N2OP2ON7O3P4O5PA10P12O3N5P14N5O3P12A9PNBP4N2P13BPON2M2N2OPBP13N2P4BNPA8PO2PAP8NP8BP10BP8NP8APO2PA8PNPA2POB2OPAPONP26NOPAPOB2OPA2PNPA7PNOPA2POM2OPAP2ONP2O3MON2M2B2M2N2OMO3P2NOP2APOM2OPA2PONPA5P2OP14OP2O3MON2M2B2M2N2OMO3P2OP14OP2A4PBP3O2M2B2M2O2P3BP22BP3O2M2B2M2O2P3BPA4P3AP12AP3A6PO6PA6P3AP12AP3A2N7BN8BN7A4PBNM2NBPA4N7BN8BN7P3O4NM8NO4P3A5P6A5P3O4NM8NO4P27A16P24", 0],
    capsule_door0: [16, 16, 8, 8, "APNOP2B4P2ONPAPOBNON2B2N2ONBOP2ON2ON2M2N2ON2OPONO2NBM4BNO2NO2NO2M8O2NO3NOPN6PONO2PONO2PO4PO2NOP17OP4OPO2POP4O2P2O2N2B2N2O2P2OP3OP8OP3O2P5O2P5O7N2B2N2O5P3ONOP4ONOP4OP5O2P5OPAP2O2P2B2P2O2P2A", 0],
    capsule_door1: [16, 16, 8, 8, "AN2MA5M2B2A3O3N5M2OM2BA2O10NO2NBANM2B2ON4P2O2MBNON4ON3P3OMBO3N6ONP2NOBO7NONO4MO3N2BMO2NONO2MOMON3BM2N2MB3M2PN6MN2MB2M2OPO2N3O2N2M5PAO5P2ONOM4PAONOBO2PONO4P2ANONBO5N2O3PANM3B2O3N5OA2N2O2M2A3M3N2A", 0],
    monitor_shell: [32, 32, 16, 32, "A5B21MA9ONM3B14M4OA8ONO20NOA8ONMP18MNOA8ONMPBM2B2N2MBM2B2N2MPMNOA8ONMPMB2N2MBNMB2N2MBNPMNOA8ONMPBN2BMB2MBNBM2B2MPMNOA8ONMPNB2NBM2BNB2N2MB2PMNOA7O2NMPBN2MB3NBN2B4NPMNO2A6ON2MPNB2N2M2BNB2N2M2BPMN2OA6ONM2PMN2M2B2M2N2M2B2MPM2NOA6ONM2PNM2B2N2BNM2B2N2BPM2NOA6ONM2PBNB5NBN2B4NPM2NOA6ONM2PMB2N2MB2MB2N2MB2PM2NOA6ON2MPBNBM2B2NBNB5NPMN2OA6O2NMPNB2N2MB2NB2N2MB2PMNO2A7ONMPBMB4NMBMB3NBMPMNOA8ONMPMB2N2M2NMB2N2M2NPMNOA8ONMP18MNOA8ONM3B14M3NOA8ONM3B14M3NOA8ONM3B2NO8NB2M3NOA7NM5B14M5NA5PONM4B14M4NOPA4ON2M4B14M2OMN2OA4PONM4B7DB6M4NOPA4ON2M4B6IGB6M2OMN2OA4PONM4B14M4NOPA4ON2M4B14M4N2OA4PO6M14O6PA5NMBMNP16NMBMNA6P26A3", 0],
    monitor_broken: [32, 16, 16, 16, "A70OA5PA14PA8NAO2A3P2A5PAP2A4POPA6PMP2OA2P2M2PAP4MP3AP3OA6M2P3OMP2NPMP5NP7OA6NP5OP2OPONPOP2O2P5BMA6NPMB2P5B4OP2OPBP4MNA5ON2M4B14M2OMN2OA4PONM4B7DB6M4NOPA4ON2M4B6IGB6M2OMN2OA4PONM4B14M4NOPA4ON2M4B14M4N2OA4PO6M14O6PA5NMBMNP16NMBMNA6P26A3", 0],
    monitor_icon_static: [16, 16, 8, 8, "P16MN2M2BNM2N2M3NMN2BN3MN3BNBNMNMN2BN3BMN3BN3BM2NBNBNBNMN3BN2B2NMN2MNBNM2N2MBM2N2M2B2M2N3MBMN2M2B2NMN2M2B2NBN5MB2M2N3MBN2BM2BNMNBNM2BNMBNMN5BNMN7BN3MN3BN2M2NBNMN5BNMN5MN2M2BN2MN3MNBN7MBNMNB2MNBP16", 0],
    monitor_icon_eggman: [16, 16, 8, 8, "P16F21L6F9LK2B2K2LF7LK8LF6LKNPK2NPKLF3H3LKP2K2P2KH4FH14F2PH5L2H5PFPH3NBOBOBOBH3P2G2L2BNBNBNL2G2PG4JPL4PJG7J2IP4IJ2G6JIPH4PIJG6IPHG4HPIG3P16", 0],
    monitor_icon_ring: [16, 16, 8, 8, "P16BF14BFP14F2P5GF2GP5F2P4F3B2FP4F2P3F2GP2GBFP3F2P2GFGP4GBGP2F2P2F2P6F2P2F2P2FBP6F2P2F2P2GBGP4GFGP2F2P3FBGP2GF2P3F2P4FB2F3P4F2P5GF2GP5F2P14FBF14BP16", 1],
    monitor_icon_shoes: [16, 16, 8, 8, "P16BI14BIP3OBO2NP6I2P3NB4P6I2P3N2B3P6I2P3HN3GP6I2P2H5G2P5I2P2H2G4B2P4I2P2H2G3B4P3I2P2H3GNB2G3P2I2P3H3N2G4P2I2P5H4G4PI2P8H3G2PI2P14IBI14BP16", 0],
    monitor_icon_invinc: [16, 16, 8, 8, "P16BI14BIP4EP5DP3I2P4CP5BP3I2P2EPBPEPDB3DPI2P3CBCP4BP3I2ECB5CEPDP3I2P3CBCP8I2P2EPBPEPDP5I2P4CP3BP5I2P4EPDB3DP3I2P8BP5I2P8DP5I2P14IBI14BP16", 0],
    monitor_icon_thunder: [16, 16, 8, 8, "P16BI14BIP14I2P14I2P6NB5NPI2P5NB4NP3I2P4NB3NP5I2P3NB2NP7I2P2NB7NP3I2P5B3NP5I2P4B2NP7I2P3BNP9I2P2NP11I2P14IBI14BP16", 0],
    monitor_icon_flame: [16, 16, 8, 8, "P16BI14BIP14I2P6GP7I2P6GP7I2P4GPIGPGP4I2P3GIPBGPIP4I2P3IGIBIGIGP3I2P3GBIB2IBIP3I2P2G2B2IBIB2GP2I2PG2BIBIB4IP2I2PI3GIB4I3PI2P14I2P14IBI14BP16", 0],
    monitor_icon_shield: [16, 16, 8, 8, "P16BI14BIP6CP7I2P6CDP6I2P5D2CP6I2P4EDECDP5I2P3EDE3CEP4I2P3CDE4CP4I2P2CDE6CP3I2P2CDBE5CP3I2P2NDNBNE3CP3I2P2DND3EDCEP3I2P3DN3C2P5I2P14IBI14BP16", 0],
    monitor_icon_super: [16, 16, 8, 8, "P16BI14BIP14I2P4J8P2I2P3JDM2C2D2LP2I2P2JDC2D4ELP2I2P2JDCDJ3L2P3I2P2JD7JP3I2P3JD7JP2I2P2J6CD2JP2I2P2JECM2CD2ELP2I2P2JD5E2LP3I2P3J4L3P4I2P14IBI14BP16", 0],
    monitor_icon_1up: [16, 16, 8, 8, "P16B3D2C2D2B9E3D2C2D2B8E2L2DC3DBEB6ELKLC3D2EB5E2LKDC2BCD2B4EDE2D2C3D2CEB2D3ED2NMC2D2NEBCDE3DCMB2D2CMEBE5DCMPB3PMCB3NE2D2CPBK2PMCB4CDELK4P3B5D2ELK5L2B4CDE3L6B5DE2B2E5B4P16", 0],
    instashield0: [24, 24, 16, 24, "A125N2B6MA19N4B3MA20N2B2M2A22NBNMA15M3B5NMA17M3N2ANMA19B2NA23BN2A19MBAB2A20MB3NA20MB2NA18NA2MBNA18MNAMB2A18MB2NBNA18B2NANA18NB2NANA18MANA20MBANA20BA7", 0],
    instashield1: [24, 24, 0, 16, "A8N3A23NB2A22M2BA22NMBA22MBA22NMBA17N2A3NMNA17N2A2NMBA17NMNANMBNA16NM2NMB2NA17MBM2B2NA14NA2MB4MNA15NAMB4MNA11NA3NAMB4MNA6MA3NBANANM2BMB2MNA6MA3B2ANANMBANBMNA7MB2AB2ABANB2AB2MA9MB2MB6MAM2NA10M2AB2AB3MAM2A14MBA2B2A2MA15MA3BMA22MA62", 0],
    instashield2: [32, 24, 8, 0, "A31BA8BA21NBA8BN3A18NBA8BMBNA18B2A8MABNA3BA7NA3NA2B2A9BNA3BA8NA2N2A2B2A8BNA3B2A4MA2NA2BN2AB2MA10B4A3MNA2N2A2MNA2B2MA8B2ABNA2M2NA2BNA2MN2A2B2NA9MBMAB3N2ABN2AM2BA2B2MNA8M2B3A2BNABNBA2M2BAB3NA15M2B4ABM3B4MNA14M2BA2B3M3B4MNA13M3A3B3M3B5MA19B2MNM2B5MNA17M2N2A2MB4M2NA16B4A4B4MN2A24M2B2MN2A24MB3MN2A23MB5NA23M2B4N2A22M2BNB2N2A20M4B3N2MA19M4B2N4A17", 0],
    instashield3: [32, 40, 24, 16, "A9NB2NA26NB3NA7MBA17NB3NA6MBA18NB4NA5MBA19NB3NA5B3A5N2B4N2A5NB4NA4B3A4NB4NA9NB2MBA4MB3A2N2B3A12MBM2BA3MB4ANB4A12NMBMNBA3B5NB5NA8MA2NBMANBA2MB8NBNA9MA2NBMANBA2MB2AB4NBNANA8BA2NBMANBA2B3AB3ABNAB2A8BMANBMANBAMB2ANB2ANBNB3A8BMANBMANBAMB2AB2NANB2A2BA8BMANBMA2BAB2A2NBA2NBA3BA8B2MAM2A2BAB2A2N2A2NA13B2MAM2A2B4A2N2A16MB2MAMA2NB3A2NA17MB2MAMA3NB2A20MB3M2BA2NB2A20MB4MBA3NBNA19MB6A3NBNA19MB7A3NBA19NMB6A4N2A18NMB3AB2A25NMB2A2BA25NMB3A28NMB2A28NMB3A28NMB2A28NMB3A28NMB2A29NMB2A29NMB2A29NMB2A29NM2BA29N2M2A30N2MA31N3A48", 0],
    instashield4: [40, 40, 16, 24, "A11NB6M3A26NB13M4A20B20M2A16B3N9B12M2A13N4A9N4B10MA10N2A17N2B9M2A29N2B8M2A19N5A6BNB7M2A22N3A6NB8MA21B3N2A5N2B7A23B3N2A4N2B6MA22N2B4N2A2N2B6MA23NB7AN2B5MA24NB2N2B11MA24NB2N3B9MA26NBNANB9MA26B2NANB8MA26NB2NANB8MA16MB2N2A5NB2NANB7MA17NMB4N2A2NB2NA2B6MA20NMB3N2AB2NA2NB6A22M2B3N2B2NA2B6A22NB2MB2NB2NA2NB5A21BAB2AB6NANB5A16BA4B5ANB4NA2NBMB2A17BA3B4NA2NB4NAMBMB2A18BA3BMB2NA2NB3NAMBMB2A18BMBABMNB2NA2NB2NANM2B2A18B3ABMNB2NA3MB2N2MNB2A18B5MAB2NA3MB2N2MABA18B2A2BMA2NBNA3B3NANABA17B3A2BMA2NBNA3B3NANABA27N2A3B3NANMBA27N2A3B3NA2MA33B3NA2MA33B2NA36B3NA36B2NA37BNA37BNA9", 0],
    instashield5: [40, 40, 24, 16, "A9NBA37NBA37NB2A36NB3A36NB2A33MA2NB3A33MA2NB3A3N2A27BMNANB3A3N2A27BANANB3A3NBNA2MBA2B3A17BANANB3A3NBNA2MBA2B2A18BAMN2B2MA3NB2AMB5A18B2NMN2B2MA3NB2NMBAB3A18B2M2NANB2NA2NB2NMBABMBA18B2MBMANB3NA2NB2MBA3BA18B2MBMANB4NA2NB4A3BA17B2MBNA2NB4NAB5A4BA16B5NANB6AB2ABA21B5NA2NB2NB2MB2NA22B6A2NB2N2B3M2A22B6NA2NB2AN2B3MNA20MB6A2NB2NA2N2B4MNA17MB7NANB2NA5N2B2MA16MB8NANB2NA26MB8NANB2A26MB9NANBNA26MB9N3B2NA24MB11N2B2NA24MB5N2AB7NA23MB6N2A2N2B4N2A22MB6N2A4N2B3A23B7N2A5N2B3A21MB8NA6N3A22M2B7NBA6N5A19M2B8N2A29M2B9N2A17N2A10MB10N4A9N4A13M2B12N9B3A16M2B20A20M4B13NA26M3B6NA11", 0],
    emerald0: [8, 8, 4, 4, "A3DBA4EBDB3AE3D2E2DE2D4EDE2BD3EDE2KBD2EDAE2DE3A4E2A3", 2],
    emerald1: [8, 8, 4, 4, "A3FBA4GBFB3AG2F3G2FG2F4GFG2BF3GFG2B2F2GFAG2FG3A4G2A3", 2],
    emerald2: [8, 8, 4, 4, "A3NBA4OBNB3AO2N3O2NO2N4ONO2BN3ONO2MBN2ONAO2NO3A4O2A3", 2],
    emerald3: [8, 8, 4, 4, "A3KBA4LBKB3AL3K5L2K6L2BK3LKL2KBK2LKAL2KL3A4L2A3", 2],
    emerald4: [8, 8, 4, 4, "A3CBA4PBCB3AP2C3P2CP2C4PCP2BC3PCP2B2C2PCAP2CP3A4P2A3", 2],
    emerald5: [8, 8, 4, 4, "A3IBA4HBIB3AH2I3H2IH2I4HIH2BI3HIH2MBI2HIAH2IH3A4H2A3", 2],
    emerald6: [8, 8, 4, 4, "A3JBA4KBJB3AK2J3K2JK2J4KJK2BJ3KJK2B2J2KJAK2JK3A4K2A3", 2],
    // Authentic S3K Red & Yellow Springs: vertical up, ceiling down, horizontal side, diagonal up (rest / compressed / extended)
    spring_red: [32, 16, 16, 16, "G7J6I5B8I3J2GH7G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H33A9O14A17ON3M2B4M2N3OA17P14A17O16A16ON3M2B4M2N3OA17P14A17B16A16P16A8", 0],
    spring_red_comp: [32, 8, 16, 8, "G7J6I5B8I3J2GH7G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H33", 0],
    spring_red_up: [32, 32, 16, 32, "G7J6I5B8I3J2GH7G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H33A15O2MN2O3A22O2BM2NO2A22O2B2M2O2A22O2MBM2O2A23ONMN2O2A25ON2O4A25O6NO2A26O4N2O2A26O4N2O2A26O4NO2A27O6A28O3NOA28O2NOA27O2N2OA25O2M2NOA24O2B2N2OA23O2B2MNO2A22O2MBM2O2A22O2M3NO2A23OMNMNO2A25ON2O2P6A22P14A17B16A16P16A8", 0],
    spring_yellow: [32, 16, 16, 16, "G7F6B16F2GH7G6FGF2B11F2GH7GHG6FGF2B9F2G2H8G6FGF2B11F2GH7GHG6FGF2B9F2G2H8G6FGF2B11F2GH7GHG6FGF2B9F2G2H33A9O14A17ON3M2B4M2N3OA17P14A17O16A16ON3M2B4M2N3OA17P14A17B16A16P16A8", 3],
    spring_yellow_comp: [32, 8, 16, 8, "G7F6B16F2GH7G6FGF2B11F2GH7GHG6FGF2B9F2G2H8G6FGF2B11F2GH7GHG6FGF2B9F2G2H8G6FGF2B11F2GH7GHG6FGF2B9F2G2H33", 3],
    spring_yellow_up: [32, 32, 16, 32, "G7F6B16F2GH7G6FGF2B11F2GH7GHG6FGF2B9F2G2H8G6FGF2B11F2GH7GHG6FGF2B9F2G2H8G6FGF2B11F2GH7GHG6FGF2B9F2G2H33A15O2MN2O3A22O2BM2NO2A22O2B2M2O2A22O2MBM2O2A23ONMN2O2A25ON2O4A25O6NO2A26O4N2O2A26O4N2O2A26O4NO2A27O6A28O3NOA28O2NOA27O2N2OA25O2M2NOA24O2B2N2OA23O2B2MNO2A22O2MBM2O2A22O2M3NO2A23OMNMNO2A25ON2O2P6A22P14A17B16A16P16A8", 3],
    spring_red_down: [32, 16, 16, 0, "A8P16A16B16A17P14A17ON3M2B4M2N3OA16O16A17P14A17ON3M2B4M2N3OA17O14A9H38GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GHG7J6I5B8I3J2G", 0],
    spring_red_down_comp: [32, 8, 16, 0, "H38GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GHG7J6I5B8I3J2G", 0],
    spring_red_down_up: [32, 32, 16, 0, "A8P16A16B16A17P14A17ON2O2P6A21OMNMNO2A26O2M3NO2A26O2MBM2O2A26O2B2MNO2A26O2B2N2OA27O2M2NOA28O2N2OA28O2NOA27O3NOA25O6A24O4NO2A23O4N2O2A22O4N2O2A21O6NO2A23ON2O4A25ONMN2O2A26O2MBM2O2A26O2B2M2O2A26O2BM2NO2A26O2MN2O3A9H38GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GH7GHG6JGJ2IB7IJ2G2H8G6JGJ2IBIB5IBIJ2GHG7J6I5B8I3J2G", 0],
    spring_yellow_down: [32, 16, 16, 0, "A8P16A16B16A17P14A17ON3M2B4M2N3OA16O16A17P14A17ON3M2B4M2N3OA17O14A9H38GHG6FGF2B9F2G2H8G6FGF2B11F2GH7GHG6FGF2B9F2G2H8G6FGF2B11F2GH7GHG6FGF2B9F2G2H8G6FGF2B11F2GHG7F6B16F2G", 3],
    spring_yellow_down_comp: [32, 8, 16, 0, "H38GHG6FGF2B9F2G2H8G6FGF2B11F2GH7GHG6FGF2B9F2G2H8G6FGF2B11F2GH7GHG6FGF2B9F2G2H8G6FGF2B11F2GHG7F6B16F2G", 3],
    spring_yellow_down_up: [32, 32, 16, 0, "A8P16A16B16A17P14A17ON2O2P6A21OMNMNO2A26O2M3NO2A26O2MBM2O2A26O2B2MNO2A26O2B2N2OA27O2M2NOA28O2N2OA28O2NOA27O3NOA25O6A24O4NO2A23O4N2O2A22O4N2O2A21O6NO2A23ON2O4A25ONMN2O2A26O2MBM2O2A26O2B2M2O2A26O2BM2NO2A26O2MN2O3A9H38GHG6FGF2B9F2G2H8G6FGF2B11F2GH7GHG6FGF2B9F2G2H8G6FGF2B11F2GH7GHG6FGF2B9F2G2H8G6FGF2B11F2GHG7F6B16F2G", 3],
    spring_red_side: [16, 32, 0, 16, "A8H7GA8HG6JA8HGJGJGJ2A8HJ6IA8HJIJIJI2A8HIBIBIBIA8HBIBIBIBA8HB8AO2AO2AHB8PNOPNOPHB8PNMPNMPHB8PNMPNMPHB8PNBPNBPHBIBIBIB2PNBPNBPHIBIBIB3PNBPNBPHJIJIJI2BPNBPNBPHJ6IBPNBPNBPHGJGJGJIBPNBPNBPHJGJGJGIBPNBPNBPHGJGJGJIBPNBPNBPHG6JBPNMPNMPHG6JBPNMPNMPHG6JBPNOPNOPHG6JBAO2AO2AHG6JA8H2GHGHGJA8HGHGHGHGA8H7GA8H7GA8H7GA8H7GA8H7GA8H7G", 0],
    spring_red_side_comp: [8, 32, 0, 16, "H7GHG6JHGJGJGJ2HJ6IHJIJIJI2HIBIBIBIHBIBIBIBHB7HB7HB7HB7HB7HBIBIBIBHIBIBIB2HJIJIJI2HJ6IHGJGJGJIHJGJGJGIHGJGJGJIHG6JHG6JHG6JHG6JHG6JH2GHGHGJHGHGHGHGH7GH7GH7GH7GH7GH7G", 0],
    spring_red_side_up: [32, 32, 0, 16, "A24H7GA24HG6JA24HGJGJGJ2A24HJ6IA24HJIJIJI2A24HIBIBIBIA24HBIBIBIBA24HB8AO2A13POA5HB8PNMOA11ON2OA4HB8PN2OA11ONMOA4HB8POM2OA9O3NMOA3HB8PONMOA9O3NBOA3HBIBIBIB2P2OM2OA7O5MBOA2HIBIBIB3P2ONBOA7O2NO2MBOA2HJIJIJI2BP2AOMBOA5O2NOA2OMBOAHJ6IBP2AOMBOA5O2NOA2OM2OAHGJGJGJIBP2A2OMBOA3O2NOA4OM2OHJGJGJGIBP2A2ONBOA3O2NOA4ON2OHGJGJGJIBPA4ONMOAO2NOA6ONOHG6JBPA4ONMO6A6O3HG6JBPA5ON2O4A8O2HG6JBPA6ON3OA9O2HG6JBA8O3A11OHG6JA24H2GHGHGJA24HGHGHGHGA24H7GA24H7GA24H7GA24H7GA24H7GA24H7G", 0],
    spring_yellow_side: [16, 32, 0, 16, "A8H7GA8HG6FA8HGFGFGF2A8HF6BA8HFBFBFB2A8HB7A8HB7A8HB8AO2AO2AHB8PNOPNOPHB8PNMPNMPHB8PNMPNMPHB8PNBPNBPHB8PNBPNBPHB8PNBPNBPHFBFBFB3PNBPNBPHF6B2PNBPNBPHGFGFGFB2PNBPNBPHFGFGFGB2PNBPNBPHGFGFGFB2PNBPNBPHG6FBPNMPNMPHG6FBPNMPNMPHG6FBPNOPNOPHG6FBAO2AO2AHG6FA8H2GHGHGFA8HGHGHGHGA8H7GA8H7GA8H7GA8H7GA8H7GA8H7G", 3],
    spring_yellow_side_comp: [8, 32, 0, 16, "H7GHG6FHGFGFGF2HF6BHFBFBFB2HB7HB7HB7HB7HB7HB7HB7HB7HB7HFBFBFB2HF6BHGFGFGFBHFGFGFGBHGFGFGFBHG6FHG6FHG6FHG6FHG6FH2GHGHGFHGHGHGHGH7GH7GH7GH7GH7GH7G", 3],
    spring_yellow_side_up: [32, 32, 0, 16, "A24H7GA24HG6FA24HGFGFGF2A24HF6BA24HFBFBFB2A24HB7A24HB7A24HB8AO2A13POA5HB8PNMOA11ON2OA4HB8PN2OA11ONMOA4HB8POM2OA9O3NMOA3HB8PONMOA9O3NBOA3HB8P2OM2OA7O5MBOA2HB8P2ONBOA7O2NO2MBOA2HFBFBFB3P2AOMBOA5O2NOA2OMBOAHF6B2P2AOMBOA5O2NOA2OM2OAHGFGFGFB2P2A2OMBOA3O2NOA4OM2OHFGFGFGB2P2A2ONBOA3O2NOA4ON2OHGFGFGFB2PA4ONMOAO2NOA6ONOHG6FBPA4ONMO6A6O3HG6FBPA5ON2O4A8O2HG6FBPA6ON3OA9O2HG6FBA8O3A11OHG6FA24H2GHGHGFA24HGHGHGHGA24H7GA24H7GA24H7GA24H7GA24H7GA24H7G", 3],
    spring_red_diag: [32, 32, 21, 27, "A8H3JA27H3GHIA25H3GHG2IA23H3GHG4BA22H2GHG4JGBA22H2G4JGJ2BA22H2G2JGJ2IJBA22H2JGJ2IJIB2A22H2J2IJIBIB2A22H2IJIBIBIB2A22H2IBIBIB4A21PH2IBIB6A19O2PH2IB8A17PN2OPH2B6IB2A15OP2MNOPH2B4IBIB2A13ON2P2MNOPH2B2IBIBIJBA12POMBP2BNOPH2IBIBIJIJBA12POMBP2BNOPH2IBIJIJ2GBA12POB2P2BNOPH2IJIJ2GJGJA12POB2P2MNOPH2IJ2GJG3JA12POMBP2MNOPH2JGJG4HJA12POMBP2NOA2H2JG4HGHA13POMNP2A4H2G3HGH2A14PONOA6H2GHGH3A15POA8H2GH3A27H4A29H2A163", 0],
    spring_red_diag_comp: [32, 32, 26, 21, "A8H3JA27H3GHIA25H3GHG2IA23H3GHG4BA22H2GHG4JGBA22H2G4JGJ2BA22H2G2JGJ2IJBA22H2JGJ2IJIB2A22H2J2IJIBIB2A22H2IJIBIBIB2A22H2IBIBIB4A22H2IBIB6A22H2IB8A22H2B6IB2A22H2B4IBIB2A22H2B2IBIBIJBA22H2IBIBIJIJBA22H2IBIJIJ2GBA22H2IJIJ2GJGJA22H2IJ2GJG3JA22H2JGJG4HJA22H2JG4HGHA23H2G3HGH2A24H2GHGH3A25H2GH3A27H4A29H2A163", 0],
    spring_red_diag_up: [36, 32, 14, 38, "A12H3JA31H3GHIA29H3GHG2IA27H3GHG4BA26H2GHG4JGBA26H2G4JGJ2BA26H2G2JGJ2IJBA26H2JGJ2IJIB2A26H2J2IJIBIB2A26H2IJIBIBIB2A26H2IBIBIB4A26H2IBIB6A26H2IB8A26H2B6IB2A26H2B4IBIB2A16O4A6H2B2IBIBIJBA14O2N2B2O2A4H2IBIBIJIJBA13PNO3M2BO2A3H2IBIJIJ2GBA12PO2A2O2M3O2A2H2IJIJ2GJGJA11PO3A3O2N3OA2H2IJ2GJG3JA11ONOA5O5A2H2JGJG4HJA10PONOA6O4A2H2JG4HGHA11ONOA13H2G3HGH2A11PONOA13H2GHGH3A12ONOA14H2GH3AOA11PONOA14H4A2NO3A9ONOA15H2A3OM3O4A5PO2A21O3NM3O8A23O5NBM2N3OA28O7A57", 0],
    spring_yellow_diag: [32, 32, 21, 27, "A8H3FA27H3GHFA25H3GHG2FA23H3GHG4BA22H2GHG4FGBA22H2G4FGF2BA22H2G2FGF4BA22H2FGF5B2A22H2F5BFB2A22H2F3BFBFB2A22H2FBFBFB4A21PH2FBFB6A19O2PH2FB8A17PN2OPH2B6FB2A15OP2MNOPH2B4FBFB2A13ON2P2MNOPH2B2FBFBF2BA12POMBP2BNOPH2FBFBF4BA12POMBP2BNOPH2FBF5GBA12POB2P2BNOPH2F5GFGFA12POB2P2MNOPH2F3GFG3FA12POMBP2MNOPH2FGFG4HFA12POMBP2NOA2H2FG4HGHA13POMNP2A4H2G3HGH2A14PONOA6H2GHGH3A15POA8H2GH3A27H4A29H2A163", 3],
    spring_yellow_diag_comp: [32, 32, 26, 21, "A8H3FA27H3GHFA25H3GHG2FA23H3GHG4BA22H2GHG4FGBA22H2G4FGF2BA22H2G2FGF4BA22H2FGF5B2A22H2F5BFB2A22H2F3BFBFB2A22H2FBFBFB4A22H2FBFB6A22H2FB8A22H2B6FB2A22H2B4FBFB2A22H2B2FBFBF2BA22H2FBFBF4BA22H2FBF5GBA22H2F5GFGFA22H2F3GFG3FA22H2FGFG4HFA22H2FG4HGHA23H2G3HGH2A24H2GHGH3A25H2GH3A27H4A29H2A163", 3],
    spring_yellow_diag_up: [36, 32, 14, 38, "A12H3FA31H3GHFA29H3GHG2FA27H3GHG4BA26H2GHG4FGBA26H2G4FGF2BA26H2G2FGF4BA26H2FGF5B2A26H2F5BFB2A26H2F3BFBFB2A26H2FBFBFB4A26H2FBFB6A26H2FB8A26H2B6FB2A26H2B4FBFB2A16O4A6H2B2FBFBF2BA14O2N2B2O2A4H2FBFBF4BA13PNO3M2BO2A3H2FBF5GBA12PO2A2O2M3O2A2H2F5GFGFA11PO3A3O2N3OA2H2F3GFG3FA11ONOA5O5A2H2FGFG4HFA10PONOA6O4A2H2FG4HGHA11ONOA13H2G3HGH2A11PONOA13H2GHGH3A12ONOA14H2GH3AOA11PONOA14H4A2NO3A9ONOA15H2A3OM3O4A5PO2A21O3NM3O8A23O5NBM2N3OA28O7A57", 3],
  };
  function buildS3Objects() {
    const pal0 = G.Characters.sonic.palettes.main;
    const raw = {};
    for (const [name, e] of Object.entries(S3_OBJ_SPRITES)) {
      const pal = e[5] === 1 ? PAL_OBJ_1 : e[5] === 2 ? PAL_EMERALDS : e[5] === 3 ? PAL_SPRING_YELLOW : pal0;
      const d = decodeRLE(e, pal);
      raw[name] = d;
      add(name, d.pix, d.ax, d.ay);
    }
    const items = ['ring', 'shield', 'shoes', '1up', 'invinc', 'super', 'eggman', 'static', 'flame', 'thunder'];
    for (const it of items) {
      const p = new Pix(32, 32);
      p.blit(raw.monitor_shell.pix, 0, 0);
      p.blit(raw['monitor_icon_' + it].pix, 8, 3);
      add('monitor_' + it, p, 16, 32);
    }
  }
  function explosion(frame) {
    const p = new Pix(40, 40), c = 20;
    if (frame === 0) { for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; p.line(c, c, c + 9 * Math.cos(a), c + 9 * Math.sin(a), 2.4, P.Y); } p.ball(c, c, 6, P.W, null, null); }
    else if (frame === 1) { p.ball(c, c, 15, P.F, P.E, P.Y); p.ball(c, c, 9, P.Y, null, P.W); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.3; p.circle(c + 17 * Math.cos(a), c + 17 * Math.sin(a), 2.6, P.W); } }
    else if (frame === 2) { for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7; p.circle(c + 13 * Math.cos(a), c + 13 * Math.sin(a), 5, k % 2 ? P.F : P.Y); } p.ball(c, c, 7, P.E, null, P.F); }
    else { for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.5; p.circle(c + 16 * Math.cos(a), c + 16 * Math.sin(a), 3.5, '#d0d0e0'); } }
    return p;
  }
  function shieldBubble(frame) {
    const p = new Pix(48, 48), c = 24;
    const col = frame % 2 ? 'rgba(96,176,255,0.55)' : 'rgba(140,210,255,0.5)';
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) { const d = Math.hypot(x + 0.5 - c, y + 0.5 - c); if (d <= 22 && d > 18.5) p.set(x, y, col); else if (d <= 18.5 && d > 10) p.set(x, y, 'rgba(120,200,255,0.18)'); }
    p.line(12, 14, 17, 9, 2, 'rgba(255,255,255,0.8)');
    return p;
  }

  // ----------------------------------------- light switch & hyudoro ghosts --
  function lightswitchMount() {
    const p = new Pix(16, 10);
    // Metallic ceiling flange + housing (9-bit Genesis palette)
    p.rect(1, 1, 14, 3, '#9191B6');
    p.rect(1, 1, 14, 1, '#DADAFF');
    p.rect(2, 4, 12, 3, '#6D6D91');
    p.rect(2, 4, 2, 3, '#B6B6DA');
    p.rect(12, 4, 2, 3, '#48486D');
    // Side rivets
    p.set(2, 2, '#FFFFFF'); p.set(13, 2, '#48486D');
    // Lower chain collar
    p.rect(5, 7, 6, 2, '#48486D');
    p.rect(6, 7, 4, 2, '#9191B6');
    // Violet/gold indicator gem in center
    p.rect(6, 2, 4, 3, '#9148DA');
    p.rect(7, 2, 2, 2, '#FFDA24');
    p.set(7, 2, '#FFFFB6');
    return p.outline('#000000');
  }
  function lightswitchChain() {
    const p = new Pix(6, 8);
    // Interlocking vertical steel link
    p.rect(1, 1, 4, 6, '#6D6D91');
    p.rect(1, 1, 1, 6, '#DADAFF');
    p.rect(4, 1, 1, 6, '#242448');
    p.rect(2, 2, 2, 4, null);
    p.rect(2, 0, 2, 2, '#B6B6DA');
    p.rect(2, 6, 2, 2, '#48486D');
    p.set(2, 0, '#FFFFFF');
    return p;
  }
  function lightswitchHandle(lit) {
    const p = new Pix(14, 14);
    const outer = lit ? '#FFDA24' : '#DA9100';
    const mid   = lit ? '#FFFFB6' : '#FFDA24';
    const hi    = '#FFFFFF';
    const dark  = lit ? '#DA9100' : '#914800';
    const out   = lit ? '#482491' : '#240024';
    // Stem connecting chain to ring
    p.rect(5, 1, 4, 3, lit ? '#DADAFF' : '#9191B6');
    p.set(6, 1, hi);
    // Thick ornate pull ring
    p.circle(7, 8, 5.2, outer);
    p.circle(7, 8, 4.2, mid);
    p.circle(7, 8, 2.3, null);
    // Specular upper-left arc & lower-right bevel
    p.rect(4, 4, 3, 1, hi);
    p.set(3, 5, hi); p.set(3, 6, hi);
    p.rect(6, 12, 3, 1, dark);
    p.set(10, 10, dark); p.set(11, 9, dark);
    // Bottom counterweight gem
    p.rect(6, 11, 2, 2, lit ? '#B6FFFF' : '#FF6D48');
    p.set(6, 11, hi);
    p.outline(out);
    if (lit) {
      // Incandescent corner glints
      p.set(1, 2, '#FFFFB6'); p.set(12, 2, '#FFFFB6');
      p.set(1, 12, '#B6FFFF'); p.set(12, 12, '#B6FFFF');
    }
    return p;
  }
  function ghostSmall(frame) {
    // 14x16 translucent spectral wisp facing RIGHT
    const p = new Pix(14, 16);
    const sway = frame ? 1 : -1;
    // Domed wisp head & tapering tail
    p.ellipse(7, 6, 4.6, 4.6, '#B691FF');
    p.poly([[3, 7], [11, 7], [9 + sway, 12], [6 + sway, 14], [4, 11]], '#916DDA');
    p.ellipse(7, 5, 3.3, 3.1, '#DADAFF');
    p.ellipse(6, 4, 2.0, 1.8, '#FFFFFF');
    // Tail tip curl
    p.set(6 + sway, 14, '#B691FF');
    p.set(5 + sway, 13, '#6D48B6');
    p.outline('#482491');
    // Glowing cyan-yellow spectral eyes looking right
    p.rect(7, 5, 2, 2, '#240048'); p.rect(10, 5, 2, 2, '#240048');
    p.set(8, 5, '#48FFFF'); p.set(11, 5, '#48FFFF');
    p.set(8, 6, '#FFDA24'); p.set(11, 6, '#FFDA24');
    return p;
  }
  function ghostMed(frame) {
    // 22x26 wispy Sandopolis Hyudoro ghost facing RIGHT with outstretched claws & eerie eyes
    const p = new Pix(22, 26);
    const bob = frame ? 1 : 0;
    // Flowing hooded shroud body
    p.ellipse(10, 9, 6.5, 6.2, '#916DDA');
    p.poly([[4, 10], [16, 10], [15, 19 + bob], [12, 23 - bob], [9, 20 + bob], [6, 24 - bob], [4, 18]], '#6D48B6');
    p.ellipse(9, 8, 4.8, 4.5, '#B691FF');
    p.ellipse(8, 6, 3.0, 2.4, '#DADAFF');
    p.rect(6, 4, 3, 2, '#FFFFFF');
    // Wavy shroud highlight folds
    p.line(7, 13, 6, 21 - bob, 1.5, '#B691FF');
    p.line(11, 13, 12, 21 - bob, 1.4, '#B691FF');
    // Outstretched ghostly clawed arms reaching right
    p.line(13, 12, 18, 10 + bob, 2.6, '#B691FF');
    p.line(13, 15, 19, 15 - bob, 2.4, '#916DDA');
    p.set(19, 9 + bob, '#DADAFF'); p.set(20, 10 + bob, '#FFFFFF'); p.set(19, 11 + bob, '#DADAFF');
    p.set(20, 14 - bob, '#DADAFF'); p.set(20, 16 - bob, '#FFFFFF');
    p.outline('#240048');
    // Deep shadowed cowl face socket
    p.ellipse(12, 9, 3.4, 3.0, '#240048');
    // Glowing piercing cyan eyes with white pupils
    p.rect(10, 7, 2, 2, '#48FFFF'); p.rect(13, 7, 2, 2, '#48FFFF');
    p.set(11, 7, '#FFFFFF'); p.set(14, 7, '#FFFFFF');
    // Eerie magenta-white ghostly grimace
    p.rect(10, 10, 4, 2, '#FF6DFF');
    p.set(11, 10, '#FFFFFF'); p.set(13, 10, '#FFFFFF');
    return p;
  }
  function ghostLarge(frame) {
    // 30x34 menacing Sandopolis Stage 3 phantom facing RIGHT: tattered shroud, jagged grin & blazing eyes
    const p = new Pix(30, 34);
    const f = frame ? 1 : 0;
    // Sweeping tattered spectral cape & 3 jagged lower tendrils
    p.ellipse(13, 11, 9.2, 8.2, '#6D48B6');
    p.poly([
      [4, 12], [22, 12],
      [21, 23 + f], [19, 30 - f * 2], [16, 24],
      [13, 32 - f], [10, 24 + f],
      [7, 30 + f], [4, 22]
    ], '#6D48B6');
    // Midtone shroud volume & ethereal crest highlight
    p.ellipse(12, 10, 7.2, 6.4, '#916DDA');
    p.ellipse(10, 8, 5.2, 4.2, '#B691FF');
    p.ellipse(9, 6, 3.4, 2.2, '#DADAFF');
    p.rect(7, 4, 4, 2, '#FFFFFF');
    // Shroud rib folds
    p.line(7, 15, 7, 27 + f, 1.8, '#916DDA');
    p.line(12, 16, 13, 29 - f, 1.8, '#B691FF');
    p.line(17, 16, 18, 27 - f, 1.6, '#916DDA');
    // Raised spectral arms & razor claws reaching right
    p.line(17, 14, 25, 10 + f * 2, 3.4, '#B691FF');
    p.line(17, 19, 26, 19 - f * 2, 3.2, '#916DDA');
    // Claws upper hand
    p.line(25, 10 + f * 2, 28, 8 + f * 2, 1.3, '#FFFFFF');
    p.line(25, 11 + f * 2, 28, 11 + f * 2, 1.3, '#DADAFF');
    p.line(24, 12 + f * 2, 27, 13 + f * 2, 1.2, '#B6FFFF');
    // Claws lower hand
    p.line(26, 18 - f * 2, 28, 17 - f * 2, 1.3, '#FFFFFF');
    p.line(26, 20 - f * 2, 28, 21 - f * 2, 1.3, '#DADAFF');
    p.outline('#240048');
    // Deep abyssal hood cavity
    p.ellipse(16, 11, 5.0, 4.8, '#000000');
    p.ellipse(16, 11, 4.2, 4.0, '#240048');
    // Blazing violet-cyan eyes with bright white glint
    p.rect(12, 8, 3, 3, '#DA48FF'); p.rect(17, 8, 3, 3, '#DA48FF');
    p.rect(13, 8, 2, 2, '#48FFFF'); p.rect(18, 8, 2, 2, '#48FFFF');
    p.set(14, 8, '#FFFFFF'); p.set(19, 8, '#FFFFFF');
    // Jagged menacing grin with glowing fangs
    p.rect(12, 13, 8, 3, '#DA48FF');
    p.rect(13, 14, 6, 1, '#240048');
    p.set(13, 13, '#FFFFFF'); p.set(15, 13, '#FFFFFF'); p.set(17, 13, '#FFFFFF'); p.set(19, 13, '#FFFFFF');
    p.set(14, 15, '#B6FFFF'); p.set(16, 15, '#B6FFFF'); p.set(18, 15, '#B6FFFF');
    return p;
  }
  // --------------------------------------------------------------- font 5x7 --
  const FONT = {
    A: '.###.#...##...#######...##...##...#', B: '####.#...##...#####.#...##...#####.', C: '.#####....#....#....#....#.....####',
    D: '####.#...##...##...##...##...#####.', E: '######....#....####.#....#....#####', F: '######....#....####.#....#....#....',
    G: '.#####....#....#.####...##...#.####', H: '#...##...##...#######...##...##...#', I: '#####..#....#....#....#....#..#####',
    J: '..###...#....#....#....#.#..#..##..', K: '#...##..#.#.#..##...#.#..#..#.#...#', L: '#....#....#....#....#....#....#####',
    M: '#...###.###.#.##.#.##...##...##...#', N: '#...###..##.#.##..###...##...##...#', O: '.###.#...##...##...##...##...#.###.',
    P: '####.#...##...#####.#....#....#....', Q: '.###.#...##...##...##.#.##..#..##.#', R: '####.#...##...#####.#.#..#..#.#...#',
    S: '.#####....#.....###.....#....#####.', T: '#####..#....#....#....#....#....#..', U: '#...##...##...##...##...##...#.###.',
    V: '#...##...##...##...##...#.#.#...#..', W: '#...##...##...##.#.##.#.###.###...#', X: '#...##...#.#.#...#...#.#.#...##...#',
    Y: '#...##...#.#.#...#....#....#....#..', Z: '#####....#...#...#...#...#....#####',
    '0': '.###.#...##..###.#.###..##...#.###.', '1': '..#...##....#....#....#....#...###.', '2': '.###.#...#....#...#...#...#...#####',
    '3': '#####...#...#.....#.....##...#.###.', '4': '...#...##..#.#.#..#.#####...#....#.', '5': '######....####.....#....##...#.###.',
    '6': '..##..#...#....####.#...##...#.###.', '7': '#####....#...#...#...#...#....#....', '8': '.###.#...##...#.###.#...##...#.###.',
    '9': '.###.#...##...#.####....#...#..##..', ':': '..........#.............#..........', '&': '.##..#..#.#..#..##..#.#.##..#..##.#', '.': '..........................##...##..',
    '-': '...............#####...............', '!': '..#....#....#....#....#.........#..', 'x': '.....#...#.#.#...#...#.#.##...#....',
    '/': '....#...#....#...#...#...#...#.....', ' ': '...................................', "'": '..#....#...........................',
    '(': '...#...#...#....#....#....#.....#..', ')': '..#.....#....#....#....#...#...#...',
    '+': '.......#....#..#####..#....#.......',
  };
  G.FONT = FONT;


  // ----------------------------------------------------------- sprite bank --
  const bank = G.sprites = {};
  function add(name, pix, ax, ay) {
    const img = pix.toCanvas();
    bank[name] = { img, w: pix.w, h: pix.h, ax, ay };
    bank[name].flip = { img: pix.flipX().toCanvas(), w: pix.w, h: pix.h, ax: pix.w - 1 - ax, ay };
    return bank[name];
  }
  G.addSprite = add;
  G.SpriteBuilders = G.SpriteBuilders || [];
  G.registerSpriteBuilder = function (fn) { G.SpriteBuilders.push(fn); };
  // Decode one character profile: every frame in its palette, an '_flash' copy for frames matching
  // flashVariants (single {prefix, palette} or array of them) and, for characters with a Super form,
  // one copy per Super palette ('super<i>_<frame>', using superSprites[frame] when the Super pose differs).
  function buildCharacter(def) {
    const sf = def.abilities && def.abilities.superForm, own = def.id + '_';
    const fvs = !def.flashVariants ? [] : Array.isArray(def.flashVariants) ? def.flashVariants : [def.flashVariants];
    if (def.sprites) {
      for (const [name, entry] of Object.entries(def.sprites)) {
        const d = decodeRLE(entry, paletteOf(def, entry));
        add(name, d.pix, d.ax, d.ay);
        for (const fv of fvs) {
          if (fv && name.startsWith(fv.prefix)) {
            const pal = def.palettes && def.palettes[fv.palette];
            if (pal) {
              const fd = decodeRLE(entry, pal);
              add(name + '_flash', fd.pix, fd.ax, fd.ay);
            }
            break;
          }
        }
        if (sf && name.startsWith(own) && !sf.noSuperFrames.test(name.slice(own.length))) {
          const suf = name.slice(own.length), se = (def.superSprites && def.superSprites[suf]) || entry;
          sf.palettes.forEach((key, i) => {
            const sd = decodeRLE(se, def.palettes[key]);
            add('super' + i + '_' + suf, sd.pix, sd.ax, sd.ay);
          });
        }
      }
    }
    if (def.hud && def.hud.lifeIcon) add('life_' + def.id, lifeIcon(def), 0, 0);
  }
  G.buildSprites = function () {
    // characters: every profile registered in S3.Characters (js/characters/*.js + zone extensions)
    for (const def of Object.values(G.Characters)) buildCharacter(def);
    // shared/core objects
    for (let f = 0; f < 4; f++) add('ring' + f, ring(f), 8, 8);
    for (let f = 0; f < 4; f++) add('sparkle' + f, sparkle(f), 8, 8);
    buildS3Objects();
    add('spikes', spikes(), 16, 32);
    add('platform', platform(64), 32, 4);
    add('checkpoint_off', checkpoint(false), 12, 56); add('checkpoint_on', checkpoint(true), 12, 56);
    for (let f = 0; f < 8; f++) add('checkpoint_spin' + f, checkpoint(true, f), 12, 56);
    for (let f = 0; f < 4; f++) add('explosion' + f, explosion(f), 20, 20);
    for (let f = 0; f < 2; f++) add('shield' + f, shieldBubble(f), 24, 24);
    // light switch & Sandopolis Hyudoro ghosts
    add('lightswitch_mount', lightswitchMount(), 8, 2);
    add('lightswitch_chain', lightswitchChain(), 3, 4);
    add('lightswitch_handle', lightswitchHandle(false), 7, 7);
    add('lightswitch_handle_on', lightswitchHandle(true), 7, 7);
    for (let f = 0; f < 2; f++) {
      add('ghost_small' + f, ghostSmall(f), 7, 8);
      add('ghost_med' + f, ghostMed(f), 11, 13);
      add('ghost_large' + f, ghostLarge(f), 15, 17);
    }
    // font
    G.fontCache = {};
    // zone & external sprite builders (js/sprites/ice-cap.js, js/sprites/lava-reef.js, etc.)
    for (const fn of G.SpriteBuilders) fn(G);
  };

  // Draw text with the 5x7 font (8px advance). color: fill, shadow: optional.
  G.drawText = function (ctx, text, x, y, color, shadow, scale) {
    scale = scale || 1;
    text = String(text).toUpperCase();
    for (let i = 0; i < text.length; i++) {
      const ch = text[i], g = FONT[ch];
      if (!g) continue;
      const key = ch + color + (shadow || '') + scale;
      let cv = G.fontCache[key];
      if (!cv) {
        cv = document.createElement('canvas'); cv.width = 8 * scale; cv.height = 9 * scale;
        const c = cv.getContext('2d');
        const paint = (col, ox, oy) => { c.fillStyle = col; for (let r = 0; r < 7; r++) for (let q = 0; q < 5; q++) if (g[r * 5 + q] === '#') c.fillRect((q + ox) * scale, (r + oy) * scale, scale, scale); };
        if (shadow) paint(shadow, 1, 1);
        paint(color, 0, 0);
        G.fontCache[key] = cv;
      }
      ctx.drawImage(cv, Math.round(x + i * 8 * scale), Math.round(y));
    }
  };
  G.textWidth = (text, scale) => String(text).length * 8 * (scale || 1);
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
