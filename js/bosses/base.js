// bosses/base.js — Boss base class, registry and arena triggers.
(function (G) {
  'use strict';

  G.Bosses = G.Bosses || {};
  G.registerBoss = function (type, cls) {
    G.Bosses[type] = cls;
    if (G.Objects) G.Objects[cls.name] = cls;
  };

  // ------------------------------------------------------------- base boss --
  class Boss extends G.Objects.Obj {
    constructor(game, arena, props) {
      super(game, arena.x2 - 80, arena.floorY - 192 - 56);
      this.arena = arena;
      this.props = props || {};
      this.hp = (props && props.hp) || 8;
      this.flash = 0;
      this.state = 'enter';
      this.always = true;
      this.z = 3;
    }
  }

  // ---------------------------------------------------------- boss trigger --
  class BossTrigger extends G.Objects.Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      this.arena = props;
      this.fired = false;
      this.always = true;
    }
    update() {
      const s = this.game.sonic;
      if (!this.fired && !s.dead && s.x > this.arena.x1 + 40) {
        this.fired = true;
        this.game.startBoss(this.arena, this.arena.bossType);
      }
    }
  }

  G.Boss = Boss;
  if (G.Objects) {
    G.Objects.Boss = Boss;
    G.Objects.BossTrigger = BossTrigger;
  }
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
