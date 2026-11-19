// badniks/base.js — Badnik base class and registry.
(function (G) {
  'use strict';

  G.Badniks = G.Badniks || {};
  G.registerBadnik = function (type, cls) {
    G.Badniks[type] = cls;
    if (G.Objects) G.Objects[cls.name] = cls;
  };

  class Badnik extends G.Objects.Obj {
    constructor(game, x, y, props) {
      super(game, x, y);
      this.props = props || {};
    }
  }

  G.Badnik = Badnik;
  if (G.Objects) {
    G.Objects.Badnik = Badnik;
  }
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
