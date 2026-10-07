// core.js — shared namespace & small utilities (browser + Node)
(function (G) {
  'use strict';
  G.TAU = Math.PI * 2;
  G.DEG = Math.PI / 180;
  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  G.wrapAngle = (a) => { a %= G.TAU; if (a < 0) a += G.TAU; return a; };
  // deterministic hash -> [0,1)
  G.hash = (a, b, c) => {
    let h = (Math.imul(a | 0, 374761393) + Math.imul((b | 0), 668265263) + Math.imul((c | 0), 2246822519)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  G.rng = (seed) => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  G.aabb = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  G.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
