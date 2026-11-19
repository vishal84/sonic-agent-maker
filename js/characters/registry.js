// characters/registry.js — the character registry (S3.Characters) and the data-driven animation
// resolver shared by every character. Each character lives in its own file in js/characters/ and
// registers a profile object:
//   palettes   Genesis palette lines (16 colours, index 0 = transparent) keyed by name; 'main' is the default
//   sprites    RLE-packed 4bpp frames: [width, height, anchorX, anchorY, runs, paletteKey?]
//              runs = letter A..P (palette index 0..15) + optional repeat count, row-major
//   hitbox / physics / abilities   gameplay tunables, read live by S3.Player every frame
//   anims      animation scripts: { frames: [name | [name, repeat]], speed: ticks | 'walk' | 'roll',
//              loop: false (hold the last frame), slowFrame: frame used while not moving sideways }
// Profiles are plain data: edit a file, or tweak live from the console
// (e.g. S3.Characters.sonic.physics.top = 8) to change a character.
(function (G) {
  'use strict';
  G.Characters = G.Characters || {};

  const isPlainObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && !(v instanceof RegExp);

  // Safely merge zone-specific palettes, sprites, anims, flashVariants, and top-level fields
  // (e.g. boss tunables, deathEgg) onto an existing character profile without clobbering entries.
  G.extendCharacter = function (id, patch) {
    const target = G.Characters[id];
    if (!target || !patch || typeof patch !== 'object') return target || null;
    for (const key of Object.keys(patch)) {
      const val = patch[key];
      if (val === undefined) continue;
      if (key === 'palettes' || key === 'sprites' || key === 'anims' || key === 'superSprites') {
        target[key] = Object.assign(target[key] || {}, val);
      } else if (key === 'flashVariants') {
        const existing = !target.flashVariants
          ? []
          : Array.isArray(target.flashVariants)
            ? target.flashVariants.slice()
            : [target.flashVariants];
        const incoming = Array.isArray(val) ? val : [val];
        for (const entry of incoming) {
          if (entry && !existing.some((e) => e && e.prefix === entry.prefix && e.palette === entry.palette)) {
            existing.push(entry);
          }
        }
        target.flashVariants = existing;
      } else if (isPlainObj(target[key]) && isPlainObj(val)) {
        Object.assign(target[key], val);
      } else {
        target[key] = val;
      }
    }
    return target;
  };

  const A = G.anim = {
    // ['a', ['b', 2]] -> ['a', 'b', 'b']
    expand(spec) {
      const out = [];
      for (const f of spec) { if (Array.isArray(f)) { for (let i = 0; i < f[1]; i++) out.push(f[0]); } else out.push(f); }
      return out;
    },
    // seq('sonic_walk', 3) -> ['sonic_walk0', 'sonic_walk1', 'sonic_walk2']; each > 1 repeats every frame
    seq(prefix, n, each) {
      const out = [];
      for (let i = 0; i < n; i++) out.push(each > 1 ? [prefix + i, each] : prefix + i);
      return out;
    },
    // compiled frame list (cached; recompiled when a script's frames array is replaced)
    frames(a) {
      if (a._spec !== a.frames) { a._list = A.expand(a.frames); a._spec = a.frames; }
      return a._list;
    },
    // game frames per animation frame for player p; 'walk' / 'roll' speed up with ground speed (S3K)
    speed(a, p) {
      const s = a && a.speed, gs = p ? Math.abs(p.gsp) : 0;
      if (s === 'walk') return Math.max(1, Math.floor(8 - gs));
      if (s === 'roll') return Math.max(1, Math.floor(4 - Math.min(gs, 3)));
      return s || 8;
    },
    // frame of a free-running script at tick t (objects such as Robotnik's head)
    at(a, t) { const f = A.frames(a); return f[Math.floor(t / (a.speed || 8)) % f.length]; },
  };

  // Sprite bank name for a player this frame, resolved from its character's animation scripts.
  G.spriteName = function (p, gameFrame) {
    const d = p.def, anims = d.anims;
    const a = anims[p.flying ? 'fly' : p.anim] || anims.idle;
    let name;
    if (a.slowFrame && Math.abs(p.xsp) <= 0.5) name = a.slowFrame;
    else {
      const f = A.frames(a);
      name = f[a.loop === false ? Math.min(p.animFrame, f.length - 1) : p.animFrame % f.length];
    }
    // Super form: same frame from the gold palette set, cycling like the Genesis palette rotation
    const sf = d.abilities && d.abilities.superForm;
    if (p.super && sf && G.sprites) {
      const v = sf.paletteCycle[Math.floor(gameFrame / sf.cycleTicks) % sf.paletteCycle.length];
      const n = 'super' + v + '_' + name.slice(d.id.length + 1);
      if (G.sprites[n]) return n;
    }
    return name;
  };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
