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
  const LAVA_EDGE_COL = { basalt: '#120810', magma_rock: '#401008', obsidian: '#0c0814', rock: '#140a10', lava_rock: '#140a10' };
  function buildDeco(level) {
    const isLava = level.theme === 'lava';
    const caps = [], teeth = [], frost = [], crystals = [], edges = [], lavaFalls = [];
    for (const p of level.polys) {
      if (!p.render) continue;
      const pts = p.pts, n = pts.length;
      const edgeCol = isLava ? (LAVA_EDGE_COL[p.kind] || LAVA_EDGE_COL.basalt) : (EDGE_COL[p.kind] || EDGE_COL.ice);
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
        if (len < 2) continue;
        if (!edgeHidden(level, p, a, b)) edges.push({ a, b, col: edgeCol, bbox: bb([a, b]) });
        if (p.deco === false) continue;
        const tx = dx / len, ty = dy / len, nx = ty, ny = -tx; // open-side normal
        if (ny < -0.6) {
          if (isLava) {
            const isObs = p.kind === 'obsidian';
            const th = p.kind === 'magma_rock' ? 5 : 4;
            const cpts = [a, b, [b[0] - nx * th, b[1] - ny * th], [a[0] - nx * th, a[1] - ny * th]];
            caps.push({ pts: cpts, col: isObs ? '#684480' : '#5c2c2c', col2: isObs ? '#ffa038' : '#d85820', bbox: bb(cpts) });
          } else {
            const th = p.kind === 'snow' ? 6 : 4;
            caps.push({ pts: [a, b, [b[0] - nx * th, b[1] - ny * th], [a[0] - nx * th, a[1] - ny * th]], col: p.kind === 'snow' ? '#ffffff' : '#dcecff', col2: p.kind === 'snow' ? '#e8f4ff' : '#9cc4ff', bbox: bb([a, b]) });
          }
        } else if (ny > 0.6 && p.kind !== 'snow') {
          frost.push({ pts: [a, b, [b[0] - nx * 3, b[1] - ny * 3], [a[0] - nx * 3, a[1] - ny * 3]], bbox: bb([a, b]) });
          let d = 10 + G.hash(a[0], a[1]) * 10;
          while (d < len - 6) {
            const k = G.hash(Math.round(a[0] + d), Math.round(a[1]));
            const px = a[0] + tx * d, py = a[1] + ty * d;
            const hgt = isLava ? (9 + k * 17) : (8 + k * 16), wd = isLava ? (4 + k * 4.5) : (3 + k * 4);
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
        spire(-s * 0.6, s * 0.9, s * 0.3, '#78b8ff', '#c8ecff');
        spire(s * 0.5, s * 0.7, s * 0.25, '#58a0f8', '#b0e0ff');
        spire(k * 2 - 1, s * 1.4, s * 0.38, '#90ccff', '#e8f8ff');
        crystals.push({ tris, bbox: { x1: c.x - s, y1: c.y - s * 1.5, x2: c.x + s, y2: c.y } });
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
      frostCol: isLava ? '#882818' : '#b8dcff',
      teethFill: isLava ? '#381c24' : '#a0e0ff',
      teethStroke: isLava ? '#783020' : '#3c78d8',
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
      this.caveTile = caveTile(); this.mountains = mountainTile(); this.cliffs = cliffTile();
      this.lavaCaveTile = lavaCaveTile(); this.lavaLakeTile = lavaLakeTile();
      this.decoLevel = game.level;
      this.deco = buildDeco(game.level);
      this.stars = []; for (let i = 0; i < 60; i++) this.stars.push([G.hash(i, 1) * 640, G.hash(i, 2) * 140, G.hash(i, 3)]);
      this.flakes = []; for (let i = 0; i < 70; i++) this.flakes.push({ x: Math.random() * W, y: Math.random() * H, v: 0.4 + Math.random() * 0.9, d: Math.random() * TAU, s: Math.random() < 0.3 ? 2 : 1 });
      this.embers = []; for (let i = 0; i < 55; i++) this.embers.push({ x: Math.random() * W, y: Math.random() * H, v: 0.35 + Math.random() * 0.85, d: Math.random() * TAU, s: Math.random() < 0.25 ? 2 : 1, ci: i % 4 });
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
      if (this.decoLevel !== g.level) {
        this.decoLevel = g.level;
        this.deco = buildDeco(g.level);
        this.prevCamX = g.cam.x;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (g.state === 'title') { this.drawTitle(ctx); }
      else {
        this.drawBackground(ctx);
        this.drawWorld(ctx);
        g.camDX = g.cam.x - (this.prevCamX === undefined ? g.cam.x : this.prevCamX); this.prevCamX = g.cam.x;
        if (g.level.theme === 'lava') this.drawEmbers(ctx);
        else this.drawSnow(ctx, Math.round(1580 - g.cam.x));
        this.drawHUD(ctx);
        if (g.titleCardT > 0) this.drawTitleCard(ctx, g.titleCardT);
        if (g.state === 'results') this.drawResults(ctx);
        if (g.state === 'gameover') this.drawCenter(ctx, ['GAME OVER'], '#f8f8f8');
        if (g.state === 'end') {
          const endTitle = (G.LevelList && G.LevelList.length > 1) ? 'ALL ZONES CLEARED' : 'ICE CAP ZONE CLEARED';
          this.drawCenter(ctx, [endTitle, '', 'SCORE ' + g.score, '', 'PRESS ENTER'], '#f8d840');
        }
        if (g.paused) this.drawCenter(ctx, ['PAUSE'], '#f8f8f8');
        if (g.debug) this.drawDebug(ctx);
      }
      this.octx.imageSmoothingEnabled = false;
      this.octx.drawImage(this.buf, 0, 0, W * this.scale, H * this.scale);
    }

    // ------------------------------------------------------------ background --
    drawBackground(ctx) {
      const g = this.game, cam = g.cam, f = g.frame;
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
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0c1448'); grad.addColorStop(0.5, '#2a3c98'); grad.addColorStop(1, '#6e8ce0');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
      const caveX = Math.round(1580 - cam.x);          // cave begins here (world-locked)
      if (caveX > 0) {
        // stars
        ctx.fillStyle = '#e8f0ff';
        for (const s of this.stars) { const sx = ((s[0] - cam.x * 0.05) % 640 + 640) % 640 - 160, sy = s[1] - cam.y * 0.05; if (sx >= 0 && sx < W && sy >= 0 && sy < H && ((f >> 4) + Math.floor(s[2] * 7)) % 7 !== 0) ctx.fillRect(sx, sy, 1, 1); }
        // the Death Egg looming in the far sky (S&K title art; position/parallax in characters/robotnik.js)
        const DE = G.Characters.robotnik && G.Characters.robotnik.deathEgg;
        if (DE && G.sprites[DE.sprite]) {
          ctx.save(); ctx.beginPath(); ctx.rect(0, 0, Math.min(W, caveX), H); ctx.clip();
          G.blit(ctx, DE.sprite, Math.round(DE.x - cam.x * DE.parallaxX), Math.round(DE.y - (cam.y - 200) * DE.parallaxY));
          ctx.restore();
        }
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
      const g = this.game, cam = g.cam, L = g.level, isLava = L.theme === 'lava';
      const vx1 = cam.x - 32, vy1 = cam.y - 32, vx2 = cam.x + W + 32, vy2 = cam.y + H + 32;
      ctx.save(); ctx.translate(-cam.x, -cam.y);
      // terrain polygons
      for (const p of L.polys) {
        if (!p.render || !inView(p.bbox, vx1, vy1, vx2, vy2)) continue;
        path(ctx, p.pts);
        const patKey = (isLava && p.kind === 'rock') ? 'lava_rock' : p.kind;
        ctx.fillStyle = this.pat[patKey] || (isLava ? this.pat.basalt : this.pat.ice);
        ctx.fill();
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
      for (const c of D.frost) if (inView(c.bbox, vx1, vy1, vx2, vy2)) { path(ctx, c.pts); ctx.fillStyle = D.frostCol; ctx.fill(); }
      for (const t of D.teeth) if (inView(t.bbox, vx1, vy1, vx2, vy2)) { path(ctx, t.pts); ctx.fillStyle = D.teethFill; ctx.fill(); ctx.strokeStyle = D.teethStroke; ctx.stroke(); }
      for (const c of D.caps) if (inView(c.bbox, vx1, vy1, vx2, vy2)) { path(ctx, c.pts); ctx.fillStyle = c.col; ctx.fill(); ctx.strokeStyle = c.col2; ctx.beginPath(); ctx.moveTo(c.pts[3][0], c.pts[3][1]); ctx.lineTo(c.pts[2][0], c.pts[2][1]); ctx.stroke(); }
      // animated falling molten lava columns (behind objects)
      for (const lf of D.lavaFalls) if (inView(lf.bbox, vx1, vy1, vx2, vy2)) this.drawLavaFall(ctx, lf, g.frame);
      for (const c of D.crystals) {
        if (!inView(c.bbox, vx1, vy1, vx2, vy2)) continue;
        if (c.glow) {
          const ga = 0.14 + 0.08 * Math.sin(g.frame * 0.08 + c.cx * 0.05);
          ctx.fillStyle = 'rgba(255,140,32,' + ga.toFixed(3) + ')';
          ctx.beginPath(); ctx.arc(c.cx, c.cy, c.r, 0, TAU); ctx.fill();
        }
        for (const t of c.tris) { path(ctx, t.pts); ctx.fillStyle = t.col; ctx.fill(); ctx.strokeStyle = t.col2; ctx.stroke(); }
      }
      // objects (sorted by z, back to front); widen left/top cull by w/h for wide hazards like LavaPool
      const objs = g.objs.filter((o) => !o.dead && (o.x + (o.w || 0)) > vx1 - 64 && o.x < vx2 + 64 && (o.y === undefined || ((o.y + (o.h || 0)) > vy1 - 300 && o.y < vy2 + 300)));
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
    drawLoopBand(ctx, lp, which) {
      const { cx, cy, r, R } = lp;
      const isLava = this.game.level.theme === 'lava';
      ctx.save();
      if (which) { ctx.beginPath(); if (which === 1) ctx.rect(cx, cy - R - 2, R + 2, 2 * R + 4); else ctx.rect(cx - R - 2, cy - R - 2, R + 2, 2 * R + 4); ctx.clip(); }
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.arc(cx, cy, r, 0, TAU, true);
      if (isLava) {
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
    drawPlayer(ctx, p) {
      const g = this.game;
      if (p.invuln > 0 && !p.hurt && !p.dead && (g.frame & 2)) return;
      const name = G.spriteName(p, g.frame);   // frame from the character's anims (characters/registry.js)
      const flip = p.facing < 0;
      let angle = p.spriteAngle || 0;
      if (p.boarding && p.grounded) angle = p.angle; // the board hugs the slope smoothly
      const rot = angle ? (flip ? angle : -angle) : 0;
      if (p.dead) G.blit(ctx, name, p.x, p.y, { flip });
      else G.blit(ctx, name, p.x, p.y, { flip, angle: rot });
      // spindash dust
      if (p.spindash >= 0) {
        const dir = -p.facing, isLava = g.level.theme === 'lava';
        for (let i = 0; i < 3; i++) {
          ctx.fillStyle = isLava ? (i % 2 ? '#ffe080' : '#ff8030') : (i % 2 ? '#ffffff' : '#c8e0ff');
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
      // 7 Chaos Emeralds indicator under RINGS
      const em = g.emeralds !== undefined ? g.emeralds : 7;
      for (let i = 0; i < 7; i++) {
        G.blit(ctx, 'emerald' + i, 20 + i * 10, 56, { alpha: i < em ? 1 : 0.25 });
      }
      // lives
      G.blit(ctx, 'life_sonic', 16, H - 24);
      T('SONIC', 36, H - 22, Wt); R('X' + g.lives, 96, H - 22, Wt);
      if (g.sonic.speedShoes > 0) T('SPEED', W - 56, 8, '#80e0ff');
      if (g.sonic.super) T('SUPER', W - 56, g.sonic.speedShoes > 0 ? 24 : 8, (g.frame & 8) ? '#f8d840' : '#ffffff');
    }
    drawTitleCard(ctx, t) {
      // slide in during 150..130, hold, slide out 30..0
      const g = this.game, isLava = g.level.theme === 'lava';
      const k = t > 130 ? (t - 130) / 20 : t < 30 ? (30 - t) / 30 : 0;
      const off = Math.round(k * k * 340);
      const zoneTitle = String(g.level.name || 'ICE CAP ZONE').replace(/\s+ZONE$/i, '');
      const actStr = String(g.level.act || 3);
      const bannerW = Math.max(176, G.textWidth(zoneTitle, 2) + 32);
      const sideCol = isLava ? '#200a14' : '#1838c0';
      const stripeCol = isLava ? '#f8d840' : '#f8f8f8';
      const bannerCol = isLava ? '#881818' : '#e02020';
      const trimCol = isLava ? '#d84810' : '#f8f8f8';
      const badgeInner = isLava ? '#d84810' : '#e02020';
      const shadowCol = isLava ? '#14040c' : '#101030';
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
    drawResults(ctx) {
      const g = this.game, r = g.results; if (!r) return;
      const t = Math.min(1, g.stateT / 40), off = Math.round((1 - t) * (1 - t) * 320);
      ctx.fillStyle = g.level.theme === 'lava' ? 'rgba(40,10,16,0.68)' : 'rgba(16,24,80,0.6)';
      ctx.fillRect(0, 40, W, 140);
      const actLabel = 'ACT ' + (g.level.act || 3);
      G.drawText(ctx, 'SONIC GOT', 60 + off, 50, '#f8d840', '#101030', 2);
      G.drawText(ctx, 'THROUGH', 76 - off, 70, '#f8d840', '#101030', 2);
      G.drawText(ctx, actLabel, Math.round((W - G.textWidth(actLabel, 2)) / 2) + off, 90, '#f8f8f8', '#101030', 2);
      const row = (label, val, y) => { G.drawText(ctx, label, 60 - off, y, '#f8d840', '#101030'); G.drawText(ctx, String(val), 260 - G.textWidth(String(val)) + off, y, '#f8f8f8', '#101030'); };
      row('TIME BONUS', r.timeBonus, 120); row('RING BONUS', r.ringBonus, 136); row('TOTAL', r.total, 160);
      if (r.done && (g.frame & 32)) {
        const hasNext = G.LevelList && (g.levelIndex || 0) + 1 < G.LevelList.length;
        const prompt = hasNext ? 'PRESS ENTER - NEXT ZONE' : 'PRESS ENTER';
        G.drawText(ctx, prompt, Math.round((W - G.textWidth(prompt)) / 2), 200, '#f8f8f8', '#101030');
      }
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
      if (G.LevelList && G.LevelList.length > 1) {
        G.drawText(ctx, 'ICE CAP & LAVA REEF', 84, 72, '#f8d840', '#101030', 1);
        G.drawText(ctx, 'ACT 3', 140, 86, '#ffa840', '#101030', 1);
      } else {
        G.drawText(ctx, 'ICE CAP ZONE  ACT 3', 84, 76, '#f8d840', '#101030', 1);
      }
      G.blit(ctx, 'sonic_idle', 120, 160, {}); G.blit(ctx, 'tails_idle_wag' + ((f >> 3) & 3), 180, 160, { flip: true });
      G.blit(ctx, 'ring' + ((f >> 3) & 3), 150, 140);
      if (f & 32) G.drawText(ctx, 'PRESS ENTER', 116, 186, '#1838c0', '#c0d4ff');
      const h1 = 'ARROWS MOVE  Z JUMP  DOWN+Z SPINDASH';
      const h2 = 'ENTER PAUSE  R RESTART  M MUTE';
      G.drawText(ctx, h1, Math.round((W - G.textWidth(h1)) / 2), 203, '#2848a8');
      G.drawText(ctx, h2, Math.round((W - G.textWidth(h2)) / 2), 213, '#2848a8');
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
