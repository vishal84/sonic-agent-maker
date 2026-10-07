// render.js — 320x224 Genesis-style renderer: parallax ice backdrop, textured terrain, loops with
// the classic "pass behind" half, sprites, HUD, title card, results, debug overlay.
(function (G) {
  'use strict';
  const W = 320, H = 224, TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ------------------------------------------------------------- textures ----
  function tile(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn(x, w, h); return c; }
  function speckle(x, w, h, n, col, seed, sz) {
    x.fillStyle = col;
    for (let i = 0; i < n; i++) { const px = Math.floor(G.hash(seed, i) * w), py = Math.floor(G.hash(i, seed + 7) * h); x.fillRect(px, py, sz || 1, sz || 1); }
  }
  function iceTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#5c8cf0'; x.fillRect(0, 0, w, h);
      // crystalline blocks
      for (let by = 0; by < h; by += 16) for (let bx = 0; bx < w; bx += 32) {
        const ox = (by / 16) % 2 ? 16 : 0, k = G.hash(bx + ox, by);
        x.fillStyle = k < 0.5 ? '#6898f4' : '#5484ec'; x.fillRect(bx + ox, by, 31, 15);
        x.fillStyle = '#88b4ff'; x.fillRect(bx + ox, by, 31, 1); x.fillRect(bx + ox, by, 1, 15);
        x.fillStyle = '#3c64c8'; x.fillRect(bx + ox, by + 15, 32, 1); x.fillRect(bx + ox + 31, by, 1, 16);
        if (k > 0.6) { x.fillStyle = '#a8d4ff'; x.fillRect(bx + ox + 4, by + 3, 6, 1); x.fillRect(bx + ox + 6, by + 5, 3, 1); }
      }
      speckle(x, w, h, 24, '#c8e8ff', 3, 1);
    });
  }
  function snowTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#e4f0ff'; x.fillRect(0, 0, w, h);
      speckle(x, w, h, 60, '#cfe0f8', 11, 2); speckle(x, w, h, 40, '#ffffff', 5, 1); speckle(x, w, h, 14, '#b8cff0', 9, 1);
    });
  }
  function rockTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#24306c'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 10; i++) {
        const px = Math.floor(G.hash(i, 21) * w), py = Math.floor(G.hash(i, 33) * h), pw = 8 + Math.floor(G.hash(i, 2) * 20), ph = 6 + Math.floor(G.hash(i, 3) * 12);
        x.fillStyle = i % 2 ? '#2a3a7c' : '#1e2a60'; x.fillRect(px, py, pw, ph);
        x.fillStyle = '#34488c'; x.fillRect(px, py, pw, 1);
      }
      speckle(x, w, h, 16, '#4c68b0', 17, 1); speckle(x, w, h, 6, '#9cc8ff', 19, 1);
    });
  }
  function caveTile() {
    return tile(256, 256, (x, w, h) => {
      x.fillStyle = '#16204e'; x.fillRect(0, 0, w, h);
      // tall ice pillars
      for (let i = 0; i < 6; i++) {
        const px = 10 + i * 42 + Math.floor(G.hash(i, 1) * 10), pw = 10 + Math.floor(G.hash(i, 2) * 12);
        x.fillStyle = '#1d2c66'; x.fillRect(px, 0, pw, h);
        x.fillStyle = '#28408a'; x.fillRect(px + 2, 0, 2, h);
        x.fillStyle = '#121a40'; x.fillRect(px + pw - 2, 0, 2, h);
        for (let y = 20; y < h; y += 48 + (i % 3) * 8) { x.fillStyle = '#34549c'; x.fillRect(px + 3, y, pw - 6, 2); }
      }
      // hanging crystals and strata
      for (let i = 0; i < 12; i++) {
        const px = Math.floor(G.hash(i, 5) * w), py = Math.floor(G.hash(i, 6) * h), s = 4 + Math.floor(G.hash(i, 7) * 6);
        x.fillStyle = '#3458a8'; x.beginPath(); x.moveTo(px - s / 2, py); x.lineTo(px + s / 2, py); x.lineTo(px, py + s * 2); x.closePath(); x.fill();
        x.fillStyle = '#5a84d8'; x.fillRect(px - 1, py, 1, s);
      }
      speckle(x, w, h, 50, '#243a80', 23, 2);
    });
  }
  function mountainTile() {
    return tile(512, 160, (x, w, h) => {
      const ridge = (base, amp, col, cap, seed) => {
        x.fillStyle = col; x.beginPath(); x.moveTo(0, h);
        const pts = [];
        for (let i = 0; i <= 16; i++) { const px = i * 32, k = G.hash(i % 16, seed); const py = base - amp * (0.3 + 0.7 * k) * (i % 2 ? 1 : 0.55); pts.push([px, py]); }
        for (const p of pts) x.lineTo(p[0], p[1]);
        x.lineTo(w, h); x.closePath(); x.fill();
        x.strokeStyle = cap; x.lineWidth = 2; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (const p of pts) x.lineTo(p[0], p[1]); x.stroke();
      };
      ridge(130, 90, '#6c88d8', '#dde8ff', 1);
      ridge(150, 70, '#4e68c0', '#c0d4ff', 2);
    });
  }
  function cliffTile() {
    return tile(384, 200, (x, w, h) => {
      for (let i = 0; i < 7; i++) {
        const px = i * 56 + Math.floor(G.hash(i, 41) * 16), pw = 24 + Math.floor(G.hash(i, 42) * 24), ph = 60 + Math.floor(G.hash(i, 43) * 120);
        x.fillStyle = '#3a52a8'; x.fillRect(px, h - ph, pw, ph);
        x.fillStyle = '#4e6cc8'; x.fillRect(px, h - ph, 3, ph);
        x.fillStyle = '#c8dcff'; x.fillRect(px - 2, h - ph - 3, pw + 4, 4);
        x.fillStyle = '#2c4090'; x.fillRect(px + pw - 4, h - ph, 4, ph);
      }
    });
  }

  // ---------------------------------------------------- terrain decorations --
  // An axis-aligned edge is hidden when another polygon has a collinear edge overlapping it
  // (adjacent terrain pieces), so no seam lines are drawn inside solid ground.
  function edgeHidden(level, p, a, b) {
    const vert = a[0] === b[0], horz = a[1] === b[1];
    if (!vert && !horz) return false;
    for (const q of level.polys) {
      if (q === p || !q.render) continue;
      const pts = q.pts;
      for (let i = 0; i < pts.length; i++) {
        const c = pts[i], d = pts[(i + 1) % pts.length];
        if (vert && c[0] === a[0] && d[0] === a[0]) {
          const lo = Math.max(Math.min(a[1], b[1]), Math.min(c[1], d[1])), hi = Math.min(Math.max(a[1], b[1]), Math.max(c[1], d[1]));
          if (hi - lo > 0.5 * Math.abs(b[1] - a[1])) return true;
        } else if (horz && c[1] === a[1] && d[1] === a[1]) {
          const lo = Math.max(Math.min(a[0], b[0]), Math.min(c[0], d[0])), hi = Math.min(Math.max(a[0], b[0]), Math.max(c[0], d[0]));
          if (hi - lo > 0.5 * Math.abs(b[0] - a[0])) return true;
        }
      }
    }
    return false;
  }
  const EDGE_COL = { snow: '#a8c0e8', rock: '#101838', ice: '#2848a8' };
  function buildDeco(level) {
    const caps = [], teeth = [], frost = [], crystals = [], edges = [];
    for (const p of level.polys) {
      if (!p.render) continue;
      const pts = p.pts, n = pts.length;
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
        if (len < 2) continue;
        if (!edgeHidden(level, p, a, b)) edges.push({ a, b, col: EDGE_COL[p.kind] || EDGE_COL.ice, bbox: bb([a, b]) });
        if (p.deco === false) continue;
        const tx = dx / len, ty = dy / len, nx = ty, ny = -tx; // open-side normal
        if (ny < -0.6) {
          const th = p.kind === 'snow' ? 6 : 4;
          caps.push({ pts: [a, b, [b[0] - nx * th, b[1] - ny * th], [a[0] - nx * th, a[1] - ny * th]], col: p.kind === 'snow' ? '#ffffff' : '#dcecff', col2: p.kind === 'snow' ? '#e8f4ff' : '#9cc4ff', bbox: bb([a, b]) });
        } else if (ny > 0.6 && p.kind !== 'snow') {
          frost.push({ pts: [a, b, [b[0] - nx * 3, b[1] - ny * 3], [a[0] - nx * 3, a[1] - ny * 3]], bbox: bb([a, b]) });
          let d = 10 + G.hash(a[0], a[1]) * 10;
          while (d < len - 6) {
            const k = G.hash(Math.round(a[0] + d), Math.round(a[1]));
            const px = a[0] + tx * d, py = a[1] + ty * d, hgt = 8 + k * 16, wd = 3 + k * 4;
            teeth.push({ pts: [[px - tx * wd, py - ty * wd], [px + tx * wd, py + ty * wd], [px + nx * hgt, py + ny * hgt]], bbox: { x1: px - wd, y1: Math.min(py, py + ny * hgt), x2: px + wd, y2: Math.max(py, py + ny * hgt) } });
            d += 18 + k * 22;
          }
        }
      }
    }
    for (const c of level.decor) {
      if (c.type !== 'crystal') continue;
      const s = c.size || 12, k = G.hash(c.x, c.y);
      const tris = [];
      const spire = (ox, hgt, wd, col, col2) => tris.push({ pts: [[c.x + ox - wd, c.y], [c.x + ox + wd, c.y], [c.x + ox + wd * 0.2, c.y - hgt]], col, col2 });
      spire(-s * 0.6, s * 0.9, s * 0.3, '#78b8ff', '#c8ecff');
      spire(s * 0.5, s * 0.7, s * 0.25, '#58a0f8', '#b0e0ff');
      spire(k * 2 - 1, s * 1.4, s * 0.38, '#90ccff', '#e8f8ff');
      crystals.push({ tris, bbox: { x1: c.x - s, y1: c.y - s * 1.5, x2: c.x + s, y2: c.y } });
    }
    return { caps, teeth, frost, crystals, edges };
  }
  function bb(pts) { let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity; for (const p of pts) { x1 = Math.min(x1, p[0]); y1 = Math.min(y1, p[1]); x2 = Math.max(x2, p[0]); y2 = Math.max(y2, p[1]); } return { x1, y1, x2, y2 }; }
  const inView = (b, x1, y1, x2, y2) => !(b.x2 < x1 || b.x1 > x2 || b.y2 < y1 || b.y1 > y2);
  function path(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }

  // -------------------------------------------------------------- renderer ----
  class Renderer {
    constructor(game, canvas) {
      this.game = game; this.canvas = canvas;
      this.buf = document.createElement('canvas'); this.buf.width = W; this.buf.height = H;
      this.ctx = this.buf.getContext('2d'); this.ctx.imageSmoothingEnabled = false;
      this.octx = canvas.getContext('2d');
      const c = this.ctx;
      this.pat = { ice: c.createPattern(iceTile(), 'repeat'), snow: c.createPattern(snowTile(), 'repeat'), rock: c.createPattern(rockTile(), 'repeat') };
      this.caveTile = caveTile(); this.mountains = mountainTile(); this.cliffs = cliffTile();
      this.deco = buildDeco(game.level);
      this.stars = []; for (let i = 0; i < 60; i++) this.stars.push([G.hash(i, 1) * 640, G.hash(i, 2) * 140, G.hash(i, 3)]);
      this.flakes = []; for (let i = 0; i < 70; i++) this.flakes.push({ x: Math.random() * W, y: Math.random() * H, v: 0.4 + Math.random() * 0.9, d: Math.random() * TAU, s: Math.random() < 0.3 ? 2 : 1 });
      this.scale = 1; this.resize();
      window.addEventListener('resize', () => this.resize());
    }
    resize() {
      // G.FIXED_SCALE: embed hosts (iframes whose height is derived from content) set this to
      // avoid the innerHeight feedback loop; CSS then handles any down-scaling.
      const s = G.FIXED_SCALE || Math.max(1, Math.floor(Math.min(window.innerWidth / W, window.innerHeight / H)));
      this.scale = s; this.canvas.width = W * s; this.canvas.height = H * s;
      if (!G.FIXED_SCALE) { this.canvas.style.width = (W * s) + 'px'; this.canvas.style.height = (H * s) + 'px'; }
      this.octx.imageSmoothingEnabled = false;
    }

    render() {
      const g = this.game, ctx = this.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (g.state === 'title') { this.drawTitle(ctx); }
      else {
        this.drawBackground(ctx);
        this.drawWorld(ctx);
        g.camDX = g.cam.x - (this.prevCamX === undefined ? g.cam.x : this.prevCamX); this.prevCamX = g.cam.x;
        this.drawSnow(ctx, Math.round(1580 - g.cam.x));
        this.drawHUD(ctx);
        if (g.titleCardT > 0) this.drawTitleCard(ctx, g.titleCardT);
        if (g.state === 'results') this.drawResults(ctx);
        if (g.state === 'gameover') this.drawCenter(ctx, ['GAME OVER'], '#f8f8f8');
        if (g.state === 'end') this.drawCenter(ctx, ['ICE CAP ZONE CLEARED', '', 'SCORE ' + g.score, '', 'PRESS ENTER'], '#f8d840');
        if (g.paused) this.drawCenter(ctx, ['PAUSE'], '#f8f8f8');
        if (g.debug) this.drawDebug(ctx);
      }
      this.octx.imageSmoothingEnabled = false;
      this.octx.drawImage(this.buf, 0, 0, W * this.scale, H * this.scale);
    }

    // ------------------------------------------------------------ background --
    drawBackground(ctx) {
      const g = this.game, cam = g.cam, f = g.frame;
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0c1448'); grad.addColorStop(0.5, '#2a3c98'); grad.addColorStop(1, '#6e8ce0');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      const caveX = Math.round(1580 - cam.x);          // cave begins here (world-locked)
      if (caveX > 0) {
        // stars
        ctx.fillStyle = '#e8f0ff';
        for (const s of this.stars) { const sx = ((s[0] - cam.x * 0.05) % 640 + 640) % 640 - 160, sy = s[1] - cam.y * 0.05; if (sx >= 0 && sx < W && sy >= 0 && sy < H && ((f >> 4) + Math.floor(s[2] * 7)) % 7 !== 0) ctx.fillRect(sx, sy, 1, 1); }
        // aurora
        ctx.save(); ctx.globalAlpha = 0.18; ctx.lineWidth = 10; ctx.lineCap = 'round';
        const cols = ['#40ff90', '#40d0ff', '#c060ff'];
        for (let k = 0; k < 3; k++) {
          ctx.strokeStyle = cols[k]; ctx.beginPath();
          for (let x = -10; x <= W + 10; x += 16) { const y = 30 + k * 14 - cam.y * 0.08 + Math.sin((x + cam.x * 0.2) * 0.02 + f * 0.01 + k) * 10 + Math.sin(x * 0.05 - f * 0.02) * 4; if (x === -10) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
          ctx.stroke();
        }
        ctx.restore();
        // mountains & cliffs (horizontally tiled parallax layers)
        const my = 120 - (cam.y - 200) * 0.05;
        this.tileLayer(ctx, this.mountains, cam.x * 0.1, my, caveX);
        ctx.fillStyle = '#4e68c0'; if (my + 160 < H) ctx.fillRect(0, Math.round(my + 160), Math.min(W, caveX), H);   // distant plain
        this.tileLayer(ctx, this.cliffs, cam.x * 0.3, 170 - (cam.y - 200) * 0.15, caveX);
      }
      if (caveX < W) {
        // cave backdrop, parallax 0.5 in both axes, tiled
        const t = this.caveTile, ox = ((-cam.x * 0.5) % t.width + t.width) % t.width - t.width, oy = ((-cam.y * 0.5) % t.height + t.height) % t.height - t.height;
        ctx.save(); ctx.beginPath(); ctx.rect(Math.max(0, caveX), 0, W, H); ctx.clip();
        for (let x = ox; x < W; x += t.width) for (let y = oy; y < H; y += t.height) ctx.drawImage(t, Math.round(x), Math.round(y));
        // a darker gradient toward the floor adds depth
        const cg = ctx.createLinearGradient(0, 0, 0, H); cg.addColorStop(0, 'rgba(10,14,40,0)'); cg.addColorStop(1, 'rgba(10,14,40,0.45)');
        ctx.fillStyle = cg; ctx.fillRect(0, 0, W, H);
        ctx.restore();
        // entrance shadow
        if (caveX > -40) { const sg = ctx.createLinearGradient(caveX - 40, 0, caveX + 24, 0); sg.addColorStop(0, 'rgba(12,20,72,0)'); sg.addColorStop(1, 'rgba(12,20,72,0.6)'); ctx.fillStyle = sg; ctx.fillRect(caveX - 40, 0, 64, H); }
      }
    }
    tileLayer(ctx, img, scrollX, y, maxX) {
      const w = img.width; const ox = ((-scrollX) % w + w) % w - w;
      y = Math.round(y);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, Math.min(W, maxX), H); ctx.clip();
      for (let x = ox; x < W; x += w) ctx.drawImage(img, Math.round(x), y);
      ctx.restore();
    }

    // ----------------------------------------------------------------- world --
    drawWorld(ctx) {
      const g = this.game, cam = g.cam, L = g.level;
      const vx1 = cam.x - 32, vy1 = cam.y - 32, vx2 = cam.x + W + 32, vy2 = cam.y + H + 32;
      ctx.save(); ctx.translate(-cam.x, -cam.y);
      // terrain polygons
      for (const p of L.polys) {
        if (!p.render || !inView(p.bbox, vx1, vy1, vx2, vy2)) continue;
        path(ctx, p.pts); ctx.fillStyle = this.pat[p.kind] || this.pat.ice; ctx.fill();
      }
      ctx.lineWidth = 1;
      for (const e of this.deco.edges) if (inView(e.bbox, vx1, vy1, vx2, vy2)) { ctx.strokeStyle = e.col; ctx.beginPath(); ctx.moveTo(e.a[0], e.a[1]); ctx.lineTo(e.b[0], e.b[1]); ctx.stroke(); }
      // loops (annulus band + outlines); the half in front of the player is drawn later
      for (const lp of L.loops) {
        if (lp.cx + lp.R < vx1 || lp.cx - lp.R > vx2) continue;
        this.drawLoopBand(ctx, lp, 0);
      }
      // decorations
      const D = this.deco;
      for (const c of D.frost) if (inView(c.bbox, vx1, vy1, vx2, vy2)) { path(ctx, c.pts); ctx.fillStyle = '#b8dcff'; ctx.fill(); }
      for (const t of D.teeth) if (inView(t.bbox, vx1, vy1, vx2, vy2)) { path(ctx, t.pts); ctx.fillStyle = '#a0e0ff'; ctx.fill(); ctx.strokeStyle = '#3c78d8'; ctx.stroke(); }
      for (const c of D.caps) if (inView(c.bbox, vx1, vy1, vx2, vy2)) { path(ctx, c.pts); ctx.fillStyle = c.col; ctx.fill(); ctx.strokeStyle = c.col2; ctx.beginPath(); ctx.moveTo(c.pts[3][0], c.pts[3][1]); ctx.lineTo(c.pts[2][0], c.pts[2][1]); ctx.stroke(); }
      for (const c of D.crystals) if (inView(c.bbox, vx1, vy1, vx2, vy2)) for (const t of c.tris) { path(ctx, t.pts); ctx.fillStyle = t.col; ctx.fill(); ctx.strokeStyle = t.col2; ctx.stroke(); }
      // objects (sorted by z, back to front)
      const objs = g.objs.filter((o) => !o.dead && o.x > vx1 - 64 && o.x < vx2 + 64 && (o.y === undefined || (o.y > vy1 - 300 && o.y < vy2 + 300)));
      objs.sort((a, b) => a.z - b.z);
      for (const o of objs) if (o.z <= 0) o.draw(ctx);
      // players: Tails behind Sonic
      this.drawPlayer(ctx, g.tails); this.drawPlayer(ctx, g.sonic);
      for (const o of objs) if (o.z > 0) o.draw(ctx);
      // particles
      for (const q of g.particles) { ctx.fillStyle = q.col; ctx.fillRect(Math.round(q.x), Math.round(q.y), q.sz, q.sz); }
      // loop halves that should cover the player (opposite collision layer)
      for (const lp of L.loops) {
        if (lp.cx + lp.R < vx1 || lp.cx - lp.R > vx2) continue;
        this.drawLoopBand(ctx, lp, g.sonic.layer === 2 ? 1 : 2);
      }
      ctx.restore();
    }
    // which: 0 = whole band, 1 = right half (layer A geometry), 2 = left half (layer B geometry)
    drawLoopBand(ctx, lp, which) {
      const { cx, cy, r, R } = lp;
      ctx.save();
      if (which) { ctx.beginPath(); if (which === 1) ctx.rect(cx, cy - R - 2, R + 2, 2 * R + 4); else ctx.rect(cx - R - 2, cy - R - 2, R + 2, 2 * R + 4); ctx.clip(); }
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.arc(cx, cy, r, 0, TAU, true);
      ctx.fillStyle = this.pat.ice; ctx.fill();
      // inner running surface outline + frosty inner rim
      ctx.lineWidth = 1; ctx.strokeStyle = '#2848a8'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = '#dcecff'; ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, TAU); ctx.lineWidth = 3; ctx.stroke();
      // outer dome outline (upper half only; the lower half is buried in the floor)
      ctx.lineWidth = 1; ctx.strokeStyle = '#2848a8'; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, TAU); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R - 2, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      // spokes for depth
      ctx.strokeStyle = 'rgba(20,40,120,0.35)'; ctx.lineWidth = 2;
      for (let k = 0; k < 12; k++) { const a = k * TAU / 12; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4)); ctx.lineTo(cx + Math.cos(a) * (R - 4), cy + Math.sin(a) * (R - 4)); ctx.stroke(); }
      ctx.restore();
    }

    // --------------------------------------------------------------- players --
    spriteFor(p) {
      const k = p.kind, f = p.animFrame, g = this.game, sonic = k === 'sonic';
      if (p.flying) return 'tails_fly' + ((f >> 1) & 3);
      let name;
      switch (p.anim) {
        case 'idle': name = sonic ? ((f % 24) === 23 ? 'sonic_idle_blink' : 'sonic_idle') : ((f % 32) === 31 ? 'tails_idle_blink' : 'tails_idle_wag' + ((f >> 1) & 3)); break;
        case 'impatient': name = 'sonic_impatient' + (f % 2); break;
        case 'balance': name = 'sonic_balance' + (f % 2); break;
        case 'victory': name = 'sonic_victory' + (f % 2); break;
        case 'transform': name = 'sonic_transform' + Math.min(3, Math.floor((40 - p.transforming) / 10)); break;
        case 'lookup': name = k + '_lookup'; break;
        case 'crouch': name = k + '_crouch'; break;
        case 'walk': name = sonic ? 'sonic_walk' + (f % 8) : 'tails_walk' + (f % 6); break;
        case 'fall': name = sonic ? (Math.abs(p.xsp) > 0.5 ? 'sonic_walk' + (f % 8) : 'sonic_walk2') : (Math.abs(p.xsp) > 0.5 ? 'tails_walk' + (f % 6) : 'tails_walk1'); break;
        case 'run': name = k + '_run' + (f % 4); break;
        case 'roll': name = sonic ? 'sonic_roll' + (f % 5) : 'tails_roll' + (f % 4); break;
        case 'spindash': name = sonic ? 'sonic_spindash' + (f % 2) : 'tails_roll' + (f % 4); break;
        case 'skid': name = sonic ? 'sonic_skid' + (f % 2) : 'tails_skid'; break;
        case 'push': name = k + '_push' + ((f >> 1) % 2); break;
        case 'spring': name = sonic ? 'sonic_spring' + (f % 4) : 'tails_spring'; break;
        case 'hurt': name = k + '_hurt'; break;
        case 'dead': name = sonic ? 'sonic_dead' : 'tails_hurt'; break;
        case 'board': case 'boardjump': name = 'sonic_board'; break;
        default: name = k + '_idle';
      }
      // Super Sonic: raised-quill frames with the gold palette cycling every 4 frames
      if (p.super && sonic) { const n = 'super' + [0, 1, 2, 1][(g.frame >> 2) & 3] + '_' + name.slice(6); if (G.sprites[n]) return n; }
      return name;
    }
    drawPlayer(ctx, p) {
      const g = this.game;
      if (p.invuln > 0 && !p.hurt && !p.dead && (g.frame & 2)) return;
      const name = this.spriteFor(p);
      const flip = p.facing < 0;
      let angle = p.spriteAngle || 0;
      if (p.boarding && p.grounded) angle = p.angle; // the board hugs the slope smoothly
      const rot = angle ? (flip ? angle : -angle) : 0;
      if (p.dead) G.blit(ctx, name, p.x, p.y, { flip });
      else G.blit(ctx, name, p.x, p.y, { flip, angle: rot });
      // spindash dust
      if (p.spindash >= 0) { const dir = -p.facing; for (let i = 0; i < 3; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#c8e0ff'; ctx.fillRect(Math.round(p.x + dir * (10 + ((g.frame * 3 + i * 7) % 18))), Math.round(p.y + 12 - ((g.frame + i * 5) % 6)), 3, 3); } }
      if (p.shield) G.blit(ctx, 'shield' + ((g.frame >> 2) & 1), p.x, p.y, { alpha: 0.75 });
      if (p.speedShoes > 0 && Math.abs(p.gsp) > 6 && (g.frame & 1)) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(Math.round(p.x - p.facing * 20), Math.round(p.y - 8), 10, 16); }
    }

    // ------------------------------------------------------------------- HUD --
    drawHUD(ctx) {
      const g = this.game, Y = '#f8d840', Wt = '#f8f8f8', S = '#101030';
      const T = (t, x, y, c) => G.drawText(ctx, t, x, y, c, S);
      const R = (t, x, y, c) => G.drawText(ctx, t, x - G.textWidth(t), y, c, S);
      T('SCORE', 16, 8, Y); R(String(g.score), 136, 8, Wt);
      T('TIME', 16, 24, g.time >= 60 * 60 * 9 ? '#f04020' : Y); R(g.timeString(), 136, 24, Wt);
      const ringsCol = g.rings === 0 && (g.frame & 16) ? '#f04020' : Y;
      T('RINGS', 16, 40, ringsCol); R(String(g.rings), 136, 40, Wt);
      // lives
      G.blit(ctx, 'life_sonic', 16, H - 24);
      T('SONIC', 36, H - 22, Wt); R('X' + g.lives, 96, H - 22, Wt);
      if (g.sonic.speedShoes > 0) T('SPEED', W - 56, 8, '#80e0ff');
      if (g.sonic.super) T('SUPER', W - 56, g.sonic.speedShoes > 0 ? 24 : 8, (g.frame & 8) ? '#f8d840' : '#ffffff');
    }
    drawTitleCard(ctx, t) {
      // slide in during 150..130, hold, slide out 30..0
      const k = t > 130 ? (t - 130) / 20 : t < 30 ? (30 - t) / 30 : 0;
      const off = Math.round(k * k * 340);
      ctx.fillStyle = '#1838c0'; ctx.fillRect(W - 112 + off, 0, 112, H);
      ctx.fillStyle = '#f8f8f8'; ctx.fillRect(W - 116 + off, 0, 4, H);
      ctx.fillStyle = '#e02020'; ctx.fillRect(-off, 72, 176, 52);
      ctx.fillStyle = '#f8f8f8'; ctx.fillRect(-off, 70, 176, 2); ctx.fillRect(-off, 124, 176, 2);
      G.drawText(ctx, 'ICE CAP', 16 - off, 78, '#f8f8f8', '#101030', 2);
      G.drawText(ctx, 'ZONE', 104 - off, 102, '#f8d840', '#101030', 2);
      const bx = W - 56 + off;
      ctx.fillStyle = '#f8d840'; ctx.beginPath(); ctx.arc(bx, 118, 24, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e02020'; ctx.beginPath(); ctx.arc(bx, 118, 20, 0, TAU); ctx.fill();
      G.drawText(ctx, 'ACT', bx - 12, 104, '#f8f8f8', '#101030', 1);
      G.drawText(ctx, '3', bx - 8, 116, '#f8f8f8', '#101030', 2);
      G.drawText(ctx, 'SONIC &', bx - 28, 160, '#f8f8f8', '#101030', 1);
      G.drawText(ctx, 'TAILS', bx - 20, 172, '#f8f8f8', '#101030', 1);
    }
    drawResults(ctx) {
      const g = this.game, r = g.results; if (!r) return;
      const t = Math.min(1, g.stateT / 40), off = Math.round((1 - t) * (1 - t) * 320);
      ctx.fillStyle = 'rgba(16,24,80,0.6)'; ctx.fillRect(0, 40, W, 140);
      G.drawText(ctx, 'SONIC GOT', 60 + off, 50, '#f8d840', '#101030', 2);
      G.drawText(ctx, 'THROUGH', 76 - off, 70, '#f8d840', '#101030', 2);
      G.drawText(ctx, 'ACT 3', 116 + off, 90, '#f8f8f8', '#101030', 2);
      const row = (label, val, y) => { G.drawText(ctx, label, 60 - off, y, '#f8d840', '#101030'); G.drawText(ctx, String(val), 260 - G.textWidth(String(val)) + off, y, '#f8f8f8', '#101030'); };
      row('TIME BONUS', r.timeBonus, 120); row('RING BONUS', r.ringBonus, 136); row('TOTAL', r.total, 160);
      if (r.done && (g.frame & 32)) G.drawText(ctx, 'PRESS ENTER', 116, 200, '#f8f8f8', '#101030');
    }
    drawCenter(ctx, lines, col) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, W, H);
      lines.forEach((l, i) => G.drawText(ctx, l, (W - G.textWidth(l)) / 2, 90 + i * 12, col, '#101030'));
    }
    drawTitle(ctx) {
      const g = this.game, f = g.stateT;
      const grad = ctx.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, '#0c1448'); grad.addColorStop(1, '#4868c8');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      this.tileLayer(ctx, this.mountains, f * 0.2, 90, W);
      this.tileLayer(ctx, this.cliffs, f * 0.5, 120, W);
      ctx.fillStyle = '#e4f0ff'; ctx.fillRect(0, 168, W, H - 168);
      ctx.fillStyle = '#c0d4ff'; ctx.fillRect(0, 168, W, 2);
      // emblem
      ctx.fillStyle = '#1838c0'; ctx.fillRect(40, 30, 240, 70);
      ctx.fillStyle = '#f8f8f8'; ctx.fillRect(40, 28, 240, 2); ctx.fillRect(40, 100, 240, 2);
      G.drawText(ctx, 'SONIC 3', 76, 40, '#f8f8f8', '#101030', 3);
      G.drawText(ctx, 'ICE CAP ZONE  ACT 3', 84, 76, '#f8d840', '#101030', 1);
      G.blit(ctx, 'sonic_idle', 120, 160, {}); G.blit(ctx, 'tails_idle_wag' + ((f >> 3) & 3), 180, 160, { flip: true });
      G.blit(ctx, 'ring' + ((f >> 3) & 3), 150, 140);
      if (f & 32) G.drawText(ctx, 'PRESS ENTER', 116, 190, '#1838c0', '#c0d4ff');
      G.drawText(ctx, 'ARROWS MOVE  Z/X/SPACE JUMP  DOWN+JUMP SPINDASH', 8, 206, '#2848a8');
      G.drawText(ctx, 'ENTER PAUSE  R RESTART  M MUTE  ` DEBUG', 36, 214, '#2848a8');
      // snow
      this.drawSnow(ctx, W);
    }
    drawSnow(ctx, maxX) {
      const g = this.game;
      for (const fl of this.flakes) {
        fl.y += fl.v; fl.d += 0.03; fl.x += Math.sin(fl.d) * 0.4 - (g.camDX || 0) * 0.3;
        if (fl.y > H) { fl.y = -2; fl.x = Math.random() * W; }
        if (fl.x < 0) fl.x += W; if (fl.x > W) fl.x -= W;
        if (fl.x < maxX) { ctx.fillStyle = fl.s === 2 ? '#ffffff' : '#d8e8ff'; ctx.fillRect(Math.round(fl.x), Math.round(fl.y), fl.s, fl.s); }
      }
    }
    drawDebug(ctx) {
      const g = this.game, cam = g.cam, L = g.level;
      ctx.save(); ctx.translate(-cam.x, -cam.y); ctx.lineWidth = 1;
      const cols = ['#ffffff', '#40ff40', '#ff4040'];
      for (const s of L.segs) {
        if (Math.max(s.x1, s.x2) < cam.x - 8 || Math.min(s.x1, s.x2) > cam.x + W + 8) continue;
        ctx.strokeStyle = cols[s.layer] || '#ff00ff'; ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
      }
      ctx.strokeStyle = '#00ffff';
      for (const d of L.dyn) if (d.active) ctx.strokeRect(d.x, d.y, d.w, d.platform ? 1 : d.h);
      for (const p of g.players) { ctx.strokeStyle = p.layer === 1 ? '#40ff40' : '#ff4040'; ctx.strokeRect(p.x - p.wr, p.y - p.hr, p.wr * 2, p.hr * 2); }
      for (const sw of L.swappers) { ctx.strokeStyle = '#ffff00'; if (sw.x !== undefined) { ctx.beginPath(); ctx.moveTo(sw.x, sw.y1); ctx.lineTo(sw.x, sw.y2); ctx.stroke(); } }
      ctx.restore();
      const s = g.sonic;
      G.drawText(ctx, `X${s.x.toFixed(0)} Y${s.y.toFixed(0)} G${s.gsp.toFixed(2)} A${Math.round(s.angle * 180 / Math.PI)} L${s.layer} ${s.anim}`, 8, 56, '#00ffff', '#000');
      G.drawText(ctx, `OBJ${g.objs.length} F${g.frame} T${g.tails.layer}${g.tails.flying ? ' FLY' : ''}`, 8, 66, '#00ffff', '#000');
    }
  }
  G.Renderer = Renderer;
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
