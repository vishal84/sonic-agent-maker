// tails.js — CPU Tails: follows Sonic's position/input history with a 16-frame delay (S2/S3 style),
// jumps when stuck or when Sonic is far above, and flies back in when lost off-screen.
(function (G) {
  'use strict';
  const HIST = 64, DELAY = 16;

  class TailsAI {
    constructor(game) {
      this.game = game;
      this.hist = [];           // ring buffer of Sonic snapshots
      this.offscreen = 0; this.stuck = 0; this.flying = false; this.flyT = 0; this.respawnT = 0;
      this.jumpHold = 0; this.lastX = 0; this.idleT = 0;
    }
    record() {
      const s = this.game.sonic, i = s.input;
      this.hist.push({ x: s.x, y: s.y, left: i.left, right: i.right, up: i.up, down: i.down, jump: i.jump, grounded: s.grounded, layer: s.layer });
      if (this.hist.length > HIST) this.hist.shift();
    }
    update() {
      const g = this.game, s = g.sonic, t = g.tails, inp = t.input, cam = g.cam;
      this.record();
      const target = this.hist[Math.max(0, this.hist.length - 1 - DELAY)];
      t.flying = this.flying;

      // ---- flying back in (no collision) -------------------------------------
      if (this.flying) {
        this.flyT++;
        t.noPhysics = true; t.dead = false; t.hurt = false; t.layer = s.layer;
        const tx = s.x, ty = s.y - (s.grounded ? 0 : 8);
        const dx = tx - t.x, dy = ty - t.y;
        const sp = 2.5 + Math.min(2, this.flyT / 120);
        t.x += Math.max(-sp, Math.min(sp, dx)); t.y += Math.max(-sp, Math.min(sp, dy));
        t.facing = dx < 0 ? -1 : 1;
        t.anim = 'fly'; t.animFrame++;
        if (Math.abs(dx) < 10 && Math.abs(dy) < 12 && !s.dead) {
          // drop in on Sonic's layer at Sonic's position (always a valid spot)
          this.flying = false; t.flying = false; t.noPhysics = false;
          t.x = s.x; t.y = s.y - 1; t.xsp = 0; t.ysp = 0; t.gsp = 0; t.grounded = false; t.angle = 0;
          t.layer = s.layer; t.ball = false; t.rolling = false; t.jumping = false; t.invuln = 60; t.controlLock = 0;
          this.offscreen = 0; this.stuck = 0;
        }
        return;
      }

      // ---- lost? (dead, far off camera for a while, or hopelessly stuck) -------
      const off = t.x < cam.x - 96 || t.x > cam.x + 320 + 96 || t.y > cam.y + 224 + 64 || t.y < cam.y - 160;
      this.offscreen = off ? this.offscreen + 1 : 0;
      if (Math.abs(t.x - this.lastX) < 0.5 && Math.abs(t.x - s.x) > 48 && t.grounded) this.stuck++; else this.stuck = 0;
      this.lastX = t.x;
      if (t.dead || this.offscreen > 150 || this.stuck > 120 || t.y > g.level.height - 8) { this.startFlight(); return; }

      // ---- normal following ------------------------------------------------------
      inp.left = inp.right = inp.up = inp.down = false; inp.jump = false;
      if (!target || s.dead) return;
      const dx = target.x - t.x;
      if (Math.abs(dx) > 4) { if (dx > 0) inp.right = true; else inp.left = true; }
      // Copy Sonic's recorded crouch/look/jump when we are close to his old position.
      const near = Math.abs(dx) < 24;
      if (near) { inp.down = target.down; inp.up = target.up; }
      if (near && target.jump) inp.jump = true;
      // If Sonic's old position is well above us (ledge) or we're pushing a wall: jump.
      if (t.grounded && !t.rolling && t.spindash < 0) {
        if (target.y < t.y - 40 && Math.abs(dx) < 96) this.jumpHold = 20;
        else if (t.pushing) this.jumpHold = 18;
      }
      if (this.jumpHold > 0) { inp.jump = true; this.jumpHold--; }
      // Keep rolling input consistent so Tails doesn't un-ball mid loop.
      if (t.rolling && Math.abs(t.gsp) > 2) { inp.left = inp.right = false; }
      // Idle: face the same way as Sonic.
      if (Math.abs(dx) <= 4 && t.grounded && Math.abs(t.gsp) < 0.5) t.facing = s.facing;
    }
    startFlight() {
      const g = this.game, s = g.sonic, t = g.tails, cam = g.cam;
      this.flying = true; this.flyT = 0; t.flying = true;
      t.dead = false; t.hurt = false; t.noPhysics = true; t.boarding = false; t.ball = false; t.rolling = false; t.spindash = -1;
      t.xsp = t.ysp = t.gsp = 0; t.grounded = false; t.invuln = 0;
      t.x = s.x + (s.facing > 0 ? -48 : 48); t.y = cam.y - 40;
      t.layer = s.layer; t.anim = 'fly'; t.animFrame = 0;
      this.offscreen = 0; this.stuck = 0;
    }
  }
  G.TailsAI = TailsAI;
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
