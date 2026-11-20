// maker/themes.js — Dynamic Zone Theme Registry & Procedural Sega Genesis Tile/Backdrop Engine.
// 100% DOM-free on load: G.registerTheme() stores pure JSON specs; offscreen tile and parallax
// canvases are lazily compiled by G.MakerThemes.buildThemeAssets() only inside the browser Renderer.
(function (G) {
  'use strict';

  const TAU = Math.PI * 2;
  const GENESIS_LEVELS = [0x00, 0x24, 0x48, 0x6d, 0x91, 0xb6, 0xda, 0xff];

  G.Themes = G.Themes || {};
  G.ThemeRevisions = G.ThemeRevisions || {};

  function snapChannel(v) {
    let best = GENESIS_LEVELS[0], bd = 999;
    for (let i = 0; i < GENESIS_LEVELS.length; i++) {
      const d = Math.abs(v - GENESIS_LEVELS[i]);
      if (d < bd) { bd = d; best = GENESIS_LEVELS[i]; }
    }
    return best;
  }

  function parseHex(hex) {
    if (typeof hex !== 'string') return [0x48, 0x6d, 0xb6];
    let s = hex.trim().replace(/^#/, '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    if (!/^[0-9a-fA-F]{6}$/.test(s)) return [0x48, 0x6d, 0xb6];
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  }

  function toHex(r, g, b) {
    const h = (n) => Math.max(0, Math.min(255, n | 0)).toString(16).padStart(2, '0').toUpperCase();
    return '#' + h(r) + h(g) + h(b);
  }

  function quantizeGenesisHex(hex) {
    const [r, g, b] = parseHex(hex);
    return toHex(snapChannel(r), snapChannel(g), snapChannel(b));
  }
  G.quantizeGenesisHex = quantizeGenesisHex;

  function hexToRgba(hex, alpha) {
    const [r, g, b] = parseHex(hex);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + Number(alpha).toFixed(3) + ')';
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  // --------------------------------------------------- 8 Curated Genesis Theme Presets --
  const PRESETS = {
    'green-hill': {
      id: 'green-hill',
      label: 'Green Hill',
      tileStyle: 'checker_grass',
      palette: {
        sky: ['#002491', '#246DDA', '#91DAFF'],
        ground: ['#914824', '#6D2400', '#B66D24', '#482400'],
        accent: ['#B66D24', '#914824', '#DA9148', '#482400'],
        rock: ['#482424', '#6D4824', '#916D48', '#240000'],
        cap: ['#24DA48', '#009124'],
        edge: '#242400',
        loopRim: '#6DFF48',
        dust: ['#FFFFFF', '#FFDA91'],
        titleCard: { side: '#0048B6', stripe: '#FFDA24', banner: '#DA2424', trim: '#FFFFFF', shadow: '#000048' },
      },
      backdrop: {
        mode: 'outdoor',
        stars: false,
        celestial: 'sun',
        clouds: true,
        aurora: false,
        farLayer: 'mountains',
        midLayer: 'trees',
        liquidHorizon: { colorTop: '#2491FF', colorBot: '#0048B6', shimmer: '#B6FFFF' },
      },
      weather: 'leaves',
      lighting: { night: false, darkMechanic: false, glowColor: '#FFDA48' },
      friends: ['flicky', 'pocky', 'ricky', 'picky', 'cucky'],
    },
    'cyber-city': {
      id: 'cyber-city',
      label: 'Cyber City',
      tileStyle: 'cyber_neon',
      palette: {
        sky: ['#000024', '#240048', '#482491'],
        ground: ['#242448', '#000024', '#48486D', '#000000'],
        accent: ['#24486D', '#002448', '#48DAFF', '#000024'],
        rock: ['#240048', '#48246D', '#9148DA', '#000024'],
        cap: ['#48FFFF', '#2491DA'],
        edge: '#000024',
        loopRim: '#FF48DA',
        dust: ['#48FFFF', '#FF6DDA'],
        titleCard: { side: '#240048', stripe: '#48FFFF', banner: '#B62491', trim: '#48FFFF', shadow: '#000024' },
      },
      backdrop: {
        mode: 'outdoor',
        stars: true,
        celestial: 'moon',
        clouds: false,
        aurora: true,
        farLayer: 'cityscape',
        midLayer: 'towers',
        liquidHorizon: { colorTop: '#482491', colorBot: '#000024', shimmer: '#48FFFF' },
      },
      weather: 'rain',
      lighting: { night: true, darkMechanic: false, glowColor: '#48FFFF' },
      friends: ['flicky', 'pecky', 'tocky', 'ricky'],
    },
    'emerald-jungle': {
      id: 'emerald-jungle',
      label: 'Emerald Jungle',
      tileStyle: 'fungal_bark',
      palette: {
        sky: ['#004848', '#24916D', '#91DA91'],
        ground: ['#486D24', '#244824', '#6D9148', '#002400'],
        accent: ['#6D4824', '#482400', '#916D48', '#240000'],
        rock: ['#244824', '#486D48', '#6D916D', '#002400'],
        cap: ['#48FF6D', '#24B648'],
        edge: '#002400',
        loopRim: '#B6FF48',
        dust: ['#B6FF91', '#FFFFB6'],
        titleCard: { side: '#004824', stripe: '#B6FF48', banner: '#249148', trim: '#FFDA24', shadow: '#002400' },
      },
      backdrop: {
        mode: 'hybrid',
        caveMouthX: 3600,
        stars: false,
        celestial: 'sun',
        clouds: true,
        aurora: false,
        farLayer: 'jungle_canopy',
        midLayer: 'trees',
        liquidHorizon: { colorTop: '#24B691', colorBot: '#004848', shimmer: '#B6FFFF' },
      },
      weather: 'fireflies',
      lighting: { night: false, darkMechanic: false, glowColor: '#B6FF48' },
      friends: ['ricky', 'pocky', 'cucky', 'flicky'],
    },
    'starlight-ruins': {
      id: 'starlight-ruins',
      label: 'Starlight Ruins',
      tileStyle: 'temple_ruin',
      palette: {
        sky: ['#000024', '#00246D', '#484891'],
        ground: ['#48486D', '#242448', '#9191B6', '#000024'],
        accent: ['#6D4891', '#48246D', '#B691DA', '#240048'],
        rock: ['#242448', '#48486D', '#6D6D91', '#000024'],
        cap: ['#FFDA48', '#B69124'],
        edge: '#000024',
        loopRim: '#FFDA48',
        dust: ['#FFDA91', '#FFFFFF'],
        titleCard: { side: '#24246D', stripe: '#FFDA48', banner: '#6D2491', trim: '#FFDA48', shadow: '#000024' },
      },
      backdrop: {
        mode: 'hybrid',
        caveMouthX: 3200,
        stars: true,
        celestial: 'planet_ring',
        clouds: false,
        aurora: true,
        farLayer: 'pyramids',
        midLayer: 'ruins',
        liquidHorizon: null,
      },
      weather: 'fireflies',
      lighting: { night: true, darkMechanic: false, glowColor: '#FFDA48' },
      friends: ['tocky', 'flicky', 'pocky', 'ricky'],
    },
    'sky-sanctuary': {
      id: 'sky-sanctuary',
      label: 'Sky Sanctuary',
      tileStyle: 'masonry',
      palette: {
        sky: ['#2448B6', '#6DB6FF', '#FFDA91'],
        ground: ['#DA916D', '#B66D48', '#FFDAB6', '#6D4824'],
        accent: ['#91B6DA', '#6D91B6', '#DAFFFF', '#486D91'],
        rock: ['#6D4848', '#916D6D', '#B69191', '#482424'],
        cap: ['#FFFFFF', '#B6DAFF'],
        edge: '#482424',
        loopRim: '#FFFF91',
        dust: ['#FFFFFF', '#FFDA91'],
        titleCard: { side: '#246DDA', stripe: '#FFFFFF', banner: '#DA6D24', trim: '#FFDA48', shadow: '#242448' },
      },
      backdrop: {
        mode: 'outdoor',
        stars: false,
        celestial: 'death_egg',
        clouds: true,
        aurora: false,
        farLayer: 'arches',
        midLayer: 'pillars',
        liquidHorizon: null,
      },
      weather: 'leaves',
      lighting: { night: false, darkMechanic: false, glowColor: '#FFFF91' },
      friends: ['flicky', 'cucky', 'pocky', 'picky'],
    },
    'toxic-factory': {
      id: 'toxic-factory',
      label: 'Toxic Factory',
      tileStyle: 'tech_grid',
      palette: {
        sky: ['#240024', '#482448', '#6D4848'],
        ground: ['#48486D', '#242448', '#6D6D91', '#242424'],
        accent: ['#6D6D24', '#484800', '#B6DA24', '#242400'],
        rock: ['#242424', '#484848', '#6D6D6D', '#000000'],
        cap: ['#91FF24', '#48B600'],
        edge: '#000000',
        loopRim: '#91FF24',
        dust: ['#91FF48', '#B6B6DA'],
        titleCard: { side: '#242424', stripe: '#91FF24', banner: '#914800', trim: '#FFDA24', shadow: '#000000' },
      },
      backdrop: {
        mode: 'cavern',
        stars: false,
        celestial: 'none',
        clouds: false,
        aurora: false,
        farLayer: 'cityscape',
        midLayer: 'towers',
        liquidHorizon: { colorTop: '#91FF24', colorBot: '#246D00', shimmer: '#FFFF91' },
      },
      weather: 'spores',
      lighting: { night: true, darkMechanic: false, glowColor: '#91FF24' },
      friends: ['picky', 'tocky', 'flicky', 'ricky'],
    },
    'sunken-temple': {
      id: 'sunken-temple',
      label: 'Sunken Temple',
      tileStyle: 'coral_reef',
      palette: {
        sky: ['#002448', '#004891', '#2491B6'],
        ground: ['#246D91', '#00486D', '#48B6DA', '#002448'],
        accent: ['#6D4891', '#48246D', '#B66DDA', '#240048'],
        rock: ['#002448', '#24486D', '#486D91', '#000024'],
        cap: ['#48FFDA', '#24B691'],
        edge: '#002448',
        loopRim: '#48FFDA',
        dust: ['#B6FFFF', '#48DAFF'],
        titleCard: { side: '#00486D', stripe: '#48FFDA', banner: '#246DB6', trim: '#B6FFFF', shadow: '#002448' },
      },
      backdrop: {
        mode: 'cavern',
        stars: false,
        celestial: 'none',
        clouds: false,
        aurora: true,
        farLayer: 'arches',
        midLayer: 'ruins',
        liquidHorizon: { colorTop: '#24DAFF', colorBot: '#00246D', shimmer: '#FFFFFF' },
      },
      weather: 'spores',
      lighting: { night: false, darkMechanic: false, glowColor: '#48FFDA' },
      friends: ['seal', 'pecky', 'tocky', 'flicky'],
    },
    'sunset-desert': {
      id: 'sunset-desert',
      label: 'Sunset Desert',
      tileStyle: 'masonry',
      palette: {
        sky: ['#480024', '#B64824', '#FFDA48'],
        ground: ['#DA9148', '#B66D24', '#FFDA6D', '#6D2400'],
        accent: ['#B64824', '#912400', '#FF9148', '#480000'],
        rock: ['#6D2424', '#914824', '#B66D48', '#480000'],
        cap: ['#FFFF91', '#FFDA48'],
        edge: '#482400',
        loopRim: '#FF9124',
        dust: ['#FFDA91', '#FFFFB6'],
        titleCard: { side: '#6D2400', stripe: '#FFDA48', banner: '#DA4824', trim: '#FFFF91', shadow: '#240000' },
      },
      backdrop: {
        mode: 'outdoor',
        stars: false,
        celestial: 'sun',
        clouds: true,
        aurora: false,
        farLayer: 'pyramids',
        midLayer: 'cliffs',
        liquidHorizon: null,
      },
      weather: 'ash',
      lighting: { night: false, darkMechanic: false, glowColor: '#FF9124' },
      friends: ['tocky', 'pocky', 'ricky', 'emberfox'],
    },
  };

  function normalizeTheme(id, spec) {
    const base = PRESETS[spec && spec.preset] || PRESETS[id] || PRESETS['green-hill'];
    const merged = deepClone(base);
    if (spec) {
      merged.id = id || spec.id || merged.id;
      if (spec.label) merged.label = spec.label;
      if (spec.tileStyle) merged.tileStyle = spec.tileStyle;
      if (spec.weather) merged.weather = spec.weather;
      if (Array.isArray(spec.friends) && spec.friends.length) merged.friends = spec.friends.slice();
      if (spec.palette) {
        for (const k of Object.keys(spec.palette)) {
          if (k === 'titleCard' && spec.palette.titleCard) {
            merged.palette.titleCard = Object.assign({}, merged.palette.titleCard, spec.palette.titleCard);
          } else if (Array.isArray(spec.palette[k])) {
            merged.palette[k] = spec.palette[k].map(quantizeGenesisHex);
          } else if (typeof spec.palette[k] === 'string') {
            merged.palette[k] = quantizeGenesisHex(spec.palette[k]);
          }
        }
      }
      if (spec.backdrop) {
        merged.backdrop = Object.assign({}, merged.backdrop, spec.backdrop);
        if (spec.backdrop.liquidHorizon === null) merged.backdrop.liquidHorizon = null;
      }
      if (spec.lighting) {
        merged.lighting = Object.assign({}, merged.lighting, spec.lighting);
      }
    }
    // Quantize all palette colors to authentic 9-bit Sega Genesis levels
    const P = merged.palette;
    for (const k of ['sky', 'ground', 'accent', 'rock', 'cap', 'dust']) {
      if (Array.isArray(P[k])) P[k] = P[k].map(quantizeGenesisHex);
    }
    P.edge = quantizeGenesisHex(P.edge || '#000024');
    P.loopRim = quantizeGenesisHex(P.loopRim || '#FFDA48');
    if (P.titleCard) {
      for (const tk of Object.keys(P.titleCard)) P.titleCard[tk] = quantizeGenesisHex(P.titleCard[tk]);
    }
    if (merged.lighting && merged.lighting.glowColor) {
      merged.lighting.glowColor = quantizeGenesisHex(merged.lighting.glowColor);
    }
    return merged;
  }

  G.registerTheme = function (id, spec) {
    if (!id) return null;
    const norm = normalizeTheme(id, spec);
    G.Themes[id] = norm;
    G.ThemeRevisions[id] = (G.ThemeRevisions[id] || 0) + 1;
    return norm;
  };

  // Pre-register all 8 curated theme presets so they are ready out of the box
  for (const k of Object.keys(PRESETS)) G.registerTheme(k, PRESETS[k]);

  // ----------------------------------------- Procedural Canvas Builders (Browser Only) --
  function makeTile(w, h, fn) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    fn(x, w, h);
    return c;
  }

  function speckle(x, w, h, n, col, seed, sz) {
    x.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const px = Math.floor(G.hash(seed, i) * w);
      const py = Math.floor(G.hash(i, seed + 7) * h);
      x.fillRect(px, py, sz || 1, sz || 1);
    }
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

  function buildSurfaceTile(style, cols, seed) {
    const base = cols[0] || '#486DB6';
    const dark = cols[1] || '#244891';
    const hi = cols[2] || '#91B6FF';
    const deep = cols[3] || '#000024';
    return makeTile(64, 64, (x, w, h) => {
      x.fillStyle = base;
      x.fillRect(0, 0, w, h);
      if (style === 'checker_grass') {
        // Classic Sonic checkerboard soil blocks with chiseled bevels
        for (let by = 0; by < h; by += 16) {
          for (let bx = 0; bx < w; bx += 16) {
            const odd = (((bx >> 4) + (by >> 4)) & 1) === 1;
            x.fillStyle = odd ? dark : base;
            x.fillRect(bx, by, 16, 16);
            x.fillStyle = odd ? base : hi;
            x.fillRect(bx, by, 15, 1);
            x.fillRect(bx, by, 1, 15);
            x.fillStyle = deep;
            x.fillRect(bx, by + 15, 16, 1);
            x.fillRect(bx + 15, by, 1, 16);
          }
        }
        speckle(x, w, h, 24, hi, seed + 1, 1);
        speckle(x, w, h, 18, deep, seed + 2, 1);
      } else if (style === 'crystalline') {
        for (let by = 0; by < h; by += 16) {
          const ox = (by / 16) % 2 ? 16 : 0;
          for (let bx = 0; bx < w; bx += 32) {
            const rx = (bx + ox) % w, k = G.hash(bx + ox, by + seed);
            x.fillStyle = k < 0.5 ? base : dark;
            wrapRect(x, rx, by, 31, 15, w, h);
            x.fillStyle = hi;
            wrapRect(x, rx, by, 31, 1, w, h);
            wrapRect(x, rx, by, 1, 15, w, h);
            x.fillStyle = deep;
            wrapRect(x, rx, by + 15, 32, 1, w, h);
            wrapRect(x, rx + 31, by, 1, 16, w, h);
            if (k > 0.5) {
              x.fillStyle = hi;
              wrapRect(x, rx + 5, by + 3, 6, 1, w, h);
              wrapRect(x, rx + 7, by + 5, 3, 1, w, h);
            }
          }
        }
        speckle(x, w, h, 22, hi, seed + 3, 1);
      } else if (style === 'tech_grid' || style === 'cyber_neon') {
        x.fillStyle = dark; x.fillRect(0, 0, w, h);
        for (let by = 0; by < h; by += 32) {
          for (let bx = 0; bx < w; bx += 32) {
            x.fillStyle = base;
            x.fillRect(bx + 2, by + 2, 28, 28);
            x.fillStyle = style === 'cyber_neon' ? hi : deep;
            x.fillRect(bx, by, 32, 1);
            x.fillRect(bx, by, 1, 32);
            // Rivets / circuit traces
            x.fillStyle = hi;
            x.fillRect(bx + 4, by + 4, 2, 2);
            x.fillRect(bx + 26, by + 4, 2, 2);
            x.fillRect(bx + 4, by + 26, 2, 2);
            x.fillRect(bx + 26, by + 26, 2, 2);
            if (style === 'cyber_neon') {
              x.fillRect(bx + 8, by + 15, 16, 1);
              x.fillRect(bx + 15, by + 8, 1, 16);
            } else {
              x.fillStyle = deep;
              x.fillRect(bx + 6, by + 14, 20, 2);
              x.fillStyle = hi;
              x.fillRect(bx + 6, by + 13, 20, 1);
            }
          }
        }
      } else if (style === 'fungal_bark') {
        // Layered striated bark / jungle wood
        for (let py = 0; py < h; py += 4) {
          x.fillStyle = (py & 4) ? base : dark;
          x.fillRect(0, py, w, 4);
        }
        for (let i = 0; i < 16; i++) {
          const px = Math.floor(G.hash(i, seed + 11) * w);
          const py = Math.floor(G.hash(i, seed + 13) * h);
          const pw = 10 + Math.floor(G.hash(i, seed + 17) * 18);
          x.fillStyle = i % 2 ? hi : deep;
          wrapRect(x, px, py, pw, 2, w, h);
        }
        speckle(x, w, h, 26, hi, seed + 19, 1);
      } else if (style === 'coral_reef') {
        x.fillStyle = dark; x.fillRect(0, 0, w, h);
        for (let i = 0; i < 14; i++) {
          const px = Math.floor(G.hash(i, seed + 21) * w);
          const py = Math.floor(G.hash(i, seed + 23) * h);
          const r = 6 + Math.floor(G.hash(i, seed + 29) * 8);
          x.fillStyle = i % 2 ? base : dark;
          for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) {
            x.beginPath(); x.arc(px + dx, py + dy, r, 0, TAU); x.fill();
            x.strokeStyle = hi; x.lineWidth = 1;
            x.beginPath(); x.arc(px + dx, py + dy, r - 1, Math.PI * 1.1, Math.PI * 1.8); x.stroke();
          }
        }
        speckle(x, w, h, 20, hi, seed + 31, 2);
      } else {
        // 'masonry' or 'temple_ruin': staggered chiseled stone blocks
        x.fillStyle = deep; x.fillRect(0, 0, w, h);
        for (let by = 0; by < h; by += 16) {
          const ox = (by / 16) % 2 ? 16 : 0;
          for (let bx = 0; bx < w; bx += 32) {
            const rx = (bx + ox) % w, k = G.hash(bx + ox, by + seed);
            x.fillStyle = k < 0.5 ? base : dark;
            wrapRect(x, rx + 1, by + 1, 30, 14, w, h);
            x.fillStyle = hi;
            wrapRect(x, rx + 1, by + 1, 29, 1, w, h);
            wrapRect(x, rx + 1, by + 1, 1, 13, w, h);
            x.fillStyle = deep;
            wrapRect(x, rx + 1, by + 14, 30, 1, w, h);
            wrapRect(x, rx + 30, by + 1, 1, 14, w, h);
            if (style === 'temple_ruin' && k > 0.55) {
              // Subtle carved glyph / crack
              x.fillStyle = deep;
              wrapRect(x, rx + 8, by + 6, 12, 1, w, h);
              wrapRect(x, rx + 12, by + 4, 2, 6, w, h);
              x.fillStyle = hi;
              wrapRect(x, rx + 8, by + 7, 12, 1, w, h);
            }
          }
        }
        speckle(x, w, h, 20, hi, seed + 5, 1);
        speckle(x, w, h, 14, deep, seed + 6, 1);
      }
    });
  }

  function buildFarLayerTile(kind, pal) {
    const colA = pal.rock[1] || '#484891';
    const colB = pal.rock[0] || '#24246D';
    const hi = pal.cap[0] || pal.ground[2] || '#FFFFFF';
    return makeTile(512, 160, (x, w, h) => {
      if (kind === 'cityscape') {
        for (let layer = 0; layer < 2; layer++) {
          const baseY = layer === 0 ? 52 : 84;
          const fill = layer === 0 ? colB : colA;
          for (let bx = 0; bx < w; bx += 28 + layer * 10) {
            const k = G.hash(bx, layer + 71);
            const bw = 18 + Math.floor(k * 18);
            const bh = (h - baseY) - Math.floor(G.hash(bx, layer + 83) * 52);
            const by = h - bh;
            x.fillStyle = fill; x.fillRect(bx, by, bw, bh);
            x.fillStyle = hi; x.fillRect(bx, by, bw, 1);
            // Lit neon / skyscraper windows
            for (let wy = by + 6; wy < h - 8; wy += 8) {
              for (let wx = bx + 3; wx < bx + bw - 4; wx += 5) {
                if (G.hash(wx, wy + layer * 13) > 0.45) {
                  x.fillStyle = ((wx + wy) & 4) ? hi : pal.loopRim;
                  x.fillRect(wx, wy, 2, 3);
                }
              }
            }
          }
        }
      } else if (kind === 'pyramids') {
        const pyr = (cx, baseW, peakH, c1, c2) => {
          x.fillStyle = c1;
          x.beginPath(); x.moveTo(cx - baseW / 2, h); x.lineTo(cx, h - peakH); x.lineTo(cx + baseW / 2, h); x.closePath(); x.fill();
          x.fillStyle = c2;
          x.beginPath(); x.moveTo(cx, h - peakH); x.lineTo(cx + baseW / 2, h); x.lineTo(cx, h); x.closePath(); x.fill();
        };
        pyr(110, 180, 108, colA, colB);
        pyr(290, 220, 128, colA, colB);
        pyr(440, 160, 96, colA, colB);
      } else if (kind === 'jungle_canopy') {
        for (let i = 0; i < 16; i++) {
          const cx = i * 32 + 16;
          const r = 24 + Math.floor(G.hash(i, 41) * 18);
          const cy = 96 + Math.floor(G.hash(i, 43) * 28);
          x.fillStyle = i % 2 ? colA : colB;
          x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
          x.fillRect(cx - r, cy, r * 2, h - cy);
          x.strokeStyle = hi; x.lineWidth = 2;
          x.beginPath(); x.arc(cx, cy, r - 1, Math.PI * 1.15, Math.PI * 1.85); x.stroke();
        }
      } else if (kind === 'arches') {
        x.fillStyle = colB; x.fillRect(0, 70, w, h - 70);
        for (let ax = 0; ax < w; ax += 64) {
          x.fillStyle = colA; x.fillRect(ax, 40, 16, h - 40);
          x.fillStyle = hi; x.fillRect(ax, 40, 2, h - 40);
          x.fillStyle = colA;
          x.beginPath(); x.arc(ax + 40, 74, 24, Math.PI, TAU); x.lineTo(ax + 64, 42); x.lineTo(ax + 16, 42); x.closePath(); x.fill();
        }
      } else {
        // 'mountains' or 'volcanoes'
        const ridge = (base, amp, fill, cap, seed) => {
          x.fillStyle = fill; x.beginPath(); x.moveTo(0, h);
          const pts = [];
          for (let i = 0; i <= 16; i++) {
            const px = i * 32, k = G.hash(i % 16, seed);
            const py = base - amp * (0.3 + 0.7 * k) * (i % 2 ? 1 : 0.55);
            pts.push([px, py]);
          }
          for (const p of pts) x.lineTo(p[0], p[1]);
          x.lineTo(w, h); x.closePath(); x.fill();
          x.strokeStyle = cap; x.lineWidth = 2;
          x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
          for (const p of pts) x.lineTo(p[0], p[1]);
          x.stroke();
        };
        ridge(128, 92, colA, hi, 11);
        ridge(148, 70, colB, pal.ground[2] || hi, 17);
      }
    });
  }

  function buildMidLayerTile(kind, pal) {
    const colA = pal.rock[0] || '#24306C';
    const colB = pal.rock[2] || '#6D6D91';
    const cap = pal.cap[0] || '#FFFFFF';
    const deep = pal.rock[3] || '#000024';
    return makeTile(384, 200, (x, w, h) => {
      if (kind === 'trees') {
        for (let i = 0; i < 6; i++) {
          const px = 22 + i * 64 + Math.floor(G.hash(i, 51) * 14);
          const th = 70 + Math.floor(G.hash(i, 52) * 70);
          x.fillStyle = pal.accent[1] || '#6D4824'; x.fillRect(px - 5, h - th, 10, th);
          x.fillStyle = pal.accent[2] || '#B66D24'; x.fillRect(px - 5, h - th, 3, th);
          x.fillStyle = pal.cap[1] || '#009124';
          x.beginPath(); x.arc(px, h - th, 24, 0, TAU); x.fill();
          x.fillStyle = cap;
          x.beginPath(); x.arc(px - 4, h - th - 6, 16, Math.PI, TAU); x.fill();
        }
      } else if (kind === 'towers' || kind === 'pillars') {
        for (let i = 0; i < 6; i++) {
          const px = 14 + i * 64;
          const pw = 20 + Math.floor(G.hash(i, 61) * 14);
          const ph = 90 + Math.floor(G.hash(i, 62) * 90);
          x.fillStyle = colA; x.fillRect(px, h - ph, pw, ph);
          x.fillStyle = colB; x.fillRect(px, h - ph, 4, ph);
          x.fillStyle = deep; x.fillRect(px + pw - 4, h - ph, 4, ph);
          x.fillStyle = cap; x.fillRect(px - 3, h - ph - 3, pw + 6, 4);
          for (let y = h - ph + 16; y < h; y += 22) {
            x.fillStyle = pal.loopRim; x.fillRect(px + 6, y, Math.max(4, pw - 12), 2);
          }
        }
      } else {
        // 'cliffs' or 'ruins'
        for (let i = 0; i < 7; i++) {
          const px = i * 56 + Math.floor(G.hash(i, 41) * 16);
          const pw = 24 + Math.floor(G.hash(i, 42) * 24);
          const ph = 60 + Math.floor(G.hash(i, 43) * 120);
          x.fillStyle = colA; x.fillRect(px, h - ph, pw, ph);
          x.fillStyle = colB; x.fillRect(px, h - ph, 4, ph);
          x.fillStyle = cap; x.fillRect(px - 2, h - ph - 3, pw + 4, 4);
          x.fillStyle = deep; x.fillRect(px + pw - 4, h - ph, 4, ph);
        }
      }
    });
  }

  function buildCavernTile(pal) {
    const bg = pal.rock[3] || '#000024';
    const colA = pal.rock[0] || '#242448';
    const colB = pal.rock[1] || '#48486D';
    const hi = pal.loopRim || pal.cap[0] || '#91DAFF';
    return makeTile(256, 256, (x, w, h) => {
      x.fillStyle = bg; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 5; i++) {
        const px = 12 + i * 50, pw = 14 + (i % 3) * 4;
        x.fillStyle = colA; x.fillRect(px, 0, pw, h);
        x.fillStyle = colB; x.fillRect(px + 2, 0, 3, h);
        x.fillStyle = hi; x.fillRect(px + 2, 0, 1, h);
        for (let y = 24; y < h; y += 48) {
          x.fillStyle = colB; x.fillRect(px + 3, y, pw - 6, 2);
          x.fillStyle = hi; x.fillRect(px + 3, y, Math.max(2, pw - 10), 1);
        }
      }
      speckle(x, w, h, 36, colB, 93, 2);
      speckle(x, w, h, 14, hi, 97, 1);
    });
  }

  function buildThemeAssets(ctx, theme) {
    const P = theme.palette;
    const style = theme.tileStyle || 'masonry';
    const groundTile = buildSurfaceTile(style, P.ground, 10);
    const accentTile = buildSurfaceTile(style === 'checker_grass' ? 'masonry' : style, P.accent, 30);
    const rockTile = buildSurfaceTile('masonry', P.rock, 50);
    return {
      rev: G.ThemeRevisions[theme.id] || 1,
      theme,
      pat: {
        ground: ctx.createPattern(groundTile, 'repeat'),
        accent: ctx.createPattern(accentTile, 'repeat'),
        rock: ctx.createPattern(rockTile, 'repeat'),
        ice: ctx.createPattern(accentTile, 'repeat'),
        snow: ctx.createPattern(groundTile, 'repeat'),
        basalt: ctx.createPattern(groundTile, 'repeat'),
        obsidian: ctx.createPattern(accentTile, 'repeat'),
      },
      farImg: buildFarLayerTile((theme.backdrop && theme.backdrop.farLayer) || 'mountains', P),
      midImg: buildMidLayerTile((theme.backdrop && theme.backdrop.midLayer) || 'cliffs', P),
      caveImg: buildCavernTile(P),
    };
  }

  G.MakerThemes = {
    PRESETS,
    normalizeTheme,
    quantizeGenesisHex,
    hexToRgba,
    buildThemeAssets,
  };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
