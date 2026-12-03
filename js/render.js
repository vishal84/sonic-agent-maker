// render.js — 320x224 Genesis-style renderer: multi-theme parallax backdrops (Ice Cap & Lava Reef),
// textured terrain, loops with the classic "pass behind" half, sprites, HUD, title card, results, debug.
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
  function wrapRect(x, rx, ry, rw, rh, w, h) {
    const x0 = ((rx % w) + w) % w, y0 = ((ry % h) + h) % h;
    for (let dx = -w; dx <= w; dx += w) {
      const sx = x0 + dx;
      if (sx + rw <= 0 || sx >= w) continue;
      for (let dy = -h; dy <= h; dy += h) {
        const sy = y0 + dy;
        if (sy + rh <= 0 || sy >= h) continue;
        x.fillRect(sx, sy, rw, rh);
      }
    }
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

  // ---------------------------------------- nocturnal snow textures (ICZ 2) --
  function nightIceTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#3c56c8'; x.fillRect(0, 0, w, h);
      // crystalline nighttime blocks with violet-cyan specular edges
      for (let by = 0; by < h; by += 16) for (let bx = 0; bx < w; bx += 32) {
        const ox = (by / 16) % 2 ? 16 : 0, k = G.hash(bx + ox, by);
        x.fillStyle = k < 0.5 ? '#4866dc' : '#364eb8'; x.fillRect(bx + ox, by, 31, 15);
        x.fillStyle = '#82b4ff'; x.fillRect(bx + ox, by, 31, 1); x.fillRect(bx + ox, by, 1, 15);
        x.fillStyle = '#201e68'; x.fillRect(bx + ox, by + 15, 32, 1); x.fillRect(bx + ox + 31, by, 1, 16);
        if (k > 0.55) { x.fillStyle = k > 0.78 ? '#e0c8ff' : '#a8dcff'; x.fillRect(bx + ox + 4, by + 3, 6, 1); x.fillRect(bx + ox + 6, by + 5, 3, 1); }
      }
      speckle(x, w, h, 20, '#d0e8ff', 3, 1);
      speckle(x, w, h, 10, '#c8a8ff', 7, 1);
    });
  }
  function nightSnowTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#e4dcff'; x.fillRect(0, 0, w, h);
      speckle(x, w, h, 56, '#cab8ee', 11, 2); speckle(x, w, h, 42, '#ffffff', 5, 1); speckle(x, w, h, 18, '#a690dc', 9, 1);
    });
  }
  function nightRockTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#14092c'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 12; i++) {
        const px = Math.floor(G.hash(i, 21) * w), py = Math.floor(G.hash(i, 33) * h), pw = 8 + Math.floor(G.hash(i, 2) * 20), ph = 6 + Math.floor(G.hash(i, 3) * 12);
        x.fillStyle = i % 2 ? '#201046' : '#0f0622'; x.fillRect(px, py, pw, ph);
        x.fillStyle = '#361c68'; x.fillRect(px, py, pw, 1);
        x.fillStyle = '#090316'; x.fillRect(px, py + ph - 1, pw, 1);
      }
      speckle(x, w, h, 18, '#522b8e', 17, 1); speckle(x, w, h, 8, '#a4d8ff', 19, 1);
    });
  }
  function nightCaveTile() {
    return tile(256, 256, (x, w, h) => {
      x.fillStyle = '#090416'; x.fillRect(0, 0, w, h);
      // deep purple-black subterranean strata
      for (let y = 0; y < h; y += 32) {
        x.fillStyle = (y / 32) % 2 ? '#0d0620' : '#0b051a';
        x.fillRect(0, y, w, 16);
      }
      // tall nocturnal obsidian-amethyst ice pillars
      for (let i = 0; i < 6; i++) {
        const px = 10 + i * 42 + Math.floor(G.hash(i, 1) * 10), pw = 10 + Math.floor(G.hash(i, 2) * 12);
        x.fillStyle = '#180b34'; x.fillRect(px, 0, pw, h);
        x.fillStyle = '#361c68'; x.fillRect(px + 1, 0, 3, h);
        x.fillStyle = '#522b8e'; x.fillRect(px + 2, 0, 1, h);
        x.fillStyle = '#0b051a'; x.fillRect(px + pw - 3, 0, 3, h);
        for (let y = 20; y < h; y += 48 + (i % 3) * 8) {
          x.fillStyle = '#522b8e'; x.fillRect(px + 3, y, pw - 6, 2);
          x.fillStyle = '#70d8ff'; x.fillRect(px + 3, y, Math.max(2, pw - 10), 1);
        }
      }
      // hanging shimmering amethyst & ice-cyan crystals
      for (let i = 0; i < 14; i++) {
        const px = Math.floor(G.hash(i, 5) * w), py = Math.floor(G.hash(i, 6) * h), s = 4 + Math.floor(G.hash(i, 7) * 6);
        const cyan = i % 3 === 0;
        x.fillStyle = cyan ? '#2a569c' : '#361c68';
        x.beginPath(); x.moveTo(px - s / 2, py); x.lineTo(px + s / 2, py); x.lineTo(px, py + s * 2); x.closePath(); x.fill();
        x.fillStyle = cyan ? '#78dcff' : '#7844c0';
        x.fillRect(px - 1, py, 1, s);
      }
      speckle(x, w, h, 42, '#24124a', 23, 2);
      speckle(x, w, h, 18, '#522b8e', 29, 1);
      speckle(x, w, h, 10, '#88d8ff', 31, 1);
    });
  }
  function nightMountainTile() {
    return tile(512, 160, (x, w, h) => {
      const ridge = (base, amp, col, hi, shadow, cap, seed) => {
        x.fillStyle = col; x.beginPath(); x.moveTo(0, h);
        const pts = [];
        for (let i = 0; i <= 16; i++) { const px = i * 32, k = G.hash(i % 16, seed); const py = base - amp * (0.3 + 0.7 * k) * (i % 2 ? 1 : 0.55); pts.push([px, py]); }
        for (const p of pts) x.lineTo(p[0], p[1]);
        x.lineTo(w, h); x.closePath(); x.fill();
        // Faceted purple shadow/highlight slopes on each mountain peak
        for (let i = 0; i < 16; i++) {
          const a = pts[i], b = pts[i + 1];
          x.fillStyle = b[1] < a[1] ? hi : shadow;
          x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(b[0], Math.min(h, b[1] + 28)); x.lineTo(a[0], Math.min(h, a[1] + 28)); x.closePath(); x.fill();
        }
        // Moonlit lavender-white snowcap ridge
        x.strokeStyle = cap; x.lineWidth = 2.5; x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (const p of pts) x.lineTo(p[0], p[1]); x.stroke();
      };
      ridge(128, 92, '#28104e', '#3c1e74', '#160830', '#e8dcff', 1);
      ridge(148, 72, '#180b34', '#361c68', '#0b051a', '#d4c4ff', 2);
      speckle(x, w, h, 36, '#522b8e', 37, 1);
    });
  }
  function nightCliffTile() {
    return tile(384, 200, (x, w, h) => {
      for (let i = 0; i < 7; i++) {
        const px = i * 56 + Math.floor(G.hash(i, 41) * 16), pw = 24 + Math.floor(G.hash(i, 42) * 24), ph = 60 + Math.floor(G.hash(i, 43) * 120);
        // Deep obsidian-purple pillar body
        x.fillStyle = '#180b34'; x.fillRect(px, h - ph, pw, ph);
        // Royal purple moonlit left bevel & shimmer strip
        x.fillStyle = '#361c68'; x.fillRect(px, h - ph, 5, ph);
        x.fillStyle = '#522b8e'; x.fillRect(px, h - ph, 2, ph);
        // Black-indigo shadow edge on right
        x.fillStyle = '#0b051a'; x.fillRect(px + pw - 5, h - ph, 5, ph);
        // Moonlit lavender-white snowcap + subtle amethyst shadow lip
        x.fillStyle = '#a890d8'; x.fillRect(px - 2, h - ph, pw + 4, 2);
        x.fillStyle = '#e8dcff'; x.fillRect(px - 2, h - ph - 4, pw + 4, 4);
        x.fillStyle = '#ffffff'; x.fillRect(px - 1, h - ph - 4, pw + 1, 1);
        // Hanging ice-cyan glints along ledge
        for (let sx = px + 3; sx < px + pw - 3; sx += 9) {
          x.fillStyle = '#88d8ff'; x.fillRect(sx, h - ph + 2, 1, 3 + (sx % 3));
        }
      }
    });
  }

  // ------------------------------------------------ volcanic textures (LRZ) --
  function basaltTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#1c101c'; x.fillRect(0, 0, w, h);
      // Staggered chiseled volcanic charcoal-purple masonry blocks
      for (let by = 0; by < h; by += 16) {
        const ox = (by / 16) % 2 ? 16 : 0;
        for (let bx = 0; bx < w; bx += 32) {
          const rx = (bx + ox) % w, k = G.hash(bx + ox, by + 3);
          x.fillStyle = k < 0.45 ? '#2a1828' : k < 0.8 ? '#3a2030' : '#321c2c';
          wrapRect(x, rx + 1, by + 1, 30, 14, w, h);
          // Chiseled upper-left bevel & lower-right shadow
          x.fillStyle = '#4c2c40';
          wrapRect(x, rx + 1, by + 1, 29, 1, w, h);
          wrapRect(x, rx + 1, by + 1, 1, 13, w, h);
          x.fillStyle = '#140a14';
          wrapRect(x, rx + 1, by + 14, 30, 1, w, h);
          wrapRect(x, rx + 30, by + 1, 1, 14, w, h);
          // Subtle inner stone strata & chipped highlight
          x.fillStyle = '#221222';
          wrapRect(x, rx + 4, by + 8, 12 + Math.floor(k * 10), 1, w, h);
          if (k > 0.45) {
            x.fillStyle = '#583448';
            wrapRect(x, rx + 4, by + 3, 6, 1, w, h);
            wrapRect(x, rx + 6, by + 5, 3, 1, w, h);
          }
        }
      }
      // Glowing hot magma seams snaking seamlessly along chiseled mortar joints
      const seam = (sx, sy, sw, sh) => {
        x.fillStyle = '#882410'; wrapRect(x, sx - 1, sy - 1, sw + 2, sh + 2, w, h);
        x.fillStyle = '#d84818'; wrapRect(x, sx, sy, sw, sh, w, h);
      };
      seam(0, 15, 17, 2);
      seam(16, 15, 2, 17);
      seam(16, 31, 33, 2);
      seam(48, 15, 2, 17);
      seam(48, 15, 16, 2);
      seam(32, 49, 2, 13);
      // Bright incandescent hot spots inside magma seams
      x.fillStyle = '#ff8020';
      wrapRect(x, 4, 15, 10, 1, w, h);
      wrapRect(x, 16, 20, 1, 9, w, h);
      wrapRect(x, 22, 31, 18, 1, w, h);
      wrapRect(x, 48, 19, 1, 8, w, h);
      wrapRect(x, 52, 15, 8, 1, w, h);
      wrapRect(x, 32, 52, 1, 7, w, h);
      x.fillStyle = '#ffb840';
      wrapRect(x, 16, 15, 2, 1, w, h);
      wrapRect(x, 31, 31, 4, 1, w, h);
      wrapRect(x, 48, 31, 2, 1, w, h);
      speckle(x, w, h, 20, '#160a16', 61, 1);
      speckle(x, w, h, 14, '#543244', 67, 1);
    });
  }
  function magmaRockTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#200e18'; x.fillRect(0, 0, w, h);
      // Irregular dark cracked volcanic plates
      for (let i = 0; i < 12; i++) {
        const px = Math.floor(G.hash(i, 71) * w), py = Math.floor(G.hash(i, 73) * h);
        const pw = 10 + Math.floor(G.hash(i, 79) * 18), ph = 8 + Math.floor(G.hash(i, 83) * 14);
        x.fillStyle = i % 3 === 0 ? '#361a26' : i % 3 === 1 ? '#2a1420' : '#24101a';
        wrapRect(x, px, py, pw, ph, w, h);
        x.fillStyle = '#4a2430'; wrapRect(x, px, py, pw, 1, w, h);
        x.fillStyle = '#140810'; wrapRect(x, px, py + ph - 1, pw, 1, w, h);
      }
      // Seamless incandescent magma vein network (3-pass glow -> orange -> gold core)
      const hY = (px) => Math.round(20 + Math.sin(px * TAU / w) * 5 + Math.cos(px * TAU / 32) * 2);
      const vX = (py) => Math.round(42 + Math.sin(py * TAU / h) * 5);
      const veinPass = (col, r) => {
        x.fillStyle = col;
        for (let px = 0; px < w; px++) wrapRect(x, px, hY(px) - r, 1, r * 2 + 1, w, h);
        for (let py = 0; py < h; py++) wrapRect(x, vX(py) - r, py, r * 2 + 1, 1, w, h);
        // Diagonal branch fissure connecting the veins
        for (let t = 0; t < 24; t++) wrapRect(x, 16 + t - r, 24 + t - r, r * 2 + 1, r * 2 + 1, w, h);
      };
      veinPass('#7c1e0c', 2);
      veinPass('#ff6818', 1);
      veinPass('#ffb830', 0);
      // White-hot gold nodes along veins & junction
      x.fillStyle = '#ffe060';
      for (let px = 4; px < w; px += 11) wrapRect(x, px, hY(px), 2, 1, w, h);
      for (let py = 6; py < h; py += 13) wrapRect(x, vX(py), py, 1, 2, w, h);
      wrapRect(x, vX(hY(42)) - 1, hY(42) - 1, 3, 3, w, h);
      speckle(x, w, h, 14, '#ff6818', 89, 1);
      speckle(x, w, h, 8, '#ffb830', 97, 1);
      speckle(x, w, h, 18, '#140810', 101, 1);
    });
  }
  function obsidianTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#1e1428'; x.fillRect(0, 0, w, h);
      // Sleek faceted dark indigo-charcoal crystalline blocks
      for (let by = 0; by < h; by += 16) {
        const ox = (by / 16) % 2 ? 16 : 0;
        for (let bx = 0; bx < w; bx += 32) {
          const rx = (bx + ox) % w, k = G.hash(bx + ox, by + 19);
          x.fillStyle = k < 0.5 ? '#261a36' : '#342444';
          wrapRect(x, rx + 1, by + 1, 30, 14, w, h);
          // Crystalline diagonal facet sheen
          x.fillStyle = '#402c56';
          for (let d = 0; d < 10; d++) wrapRect(x, rx + 3 + d, by + 12 - d, 6, 1, w, h);
          // Crisp bevel edges
          x.fillStyle = '#523868';
          wrapRect(x, rx + 1, by + 1, 29, 1, w, h);
          wrapRect(x, rx + 1, by + 1, 1, 13, w, h);
          x.fillStyle = '#100818';
          wrapRect(x, rx + 1, by + 14, 30, 1, w, h);
          wrapRect(x, rx + 30, by + 1, 1, 14, w, h);
          // Warm amber & violet specular glints
          if (k > 0.35) {
            x.fillStyle = k > 0.65 ? '#ffa848' : '#d87830';
            wrapRect(x, rx + 5, by + 3, 5, 1, w, h);
            wrapRect(x, rx + 7, by + 4, 2, 1, w, h);
          } else {
            x.fillStyle = '#9868c0';
            wrapRect(x, rx + 18, by + 4, 6, 1, w, h);
            x.fillStyle = '#c898f0';
            wrapRect(x, rx + 20, by + 3, 2, 1, w, h);
          }
        }
      }
      speckle(x, w, h, 16, '#523868', 107, 1);
      speckle(x, w, h, 8, '#e89040', 109, 1);
    });
  }
  function lavaRockTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#241420'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 14; i++) {
        const px = Math.floor(G.hash(i, 113) * w), py = Math.floor(G.hash(i, 127) * h);
        const pw = 10 + Math.floor(G.hash(i, 131) * 20), ph = 6 + Math.floor(G.hash(i, 137) * 12);
        x.fillStyle = i % 3 === 0 ? '#381c28' : i % 3 === 1 ? '#2c1624' : '#1c0e18';
        wrapRect(x, px, py, pw, ph, w, h);
        x.fillStyle = '#140a10'; wrapRect(x, px, py, pw, 1, w, h);
        // Subtle warm magma reflection on lower stone ledges
        x.fillStyle = i % 2 ? '#50242c' : '#682c24'; wrapRect(x, px, py + ph - 1, pw, 1, w, h);
      }
      speckle(x, w, h, 18, '#4a2434', 139, 1);
      speckle(x, w, h, 8, '#8c3824', 149, 1);
    });
  }
  function lavaCaveTile() {
    return tile(256, 256, (x, w, h) => {
      // Transparent voids inside arches let the pulsing volcanic gradient shine through!
      const cols = [[8, 26], [74, 22], [138, 28], [204, 24]];
      // Distant recessed molten lava channels trickling vertically down dark rock troughs
      const channels = [50, 116, 182];
      for (let ci = 0; ci < channels.length; ci++) {
        const cx = channels[ci];
        // Dark recessed rock backing column behind each trickle
        x.fillStyle = 'rgba(24,10,18,0.82)';
        x.fillRect(cx - 10, 0, 20, h);
        x.fillStyle = '#321622';
        x.fillRect(cx - 10, 0, 2, h);
        x.fillRect(cx + 8, 0, 2, h);
        // Sinuous molten trickle (vertical period divides 256 seamlessly)
        for (let py = 0; py < h; py += 2) {
          const sx = cx + Math.round(Math.sin(py * TAU / 128 + ci * 2.1) * 2);
          x.fillStyle = '#741a0e'; x.fillRect(sx - 3, py, 7, 2);
          x.fillStyle = '#d84814'; x.fillRect(sx - 2, py, 4, 2);
          x.fillStyle = '#ff8820'; x.fillRect(sx - 1, py, 2, 2);
          if (((py + ci * 19) % 28) < 4) { x.fillStyle = '#ffd048'; x.fillRect(sx, py, 1, 2); }
        }
      }
      // Two tiers of subterranean volcanic rock arches with warm crimson-orange rim lighting
      for (const bandY of [0, 128]) {
        for (let i = 0; i < cols.length; i++) {
          const a = cols[i], b = cols[(i + 1) % cols.length];
          const x1 = a[0] + a[1], x2 = i + 1 < cols.length ? b[0] : b[0] + w;
          const span = x2 - x1, mid = x1 + span / 2, rad = span / 2;
          const archH = 38;
          // Draw spandrel rock above the curved arch opening (pixel-column crisp)
          for (let px = x1; px < x2; px++) {
            const dx = (px + 0.5 - mid) / rad;
            const curve = Math.round(Math.sqrt(Math.max(0, 1 - dx * dx)) * 22);
            const bot = bandY + archH - curve;
            const wx = ((px % w) + w) % w;
            x.fillStyle = '#1e0e18'; x.fillRect(wx, bandY, 1, Math.max(4, bot - bandY));
            x.fillStyle = '#2e1624'; x.fillRect(wx, bandY + 2, 1, Math.max(2, bot - bandY - 6));
            // Glowing magma-reflected rim tracing the underside of each arch
            x.fillStyle = '#982c18'; x.fillRect(wx, bot - 3, 1, 2);
            x.fillStyle = '#e05818'; x.fillRect(wx, bot - 1, 1, 1);
          }
          // Subtle jagged volcanic stalactite silhouette hanging near arch corner
          const sx = ((x1 + 6) % w + w) % w;
          x.fillStyle = '#180a12';
          x.beginPath(); x.moveTo(sx - 3, bandY + archH - 4); x.lineTo(sx + 3, bandY + archH - 4); x.lineTo(sx, bandY + archH + 10); x.closePath(); x.fill();
          x.fillStyle = '#882c18'; x.fillRect(sx, bandY + archH - 2, 1, 9);
        }
      }
      // Tall chiseled basalt columns spanning full tile height
      for (let i = 0; i < cols.length; i++) {
        const [px, pw] = cols[i];
        x.fillStyle = '#241220'; x.fillRect(px, 0, pw, h);
        x.fillStyle = '#321a2a'; x.fillRect(px + 3, 0, Math.max(4, pw - 9), h);
        // Warm crimson-orange rim lighting on left edge, deep shadow on right
        x.fillStyle = '#782418'; x.fillRect(px, 0, 3, h);
        x.fillStyle = '#d85018'; x.fillRect(px, 0, 1, h);
        x.fillStyle = '#120810'; x.fillRect(px + pw - 3, 0, 3, h);
        // Chiseled horizontal stone joints (period divides 256 seamlessly)
        for (let y = 16; y < h; y += 32) {
          x.fillStyle = '#140812'; x.fillRect(px + 1, y, pw - 2, 2);
          x.fillStyle = '#482434'; x.fillRect(px + 3, y + 2, pw - 6, 1);
          if ((y + i * 32) % 64 === 16) { x.fillStyle = '#c84818'; x.fillRect(px + 1, y, 4, 1); }
        }
      }
      speckle(x, w, h, 36, '#3c1e2e', 151, 2);
      speckle(x, w, h, 18, '#a83418', 157, 1);
    });
  }
  function lavaLakeTile() {
    return tile(256, 64, (x, w, h) => {
      // Molten magma depth gradient
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#ff6814');
      g.addColorStop(0.22, '#e03c0c');
      g.addColorStop(0.6, '#a4200c');
      g.addColorStop(1, '#580c0c');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      // Bright shimmering orange/yellow surface crest bands
      x.fillStyle = '#ffa828'; x.fillRect(0, 0, w, 4);
      x.fillStyle = '#ffe058'; x.fillRect(0, 0, w, 2);
      for (let i = 0; i < 18; i++) {
        const bx = Math.floor(G.hash(i, 163) * w), bw = 10 + Math.floor(G.hash(i, 167) * 24);
        x.fillStyle = '#fff4a8'; wrapRect(x, bx, i % 2, bw, 1, w, h);
      }
      // Horizontal flowing incandescent magma ribbons & cooled slag streaks
      const bands = [
        [6, '#ff9020', 14, 18, 2], [11, '#ffd048', 10, 14, 1], [16, '#741810', 12, 22, 2],
        [22, '#ff7818', 14, 24, 2], [28, '#ffb830', 10, 16, 1], [34, '#5c100c', 11, 26, 2],
        [42, '#e84810', 12, 28, 2], [49, '#ff8820', 9, 18, 1], [56, '#70140c', 10, 24, 2],
      ];
      for (let bi = 0; bi < bands.length; bi++) {
        const [by, col, count, maxW, bh] = bands[bi];
        x.fillStyle = col;
        for (let i = 0; i < count; i++) {
          const bx = Math.floor(G.hash(i + bi * 31, 173) * w);
          const bw = 8 + Math.floor(G.hash(i + bi * 17, 179) * maxW);
          wrapRect(x, bx, by + (i % 2), bw, bh, w, h);
        }
      }
    });
  }

  // ------------------------------------------- holiday textures (North Pole) --
  function gingerbreadTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#6d2400'; x.fillRect(0, 0, w, h);
      for (let by = 0; by < h; by += 16) {
        const ox = (by / 16) % 2 ? 16 : 0;
        for (let bx = 0; bx < w; bx += 32) {
          const rx = (bx + ox) % w, k = G.hash(bx + ox, by + 5);
          x.fillStyle = k < 0.5 ? '#b66d24' : '#914824';
          wrapRect(x, rx + 1, by + 1, 30, 14, w, h);
          x.fillStyle = '#da9148';
          wrapRect(x, rx + 1, by + 1, 29, 2, w, h);
          wrapRect(x, rx + 1, by + 1, 2, 13, w, h);
          x.fillStyle = '#482400';
          wrapRect(x, rx + 1, by + 14, 30, 1, w, h);
          wrapRect(x, rx + 30, by + 1, 1, 14, w, h);
          // Cream icing mortar & colorful gumdrop sprinkles
          x.fillStyle = '#ffffff';
          wrapRect(x, rx, by, 32, 1, w, h);
          if (k > 0.55) {
            x.fillStyle = k > 0.8 ? '#da2424' : (k > 0.68 ? '#24da48' : '#ffda24');
            wrapRect(x, rx + 10 + Math.floor(k * 10), by + 6, 3, 2, w, h);
          }
        }
      }
      speckle(x, w, h, 18, '#da9148', 211, 1);
      speckle(x, w, h, 12, '#ffffff', 223, 1);
    });
  }
  function xmasSnowTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#daecff'; x.fillRect(0, 0, w, h);
      for (let by = 0; by < h; by += 16) {
        x.fillStyle = (by / 16) % 2 ? '#ecf8ff' : '#cfe4fc';
        x.fillRect(0, by, w, 12);
      }
      speckle(x, w, h, 48, '#ffffff', 227, 2);
      speckle(x, w, h, 28, '#b6daff', 229, 2);
      speckle(x, w, h, 10, '#ffff91', 233, 1);
    });
  }
  function workshopWoodTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#482400'; x.fillRect(0, 0, w, h);
      for (let by = 0; by < h; by += 16) {
        const ox = (by / 16) % 2 ? 20 : 0;
        x.fillStyle = (by / 16) % 2 ? '#6d2400' : '#914824';
        x.fillRect(0, by + 1, w, 14);
        x.fillStyle = '#b66d24'; x.fillRect(0, by + 1, w, 2);
        x.fillStyle = '#240000'; x.fillRect(0, by + 15, w, 1);
        // Brass rivets & plank seams
        for (let bx = ox; bx < w; bx += 32) {
          x.fillStyle = '#240000'; wrapRect(x, bx, by, 1, 16, w, h);
          x.fillStyle = '#ffda24'; wrapRect(x, bx + 3, by + 4, 2, 2, w, h);
          wrapRect(x, bx + 3, by + 11, 2, 2, w, h);
        }
      }
      // Subtle festive evergreen & gold inlay strip
      x.fillStyle = '#004824'; x.fillRect(0, 30, w, 4);
      x.fillStyle = '#ffda24';
      for (let sx = 4; sx < w; sx += 16) x.fillRect(sx, 31, 6, 2);
    });
  }
  function candyStripeTile() {
    return tile(64, 64, (x, w, h) => {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y++) {
        for (let px = 0; px < w; px++) {
          const d = (px + y) & 15;
          if (d < 7) {
            x.fillStyle = d === 0 || d === 6 ? '#b60000' : (d === 2 ? '#ff4848' : '#da2424');
            x.fillRect(px, y, 1, 1);
          } else if (d === 9) {
            x.fillStyle = '#daffff';
            x.fillRect(px, y, 1, 1);
          }
        }
      }
    });
  }
  function xmasVillageFarTile() {
    return tile(512, 160, (x, w, h) => {
      const ridge = (base, amp, col, cap, seed) => {
        x.fillStyle = col; x.beginPath(); x.moveTo(0, h);
        const pts = [];
        for (let i = 0; i <= 16; i++) {
          const px = i * 32, k = G.hash(i % 16, seed);
          const py = base - amp * (0.35 + 0.65 * k) * (i % 2 ? 1 : 0.6);
          pts.push([px, py]);
        }
        for (const p of pts) x.lineTo(p[0], p[1]);
        x.lineTo(w, h); x.closePath(); x.fill();
        x.strokeStyle = cap; x.lineWidth = 2;
        x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
        for (const p of pts) x.lineTo(p[0], p[1]);
        x.stroke();
      };
      ridge(126, 78, '#282c64', '#daecff', 311);
      ridge(148, 56, '#143844', '#b6daff', 313);
      // Distant snow-dusted pine treeline silhouette
      for (let i = 0; i < 32; i++) {
        const tx = i * 16 + Math.floor(G.hash(i, 317) * 6);
        const th = 14 + Math.floor(G.hash(i, 331) * 18);
        x.fillStyle = '#0c2838';
        x.beginPath(); x.moveTo(tx, h - th - 16); x.lineTo(tx - 7, h - 14); x.lineTo(tx + 7, h - 14); x.closePath(); x.fill();
        x.fillStyle = '#daffff';
        x.fillRect(tx - 1, h - th - 16, 2, 3);
      }
    });
  }
  function xmasVillageMidTile() {
    return tile(384, 200, (x, w, h) => {
      // Cozy frosted gingerbread village skyline with warm lit amber windows
      for (let i = 0; i < 6; i++) {
        const bx = i * 64 + 6;
        const bw = 38 + (i % 2) * 8;
        const bh = 54 + Math.floor(G.hash(i, 347) * 34);
        const topY = h - bh;
        // Cottage walls
        x.fillStyle = i % 2 ? '#542428' : '#3c2038';
        x.fillRect(bx, topY + 18, bw, bh - 18);
        // Snowy pitched roof
        x.fillStyle = '#241428';
        x.beginPath(); x.moveTo(bx - 5, topY + 20); x.lineTo(bx + bw / 2, topY); x.lineTo(bx + bw + 5, topY + 20); x.closePath(); x.fill();
        x.strokeStyle = '#ffffff'; x.lineWidth = 3;
        x.beginPath(); x.moveTo(bx - 5, topY + 20); x.lineTo(bx + bw / 2, topY); x.lineTo(bx + bw + 5, topY + 20); x.stroke();
        // Warm glowing windows
        for (let wy = topY + 26; wy < h - 18; wy += 16) {
          for (let wx = bx + 7; wx < bx + bw - 10; wx += 14) {
            x.fillStyle = '#ffda24'; x.fillRect(wx, wy, 7, 8);
            x.fillStyle = '#ffff91'; x.fillRect(wx + 1, wy + 1, 5, 5);
            x.fillStyle = '#482400'; x.fillRect(wx + 3, wy, 1, 8); x.fillRect(wx, wy + 4, 7, 1);
          }
        }
        // Adjacent decorated pine silhouette
        const px = bx + bw + 8;
        x.fillStyle = '#0c3824';
        x.beginPath(); x.moveTo(px, h - 42); x.lineTo(px - 10, h - 8); x.lineTo(px + 10, h - 8); x.closePath(); x.fill();
        x.fillStyle = '#ffda24'; x.fillRect(px - 1, h - 44, 2, 2);
        x.fillStyle = '#ff4848'; x.fillRect(px - 3, h - 26, 2, 2); x.fillRect(px + 2, h - 18, 2, 2);
      }
    });
  }
  function workshopBgTile() {
    return tile(256, 256, (x, w, h) => {
      // Warm timber-and-emerald North Pole Toy Workshop interior
      x.fillStyle = '#241014'; x.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) {
        x.fillStyle = (y / 32) % 2 ? '#2e161a' : '#261216';
        x.fillRect(0, y, w, 16);
      }
      // Tall timber columns & candy-stripe accents
      for (const px of [12, 140]) {
        x.fillStyle = '#482414'; x.fillRect(px, 0, 22, h);
        x.fillStyle = '#6d361c'; x.fillRect(px + 2, 0, 4, h);
        x.fillStyle = '#1c0a08'; x.fillRect(px + 19, 0, 3, h);
        for (let y = 16; y < h; y += 64) {
          x.fillStyle = '#004824'; x.fillRect(px + 4, y, 14, 6);
          x.fillStyle = '#ffda24'; x.fillRect(px + 8, y + 2, 6, 2);
        }
      }
      // Frosted arched workshop windows looking out onto starry snowy night + gift shelves
      for (const bandY of [18, 146]) {
        for (const wx of [54, 182]) {
          // Window frame & night sky
          x.fillStyle = '#6d361c'; x.fillRect(wx - 3, bandY - 3, 62, 54);
          x.fillStyle = '#0c1848'; x.fillRect(wx, bandY, 56, 48);
          x.fillStyle = '#daffff';
          x.fillRect(wx + 8, bandY + 10, 2, 2); x.fillRect(wx + 38, bandY + 16, 2, 2); x.fillRect(wx + 22, bandY + 32, 1, 1);
          // Snowy lower pane frost & mullions
          x.fillStyle = '#b6daff'; x.fillRect(wx, bandY + 42, 56, 6);
          x.fillStyle = '#482414'; x.fillRect(wx + 27, bandY, 2, 48); x.fillRect(wx, bandY + 23, 56, 2);
          // Toy shelf with colorful wrapped presents below window
          x.fillStyle = '#6d361c'; x.fillRect(wx - 6, bandY + 62, 68, 5);
          const gifts = [[wx, '#da2424', '#ffda24'], [wx + 16, '#009124', '#ff4848'], [wx + 34, '#da9100', '#ffffff'], [wx + 48, '#246dda', '#ffda24']];
          for (const [gx, gc, rc] of gifts) {
            x.fillStyle = gc; x.fillRect(gx, bandY + 50, 12, 12);
            x.fillStyle = rc; x.fillRect(gx + 5, bandY + 50, 2, 12); x.fillRect(gx, bandY + 55, 12, 2);
          }
        }
        // Hanging evergreen garland swag across rafters
        x.fillStyle = '#006d24';
        for (let gx = 0; gx < w; gx += 8) {
          const gy = bandY - 12 + Math.round(Math.sin(gx * TAU / 128) * 5);
          x.fillRect(gx, gy, 8, 4);
          if ((gx % 24) === 0) { x.fillStyle = '#ff4848'; x.fillRect(gx + 2, gy + 1, 3, 3); x.fillStyle = '#006d24'; }
          else if ((gx % 24) === 12) { x.fillStyle = '#ffda24'; x.fillRect(gx + 2, gy + 1, 3, 3); x.fillStyle = '#006d24'; }
        }
      }
    });
  }

  // ------------------------------------------- generic title splash tiles --
  function titleCloudsTile() {
    return tile(320, 72, (x, w, h) => {
      // Distant high wispy cloud streaks (upper band)
      const wisps = [[12, 10, 52], [96, 6, 44], [176, 12, 60], [258, 8, 48]];
      for (const [cx, cy, cw] of wisps) {
        x.fillStyle = '#a8e0ff'; wrapRect(x, cx, cy + 3, cw, 3, w, h);
        x.fillStyle = '#fcfcfc'; wrapRect(x, cx + 6, cy, cw - 12, 4, w, h);
        wrapRect(x, cx + 14, cy - 2, cw - 28, 3, w, h);
      }
      // Classic Genesis puffy cumulus cloud bank along lower horizon
      const puffs = [
        [18, 56, 22], [44, 52, 26], [76, 56, 20], [110, 50, 28],
        [146, 54, 24], [180, 52, 26], [216, 56, 22], [250, 48, 30], [290, 54, 24],
      ];
      // Lower shadow base
      x.fillStyle = '#6ca8ec';
      x.fillRect(0, 54, w, 18);
      for (const [px, py, r] of puffs) {
        for (const dx of [-w, 0, w]) {
          x.fillStyle = '#6ca8ec';
          x.beginPath(); x.arc(px + dx, py + 4, r + 2, Math.PI, TAU); x.fill();
        }
      }
      // Mid-tone cloud body
      x.fillStyle = '#b8e0fc';
      x.fillRect(0, 56, w, 16);
      for (const [px, py, r] of puffs) {
        for (const dx of [-w, 0, w]) {
          x.fillStyle = '#b8e0fc';
          x.beginPath(); x.arc(px + dx, py + 2, r, Math.PI, TAU); x.fill();
        }
      }
      // Crisp bright white top domes
      for (const [px, py, r] of puffs) {
        for (const dx of [-w, 0, w]) {
          x.fillStyle = '#fcfcfc';
          x.beginPath(); x.arc(px + dx - 1, py - 1, Math.max(6, r - 3), Math.PI, TAU); x.fill();
        }
      }
      // Flat Genesis-style banded cloud undersides
      x.fillStyle = '#90c8f8'; x.fillRect(0, 62, w, 4);
      x.fillStyle = '#68a4e8'; x.fillRect(0, 66, w, 6);
    });
  }
  function titleIslandsTile() {
    return tile(320, 44, (x, w, h) => {
      // Far misty azure mountain silhouettes
      const peaks = [[0, 44], [28, 18], [58, 30], [92, 12], [128, 32], [164, 20], [198, 34], [238, 14], [278, 28], [304, 16], [320, 44]];
      x.fillStyle = '#2464c0';
      x.beginPath(); x.moveTo(0, h);
      for (const p of peaks) x.lineTo(p[0], p[1]);
      x.lineTo(w, h); x.closePath(); x.fill();
      x.fillStyle = '#3c84dc';
      x.beginPath(); x.moveTo(0, h);
      for (const p of peaks) x.lineTo(p[0], p[1] + 5);
      x.lineTo(w, h); x.closePath(); x.fill();

      // Classic Sonic-style distant checkerboard island hills (zone-agnostic)
      const islands = [[16, 68, 20], [124, 56, 15], [228, 72, 22]];
      for (const [ix, iw, ih] of islands) {
        const topY = h - ih;
        // Checkerboard soil body
        for (let py = topY + 4; py < h; py += 4) {
          for (let px = ix; px < ix + iw; px += 4) {
            const rel = (px - ix + 2) / iw;
            const arch = Math.sin(rel * Math.PI);
            if (py < h - ih * arch + 3) continue;
            const odd = (((px - ix) >> 2) + ((py - topY) >> 2)) & 1;
            x.fillStyle = odd ? '#9c5c20' : '#6c3c14';
            x.fillRect(px, py, 4, 4);
          }
        }
        // Lush emerald grass cap
        for (let px = ix - 1; px < ix + iw + 1; px += 2) {
          const rel = clamp((px - ix + 1) / iw, 0, 1);
          const arch = Math.sin(rel * Math.PI);
          if (arch < 0.12) continue;
          const gy = Math.round(h - ih * arch);
          x.fillStyle = '#188838'; x.fillRect(px, gy + 2, 2, 4);
          x.fillStyle = '#30c848'; x.fillRect(px, gy, 2, 3);
          x.fillStyle = '#78f068'; x.fillRect(px, gy, 2, 1);
        }
        // Distant tiny waterfall strip
        const wx = ix + Math.round(iw * 0.56);
        x.fillStyle = '#68c8fc'; x.fillRect(wx, topY + 6, 4, ih - 6);
        x.fillStyle = '#e8f8ff'; x.fillRect(wx + 1, topY + 6, 2, ih - 6);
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
  const NIGHT_EDGE_COL = { snow: '#b8a4e0', rock: '#0b051a', ice: '#1d1852' };
  const LAVA_EDGE_COL = { basalt: '#120810', magma_rock: '#401008', obsidian: '#0c0814', rock: '#140a10', lava_rock: '#140a10' };
  const XMAS_EDGE_COL = { gingerbread: '#482400', xmas_snow: '#6db6ff', workshop: '#240000', candy: '#6d0000', rock: '#240000' };
  function buildDeco(level) {
    const customTheme = (level && level.theme && level.theme !== 'ice' && level.theme !== 'lava' && level.theme !== 'xmas' && G.Themes && G.Themes[level.theme]) || null;
    const isLava = !customTheme && level.theme === 'lava';
    const isXmas = !customTheme && level.theme === 'xmas';
    const isNight = !customTheme && !isLava && !isXmas && !!level.night;
    const edgeMap = customTheme
      ? { ground: customTheme.palette.edge, accent: customTheme.palette.edge, rock: customTheme.palette.edge }
      : (isLava ? LAVA_EDGE_COL : (isXmas ? XMAS_EDGE_COL : (isNight ? NIGHT_EDGE_COL : EDGE_COL)));
    const caps = [], teeth = [], frost = [], crystals = [], edges = [], lavaFalls = [];
    for (const p of level.polys) {
      if (!p.render) continue;
      const pts = p.pts, n = pts.length;
      const edgeCol = edgeMap[p.kind] || (customTheme ? customTheme.palette.edge : (isLava ? LAVA_EDGE_COL.basalt : (isXmas ? XMAS_EDGE_COL.gingerbread : edgeMap.ice)));
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
        if (len < 2) continue;
        if (!edgeHidden(level, p, a, b)) edges.push({ a, b, col: edgeCol, bbox: bb([a, b]) });
        if (p.deco === false) continue;
        const tx = dx / len, ty = dy / len, nx = ty, ny = -tx; // open-side normal
        if (ny < -0.6) {
          if (customTheme) {
            const th = p.kind === 'ground' || p.kind === 'snow' ? 6 : 4;
            const cpts = [a, b, [b[0] - nx * th, b[1] - ny * th], [a[0] - nx * th, a[1] - ny * th]];
            caps.push({ pts: cpts, col: customTheme.palette.cap[0], col2: customTheme.palette.cap[1] || customTheme.palette.edge, bbox: bb(cpts) });
          } else if (isLava) {
            const isObs = p.kind === 'obsidian';
            const th = p.kind === 'magma_rock' ? 5 : 4;
            const cpts = [a, b, [b[0] - nx * th, b[1] - ny * th], [a[0] - nx * th, a[1] - ny * th]];
            caps.push({ pts: cpts, col: isObs ? '#684480' : '#5c2c2c', col2: isObs ? '#ffa038' : '#d85820', bbox: bb(cpts) });
          } else if (isXmas) {
            const isCandy = p.kind === 'candy';
            const th = p.kind === 'xmas_snow' ? 6 : 5;
            const cpts = [a, b, [b[0] - nx * th, b[1] - ny * th], [a[0] - nx * th, a[1] - ny * th]];
            caps.push({ pts: cpts, col: isCandy ? '#ffda24' : '#ffffff', col2: isCandy ? '#da2424' : '#b6daff', bbox: bb(cpts) });
          } else {
            const th = p.kind === 'snow' ? 6 : 4;
            const col = isNight ? (p.kind === 'snow' ? '#f4eeff' : '#dceaff') : (p.kind === 'snow' ? '#ffffff' : '#dcecff');
            const col2 = isNight ? (p.kind === 'snow' ? '#d4c0ff' : '#9488e8') : (p.kind === 'snow' ? '#e8f4ff' : '#9cc4ff');
            caps.push({ pts: [a, b, [b[0] - nx * th, b[1] - ny * th], [a[0] - nx * th, a[1] - ny * th]], col, col2, bbox: bb([a, b]) });
          }
        } else if (ny > 0.6 && p.kind !== 'snow' && p.kind !== 'xmas_snow') {
          frost.push({ pts: [a, b, [b[0] - nx * 3, b[1] - ny * 3], [a[0] - nx * 3, a[1] - ny * 3]], bbox: bb([a, b]) });
          let d = 10 + G.hash(a[0], a[1]) * 10;
          while (d < len - 6) {
            const k = G.hash(Math.round(a[0] + d), Math.round(a[1]));
            const px = a[0] + tx * d, py = a[1] + ty * d;
            const hgt = isLava ? (9 + k * 17) : (isXmas ? (6 + k * 10) : (8 + k * 16));
            const wd = isLava ? (4 + k * 4.5) : (3 + k * 4);
            teeth.push({ pts: [[px - tx * wd, py - ty * wd], [px + tx * wd, py + ty * wd], [px + nx * hgt, py + ny * hgt]], bbox: { x1: px - wd, y1: Math.min(py, py + ny * hgt), x2: px + wd, y2: Math.max(py, py + ny * hgt) } });
            d += 18 + k * 22;
          }
        }
      }
    }
    for (const c of level.decor) {
      if (c.type === 'crystal') {
        const s = c.size || 12, k = G.hash(c.x, c.y);
        const tris = [];
        const spire = (ox, hgt, wd, col, col2) => tris.push({ pts: [[c.x + ox - wd, c.y], [c.x + ox + wd, c.y], [c.x + ox + wd * 0.2, c.y - hgt]], col, col2 });
        if (customTheme) {
          const gc = (customTheme.lighting && customTheme.lighting.glowColor) || customTheme.palette.loopRim;
          const baseC = customTheme.palette.accent[0] || '#4891DA';
          const hiC = customTheme.palette.cap[0] || '#FFFFFF';
          spire(-s * 0.6, s * 0.9, s * 0.3, baseC, gc);
          spire(s * 0.5, s * 0.7, s * 0.25, customTheme.palette.accent[1] || baseC, hiC);
          spire(k * 2 - 1, s * 1.4, s * 0.38, gc, '#FFFFFF');
          crystals.push({ tris, glow: true, glowCol: gc, cx: c.x, cy: c.y - s * 0.55, r: s * 1.15, bbox: { x1: c.x - s * 1.2, y1: c.y - s * 1.6, x2: c.x + s * 1.2, y2: c.y + 2 } });
        } else if (isNight) {
          spire(-s * 0.6, s * 0.9, s * 0.3, '#6c40c4', '#d0a8ff');
          spire(s * 0.5, s * 0.7, s * 0.25, '#4c8cf0', '#a8e4ff');
          spire(k * 2 - 1, s * 1.4, s * 0.38, '#8cc8ff', '#f0e8ff');
          crystals.push({ tris, glow: true, glowIce: true, cx: c.x, cy: c.y - s * 0.55, r: s * 1.15, bbox: { x1: c.x - s * 1.2, y1: c.y - s * 1.6, x2: c.x + s * 1.2, y2: c.y + 2 } });
        } else {
          spire(-s * 0.6, s * 0.9, s * 0.3, '#78b8ff', '#c8ecff');
          spire(s * 0.5, s * 0.7, s * 0.25, '#58a0f8', '#b0e0ff');
          spire(k * 2 - 1, s * 1.4, s * 0.38, '#90ccff', '#e8f8ff');
          crystals.push({ tris, bbox: { x1: c.x - s, y1: c.y - s * 1.5, x2: c.x + s, y2: c.y } });
        }
      } else if (c.type === 'lava_crystal') {
        const s = c.size || 14, k = G.hash(c.x, c.y);
        const tris = [];
        const spire = (ox, hgt, wd, col, col2) => tris.push({ pts: [[c.x + ox - wd, c.y], [c.x + ox + wd, c.y], [c.x + ox + wd * 0.15, c.y - hgt]], col, col2 });
        spire(-s * 0.62, s * 0.95, s * 0.34, '#e85018', '#ff9820');
        spire(s * 0.55, s * 0.78, s * 0.28, '#c83410', '#ff9820');
        const mx = k * 2 - 1;
        spire(mx, s * 1.45, s * 0.42, '#ff9820', '#ffe878');
        tris.push({ pts: [[c.x + mx - s * 0.14, c.y - s * 0.08], [c.x + mx + s * 0.08, c.y - s * 0.08], [c.x + mx + s * 0.04, c.y - s * 1.24]], col: '#ffe878', col2: '#fff8c0' });
        crystals.push({ tris, glow: true, cx: c.x, cy: c.y - s * 0.55, r: s * 1.05, bbox: { x1: c.x - s * 1.2, y1: c.y - s * 1.6, x2: c.x + s * 1.2, y2: c.y + 2 } });
      } else if (c.type === 'lava_fall') {
        const w = c.w || 24, h = c.h || 160;
        lavaFalls.push({ x: c.x, y: c.y, w, h, bbox: { x1: c.x - 4, y1: c.y, x2: c.x + w + 4, y2: c.y + h } });
      }
    }
    return {
      caps, teeth, frost, crystals, edges, lavaFalls,
      frostCol: customTheme ? (customTheme.palette.rock[2] || customTheme.palette.cap[0]) : (isLava ? '#882818' : (isXmas ? '#006d24' : (isNight ? '#b8a8f0' : '#b8dcff'))),
      teethFill: customTheme ? (customTheme.palette.rock[1] || customTheme.palette.accent[0]) : (isLava ? '#381c24' : (isXmas ? '#daffff' : (isNight ? '#9ed8ff' : '#a0e0ff'))),
      teethStroke: customTheme ? customTheme.palette.edge : (isLava ? '#783020' : (isXmas ? '#6db6ff' : (isNight ? '#462490' : '#3c78d8'))),
    };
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
      this.darkCanvas = document.createElement('canvas'); this.darkCanvas.width = W; this.darkCanvas.height = H;
      this.darkCtx = this.darkCanvas.getContext('2d');
      this.octx = canvas.getContext('2d');
      const c = this.ctx;
      this.pat = {
        ice: c.createPattern(iceTile(), 'repeat'),
        snow: c.createPattern(snowTile(), 'repeat'),
        rock: c.createPattern(rockTile(), 'repeat'),
        basalt: c.createPattern(basaltTile(), 'repeat'),
        magma_rock: c.createPattern(magmaRockTile(), 'repeat'),
        obsidian: c.createPattern(obsidianTile(), 'repeat'),
        lava_rock: c.createPattern(lavaRockTile(), 'repeat'),
      };
      this.nightPat = {
        ice: c.createPattern(nightIceTile(), 'repeat'),
        snow: c.createPattern(nightSnowTile(), 'repeat'),
        rock: c.createPattern(nightRockTile(), 'repeat'),
      };
      const workshopPat = c.createPattern(workshopWoodTile(), 'repeat');
      this.xmasPat = {
        gingerbread: c.createPattern(gingerbreadTile(), 'repeat'),
        xmas_snow: c.createPattern(xmasSnowTile(), 'repeat'),
        workshop: workshopPat,
        candy: c.createPattern(candyStripeTile(), 'repeat'),
        rock: workshopPat,
      };
      this.caveTile = caveTile(); this.mountains = mountainTile(); this.cliffs = cliffTile();
      this.nightCaveTile = nightCaveTile(); this.nightMountains = nightMountainTile(); this.nightCliffs = nightCliffTile();
      this.lavaCaveTile = lavaCaveTile(); this.lavaLakeTile = lavaLakeTile();
      this.xmasFar = xmasVillageFarTile(); this.xmasMid = xmasVillageMidTile(); this.workshopBg = workshopBgTile();
      this.titleClouds = titleCloudsTile(); this.titleIslands = titleIslandsTile();
      this.decoLevel = game.level;
      this.deco = buildDeco(game.level);
      // Classic Ice Cap Act 1 & Title starfield + gentle snowfall
      this.stars = [];
      for (let i = 0; i < 60; i++) this.stars.push([G.hash(i, 1) * 640, G.hash(i, 2) * 140, G.hash(i, 3)]);
      this.flakes = [];
      for (let i = 0; i < 70; i++) this.flakes.push({ x: Math.random() * W, y: Math.random() * H, v: 0.4 + Math.random() * 0.9, d: Math.random() * TAU, s: Math.random() < 0.3 ? 2 : 1 });
      // Nocturnal Ice Cap Act 2 vibrant starfield + 3-layer parallax blizzard snowfield
      this.nightStars = [];
      for (let i = 0; i < 96; i++) {
        this.nightStars.push([G.hash(i, 1) * 640, G.hash(i, 2) * 145, G.hash(i, 3), i % 4, G.hash(i, 4) > 0.84]);
      }
      this.nightFlakes = [];
      for (let i = 0; i < 65; i++) this.nightFlakes.push({ x: Math.random() * W, y: Math.random() * H, v: 0.28 + Math.random() * 0.28, vx: -(0.12 + Math.random() * 0.22), d: Math.random() * TAU, s: 1, layer: 0, px: 0.12 });
      for (let i = 0; i < 65; i++) this.nightFlakes.push({ x: Math.random() * W, y: Math.random() * H, v: 0.65 + Math.random() * 0.55, vx: -(0.32 + Math.random() * 0.42), d: Math.random() * TAU, s: Math.random() < 0.35 ? 2 : 1, layer: 1, px: 0.35 });
      for (let i = 0; i < 45; i++) this.nightFlakes.push({ x: Math.random() * W, y: Math.random() * H, v: 1.35 + Math.random() * 0.95, vx: -(0.95 + Math.random() * 0.95), d: Math.random() * TAU, s: 2, layer: 2, px: 0.65 });
      this.embers = []; for (let i = 0; i < 55; i++) this.embers.push({ x: Math.random() * W, y: Math.random() * H, v: 0.35 + Math.random() * 0.85, d: Math.random() * TAU, s: Math.random() < 0.25 ? 2 : 1, ci: i % 4 });
      this.weatherParticles = [];
      for (let i = 0; i < 72; i++) this.weatherParticles.push({ x: Math.random() * W, y: Math.random() * H, v: 0.6 + Math.random() * 1.4, vx: -0.5 - Math.random() * 0.8, d: Math.random() * TAU, s: Math.random() < 0.35 ? 2 : 1 });
      this.themeCache = new Map();
      this.decoThemeRev = 0;
      this.speedTrails = new Map();
      this.scale = 1; this.resize();
      window.addEventListener('resize', () => this.resize());
    }
    getCustomTheme(level) {
      if (!level || !level.theme || level.theme === 'ice' || level.theme === 'lava' || level.theme === 'xmas') return null;
      const spec = G.Themes && G.Themes[level.theme];
      if (!spec || !G.MakerThemes) return null;
      const rev = (G.ThemeRevisions && G.ThemeRevisions[spec.id]) || 1;
      let entry = this.themeCache.get(spec.id);
      if (!entry || entry.rev !== rev) {
        entry = G.MakerThemes.buildThemeAssets(this.ctx, spec);
        this.themeCache.set(spec.id, entry);
      }
      return entry;
    }
    invalidateTheme(themeId) {
      if (themeId) this.themeCache.delete(themeId);
      else this.themeCache.clear();
      this.decoLevel = null;
    }
    rebuildDeco() {
      this.decoLevel = this.game.level;
      this.decoThemeRev = (G.ThemeRevisions && this.game.level && G.ThemeRevisions[this.game.level.theme]) || 0;
      this.deco = buildDeco(this.game.level);
      this.speedTrails.clear();
    }
    resize() {
      // G.FIXED_SCALE: embed hosts (iframes whose height is derived from content) set this to
      // avoid the innerHeight feedback loop; CSS then handles any down-scaling.
      let availW = window.innerWidth, availH = window.innerHeight;
      if (typeof document !== 'undefined' && document.body && document.body.classList.contains('s3-maker-open')) {
        availW = Math.max(320, availW - 416);
        availH = Math.max(224, availH - 136);
      }
      const s = G.FIXED_SCALE || Math.max(1, Math.floor(Math.min(availW / W, availH / H)));
      this.scale = s; this.canvas.width = W * s; this.canvas.height = H * s;
      if (!G.FIXED_SCALE) { this.canvas.style.width = (W * s) + 'px'; this.canvas.style.height = (H * s) + 'px'; }
      this.octx.imageSmoothingEnabled = false;
    }

    render() {
      const g = this.game, ctx = this.ctx;
      const curRev = (G.ThemeRevisions && g.level && G.ThemeRevisions[g.level.theme]) || 0;
      if (this.decoLevel !== g.level || this.decoThemeRev !== curRev) {
        this.decoLevel = g.level;
        this.decoThemeRev = curRev;
        this.deco = buildDeco(g.level);
        this.prevCamX = g.cam.x;
        this.speedTrails.clear();
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (g.state === 'title') { this.drawTitle(ctx); }
      else {
        const ct = this.getCustomTheme(g.level);
        this.drawBackground(ctx, ct);
        this.drawWorld(ctx, ct);
        this.drawLocationLights(ctx, ct);
        g.camDX = g.cam.x - (this.prevCamX === undefined ? g.cam.x : this.prevCamX); this.prevCamX = g.cam.x;
        const caveMouthX = (g.level && g.level.caveMouthX !== undefined) ? g.level.caveMouthX : 1580;
        if (ct) this.drawCustomWeather(ctx, ct, Math.round(caveMouthX - g.cam.x));
        else if (g.level.theme === 'lava') this.drawEmbers(ctx);
        else this.drawSnow(ctx, Math.round(caveMouthX - g.cam.x));
        if (g.level && g.level.darkMechanic) this.drawDarknessOverlay(ctx);
        if (g.state === 'results') {
          this.drawResults(ctx, ct);
          this.drawHUD(ctx);
        } else {
          this.drawHUD(ctx);
          if (g.titleCardT > 0) this.drawTitleCard(ctx, g.titleCardT, ct);
        }
        if (g.state === 'gameover') this.drawCenter(ctx, ['GAME OVER'], '#f8f8f8');
        if (g.state === 'end') this.drawEndScreen(ctx);
        if (g.paused) this.drawCenter(ctx, ['PAUSE'], '#f8f8f8');
        if (g.debug) this.drawDebug(ctx);
      }
      this.octx.imageSmoothingEnabled = false;
      this.octx.drawImage(this.buf, 0, 0, W * this.scale, H * this.scale);
    }

    // ------------------------------------------------------------ background --
    drawBackground(ctx, ct) {
      const g = this.game, cam = g.cam, f = g.frame;
      if (ct) { this.drawCustomBackground(ctx, ct); return; }
      if (g.level.theme === 'lava') {
        const pulse = 0.5 + 0.5 * Math.sin(f * 0.04);
        // Deep volcanic cavern gradient
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#14040c'); grad.addColorStop(0.55, '#340c14'); grad.addColorStop(1, '#681810');
        ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
        // Pulsing magma underglow visible behind cavern arches
        const ug = ctx.createLinearGradient(0, H * 0.42, 0, H);
        ug.addColorStop(0, 'rgba(255,96,24,0)');
        ug.addColorStop(1, 'rgba(255,104,24,' + (0.15 + pulse * 0.14).toFixed(3) + ')');
        ctx.fillStyle = ug; ctx.fillRect(0, 0, W, H);
        // Subterranean volcanic cavern parallax tiled at 0.35x X and 0.35x Y
        const t = this.lavaCaveTile;
        const ox = ((-cam.x * 0.35) % t.width + t.width) % t.width - t.width;
        const oy = ((-cam.y * 0.35) % t.height + t.height) % t.height - t.height;
        for (let x = ox; x < W; x += t.width) {
          for (let y = oy; y < H; y += t.height) ctx.drawImage(t, Math.round(x), Math.round(y));
        }
        // Shimmering molten magma horizon & lavaLakeTile band near bottom of viewport (0.55x scroll)
        const lake = this.lavaLakeTile;
        const depthT = clamp((cam.y + H) / (g.level.lavaBgY || 1280), 0, 1.15);
        const lakeY = Math.round(H - 26 - depthT * 26);
        const hg = ctx.createLinearGradient(0, lakeY - 28, 0, lakeY + 4);
        hg.addColorStop(0, 'rgba(255,80,16,0)');
        hg.addColorStop(1, 'rgba(255,136,32,' + (0.28 + pulse * 0.18).toFixed(3) + ')');
        ctx.fillStyle = hg; ctx.fillRect(0, lakeY - 28, W, 32);
        const loxBase = cam.x * 0.55 + f * 0.25, lw = lake.width;
        for (let strip = 0; strip < 8; strip++) {
          const sy = strip * 8;
          const wave = Math.round(Math.sin(f * 0.05 + strip * 0.9) * (1.5 + strip * 0.35));
          const lox = ((-(loxBase + strip * 6 + wave)) % lw + lw) % lw - lw;
          for (let x = lox; x < W; x += lw) ctx.drawImage(lake, 0, sy, lw, 8, Math.round(x), lakeY + sy, lw, 8);
        }
        if (lakeY + lake.height < H) { ctx.fillStyle = '#580c0c'; ctx.fillRect(0, lakeY + lake.height, W, H - (lakeY + lake.height)); }
        // Subtle crimson heat-haze gradient
        const hz = ctx.createLinearGradient(0, 0, 0, H);
        hz.addColorStop(0, 'rgba(20,4,12,0.32)');
        hz.addColorStop(0.5, 'rgba(120,24,16,0.06)');
        hz.addColorStop(1, 'rgba(220,56,16,' + (0.14 + pulse * 0.08).toFixed(3) + ')');
        ctx.fillStyle = hz; ctx.fillRect(0, 0, W, H);
        return;
      }
      if (g.level.theme === 'xmas') {
        const isNight = !!(g.level && g.level.night);
        const grad = ctx.createLinearGradient(0, 0, 0, H);
        if (isNight) {
          // Starry Christmas Eve midnight sky (Act 2 exterior)
          grad.addColorStop(0, '#04041c');
          grad.addColorStop(0.45, '#0c1444');
          grad.addColorStop(1, '#1c2c6c');
        } else {
          // Cozy Gingerbread Village twilight sky with warm festive horizon (Act 1)
          grad.addColorStop(0, '#0c1040');
          grad.addColorStop(0.42, '#28246c');
          grad.addColorStop(0.76, '#5c3478');
          grad.addColorStop(1, '#b66874');
        }
        ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

        const caveMouthX = (g.level && g.level.caveMouthX !== undefined) ? g.level.caveMouthX : 99999;
        const caveX = Math.round(caveMouthX - cam.x);
        if (caveX > 0) {
          const outW = Math.min(W, caveX);
          // Twinkling winter stars
          const starCols = ['#ffffff', '#ffff91', '#daffff', '#ff91b6'];
          for (const s of this.nightStars) {
            const sx = ((s[0] - cam.x * 0.05) % 640 + 640) % 640 - 160;
            const sy = ((s[1] - cam.y * 0.03) % 128 + 128) % 128;
            if (sx < 0 || sx >= outW || sy < 0 || sy >= H) continue;
            const phase = ((f >> 3) + Math.floor(s[2] * 11)) % 11;
            if (phase === 0) continue;
            ctx.fillStyle = starCols[s[3] || 0];
            ctx.fillRect(Math.round(sx), Math.round(sy), s[4] ? 2 : 1, s[4] ? 2 : 1);
          }
          // Glowing crescent/full winter moon
          const mx = Math.round(258 - (cam.x * 0.015) % 90), my = 38;
          ctx.save(); ctx.beginPath(); ctx.rect(0, 0, outW, H); ctx.clip();
          const mGlow = ctx.createRadialGradient(mx, my, 8, mx, my, 34);
          mGlow.addColorStop(0, 'rgba(255,255,180,0.34)');
          mGlow.addColorStop(1, 'rgba(255,255,180,0)');
          ctx.fillStyle = mGlow; ctx.beginPath(); ctx.arc(mx, my, 34, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ffffda'; ctx.beginPath(); ctx.arc(mx, my, 13, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(mx - 2, my - 2, 10, 0, TAU); ctx.fill();

          // Festive emerald / gold / crimson Christmas aurora ribbons (especially bright at midnight)
          ctx.lineCap = 'round';
          const aCols = isNight ? ['#24da48', '#ffda24', '#ff4848', '#48daff'] : ['#24da48', '#ffda24', '#ff91b6'];
          for (let k = 0; k < aCols.length; k++) {
            const pulse = 0.5 + 0.5 * Math.sin(f * 0.025 + k * 1.4);
            ctx.globalAlpha = (isNight ? 0.14 : 0.09) + pulse * 0.08;
            ctx.lineWidth = 8;
            ctx.strokeStyle = aCols[k];
            ctx.beginPath();
            for (let x = -12; x <= W + 12; x += 16) {
              const y = 20 + k * 12 + Math.sin((x + cam.x * 0.16) * 0.018 + f * 0.014 + k) * 9;
              if (x === -12) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
          ctx.globalAlpha = 1;

          // Real Santa & Reindeer Sleigh silhouette gliding peacefully across the sky!
          if (G.sprites && G.sprites.santa_sky_sleigh) {
            const sleighX = ((f * 0.35 - cam.x * 0.04) % (W + 120) + (W + 120)) % (W + 120) - 60;
            const sleighY = 44 + Math.sin(f * 0.03) * 6;
            G.blit(ctx, 'santa_sky_sleigh', sleighX, sleighY);
          }
          ctx.restore();

          // Far snow-dusted pine mountains & mid cozy glowing Gingerbread Village skyline
          const farY = Math.round(108 - clamp((cam.y - 200) * 0.04, -18, 34));
          this.tileLayer(ctx, this.xmasFar, cam.x * 0.1, farY, caveX);
          if (farY + this.xmasFar.height < H) {
            ctx.fillStyle = '#143844';
            ctx.fillRect(0, farY + this.xmasFar.height, outW, H - (farY + this.xmasFar.height));
          }
          const midY = Math.max(H - this.xmasMid.height, Math.round(142 - (cam.y - 200) * 0.1));
          this.tileLayer(ctx, this.xmasMid, cam.x * 0.28, midY, caveX);
        }

        // Act 2 Interior: Santa's Toy Workshop warm timber backdrop (x >= caveMouthX)
        if (caveX < W) {
          const t = this.workshopBg;
          const ox = ((-cam.x * 0.45) % t.width + t.width) % t.width - t.width;
          const oy = ((-cam.y * 0.45) % t.height + t.height) % t.height - t.height;
          ctx.save(); ctx.beginPath(); ctx.rect(Math.max(0, caveX), 0, W, H); ctx.clip();
          for (let x = ox; x < W; x += t.width) {
            for (let y = oy; y < H; y += t.height) ctx.drawImage(t, Math.round(x), Math.round(y));
          }
          const wg = ctx.createLinearGradient(0, 0, 0, H);
          wg.addColorStop(0, 'rgba(36,12,16,0.22)');
          wg.addColorStop(1, 'rgba(18,8,12,0.44)');
          ctx.fillStyle = wg; ctx.fillRect(0, 0, W, H);
          ctx.restore();
        }
        return;
      }
      const isNight = !!(g.level && g.level.night);
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      if (isNight) {
        // Nighttime snowy purple & black Ice Cap Act 2 atmosphere
        grad.addColorStop(0, '#04020b');
        grad.addColorStop(0.36, '#120624');
        grad.addColorStop(0.72, '#28104e');
        grad.addColorStop(1, '#461b76');
      } else {
        // Classic bright sky-blue Ice Cap Act 1 atmosphere
        grad.addColorStop(0, '#0c1448');
        grad.addColorStop(0.5, '#2a3c98');
        grad.addColorStop(1, '#6e8ce0');
      }
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      const caveMouthX = (g.level && g.level.caveMouthX !== undefined) ? g.level.caveMouthX : 1580;
      const caveX = Math.round(caveMouthX - cam.x);          // cave begins here (world-locked)
      if (caveX > 0) {
        const outW = Math.min(W, caveX);
        if (isNight) {
          // vibrant twinkling starfield with lavender/cyan tints (vertically wrapped for deep outdoor terrain)
          const starCols = ['#ffffff', '#e8dcff', '#a8ecff', '#df9eff'];
          for (const s of this.nightStars) {
            const sx = ((s[0] - cam.x * 0.05) % 640 + 640) % 640 - 160;
            const sy = ((s[1] - cam.y * 0.04) % 145 + 145) % 145;
            if (sx < 0 || sx >= outW || sy < 0 || sy >= H) continue;
            const phase = ((f >> 3) + Math.floor(s[2] * 11)) % 11;
            if (phase === 0) continue;
            const rx = Math.round(sx), ry = Math.round(sy);
            ctx.fillStyle = starCols[s[3] || 0];
            if (s[4]) {
              ctx.fillRect(rx, ry, 2, 2);
              if (phase === 5) { ctx.fillRect(rx - 1, ry, 4, 1); ctx.fillRect(rx, ry - 1, 1, 4); }
            } else {
              ctx.fillRect(rx, ry, 1, 1);
            }
          }
        } else {
          // classic Ice Cap Act 1 stars
          ctx.fillStyle = '#e8f0ff';
          for (const s of this.stars) {
            const sx = ((s[0] - cam.x * 0.05) % 640 + 640) % 640 - 160, sy = s[1] - cam.y * 0.05;
            if (sx >= 0 && sx < outW && sy >= 0 && sy < H && ((f >> 4) + Math.floor(s[2] * 7)) % 7 !== 0) ctx.fillRect(sx, sy, 1, 1);
          }
        }
        // the Death Egg looming in the far sky (S&K title art; position/parallax in characters/robotnik.js)
        const DE = G.Characters.robotnik && G.Characters.robotnik.deathEgg;
        if (DE && G.sprites[DE.sprite]) {
          const dex = Math.round(DE.x - cam.x * DE.parallaxX);
          const dey = Math.round(DE.y - (cam.y - 200) * DE.parallaxY);
          ctx.save(); ctx.beginPath(); ctx.rect(0, 0, outW, H); ctx.clip();
          if (isNight) {
            const rim = ctx.createRadialGradient(dex, dey, 18, dex, dey, 48);
            rim.addColorStop(0, 'rgba(186,112,255,0.28)');
            rim.addColorStop(0.58, 'rgba(120,56,216,0.14)');
            rim.addColorStop(1, 'rgba(40,16,78,0)');
            ctx.fillStyle = rim;
            ctx.beginPath(); ctx.arc(dex, dey, 48, 0, TAU); ctx.fill();
          }
          G.blit(ctx, DE.sprite, dex, dey);
          ctx.restore();
        }
        // aurora
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, outW, H); ctx.clip();
        ctx.lineCap = 'round';
        if (isNight) {
          // pulsing purple, magenta, and ice-cyan aurora ribbons (clamped vertical parallax stays visible over outdoor Loop 1)
          const auroraOffY = clamp((cam.y - 200) * 0.025, 0, 22);
          const auroraCols = ['#9c38ff', '#e844c8', '#48e4ff', '#b868ff'];
          for (let k = 0; k < auroraCols.length; k++) {
            const pulse = 0.5 + 0.5 * Math.sin(f * 0.024 + k * 1.4);
            ctx.globalAlpha = 0.13 + pulse * 0.12;
            ctx.lineWidth = k === 2 ? 7 : 11;
            ctx.strokeStyle = auroraCols[k];
            ctx.beginPath();
            for (let x = -12; x <= W + 12; x += 14) {
              const y = 24 + k * 13 - auroraOffY
                + Math.sin((x + cam.x * 0.18) * 0.018 + f * 0.012 + k * 1.1) * 11
                + Math.sin(x * 0.045 - f * 0.022 + k) * 4;
              if (x === -12) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
        } else {
          // classic Ice Cap Act 1 cyan-green aurora
          ctx.globalAlpha = 0.18; ctx.lineWidth = 10;
          const cols = ['#40ff90', '#40d0ff', '#c060ff'];
          for (let k = 0; k < 3; k++) {
            ctx.strokeStyle = cols[k]; ctx.beginPath();
            for (let x = -10; x <= W + 10; x += 16) {
              const y = 30 + k * 14 - cam.y * 0.08 + Math.sin((x + cam.x * 0.2) * 0.02 + f * 0.01 + k) * 10 + Math.sin(x * 0.05 - f * 0.02) * 4;
              if (x === -10) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
        }
        ctx.restore();
        // mountains & cliffs (horizontally tiled parallax layers)
        const mImg = isNight ? this.nightMountains : this.mountains;
        const clImg = isNight ? this.nightCliffs : this.cliffs;
        const my = 120 - (cam.y - 200) * 0.05;
        this.tileLayer(ctx, mImg, cam.x * 0.1, my, caveX);
        ctx.fillStyle = isNight ? '#180b34' : '#4e68c0';
        if (my + 160 < H) ctx.fillRect(0, Math.round(my + 160), outW, H - Math.round(my + 160));
        const cliffY = isNight ? Math.max(H - clImg.height, 170 - (cam.y - 200) * 0.15) : (170 - (cam.y - 200) * 0.15);
        this.tileLayer(ctx, clImg, cam.x * 0.3, cliffY, caveX);
      }
      if (caveX < W) {
        // cave backdrop, parallax 0.5 in both axes, tiled
        const t = isNight ? this.nightCaveTile : this.caveTile;
        const ox = ((-cam.x * 0.5) % t.width + t.width) % t.width - t.width;
        const oy = ((-cam.y * 0.5) % t.height + t.height) % t.height - t.height;
        ctx.save(); ctx.beginPath(); ctx.rect(Math.max(0, caveX), 0, W, H); ctx.clip();
        for (let x = ox; x < W; x += t.width) for (let y = oy; y < H; y += t.height) ctx.drawImage(t, Math.round(x), Math.round(y));
        // a darker gradient toward the floor adds depth
        const cg = ctx.createLinearGradient(0, 0, 0, H);
        if (isNight) { cg.addColorStop(0, 'rgba(6,2,18,0)'); cg.addColorStop(1, 'rgba(6,2,18,0.56)'); }
        else { cg.addColorStop(0, 'rgba(10,14,40,0)'); cg.addColorStop(1, 'rgba(10,14,40,0.45)'); }
        ctx.fillStyle = cg; ctx.fillRect(0, 0, W, H);
        ctx.restore();
        // entrance shadow
        if (caveX > -40) {
          if (isNight) {
            const sg = ctx.createLinearGradient(caveX - 40, 0, caveX + 28, 0);
            sg.addColorStop(0, 'rgba(8,2,20,0)'); sg.addColorStop(1, 'rgba(8,2,20,0.72)');
            ctx.fillStyle = sg; ctx.fillRect(caveX - 40, 0, 68, H);
          } else {
            const sg = ctx.createLinearGradient(caveX - 40, 0, caveX + 24, 0);
            sg.addColorStop(0, 'rgba(12,20,72,0)'); sg.addColorStop(1, 'rgba(12,20,72,0.6)');
            ctx.fillStyle = sg; ctx.fillRect(caveX - 40, 0, 64, H);
          }
        }
      }
    }
    tileLayer(ctx, img, scrollX, y, maxX) {
      const w = img.width; const ox = ((-scrollX) % w + w) % w - w;
      y = Math.round(y);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, Math.min(W, maxX), H); ctx.clip();
      for (let x = ox; x < W; x += w) ctx.drawImage(img, Math.round(x), y);
      ctx.restore();
    }
    drawCustomBackground(ctx, ct) {
      const g = this.game, cam = g.cam, f = g.frame;
      const th = ct.theme, P = th.palette, bd = th.backdrop || {};
      const sky = P.sky || ['#002491', '#246DDA', '#91DAFF'];
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, sky[0]);
      grad.addColorStop(0.52, sky[1] || sky[0]);
      grad.addColorStop(1, sky[2] || sky[1] || sky[0]);
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

      const mode = bd.mode || 'outdoor';
      const caveMouthX = mode === 'cavern' ? -9999 : (mode === 'hybrid' ? (g.level.caveMouthX !== undefined ? g.level.caveMouthX : (bd.caveMouthX || 3200)) : 999999);
      const caveX = Math.round(caveMouthX - cam.x);

      if (caveX > 0) {
        const outW = Math.min(W, caveX);
        if (bd.stars) {
          ctx.fillStyle = '#FFFFFF';
          for (const s of this.stars) {
            const sx = ((s[0] - cam.x * 0.05) % 640 + 640) % 640 - 160;
            const sy = ((s[1] - cam.y * 0.03) % 130 + 130) % 130;
            if (sx >= 0 && sx < outW && ((f >> 4) + Math.floor(s[2] * 7)) % 7 !== 0) ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1);
          }
        }
        // Celestial body
        const cel = bd.celestial || 'none';
        if (cel !== 'none') {
          const cx = Math.round(236 - (cam.x * 0.02) % 140), cy = 44;
          ctx.save(); ctx.beginPath(); ctx.rect(0, 0, outW, H); ctx.clip();
          if (cel === 'death_egg' && G.sprites.death_egg) {
            G.blit(ctx, 'death_egg', cx, cy);
          } else if (cel === 'sun') {
            ctx.fillStyle = 'rgba(255,240,140,0.22)'; ctx.beginPath(); ctx.arc(cx, cy, 32, 0, TAU); ctx.fill();
            ctx.fillStyle = '#FFDA48'; ctx.beginPath(); ctx.arc(cx, cy, 18, 0, TAU); ctx.fill();
            ctx.fillStyle = '#FFFFB6'; ctx.beginPath(); ctx.arc(cx - 3, cy - 3, 12, 0, TAU); ctx.fill();
          } else if (cel === 'moon') {
            ctx.fillStyle = 'rgba(200,232,255,0.2)'; ctx.beginPath(); ctx.arc(cx, cy, 26, 0, TAU); ctx.fill();
            ctx.fillStyle = '#DAFFFF'; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, TAU); ctx.fill();
            ctx.fillStyle = sky[0]; ctx.beginPath(); ctx.arc(cx + 6, cy - 3, 12, 0, TAU); ctx.fill();
          } else if (cel === 'planet_ring') {
            ctx.fillStyle = P.accent[0] || '#9148DA'; ctx.beginPath(); ctx.arc(cx, cy, 15, 0, TAU); ctx.fill();
            ctx.strokeStyle = P.loopRim || '#FFDA48'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.ellipse(cx, cy + 2, 28, 7, -0.25, 0, TAU); ctx.stroke();
          }
          ctx.restore();
        }
        if (bd.clouds && this.titleClouds) {
          this.tileLayer(ctx, this.titleClouds, cam.x * 0.06 + f * 0.12, 28, caveX);
        }
        if (bd.aurora) {
          ctx.save(); ctx.beginPath(); ctx.rect(0, 0, outW, H); ctx.clip();
          ctx.lineCap = 'round';
          const aCols = [P.loopRim || '#48FFFF', P.cap[0] || '#48FF91', P.accent[2] || '#DA6DFF'];
          for (let k = 0; k < 3; k++) {
            ctx.globalAlpha = 0.16; ctx.lineWidth = 9; ctx.strokeStyle = aCols[k];
            ctx.beginPath();
            for (let x = -12; x <= W + 12; x += 16) {
              const y = 26 + k * 14 + Math.sin((x + cam.x * 0.16) * 0.02 + f * 0.015 + k) * 9;
              if (x === -12) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
          }
          ctx.restore();
        }
        const farY = Math.round(108 - clamp((cam.y - 200) * 0.04, -20, 36));
        this.tileLayer(ctx, ct.farImg, cam.x * 0.12, farY, caveX);
        if (farY + ct.farImg.height < H) {
          ctx.fillStyle = P.rock[0] || '#242448';
          ctx.fillRect(0, farY + ct.farImg.height, outW, H - (farY + ct.farImg.height));
        }
        const midY = Math.round(154 - clamp((cam.y - 200) * 0.1, -30, 56));
        this.tileLayer(ctx, ct.midImg, cam.x * 0.3, Math.max(H - ct.midImg.height, midY), caveX);
      }

      if (caveX < W) {
        const t = ct.caveImg;
        const ox = ((-cam.x * 0.45) % t.width + t.width) % t.width - t.width;
        const oy = ((-cam.y * 0.45) % t.height + t.height) % t.height - t.height;
        ctx.save(); ctx.beginPath(); ctx.rect(Math.max(0, caveX), 0, W, H); ctx.clip();
        for (let x = ox; x < W; x += t.width) for (let y = oy; y < H; y += t.height) ctx.drawImage(t, Math.round(x), Math.round(y));
        ctx.restore();
      }

      if (bd.liquidHorizon) {
        const lh = bd.liquidHorizon;
        const ly = H - 34;
        const lg = ctx.createLinearGradient(0, ly, 0, H);
        lg.addColorStop(0, lh.colorTop); lg.addColorStop(1, lh.colorBot);
        ctx.fillStyle = lg; ctx.fillRect(0, ly, W, H - ly);
        ctx.fillStyle = lh.shimmer || '#FFFFFF';
        ctx.fillRect(0, ly, W, 2);
        for (let row = 0; row < 5; row++) {
          const ry = ly + 5 + row * 6;
          const spd = 0.25 + row * 0.18;
          for (let k = 0; k < 6; k++) {
            const rx = ((Math.round(k * 64 + row * 21 - cam.x * (0.2 + row * 0.08) - f * spd) % (W + 32)) + (W + 32)) % (W + 32) - 16;
            ctx.fillRect(rx, ry, 14 + row * 2, 1);
          }
        }
      }
    }

    // ----------------------------------------------------------------- world --
    drawWorld(ctx, ct) {
      const g = this.game, cam = g.cam, L = g.level;
      const isLava = !ct && L.theme === 'lava';
      const isXmas = !ct && L.theme === 'xmas';
      const isNight = !ct && !isLava && !isXmas && !!L.night;
      const vx1 = cam.x - 32, vy1 = cam.y - 32, vx2 = cam.x + W + 32, vy2 = cam.y + H + 32;
      ctx.save(); ctx.translate(-cam.x, -cam.y);
      // terrain polygons
      for (const p of L.polys) {
        if (!p.render || !inView(p.bbox, vx1, vy1, vx2, vy2)) continue;
        path(ctx, p.pts);
        if (ct) {
          ctx.fillStyle = ct.pat[p.kind] || ct.pat.ground;
        } else if (isXmas) {
          ctx.fillStyle = this.xmasPat[p.kind] || this.xmasPat.gingerbread;
        } else {
          const patKey = (isLava && p.kind === 'rock') ? 'lava_rock' : p.kind;
          ctx.fillStyle = (isNight && this.nightPat[patKey]) || this.pat[patKey] || (isLava ? this.pat.basalt : (isNight ? this.nightPat.ice : this.pat.ice));
        }
        ctx.fill();
      }
      ctx.lineWidth = 1;
      for (const e of this.deco.edges) if (inView(e.bbox, vx1, vy1, vx2, vy2)) { ctx.strokeStyle = e.col; ctx.beginPath(); ctx.moveTo(e.a[0], e.a[1]); ctx.lineTo(e.b[0], e.b[1]); ctx.stroke(); }
      // loops (annulus band + outlines); the half in front of the player is drawn later
      for (const lp of L.loops) {
        if (lp.cx + lp.R < vx1 || lp.cx - lp.R > vx2) continue;
        this.drawLoopBand(ctx, lp, 0, ct);
      }
      // decorations
      const D = this.deco;
      for (const c of D.frost) if (inView(c.bbox, vx1, vy1, vx2, vy2)) { path(ctx, c.pts); ctx.fillStyle = D.frostCol; ctx.fill(); }
      for (const t of D.teeth) if (inView(t.bbox, vx1, vy1, vx2, vy2)) { path(ctx, t.pts); ctx.fillStyle = D.teethFill; ctx.fill(); ctx.strokeStyle = D.teethStroke; ctx.stroke(); }
      for (const c of D.caps) if (inView(c.bbox, vx1, vy1, vx2, vy2)) { path(ctx, c.pts); ctx.fillStyle = c.col; ctx.fill(); ctx.strokeStyle = c.col2; ctx.beginPath(); ctx.moveTo(c.pts[3][0], c.pts[3][1]); ctx.lineTo(c.pts[2][0], c.pts[2][1]); ctx.stroke(); }
      // animated falling molten lava columns (behind objects)
      for (const lf of D.lavaFalls) if (inView(lf.bbox, vx1, vy1, vx2, vy2)) this.drawLavaFall(ctx, lf, g.frame);
      for (const c of D.crystals) {
        if (!inView(c.bbox, vx1, vy1, vx2, vy2)) continue;
        if (c.glow) {
          const ga = 0.14 + 0.08 * Math.sin(g.frame * 0.08 + c.cx * 0.05);
          ctx.fillStyle = c.glowCol && G.MakerThemes
            ? G.MakerThemes.hexToRgba(c.glowCol, ga)
            : c.glowIce
              ? ('rgba(136,192,255,' + ga.toFixed(3) + ')')
              : ('rgba(255,140,32,' + ga.toFixed(3) + ')');
          ctx.beginPath(); ctx.arc(c.cx, c.cy, c.r, 0, TAU); ctx.fill();
        }
        for (const t of c.tris) { path(ctx, t.pts); ctx.fillStyle = t.col; ctx.fill(); ctx.strokeStyle = t.col2; ctx.stroke(); }
      }
      // objects (sorted by z, back to front); widen left/top cull by w/h for wide hazards like LavaPool
      const objs = g.objs.filter((o) => !o.dead && (o.x + (o.w || 0)) > vx1 - 64 && o.x < vx2 + 64 && (o.y === undefined || ((o.y + (o.h || 0)) > vy1 - 300 && o.y < vy2 + 300)));
      objs.sort((a, b) => a.z - b.z);
      for (const o of objs) if (o.z <= 0) o.draw(ctx);
      // players: Tails behind Sonic
      this.drawPlayer(ctx, g.tails, ct); this.drawPlayer(ctx, g.sonic, ct);
      for (const o of objs) if (o.z > 0) o.draw(ctx);
      // particles
      for (const q of g.particles) { ctx.fillStyle = q.col; ctx.fillRect(Math.round(q.x), Math.round(q.y), q.sz, q.sz); }
      // loop halves that should cover the player (opposite collision layer)
      for (const lp of L.loops) {
        if (lp.cx + lp.R < vx1 || lp.cx - lp.R > vx2) continue;
        this.drawLoopBand(ctx, lp, g.sonic.layer === 2 ? 1 : 2, ct);
      }
      ctx.restore();
    }
    drawLavaFall(ctx, lf, f) {
      const { x, y, w, h } = lf;
      ctx.save();
      ctx.fillStyle = 'rgba(255,80,16,0.22)';
      ctx.fillRect(x - 2, y, w + 4, h);
      ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
      ctx.fillStyle = '#c82808'; ctx.fillRect(x, y, w, h);
      if (w > 4) { ctx.fillStyle = '#ff5010'; ctx.fillRect(x + 2, y, w - 4, h); }
      const segH = 28, cols = Math.max(2, Math.floor(w / 5));
      ctx.fillStyle = '#ffa820';
      for (let i = 0; i < cols; i++) {
        const sx = x + 2 + Math.floor(((i + 0.5) / cols) * Math.max(1, w - 4));
        const speed = 2 + (i % 3) * 0.7, phase = Math.floor(G.hash(x, i) * segH);
        const offset = Math.floor((f * speed + phase) % segH), sw = i % 2 === 0 ? 2 : 1;
        for (let sy = y - segH + offset; sy < y + h; sy += segH) ctx.fillRect(sx, sy, sw, 14 + (i % 2) * 4);
      }
      const coreSeg = 36, coreCols = Math.max(1, Math.floor(w / 10));
      const cx0 = x + Math.floor(w * 0.28), cw = Math.max(2, Math.floor(w * 0.44));
      ctx.fillStyle = '#fff080';
      for (let i = 0; i < coreCols; i++) {
        const sx = cx0 + Math.floor(((i + 0.5) / coreCols) * cw);
        const phase = Math.floor(G.hash(x + 7, i) * coreSeg);
        const offset = Math.floor((f * 3.2 + phase) % coreSeg);
        for (let sy = y - coreSeg + offset; sy < y + h; sy += coreSeg) ctx.fillRect(sx, sy, 2, 10 + (i % 2) * 4);
      }
      // Top pouring rim + bottom splash foam
      ctx.fillStyle = '#ffa820'; ctx.fillRect(x + 1, y, Math.max(1, w - 2), 3);
      const foam = 3 + ((f >> 2) & 1);
      ctx.fillStyle = '#ffa820'; ctx.fillRect(x, y + h - foam, w, foam);
      ctx.fillStyle = '#fff080';
      for (let px = x + 2 + ((f >> 2) % 4); px < x + w - 2; px += 6) ctx.fillRect(px, y + h - foam - 1, 2, 2);
      ctx.restore();
    }
    // which: 0 = whole band, 1 = right half (layer A geometry), 2 = left half (layer B geometry)
    drawLoopBand(ctx, lp, which, ct) {
      const { cx, cy, r, R } = lp;
      const isLava = !ct && this.game.level.theme === 'lava';
      const isXmas = !ct && this.game.level.theme === 'xmas';
      const isNight = !ct && !isLava && !isXmas && !!this.game.level.night;
      ctx.save();
      if (which) { ctx.beginPath(); if (which === 1) ctx.rect(cx, cy - R - 2, R + 2, 2 * R + 4); else ctx.rect(cx - R - 2, cy - R - 2, R + 2, 2 * R + 4); ctx.clip(); }
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.arc(cx, cy, r, 0, TAU, true);
      if (ct) {
        const P = ct.theme.palette;
        ctx.fillStyle = ct.pat.accent || ct.pat.ground; ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
        for (let k = 0; k < 12; k++) { const a = k * TAU / 12; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4)); ctx.lineTo(cx + Math.cos(a) * (R - 4), cy + Math.sin(a) * (R - 4)); ctx.stroke(); }
        ctx.strokeStyle = P.loopRim || '#FFDA48'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, TAU); ctx.stroke();
        ctx.lineWidth = 1; ctx.strokeStyle = P.edge || '#000024'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
        ctx.strokeStyle = P.cap[0] || '#FFFFFF'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R - 2, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
        ctx.lineWidth = 1; ctx.strokeStyle = P.edge || '#000024'; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, TAU); ctx.stroke();
      } else if (isXmas) {
        // Iconic Candy Cane red-and-white diagonal striped loop with golden tinsel rim & snow cap
        ctx.fillStyle = this.xmasPat.candy; ctx.fill();
        ctx.strokeStyle = 'rgba(109,0,0,0.4)'; ctx.lineWidth = 2;
        for (let k = 0; k < 12; k++) { const a = k * TAU / 12; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4)); ctx.lineTo(cx + Math.cos(a) * (R - 4), cy + Math.sin(a) * (R - 4)); ctx.stroke(); }
        ctx.strokeStyle = '#ffda24'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#ffff91'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r + 1.5, 0, TAU); ctx.stroke();
        ctx.lineWidth = 1; ctx.strokeStyle = '#6d0000'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R - 2, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
        ctx.lineWidth = 1; ctx.strokeStyle = '#6d0000'; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, TAU); ctx.stroke();
      } else if (isLava) {
        ctx.fillStyle = this.pat.obsidian; ctx.fill();
        // volcanic rib spokes for depth
        ctx.strokeStyle = 'rgba(20,8,16,0.65)'; ctx.lineWidth = 3;
        for (let k = 0; k < 12; k++) { const a = k * TAU / 12; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4)); ctx.lineTo(cx + Math.cos(a) * (R - 4), cy + Math.sin(a) * (R - 4)); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(216,88,32,0.38)'; ctx.lineWidth = 1;
        for (let k = 0; k < 12; k++) { const a = k * TAU / 12 + 0.04; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r + 5), cy + Math.sin(a) * (r + 5)); ctx.lineTo(cx + Math.cos(a) * (R - 5), cy + Math.sin(a) * (R - 5)); ctx.stroke(); }
        // glowing molten-amber inner running rim + dark outline
        ctx.strokeStyle = '#ff9028'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#ffe070'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(cx, cy, r + 1.5, 0, TAU); ctx.stroke();
        ctx.lineWidth = 1; ctx.strokeStyle = '#100814'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
        // outer dome rim + dark outline (upper half only; lower half is buried in the floor)
        ctx.strokeStyle = '#c84820'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R - 2, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
        ctx.lineWidth = 1; ctx.strokeStyle = '#100814'; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, TAU); ctx.stroke();
      } else if (isNight) {
        ctx.fillStyle = this.nightPat.ice; ctx.fill();
        // inner running surface outline + frosty lavender-ice inner rim
        ctx.lineWidth = 1; ctx.strokeStyle = '#1d1852'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#e8dcff'; ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, TAU); ctx.lineWidth = 3; ctx.stroke();
        // outer dome outline (upper half only; the lower half is buried in the floor)
        ctx.lineWidth = 1; ctx.strokeStyle = '#1d1852'; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI, TAU); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R - 2, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
        // spokes for depth
        ctx.strokeStyle = 'rgba(20,10,64,0.44)'; ctx.lineWidth = 2;
        for (let k = 0; k < 12; k++) { const a = k * TAU / 12; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r + 4), cy + Math.sin(a) * (r + 4)); ctx.lineTo(cx + Math.cos(a) * (R - 4), cy + Math.sin(a) * (R - 4)); ctx.stroke(); }
      } else {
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
      }
      ctx.restore();
    }

    // --------------------------------------------------------------- players --
    drawPlayer(ctx, p, ct) {
      const g = this.game;
      if (p.invuln > 0 && !p.hurt && !p.dead && (g.frame & 2)) return;
      const name = G.spriteName(p, g.frame);   // frame from the character's anims (characters/registry.js)
      const flip = p.facing < 0;
      let angle = p.spriteAngle || 0;
      if (p.boarding && p.grounded) angle = p.angle; // the board hugs the slope smoothly
      // G.blit uses pre-flipped canvases (s.flip) rather than ctx.scale(-1, 1), so canvas rotation is always -angle.
      const rot = angle ? -angle : 0;
      if (p.dead) {
        this.speedTrails.delete(p);
        G.blit(ctx, name, p.x, p.y, { flip });
      } else {
        // Authentic Genesis Speed Shoes trailing sprite afterimages (replaces old placeholder rect)
        const fast = p.speedShoes > 0 && !p.hurt && (Math.abs(p.gsp) > 6 || p.speed > 6);
        let tr = this.speedTrails.get(p);
        if (fast) {
          if (!tr) { tr = { lastFrame: -1, samples: [] }; this.speedTrails.set(p, tr); }
          if (g.frame < tr.lastFrame || (tr.lastFrame >= 0 && g.frame - tr.lastFrame > 4)) tr.samples.length = 0;
          if (tr.lastFrame !== g.frame) {
            tr.lastFrame = g.frame;
            tr.samples.push({ x: p.x, y: p.y, name, flip, rot, frame: g.frame });
            if (tr.samples.length > 8) tr.samples.shift();
          }
          const n = tr.samples.length;
          for (const [lag, alpha] of [[4, 0.22], [2, 0.42]]) {
            const idx = n - 1 - lag;
            if (idx < 0) continue;
            const s = tr.samples[idx];
            if (Math.hypot(p.x - s.x, p.y - s.y) < 4) continue;
            G.blit(ctx, s.name, s.x, s.y, { flip: s.flip, angle: s.rot, alpha });
          }
        } else if (tr) {
          tr.samples.length = 0;
          tr.lastFrame = g.frame;
        }
        G.Renderer.prototype.drawShieldBack.call(this, ctx, p);
        G.blit(ctx, name, p.x, p.y, { flip, angle: rot });
      }
      // spindash dust
      if (p.spindash >= 0) {
        const dir = -p.facing, isLava = !ct && g.level.theme === 'lava';
        const dust = ct && ct.theme.palette && ct.theme.palette.dust;
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = dust ? dust[i % dust.length] : (isLava ? (i % 2 ? '#ffe080' : '#ff8030') : (i % 2 ? '#ffffff' : '#c8e0ff'));
          ctx.fillRect(Math.round(p.x + dir * (10 + ((g.frame * 3 + i * 7) % 18))), Math.round(p.y + 12 - ((g.frame + i * 5) % 6)), 3, 3);
        }
      }
      // 7 Chaos Emeralds swirling around Sonic during Super transformation
      if (p.transforming > 0) {
        const tf = (p.abilities.superForm && p.abilities.superForm.transformFrames) || 40;
        const prog = 1 - p.transforming / tf;
        const rad = 26 * (1 - prog * 0.55);
        for (let i = 0; i < 7; i++) {
          const a = prog * TAU * 2.5 + i * (TAU / 7);
          G.blit(ctx, 'emerald' + i, p.x + Math.cos(a) * rad, p.y - 4 + Math.sin(a) * rad * 0.65);
        }
      }
      G.Renderer.prototype.drawShieldFront.call(this, ctx, p);
    }
    // Authentic S3K 3D-layered elemental shields: back pass renders behind Sonic, front pass in front.
    drawShieldBack(ctx, p) {
      if (!p.shield || p.dead || p.super) return;
      const f = this.game.frame;
      if (p.shield === 'flame' && p.flameDashTimer === 0) {
        G.blit(ctx, 'shield_flame_back' + ((f >> 2) % 5), p.x, p.y);
      } else if (p.shield === 'thunder' && p.thunderFlash === 0) {
        const step = (f >> 1) % 10;
        if (step >= 5) {
          G.blit(ctx, 'shield_thunder' + (9 - step), p.x, p.y);
        }
      }
    }
    drawShieldFront(ctx, p) {
      if (!p.shield || p.dead || p.super) return;
      const f = this.game.frame;
      if (p.shield === 'bubble') {
        if (p.bubbleBounceAnim > 0) {
          if (p.bubbleBouncing) {
            G.blit(ctx, 'shield_bubble_bounce1', p.x, p.y, { alpha: 0.92 });
          } else if (p.bubbleBounceAnim >= 13) {
            G.blit(ctx, 'shield_bubble_bounce0', p.x, p.y + 4, { alpha: 0.95 });
          } else if (p.bubbleBounceAnim >= 7) {
            G.blit(ctx, 'shield_bubble_bounce1', p.x, p.y, { alpha: 0.92 });
          } else {
            G.blit(ctx, 'shield_bubble_shell', p.x, p.y, { alpha: 0.88 });
            G.blit(ctx, 'shield_bubble2', p.x, p.y, { alpha: 0.9 });
          }
          return;
        }
        // Subtle glossy aquatic sheen inside authentic S3K Bubble Shield rim + animated highlight wave
        ctx.save();
        ctx.fillStyle = 'rgba(72,218,255,0.12)';
        ctx.beginPath(); ctx.arc(Math.round(p.x), Math.round(p.y), 20, 0, TAU); ctx.fill();
        ctx.restore();
        G.blit(ctx, 'shield_bubble_shell', p.x, p.y, { alpha: 0.88 });
        G.blit(ctx, 'shield_bubble' + ((f >> 2) % 5), p.x, p.y, { alpha: 0.92 });
      } else if (p.shield === 'thunder') {
        const step = (f >> 1) % 10;
        if (p.thunderFlash > 0 || (f & 63) < 4) {
          G.blit(ctx, 'shield_thunder_burst' + ((f >> 1) & 1), p.x, p.y);
        } else if (step < 5) {
          G.blit(ctx, 'shield_thunder' + step, p.x, p.y);
        }
      } else if (p.shield === 'flame') {
        if (p.flameDashTimer > 0) {
          G.blit(ctx, 'shield_flame_dash' + ((f >> 1) % 3), p.x, p.y, { flip: p.facing < 0 });
        } else {
          G.blit(ctx, 'shield_flame_front' + (((f >> 2) + 2) % 5), p.x, p.y);
        }
      } else {
        G.blit(ctx, 'shield_bubble_shell', p.x, p.y, { alpha: 0.78 });
      }
    }

    // ------------------------------------------------------------------- HUD --
    drawHUD(ctx) {
      const g = this.game, Y = '#fcda00', S = '#000024';
      const ST = (t, x, y, st, sc, opts) => (G.drawShadedText ? G.drawShadedText(ctx, t, x, y, st, sc || 1, opts) : G.drawText(ctx, t, x, y, Y, S, sc || 1));
      const SR = (t, x, y, st, sc, opts) => ST(t, x - G.textWidth(t, sc || 1), y, st, sc || 1, opts);
      const R = (t, x, y, c) => G.drawText(ctx, t, x - G.textWidth(t), y, c, S);
      // Classic Sega Genesis shaded gold labels + gleaming chrome numerals
      const scoreNumStyle = (g.scoreFlashT > 0 && (g.frame & 4)) ? 'gold' : 'chrome';
      if (g.state === 'results') {
        // Compact open-air top bar shifted clear of the S3&K x Mania left checkered sash
        ST('SCORE', 58, 8, 'gold');
        SR(String(g.score), 174, 8, scoreNumStyle);
        ST('TIME', 190, 8, 'gold');
        SR(g.timeString(), 290, 8, 'chrome');
        // Lives badge shifted clear of lower tapered sash so 50,000-pt 1-UPs stay visible
        G.blit(ctx, 'life_sonic', 38, H - 24);
        ST('SONIC', 58, H - 22, 'gold');
        SR('X' + g.lives, 118, H - 22, 'chrome');
        return;
      }
      const timeLabelStyle = (g.time >= 60 * 60 * 9 && (g.frame & 16)) ? 'crimson' : 'gold';
      const ringsLabelStyle = (g.rings === 0 && (g.frame & 16)) ? 'crimson' : 'gold';
      ST('SCORE', 16, 8, 'gold'); SR(String(g.score), 136, 8, scoreNumStyle);
      ST('TIME', 16, 24, timeLabelStyle); SR(g.timeString(), 136, 24, 'chrome');
      ST('RINGS', 16, 40, ringsLabelStyle); SR(String(g.rings), 136, 40, 'chrome');
      // 7 Chaos Emeralds indicator under RINGS
      const em = g.emeralds !== undefined ? g.emeralds : 7;
      for (let i = 0; i < 7; i++) {
        G.blit(ctx, 'emerald' + i, 20 + i * 10, 56, { alpha: i < em ? 1 : 0.25 });
      }
      // Classic Sonic lives emblem (bottom-left)
      G.blit(ctx, 'life_sonic', 16, H - 24);
      ST('SONIC', 36, H - 22, 'gold'); SR('X' + g.lives, 96, H - 22, 'chrome');
      let badgeY = 8;
      if (g.level && g.level.darkMechanic) {
        const lvl = clamp(g.lightLevel !== undefined ? g.lightLevel : 1, 0, 1);
        const bx = W - 62, by = 18, bw = 52, bh = 6;
        const labelCol = lvl <= 0.15 ? ((g.frame & 8) ? '#ff4040' : '#ff98b0')
          : lvl <= 0.35 ? '#e078ff' : Y;
        R('LIGHT', W - 10, 8, labelCol);
        ctx.fillStyle = '#080418'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = '#201038'; ctx.fillRect(bx, by, bw, bh);
        const fw = Math.round(bw * lvl);
        if (fw > 0) {
          let fillCol, hiCol;
          if (lvl > 0.65) { fillCol = '#fcda00'; hiCol = '#fcfc91'; }
          else if (lvl > 0.35) { fillCol = '#b860ff'; hiCol = '#ebd4ff'; }
          else if (lvl > 0.15) { fillCol = '#e03890'; hiCol = '#ffa0d0'; }
          else { fillCol = (g.frame & 8) ? '#ff3030' : '#901020'; hiCol = '#ff9090'; }
          ctx.fillStyle = fillCol; ctx.fillRect(bx, by, fw, bh);
          ctx.fillStyle = hiCol; ctx.fillRect(bx, by, fw, 2);
        }
        badgeY = 28;
      }
      if (g.sonic.speedShoes > 0) { ST('SPEED', W - 56, badgeY, 'sonicBlue'); badgeY += 14; }
      if (g.sonic.super) ST('SUPER', W - 56, badgeY, (g.frame & 8) ? 'gold' : 'chrome');
    }
    drawTitleCard(ctx, t, ct) {
      // slide in during 150..130, hold, slide out 30..0
      const g = this.game, isLava = !ct && g.level.theme === 'lava', isXmas = !ct && g.level.theme === 'xmas';
      const k = t > 130 ? (t - 130) / 20 : t < 30 ? (30 - t) / 30 : 0;
      const off = Math.round(k * k * 340);
      const zoneTitle = String(g.level.name || 'ICE CAP ZONE').replace(/\s+ZONE$/i, '');
      const actStr = String(g.level.act || 1);
      const bannerW = Math.max(176, G.textWidth(zoneTitle, 2) + 32);
      const tc = ct && ct.theme.palette && ct.theme.palette.titleCard;
      const sideCol = tc ? tc.side : (isLava ? '#200a14' : (isXmas ? '#006d24' : (g.level.night ? '#261056' : '#1838c0')));
      const stripeCol = tc ? tc.stripe : (isLava || isXmas ? '#f8d840' : '#f8f8f8');
      const bannerCol = tc ? tc.banner : (isLava ? '#881818' : (isXmas ? '#da2424' : '#e02020'));
      const trimCol = tc ? tc.trim : (isLava ? '#d84810' : '#f8f8f8');
      const badgeInner = tc ? tc.banner : (isLava ? '#d84810' : (isXmas ? '#da2424' : '#e02020'));
      const shadowCol = tc ? tc.shadow : (isLava ? '#14040c' : (isXmas ? '#002400' : '#101030'));
      ctx.fillStyle = sideCol; ctx.fillRect(W - 112 + off, 0, 112, H);
      ctx.fillStyle = stripeCol; ctx.fillRect(W - 116 + off, 0, 4, H);
      ctx.fillStyle = bannerCol; ctx.fillRect(-off, 72, bannerW, 52);
      ctx.fillStyle = trimCol; ctx.fillRect(-off, 70, bannerW, 2); ctx.fillRect(-off, 124, bannerW, 2);
      G.drawText(ctx, zoneTitle, 16 - off, 78, '#f8f8f8', shadowCol, 2);
      G.drawText(ctx, 'ZONE', bannerW - 72 - off, 102, '#f8d840', shadowCol, 2);
      const bx = W - 56 + off;
      ctx.fillStyle = '#f8d840'; ctx.beginPath(); ctx.arc(bx, 118, 24, 0, TAU); ctx.fill();
      ctx.fillStyle = badgeInner; ctx.beginPath(); ctx.arc(bx, 118, 20, 0, TAU); ctx.fill();
      G.drawText(ctx, 'ACT', bx - 12, 104, '#f8f8f8', shadowCol, 1);
      G.drawText(ctx, actStr, Math.round(bx - G.textWidth(actStr, 2) / 2), 116, '#f8f8f8', shadowCol, 2);
      G.drawText(ctx, 'SONIC &', bx - 28, 160, '#f8f8f8', shadowCol, 1);
      G.drawText(ctx, 'TAILS', bx - 20, 172, '#f8f8f8', shadowCol, 1);
    }
    drawResults(ctx, ct) {
      const g = this.game, r = g.results; if (!r) return;
      const f = g.frame;
      const t = r.animT !== undefined ? r.animT : (r.done ? 999 : g.stateT);
      const ST = (txt, x, y, st, sc, opts) => (G.drawShadedText ? G.drawShadedText(ctx, txt, x, y, st, sc || 1, opts) : G.drawText(ctx, txt, x, y, '#fcda00', '#000024', sc || 1));
      const slideOff = (delay, dur, dist) => {
        const u = clamp((t - delay) / dur, 0, 1);
        const inv = 1 - u;
        return Math.round(inv * inv * inv * dist);
      };
      const easeOutBack = (u) => {
        const c1 = 1.4, c3 = c1 + 1;
        return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2);
      };
      const drawStar = (x, y, arm, col) => {
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(x - arm), Math.round(y), arm * 2 + 1, 1);
        ctx.fillRect(Math.round(x), Math.round(y - arm), 1, arm * 2 + 1);
        if (arm >= 3) ctx.fillRect(Math.round(x - 1), Math.round(y - 1), 3, 3);
      };
      const drawMiniRing = (cx, cy) => {
        const ph = (f >> 2) & 3;
        const rx = [5, 3, 1.5, 3][ph], ry = 5;
        ctx.save();
        ctx.translate(Math.round(cx), Math.round(cy));
        ctx.fillStyle = '#000024';
        ctx.beginPath(); ctx.ellipse(0, 0, rx + 1, ry + 1, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#da9100';
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fcda00';
        ctx.beginPath(); ctx.ellipse(0, -0.5, Math.max(1, rx - 0.6), Math.max(1, ry - 0.8), 0, 0, TAU); ctx.fill();
        if (rx >= 3) {
          ctx.fillStyle = '#000024';
          ctx.beginPath(); ctx.ellipse(0, 0, Math.max(1, rx - 2.2), Math.max(1.5, ry - 2.5), 0, 0, TAU); ctx.fill();
        }
        ctx.fillStyle = '#fcfcb6';
        ctx.fillRect(-Math.max(1, Math.round(rx * 0.5)), -ry + 1, 2, 2);
        ctx.restore();
      };

      const sashOff = slideOff(0, 20, 90);
      const hOff = slideOff(4, 20, 320);
      const r1 = slideOff(14, 18, 280);
      const r2 = slideOff(20, 18, 280);
      const r3 = slideOff(26, 18, 280);

      // 1. S3&K x Sonic Mania left-edge diagonal checkered 4-color Sega sash (live arena stays open!)
      ctx.save();
      ctx.translate(-sashOff, 0);
      ctx.fillStyle = '#002491';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(42, 0); ctx.lineTo(18, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
      ctx.save(); ctx.clip();
      for (let cy = 0; cy < H; cy += 8) for (let cx = 0; cx < 44; cx += 8) {
        if (((cx + cy) >> 3) & 1) { ctx.fillStyle = '#0048da'; ctx.fillRect(cx, cy, 8, 8); }
      }
      ctx.restore();
      const stripe = (dx, sw, col) => {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(42 + dx, 0); ctx.lineTo(42 + dx + sw, 0); ctx.lineTo(18 + dx + sw, H); ctx.lineTo(18 + dx, H); ctx.closePath(); ctx.fill();
      };
      stripe(0, 3, '#00da48');
      stripe(3, 3, '#fcda00');
      stripe(6, 3, '#fc2424');
      ctx.restore();

      // 2. Dynamic italic S3&K x Mania header ("SONIC" + "GOT THROUGH") & slanted crimson zone tag
      const drawBold = G.drawBoldText || ((c, txt, x, y, st, o) => ST(txt, x, y, st, (o && o.scale) || 2));
      drawBold(ctx, 'SONIC', 64 + hOff, 29, 'chrome', { scale: 2, italic: true, outline: '#000024', shX: 2, shY: 2, deepShadow: '#0048da' });
      drawBold(ctx, 'GOT THROUGH', 64 - hOff, 51, 'gold', { scale: 2, italic: true, outline: '#000024', shX: 2, shY: 2, gap: 1 });
      const rawZone = String((g.level && g.level.name) || 'ICE CAP ZONE').toUpperCase();
      const zoneName = rawZone.length > 24 ? rawZone.slice(0, 24) : rawZone;
      const zw = zoneName.length * 6 + 14;
      ctx.fillStyle = '#da0000';
      ctx.beginPath(); ctx.moveTo(68 - hOff, 71); ctx.lineTo(68 + zw - hOff, 71); ctx.lineTo(64 + zw - hOff, 82); ctx.lineTo(64 - hOff, 82); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fcda00'; ctx.fillRect(68 - hOff, 71, zw, 1);
      ST(zoneName, 73 - hOff, 73, 'chrome', 1, { tight: true, shadow: '#480000' });

      // 3. Snap-in Diamond ACT Crest (Emerald + Cobalt + Ring Gold)
      const actNum = String((g.level && g.level.act) || 1);
      const actU = clamp((t - 8) / 18, 0, 1);
      if (actU > 0) {
        const sc = easeOutBack(actU);
        ctx.save(); ctx.translate(274, 48); ctx.scale(sc, sc);
        ctx.fillStyle = '#000024';
        ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(24, 0); ctx.lineTo(0, 22); ctx.lineTo(-24, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#00da48';
        ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(22, 0); ctx.lineTo(0, 20); ctx.lineTo(-22, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#0048da';
        ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(18, 0); ctx.lineTo(0, 16); ctx.lineTo(-18, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fcda00'; ctx.fillRect(-14, -1, 28, 2);
        ST('ACT', -9, -11, 'gold', 1, { tight: true, outline: '#000024' });
        const actW = G.boldTextWidth ? G.boldTextWidth(actNum, 2) : G.textWidth(actNum, 2);
        drawBold(ctx, actNum, -Math.round(actW / 2), -1, 'chrome', { scale: 2, outline: '#000024', shX: 1, shY: 2 });
        ctx.restore();
      }

      // 4. Slanted -14 deg parallelogram speed-tabs + open-air tall 7x10 Genesis arcade numerals
      const drawTall = G.drawTallNumber || ((c, v, rx, y, st) => ST(String(v), rx - G.textWidth(String(v), 1), y, st, 1));
      const drawTab = (label, val, y, off, tabCol, tipCol, numStyle, isRing, isTotal) => {
        const tx = 60 - off, tw = isTotal ? 94 : 112, th = isTotal ? 14 : 12;
        ctx.fillStyle = '#000024';
        ctx.beginPath(); ctx.moveTo(tx + 5, y - 1); ctx.lineTo(tx + tw + 5, y - 1); ctx.lineTo(tx + tw - 1, y + th + 1); ctx.lineTo(tx - 1, y + th + 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = tabCol;
        ctx.beginPath(); ctx.moveTo(tx + 5, y); ctx.lineTo(tx + tw + 4, y); ctx.lineTo(tx + tw - 1, y + th); ctx.lineTo(tx, y + th); ctx.closePath(); ctx.fill();
        ctx.fillStyle = tipCol;
        ctx.beginPath(); ctx.moveTo(tx + 5, y); ctx.lineTo(tx + 21, y); ctx.lineTo(tx + 16, y + th); ctx.lineTo(tx, y + th); ctx.closePath(); ctx.fill();
        // Sweeping glossy sheen across TOTAL tab upon completion
        if (isTotal && r.done) {
          const gx = ((f * 4) % 160) - 20;
          if (gx >= 0 && gx <= tw) {
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.beginPath(); ctx.moveTo(tx + gx + 4, y); ctx.lineTo(tx + gx + 12, y); ctx.lineTo(tx + gx + 7, y + th); ctx.lineTo(tx + gx - 1, y + th); ctx.closePath(); ctx.fill();
          }
        }
        if (isRing) drawMiniRing(tx + 10, y + 6);
        else if (isTotal) drawStar(tx + 10, y + 7, 3, '#fcfcb6');
        else { ctx.fillStyle = '#000024'; ctx.fillRect(tx + 8, y + 3, 5, 6); ctx.fillStyle = '#fcfcb6'; ctx.fillRect(tx + 9, y + 4, 3, 4); }
        ST(label, tx + 25, y + (isTotal ? 3 : 2), isTotal ? 'gold' : 'chrome', 1, { tight: true, shadow: '#000024' });
        const activeTick = !!r.ticking && ((isRing && r.ringBonus > 0) || (!isRing && !isTotal && r.timeBonus > 0) || isTotal);
        drawTall(ctx, val, 290 + off, y + (isTotal ? 2 : 1), numStyle, {
          pop: activeTick ? 1.6 : 0,
          frame: f,
          glintX: (isTotal && r.done && (r.doneFlashT || 0) < 40) ? (220 + (r.doneFlashT || 0) * 2.5) : undefined,
        });
      };
      drawTab('TIME BONUS', r.timeBonus, 89, r1, '#0048da', '#00da48', 'chrome', false, false);
      drawTab('RING BONUS', r.ringBonus, 106, r2, '#0048da', '#fcda00', 'chrome', true, false);
      drawTab('TOTAL', r.total, 127, r3, '#da0000', '#fcda00', 'gold', false, true);

      // 5. Celebratory pixel star bursts emitted on row zero-out & tally completion
      if (r.sparks && r.sparks.length) {
        for (let i = 0; i < r.sparks.length; i++) {
          const q = r.sparks[i];
          drawStar(q.x, q.y, q.life > 12 ? 2 : 1, q.col);
        }
      }

      // 6. Slanted Mania emerald/cobalt "PRESS ENTER" prompt (centered cleanly right of sash)
      if (r.done && (f & 32)) {
        const hasNext = G.LevelList && (g.levelIndex || 0) + 1 < G.LevelList.length;
        const prompt = hasNext ? 'PRESS ENTER - NEXT ZONE' : 'PRESS ENTER';
        const textW = prompt.length * 6;
        const pw = textW + 22, px = Math.round(176 - pw / 2), py = 152;
        ctx.fillStyle = '#00da48';
        ctx.beginPath(); ctx.moveTo(px + 4, py - 2); ctx.lineTo(px + pw, py - 2); ctx.lineTo(px + pw - 4, py + 9); ctx.lineTo(px, py + 9); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#002491';
        ctx.beginPath(); ctx.moveTo(px + 5, py - 1); ctx.lineTo(px + pw - 2, py - 1); ctx.lineTo(px + pw - 5, py + 8); ctx.lineTo(px + 2, py + 8); ctx.closePath(); ctx.fill();
        ST(prompt, px + 11, py, 'chrome', 1, { tight: true, shadow: '#000024' });
      }
    }
    drawEndScreen(ctx) {
      const g = this.game;
      const ST = (t, x, y, st, sc) => (G.drawShadedText ? G.drawShadedText(ctx, t, x, y, st, sc || 1) : G.drawText(ctx, t, x, y, '#fcda00', '#000024', sc || 1));
      ctx.fillStyle = 'rgba(0,8,36,0.72)'; ctx.fillRect(0, 0, W, H);
      // Classic Sonic framed celebration banner
      ctx.fillStyle = 'rgba(0,24,96,0.82)'; ctx.fillRect(24, 42, W - 48, 134);
      ctx.fillStyle = '#0048da'; ctx.fillRect(24, 38, W - 48, 2); ctx.fillRect(24, 178, W - 48, 2);
      ctx.fillStyle = '#da0000'; ctx.fillRect(24, 40, W - 48, 2); ctx.fillRect(24, 176, W - 48, 2);
      ctx.fillStyle = '#fcda00'; ctx.fillRect(24, 42, W - 48, 2); ctx.fillRect(24, 174, W - 48, 2);
      const topLine = (G.LevelList && G.LevelList.length > 1) ? 'ALL ZONES' : 'ICE CAP ZONE';
      ST(topLine, Math.round((W - G.textWidth(topLine, 2)) / 2), 54, 'sonicBlue', 2);
      ST('CLEARED!', Math.round((W - G.textWidth('CLEARED!', 2)) / 2), 76, 'gold', 2);
      // Final Score plaque in Crimson + Gold + Chrome
      ctx.fillStyle = '#000024'; ctx.fillRect(58, 108, 204, 24);
      ctx.fillStyle = '#da0000'; ctx.fillRect(59, 109, 202, 22);
      ctx.fillStyle = '#fcda00'; ctx.fillRect(59, 109, 202, 1); ctx.fillRect(59, 130, 202, 1);
      ctx.fillStyle = '#001448'; ctx.fillRect(156, 112, 100, 16);
      ST('FINAL SCORE', 66, 116, 'gold', 1);
      const scoreStr = String(g.score);
      ST(scoreStr, 252 - G.textWidth(scoreStr, 1), 116, 'chrome', 1);
      if (g.stateT > 60 && (g.frame & 32)) {
        const prompt = 'PRESS ENTER';
        const pw = G.textWidth(prompt, 1) + 20, px = Math.round((W - pw) / 2);
        ctx.fillStyle = '#fcda00'; ctx.fillRect(px, 146, pw, 12);
        ctx.fillStyle = '#0024b6'; ctx.fillRect(px + 1, 147, pw - 2, 10);
        ST(prompt, Math.round((W - G.textWidth(prompt, 1)) / 2), 149, 'chrome', 1);
      }
    }
    drawCenter(ctx, lines, col) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(0, 0, W, H);
      lines.forEach((l, i) => G.drawText(ctx, l, (W - G.textWidth(l)) / 2, 90 + i * 12, col, '#101030'));
    }
    drawTitle(ctx) {
      const g = this.game, f = g.stateT;
      const cx = 160, ringCY = 78;

      // 1. Zone-agnostic classic Sega Genesis sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, 140);
      sky.addColorStop(0, '#001868');
      sky.addColorStop(0.32, '#0c40b8');
      sky.addColorStop(0.68, '#2884ec');
      sky.addColorStop(0.92, '#78c8fc');
      sky.addColorStop(1, '#d8f4ff');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, 142);

      // Subtle twinkling high-altitude stars
      for (let i = 0; i < 24; i++) {
        const s = this.stars[i];
        const sx = Math.round((s[0] * 0.5) % W), sy = Math.round(s[1] * 0.36);
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(f * 0.04 + s[2] * 12));
        ctx.fillStyle = `rgba(224,244,255,${tw.toFixed(2)})`;
        ctx.fillRect(sx, sy, (i % 5 === 0) ? 2 : 1, 1);
      }

      // Scrolling Genesis clouds (two parallax speeds)
      this.tileLayer(ctx, this.titleClouds, f * 0.28, 70, W);
      // Distant checkerboard horizon islands
      this.tileLayer(ctx, this.titleIslands, f * 0.14, 98, W);

      // 2. Classic Genesis shimmering ocean (H-scroll perspective bands)
      const seaY = 140;
      const sea = ctx.createLinearGradient(0, seaY, 0, H);
      sea.addColorStop(0, '#206ce0');
      sea.addColorStop(0.28, '#1448b8');
      sea.addColorStop(0.65, '#0c2c84');
      sea.addColorStop(1, '#061448');
      ctx.fillStyle = sea; ctx.fillRect(0, seaY, W, H - seaY);
      // Crisp horizon surf foam line
      ctx.fillStyle = '#e8f8ff'; ctx.fillRect(0, seaY, W, 2);
      ctx.fillStyle = '#78c8fc'; ctx.fillRect(0, seaY + 2, W, 2);
      // Animated horizontal water glint bars (faster closer to foreground)
      for (let row = 0; row < 14; row++) {
        const ry = seaY + 5 + Math.round(row * row * 0.42 + row * 1.6);
        if (ry >= H) break;
        const spd = 0.25 + row * 0.14;
        const barH = row > 8 ? 2 : 1;
        const col = row < 4 ? '#98e0ff' : row < 9 ? '#58a8fc' : '#3074d8';
        ctx.fillStyle = col;
        for (let k = 0; k < 5; k++) {
          const bw = 10 + ((k * 7 + row * 5) % 18) + row;
          const rx = ((Math.round(k * 72 + row * 29 - f * spd) % (W + 40)) + (W + 40)) % (W + 40) - 20;
          ctx.fillRect(rx, ry, bw, barH);
        }
      }

      // 3. Soft golden emblem backlight halo
      const halo = ctx.createRadialGradient(cx, ringCY, 12, cx, ringCY, 82);
      halo.addColorStop(0, 'rgba(255,240,160,0.42)');
      halo.addColorStop(0.55, 'rgba(96,176,255,0.20)');
      halo.addColorStop(1, 'rgba(24,56,192,0)');
      ctx.fillStyle = halo; ctx.fillRect(cx - 86, 0, 172, 160);

      // 4. Symmetrical Genesis aviation wings behind the Golden Ring
      this.drawTitleWings(ctx, cx, ringCY + 4);

      // 5. Inner royal-blue sunburst disc inside the Golden Ring
      const rx = 56, ry = 46;
      ctx.save();
      ctx.beginPath(); ctx.ellipse(cx, ringCY, rx - 5, ry - 5, 0, 0, TAU); ctx.clip();
      const innerBg = ctx.createRadialGradient(cx, ringCY - 10, 4, cx, ringCY, rx);
      innerBg.addColorStop(0, '#3078f8');
      innerBg.addColorStop(0.6, '#1434a8');
      innerBg.addColorStop(1, '#081458');
      ctx.fillStyle = innerBg; ctx.fillRect(cx - rx, ringCY - ry, rx * 2, ry * 2);
      // Rotating subtle starburst rays inside the emblem
      ctx.fillStyle = 'rgba(136,204,255,0.16)';
      for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * TAU + f * 0.008;
        ctx.beginPath(); ctx.moveTo(cx, ringCY);
        ctx.lineTo(cx + Math.cos(a0) * 70, ringCY + Math.sin(a0) * 70);
        ctx.lineTo(cx + Math.cos(a0 + 0.14) * 70, ringCY + Math.sin(a0 + 0.14) * 70);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();

      // 6. Golden Ring BACK rim (upper half drawn behind characters so quills/ears can pop above!)
      this.drawTitleRingArc(ctx, cx, ringCY, rx, ry, Math.PI * 0.92, Math.PI * 2.08, f);

      // 7. Authentic Sonic & Tails rising triumphantly inside the Golden Ring (2x crisp Genesis art)
      ctx.save();
      // Clip cleanly to the upper sky + inner ring ellipse above the SONIC logo (y <= 92) so
      // quills/ears can pop dramatically above the top ring rim while tails/feet never poke
      // outside the ring sides or behind the letter cutouts.
      ctx.beginPath();
      ctx.rect(cx - rx + 2, 0, (rx - 2) * 2, ringCY + 14);
      ctx.clip();
      // Tails (hovering / wagging beside Sonic on the right side of the ring)
      const tailsFrame = 'tails_idle_wag' + ((f >> 3) % 5);
      const tSp = G.sprites[tailsFrame];
      if (tSp && tSp.flip) {
        const bobT = Math.round(Math.sin(f * 0.08 + 1.2) * 1.5);
        ctx.drawImage(tSp.flip.img, Math.round(cx + 22 - tSp.flip.ax * 2), Math.round(ringCY + 7 + bobT - tSp.flip.ay * 2), tSp.flip.w * 2, tSp.flip.h * 2);
      }
      // Sonic (hero pose cycling victory finger-wave frames on center-left of the ring)
      const vCycle = [0, 1, 2, 3, 2, 1];
      const sonicFrame = 'sonic_victory' + vCycle[(f >> 3) % vCycle.length];
      const sSp = G.sprites[sonicFrame] || G.sprites.sonic_idle;
      if (sSp) {
        const bobS = Math.round(Math.sin(f * 0.08) * 1.5);
        ctx.drawImage(sSp.img, Math.round(cx - 21 - sSp.ax * 2), Math.round(ringCY + 1 + bobS - sSp.ay * 2), sSp.w * 2, sSp.h * 2);
      }
      ctx.restore();

      // 8. Golden Ring FRONT rim (lower half wraps in front of characters' torsos) + ring glint sparkle
      this.drawTitleRingArc(ctx, cx, ringCY, rx, ry, -0.1, Math.PI + 0.1, f);
      // Animated glint sweep & sparkle along the Golden Ring
      const gAng = ((f * 0.045) % TAU);
      const gx = cx + Math.cos(gAng) * rx, gy = ringCY + Math.sin(gAng) * ry;
      if (Math.sin(gAng) < 0.45) G.blit(ctx, 'sparkle' + ((f >> 2) & 3), gx, gy);
      // 7 Chaos Emeralds arranged cleanly in the upper sky crown above the wings
      for (let i = 0; i < 7; i++) {
        const a = Math.PI + 0.48 + (i / 6) * (Math.PI - 0.96);
        const ex = cx + Math.cos(a) * (rx + 16);
        const ey = ringCY + Math.sin(a) * (ry + 16) + Math.sin(f * 0.07 + i * 0.9) * 1.5;
        G.blit(ctx, 'emerald' + i, ex, ey);
      }

      // 9. Bold Genesis-style beveled "SONIC" display lettering across the lower-center emblem
      this.drawBigSonicWord(ctx, cx, 88);

      // 10. Classic crimson folded swallowtail ribbon banner reading "AGENT MAKER"
      this.drawTitleRibbon(ctx, cx, 118, 'AGENT MAKER');

      // 11. Pulsing "PRESS ENTER" callout over the shimmering ocean (outlined for crisp legibility)
      const pressText = 'PRESS ENTER';
      if ((f >> 4) % 3 !== 0) {
        const px = Math.round((W - G.textWidth(pressText)) / 2), py = 162;
        const pCol = (f & 8) ? '#fcfc68' : '#fcfcfc';
        for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) {
          G.drawText(ctx, pressText, px + ox, py + oy, '#040a28');
        }
        G.drawText(ctx, pressText, px, py, pCol, '#081038');
      }

      // 12. Crisp high-contrast bottom controls strip (strictly inside 320px width)
      ctx.fillStyle = 'rgba(4,12,44,0.62)';
      ctx.fillRect(0, 190, W, 34);
      ctx.fillStyle = '#3878d8';
      ctx.fillRect(0, 190, W, 1);
      const h1 = 'ARROWS MOVE  Z JUMP  DOWN+Z SPINDASH';
      const h2 = 'ENTER PAUSE  R RESTART  M MUTE';
      G.drawText(ctx, h1, Math.round((W - G.textWidth(h1)) / 2), 196, '#dcecff', '#040820');
      G.drawText(ctx, h2, Math.round((W - G.textWidth(h2)) / 2), 208, '#98c4fc', '#040820');
    }
    drawTitleWings(ctx, cx, cy) {
      // Symmetrical retro aviation emblem wings (4 swept feather blades per side)
      const feathers = [
        { ox: 44, y0: -26, tipX: 126, tipY: -30, h: 11 },
        { ox: 48, y0: -14, tipX: 116, tipY: -15, h: 10 },
        { ox: 48, y0: -2,  tipX: 102, tipY: -1,  h: 9 },
        { ox: 44, y0: 9,   tipX: 86,  tipY: 11,  h: 8 },
      ];
      for (const side of [-1, 1]) {
        for (const ft of feathers) {
          const pts = [
            [cx + side * ft.ox, cy + ft.y0],
            [cx + side * ft.tipX, cy + ft.tipY],
            [cx + side * (ft.tipX - 10), cy + ft.tipY + ft.h],
            [cx + side * ft.ox, cy + ft.y0 + ft.h + 1],
          ];
          // Outer dark navy outline
          ctx.fillStyle = '#0c1438';
          ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1] - 2);
          ctx.lineTo(pts[1][0] + side * 3, pts[1][1] - 1);
          ctx.lineTo(pts[2][0] + side * 2, pts[2][1] + 2);
          ctx.lineTo(pts[3][0], pts[3][1] + 2);
          ctx.closePath(); ctx.fill();
          // Metallic blue-silver feather body
          const grad = ctx.createLinearGradient(0, cy + ft.y0, 0, cy + ft.y0 + ft.h);
          grad.addColorStop(0, '#f4f8ff');
          grad.addColorStop(0.35, '#88c4ff');
          grad.addColorStop(0.75, '#3468d8');
          grad.addColorStop(1, '#1c3890');
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
          ctx.lineTo(pts[1][0], pts[1][1]);
          ctx.lineTo(pts[2][0], pts[2][1]);
          ctx.lineTo(pts[3][0], pts[3][1]);
          ctx.closePath(); ctx.fill();
          // Crisp top metallic specular rim
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1] + 1); ctx.lineTo(pts[1][0] - side * 2, pts[1][1] + 1); ctx.stroke();
        }
        // Gold clasp hub joining wings to the ring
        ctx.fillStyle = '#482000'; ctx.fillRect(cx + side * 49 - 4, cy - 16, 8, 28);
        ctx.fillStyle = '#fcb400'; ctx.fillRect(cx + side * 49 - 3, cy - 15, 6, 26);
        ctx.fillStyle = '#fcfc68'; ctx.fillRect(cx + side * 49 - 2, cy - 13, 2, 22);
      }
    }
    drawTitleRingArc(ctx, cx, cy, rx, ry, a0, a1, f) {
      // Multi-layered 3D Genesis golden torus stroke
      const strokeArc = (col, lw, ox, oy) => {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'butt';
        ctx.beginPath(); ctx.ellipse(cx + (ox || 0), cy + (oy || 0), rx, ry, 0, a0, a1); ctx.stroke();
      };
      strokeArc('#381400', 14, 0, 1);     // deep outer shadow/outline
      strokeArc('#a84c00', 11, 0, 1);     // dark amber bevel
      strokeArc('#e88c00', 10, 0, 0);     // warm gold base
      strokeArc('#fcb400', 7, 0, -0.5);   // bright Sonic gold mid
      strokeArc('#fcfc48', 3.5, 0, -1.5); // lemon-gold specular crest
      strokeArc('#ffffff', 1.2, 0, -2.5); // white rim glint
      // Animated moving gold highlight gleam
      const sweep = ((f * 0.04) % TAU);
      if (sweep >= a0 && sweep <= a1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, sweep - 0.16, sweep + 0.16); ctx.stroke();
      }
    }
    drawBigSonicWord(ctx, cx, y) {
      // Bold chunky beveled pixel glyphs for "SONIC" (7x8 bitmap per letter, scale 3 -> 21x24 each)
      const BIG = {
        S: ['.######', '#######', '##.....', '.#####.', '..#####', '.....##', '#######', '######.'],
        O: ['.#####.', '#######', '##...##', '##...##', '##...##', '##...##', '#######', '.#####.'],
        N: ['##...##', '###..##', '####.##', '#######', '##.####', '##..###', '##...##', '##...##'],
        I: ['#######', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '#######'],
        C: ['.######', '#######', '##.....', '##.....', '##.....', '##.....', '#######', '.######'],
      };
      const word = 'SONIC', sc = 3, cw = 7 * sc, gap = 4, totalW = word.length * cw + (word.length - 1) * gap;
      const x0 = Math.round(cx - totalW / 2);
      const rowCols = ['#ffffff', '#c8ecff', '#68b4ff', '#3074f8', '#2054d8', '#1c40b8', '#183098', '#2854c8'];
      const paintPass = (ox, oy, colFn) => {
        for (let i = 0; i < word.length; i++) {
          const g = BIG[word[i]], lx = x0 + i * (cw + gap);
          for (let r = 0; r < 8; r++) {
            const fill = typeof colFn === 'function' ? colFn(r) : colFn;
            ctx.fillStyle = fill;
            for (let c = 0; c < 7; c++) {
              if (g[r][c] === '#') ctx.fillRect(lx + c * sc + ox, y + r * sc + oy, sc, sc);
            }
          }
        }
      };
      // Heavy arcade drop shadow + crisp 2px dark navy outline + white inner border + Genesis metallic blue fill
      paintPass(2, 3, '#040818');
      for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, -2], [-2, 2], [2, 2]]) {
        paintPass(ox, oy, '#081030');
      }
      for (const [ox, oy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        paintPass(ox, oy, '#dceeff');
      }
      paintPass(0, 0, (r) => rowCols[r]);
      // Crisp top highlight sheen strip
      paintPass(0, 0, (r) => (r === 0 ? '#ffffff' : 'rgba(0,0,0,0)'));
    }
    drawTitleRibbon(ctx, cx, y, label) {
      // Classic Sega Genesis crimson folded swallowtail ribbon banner
      const frontW = 204, frontH = 24, fx = Math.round(cx - frontW / 2);
      // 1. Left & right fluttering swallowtail back-ends (slightly lower for 3D fold depth)
      const tailY = y + 5, tailH = 20;
      for (const side of [-1, 1]) {
        const innerX = side < 0 ? fx + 10 : fx + frontW - 10;
        const outerX = side < 0 ? fx - 26 : fx + frontW + 26;
        const notchX = side < 0 ? fx - 14 : fx + frontW + 14;
        // Dark border
        ctx.fillStyle = '#24040c';
        ctx.beginPath();
        ctx.moveTo(innerX, tailY - 1);
        ctx.lineTo(outerX + side * 2, tailY - 1);
        ctx.lineTo(notchX + side * 2, tailY + tailH / 2);
        ctx.lineTo(outerX + side * 2, tailY + tailH + 1);
        ctx.lineTo(innerX, tailY + tailH + 1);
        ctx.closePath(); ctx.fill();
        // Crimson tail fill
        ctx.fillStyle = '#98101c';
        ctx.beginPath();
        ctx.moveTo(innerX, tailY);
        ctx.lineTo(outerX, tailY);
        ctx.lineTo(notchX, tailY + tailH / 2);
        ctx.lineTo(outerX, tailY + tailH);
        ctx.lineTo(innerX, tailY + tailH);
        ctx.closePath(); ctx.fill();
        // Gold edge trim on tail
        ctx.strokeStyle = '#e8b028'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(innerX, tailY + 2); ctx.lineTo(outerX - side * 2, tailY + 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(innerX, tailY + tailH - 2); ctx.lineTo(outerX - side * 2, tailY + tailH - 2); ctx.stroke();
        // Fold shadow triangle connecting front ribbon to tail
        ctx.fillStyle = '#48040c';
        ctx.beginPath();
        ctx.moveTo(side < 0 ? fx : fx + frontW, y + frontH);
        ctx.lineTo(innerX, y + frontH);
        ctx.lineTo(innerX, tailY + tailH);
        ctx.closePath(); ctx.fill();
      }
      // 2. Front ribbon body with dark border + crimson vertical sheen + gold trim lines
      ctx.fillStyle = '#24040c'; ctx.fillRect(fx - 2, y - 2, frontW + 4, frontH + 4);
      const rg = ctx.createLinearGradient(0, y, 0, y + frontH);
      rg.addColorStop(0, '#f03430');
      rg.addColorStop(0.35, '#cc1824');
      rg.addColorStop(0.75, '#a00c1c');
      rg.addColorStop(1, '#780814');
      ctx.fillStyle = rg; ctx.fillRect(fx, y, frontW, frontH);
      ctx.fillStyle = '#fcd440'; ctx.fillRect(fx, y + 1, frontW, 2); ctx.fillRect(fx, y + frontH - 3, frontW, 2);
      ctx.fillStyle = '#fff4a8'; ctx.fillRect(fx, y + 1, frontW, 1);
      // 3. Bold centered ribbon title text ("AGENT MAKER")
      const tw = G.textWidth(label, 2) - 6; // visual width of last 5px glyph at 2x (trimmed trailing space)
      G.drawText(ctx, label, Math.round(cx - tw / 2), y + 5, '#fcf8e8', '#3c040c', 2);
    }
    // ----------------------------------------- location-based dynamic lights --
    drawLocationLights(ctx, ct) {
      const g = this.game, cam = g.cam, L = g.level, f = g.frame;
      if (ct) {
        const glow = (ct.theme.lighting && ct.theme.lighting.glowColor) || ct.theme.palette.loopRim;
        if (!glow || !G.MakerThemes) return;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let li = 0; li < L.loops.length; li++) {
          const lp = L.loops[li];
          const lx = lp.cx - cam.x, ly = lp.cy - cam.y;
          if (lx + lp.R + 80 < 0 || lx - lp.R - 80 > W || ly + lp.R + 80 < 0 || ly - lp.R - 80 > H) continue;
          const p = 0.5 + 0.5 * Math.sin(f * 0.05 + li * 1.9);
          const lg = ctx.createRadialGradient(lx, ly, lp.r * 0.25, lx, ly, lp.R + 36);
          lg.addColorStop(0, G.MakerThemes.hexToRgba(glow, 0.14 + p * 0.06));
          lg.addColorStop(1, G.MakerThemes.hexToRgba(glow, 0));
          ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, lp.R + 36, 0, TAU); ctx.fill();
        }
        ctx.restore();
        return;
      }
      const isLava = L.theme === 'lava';
      const isXmas = L.theme === 'xmas';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      if (isXmas) {
        const O = G.Objects || {};
        // Warm festive window halos, twinkling tree stars & candy-cane loop glow
        for (let i = 0; i < g.objs.length; i++) {
          const o = g.objs[i];
          if (o.dead) continue;
          if (O.GingerbreadHouse && o instanceof O.GingerbreadHouse) {
            const sx = o.x - cam.x, sy = o.y - 20 - cam.y;
            if (sx < -64 || sx > W + 64 || sy < -64 || sy > H + 64) continue;
            const pulse = 0.5 + 0.5 * Math.sin(f * 0.06 + o.x * 0.02);
            const hg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 46);
            hg.addColorStop(0, 'rgba(255,218,80,' + (0.20 + pulse * 0.08).toFixed(3) + ')');
            hg.addColorStop(1, 'rgba(255,140,32,0)');
            ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(sx, sy, 46, 0, TAU); ctx.fill();
          } else if (O.HolidayTree && o instanceof O.HolidayTree) {
            const sx = o.x - cam.x, sy = o.y - 44 - cam.y;
            if (sx < -40 || sx > W + 40 || sy < -40 || sy > H + 40) continue;
            const pulse = 0.5 + 0.5 * Math.sin(f * 0.09 + o.x * 0.03);
            const tg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 22);
            tg.addColorStop(0, 'rgba(255,235,110,' + (0.22 + pulse * 0.1).toFixed(3) + ')');
            tg.addColorStop(1, 'rgba(255,200,40,0)');
            ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(sx, sy, 22, 0, TAU); ctx.fill();
          }
        }
        for (const lp of L.loops) {
          const lx = lp.cx - cam.x, ly = lp.cy - cam.y;
          if (lx + lp.R + 80 < 0 || lx - lp.R - 80 > W || ly + lp.R + 80 < 0 || ly - lp.R - 80 > H) continue;
          const p = 0.5 + 0.5 * Math.sin(f * 0.05 + lp.cx * 0.01);
          const lg = ctx.createRadialGradient(lx, ly, lp.r * 0.3, lx, ly, lp.R + 34);
          lg.addColorStop(0, 'rgba(255,218,72,' + (0.12 + p * 0.05).toFixed(3) + ')');
          lg.addColorStop(1, 'rgba(218,36,36,0)');
          ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, lp.R + 34, 0, TAU); ctx.fill();
        }
        ctx.restore();
        return;
      }

      if (isLava) {
        const O = G.Objects || {};
        // 1. Molten amber/crimson uplight glow over visible LavaPools & LavaGeysers
        for (let i = 0; i < g.objs.length; i++) {
          const o = g.objs[i];
          if (o.dead) continue;
          if (O.LavaPool && o instanceof O.LavaPool) {
            const sx = o.x - cam.x, sy = o.y - cam.y, pw = o.w || 64;
            if (sx + pw < -32 || sx > W + 32 || sy < -72 || sy > H + 72) continue;
            const pulse = 0.5 + 0.5 * Math.sin(f * 0.08 + o.x * 0.03);
            const gh = 68;
            const ug = ctx.createLinearGradient(0, sy + 6, 0, sy - gh);
            ug.addColorStop(0, 'rgba(255,112,24,' + (0.22 + pulse * 0.1).toFixed(3) + ')');
            ug.addColorStop(0.5, 'rgba(216,44,16,' + (0.09 + pulse * 0.05).toFixed(3) + ')');
            ug.addColorStop(1, 'rgba(180,24,12,0)');
            ctx.fillStyle = ug;
            ctx.fillRect(Math.round(sx - 8), Math.round(sy - gh), Math.round(pw + 16), gh + 10);
          } else if (O.LavaGeyser && o instanceof O.LavaGeyser && o.state !== 'idle') {
            const sx = o.x - cam.x, sy = o.y - (o.curHeight || 0) * 0.45 - cam.y;
            if (sx < -64 || sx > W + 64 || sy < -80 || sy > H + 80) continue;
            const r = o.state === 'erupt' ? 56 : 30;
            const gr = ctx.createRadialGradient(sx, sy, 4, sx, sy, r);
            gr.addColorStop(0, 'rgba(255,176,48,0.28)');
            gr.addColorStop(0.55, 'rgba(240,72,16,0.12)');
            gr.addColorStop(1, 'rgba(180,24,8,0)');
            ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
          }
        }
        // 2. Flickering ember haze near visible lava falls
        for (const lf of this.deco.lavaFalls) {
          const sx = lf.x - cam.x, sy = lf.y - cam.y;
          if (sx + lf.w < -40 || sx > W + 40 || sy + lf.h < -30 || sy > H + 30) continue;
          const flick = 0.5 + 0.5 * Math.sin(f * 0.11 + lf.x * 0.04);
          const fg = ctx.createLinearGradient(sx - 18, 0, sx + lf.w + 18, 0);
          fg.addColorStop(0, 'rgba(255,80,16,0)');
          fg.addColorStop(0.5, 'rgba(255,120,32,' + (0.14 + flick * 0.08).toFixed(3) + ')');
          fg.addColorStop(1, 'rgba(255,80,16,0)');
          ctx.fillStyle = fg;
          ctx.fillRect(Math.round(sx - 18), Math.round(sy), Math.round(lf.w + 36), Math.round(lf.h));
        }
        // 3. Warm molten glow framing volcanic loop chambers
        for (const lp of L.loops) {
          const lx = lp.cx - cam.x, ly = lp.cy - cam.y;
          if (lx + lp.R + 80 < 0 || lx - lp.R - 80 > W || ly + lp.R + 80 < 0 || ly - lp.R - 80 > H) continue;
          const p = 0.5 + 0.5 * Math.sin(f * 0.05 + lp.cx * 0.01);
          const lg = ctx.createRadialGradient(lx, ly, lp.r * 0.3, lx, ly, lp.R + 36);
          lg.addColorStop(0, 'rgba(255,104,24,' + (0.12 + p * 0.06).toFixed(3) + ')');
          lg.addColorStop(0.65, 'rgba(200,40,16,' + (0.07 + p * 0.04).toFixed(3) + ')');
          lg.addColorStop(1, 'rgba(120,16,12,0)');
          ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, lp.R + 36, 0, TAU); ctx.fill();
        }
        ctx.restore();
        return;
      }

      // Ice Cap location-based dynamic lights (strictly nocturnal Ice Cap Act 2 only; Act 1 stays pure sky-blue)
      if (!L.night) { ctx.restore(); return; }
      const caveMouthX = (L.caveMouthX !== undefined) ? L.caveMouthX : 1580;
      const caveX = Math.round(caveMouthX - cam.x);

      // 1. Outdoor mountain ridge: aurora sky-glow wash + soft moonlight sweep across snow slopes & outdoor loop
      if (cam.x < caveMouthX) {
        const outW = clamp(caveX, 0, W);
        if (outW > 0) {
          ctx.save();
          ctx.beginPath(); ctx.rect(0, 0, outW, H); ctx.clip();
          const ap = 0.5 + 0.5 * Math.sin(f * 0.03);
          const ag = ctx.createLinearGradient(0, 0, 0, 124);
          ag.addColorStop(0, 'rgba(164,84,255,' + (0.12 + ap * 0.06).toFixed(3) + ')');
          ag.addColorStop(0.45, 'rgba(84,212,255,' + (0.06 + ap * 0.04).toFixed(3) + ')');
          ag.addColorStop(1, 'rgba(40,16,78,0)');
          ctx.fillStyle = ag; ctx.fillRect(0, 0, outW, 124);
          // Soft moonlight reflection shafts tiled periodically across the entire outdoor span (0..caveMouthX)
          const sweepOff = Math.sin(f * 0.015) * 28;
          const spacing = 420;
          const firstI = Math.max(0, Math.floor((cam.x - 260 - 150) / spacing));
          const lastI = Math.min(Math.floor(caveMouthX / spacing), Math.ceil((cam.x + outW - 260 + 150) / spacing));
          for (let i = firstI; i <= lastI; i++) {
            const wx = 260 + i * spacing + sweepOff - cam.x;
            if (wx < -120 || wx > outW + 120) continue;
            const mg = ctx.createLinearGradient(wx, 0, wx + 64, H);
            mg.addColorStop(0, 'rgba(216,196,255,0.08)');
            mg.addColorStop(0.6, 'rgba(148,112,248,0.04)');
            mg.addColorStop(1, 'rgba(80,48,160,0)');
            ctx.fillStyle = mg;
            ctx.beginPath();
            ctx.moveTo(wx, 0); ctx.lineTo(wx + 44, 0);
            ctx.lineTo(wx + 110, H); ctx.lineTo(wx + 48, H);
            ctx.closePath(); ctx.fill();
          }
          ctx.restore();
        }
      }

      // 2. Cavern mouth transition: dramatic angled volumetric cyan-violet ice shafts
      if (Math.abs((cam.x + W * 0.5) - caveMouthX) < 380 || Math.abs(cam.x - caveMouthX) < 380) {
        const shafts = [
          { dx: -16, w0: 28, w1: 68, col0: 'rgba(132,224,255,', col1: 'rgba(152,88,255,', phase: 0 },
          { dx: 54,  w0: 22, w1: 58, col0: 'rgba(184,120,255,', col1: 'rgba(84,196,255,', phase: 1.7 },
          { dx: 128, w0: 18, w1: 48, col0: 'rgba(120,216,255,', col1: 'rgba(164,88,255,', phase: 3.1 },
        ];
        for (const sh of shafts) {
          const sx = caveMouthX + sh.dx - cam.x;
          if (sx + sh.w1 + 90 < 0 || sx - 30 > W) continue;
          const pulse = 0.5 + 0.5 * Math.sin(f * 0.035 + sh.phase);
          const a0 = (0.14 + pulse * 0.08).toFixed(3);
          const a1 = (0.06 + pulse * 0.04).toFixed(3);
          const bg = ctx.createLinearGradient(sx, 0, sx + 74, H);
          bg.addColorStop(0, sh.col0 + a0 + ')');
          bg.addColorStop(0.55, sh.col1 + a1 + ')');
          bg.addColorStop(1, 'rgba(40,16,80,0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.moveTo(sx, 0);
          ctx.lineTo(sx + sh.w0, 0);
          ctx.lineTo(sx + sh.w1 + 78, H);
          ctx.lineTo(sx + 52, H);
          ctx.closePath();
          ctx.fill();
        }
      }

      // 3. Deep caverns / Loop chambers: pulsing amethyst & ice-cyan bioluminescent crystal spotlights
      for (let li = 0; li < L.loops.length; li++) {
        const lp = L.loops[li];
        const lx = lp.cx - cam.x, ly = lp.cy - cam.y;
        if (lx + lp.R + 90 < 0 || lx - lp.R - 90 > W || ly + lp.R + 90 < 0 || ly - lp.R - 90 > H) continue;
        const p = 0.5 + 0.5 * Math.sin(f * 0.045 + li * 2.1);
        const rad = lp.R + 42;
        const lg = ctx.createRadialGradient(lx, ly - 10, lp.r * 0.18, lx, ly, rad);
        lg.addColorStop(0, 'rgba(168,88,255,' + (0.16 + p * 0.08).toFixed(3) + ')');
        lg.addColorStop(0.5, 'rgba(72,216,255,' + (0.10 + (1 - p) * 0.06).toFixed(3) + ')');
        lg.addColorStop(1, 'rgba(24,8,56,0)');
        ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, rad, 0, TAU); ctx.fill();
        // Twin arch crystal glints at left & right apex shoulders
        for (const side of [-1, 1]) {
          const cx2 = lx + side * (lp.r * 0.85), cy2 = ly - lp.r * 0.55;
          const cg = ctx.createRadialGradient(cx2, cy2, 2, cx2, cy2, 34);
          cg.addColorStop(0, 'rgba(140,232,255,' + (0.16 + p * 0.07).toFixed(3) + ')');
          cg.addColorStop(1, 'rgba(90,48,180,0)');
          ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx2, cy2, 34, 0, TAU); ctx.fill();
        }
      }
      ctx.restore();
    }

    // ----------------------------------------- darkness & switch cutouts ----
    drawDarknessOverlay(ctx) {
      const g = this.game, cam = g.cam, L = g.level, f = g.frame;
      const isLava = L.theme === 'lava';
      const O = G.Objects || {};
      const lvl = clamp(g.lightLevel !== undefined ? g.lightLevel : 1, 0, 1);

      if (lvl < 0.99) {
        const dctx = this.darkCtx;
        dctx.globalCompositeOperation = 'source-over';
        dctx.clearRect(0, 0, W, H);
        const alpha = clamp((1 - lvl) * 0.86, 0, 0.88);
        dctx.fillStyle = isLava
          ? ('rgba(14,4,8,' + alpha.toFixed(3) + ')')
          : ('rgba(6,2,16,' + alpha.toFixed(3) + ')');
        dctx.fillRect(0, 0, W, H);

        dctx.globalCompositeOperation = 'destination-out';
        const cutout = (sx, sy, r, str) => {
          if (sx + r < 0 || sx - r > W || sy + r < 0 || sy - r > H) return;
          const a = str !== undefined ? str : 1;
          const gr = dctx.createRadialGradient(sx, sy, r * 0.14, sx, sy, r);
          gr.addColorStop(0, 'rgba(0,0,0,' + a.toFixed(2) + ')');
          gr.addColorStop(0.55, 'rgba(0,0,0,' + (a * 0.55).toFixed(2) + ')');
          gr.addColorStop(1, 'rgba(0,0,0,0)');
          dctx.fillStyle = gr;
          dctx.beginPath(); dctx.arc(sx, sy, r, 0, TAU); dctx.fill();
        };

        // Sonic & Tails halos
        if (g.sonic && !g.sonic.dead) {
          cutout(g.sonic.x - cam.x, g.sonic.y - cam.y, g.sonic.super ? 130 : 56, 1.0);
        }
        if (g.tails && !g.tails.dead) {
          cutout(g.tails.x - cam.x, g.tails.y - cam.y, 38, 0.88);
        }
        // Active Boss halo
        if (g.boss && !g.boss.dead) {
          cutout(g.boss.x - cam.x, g.boss.y - cam.y, 72, 0.95);
        }
        // World objects: LightSwitch beacons, Checkpoints, Lava hazards, Rings, Ghosts, Capsule, Emeralds
        for (let i = 0; i < g.objs.length; i++) {
          const o = g.objs[i];
          if (o.dead) continue;
          if (O.LightSwitch && o instanceof O.LightSwitch) {
            const pulse = Math.sin(f * 0.12 + o.x * 0.05) * 6;
            cutout(o.x - cam.x, o.y + (o.pullOffset || 0) - cam.y, 64 + pulse, 1.0);
          } else if (O.Checkpoint && o instanceof O.Checkpoint && o.on) {
            cutout(o.x - cam.x, o.y - 52 - cam.y, 44, 0.92);
          } else if (O.StarPostHalo && o instanceof O.StarPostHalo) {
            cutout(o.x - cam.x, o.y - cam.y, 48, 0.95);
          } else if (O.LavaPool && o instanceof O.LavaPool) {
            const pw = o.w || 64, ph = o.h || 28;
            const cy = o.y + ph * 0.5 - cam.y;
            if (pw <= 88) {
              cutout(o.x + pw * 0.5 - cam.x, cy, 52, 0.86);
            } else {
              for (let dx = 32; dx < pw; dx += 56) cutout(o.x + dx - cam.x, cy, 48, 0.84);
            }
          } else if (O.LavaGeyser && o instanceof O.LavaGeyser) {
            const r = o.state === 'erupt' ? 58 : 44;
            cutout(o.x - cam.x, o.y - (o.curHeight || 0) * 0.45 - cam.y, r, 0.88);
          } else if ((O.Ring && o instanceof O.Ring) || (O.LostRing && o instanceof O.LostRing)) {
            cutout(o.x - cam.x, o.y - cam.y, 16, 0.55);
          } else if (O.Ghost && o instanceof O.Ghost) {
            cutout(o.x - cam.x, o.y - cam.y, 26, 0.78);
          } else if (O.Capsule && o instanceof O.Capsule) {
            cutout(o.x - cam.x, o.y - 32 - cam.y, 64, 0.95);
          } else if (O.ChaosEmerald && o instanceof O.ChaosEmerald) {
            cutout(o.x - cam.x, o.y - cam.y, 28, 0.78);
          }
        }
        ctx.drawImage(this.darkCanvas, 0, 0);
      }

      // Additive glowing halos on LightSwitch beacons & eerie eye glow on active Ghosts
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < g.objs.length; i++) {
        const o = g.objs[i];
        if (o.dead) continue;
        if (O.LightSwitch && o instanceof O.LightSwitch) {
          const sx = o.x - cam.x, sy = o.y + (o.pullOffset || 0) - cam.y;
          if (sx < -44 || sx > W + 44 || sy < -44 || sy > H + 44) continue;
          const pulse = 0.5 + 0.5 * Math.sin(f * 0.14 + o.x * 0.05);
          const lit = o.pulledT > 0;
          const r = (lit ? 36 : 26) + pulse * 6;
          const gr = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
          if (lit) {
            gr.addColorStop(0, 'rgba(255,255,220,0.52)');
            gr.addColorStop(0.5, 'rgba(180,140,255,0.22)');
            gr.addColorStop(1, 'rgba(120,80,255,0)');
          } else {
            const dimBoost = 1 + (1 - lvl) * 0.7;
            gr.addColorStop(0, 'rgba(255,232,128,' + Math.min(0.65, (0.28 + pulse * 0.14) * dimBoost).toFixed(3) + ')');
            gr.addColorStop(0.55, 'rgba(255,168,56,' + Math.min(0.32, (0.12 + pulse * 0.08) * dimBoost).toFixed(3) + ')');
            gr.addColorStop(1, 'rgba(180,96,255,0)');
          }
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
        } else if (O.Ghost && o instanceof O.Ghost && !o.banished) {
          const sx = o.x - cam.x, sy = o.y - cam.y;
          if (sx < -32 || sx > W + 32 || sy < -32 || sy > H + 32) continue;
          const r = o.stage >= 3 ? 20 : 14;
          const gr = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
          gr.addColorStop(0, 'rgba(112,240,255,0.24)');
          gr.addColorStop(0.55, 'rgba(168,72,255,0.14)');
          gr.addColorStop(1, 'rgba(80,24,160,0)');
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(sx, sy, r, 0, TAU); ctx.fill();
        }
      }
      ctx.restore();

      // Brief crisp white-violet flash on LightSwitch pull
      if (g.lightFlash > 0) {
        const fl = clamp(g.lightFlash / 18, 0, 1);
        ctx.fillStyle = isLava
          ? ('rgba(255,240,208,' + (fl * 0.52).toFixed(3) + ')')
          : ('rgba(232,220,255,' + (fl * 0.58).toFixed(3) + ')');
        ctx.fillRect(0, 0, W, H);
      }
    }

    drawSnow(ctx, maxX) {
      const g = this.game;
      const isNight = !!(g.level && g.level.night);
      const blizzard = !!(g.level && g.level.blizzard);
      if (!isNight && !blizzard) {
        // Classic gentle Ice Cap Act 1 outdoor snowfall (no lavender tint or cavern frost)
        for (const fl of this.flakes) {
          fl.y += fl.v; fl.d += 0.03; fl.x += Math.sin(fl.d) * 0.4 - (g.camDX || 0) * 0.3;
          if (fl.y > H) { fl.y = -2; fl.x = Math.random() * W; }
          if (fl.x < 0) fl.x += W; if (fl.x > W) fl.x -= W;
          if (maxX > 0 && fl.x < maxX) {
            ctx.fillStyle = fl.s === 2 ? '#ffffff' : '#d8e8ff';
            ctx.fillRect(Math.round(fl.x), Math.round(fl.y), fl.s, fl.s);
          }
        }
        return;
      }
      // Nocturnal Ice Cap Act 2 multi-layer parallax blizzard snowfall
      const windMul = blizzard ? 1.55 : 1.0;
      const camDX = g.camDX || 0;
      for (let i = 0; i < this.nightFlakes.length; i++) {
        const fl = this.nightFlakes[i];
        fl.d += 0.03 + fl.layer * 0.015;
        fl.y += fl.v * (blizzard ? 1.25 : 1.0);
        fl.x += fl.vx * windMul + Math.sin(fl.d) * (0.28 + fl.layer * 0.16) - camDX * fl.px;
        if (fl.y > H + 2) { fl.y = -3; fl.x = Math.random() * W; }
        if (fl.x < -4) fl.x += W + 4;
        if (fl.x > W + 4) fl.x -= W + 4;
        const rx = Math.round(fl.x), ry = Math.round(fl.y);
        if (maxX > 0 && rx < maxX) {
          if (!blizzard && (i % 5) === 4) continue;
          if (fl.layer === 0) {
            ctx.fillStyle = (i & 1) ? '#b8a8e4' : '#d2c6f4';
            ctx.fillRect(rx, ry, 1, 1);
          } else if (fl.layer === 1) {
            ctx.fillStyle = fl.s === 2 ? '#f4eeff' : '#d8d0ff';
            ctx.fillRect(rx, ry, fl.s, fl.s);
          } else {
            ctx.fillStyle = '#ffffff';
            if (blizzard) {
              // Fast wind-blown snow streaks in Act 2 blizzard
              ctx.fillRect(rx, ry, 2, 2);
              ctx.fillStyle = 'rgba(232,224,255,0.6)';
              ctx.fillRect(rx + 2, ry - 1, 2, 1);
            } else {
              ctx.fillRect(rx, ry, 2, 2);
              ctx.fillStyle = '#c8e4ff';
              ctx.fillRect(rx + 1, ry - 1, 1, 1);
            }
          }
        } else if (fl.layer <= 1 && (i % 3) === 0) {
          // Subtle drifting frost particles inside nocturnal caverns
          ctx.fillStyle = fl.layer === 0 ? 'rgba(184,156,255,0.42)' : 'rgba(156,232,255,0.48)';
          ctx.fillRect(rx, ry, 1, 1);
        }
      }
      // Subtle translucent wind-mist veil in Act 2 outdoor blizzard
      if (blizzard && maxX > 0) {
        const mw = Math.min(W, maxX);
        const pulse = 0.5 + 0.5 * Math.sin(g.frame * 0.04);
        ctx.fillStyle = 'rgba(216,200,255,' + (0.04 + pulse * 0.03).toFixed(3) + ')';
        ctx.fillRect(0, 0, mw, H);
      }
    }
    drawEmbers(ctx) {
      const g = this.game, f = g.frame;
      const cols = ['#ff6018', '#ffb830', '#ffe880', '#883828'];
      for (let i = 0; i < this.embers.length; i++) {
        const em = this.embers[i];
        em.y -= em.v; em.d += 0.04; em.x += Math.sin(em.d) * 0.45 - (g.camDX || 0) * 0.35;
        if (em.y < -3) { em.y = H + 2; em.x = Math.random() * W; }
        if (em.x < 0) em.x += W; if (em.x > W) em.x -= W;
        const ci = em.ci === 3 ? 3 : ((em.ci + ((f + i * 7) >> 4)) % 3);
        ctx.fillStyle = cols[ci];
        ctx.fillRect(Math.round(em.x), Math.round(em.y), em.s, em.s);
      }
    }
    drawCustomWeather(ctx, ct, maxX) {
      const w = (ct && ct.theme && ct.theme.weather) || 'none';
      if (w === 'none') return;
      if (w === 'snow' || w === 'blizzard') { this.drawSnow(ctx, maxX); return; }
      if (w === 'embers') { this.drawEmbers(ctx); return; }
      const g = this.game, f = g.frame, camDX = g.camDX || 0;
      const P = ct.theme.palette;
      for (let i = 0; i < this.weatherParticles.length; i++) {
        const q = this.weatherParticles[i];
        q.d += 0.04;
        if (w === 'rain') {
          q.y += q.v * 3.8; q.x += -1.4 - camDX * 0.45;
          if (q.y > H) { q.y = -8; q.x = Math.random() * W; }
          if (q.x < -8) q.x += W + 8; if (q.x > W + 8) q.x -= W + 8;
          ctx.fillStyle = (i & 1) ? '#91DAFF' : '#DAFFFF';
          ctx.fillRect(Math.round(q.x), Math.round(q.y), 1, 6);
        } else if (w === 'fireflies') {
          q.x += Math.sin(q.d + i) * 0.45 - camDX * 0.25;
          q.y += Math.cos(q.d * 0.7 + i) * 0.35;
          if (q.y < 0) q.y += H; if (q.y > H) q.y -= H;
          if (q.x < 0) q.x += W; if (q.x > W) q.x -= W;
          const pulse = 0.4 + 0.6 * Math.abs(Math.sin(f * 0.06 + i));
          ctx.fillStyle = G.MakerThemes ? G.MakerThemes.hexToRgba((ct.theme.lighting && ct.theme.lighting.glowColor) || P.loopRim, pulse) : '#FFFF91';
          ctx.fillRect(Math.round(q.x), Math.round(q.y), q.s, q.s);
        } else if (w === 'spores') {
          q.y -= q.v * 0.45; q.x += Math.sin(q.d) * 0.5 - camDX * 0.3;
          if (q.y < -3) { q.y = H + 2; q.x = Math.random() * W; }
          if (q.x < 0) q.x += W; if (q.x > W) q.x -= W;
          ctx.fillStyle = (i & 1) ? P.cap[0] : P.loopRim;
          ctx.fillRect(Math.round(q.x), Math.round(q.y), q.s, q.s);
        } else {
          // 'leaves' or 'ash'
          q.y += q.v * 0.8; q.x += Math.sin(q.d) * 0.9 - 0.3 - camDX * 0.35;
          if (q.y > H + 2) { q.y = -3; q.x = Math.random() * W; }
          if (q.x < -3) q.x += W + 3; if (q.x > W + 3) q.x -= W + 3;
          ctx.fillStyle = w === 'ash' ? ((i & 1) ? '#B6B6DA' : '#6D6D91') : ((i & 1) ? P.cap[0] : P.loopRim);
          ctx.fillRect(Math.round(q.x), Math.round(q.y), 2, q.s);
        }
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
