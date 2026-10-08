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
  function monitor(item) {
    const p = new Pix(32, 32);
    p.rect(3, 2, 26, 26, P.G); p.rect(3, 2, 26, 2, P.W); p.rect(3, 26, 26, 2, P.H); p.rect(27, 2, 2, 26, P.H);
    p.rect(6, 5, 20, 18, '#101848');
    p.rect(2, 28, 28, 3, P.H); p.rect(4, 31, 5, 1, P.K); p.rect(23, 31, 5, 1, P.K);
    const cx = 16, cy = 14;
    switch (item) {
      case 'ring': p.ellipse(cx, cy, 6, 6, P.Y); p.ellipse(cx, cy, 3.4, 3.4, '#101848'); p.ellipse(cx - 2, cy - 2, 1.4, 1.4, '#fff8c0'); break;
      case 'shield': p.ball(cx, cy, 6.5, '#2878f0', '#1848b0', '#a0d8ff'); p.ellipse(cx - 2, cy - 2.5, 2, 1.3, P.W); break;
      case 'shoes': p.ellipse(cx + 1, cy + 2, 7, 3.2, P.R); p.ellipse(cx - 3, cy - 1, 3.5, 3.6, P.R); p.ellipse(cx - 3, cy - 2, 2, 1.4, P.W); p.ellipse(cx + 2, cy + 3.6, 6, 1.2, P.W); break;
      case '1up': { const h = lifeIcon(G.Characters.sonic); p.blit(h, 7, 5); break; }
      case 'broken': p.rect(6, 5, 20, 18, '#303050'); p.line(8, 7, 24, 21, 1, '#505070'); p.line(24, 7, 8, 21, 1, '#505070'); break;
      case 'invinc': for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; p.line(cx + 6 * Math.cos(a), cy + 6 * Math.sin(a), cx - 6 * Math.cos(a), cy - 6 * Math.sin(a), 1.4, P.W); } p.ball(cx, cy, 3, P.Y, P.Z, P.W); break;
    }
    return p.outline(P.K);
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
  function penguinator(frame) {
    const p = new Pix(32, 32);
    if (frame === 'slide') {
      p.ellipse(15, 24, 13, 6, P.V); p.ellipse(16, 27, 10, 2.6, P.W); p.ellipse(13, 20.5, 9, 2.2, P.U);
      p.tri(27, 21, 32, 23, 27, 25, P.F); p.circle(23, 22, 2.2, P.R); p.circle(23.6, 21.5, 0.9, P.W);
      p.ellipse(4, 23, 3, 1.6, P.F); p.ellipse(5, 26, 3, 1.4, P.F);
      p.ellipse(13, 18, 5, 1.6, P.U);
      return p.outline(P.K);
    }
    const f = (frame || 0) % 2;
    p.ellipse(16, 18, 9, 11, P.V); p.ellipse(13, 12, 6, 4, P.U); p.ellipse(18, 20, 5.5, 8, P.W);
    p.tri(23, 13, 30, 15.5, 23, 18, P.F); p.circle(20, 11, 2.4, P.R); p.circle(20.7, 10.4, 1, P.W);
    p.ellipse(9.5, 20, 2.6, 6.5, P.U); p.ellipse(9.5, 20, 1.4, 5.5, P.V);
    p.ellipse(12 + f * 2, 29.5, 3.4, 1.6, P.F); p.ellipse(20 - f * 2, 29.5, 3.4, 1.6, P.F);
    return p.outline(P.K);
  }
  function starPointer(spiked) {
    const p = new Pix(32, 32), c = 16, R = spiked ? 15 : 11, r = spiked ? 5 : 6.5, pts = [];
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5; const rr = k % 2 ? r : R; pts.push([c + rr * Math.cos(a), c + rr * Math.sin(a)]); }
    p.poly(pts, P.G);
    for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; p.line(c, c, c + (R - 2) * Math.cos(a), c + (R - 2) * Math.sin(a), 1.4, spiked ? P.W : P.H); }
    p.ball(c, c, 5, P.H, '#50586a', P.G); p.circle(c, c, 2.6, P.R); p.circle(c - 0.8, c - 0.8, 0.9, P.W);
    return p.outline(P.K);
  }
  function capsule(open) {
    const p = new Pix(64, 64);
    p.rect(8, 22, 48, 36, '#a8acb8'); p.rect(8, 22, 48, 3, '#e0e4ec'); p.rect(8, 55, 48, 3, '#686c80'); p.rect(52, 22, 4, 36, '#8c90a0');
    p.rect(14, 28, 36, 22, '#204890'); for (let x = 18; x < 50; x += 8) p.rect(x, 28, 2, 22, '#a8acb8');
    p.rect(4, 58, 56, 4, '#686c80'); p.rect(10, 62, 8, 2, P.K); p.rect(46, 62, 8, 2, P.K);
    const lid = open ? 6 : 16;
    p.rect(22, lid + 2, 20, 6, '#8c90a0'); p.ellipse(32, lid, 11, 4.5, P.Y); p.ellipse(31, lid - 1, 7, 2, '#fff0a0');
    if (open) { p.rect(8, 22, 48, 6, '#204890'); }
    return p.outline(P.K);
  }
  function animal(frame) {
    const p = new Pix(16, 16);
    p.ellipse(8, 9, 5, 6, P.V); p.ellipse(8.5, 10.5, 3, 4, P.W); p.circle(6, 6, 1.1, P.W); p.circle(10, 6, 1.1, P.W); p.set(6, 6, P.K); p.set(10, 6, P.K);
    p.tri(7, 8, 9, 8, 8, 10, P.F); p.ellipse(3, 10, 1.6, 3.5, P.U); p.ellipse(13, 10, 1.6, 3.5, P.U);
    p.ellipse(6, 15, 2.4, 1, P.F); p.ellipse(10, 15, 2.4, 1, P.F);
    if (frame % 2) { p.ellipse(3, 8, 1.6, 3.5, P.U); p.ellipse(13, 8, 1.6, 3.5, P.U); }
    return p.outline(P.K);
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
    for (const it of ['ring', 'shield', 'shoes', '1up', 'broken', 'invinc']) add('monitor_' + it, monitor(it), 16, 32);
    for (const c of ['red', 'yellow']) { add('spring_' + c, spring(c, false), 16, 32); add('spring_' + c + '_up', spring(c, true), 16, 32); }
    add('spikes', spikes(), 16, 32);
    add('icicle', icicle(), 6, 0);
    add('iceblock', iceBlock(), 16, 16);
    add('platform', platform(64), 32, 4);
    add('checkpoint_off', checkpoint(false), 12, 56); add('checkpoint_on', checkpoint(true), 12, 56);
    for (let f = 0; f < 8; f++) add('checkpoint_spin' + f, checkpoint(true, f), 12, 56);
    for (let f = 0; f < 2; f++) add('penguinator' + f, penguinator(f), 16, 32);
    add('penguinator_slide', penguinator('slide'), 16, 32);
    add('starpointer', starPointer(true), 16, 16); add('starpointer_in', starPointer(false), 16, 16);
    add('capsule', capsule(false), 32, 64); add('capsule_open', capsule(true), 32, 64);
    for (let f = 0; f < 2; f++) add('animal' + f, animal(f), 8, 16);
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