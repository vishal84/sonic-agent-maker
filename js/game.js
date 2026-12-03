// game.js — fixed-step game loop, input, camera, game states (title -> play -> results),
// rings/score/lives, death & checkpoint respawn, boss flow.  Simulation is DOM-free so it can
// run under Node for tests (pass {headless:true}).
(function (G) {
  'use strict';
  const VIEW_W = 320, VIEW_H = 224;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  class Game {
    constructor(opts) {
      opts = opts || {};
      this.headless = !!opts.headless;
      this.initialLevel = opts.initialLevel !== undefined ? opts.initialLevel : (opts.level || 0);
      this.levelIndex = opts.level !== undefined ? opts.level : this.initialLevel;
      this.level = this.buildLevelAt(this.levelIndex);
      this.frame = 0; this.time = 0; this.score = 0; this.scoreFlashT = 0; this.rings = 0; this.lives = 3; this.superTimer = 0;
      this.emeralds = opts.emeralds !== undefined ? opts.emeralds : 7;   // all 7 Chaos Emeralds unlocked by default
      this.state = 'title'; this.stateT = 0; this.paused = false; this.debug = false;
      this.cam = { x: 0, y: 0 };
      this.camBounds = Object.assign({}, this.level.bounds);
      this.objs = []; this.pending = []; this.particles = [];
      this.checkpoint = null; this.lastBonusHalo = null; this.sfxQueue = [];
      this.boss = null; this.bossArena = null; this.bossMusic = false;
      this.lightDuration = (this.level && this.level.lightDuration) || 780;
      this.lightTimer = (this.level && this.level.darkMechanic) ? this.lightDuration : 0;
      this.lightLevel = 1; this.lightFlash = 0; this.darknessStage = 0;
      this.darkForced = false; this._prevDarkStage = 0; this._litThisFrame = false;
      this.results = null; this.titleCardT = 0; this.muted = false;
      this.keys = {}; this.input = { left: false, right: false, up: false, down: false, jump: false, start: false };
      this.prevStart = false; this.prevJump = false; this.prevDebugKey = false; this.prevEmeraldKey = false;
      this.sonic = new G.Player(this.level, this.level.start.x, this.level.start.y, 'sonic');
      this.tails = new G.Player(this.level, this.level.start.x - 40, this.level.start.y, 'tails', { cpu: true });
      this.players = [this.sonic, this.tails];
      this.tailsAI = new G.TailsAI(this);
      this.resetLevel(true);
      this.state = opts.skipTitle ? 'play' : 'title';
      if (opts.skipTitle) this.titleCardT = 0;
    }

    // ----------------------------------------------------------- level setup --
    buildLevelAt(index) {
      const list = G.LevelList;
      if (list && list.length) {
        const i = clamp(index | 0, 0, list.length - 1);
        this.levelIndex = i;
        return list[i]();
      }
      this.levelIndex = 0;
      return G.buildLevel();
    }
    // Zone music cue helpers (Ice Cap defaults: music:level, music:boss)
    levelMusicCue() { return 'music:' + ((this.level && this.level.music) || 'level'); }
    bossMusicCue() { return 'music:' + ((this.level && this.level.bossMusic) || 'boss'); }
    loadLevel(index, keepStats) {
      this.level = this.buildLevelAt(index);
      this.sonic.level = this.level;
      this.tails.level = this.level;
      if (!keepStats) { this.score = 0; this.lives = 3; }
      this.checkpoint = null;
      this.lastBonusHalo = null;
      this.results = null;
      this.resetLevel(true);
      this.sfx(this.levelMusicCue());
    }
    loadCustomLevel(levelObj, opts) {
      opts = opts || {};
      if (!levelObj) return;
      this.level = levelObj;
      this.sonic.level = this.level;
      this.tails.level = this.level;
      this.checkpoint = null;
      this.lastBonusHalo = null;
      this.results = null;
      this.paused = false;
      this.resetLevel(true);
      if (opts.skipTitleCard) this.titleCardT = 0;
      if (opts.teleportX !== undefined) {
        this.warpTo(opts.teleportX, opts.teleportY);
      }
      if (this.renderer && this.renderer.rebuildDeco) this.renderer.rebuildDeco();
      if (!opts.silent) this.sfx(this.levelMusicCue());
    }
    warpTo(x, y) {
      const L = this.level;
      if (!L) return;
      const wx = clamp(x, (L.bounds && L.bounds.x1 ? L.bounds.x1 : 0) + 32, (L.bounds ? L.bounds.x2 : L.width) - 32);
      let wy = y;
      if (wy === undefined || wy === null) {
        const hit = L.floorBelow ? L.floorBelow(wx, 0, L.height, 1) : null;
        wy = hit ? hit.y - 24 : (L.start ? L.start.y : 400);
      }
      this.boss = null;
      this.bossArena = null;
      this.bossMusic = false;
      this.camBounds = Object.assign({}, L.bounds);
      // Re-arm any BossTriggers if warping before them
      for (let i = 0; i < this.objs.length; i++) {
        const o = this.objs[i];
        if (o && o.arena && o.fired && wx <= o.arena.x1 + 32) o.fired = false;
      }
      this.sonic.respawn(wx, wy);
      this.sonic.boarding = false;
      this.sonic.gsp = 0;
      this.tails.respawn(Math.max(32, wx - 32), wy);
      this.tails.flying = false;
      this.tails.noPhysics = false;
      this.snapCamera();
      this.titleCardT = 0;
      this.state = 'play';
    }
    nextLevel() {
      if (G.LevelList && this.levelIndex + 1 < G.LevelList.length) {
        this.loadLevel(this.levelIndex + 1, true);
        return true;
      }
      return false;
    }
    resetLevel(fromStart) {
      const L = this.level;
      for (const d of L.dyn.slice()) L.removeDyn(d);
      this.objs = []; this.pending = []; this.particles = [];
      this.boss = null; this.bossArena = null; this.bossMusic = false;
      this.lightDuration = (L && L.lightDuration) || 780;
      this.lightTimer = (L && L.darkMechanic) ? this.lightDuration : 0;
      this.lightLevel = 1; this.lightFlash = 0; this.darknessStage = 0;
      this.darkForced = false; this._prevDarkStage = 0; this._litThisFrame = false;
      this.camBounds = Object.assign({}, L.bounds);
      let cpIndex = 0;
      for (const s of L.spawns) {
        const props = s;
        if (s.type === 'checkpoint') { cpIndex++; props.id = cpIndex; props.on = !!(this.checkpoint && this.checkpoint.id === cpIndex && !fromStart); }
        const o = G.makeObject(this, props);
        if (o) this.objs.push(o);
      }
      const start = (!fromStart && this.checkpoint) ? this.checkpoint : L.start;
      this.sonic.respawn(start.x, start.y);
      this.tails.respawn(start.x - 32, start.y);
      this.sonic.groundObj = null; this.tails.groundObj = null;
      this.tails.flying = false; this.tails.noPhysics = false;
      this.tailsAI = new G.TailsAI(this);
      this.rings = 0;
      if (fromStart) {
        this.checkpoint = null; this.time = 0; this.sonic.facing = 1;
        if (L.snowboardIntro !== false) { this.sonic.boarding = true; this.sonic.gsp = 2; }
        else { this.sonic.boarding = false; this.sonic.gsp = 0; }
      }
      else this.time = this.checkpoint ? this.checkpoint.time : 0;
      this.snapCamera();
      this.titleCardT = fromStart ? 150 : 0;
      this.state = 'play'; this.stateT = 0;
    }
    snapCamera() {
      this.cam.x = clamp(Math.round(this.sonic.x - 152), this.camBounds.x1, this.camBounds.x2 - VIEW_W);
      this.cam.y = clamp(Math.round(this.sonic.y - 96), this.camBounds.y1, this.camBounds.y2 - VIEW_H);
    }
    restart() {
      if (this.levelIndex !== this.initialLevel) {
        this.level = this.buildLevelAt(this.initialLevel);
        this.sonic.level = this.level;
        this.tails.level = this.level;
      }
      this.score = 0; this.scoreFlashT = 0; this.lives = 3; this.checkpoint = null; this.lastBonusHalo = null; this.results = null;
      this.resetLevel(true);
    }

    // ---------------------------------------------------------------- hooks --
    add(o) { this.pending.push(o); return o; }
    sfx(name) { this.sfxQueue.push(name); }
    addScore(n, x, y) {
      const before = this.score;
      this.score += n;
      if (n >= 1000) this.scoreFlashT = Math.max(this.scoreFlashT || 0, 24);
      if (Math.floor(before / 50000) !== Math.floor(this.score / 50000)) {
        this.lives++;
        this.sfx('1up');
        this.scoreFlashT = 48;
      }
      if (x !== undefined && y !== undefined && G.Objects && G.Objects.ScorePopup) {
        this.add(new G.Objects.ScorePopup(this, x, y, n));
      }
    }
    collectRing(n) {
      const before = this.rings; this.rings += n; this.sfx('ring');
      if (Math.floor(before / 100) !== Math.floor(this.rings / 100)) { this.lives++; this.sfx('1up'); }
    }
    setCheckpoint(cp) { this.checkpoint = { x: cp.x, y: cp.y - 20, id: cp.id, time: this.time }; }
    // Hook for Star Post bonus stage halos ('white', 'red_white', 'blue').
    // Placeholder until individual bonus stages are built: awards +20 rings and records entry metadata.
    enterBonusStage(halo, player) {
      const reward = (G.Objects && G.Objects.StarPostHalo && G.Objects.StarPostHalo.PLACEHOLDER_RING_REWARD) || 20;
      const type = (halo && halo.bonusType) || 'white';
      this.lastBonusHalo = {
        type,
        ringsAwarded: reward,
        checkpointId: halo && halo.post ? halo.post.id : null,
        player: player ? player.kind : 'sonic',
        frame: this.frame,
      };
      this.collectRing(reward);
      this.sfx('bonus_halo');
      if (halo && G.Objects && G.Objects.BonusPopup) {
        this.add(new G.Objects.BonusPopup(this, halo.x, halo.y, '+' + reward, type));
      }
      return this.lastBonusHalo;
    }
    killBadnik(obj, p) {
      obj.destroy();
      const fy = obj.cy !== undefined ? obj.cy : obj.y - 12;
      this.add(new G.Objects.Explosion(this, obj.x, obj.cy !== undefined ? obj.cy : (obj.yy !== undefined ? obj.yy : obj.y - 12)));
      if (G.spawnFriend) this.add(G.spawnFriend(this, obj.x, fy, { zone: this.level && this.level.theme }));
      else this.add(new G.Objects.Animal(this, obj.x, fy));
      const chain = p.chain = (p.chain || 0) + 1;
      const pts = chain === 1 ? 100 : chain === 2 ? 200 : chain === 3 ? 500 : chain < 16 ? 1000 : 10000;
      this.addScore(pts, obj.x, fy - 6); this.sfx('badnik');
      if (p.bubbleBouncing) { p.bubbleBouncing = false; p.doubleJumped = false; }
      if (!p.grounded && !(p.flameDashTimer > 0)) { if (p.ysp > 0) p.ysp = -p.ysp; else p.ysp += 1; }
    }
    scatterRings(p) {
      const n = Math.min(this.rings, 32);
      let angle = 101.25 * Math.PI / 180, speed = 4, flip = false;
      for (let i = 0; i < n; i++) {
        if (i === 16) { speed = 2; angle = 101.25 * Math.PI / 180; }
        let xsp = Math.cos(angle) * speed, ysp = -Math.sin(angle) * speed;
        if (flip) { xsp = -xsp; angle += 22.5 * Math.PI / 180; }
        flip = !flip;
        this.add(new G.Objects.LostRing(this, p.x, p.y, xsp, ysp, p.layer));
      }
      this.rings = 0; this.sfx('ringloss');
    }
    startBoss(arena, bossType) {
      this.bossArena = arena;
      // lock the camera to the arena: ceiling to floor in view
      this.camBounds = { x1: arena.x1, y1: arena.floorY - 192, x2: arena.x2, y2: arena.floorY + 32 };
      // Keep arena well-lit until the boss explicitly dims lights (e.g. Phase 2 blackout)
      this.darkForced = false;
      if (this.level && this.level.darkMechanic) {
        this.lightTimer = this.lightDuration;
        this.lightLevel = 1;
        this.darknessStage = 0;
        this._prevDarkStage = 0;
        this.banishGhosts();
      }
      const BossClass = (G.Bosses && G.Bosses[bossType || arena.bossType || 'eggmobile']) || G.Objects.Eggmobile;
      this.boss = this.add(new BossClass(this, arena));
      this.bossMusic = true; this.sfx(this.bossMusicCue());
    }
    bossExploding() {
      this.darkForced = false;
      if (this.level && this.level.darkMechanic) {
        this.lightTimer = this.lightDuration;
        this.lightLevel = 1;
        this.darknessStage = 0;
        this._prevDarkStage = 0;
        this.banishGhosts();
      }
      this.sfx('music:stop');
    }
    bossDefeated() {
      this.boss = null;
      this.darkForced = false;
      if (this.level && this.level.darkMechanic) {
        this.lightTimer = this.lightDuration;
        this.lightLevel = 1;
        this.darknessStage = 0;
        this._prevDarkStage = 0;
        this.banishGhosts();
      }
      const A = this.bossArena, cx = Math.abs(this.sonic.x - (A.x1 + 96)) > Math.abs(this.sonic.x - (A.x2 - 96)) ? A.x1 + 96 : A.x2 - 96;
      this.add(new G.Objects.Capsule(this, cx, A.floorY));
    }

    // --------------------------------------------------- darkness & switches --
    banishGhosts() {
      const Ghost = G.Objects && G.Objects.Ghost;
      if (!Ghost) return;
      for (let i = 0; i < this.objs.length; i++) {
        const o = this.objs[i];
        if (!o.dead && o instanceof Ghost && !o.banished) o.banish();
      }
      for (let i = 0; i < this.pending.length; i++) {
        const o = this.pending[i];
        if (!o.dead && o instanceof Ghost && !o.banished) o.banish();
      }
    }
    pullLightSwitch(duration) {
      this.lightDuration = duration || (this.level && this.level.lightDuration) || 780;
      this.lightTimer = this.lightDuration;
      this.lightLevel = 1;
      this.lightFlash = 18;
      this.darknessStage = 0;
      this._prevDarkStage = 0;
      this._litThisFrame = true;
      if (!this.boss) this.darkForced = false;
      this.sfx('switch');
      this.banishGhosts();
    }
    dimLights(frames) {
      this.lightDuration = this.lightDuration || (this.level && this.level.lightDuration) || 780;
      const target = frames !== undefined ? Math.max(0, frames) : 45;
      this.lightTimer = Math.min(this.lightTimer, target);
      this.darkForced = true;
      let lvl = this.lightDuration > 0 ? clamp(this.lightTimer / this.lightDuration, 0, 1) : 1;
      if (this.sonic && this.sonic.super) lvl = Math.max(lvl, 0.85);
      this.lightLevel = lvl;
      this.darknessStage = lvl > 0.65 ? 0 : lvl > 0.35 ? 1 : lvl > 0.15 ? 2 : 3;
      this.sfx('darkness');
    }
    updateDarkness() {
      if (this._litThisFrame) {
        this._litThisFrame = false;
        this.banishGhosts();
        return;
      }
      if (this.lightFlash > 0) this.lightFlash--;
      const L = this.level;
      if (this.bossArena && !this.boss) {
        // Egg Capsule celebration: keep lights bright
        this.lightTimer = this.lightDuration;
        this.darkForced = false;
      } else if (this.bossArena && this.boss && !this.darkForced) {
        // Boss arena before blackout phase: keep lights bright
        this.lightTimer = this.lightDuration;
      } else if (this.sonic.x >= (L.darkStartX || 0) || this.darkForced) {
        this.lightTimer = Math.max(0, this.lightTimer - 1);
      }
      let lvl = this.lightDuration > 0 ? clamp(this.lightTimer / this.lightDuration, 0, 1) : 1;
      if (this.sonic.super) lvl = Math.max(lvl, 0.85);
      this.lightLevel = lvl;
      this.darknessStage = lvl > 0.65 ? 0 : lvl > 0.35 ? 1 : lvl > 0.15 ? 2 : 3;

      if (this.darknessStage === 0) {
        this.banishGhosts();
      } else if (!this.sonic.dead && G.Objects && G.Objects.Ghost) {
        const Ghost = G.Objects.Ghost;
        const target = this.darknessStage === 1 ? 1 : this.darknessStage === 2 ? 2 : 3;
        let active = 0;
        for (let i = 0; i < this.objs.length; i++) {
          const o = this.objs[i];
          if (!o.dead && o instanceof Ghost && !o.banished) active++;
        }
        for (let i = 0; i < this.pending.length; i++) {
          const o = this.pending[i];
          if (!o.dead && o instanceof Ghost && !o.banished) active++;
        }
        const enteredStage = this.darknessStage > this._prevDarkStage;
        if (active < target && ((this.frame % 90) === 0 || (enteredStage && active === 0))) {
          const onRight = ((active + (this.frame >> 6)) & 1) === 0;
          const gx = onRight ? (this.cam.x + VIEW_W - 8) : (this.cam.x + 8);
          const gy = this.cam.y + 24 + ((active * 28) % 64);
          this.add(new Ghost(this, gx, gy));
          this.sfx('ghost');
        }
      }
      this._prevDarkStage = this.darknessStage;
    }
    levelClear() {
      if (this.state !== 'play') return;
      this.state = 'results'; this.stateT = 0;
      const secs = this.time / 60;
      const timeBonus = secs < 30 ? 50000 : secs < 45 ? 10000 : secs < 60 ? 5000 : secs < 90 ? 4000 : secs < 120 ? 3000 : secs < 180 ? 2000 : secs < 240 ? 1000 : secs < 300 ? 500 : 0;
      this.results = {
        timeBonus,
        ringBonus: this.rings * 100,
        total: 0,
        done: false,
        doneFlashT: 0,
        animT: 0,
        ticking: false,
        timeZeroed: false,
        ringZeroed: false,
        sparks: [],
      };
      this.sonic.lockInput = true; this.sonic.input.left = this.sonic.input.right = false;
      this.sonic.victory = true;
      this.sfx('music:clear');
    }

    // ---------------------------------------------------------------- input --
    // Called by the host each frame with the raw key state; headless tests drive game.input directly.
    readKeys(keys) {
      const k = keys;
      const i = this.input;
      i.left = !!(k.ArrowLeft || k.KeyA); i.right = !!(k.ArrowRight || k.KeyD);
      i.up = !!(k.ArrowUp || k.KeyW); i.down = !!(k.ArrowDown || k.KeyS);
      i.jump = !!(k.Space || k.KeyZ || k.KeyX || k.KeyJ || k.KeyK);
      i.start = !!(k.Enter);
      if (k.Backquote && !this.prevDebugKey) this.debug = !this.debug;
      this.prevDebugKey = !!k.Backquote;
      if (k.KeyE && !this.prevEmeraldKey) { this.emeralds = this.emeralds >= 7 ? 0 : 7; this.sfx('emerald'); }
      this.prevEmeraldKey = !!k.KeyE;
    }

    // ----------------------------------------------------------------- step --
    step() {
      const startPressed = this.input.start && !this.prevStart;
      this.prevStart = this.input.start;
      const jumpPressed = this.input.jump && !this.prevJump;
      this.prevJump = this.input.jump;
      if (this.state === 'title') {
        this.stateT++;
        if (startPressed || this.input.jump) { this.restart(); this.sfx(this.levelMusicCue()); }
        return;
      }
      if (this.state === 'gameover' || this.state === 'end') {
        this.stateT++;
        if (startPressed && this.stateT > 60) { this.state = 'title'; this.stateT = 0; this.sfx('music:title'); }
        return;
      }
      if (this.state === 'play' && startPressed && this.titleCardT < 120) { this.paused = !this.paused; this.sfx('pause'); }
      if (this.paused) return;

      this.frame++;
      if (this.scoreFlashT > 0) this.scoreFlashT--;
      this._litThisFrame = false;
      if (this.titleCardT > 0) this.titleCardT--;
      if (this.state === 'play' && !this.sonic.dead && this.titleCardT < 120) this.time++;
      if (this.state === 'results') {
        if (this.updateResults(startPressed, jumpPressed)) return;
      }

      // player input (Sonic)
      const s = this.sonic, si = s.input;
      if (this.godMode && s) { s.invincible = Math.max(s.invincible || 0, 120); }
      if (this.state === 'play' && this.titleCardT < 120) {
        si.left = this.input.left; si.right = this.input.right; si.up = this.input.up; si.down = this.input.down; si.jump = this.input.jump;
      } else { si.left = si.right = si.up = si.down = si.jump = false; }

      // objects first (platforms carry players), then players
      const camX1 = this.cam.x - 416, camX2 = this.cam.x + VIEW_W + 416;
      for (let i = 0; i < this.objs.length; i++) {
        const o = this.objs[i];
        if (o.dead) continue;
        if (!o.always && (o.x + (o.w || 0) < camX1 || o.x > camX2)) continue;
        o.update();
      }
      s.update();
      this.tailsAI.update();
      this.tails.update();
      this.afterPlayer(s); this.afterPlayer(this.tails);
      for (const p of this.players) for (const e of p.events) this.playerEvent(p, e);
      // Super form: lose a ring every superForm.ringDrainFrames, revert at zero; sparkles while moving
      const sf = s.abilities.superForm;
      if (s.super && sf && this.state === 'play') {
        if (++this.superTimer >= sf.ringDrainFrames) { this.superTimer = 0; if (this.rings > 0) this.rings--; if (this.rings <= 0) s.revertSuper(); }
        if ((this.frame & 3) === 0 && s.speed > 2) this.add(new G.Objects.Sparkle(this, s.x + (Math.random() - 0.5) * 28, s.y + (Math.random() - 0.5) * 28));
      }

      // darkness & dynamic ghost haunting (Act 2 darkMechanic levels)
      if (this.state === 'play' && this.level && this.level.darkMechanic && this.titleCardT < 120) {
        this.updateDarkness();
      }
      // particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const q = this.particles[i];
        q.x += q.xsp; q.y += q.ysp; q.ysp += q.g; q.life--;
        if (q.life <= 0) { this.particles[i] = this.particles[this.particles.length - 1]; this.particles.pop(); }
      }
      // integrate pending objects, compact dead ones
      if (this.pending.length) { for (const o of this.pending) this.objs.push(o); this.pending.length = 0; }
      if ((this.frame & 15) === 0) this.objs = this.objs.filter((o) => !o.dead);

      this.updateCamera();
      this.updateDeath();
    }
    afterPlayer(p) {
      if (p.dead || p.noPhysics) return;
      // level boundaries (camera-locked during the boss)
      const b = this.camBounds;
      if (p.x < b.x1 + 16) { p.x = b.x1 + 16; if (p.xsp < 0) p.xsp = 0; if (p.gsp < 0) p.gsp = 0; }
      if (p.x > b.x2 - 16) { p.x = b.x2 - 16; if (p.xsp > 0) p.xsp = 0; if (p.gsp > 0) p.gsp = 0; }
      if (p.landed) p.chain = 0;
    }
    playerEvent(p, e) {
      switch (e) {
        case 'jump': this.sfx('jump'); break;
        case 'roll': this.sfx('roll'); break;
        case 'skid': if ((this.frame & 7) === 0) this.sfx('skid'); break;
        case 'spindash': this.sfx('spindash'); break;
        case 'dashrelease': this.sfx('dashrelease'); break;
        case 'hurt': this.sfx('hurt'); break;
        case 'doublejump': {
          // 1) Super Sonic: 50+ rings AND all 7 Chaos Emeralds -> transform
          const sf = p.abilities.superForm;
          if (sf && !p.cpu && this.state === 'play' && this.rings >= sf.rings && this.emeralds >= (sf.emeralds || 7)) {
            p.doubleJumped = true;
            p.startTransform();
            this.sfx('transform');
            break;
          }
          // 2) Authentic Sonic 3 elemental shield mid-air action (Bubble Bounce, Lightning Double Jump, Flame Dash)
          if (p.shield && !p.doubleJumped && !p.super) {
            const act = p.triggerShieldAbility();
            if (act) {
              this.sfx(act);
              if (act === 'thunder_jump' && G.spawnLightningSparks) G.spawnLightningSparks(this, p.x, p.y);
            }
            break;
          }
          // 3) Otherwise: Sonic 3 Jump Shield (Insta-Shield) when unshielded
          if (p.abilities.doubleJump && !p.shield && !p.doubleJumped && !p.super) {
            if (p.triggerDoubleJump()) this.sfx('instashield');
          }
          break;
        }
        case 'bubble_bounce': this.sfx('bubble_bounce'); break;
        case 'thunder_jump': this.sfx('thunder_jump'); if (G.spawnLightningSparks) G.spawnLightningSparks(this, p.x, p.y); break;
        case 'flame_dash': this.sfx('flame_dash'); break;
        case 'super': this.superTimer = 0; this.sfx('music:super'); break;
        case 'unsuper': this.sfx(this.boss ? this.bossMusicCue() : this.levelMusicCue()); break;
        case 'die': if (p === this.sonic) { this.sfx('die'); this.sfx('music:stop'); } break;
        case 'land': if (p.boarding && Math.abs(p.gsp) > 4) G.shards(this, p.x, p.y + p.hr, 4, ['#f8f8f8', '#d0e8ff'], { up: 1.5, speed: 1 }); break;
      }
    }
    updateCamera() {
      const s = this.sonic, cam = this.cam, b = this.camBounds;
      if (s.dead) return;
      // horizontal: 16px window in the middle of the screen
      const relX = s.x - cam.x;
      let dx = 0;
      if (relX < 144) dx = relX - 144; else if (relX > 160) dx = relX - 160;
      dx = clamp(dx, -16, 16);
      cam.x += dx;
      // vertical: focus 96px from the top when grounded; 32..96 window in the air
      const relY = s.y - cam.y;
      let dy = 0;
      if (s.grounded) {
        const maxV = Math.abs(s.gsp) >= 8 ? 16 : 6;
        dy = clamp(relY - 96, -maxV, maxV);
      } else {
        if (relY < 32) dy = relY - 32; else if (relY > 96) dy = relY - 96;
        dy = clamp(dy, -16, 16);
      }
      cam.y += dy;
      cam.x = clamp(cam.x, b.x1, b.x2 - VIEW_W);
      cam.y = clamp(cam.y, b.y1, b.y2 - VIEW_H);
      cam.x = Math.round(cam.x); cam.y = Math.round(cam.y);
    }
    updateDeath() {
      const s = this.sonic;
      if (!s.dead) return;
      if (s.deadTimer > 60 && s.y > this.cam.y + VIEW_H + 48) {
        this.lives--;
        if (this.lives <= 0) { this.state = 'gameover'; this.stateT = 0; this.sfx('music:gameover'); }
        else { this.resetLevel(false); this.sfx(this.levelMusicCue()); }
      }
    }
    burstResultSparks(x, y, cols, n) {
      const r = this.results;
      if (!r) return;
      r.sparks = r.sparks || [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (i % 3) * 0.14;
        const sp = 1.2 + (i % 4) * 0.42;
        r.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.55, life: 22 + (i % 3) * 4, col: cols[i % cols.length] });
      }
    }
    updateResults(startPressed, jumpPressed) {
      const r = this.results; this.stateT++;
      r.animT = (r.animT || 0) + 1;
      if (r.sparks && r.sparks.length) {
        for (let i = r.sparks.length - 1; i >= 0; i--) {
          const q = r.sparks[i];
          q.x += q.vx; q.y += q.vy; q.vy += 0.05; q.life--;
          if (q.life <= 0) r.sparks.splice(i, 1);
        }
      }
      const advance = startPressed !== undefined ? startPressed : (this.input.start && !this.prevStart);
      const skip = !!(advance || jumpPressed);
      if (r.done) {
        r.doneFlashT = (r.doneFlashT || 0) + 1;
        if (this.stateT > 60 && advance) {
          if (G.LevelList && this.levelIndex + 1 < G.LevelList.length) { this.nextLevel(); }
          else { this.state = 'end'; this.stateT = 0; }
          return true;
        }
        return false;
      }
      if (this.stateT < 120) return false;
      // Classic S3&K fast-tally skip: pressing Jump or Enter banks remaining bonuses cleanly
      if (skip && (r.timeBonus > 0 || r.ringBonus > 0)) {
        const rem = r.timeBonus + r.ringBonus;
        r.timeBonus = 0;
        r.ringBonus = 0;
        r.total += rem;
        this.addScore(rem);
        r.done = true;
        r.doneFlashT = 1;
        r.ticking = false;
        this.stateT = 0;
        this.burstResultSparks(252, 134, ['#ffffff', '#fcda00', '#00da48', '#fc2424'], 14);
        this.sfx('tallydone');
        return false;
      }
      // Dynamic S3&K x Mania tally acceleration for large speedrun / high-ring bonuses
      const stepT = r.timeBonus > 15000 ? 500 : 100;
      const stepR = r.ringBonus > 5000 ? 200 : 100;
      let moved = false;
      if (r.timeBonus > 0) {
        const d = Math.min(stepT, r.timeBonus);
        r.timeBonus -= d; r.total += d; this.addScore(d); moved = true;
        if (r.timeBonus === 0 && !r.timeZeroed) {
          r.timeZeroed = true;
          this.burstResultSparks(266, 95, ['#ffffff', '#6db6fc', '#00da48'], 7);
        }
      }
      if (r.ringBonus > 0) {
        const d = Math.min(stepR, r.ringBonus);
        r.ringBonus -= d; r.total += d; this.addScore(d); moved = true;
        if (r.ringBonus === 0 && !r.ringZeroed) {
          r.ringZeroed = true;
          this.burstResultSparks(266, 112, ['#ffffff', '#fcda00', '#fc9100'], 7);
        }
      }
      r.ticking = moved;
      if (moved) { if ((this.frame & 3) === 0) this.sfx('tally'); }
      else {
        r.done = true; r.doneFlashT = 1; r.ticking = false; this.stateT = 0;
        this.burstResultSparks(252, 134, ['#ffffff', '#fcda00', '#00da48', '#fc2424'], 14);
        this.sfx('tallydone');
      }
      return false;
    }
    timeString() {
      const t = Math.floor(this.time / 60), m = Math.floor(t / 60), s = t % 60;
      return m + ':' + (s < 10 ? '0' : '') + s;
    }
  }
  G.Game = Game; G.VIEW_W = VIEW_W; G.VIEW_H = VIEW_H;

  // ------------------------------------------------------------ browser host --
  G.boot = function (canvas) {
    G.buildSprites();
    const game = new Game({});
    const renderer = game.renderer = new G.Renderer(game, canvas);
    const audio = game.audio = new G.Audio();
    const keys = game.keys;
    const KEYS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyZ', 'KeyX', 'KeyJ', 'KeyK', 'KeyA', 'KeyD', 'KeyW', 'KeyS', 'Enter', 'KeyR', 'KeyM', 'KeyE', 'Backquote'];
    const isTyping = (el) => !!(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable));
    window.addEventListener('keydown', (e) => {
      if (isTyping(document.activeElement) || isTyping(e.target)) return;
      if (KEYS.indexOf(e.code) >= 0) e.preventDefault();
      if (e.repeat) return;
      keys[e.code] = true;
      audio.resume();
      if (e.code === 'KeyR') {
        if (game.lives <= 0) game.lives = 3;
        game.checkpoint = null; game.results = null;
        game.resetLevel(true);
        audio.music((game.level && game.level.music) || 'level');
      }
      if (e.code === 'KeyM') audio.toggleMute();
    });
    window.addEventListener('keyup', (e) => {
      if (isTyping(document.activeElement) || isTyping(e.target)) { keys[e.code] = false; return; }
      keys[e.code] = false;
    });
    window.addEventListener('pointerdown', () => audio.resume());   // a click also unlocks audio (title music)
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
    // gamepad (optional; getGamepads throws in iframes without the gamepad permission)
    const pollPad = () => {
      let pads = null;
      try { pads = navigator.getGamepads ? navigator.getGamepads() : null; } catch (e) { return; }
      const p = pads && pads[0];
      if (!p) return;
      const ax = p.axes[0] || 0;
      keys.ArrowLeft = keys.ArrowLeft || ax < -0.5 || (p.buttons[14] && p.buttons[14].pressed);
      keys.ArrowRight = keys.ArrowRight || ax > 0.5 || (p.buttons[15] && p.buttons[15].pressed);
      keys.ArrowUp = keys.ArrowUp || (p.axes[1] || 0) < -0.5 || (p.buttons[12] && p.buttons[12].pressed);
      keys.ArrowDown = keys.ArrowDown || (p.axes[1] || 0) > 0.5 || (p.buttons[13] && p.buttons[13].pressed);
      keys.KeyZ = keys.KeyZ || [0, 1, 2].some((b) => p.buttons[b] && p.buttons[b].pressed);
      keys.Enter = keys.Enter || (p.buttons[9] && p.buttons[9].pressed);
    };
    let last = performance.now(), acc = 0;
    const STEP = 1000 / 60;
    function frame(now) {
      acc += Math.min(100, now - last); last = now;
      let n = 0;
      while (acc >= STEP && n < 4) {
        pollPad();
        game.readKeys(keys);
        game.step();
        for (const s of game.sfxQueue) audio.play(s);
        game.sfxQueue.length = 0;
        acc -= STEP; n++;
      }
      renderer.render();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return game;
  };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
