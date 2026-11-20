// friends/base.js — Extensible freed-friend (Flicky & pals) registry, movement behaviors,
// zone-aware picker, and DOM-free pixel-grid helper.
// Individual friend modules live in js/friends/<friend-slug>.js and register via G.registerFriend.
// DOM-free on load (sprites are only built when G.buildSprites() runs).
(function (G) {
  'use strict';

  G.Friends = G.Friends || {};
  G.FriendList = G.FriendList || [];
  G.FriendAliases = G.FriendAliases || {};

  const BEHAVIOR_DEFAULTS = {
    hop: {
      xspMin: 1.0,
      xspMax: 1.8,
      initialYsp: -4.0,
      bounceY: -3.5,
      gravity: 0.21875,
    },
    flutter: {
      xspMin: 1.1,
      xspMax: 1.9,
      initialYsp: -3.8,
      bounceY: -3.2,
      gravity: 0.135,
      flapAmp: 0.08,
      flapFreq: 0.28,
      flapSpeed: 4,
    },
    fly: {
      xspMin: 1.4,
      xspMax: 2.2,
      initialYsp: -3.4,
      bounceY: -2.8,
      gravity: 0.12,
      cruiseAfter: 18,
      flapAmp: 0.55,
      flapFreq: 0.18,
      flapSpeed: 3,
    },
    bounce: {
      xspMin: 0.9,
      xspMax: 1.65,
      initialYsp: -4.6,
      bounceY: -4.3,
      gravity: 0.20,
    },
    slide: {
      xspMin: 1.15,
      xspMax: 1.85,
      initialYsp: -3.6,
      bounceY: -2.7,
      gravity: 0.21,
      slideFrames: 10,
      slideBoost: 1.2,
    },
  };
  G.FriendBehaviors = BEHAVIOR_DEFAULTS;

  // Build a G.Pix canvas-free bitmap from an ASCII row array and palette map.
  // '.' and ' ' represent transparent pixels. Call only inside sprite builders.
  G.pixFromGrid = function (rows, palette) {
    const h = rows.length;
    const w = h > 0 ? rows[0].length : 0;
    const p = new G.Pix(w, h);
    for (let y = 0; y < h; y++) {
      const row = rows[y];
      for (let x = 0; x < w; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const col = palette[ch];
        if (col) p.set(x, y, col);
      }
    }
    return p;
  };

  function resolveFriendId(id) {
    if (!id) return null;
    if (G.Friends[id]) return id;
    const mapped = G.FriendAliases[id];
    if (mapped && G.Friends[mapped]) return mapped;
    return null;
  }
  G.resolveFriendId = resolveFriendId;

  function registerSpriteBuilderSafe(fn) {
    if (typeof G.registerSpriteBuilder === 'function') {
      G.registerSpriteBuilder(fn);
    } else {
      G.SpriteBuilders = G.SpriteBuilders || [];
      G.SpriteBuilders.push(fn);
    }
  }

  G.registerFriend = function (id, def) {
    if (!id || !def) return null;
    const behavior = def.behavior || 'hop';
    const basePhys = BEHAVIOR_DEFAULTS[behavior] || BEHAVIOR_DEFAULTS.hop;
    const fullDef = Object.assign({}, def, {
      id,
      name: def.name || id,
      species: def.species || '',
      zones: Array.isArray(def.zones) && def.zones.length ? def.zones.slice() : null,
      behavior,
      physics: Object.assign({}, basePhys, def.physics || {}),
      spritePrefix: def.spritePrefix || id,
      aliases: Array.isArray(def.aliases) ? def.aliases.slice() : [],
      spriteAliases: def.spriteAliases ? Object.assign({}, def.spriteAliases) : null,
    });

    G.Friends[id] = fullDef;
    if (G.FriendList.indexOf(id) < 0) G.FriendList.push(id);
    for (let i = 0; i < fullDef.aliases.length; i++) {
      G.FriendAliases[fullDef.aliases[i]] = id;
    }

    if (typeof fullDef.buildSprites === 'function') {
      registerSpriteBuilderSafe(function buildFriendSprites(GG) {
        fullDef.buildSprites(GG, fullDef);
        if (fullDef.spriteAliases && GG.sprites) {
          const entries = Object.entries(fullDef.spriteAliases);
          for (let i = 0; i < entries.length; i++) {
            const aliasName = entries[i][0];
            const targetName = entries[i][1];
            if (GG.sprites[targetName]) {
              GG.sprites[aliasName] = GG.sprites[targetName];
            }
          }
        }
      });
    }

    return fullDef;
  };

  function getZonePoolInfo(zoneTheme) {
    const natives = [];
    const universals = [];
    const customFriends = (zoneTheme && G.Themes && G.Themes[zoneTheme] && Array.isArray(G.Themes[zoneTheme].friends))
      ? G.Themes[zoneTheme].friends : null;
    for (let i = 0; i < G.FriendList.length; i++) {
      const id = G.FriendList[i];
      const def = G.Friends[id];
      if (!def) continue;
      if (customFriends && customFriends.indexOf(id) >= 0) {
        natives.push(id);
      } else if (!def.zones || def.zones.length === 0) {
        universals.push(id);
      } else if (zoneTheme && def.zones.indexOf(zoneTheme) >= 0) {
        natives.push(id);
      }
    }
    // Interleave zone-native friends with universal classics so Capsule bursts
    // immediately showcase zone natives mixed with a rich variety of classic species.
    const pool = [];
    let ni = 0, ui = 0;
    while (ni < natives.length || ui < universals.length) {
      if (ni < natives.length) pool.push(natives[ni++]);
      if (ui < universals.length) pool.push(universals[ui++]);
    }
    if (pool.length === 0) {
      return { pool: G.FriendList.slice(), natives: [], universals: G.FriendList.slice() };
    }
    return { pool, natives, universals };
  }

  G.getFriendPool = function (zoneTheme) {
    return getZonePoolInfo(zoneTheme).pool;
  };

  G.pickFriend = function (zoneTheme, opts) {
    const info = getZonePoolInfo(zoneTheme);
    const pool = info.pool;
    if (!pool.length) return 'flicky';
    if (opts && opts.index !== undefined && opts.index !== null) {
      const idx = ((opts.index | 0) % pool.length + pool.length) % pool.length;
      return pool[idx];
    }
    if (info.natives.length > 0 && info.universals.length > 0 && Math.random() < 0.35) {
      return info.natives[Math.floor(Math.random() * info.natives.length)];
    }
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const BaseObj = (G.Objects && G.Objects.Obj) || class FallbackObj {
    constructor(game, x, y) { this.game = game; this.x = x; this.y = y; this.dead = false; }
    get level() { return this.game && this.game.level; }
    destroy() { this.dead = true; }
  };

  class Friend extends BaseObj {
    constructor(game, x, y, dir, kind, opts) {
      super(game, x, y);
      opts = opts || {};
      const zone = opts.zone !== undefined ? opts.zone : (game && game.level && game.level.theme) || null;
      const requested = kind || opts.kind;
      const resolved = requested ? (resolveFriendId(requested) || requested) : G.pickFriend(zone, opts);
      const def = G.Friends[resolved] || null;
      const behavior = (def && def.behavior) || 'hop';
      const phys = Object.assign({}, BEHAVIOR_DEFAULTS[behavior] || BEHAVIOR_DEFAULTS.hop, def && def.physics);

      const moveDir = dir ? (dir > 0 ? 1 : -1) : (Math.random() < 0.5 ? -1 : 1);
      const speed = phys.xspMin + Math.random() * Math.max(0, phys.xspMax - phys.xspMin);

      this.kind = resolved;
      this.friendDef = def;
      this.behavior = behavior;
      this.phys = phys;
      this.dir = moveDir;
      this.xsp = moveDir * speed;
      this.ysp = phys.initialYsp !== undefined ? phys.initialYsp : -4.0;
      this.life = opts.life !== undefined ? opts.life : ((def && def.life) || 420);
      this.t = 0;
      this.hops = 0;
      this.sliding = 0;
      this.cruising = false;
      this.cruiseStart = 0;
      this.always = true;
      this.z = 2;

      if (def && typeof def.onSpawn === 'function') {
        def.onSpawn(this);
      }
    }

    update() {
      const p = this.phys;
      const def = this.friendDef;
      const L = this.level;
      this.t++;

      if (this.behavior === 'fly') {
        const cruiseAfter = p.cruiseAfter !== undefined ? p.cruiseAfter : 18;
        if (!this.cruising) {
          this.ysp += p.gravity;
          this.x += this.xsp;
          this.y += this.ysp;
          if (this.t >= cruiseAfter && this.ysp >= -0.4) {
            this.cruising = true;
            this.cruiseStart = this.t;
          }
        } else {
          const amp = p.flapAmp !== undefined ? p.flapAmp : 0.55;
          const freq = p.flapFreq !== undefined ? p.flapFreq : 0.18;
          this.ysp = Math.sin((this.t - this.cruiseStart) * freq) * amp;
          this.x += this.xsp;
          this.y += this.ysp;
        }
        // Keep flying friends cleanly above rising slopes/floors
        if (L && L.raycast) {
          const h = L.raycast(this.x, this.y - 8, 0, 1, 14, 1, {});
          if (h && h.t <= 14) {
            this.y = h.y - 4;
            this.ysp = Math.min(this.ysp, p.bounceY || -2.4);
            this.hops++;
            if (def && typeof def.onHop === 'function') def.onHop(this);
          }
        }
      } else if (this.behavior === 'slide' && this.sliding > 0) {
        this.sliding--;
        const boost = p.slideBoost !== undefined ? p.slideBoost : 1.2;
        this.x += this.xsp * boost;
        if (L && L.raycast) {
          const h = L.raycast(this.x, this.y - 8, 0, 1, 16, 1, {});
          if (h && h.t <= 16) {
            this.y = h.y;
            this.ysp = 0;
          } else {
            // Slid off a ledge — transition cleanly into air
            this.sliding = 0;
          }
        }
        if (this.sliding === 0) {
          this.ysp = p.bounceY;
          this.hops++;
          if (def && typeof def.onHop === 'function') def.onHop(this);
        }
      } else {
        // 'hop', 'bounce', 'flutter', and airborne phase of 'slide'
        let gAcc = p.gravity;
        if (this.behavior === 'flutter') {
          const amp = p.flapAmp !== undefined ? p.flapAmp : 0.08;
          const freq = p.flapFreq !== undefined ? p.flapFreq : 0.28;
          gAcc += Math.sin(this.t * freq) * amp;
        }
        this.ysp += gAcc;
        if (this.behavior === 'flutter' && this.ysp > 2.6) this.ysp = 2.6;
        this.x += this.xsp;
        this.y += this.ysp;

        if (this.ysp > 0 && L && L.raycast) {
          const probe = 8 + this.ysp + 1;
          const h = L.raycast(this.x, this.y - 8, 0, 1, probe, 1, {});
          if (h && h.t <= probe) {
            this.y = h.y;
            if (this.behavior === 'slide') {
              this.ysp = 0;
              this.sliding = p.slideFrames !== undefined ? p.slideFrames : 10;
              if (def && typeof def.onHop === 'function') def.onHop(this);
            } else {
              this.ysp = p.bounceY;
              this.hops++;
              if (def && typeof def.onHop === 'function') def.onHop(this);
            }
          }
        }
      }

      if (def && typeof def.onUpdate === 'function') {
        def.onUpdate(this);
      }

      const maxY = (L && L.height) ? L.height + 32 : 4096;
      if (--this.life <= 0 || this.y > maxY) {
        this.dead = true;
      }
    }

    getSpriteName() {
      const def = this.friendDef;
      if (def && typeof def.selectSprite === 'function') {
        return def.selectSprite(this);
      }
      const pfx = (def && def.spritePrefix) || this.kind;
      const hasF2 = !!(G.sprites && G.sprites[pfx + '2']);

      if (this.behavior === 'flutter' || this.behavior === 'fly') {
        const step = Math.max(1, this.phys.flapSpeed || 4);
        const tick = Math.floor(this.t / step);
        if (hasF2) {
          const cyc = [0, 1, 2, 1][tick & 3];
          return pfx + cyc;
        }
        return pfx + (tick & 1);
      }
      if (this.behavior === 'slide') {
        if (this.sliding > 0) return hasF2 ? (pfx + '2') : (pfx + '1');
        return pfx + (this.ysp < 0 ? '0' : '1');
      }
      // 'hop' & 'bounce'
      if (hasF2 && Math.abs(this.ysp) < 1.0) return pfx + '2';
      return pfx + (this.ysp < 0 ? '0' : '1');
    }

    draw(ctx) {
      G.blit(ctx, this.getSpriteName(), this.x, this.y, { flip: this.xsp < 0 });
    }
  }

  G.Friend = Friend;

  G.spawnFriend = function (game, x, y, opts) {
    opts = opts || {};
    const zone = opts.zone !== undefined ? opts.zone : (game && game.level && game.level.theme) || null;
    const kind = opts.kind ? (resolveFriendId(opts.kind) || opts.kind) : G.pickFriend(zone, opts);
    return new Friend(game, x, y, opts.dir, kind, opts);
  };

  if (G.Objects) {
    G.Objects.Friend = Friend;
    G.Objects.Animal = Friend;
  }
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
