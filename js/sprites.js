// sprites.js — the sprite bank. Characters (Sonic, Tails, Robotnik) are authentic Sega Genesis Sonic 3
// frames stored RLE-packed in js/characters/*.js and decoded here with each profile's palettes; the
// remaining objects, badniks and HUD art are drawn procedurally into pixel grids (1px = 1 game px).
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
  function spring(color, up) {
    const p = new Pix(32, 32), c = color === 'red' ? P.R : P.Y, d = color === 'red' ? P.M : P.Z;
    const top = up ? 8 : 20;
    // base
    p.rect(2, 28, 28, 4, P.H); p.rect(2, 28, 28, 1, P.G);
    // coil
    for (let y = top + 6; y < 28; y += 3) { p.rect(9, y, 14, 2, P.H); p.rect(9, y, 14, 1, P.G); }
    // plate
    p.rect(2, top, 28, 6, c); p.rect(2, top, 28, 2, color === 'red' ? P.P : '#fff0a0'); p.rect(2, top + 4, 28, 2, d);
    p.rect(14, top + 1, 4, 4, P.W);
    return p.outline(P.K);
  }
  function spikes() {
    const p = new Pix(32, 32);
    for (let k = 0; k < 4; k++) { const x = 4 + k * 8; p.tri(x - 3.5, 28, x + 3.5, 28, x, 6, P.G); p.tri(x - 3.5, 28, x, 28, x, 6, P.W); p.tri(x + 1, 28, x + 3.5, 28, x, 10, P.H); }
    p.rect(0, 28, 32, 4, P.H); p.rect(0, 28, 32, 1, P.G);
    return p.outline(P.K);
  }
  function icicle() {
    const p = new Pix(12, 30);
    p.tri(1, 0, 11, 0, 6, 29, P.J); p.tri(1, 0, 6, 0, 5.5, 26, P.I); p.line(4, 2, 5, 20, 1, P.W);
    return p.outline('#184088');
  }
  function iceBlock() {
    const p = new Pix(32, 32);
    p.rect(1, 1, 30, 30, '#a8d8ff'); p.rect(1, 1, 30, 3, '#e0f4ff'); p.rect(1, 1, 3, 30, '#d0ecff'); p.rect(1, 28, 30, 3, '#6898e0'); p.rect(28, 1, 3, 30, '#78a8e8');
    p.line(8, 24, 20, 10, 1, P.W); p.line(14, 26, 24, 16, 1, P.W); p.line(6, 8, 10, 6, 1, P.W);
    return p.outline('#2050a0');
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
  // Authentic Sonic 3 VDP object art decoded from sonicretro/skdisasm:
  //   Egg Capsule: General/Sprites/Egg Capsule/Egg Capsule.nem + Map - Egg Capsule.asm
  //   Monitors:    General/Sprites/Monitors/Monitors.nem + Sonic Life Icon.nem + Map - Monitor.asm
  //   Penguinator: General/Sprites/Penguinator/Penguinator.unc + Map/DPLC - Penguinator.asm
  //   StarPointer: General/Sprites/Star Pointer/Star Pointer.kosm + Map - Star Pointer.asm
  //   Animals:     General/Sprites/Animals/{Blue Flicky,Seal}.nem + Map - Animals 1/4.asm
  const PAL_ICZ_1 = [null, "#fcfcfc", "#00d8fc", "#006cfc", "#2424d8", "#fcfc00", "#909000", "#fc9000", "#d82400", "#242490", "#000000", "#002400", "#b4b4d8", "#6c6c90", "#48486c", "#484800"];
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
    penguinator0: [24, 32, 12, 32, "A7D3CB2CEA15ED2C2B2CDEA13E3D2C3D2E2A12E4DOL5OA11EB2E2OLNMBMOMBMA9LC2LELNB4MB3MA8EL2E2LMB3LMB2LMA7E6LNB4ONMBNA6ED5EL2NMBNIH2F2A6ECB2CD2EL6I2H2FA4E5C2DE2LO2MOL2I2HFA3E2B2LC2DE2L8EIHA3E2B2LE4L2ON5OLEA5LC2L6ON2M4NOLA4E2C2EBCL2ON2M2B3MNOA3DCEL2BCDLO2L2M2B3MNOLA2DCB3CD2LO2L2M3B2MNOLA2DC5D2LO2M8NOMA2D2C3D3LI4H2FB2FHI2A2D8LI4H2FB2FHI2A2D8LO2N10OA2D8LO2L2N7OLA2D8LO2L2N7OLA2D8LNOM2ON5O2MA2CD5CELONO11A2CD4CEL3ONO9A3ECB2CEL5ON7OLA3OE4L7OM2BMNOL2A3OL19OA3OL6I2L6I2L2OA5OL4IHF3L3IHF3A7OL3IH2F4LIH2F4A3", 1],
    penguinator1: [24, 32, 12, 32, "A6D3CB2CEA15ED2C2B2CDEA13E3D2C3D2E2A12E4DOL5OA11EB2E2OLNMBMOMBMA9LC2LELNB4MB3MA8EL2E2LMB3LMB2LMA7E6LNB4ONMBNA6ED5EL2NMBNIH2F2A6ECB2CD2EL6I2H2FA4E5C2DE2LO2MOL2I2HFA3E2B2LC2DE2L8EIHA3E2B2LC2DE2L3N4OLEA4E2B2LE4L2ONM4NOLA4E2DCDL6ONM2B3MNOA5EC2EBCL2ON2M2B3MNOLA3E2L2BCDLO2L2M3B2MNOLA2DCB3CD2LO2L2M6NOMA2DC5D2LO2M2H2FB2FHI2A2DC4D3LI4H2FB2FHI2A2D8LI4HN7OA2D8LO2N9OLA2D8LO2L2N7OLA2D8LO2L2N6O2MA2D8LNOM2O9A2D6CELONO11A3CD4CEL3ONON6OLA3C2B2CEL5ONM2BMNOLOA3E5L10I2L2OA4OL6I2L5IHF3A5OL5IHF3L3IH2F4A4OL4IH2F4L3A7", 1],
    penguinator2: [24, 32, 12, 32, "A9D3CB2CEA15ED2C2B2CDEA13E3D2C3D2E2A12E4DOL5OA11EB2E2OLNMBMOMBMA9LC2LELNB4MB3MA8EL2E2LMB3LMB2LMA7E6LNB4ONMBNA6ED5EL2NMBNIH2F2A5E2CB2CD2EL6I2H2FA4E5C2DE2LO2MOL2I2HFA3E2B2LC2DE2L8EIHA4LC2L2E3L2ON5LEA5E2C2EBL4ON2M4OLEA3DCEL2BC2L2ON2M2B3NOLA3DCB3CD2LO2L2M2B3MNOA3DC5D2LO2L2M3B2MNOLA2D2C3D2ELO2M8NOLAD8LI5H2FB2MNOMAD8LI4H2FB2FHI2A2D8LO2N8HI2A2D8LO2L2N8OA2D8LO2L2N7OLA2CD5CELNOM2ON6OLA2CD4CEL2ONO10MA2ECB2CEL4ONO10A2OE4L6ON7O2A3OL11OM2BMNO2LA3OL5I2L12OA3OL4IHF3L4I2L2OA6OL3IH2F4LIHF3A13L6IH2F4A3", 1],
    penguinator_dive: [40, 32, 20, 32, "A61EDCB2CDEA31ED2CB2CD2E2A28E2D3C2D3E3A27E3D6E5A24E10OL3DOA22E4DE2B2E2LNMBMOMA21E4CD2LC2ELNB4MB2A19JLE4BDEL2ELMB3LMBLA17D2EJLB2E2CD2L3NB4ONBNA15DC3EC2BLC2DEL4NMBNIH2F2A13DC3ELC2LEC2D2L9I2H2FA11DC4BL2EL2ED2ELON2MBMLA3I2HFA9DC2DC3BC3ELE2L3N2M2NLA5IHA8DC2D3C2D4EL3O2L6A15DC2D9ELO11A14DC2D9ELOL2ON6O2A14ECD9ELO2L2ONM4NO2A14ECD8ELI2ON3M2B2MNO2A14E2BD6ELOI4NM2B2MNO2A15LE2C3D2ELON2IH9IOA15L2E6LOL2N3H4F2HIOA17L7OML2ON3M4N2OA19L7OMO3N7OA20FL7O11A20F4L7O7A21F2H2A3FH2A29FH2A4FH2A187", 1],
    penguinator_slide: [40, 24, 20, 24, "A182D3C4DEA21EDC2B3C2D4CB3CDEA18EDC9D2ED2C4DE2A16ED12E3D5E4A13O2E16LCBLE5A12OL5ED11ELE2LE2L3A11OL5EC2B6C4JEDCEL3NM2A10OL5C12DJDCB2ELNMB2MA9L5EC10BEL4C2DENB3LA9L5EC10BLD2B2ED2ENMB2MA9L5ED10CLD2C2ED2ELNM2LFA3F6IL3ED10CEL4D3EL4IHF2A3H4IL3ED11CDLC2D2ELO2A3I2HFA4H2OL4E13LE4LNMA6IHA7OL4E12LE3LOMA17OL21A19OLO8I2O4N2OLA22ONMN5F2M2B2MO2A24ON6H2N4O2A26O12A15", 1],
    penguinator_slide1: [40, 24, 20, 24, "A171EDC4B3CA27O2ED3C8D8A17OL2E4D2C6D4CB2CD2A14OL6E6D7CB2C2D2A12OL6EC3D3E5D4C3DEA12OL5DCB6CD2E3LCBD3E3A11L5EC12D2LE2LE5A6F4AL5DC11BCJED2E6A7H3F2IL3D4C5ACBEJ2DCBDE2L3A9H2IL4D8C3ELD2J2DBDL2NM2A10OL4D10CLJDCBCJCDLNMB2MA10OL3E3D7CELEDCDJDELNB4A11OL3J2E5D5L3JD2ELNMB2LA12OL6J2E6LED4EL2NM2NA13O5L5J2E2LE2D2ELO2L2IHFA12ON3O4IL6JE3LMNA4IHFA12ON2M2NF2IO2L6ON2A7HFA12O3NBH2BM3N3OL2A10HA15O2H2N6O2A32O7A15", 1],
    starpointer: [48, 48, 24, 24, "A23BA41BC3DB3A4CBA34DBCDB3DBAC2BEA34DEDCB2CEDC2BE2A34DE2DC2DJEC2EJEA35EJ2DCDJECEJ2EA35DJ3D3E2DCB3A34BCD2JD2CBDCD3A33B2CD2JDCB3DEDA33B4CEJEJ4EDCA34E2J3ED2J3D2C2A34D2CDC4E2DCB2A34CD2EB2CEDJD2CBA33C3EJB2EDCDEADCA32CBCEJ2BE2DC2DA2DA32BDEA3EAEDC3DA25BA13M2B2M2A12BA9BC3DB3A4CBA4NM2B4M2NA4BC3DB3A4CBA2DBCDB3DBAC2BEA3N2M2B4M2N2A3DBCDB3DBAC2BEA2DEDCB2CEDC2BE2A2N3M2NMNM3N3A2DEDCB2CEDC2BE2A2DE2DC2DJEC2EJEA2O2N2OJL2ON5A2DE2DC2DJEC2EJEA3EJ2DCDJECEJ2EAL2JO2JLN2LON5A2EJ2DCDJECEJ2EA3DJ3D3E2DCB3MNLJ2LNB2MLO5A2DJ3D3E2DCB3A2BCD2JD2CBDCD3LONL2NL2B2LIHF2HA2BCD2JD2CBDCD3AB2CD2JDCB3DEDAL2BNLNL2BNLIHF2HAB2CD2JDCB3DEDAB4CEJEJ4EDCALBNL3NMNL6OB4CEJEJ4EDCA2E2J3ED2J3D2C2L16AE2J3ED2J3D2C2A2D2CDC4E2DCB2OL14OA2D2CDC4E2DCB2A2CD2EB2CEDJD2CBALO12LA3CD2EB2CEDJD2CBAC3EJB2EDCDEADCA2LN10LA3C3EJB2EDCDEADC2BCEJ2BE2DC2DA2DA3LONMB2MNOLA3CBCEJ2BE2DC2DA2DBDEA3EAEDC3DA6O2L4O2A4BDEA3EAEDC3DA25BA41BC3DB3A4CBA34DBCDB3DBAC2BEA34DEDCB2CEDC2BE2A34DE2DC2DJEC2EJEA35EJ2DCDJECEJ2EA35DJ3D3E2DCB3A34BCD2JD2CBDCD3A33B2CD2JDCB3DEDA33B4CEJEJ4EDCA34E2J3ED2J3D2C2A34D2CDC4E2DCB2A34CD2EB2CEDJD2CBA33C3EJB2EDCDEADCA32CBCEJ2BE2DC2DA2DA32BDEA3EAEDC3DA18", 1],
    starpointer_in: [16, 16, 8, 8, "A5M2B2M2A8NM2B4M2NA5N2M2B4M2N2A3N3M2NMNM3N3A2O2N2OJL2ON5AL2JO2JLN2LON5MNLJ2LNB2MLO5LONL2NL2B2LIHF2HL2BNLNL2BNLIHF2HLBNL3NMNL6OL16OL14OALO12LA3LN10LA5LONMB2MNOLA7O2L4O2A4", 1],
    starpointer_orb: [16, 16, 8, 8, "A7BA9BC3DB3A4CBA2DBCDB3DBAC2BEA2DEDCB2CEDC2BE2A2DE2DC2DJEC2EJEA3EJ2DCDJECEJ2EA3DJ3D3E2DCB3A2BCD2JD2CBDCD3AB2CD2JDCB3DEDAB4CEJEJ4EDCA2E2J3ED2J3D2C2A2D2CDC4E2DCB2A2CD2EB2CEDJD2CBAC3EJB2EDCDEADC2BCEJ2BE2DC2DA2DBDEA3EAEDC3DA2", 1],
    animal0: [16, 16, 8, 16, "A22DA16EDC3D2A9DC2BC3DA4DCAEDC5BCDA2EC2E2DC3DMBMDA2EC2DED2CE2BPMEA2EC2DED2E3BPMEAEDEC2ED4EBPME2DC2ECE2D2G2EBIPA2CBCDCE3G2E2I2A2IEC2DEP2E3L2A2I2EP3A10PI2A14PL3A13P3A10", 0],
    animal1: [16, 16, 8, 16, "A6DA16EDC3D2A9DC2BC3DA7EDC5BCDA6EDC3DMBMDEA5ED2CE2BPME2DAD2AE2DE3BPME2D2C2DE2D3EBPMEA2CD4E2DG2EBIPA2C2D3CDEG2E2I2A2IC2D3EPE3L2A2I2LPC2DA9ILPAP2CDA8ILPA2EPCA8P2A5PA23", 0],
    seal0: [16, 16, 8, 16, "A23PO2N2O2A8PON2BN2O2A7O2NB3NBNA7ONB3N2BNPA6ONB3NBPNPA6O2NB2NBPNPA6PO2N3BPBPANOA4ONB3NB2NABO3NOPOB6NBOBN4O3B4NAN3BNB2N2O3P2A4ONB4NOPN2BN2A2ON2B2N2ONB2NOPA3ON5PONOPA6O2NO3P4A2", 0],
    seal1: [16, 16, 8, 16, "A6PO2N2O2A8PON2BN2O2A7O2NB3NBNA7ONB3N2BNPA6ONB3NBPNPA6O2NB2NBPNPA6PO2N3BPBPA7ONB3NB2NA7POB6NA6POPOB4NA6PON3O2P2A3BPOPN2B2NO2POPA2NBNONB2N2ONOPOA2PBON2BN2ONBNPOA2N2O2N4PONBNPA2OPAPON2O2PON3A2", 0],
  };
  function buildS3Objects() {
    const pal0 = G.Characters.sonic.palettes.main;
    const raw = {};
    for (const [name, e] of Object.entries(S3_OBJ_SPRITES)) {
      const d = decodeRLE(e, e[5] === 1 ? PAL_ICZ_1 : pal0);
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
  // Decode one character profile: every frame in its palette, an '_flash' copy for frames matching
  // flashVariants (boss hit flash) and, for characters with a Super form, one copy per Super palette
  // ('super<i>_<frame>', using superSprites[frame] when the Super pose differs).
  function buildCharacter(def) {
    const sf = def.abilities && def.abilities.superForm, fv = def.flashVariants, own = def.id + '_';
    for (const [name, entry] of Object.entries(def.sprites)) {
      const d = decodeRLE(entry, paletteOf(def, entry));
      add(name, d.pix, d.ax, d.ay);
      if (fv && name.startsWith(fv.prefix)) {
        const fd = decodeRLE(entry, def.palettes[fv.palette]);
        add(name + '_flash', fd.pix, fd.ax, fd.ay);
      }
      if (sf && name.startsWith(own) && !sf.noSuperFrames.test(name.slice(own.length))) {
        const suf = name.slice(own.length), se = (def.superSprites && def.superSprites[suf]) || entry;
        sf.palettes.forEach((key, i) => {
          const sd = decodeRLE(se, def.palettes[key]);
          add('super' + i + '_' + suf, sd.pix, sd.ax, sd.ay);
        });
      }
    }
    if (def.hud && def.hud.lifeIcon) add('life_' + def.id, lifeIcon(def), 0, 0);
  }
  G.buildSprites = function () {
    // characters: every profile registered in S3.Characters (js/characters/*.js)
    for (const def of Object.values(G.Characters)) buildCharacter(def);
    // objects
    for (let f = 0; f < 4; f++) add('ring' + f, ring(f), 8, 8);
    for (let f = 0; f < 4; f++) add('sparkle' + f, sparkle(f), 8, 8);
    buildS3Objects();
    for (const c of ['red', 'yellow']) { add('spring_' + c, spring(c, false), 16, 32); add('spring_' + c + '_up', spring(c, true), 16, 32); }
    add('spikes', spikes(), 16, 32);
    add('icicle', icicle(), 6, 0);
    add('iceblock', iceBlock(), 16, 16);
    add('platform', platform(64), 32, 4);
    add('checkpoint_off', checkpoint(false), 12, 56); add('checkpoint_on', checkpoint(true), 12, 56);
    for (let f = 0; f < 8; f++) add('checkpoint_spin' + f, checkpoint(true, f), 12, 56);
    for (let f = 0; f < 4; f++) add('explosion' + f, explosion(f), 20, 20);
    for (let f = 0; f < 2; f++) add('shield' + f, shieldBubble(f), 24, 24);
    // font
    G.fontCache = {};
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