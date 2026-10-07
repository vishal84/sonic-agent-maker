// sprites.js — Genesis-style pixel art generated into pixel grids (outlined, 1px = 1 game px).
// Original artwork drawn in the style of the 16-bit games (not ripped assets).
(function (G) {
  'use strict';
  const PAL = G.PAL = {
    K: '#101030',                                  // outline
    B: '#2040e0', D: '#1020a0', L: '#5880ff',      // Sonic blues
    S: '#f4c48c', T: '#d08c50',                    // skin
    W: '#f8f8f8', G: '#b8bcd0', H: '#8088a0',      // white / greys
    R: '#e02020', M: '#981010', P: '#ff7878',      // shoe reds
    Y: '#f8d840', Z: '#c09010',                    // gold
    O: '#f8a020', N: '#c06810', C: '#fff0d0',      // Tails orange / dark / cream
    I: '#a0e8ff', J: '#48a0f0', Q: '#2050c0',      // ice cyan / blue / deep
    E: '#f04020', F: '#ff9020',                    // fire / orange
    V: '#28306a', U: '#4858a8',                    // badnik navy / mid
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
    tint(fn) { for (let i = 0; i < this.d.length; i++) if (this.d[i]) this.d[i] = fn(this.d[i]); return this; }
    toCanvas() {
      const cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h;
      const ctx = cv.getContext('2d');
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const c = this.d[y * this.w + x]; if (c) { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); } }
      return cv;
    }
  }
  G.Pix = Pix;

  // ----------------------------------------------------------------- Sonic --
  const P = PAL;
  function sonicHead(p, cx, cy, o) {
    o = o || {};
    const q = o.quills || 0; // quill flutter offset
    // back quills (drawn first), swept back-down
    p.tri(cx - 6, cy - 9, cx - 3, cy - 2, cx - 20, cy - 8 + q, P.B); p.line(cx - 5, cy - 3, cx - 19, cy - 7 + q, 1.6, P.D);
    p.tri(cx - 8, cy - 3, cx - 5, cy + 4, cx - 23, cy + 2 - q, P.B); p.line(cx - 6, cy + 3, cx - 22, cy + 2 - q, 1.6, P.D);
    p.tri(cx - 7, cy + 4, cx - 2, cy + 10, cx - 19, cy + 10 + q, P.B); p.line(cx - 3, cy + 9, cx - 18, cy + 10 + q, 1.6, P.D);
    // top quill
    p.tri(cx - 4, cy - 9, cx + 3, cy - 10, cx - 9, cy - 17, P.B); p.line(cx - 4, cy - 9, cx - 9, cy - 16, 1.4, P.D);
    // ears
    p.tri(cx - 6, cy - 9, cx - 1, cy - 11, cx - 5, cy - 17, P.B); p.tri(cx - 4.5, cy - 10, cx - 2, cy - 11, cx - 4, cy - 14, P.S);
    p.tri(cx + 5, cy - 11, cx + 10, cy - 8, cx + 10, cy - 16, P.B); p.tri(cx + 6, cy - 11, cx + 9, cy - 9, cx + 9, cy - 14, P.S);
    // head
    p.ball(cx, cy, 11, P.B, P.D, P.L);
    // eyes (one big connected white)
    const pdx = o.pupilDx || 0, pdy = o.pupilDy || 0;
    if (o.front) {
      p.ellipse(cx - 4.5, cy - 2, 3.6, 5.4, P.W); p.ellipse(cx + 4.5, cy - 2, 3.6, 5.4, P.W);
      p.ellipse(cx - 3.5, cy - 1, 1.5, 2.6, P.K); p.ellipse(cx + 3.5, cy - 1, 1.5, 2.6, P.K);
    } else if (o.eyesClosed) {
      p.ellipse(cx + 5, cy - 2, 5, 6.5, P.W); p.ellipse(cx, cy - 3, 3, 5.5, P.W);
      p.line(cx + 3, cy - 1, cx + 9, cy - 2, 1.5, P.K);
    } else {
      p.ellipse(cx + 5, cy - 2, 5, 6.5, P.W); p.ellipse(cx, cy - 3, 3, 5.5, P.W);
      p.ellipse(cx + 7.5 + pdx, cy - 1 + pdy, 1.7, 3.1, P.K);
      p.ellipse(cx - 0.5 + pdx * 0.5, cy - 2 + pdy, 0.8, 1.6, P.K);
    }
    // muzzle, nose, mouth
    p.ellipse(cx + 5.5, cy + 5.5, 6, 4, P.S); p.ellipse(cx + 4, cy + 7.5, 4.5, 2.2, P.T);
    p.ellipse(cx + 5.5, cy + 4.5, 5.6, 3, P.S);
    p.circle(cx + 11.5, cy + 3, 1.7, P.K);
    if (o.mouthOpen) p.ellipse(cx + 5, cy + 7.5, 2.2, 1.6, P.K);
    else p.line(cx + 4, cy + 7, cx + 8, cy + 6.5, 1, P.T);
  }
  function glove(p, x, y, r) { p.circle(x, y, r || 2.7, P.W); p.circle(x, y, (r || 2.7) - 1.4, P.W); }
  function armS(p, sx, sy, ex, ey, cuff) { p.line(sx, sy, ex, ey, 2.6, P.S); if (cuff !== false) p.circle(ex, ey, 1.9, P.G); glove(p, ex + (ex - sx) * 0.18, ey + (ey - sy) * 0.18); }
  function shoe(p, x, y, dir, lift) {
    lift = lift || 0;
    p.ellipse(x, y - lift, 4.6, 2.4, P.R); p.ellipse(x + 0.5 * dir, y - 0.8 - lift, 3.6, 1.4, P.P); p.ellipse(x, y + 0.9 - lift, 4.4, 1.2, P.M);
    p.ellipse(x - 1.5 * dir, y - 1.5 - lift, 1.9, 1.2, P.W); p.set(Math.round(x - 1.5 * dir), Math.round(y - 2 - lift), P.Y);
  }
  function legS(p, hx, hy, ax, ay, c) { p.line(hx, hy, ax, ay, 2.8, c || P.B); p.ellipse(ax, ay, 1.9, 1.3, P.W); }

  // pose builders return a 48x48 Pix (hotspot 24,25 = player centre; feet at y 44)
  function sonicPose(pose) {
    const p = new Pix(48, 48);
    const f = pose.frame || 0;
    const HX = 26 + (pose.headDx || 0), HY = 18 + (pose.headDy || 0);
    const TX = 24 + (pose.torsoDx || 0), TY = 33 + (pose.torsoDy || 0);
    const kind = pose.kind;
    if (kind === 'death') {
      sonicHead(p, 24, 17, { front: true, mouthOpen: true });
      p.ball(24, 33, 5.5, P.B, P.D); p.ellipse(24, 33.5, 3.2, 3.8, P.S);
      armS(p, 20, 30, 10, 20); armS(p, 28, 30, 38, 20);
      legS(p, 21, 37, 14, 42); legS(p, 27, 37, 34, 42);
      shoe(p, 12, 44, -1); shoe(p, 36, 44, 1);
      return p.outline(P.K);
    }
    // far arm / legs behind the torso -------------------------------------
    let legs, arms, shoes;
    const walkPhase = (f % 6) / 6 * Math.PI * 2;
    switch (kind) {
      case 'walk': {
        const s = Math.sin(walkPhase), c = Math.cos(walkPhase);
        const nearAx = 23 + 7 * s, nearLift = Math.max(0, 3 * c), farAx = 25 - 7 * s, farLift = Math.max(0, -3 * c);
        legs = [[25, 37, farAx, 41 - farLift, P.D], [23, 37, nearAx, 41 - nearLift, P.B]];
        shoes = [[farAx + 0.5, 43, 1, farLift], [nearAx + 0.5, 43, 1, nearLift]];
        arms = [[21, 30, 17 - 5 * s, 37 - Math.abs(2 * s)]];
        break; }
      case 'run': {
        legs = []; shoes = [];
        arms = [[21, 30, 12, 32]];
        break; }
      case 'skid':
        legs = [[25, 37, 19, 42, P.D], [23, 37, 31, 42, P.B]]; shoes = [[18, 44, 1, 0], [32, 44, 1, 0]]; arms = [[20, 30, 13, 36]]; break;
      case 'push':
        legs = [[25, 37, 20 + (f % 2) * 6, 42, P.D], [23, 37, 27 - (f % 2) * 6, 42, P.B]]; shoes = [[20 + (f % 2) * 6, 44, 1, 0], [27 - (f % 2) * 6, 44, 1, 0]]; arms = [[26, 31, 35, 34]]; break;
      case 'spring':
        legs = [[25, 37, 25, 42, P.D], [23, 37, 22, 42, P.B]]; shoes = [[25, 44, 1, 0], [21, 44, 1, 0]]; arms = [[21, 29, 18, 20], [27, 29, 31, 20]]; break;
      case 'hurt':
        legs = [[25, 37, 32, 41, P.D], [23, 37, 15, 41, P.B]]; shoes = [[33, 43, 1, 0], [14, 43, 1, 0]]; arms = [[21, 30, 11, 24], [27, 30, 37, 24]]; break;
      case 'crouch':
        legs = [[25, 39, 29, 42, P.D], [23, 39, 19, 42, P.B]]; shoes = [[30, 44, 1, 0], [18, 44, 1, 0]]; arms = [[21, 36, 16, 41]]; break;
      case 'board':
        legs = [[26, 37, 31, 41, P.D], [22, 37, 17, 41, P.B]]; shoes = [[32, 44, 1, 0], [16, 44, 1, 0]]; arms = [[21, 30, 12, 27], [27, 30, 36, 27]]; break;
      case 'lookup':
      case 'idle':
      default:
        legs = [[26, 37, 27, 41, P.D], [23, 37, 22, 41, P.B]]; shoes = [[28.5, 43, 1, 0], [21.5, 43, 1, 0]]; arms = [[21, 30, 17, 37]];
    }
    if (kind === 'board') { // snowboard under the feet
      p.poly([[6, 45], [40, 45], [44, 42], [43, 47], [8, 48], [5, 47]], P.Y); p.line(10, 46, 40, 46, 1, P.Z); p.line(8, 47.5, 42, 47.5, 1, P.K);
    }
    for (const l of legs) legS(p, l[0], l[1], l[2], l[3], l[4]);
    if (kind === 'run') { // wheel legs
      const a = (f % 4) * Math.PI / 4;
      for (let k = 0; k < 2; k++) {
        const aa = a + k * Math.PI / 2;
        p.line(24 + 6 * Math.cos(aa), 39.5 + 5 * Math.sin(aa), 24 - 6 * Math.cos(aa), 39.5 - 5 * Math.sin(aa), 2.6, k ? P.D : P.B);
      }
      const sa = a + Math.PI / 4;
      p.ellipse(24 + 7 * Math.cos(sa), 40 + 4.5 * Math.sin(sa), 4, 2.2, P.R); p.ellipse(24 - 7 * Math.cos(sa), 40 - 4.5 * Math.sin(sa), 4, 2.2, P.R);
      p.ellipse(24 + 7 * Math.cos(sa), 40 + 4.5 * Math.sin(sa) - 1, 2.4, 1, P.P);
      p.ellipse(24, 40, 2.5, 1.4, P.W);
    }
    for (const s of shoes) shoe(p, s[0], s[1], s[2], s[3]);
    // torso
    p.ball(TX, TY, 5.6, P.B, P.D); p.ellipse(TX + 1.5, TY + 0.5, 3.2, 3.9, P.S);
    for (const a of arms) armS(p, a[0], a[1], a[2], a[3]);
    sonicHead(p, HX, HY, pose.head || {});
    return p.outline(P.K);
  }
  function sonicBall(frame) {
    const p = new Pix(32, 32), c = 16, a = frame * Math.PI / 2;
    // quill bumps around the back
    for (let k = 0; k < 3; k++) {
      const q = a + Math.PI * 0.8 + k * 0.55;
      p.tri(c + 10 * Math.cos(q - 0.25), c + 10 * Math.sin(q - 0.25), c + 10 * Math.cos(q + 0.25), c + 10 * Math.sin(q + 0.25), c + 16 * Math.cos(q), c + 16 * Math.sin(q), P.B);
    }
    p.ball(c, c, 13, P.B, P.D, P.L);
    // curled body: muzzle/belly patch, shoes
    const bx = c + 5 * Math.cos(a + 1.1), by = c + 5 * Math.sin(a + 1.1);
    p.ellipse(bx, by, 4.5, 3.2, P.S);
    const sx = c + 8 * Math.cos(a + 2.2), sy = c + 8 * Math.sin(a + 2.2);
    p.ellipse(sx, sy, 3.6, 2.4, P.R); p.ellipse(sx - 1, sy - 1, 1.8, 1, P.P);
    const gx = c + 7 * Math.cos(a - 0.2), gy = c + 7 * Math.sin(a - 0.2);
    p.circle(gx, gy, 2.4, P.W);
    // spin streaks
    for (let k = 0; k < 2; k++) {
      const q = a + k * Math.PI + 0.5;
      p.line(c + 10 * Math.cos(q), c + 10 * Math.sin(q), c + 10 * Math.cos(q + 0.9), c + 10 * Math.sin(q + 0.9), 1.4, P.L);
    }
    return p.outline(P.K);
  }

  // ----------------------------------------------------------------- Tails --
  function tailsHead(p, cx, cy, o) {
    o = o || {};
    // ears (big) with white insides
    p.tri(cx - 8, cy - 6, cx - 1, cy - 9, cx - 8, cy - 19, P.O); p.tri(cx - 6.5, cy - 8, cx - 2.5, cy - 9.5, cx - 6.5, cy - 15, P.C);
    p.tri(cx + 2, cy - 9, cx + 9, cy - 5, cx + 9, cy - 18, P.O); p.tri(cx + 3.5, cy - 9.5, cx + 7.5, cy - 7.5, cx + 7.5, cy - 14, P.C);
    p.ball(cx, cy, 10, P.O, P.N, P.C);
    // bangs: three tufts pointing forward/up
    p.tri(cx - 5, cy - 7, cx + 1, cy - 9, cx - 3, cy - 14, P.O);
    p.tri(cx - 1, cy - 9, cx + 5, cy - 8, cx + 4, cy - 15, P.O);
    p.tri(cx + 3, cy - 8, cx + 9, cy - 5, cx + 11, cy - 12, P.O);
    // cheek fluff
    p.ellipse(cx - 6, cy + 5, 3.6, 3.2, P.C);
    // eyes
    const pdx = o.pupilDx || 0, pdy = o.pupilDy || 0;
    if (o.eyesClosed) { p.ellipse(cx + 4.5, cy - 1.5, 4.5, 5.6, P.W); p.ellipse(cx + 0.5, cy - 2, 2.6, 4.8, P.W); p.line(cx + 2, cy - 1, cx + 8, cy - 1.5, 1.4, P.K); }
    else {
      p.ellipse(cx + 4.5, cy - 1.5, 4.5, 5.6, P.W); p.ellipse(cx + 0.5, cy - 2, 2.6, 4.8, P.W);
      p.ellipse(cx + 6.5 + pdx, cy - 0.5 + pdy, 1.5, 2.7, P.K); p.ellipse(cx + 0.5 + pdx * 0.5, cy - 1 + pdy, 0.7, 1.4, P.K);
    }
    // muzzle + nose
    p.ellipse(cx + 5, cy + 5, 5.5, 3.6, P.C); p.circle(cx + 10.5, cy + 3.2, 1.6, P.K);
    if (o.mouthOpen) p.ellipse(cx + 5, cy + 6.5, 2, 1.4, P.K); else p.line(cx + 4, cy + 6.5, cx + 7, cy + 6.3, 1, P.N);
  }
  function tailPair(p, x, y, frame, flying) {
    if (flying) {
      // spinning rotor behind the body
      const w = [10, 7, 10, 4][frame % 4];
      p.ellipse(x - 2, y - 2, w, 3, P.O); p.ellipse(x - 2, y - 2, w * 0.55, 1.6, P.C);
      if (frame % 2) { p.ellipse(x - 2 - w * 0.75, y - 2, 2.6, 2, P.W); p.ellipse(x - 2 + w * 0.75, y - 2, 2.6, 2, P.W); }
      return;
    }
    const wag = [0, 2, 0, -2][frame % 4];
    p.line(x, y, x - 11, y - 6 + wag, 4.4, P.O); p.circle(x - 12, y - 7 + wag, 2.6, P.W);
    p.line(x, y + 1, x - 10, y + 4 - wag, 4.2, P.O); p.circle(x - 11, y + 5 - wag, 2.6, P.W);
    p.line(x - 2, y + 1, x - 8, y - 2 + wag * 0.6, 1.4, P.N);
  }
  function armT(p, sx, sy, ex, ey) { p.line(sx, sy, ex, ey, 2.4, P.O); p.circle(ex, ey, 1.8, P.G); glove(p, ex + (ex - sx) * 0.18, ey + (ey - sy) * 0.18, 2.5); }
  function legT(p, hx, hy, ax, ay, c) { p.line(hx, hy, ax, ay, 2.6, c || P.O); p.ellipse(ax, ay, 1.8, 1.2, P.W); }
  function shoeT(p, x, y, dir, lift) { lift = lift || 0; p.ellipse(x, y - lift, 4.2, 2.3, P.R); p.ellipse(x + 1.5 * dir, y - 0.5 - lift, 2.2, 1.6, P.W); p.ellipse(x, y + 0.9 - lift, 4, 1.1, P.M); }

  function tailsPose(pose) {
    const p = new Pix(48, 48);
    const f = pose.frame || 0, kind = pose.kind;
    const HX = 26 + (pose.headDx || 0), HY = 22 + (pose.headDy || 0);
    const TX = 24, TY = 35;
    let legs, arms, shoes, tailFrame = f;
    const ph = (f % 6) / 6 * Math.PI * 2;
    switch (kind) {
      case 'walk': {
        const s = Math.sin(ph), c = Math.cos(ph);
        const nA = 23 + 6 * s, nL = Math.max(0, 3 * c), fA = 25 - 6 * s, fL = Math.max(0, -3 * c);
        legs = [[25, 38, fA, 41.5 - fL, P.N], [23, 38, nA, 41.5 - nL, P.O]];
        shoes = [[fA + 0.5, 43.2, 1, fL], [nA + 0.5, 43.2, 1, nL]];
        arms = [[21, 32, 17 - 4 * s, 38 - Math.abs(2 * s)]]; break; }
      case 'run': legs = []; shoes = []; arms = [[21, 32, 13, 34]]; break;
      case 'fly': legs = [[25, 38, 28, 43, P.N], [23, 38, 21, 43, P.O]]; shoes = [[29, 44.5, 1, 0], [20, 44.5, 1, 0]]; arms = [[21, 32, 14, 36], [27, 32, 34, 36]]; break;
      case 'spring': legs = [[25, 38, 25, 42, P.N], [23, 38, 22, 42, P.O]]; shoes = [[25.5, 44, 1, 0], [21.5, 44, 1, 0]]; arms = [[21, 31, 18, 22], [27, 31, 31, 22]]; break;
      case 'hurt': legs = [[25, 38, 31, 41, P.N], [23, 38, 16, 41, P.O]]; shoes = [[32, 43, 1, 0], [15, 43, 1, 0]]; arms = [[21, 32, 12, 26], [27, 32, 36, 26]]; break;
      case 'skid': legs = [[25, 38, 20, 42, P.N], [23, 38, 30, 42, P.O]]; shoes = [[19, 44, 1, 0], [31, 44, 1, 0]]; arms = [[20, 32, 14, 37]]; break;
      case 'push': legs = [[25, 38, 20 + (f % 2) * 6, 42, P.N], [23, 38, 27 - (f % 2) * 6, 42, P.O]]; shoes = [[20 + (f % 2) * 6, 44, 1, 0], [27 - (f % 2) * 6, 44, 1, 0]]; arms = [[26, 33, 35, 35]]; break;
      case 'crouch': legs = [[25, 40, 29, 42, P.N], [23, 40, 19, 42, P.O]]; shoes = [[30, 44, 1, 0], [18, 44, 1, 0]]; arms = [[21, 37, 16, 41]]; break;
      default: legs = [[26, 38, 27, 42, P.N], [23, 38, 22, 42, P.O]]; shoes = [[28.5, 43.5, 1, 0], [21.5, 43.5, 1, 0]]; arms = [[21, 32, 17, 38]];
    }
    tailPair(p, 19, 37, tailFrame, kind === 'fly');
    for (const l of legs) legT(p, l[0], l[1], l[2], l[3], l[4]);
    if (kind === 'run') {
      const a = (f % 4) * Math.PI / 4;
      for (let k = 0; k < 2; k++) { const aa = a + k * Math.PI / 2; p.line(24 + 5.5 * Math.cos(aa), 40 + 4.5 * Math.sin(aa), 24 - 5.5 * Math.cos(aa), 40 - 4.5 * Math.sin(aa), 2.4, k ? P.N : P.O); }
      const sa = a + Math.PI / 4;
      p.ellipse(24 + 6.5 * Math.cos(sa), 40.5 + 4 * Math.sin(sa), 3.6, 2, P.R); p.ellipse(24 - 6.5 * Math.cos(sa), 40.5 - 4 * Math.sin(sa), 3.6, 2, P.R);
      p.ellipse(24, 40.5, 2.2, 1.2, P.W);
    }
    for (const s of shoes) shoeT(p, s[0], s[1], s[2], s[3]);
    p.ball(TX, TY, 5, P.O, P.N); p.ellipse(TX + 1.5, TY + 0.5, 3, 3.4, P.C);
    for (const a of arms) armT(p, a[0], a[1], a[2], a[3]);
    tailsHead(p, HX, HY, pose.head || {});
    return p.outline(P.K);
  }
  function tailsBall(frame) {
    const p = new Pix(32, 32), c = 16, a = frame * Math.PI / 2;
    p.line(c, c, c - 13 * Math.cos(a * 0.5 + 0.4), c + 9 * Math.sin(a * 0.5 + 0.4), 4, P.O);
    p.circle(c - 13 * Math.cos(a * 0.5 + 0.4), c + 9 * Math.sin(a * 0.5 + 0.4), 2.4, P.W);
    p.ball(c, c, 12, P.O, P.N, P.C);
    const bx = c + 5 * Math.cos(a + 1.1), by = c + 5 * Math.sin(a + 1.1);
    p.ellipse(bx, by, 4.5, 3, P.C);
    const sx = c + 7.5 * Math.cos(a + 2.3), sy = c + 7.5 * Math.sin(a + 2.3);
    p.ellipse(sx, sy, 3.4, 2.2, P.R);
    for (let k = 0; k < 2; k++) { const q = a + k * Math.PI + 0.5; p.line(c + 9 * Math.cos(q), c + 9 * Math.sin(q), c + 9 * Math.cos(q + 0.9), c + 9 * Math.sin(q + 0.9), 1.3, P.C); }
    return p.outline(P.K);
  }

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
      case '1up': p.ball(cx, cy, 6.5, P.B, P.D, P.L); p.ellipse(cx + 2.5, cy - 0.5, 2.6, 3.4, P.W); p.ellipse(cx + 3.5, cy, 1, 1.8, P.K); p.ellipse(cx + 3, cy + 3.5, 3, 1.8, P.S); p.tri(cx - 5, cy - 2, cx - 3, cy + 2, cx - 11, cy, P.B); break;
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
  function eggmobile(flash) {
    const p = new Pix(64, 56);
    // cannon under the pod
    p.rect(27, 40, 12, 12, '#2040a0'); p.rect(29, 40, 4, 12, '#4068d0'); p.rect(25, 50, 16, 4, P.I); p.rect(25, 50, 16, 1, P.W);
    // pod
    p.ellipse(32, 30, 23, 13, '#8890a8'); p.ellipse(32, 26, 23, 10, '#c0c4d0'); p.ellipse(28, 22, 14, 5, '#e8eaf0');
    p.rect(9, 33, 46, 4, P.K); for (let x = 10; x < 54; x += 8) p.rect(x, 33, 4, 4, P.Y);
    p.ellipse(32, 38, 20, 6, '#c82020'); p.ellipse(32, 36, 18, 3, '#e84040');
    // doctor
    p.ellipse(34, 20, 8, 5, '#c02020');
    p.circle(34, 13, 6.5, P.S); p.ellipse(34, 9.5, 6.5, 3, '#f0c080');
    p.tri(33, 15, 22, 16, 31, 20, P.F); p.tri(35, 15, 46, 16, 37, 20, P.F);
    p.ellipse(31, 11.5, 2.4, 1.6, '#4060ff'); p.ellipse(37, 11.5, 2.4, 1.6, '#4060ff'); p.line(29, 11.5, 39, 11.5, 1, P.K);
    p.circle(34, 14.5, 1.6, '#e89060');
    // canopy glass
    for (let y = 2; y < 26; y++) for (let x = 20; x < 48; x++) { const dx = (x - 34) / 14, dy = (y - 15) / 12; if (dx * dx + dy * dy <= 1 && dx * dx + dy * dy > 0.82) p.set(x, y, '#a0e0ff'); }
    p.line(24, 8, 28, 5, 1.2, P.W);
    const out = p.outline(P.K);
    if (flash) out.tint(() => P.W);
    return out;
  }
  function freezeShot(frame) {
    const p = new Pix(12, 12);
    p.poly([[6, 0], [12, 6], [6, 12], [0, 6]], frame % 2 ? P.I : P.W); p.poly([[6, 3], [9, 6], [6, 9], [3, 6]], frame % 2 ? P.W : P.I);
    return p.outline(P.J);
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
  function snowboard() {
    const p = new Pix(40, 10);
    p.poly([[2, 5], [34, 5], [39, 1], [38, 7], [4, 8], [1, 7]], P.Y); p.line(5, 6, 34, 6, 1, P.Z); p.line(3, 7.5, 37, 7.5, 1, P.K);
    return p.outline(P.K);
  }
  function lifeIcon(kind) {
    const p = new Pix(18, 18);
    if (kind === 'tails') { tailsHead(p, 9, 10, { pupilDx: 0 }); }
    else { sonicHead(p, 9, 9, {}); }
    const out = new Pix(18, 18); out.blit(p, 0, 0); return out.outline(P.K);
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
  G.buildSprites = function () {
    // Sonic
    add('sonic_idle', sonicPose({ kind: 'idle' }), 24, 25);
    add('sonic_idle_blink', sonicPose({ kind: 'idle', head: { eyesClosed: true } }), 24, 25);
    add('sonic_lookup', sonicPose({ kind: 'lookup', headDy: -2, head: { pupilDy: -2 } }), 24, 25);
    add('sonic_crouch', sonicPose({ kind: 'crouch', headDy: 7, headDx: 1, torsoDy: 4, head: { pupilDy: 1 } }), 24, 25);
    for (let f = 0; f < 6; f++) add('sonic_walk' + f, sonicPose({ kind: 'walk', frame: f, headDy: (f === 1 || f === 4) ? -1 : 0, headDx: 1, head: { quills: (f % 3) - 1 } }), 24, 25);
    for (let f = 0; f < 4; f++) add('sonic_run' + f, sonicPose({ kind: 'run', frame: f, headDx: 4, headDy: -1, torsoDx: 2, head: { quills: (f % 2) * 2 - 1 } }), 24, 25);
    for (let f = 0; f < 4; f++) add('sonic_roll' + f, sonicBall(f), 16, 16);
    add('sonic_skid', sonicPose({ kind: 'skid', headDx: -2, head: { pupilDx: -1 } }), 24, 25);
    for (let f = 0; f < 2; f++) add('sonic_push' + f, sonicPose({ kind: 'push', frame: f, headDx: 2, headDy: 1 }), 24, 25);
    add('sonic_spring', sonicPose({ kind: 'spring', headDy: -2, head: { pupilDy: -1 } }), 24, 25);
    add('sonic_hurt', sonicPose({ kind: 'hurt', headDx: -2, head: { eyesClosed: true, mouthOpen: true } }), 24, 25);
    add('sonic_dead', sonicPose({ kind: 'death' }), 24, 25);
    add('sonic_board', sonicPose({ kind: 'board', headDx: 2, headDy: 1 }), 24, 25);
    // Tails
    add('tails_idle', tailsPose({ kind: 'idle' }), 24, 29);
    add('tails_idle_blink', tailsPose({ kind: 'idle', head: { eyesClosed: true } }), 24, 29);
    for (let f = 0; f < 4; f++) add('tails_idle_wag' + f, tailsPose({ kind: 'idle', frame: f }), 24, 29);
    add('tails_lookup', tailsPose({ kind: 'lookup', headDy: -2, head: { pupilDy: -2 } }), 24, 29);
    add('tails_crouch', tailsPose({ kind: 'crouch', headDy: 6, torsoDy: 3, head: { pupilDy: 1 } }), 24, 29);
    for (let f = 0; f < 6; f++) add('tails_walk' + f, tailsPose({ kind: 'walk', frame: f, headDy: (f === 1 || f === 4) ? -1 : 0, headDx: 1 }), 24, 29);
    for (let f = 0; f < 4; f++) add('tails_run' + f, tailsPose({ kind: 'run', frame: f, headDx: 3, headDy: -1 }), 24, 29);
    for (let f = 0; f < 4; f++) add('tails_roll' + f, tailsBall(f), 16, 16);
    for (let f = 0; f < 4; f++) add('tails_fly' + f, tailsPose({ kind: 'fly', frame: f, headDy: -1 }), 24, 29);
    add('tails_skid', tailsPose({ kind: 'skid', headDx: -2 }), 24, 29);
    for (let f = 0; f < 2; f++) add('tails_push' + f, tailsPose({ kind: 'push', frame: f, headDx: 2, headDy: 1 }), 24, 29);
    add('tails_spring', tailsPose({ kind: 'spring', headDy: -2 }), 24, 29);
    add('tails_hurt', tailsPose({ kind: 'hurt', headDx: -2, head: { eyesClosed: true, mouthOpen: true } }), 24, 29);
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
    add('eggmobile', eggmobile(false), 32, 28); add('eggmobile_flash', eggmobile(true), 32, 28);
    for (let f = 0; f < 2; f++) add('freezeshot' + f, freezeShot(f), 6, 6);
    add('capsule', capsule(false), 32, 64); add('capsule_open', capsule(true), 32, 64);
    for (let f = 0; f < 2; f++) add('animal' + f, animal(f), 8, 16);
    for (let f = 0; f < 4; f++) add('explosion' + f, explosion(f), 20, 20);
    for (let f = 0; f < 2; f++) add('shield' + f, shieldBubble(f), 24, 24);
    add('snowboard', snowboard(), 20, 5);
    add('life_sonic', lifeIcon('sonic'), 0, 0); add('life_tails', lifeIcon('tails'), 0, 0);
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
