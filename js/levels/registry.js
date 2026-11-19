// levels/registry.js — ordered campaign level registry (G.LevelList, G.registerLevel).
(function (G) {
  'use strict';
  G.LevelList = G.LevelList || [];
  G.registerLevel = function (fn) {
    if (G.LevelList.indexOf(fn) < 0) G.LevelList.push(fn);
  };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
