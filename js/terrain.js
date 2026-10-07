// terrain.js — segment-based solid geometry, spatial hash, raycasts, loops & path swappers.
// Conventions (screen coords, y down):
//  * Solid polygons are listed CLOCKWISE on screen; walking along an edge, the solid is on the
//    right-hand side and the open side is on the left.  Holes (loops) are counter-clockwise.
//  * Segment tangent (tx,ty) is the direction of positive ground speed; open-side normal is
//    (ty,-tx).  Ground angle = atan2(-dy,dx): 0 = flat floor, 90deg = right wall (running up),
//    180deg = ceiling (running left), 270deg = left wall (running down).
//  * layer: 0 = solid on both collision layers, 1 = layer A only, 2 = layer B only.
(function (G) {
  'use strict';
  const CELL = 128;
  const TAU = Math.PI * 2;

  class Segment {
    constructor(x1, y1, x2, y2, layer, opts, obj) {
      this.set(x1, y1, x2, y2);
      this.layer = layer | 0;
      this.platform = !!(opts && opts.platform);
      this.polyId = (opts && opts.polyId !== undefined) ? opts.polyId : -1;
      this.obj = obj || null;
      this._stamp = 0;
    }
    set(x1, y1, x2, y2) {
      this.x1 = x1; this.y1 = y1; this.x2 = x2; this.y2 = y2;
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      this.len = len; this.tx = dx / len; this.ty = dy / len;
      this.nx = this.ty; this.ny = -this.tx;
      let a = Math.atan2(-dy, dx);
      if (a < 0) a += TAU;
      if (a >= TAU) a -= TAU;
      this.angle = a;
    }
  }

  // A movable solid box registered with the level (monitors, ice blocks, platforms...).
  class DynSolid {
    constructor(obj, opts) {
      this.obj = obj; this.active = true;
      this.platform = !!(opts && opts.platform);
      this.segs = this.platform
        ? [new Segment(0, 0, 1, 0, 0, { platform: true }, obj)]
        : [0, 1, 2, 3].map(() => new Segment(0, 0, 1, 0, 0, {}, obj));
      this.x = 0; this.y = 0; this.w = 1; this.h = 1;
    }
    set(x, y, w, h) {
      this.x = x; this.y = y; this.w = w; this.h = h;
      const s = this.segs;
      s[0].set(x, y, x + w, y);
      if (!this.platform) {
        s[1].set(x + w, y, x + w, y + h);
        s[2].set(x + w, y + h, x, y + h);
        s[3].set(x, y + h, x, y);
      }
    }
  }

  const key = (cx, cy) => (cx + 64) * 4096 + (cy + 64);

  class Level {
    constructor(opts) {
      this.width = opts.width; this.height = opts.height;
      this.polys = []; this.segs = []; this.grid = new Map();
      this.swappers = []; this.spawns = []; this.loops = []; this.decor = [];
      this.dyn = [];
      this.start = { x: 100, y: 100 };
      this.bounds = { x1: 0, y1: 0, x2: this.width, y2: this.height };
      this.name = opts.name || 'ZONE'; this.act = opts.act || 1;
      this._stamp = 1;
    }

    // ---- geometry authoring ------------------------------------------------
    poly(pts, opts) {
      opts = opts || {};
      const p = {
        id: this.polys.length, pts, kind: opts.kind || 'ice', layer: opts.layer || 0,
        collide: opts.collide !== false, platform: !!opts.platform, render: opts.render !== false,
        bbox: bboxOf(pts), deco: opts.deco !== false,
      };
      this.polys.push(p);
      if (p.collide) {
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          if (a[0] === b[0] && a[1] === b[1]) continue;
          const s = new Segment(a[0], a[1], b[0], b[1], p.layer, { platform: p.platform, polyId: p.id });
          if (p.platform && s.ny > -0.5) continue; // one-way: only top edges collide
          this.segs.push(s);
        }
      }
      return p;
    }
    // Ground: a top polyline (left->right); polygon is closed down to the level bottom.
    ground(top, opts) {
      const last = top[top.length - 1], first = top[0];
      const bottom = (opts && opts.bottom) || this.height + 64;
      return this.poly(top.concat([[last[0], bottom], [first[0], bottom]]), opts);
    }
    // Ceiling: a bottom polyline (left->right); polygon is closed up to topY.
    ceiling(bottom, topY, opts) {
      const pts = [[bottom[bottom.length - 1][0], topY]].concat(bottom.slice().reverse(), [[bottom[0][0], topY]]);
      return this.poly(pts, opts);
    }
    block(x, y, w, h, opts) { return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], opts); }
    slab(x, y, w, h, opts) { return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], Object.assign({ platform: true }, opts)); }

    // Classic loop: inner circle split into layer A (right half, run up) and layer B (left half,
    // run down).  Outer dome (band) is solid on both layers.  Three path swappers:
    // moving right -> layer A, moving left -> layer B (left of loop, top centre, right of loop).
    loop(cx, cy, r, opts) {
      opts = opts || {};
      const N = opts.segments || 48, band = opts.band || 28, R = r + band;
      let prev = null;
      for (let i = 0; i <= N; i++) {
        const phi = Math.PI / 2 - (i / N) * TAU;           // start at bottom, go CCW on screen
        const px = cx + r * Math.cos(phi), py = cy + r * Math.sin(phi);
        if (prev) {
          const mx = (prev[0] + px) / 2, my = (prev[1] + py) / 2;
          let layer = mx < cx ? 2 : 1;
          if (my < cy && Math.abs(mx - cx) < r * 0.1) layer = 0; // seam at the top: solid on both
          this.segs.push(new Segment(prev[0], prev[1], px, py, layer, { polyId: -2 }));
        }
        prev = [px, py];
      }
      prev = null;
      const M = N / 2;
      for (let i = 0; i <= M; i++) {                        // outer dome, left -> top -> right
        const phi = Math.PI + (i / M) * Math.PI;
        const px = cx + R * Math.cos(phi), py = cy + R * Math.sin(phi);
        if (prev) this.segs.push(new Segment(prev[0], prev[1], px, py, 0, { polyId: -2 }));
        prev = [px, py];
      }
      const sw = (x, y1, y2) => this.swappers.push({ x, y1, y2, right: 1, left: 2, loop: true });
      sw(cx, cy - R + 8, cy - 8);
      sw(cx - R - 24, cy - R - 64, cy + r + 32);
      sw(cx + R + 24, cy - R - 64, cy + r + 32);
      const L = { cx, cy, r, R, band };
      this.loops.push(L);
      return L;
    }
    swapper(s) { this.swappers.push(s); }
    spawn(type, x, y, props) { const o = Object.assign({ type, x, y }, props || {}); this.spawns.push(o); return o; }
    decorate(type, x, y, props) { this.decor.push(Object.assign({ type, x, y }, props || {})); }
    addDyn(obj, opts) { const d = new DynSolid(obj, opts); this.dyn.push(d); return d; }
    removeDyn(d) { const i = this.dyn.indexOf(d); if (i >= 0) this.dyn.splice(i, 1); }

    finalize() {
      this.grid.clear();
      for (const s of this.segs) this._insert(s);
    }
    _insert(s) {
      const x1 = Math.min(s.x1, s.x2), x2 = Math.max(s.x1, s.x2);
      const y1 = Math.min(s.y1, s.y2), y2 = Math.max(s.y1, s.y2);
      for (let cx = Math.floor(x1 / CELL); cx <= Math.floor(x2 / CELL); cx++) {
        for (let cy = Math.floor(y1 / CELL); cy <= Math.floor(y2 / CELL); cy++) {
          const k = key(cx, cy);
          let arr = this.grid.get(k);
          if (!arr) this.grid.set(k, arr = []);
          arr.push(s);
        }
      }
    }

    // ---- queries -------------------------------------------------------------
    // Cast a ray from (ox,oy) along unit direction (dx,dy) up to maxT.  Only surfaces whose
    // open side faces the ray are hit (one-sided), and only on the given collision layer.
    raycast(ox, oy, dx, dy, maxT, layer, opts) {
      const ex = ox + dx * maxT, ey = oy + dy * maxT;
      const bx1 = Math.min(ox, ex) - 1, bx2 = Math.max(ox, ex) + 1;
      const by1 = Math.min(oy, ey) - 1, by2 = Math.max(oy, ey) + 1;
      const stamp = ++this._stamp;
      let best = null, bestT = maxT + 1e-6;
      const noPlatform = opts && opts.noPlatform;
      const platformMinT = opts && opts.platformMinT !== undefined ? opts.platformMinT : -Infinity;
      const ignoreObj = opts && opts.ignoreObj;
      const test = (s) => {
        if (s.layer && s.layer !== layer) return;
        if (s.nx * dx + s.ny * dy >= -1e-6) return;         // must travel against the normal
        if (s.platform && noPlatform) return;
        if (ignoreObj && s.obj === ignoreObj) return;
        const sx = s.x2 - s.x1, sy = s.y2 - s.y1;
        const denom = dx * sy - dy * sx;
        if (Math.abs(denom) < 1e-9) return;
        const ax = s.x1 - ox, ay = s.y1 - oy;
        const t = (ax * sy - ay * sx) / denom;
        const u = (ax * dy - ay * dx) / denom;
        if (u < -1e-6 || u > 1 + 1e-6) return;
        if (t < -0.01 || t >= bestT) return;
        if (s.platform && t < platformMinT) return;
        bestT = t; best = s;
      };
      for (let cx = Math.floor(bx1 / CELL); cx <= Math.floor(bx2 / CELL); cx++) {
        for (let cy = Math.floor(by1 / CELL); cy <= Math.floor(by2 / CELL); cy++) {
          const arr = this.grid.get(key(cx, cy));
          if (!arr) continue;
          for (let i = 0; i < arr.length; i++) {
            const s = arr[i];
            if (s._stamp === stamp) continue;
            s._stamp = stamp;
            test(s);
          }
        }
      }
      for (let i = 0; i < this.dyn.length; i++) {
        const d = this.dyn[i];
        if (!d.active) continue;
        if (d.x > bx2 || d.x + d.w < bx1 || d.y > by2 || d.y + d.h < by1) continue;
        for (let j = 0; j < d.segs.length; j++) test(d.segs[j]);
      }
      if (!best) return null;
      return { t: bestT, seg: best, x: ox + dx * bestT, y: oy + dy * bestT };
    }
    // Nearest floor below a point (any layer-0/A/B as given), used by objects.
    floorBelow(x, y, maxT, layer) { return this.raycast(x, y, 0, 1, maxT, layer || 1, {}); }
    polysInRect(x, y, w, h) {
      const out = [];
      for (const p of this.polys) {
        const b = p.bbox;
        if (b.x2 < x || b.x1 > x + w || b.y2 < y || b.y1 > y + h) continue;
        out.push(p);
      }
      return out;
    }
  }

  function bboxOf(pts) {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const p of pts) { if (p[0] < x1) x1 = p[0]; if (p[0] > x2) x2 = p[0]; if (p[1] < y1) y1 = p[1]; if (p[1] > y2) y2 = p[1]; }
    return { x1, y1, x2, y2 };
  }
  // Points along an arc (screen angles, radians): x = cx + r cos a, y = cy + r sin a
  function arcPts(cx, cy, r, a0, a1, n) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * (i / n);
      out.push([Math.round((cx + r * Math.cos(a)) * 100) / 100, Math.round((cy + r * Math.sin(a)) * 100) / 100]);
    }
    return out;
  }

  G.Segment = Segment; G.DynSolid = DynSolid; G.Level = Level; G.arcPts = arcPts; G.CELL = CELL;
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
