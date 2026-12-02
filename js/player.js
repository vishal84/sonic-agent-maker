// player.js — Genesis-style 360° player physics (Sonic Physics Guide constants, S3K rules).
// Character-specific data (hitbox, physics overrides, abilities, animation scripts) comes from the
// character profiles in js/characters/ (S3.Characters[kind]) and is read live every frame.
(function (G) {
  'use strict';
  const TAU = Math.PI * 2, DEG = Math.PI / 180;
  // Shared defaults; a profile's `physics` (and `abilities.superForm.physics` while super) override them.
  G.PHYS = {
    acc: 0.046875, dec: 0.5, frc: 0.046875, top: 6,
    slp: 0.125, slpUp: 0.078125, slpDown: 0.3125,
    grv: 0.21875, hurtGrv: 0.1875, jmp: 6.5, airAcc: 0.09375,
    rollFrc: 0.0234375, rollDec: 0.125, maxFall: 16, maxSpeed: 16, pushR: 10,
    fallSpeed: 2.5, controlLockFrames: 30, runSpeed: 6,
  };
  const NO_BOARD = { minSpeed: 0, push: 0, maxSpeed: 16 };
  const sgn = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

  class Player {
    // opts.cpu: CPU-controlled sidekick (no ring loss / death from damage, like S3K's Tails)
    constructor(level, x, y, kind, opts) {
      this.level = level; this.kind = kind || 'sonic';
      this.def = G.Characters[this.kind];
      if (!this.def) throw new Error('unknown character: ' + this.kind);
      this.cpu = !!(opts && opts.cpu);
      this.x = x; this.y = y; this.prevX = x; this.prevY = y;
      this.xsp = 0; this.ysp = 0; this.gsp = 0;
      this.angle = 0;
      this.grounded = false; this.ball = false; this.rolling = false; this.jumping = false;
      this.layer = 1; this.facing = 1;
      this.controlLock = 0; this.spindash = -1; this.spindashTimer = 0;
      this.hurt = false; this.invuln = 0; this.dead = false; this.deadTimer = 0;
      this.shield = null; this.speedShoes = 0; this.invincible = 0;
      this.doubleJumped = false; this.jumpShield = 0;
      this.bubbleBouncing = false; this.bubbleBounceAnim = 0;
      this.flameDashTimer = 0; this.thunderFlash = 0;
      this.pushing = false; this.skidding = false; this.boarding = false; this.springAnim = 0;
      this.lookTimer = 0; this.groundObj = null; this.lockInput = false; this.noPhysics = false;
      this.super = false; this.transforming = 0; this.idleTimer = 0; this.balance = 0; this.victory = false;
      this.input = { left: false, right: false, up: false, down: false, jump: false, jumpPressed: false };
      this.prevJump = false; this.prevGrounded = false; this.landed = false; this.jumpedThisFrame = false;
      this.anim = 'idle'; this.animFrame = 0; this.animTimer = 0; this.spriteAngle = 0;
      this.events = []; // 'jump','land','roll','skid','spindash','dashrelease','hurt','die'
      this.P = this.phys;
    }
    get standHR() { return this.def.hitbox.standHR; }
    get ballHR() { return this.def.hitbox.ballHR; }
    get standWR() { return this.def.hitbox.standWR; }
    get ballWR() { return this.def.hitbox.ballWR; }
    get hr() { return this.ball ? this.ballHR : this.standHR; }
    get wr() { return this.ball ? this.ballWR : this.standWR; }
    get speed() { return Math.hypot(this.xsp, this.ysp); }
    get hasJumpShield() { return this.jumpShield > 0 && !this.shield; }
    get attackPad() {
      if (this.hasJumpShield) return (this.abilities.doubleJump && this.abilities.doubleJump.attackPad) || 10;
      if (this.flameDashTimer > 0) return 8;
      return 0;
    }
    get canHurtEnemies() { return this.ball || this.hasJumpShield || this.flameDashTimer > 0 || this.bubbleBouncing || this.invincible > 0 || this.super; }
    // immune to badniks, projectiles and spikes (not to crushing, pits or drowning)
    get protected() { return this.invuln > 0 || this.invincible > 0 || this.super || this.transforming > 0 || this.hasJumpShield || this.flameDashTimer > 0; }
    get abilities() { return this.def.abilities; }
    // effective physics: shared defaults <- character overrides <- Super form overrides
    get phys() {
      const d = this.def, sf = d.abilities.superForm;
      return Object.assign({}, G.PHYS, d.physics, this.super && sf ? sf.physics : null);
    }
    emit(e) { this.events.push(e); }

    // Open-side normal & tangent for the current ground angle.
    tangent() { return [Math.cos(this.angle), -Math.sin(this.angle)]; }
    normal() { return [-Math.sin(this.angle), -Math.cos(this.angle)]; }

    // Switch between standing and ball hitboxes, keeping the feet on the ground when grounded.
    setBall(b) {
      if (b === this.ball) return;
      const dh = this.standHR - this.ballHR;
      if (this.grounded) {
        const [nx, ny] = this.normal();
        if (b) { this.x -= nx * dh; this.y -= ny * dh; } else { this.x += nx * dh; this.y += ny * dh; }
      }
      this.ball = b;
    }

    update() {
      this.events.length = 0;
      this.P = this.phys;
      this.prevX = this.x; this.prevY = this.y; this.prevGrounded = this.grounded;
      this.landed = false; this.jumpedThisFrame = false;
      const inp = this.input;
      inp.jumpPressed = inp.jump && !this.prevJump; this.prevJump = inp.jump;
      if (this.invuln > 0) this.invuln--;
      if (this.speedShoes > 0) this.speedShoes--;
      if (this.invincible > 0) this.invincible--;
      if (this.springAnim > 0) this.springAnim--;
      if (this.jumpShield > 0) this.jumpShield--;
      if (this.bubbleBounceAnim > 0) this.bubbleBounceAnim--;
      if (this.flameDashTimer > 0) this.flameDashTimer--;
      if (this.thunderFlash > 0) this.thunderFlash--;
      if (this.dead) { this.updateDead(); return; }
      if (this.transforming > 0) { this.updateTransform(); return; }
      if (this.noPhysics) return;
      if (this.hurt) {
        this.updateHurt();
        if (this.y > this.level.height + 48) this.die();   // knocked into a pit: the level bottom still kills
        this.updateAnim(); return;
      }
      if (this.grounded) this.groundStep(); else this.airStep();
      if (this.y > this.level.height + 48) this.die();
      this.updateAnim();
    }

    // ------------------------------------------------------------ ground ----
    groundStep() {
      const inp = this.lockInput ? Player.NO_INPUT : this.input;
      if (this.controlLock > 0) this.controlLock--;
      this.pushing = false; this.skidding = false;
      const shoes = this.speedShoes > 0, B = this.P;
      const top = shoes ? Math.max(12, B.top * 2) : B.top, acc = shoes ? B.acc * 4 : B.acc, frc = shoes ? B.frc * 2 : B.frc, dec = B.dec;

      // --- spindash (crouch + jump), S3K revving / decay / release
      if (this.spindash >= 0) {
        this.spindashTimer++;
        if (inp.jumpPressed) { this.spindash = Math.min(8, this.spindash + 2); this.emit('spindash'); }
        else this.spindash -= Math.floor(this.spindash * 8) / 256;
        if (!inp.down) {
          this.gsp = ((shoes ? 11 : 8) + Math.floor(this.spindash) / 2) * this.facing;
          this.spindash = -1; this.rolling = true; this.emit('dashrelease');
        } else {
          this.gsp = 0; this.xsp = 0; this.ysp = 0;
          this.floorCheckGround();
          return;
        }
      } else if (this.abilities.spindash && !this.ball && !this.boarding && inp.down && inp.jumpPressed && Math.abs(this.gsp) < 0.1) {
        this.gsp = 0; this.xsp = 0; this.ysp = 0; this.spindash = 0; this.spindashTimer = 0;
        this.setBall(true); this.emit('spindash');
        return;
      }

      // --- jump
      if (inp.jumpPressed && this.spindash < 0) {
        if (!this.ceilingTooLow()) { this.doJump(); return; }
      }

      const sin = Math.sin(this.angle);
      // --- slope factor
      if (this.gsp !== 0 || Math.abs(sin) > 0.38) {
        let slp = this.P.slp;
        if (this.rolling || this.boarding) slp = (sgn(this.gsp) === sgn(sin)) ? this.P.slpUp : this.P.slpDown;
        this.gsp -= slp * sin;
      }

      // --- input / friction
      const rolling = this.rolling, board = this.abilities.snowboard || NO_BOARD;
      if (this.boarding) {
        if (this.gsp < board.minSpeed) this.gsp += board.push;
      } else if (this.controlLock === 0) {
        if (inp.left && !inp.right) {
          if (this.gsp > 0) {
            if (!rolling && this.gsp >= 4.5) { this.skidding = true; }
            this.gsp -= rolling ? this.P.rollDec : dec;
            if (this.gsp <= 0) this.gsp = -0.5;
          } else if (!rolling && this.gsp > -top) this.gsp = Math.max(this.gsp - acc, -top);
          if (!rolling) this.facing = -1;
        } else if (inp.right && !inp.left) {
          if (this.gsp < 0) {
            if (!rolling && this.gsp <= -4.5) { this.skidding = true; }
            this.gsp += rolling ? this.P.rollDec : dec;
            if (this.gsp >= 0) this.gsp = 0.5;
          } else if (!rolling && this.gsp < top) this.gsp = Math.min(this.gsp + acc, top);
          if (!rolling) this.facing = 1;
        }
        if (rolling || !(inp.left !== inp.right)) {
          const f = rolling ? this.P.rollFrc : frc;
          this.gsp -= Math.min(Math.abs(this.gsp), f) * sgn(this.gsp);
        }
      } else if (rolling) {
        this.gsp -= Math.min(Math.abs(this.gsp), this.P.rollFrc) * sgn(this.gsp);
      }
      if (this.skidding) this.emit('skid');
      // speed caps: classic 16px/f absolute, a gentler cap on the snowboard
      const cap = this.boarding ? board.maxSpeed : this.P.maxSpeed;
      if (Math.abs(this.gsp) > cap) this.gsp = cap * sgn(this.gsp);

      // --- rolling
      if (!this.boarding) {
        if (!this.rolling && inp.down && !inp.left && !inp.right && Math.abs(this.gsp) >= 1) {
          this.rolling = true; this.setBall(true); this.emit('roll');
        }
        if (this.rolling && Math.abs(this.gsp) < 0.5) { this.rolling = false; this.setBall(false); }
      }

      // --- fall off walls/ceilings when too slow; slip on moderate slopes
      if (Math.abs(this.gsp) < this.P.fallSpeed) {
        const d = this.angle / DEG;
        if (d >= 45 && d <= 315) {
          this.detach(); this.controlLock = this.P.controlLockFrames;
          this.airMoveAndCollide();
          return;
        } else if (this.controlLock === 0 && (d >= 22.5 && d <= 337.5)) {
          this.controlLock = this.P.controlLockFrames;
        }
      }

      this.groundMove();
    }

    detach() { this.grounded = false; this.groundObj = null; this.xsp = this.gsp * Math.cos(this.angle); this.ysp = -this.gsp * Math.sin(this.angle); }

    ceilingTooLow() {
      const [nx, ny] = this.normal();
      const hit = this.level.raycast(this.x, this.y, nx, ny, this.hr + 6, this.layer, { noPlatform: true });
      return !!hit && hit.t < this.hr + 6;
    }

    doJump() {
      const a = this.angle, jmp = this.P.jmp;
      this.xsp = this.gsp * Math.cos(a) - jmp * Math.sin(a);
      this.ysp = -this.gsp * Math.sin(a) - jmp * Math.cos(a);
      this.grounded = false; this.groundObj = null; this.jumping = true; this.rolling = false;
      this.doubleJumped = false; this.jumpShield = 0;
      if (!this.boarding) this.setBall(true);
      this.jumpedThisFrame = true; this.emit('jump');
      this.airMoveAndCollide();
    }

    groundMove() {
      const speed = Math.abs(this.gsp);
      const steps = Math.max(1, Math.ceil(speed / 8));
      const inp = this.lockInput ? Player.NO_INPUT : this.input;
      if (this.gsp === 0 && (inp.left || inp.right)) this.wallCheckGround(inp.right ? 1 : -1, true);
      for (let i = 0; i < steps && this.grounded; i++) {
        const px = this.x, py = this.y;
        const a = this.angle;
        this.x += this.gsp * Math.cos(a) / steps;
        this.y -= this.gsp * Math.sin(a) / steps;
        if (this.gsp !== 0) this.wallCheckGround(sgn(this.gsp), false);
        this.checkSwappers(px, py);
        this.floorCheckGround();
      }
      if (!this.grounded) { this.xsp = this.gsp * Math.cos(this.angle); this.ysp = -this.gsp * Math.sin(this.angle); }
    }

    wallCheckGround(dir, probeOnly) {
      const [tx, ty] = this.tangent();
      let ox = this.x, oy = this.y;
      if (this.angle < 1e-6 || TAU - this.angle < 1e-6) { oy += 8; } // flat ground: probe lower
      const hit = this.level.raycast(ox, oy, tx * dir, ty * dir, this.P.pushR, this.layer, { noPlatform: true });
      if (!hit) return false;
      // breakable solids may consume the push (e.g. smashing through an ice wall keeps the speed)
      if (hit.seg.obj && hit.seg.obj.onPush && hit.seg.obj.onPush(this, dir) === true) return false;
      const pen = this.P.pushR - hit.t;
      if (pen > 0) { this.x -= tx * dir * pen; this.y -= ty * dir * pen; }
      if (sgn(this.gsp) === dir) this.gsp = 0;
      const inp = this.lockInput ? Player.NO_INPUT : this.input;
      if ((dir === 1 && inp.right) || (dir === -1 && inp.left)) this.pushing = true;
      return true;
    }

    floorCheckGround() {
      const [tx, ty] = this.tangent(), [nx, ny] = this.normal();
      const hr = this.hr, wr = this.wr;
      const len = hr + Math.min(Math.abs(this.gsp) + 4, 14);
      const a = this.level.raycast(this.x - tx * wr, this.y - ty * wr, -nx, -ny, len, this.layer, {});
      const b = this.level.raycast(this.x + tx * wr, this.y + ty * wr, -nx, -ny, len, this.layer, {});
      let hit = (a && b) ? (a.t <= b.t ? a : b) : (a || b);
      this.balance = (a && b) ? 0 : (a ? 1 : -1);        // ledge on the right (+1) / left (-1)
      if (!hit) { this.grounded = false; this.groundObj = null; return false; }
      const d = hit.t - hr;
      this.x -= nx * d; this.y -= ny * d;
      this.angle = hit.seg.angle;
      this.groundObj = hit.seg.obj || null;
      return true;
    }

    // --------------------------------------------------------------- air ----
    airStep() {
      const inp = this.lockInput ? Player.NO_INPUT : this.input;
      // S3K: pressing jump again mid-jump triggers Super Sonic (50+ rings + 7 Emeralds), an elemental shield action, or Sonic's Insta-Shield when unshielded
      if (inp.jumpPressed && this.jumping && !this.doubleJumped && !this.super && !this.boarding && (this.abilities.superForm || this.abilities.doubleJump || this.shield)) this.emit('doublejump');
      if (this.jumping && !inp.jump && this.ysp < -4 && !this.bubbleBouncing && this.flameDashTimer === 0) this.ysp = -4;
      const shoes = this.speedShoes > 0, B = this.P;
      const top = shoes ? Math.max(12, B.top) : B.top, airAcc = shoes ? B.airAcc * 2 : B.airAcc;
      if (!this.boarding && this.flameDashTimer <= 12) {
        if (inp.left && !inp.right) { if (this.xsp > -top) this.xsp = Math.max(this.xsp - airAcc, -top); this.facing = -1; }
        else if (inp.right && !inp.left) { if (this.xsp < top) this.xsp = Math.min(this.xsp + airAcc, top); this.facing = 1; }
      }
      if (this.flameDashTimer === 0 && this.ysp < 0 && this.ysp > -4) this.xsp -= Math.trunc(this.xsp * 8) / 256; // air drag
      this.airMoveAndCollide();
      if (!this.grounded) {
        // rotate the (sprite) angle back towards 0
        if (this.angle !== 0) {
          if (this.angle < Math.PI) this.angle = Math.max(0, this.angle - 2.8125 * DEG);
          else { this.angle += 2.8125 * DEG; if (this.angle >= TAU) this.angle = 0; }
        }
      }
    }

    airMoveAndCollide() {
      const speed = Math.max(Math.abs(this.xsp), Math.abs(this.ysp));
      const steps = Math.max(1, Math.ceil(speed / 8));
      const grv = this.hurt ? this.P.hurtGrv : this.P.grv;
      for (let i = 0; i < steps; i++) {
        const px = this.x, py = this.y;
        this.x += this.xsp / steps; this.y += this.ysp / steps;
        this.checkSwappers(px, py);
        if (i === steps - 1) { this.ysp += grv; if (this.ysp > this.P.maxFall) this.ysp = this.P.maxFall; }
        this.airWallCheck();
        if (this.ysp >= 0 || Math.abs(this.xsp) > Math.abs(this.ysp)) { if (this.airFloorCheck()) return; }
        if (this.ysp < 0) this.airCeilingCheck();
      }
    }

    airWallCheck() {
      for (const dir of [-1, 1]) {
        const hit = this.level.raycast(this.x, this.y, dir, 0, this.P.pushR, this.layer, { noPlatform: true });
        if (!hit) continue;
        if (hit.seg.obj && hit.seg.obj.onPush && hit.seg.obj.onPush(this, dir) === true) continue;
        const pen = this.P.pushR - hit.t;
        if (pen > 0) this.x -= dir * pen;
        if (sgn(this.xsp) === dir) this.xsp = 0;
      }
    }

    airFloorCheck() {
      const hr = this.hr, wr = this.wr;
      const opts = { platformMinT: hr - Math.max(this.ysp, 0) - 1 };
      const a = this.level.raycast(this.x - wr, this.y, 0, 1, hr + 0.01, this.layer, opts);
      const b = this.level.raycast(this.x + wr, this.y, 0, 1, hr + 0.01, this.layer, opts);
      const hit = (a && b) ? (a.t <= b.t ? a : b) : (a || b);
      if (!hit) return false;
      this.land(hit);
      return true;
    }

    land(hit) {
      const seg = hit.seg;
      const ang = seg.angle, d = ang / DEG, sin = Math.sin(ang);
      const wasBall = this.ball, prevYsp = this.ysp;
      const wasBubbleBouncing = this.bubbleBouncing;
      this.y = hit.y - this.hr;
      if (d <= 23 || d >= 337) this.gsp = this.xsp;
      else {
        // Project the velocity onto the surface tangent (matches the classic 0.5*ysp rule at 30°,
        // and stays continuous across the 45° slip/fall boundary so Sonic never stutters there).
        this.gsp = this.xsp * Math.cos(ang) - this.ysp * sin;
      }
      this.grounded = true; this.angle = ang; this.groundObj = seg.obj || null;
      this.landed = true; this.emit('land');
      const wasJumping = this.jumping;
      this.jumping = false; this.springAnim = 0; this.doubleJumped = false; this.jumpShield = 0;
      this.bubbleBouncing = false; this.flameDashTimer = 0;
      if (wasJumping || this.hurt || !wasBall) { this.rolling = false; this.setBall(false); }
      else if (this.rolling) { /* keep rolling */ }
      else this.setBall(false);
      this.xsp = this.gsp * Math.cos(ang); this.ysp = -this.gsp * sin;
      if (seg.obj && seg.obj.onLand) seg.obj.onLand(this, wasBall, prevYsp);
      // Authentic S3K BubbleShield_Bounce: rebound perpendicular to terrain surface at 7.5 px/f ($780)
      if (wasBubbleBouncing && this.grounded && this.shield === 'bubble' && !this.super && !this.hurt && !this.dead) {
        const bounceSpd = 7.5;
        this.xsp += -bounceSpd * Math.sin(ang);
        this.ysp = -bounceSpd * Math.cos(ang);
        this.grounded = false; this.groundObj = null;
        this.jumping = true; this.rolling = false;
        this.setBall(true);
        this.doubleJumped = false;
        this.bubbleBounceAnim = 18;
        this.emit('bubble_bounce');
      }
    }

    airCeilingCheck() {
      const hr = this.hr, wr = this.wr;
      const a = this.level.raycast(this.x - wr, this.y, 0, -1, hr, this.layer, { noPlatform: true });
      const b = this.level.raycast(this.x + wr, this.y, 0, -1, hr, this.layer, { noPlatform: true });
      const hit = (a && b) ? (a.t <= b.t ? a : b) : (a || b);
      if (!hit) return false;
      const prevYsp = this.ysp;
      this.y = hit.y + hr;
      if (this.ysp < 0) this.ysp = 0;
      if (hit.seg.obj && hit.seg.obj.onBump) hit.seg.obj.onBump(this, prevYsp);
      return true;
    }

    // ------------------------------------------------------- swappers -------
    checkSwappers(px, py) {
      const sw = this.level.swappers;
      for (let i = 0; i < sw.length; i++) {
        const s = sw[i];
        if (s.x !== undefined) {
          if (this.y < s.y1 || this.y > s.y2) continue;
          if (s.groundedOnly && !this.grounded) continue;
          if (px < s.x && this.x >= s.x) this.layer = s.right;
          else if (px >= s.x && this.x < s.x) this.layer = s.left;
        } else {
          if (this.x < s.x1 || this.x > s.x2) continue;
          if (py < s.y && this.y >= s.y) this.layer = s.down;
          else if (py >= s.y && this.y < s.y) this.layer = s.up;
        }
      }
    }

    // ------------------------------------------------------- external -------
    springUp(topY, power) {
      this.grounded = false; this.groundObj = null; this.jumping = false; this.rolling = false; this.spindash = -1;
      this.doubleJumped = false; this.jumpShield = 0; this.bubbleBouncing = false; this.flameDashTimer = 0;
      this.setBall(false); this.y = topY - this.hr; this.ysp = -power; this.controlLock = 0;
      const sp = this.def.anims.spring;
      this.springAnim = (sp && sp.duration) || 48;   // spring pose, then the walk animation (S3K)
      this.emit('spring');
    }
    springDown(botY, power) {
      this.grounded = false; this.groundObj = null; this.jumping = false; this.rolling = false; this.spindash = -1;
      this.doubleJumped = false; this.jumpShield = 0; this.bubbleBouncing = false; this.flameDashTimer = 0;
      this.setBall(false); this.y = botY + this.hr; this.ysp = power; this.controlLock = 0;
      this.emit('spring');
    }
    springSide(dir, power) {
      this.facing = dir; this.controlLock = 16; this.spindash = -1;
      this.bubbleBouncing = false; this.flameDashTimer = 0;
      if (this.grounded) { this.gsp = power * dir; } else { this.xsp = power * dir; }
      this.emit('spring');
    }
    springDiag(dir, power) {
      this.grounded = false; this.groundObj = null; this.jumping = false; this.rolling = false; this.spindash = -1;
      this.doubleJumped = false; this.jumpShield = 0; this.bubbleBouncing = false; this.flameDashTimer = 0;
      this.setBall(false); this.facing = dir; this.xsp = power * dir; this.ysp = -power; this.controlLock = 16;
      const sp = this.def.anims.spring;
      this.springAnim = (sp && sp.duration) || 48;
      this.emit('spring');
    }
    equipShield(type) {
      const map = { water: 'bubble', bubble: 'bubble', electric: 'thunder', lightning: 'thunder', thunder: 'thunder', fire: 'flame', flame: 'flame', basic: 'basic' };
      this.shield = map[type] || 'bubble';
      this.bubbleBouncing = false; this.bubbleBounceAnim = 0;
      this.flameDashTimer = 0; this.thunderFlash = 0; this.jumpShield = 0;
      return this.shield;
    }
    // Authentic Sonic 3 & Knuckles elemental shield mid-air actions (sonic3k.asm):
    // - Water/Bubble ('bubble'): downward slam at +8 px/f, bouncing perpendicular to terrain at 7.5 px/f
    // - Electric/Lightning ('thunder'): mid-air double jump at -5.5 px/f ($580) + 4 diagonal sparks
    // - Flame/Fire ('flame'): blazing horizontal Fireball Dash at ±8 px/f ($800), ysp = 0
    triggerShieldAbility() {
      if (!this.shield || this.doubleJumped || this.super || this.boarding) return null;
      if (this.shield === 'bubble') {
        this.xsp = 0; this.gsp = 0; this.ysp = 8;
        this.jumping = false; this.doubleJumped = true; this.springAnim = 0;
        this.bubbleBouncing = true; this.bubbleBounceAnim = 18;
        this.setBall(true);
        return 'bubble_bounce';
      }
      if (this.shield === 'thunder') {
        this.ysp = -5.5;
        this.jumping = false; this.doubleJumped = true; this.springAnim = 0;
        this.thunderFlash = 16;
        this.setBall(true);
        return 'thunder_jump';
      }
      if (this.shield === 'flame') {
        const dir = this.facing || 1;
        this.xsp = 8 * dir; this.gsp = 8 * dir; this.ysp = 0;
        this.jumping = false; this.doubleJumped = true; this.springAnim = 0;
        this.flameDashTimer = 24;
        this.setBall(true);
        return 'flame_dash';
      }
      return null;
    }
    takeDamage(srcX, game, opts) {
      // Flame Shield renders Sonic completely impervious to fire & lava hazards (S3K Status_FireShield)
      if (opts && opts.fire && this.shield === 'flame') return false;
      if (this.protected || this.hurt || this.dead) return false;
      // the player character loses rings (or dies); a CPU sidekick only gets knocked back
      if (!this.cpu) {
        if (this.shield) {
          this.shield = null;
          this.bubbleBouncing = false; this.bubbleBounceAnim = 0;
          this.flameDashTimer = 0; this.thunderFlash = 0;
        }
        else if (game.rings > 0) { game.scatterRings(this); }
        else { this.die(); return true; }
      }
      this.hurt = true; this.grounded = false; this.groundObj = null; this.rolling = false; this.jumping = false;
      this.spindash = -1; this.boarding = false; this.ball = false; this.controlLock = 0;
      this.bubbleBouncing = false; this.flameDashTimer = 0;
      this.xsp = this.x < srcX ? -2 : 2; this.ysp = -4; this.invuln = 120;
      this.setAnim('hurt');            // S3K HurtCharacter: anim $1A (knocked-back frame) right away
      this.emit('hurt');
      return true;
    }
    updateHurt() {
      this.airMoveAndCollide();
      if (this.grounded) { this.hurt = false; this.gsp = 0; this.xsp = 0; this.ysp = 0; }
    }
    die() {
      if (this.dead) return;
      this.dead = true; this.deadTimer = 0; this.xsp = 0; this.ysp = -7; this.grounded = false; this.ball = false;
      this.hurt = false; this.rolling = false; this.jumping = false; this.spindash = -1; this.boarding = false;
      this.bubbleBouncing = false; this.bubbleBounceAnim = 0; this.flameDashTimer = 0; this.thunderFlash = 0;
      this.super = false; this.transforming = 0;
      this.setAnim('dead');            // S3K Kill_Character: anim $18 (arms-out death frame); updateAnim doesn't run while dead
      this.emit('die');
    }
    // ---- Sonic 3 Jump Shield (Insta-Shield) when not using a power-up shield (optional vertical boost only if profile sets dj.jmp > 0)
    triggerDoubleJump() {
      const dj = this.abilities.doubleJump;
      if (!dj || this.doubleJumped || this.shield || this.super || this.boarding) return false;
      this.doubleJumped = true;
      this.jumping = true;
      this.springAnim = 0;
      this.setBall(true);
      if (dj.jmp > 0) this.ysp = Math.min(this.ysp, -dj.jmp);
      this.jumpShield = dj.shieldFrames || 18;
      if (this.def.anims.doublejump) this.setAnim('doublejump');
      this.emit('instashield');
      return true;
    }
    // ---- Super Sonic: 50+ rings, all 7 Chaos Emeralds, and a second jump press in the air
    // (S3K-style freeze-frame transformation, then gold palette, higher speeds and invulnerability; rings drain 1/sec).
    startTransform() {
      this.transforming = this.abilities.superForm.transformFrames; this.xsp = 0; this.ysp = 0; this.gsp = 0;
      this.jumping = false; this.rolling = false; this.spindash = -1; this.jumpShield = 0;
      this.bubbleBouncing = false; this.flameDashTimer = 0;
      this.emit('transform');
    }
    updateTransform() {
      this.transforming--;
      if (this.transforming === 0) { this.super = true; this.setBall(false); this.emit('super'); }
      this.updateAnim();
    }
    revertSuper() { if (!this.super) return; this.super = false; this.emit('unsuper'); }
    updateDead() { this.y += this.ysp; this.ysp += this.P.grv; this.deadTimer++; }
    respawn(x, y) {
      this.x = x; this.y = y; this.xsp = this.ysp = this.gsp = 0; this.angle = 0; this.grounded = false;
      this.ball = false; this.rolling = false; this.jumping = false; this.dead = false; this.hurt = false;
      this.invuln = 0; this.layer = 1; this.facing = 1; this.controlLock = 0; this.spindash = -1;
      this.shield = null; this.speedShoes = 0; this.invincible = 0; this.boarding = false; this.lockInput = false;
      this.doubleJumped = false; this.jumpShield = 0;
      this.bubbleBouncing = false; this.bubbleBounceAnim = 0; this.flameDashTimer = 0; this.thunderFlash = 0;
      this.super = false; this.transforming = 0; this.victory = false; this.idleTimer = 0; this.balance = 0;
      this.anim = 'idle'; this.animFrame = 0;
    }
    endBoarding() { this.boarding = false; if (!this.grounded) this.setBall(false); }

    // ---------------------------------------------------------- anims -------
    // Picks the animation for the current state; frames and speeds come from this.def.anims
    // (S3.spriteName() resolves the sprite name for the renderer).
    updateAnim() {
      const inp = this.input, ab = this.abilities;
      let next;
      const gs = Math.abs(this.gsp);
      if (this.dead) next = 'dead';
      else if (this.transforming > 0) next = 'transform';
      else if (this.hurt) next = 'hurt';
      else if (this.boarding) next = this.grounded ? 'board' : 'boardjump';
      else if (this.spindash >= 0) next = 'spindash';
      else if (!this.grounded) next = this.hasJumpShield && this.def.anims.doublejump ? 'doublejump' : (this.springAnim > 0 && !this.ball ? 'spring' : (this.ball ? 'roll' : 'fall'));
      else if (this.rolling) next = 'roll';
      else if (this.skidding) next = 'skid';
      else if (this.pushing && gs < 0.5) next = 'push';
      else if (gs < 0.1) {
        if (this.victory) next = 'victory';
        else if (inp.up && !this.lockInput) next = 'lookup';
        else if (inp.down && !this.lockInput) next = 'crouch';
        else if (ab.balance && this.balance === this.facing && this.spriteAngle === 0) next = 'balance';
        else next = (ab.impatientAfter && this.idleTimer >= ab.impatientAfter) ? 'impatient' : 'idle';
      }
      else if (gs >= (this.speedShoes > 0 ? 10 : this.P.runSpeed)) next = 'run';
      else next = 'walk';
      if (next === 'idle' || next === 'impatient') this.idleTimer++; else this.idleTimer = 0;
      this.setAnim(next);
      this.stepAnim();
      // sprite angle: snap to 45° steps like the Genesis games; smooth decay in air
      if (this.grounded && !this.ball) {
        const step = 45 * DEG;
        this.spriteAngle = Math.round(this.angle / step) * step;
        if (this.spriteAngle >= TAU) this.spriteAngle = 0;
      } else this.spriteAngle = 0;
    }
    setAnim(name) { if (name !== this.anim) { this.anim = name; this.animFrame = 0; this.animTimer = 0; } }
    stepAnim() {
      const a = this.def.anims[this.anim] || this.def.anims.idle;
      if (++this.animTimer >= G.anim.speed(a, this)) { this.animTimer = 0; this.animFrame++; }
    }
  }
  Player.NO_INPUT = { left: false, right: false, up: false, down: false, jump: false, jumpPressed: false };
  G.Player = Player;
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
