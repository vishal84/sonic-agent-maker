// levels/registry.js — ordered campaign level registry (G.LevelList, G.registerLevel)
// plus dynamic custom-zone helpers (G.CustomLevels, G.registerCustomLevel, G.unregisterCustomLevel).
(function (G) {
  'use strict';
  G.LevelList = G.LevelList || [];
  G.CustomLevels = G.CustomLevels || [];
  G.registerLevel = function (fn) {
    if (G.LevelList.indexOf(fn) < 0) G.LevelList.push(fn);
  };
  G.registerCustomLevel = function (id, fn, meta) {
    if (!id || typeof fn !== 'function') return -1;
    fn._customId = id;
    fn._meta = meta || { id };
    const existing = G.CustomLevels.findIndex((e) => e.id === id);
    if (existing >= 0) {
      const oldFn = G.CustomLevels[existing].fn;
      const listIdx = G.LevelList.indexOf(oldFn);
      G.CustomLevels[existing] = { id, fn, meta: fn._meta };
      if (listIdx >= 0) { G.LevelList[listIdx] = fn; return listIdx; }
      G.LevelList.push(fn);
      return G.LevelList.length - 1;
    }
    G.CustomLevels.push({ id, fn, meta: fn._meta });
    G.LevelList.push(fn);
    return G.LevelList.length - 1;
  };
  G.unregisterCustomLevel = function (id) {
    const idx = G.CustomLevels.findIndex((e) => e.id === id);
    if (idx < 0) return false;
    const oldFn = G.CustomLevels[idx].fn;
    G.CustomLevels.splice(idx, 1);
    const listIdx = G.LevelList.indexOf(oldFn);
    if (listIdx >= 0) G.LevelList.splice(listIdx, 1);
    return true;
  };
})(typeof window !== 'undefined' ? (window.S3 = window.S3 || {}) : (globalThis.S3 = globalThis.S3 || {}));
