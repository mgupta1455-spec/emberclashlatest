/* EMBERCLASH - utilities */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});

  const hexCache = {};
  function hexToRgb(hex) {
    if (hexCache[hex]) return hexCache[hex];
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    const out = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    hexCache[hex] = out;
    return out;
  }

  const U = {
    W: 1280,
    H: 720,
    GROUND: 610, // screen y of the ground line at zoom 1
    STAGE_W: 2000,
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    rand: (a, b) => a + Math.random() * (b - a),
    randi: (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
    choice: (arr) => arr[Math.floor(Math.random() * arr.length)],
    chance: (p) => Math.random() < p,
    easeOutCubic: (t) => 1 - Math.pow(1 - t, 3),
    easeInCubic: (t) => t * t * t,
    easeInOut: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
    easeOutBack: (t) => {
      const c1 = 1.70158, c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    },
    hexToRgb,
    rgba(hex, a) {
      const c = hexToRgb(hex);
      return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
    },
    mix(a, b, t) {
      const x = hexToRgb(a), y = hexToRgb(b);
      const r = Math.round(x[0] + (y[0] - x[0]) * t);
      const g = Math.round(x[1] + (y[1] - x[1]) * t);
      const bl = Math.round(x[2] + (y[2] - x[2]) * t);
      return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
    },
    shade(hex, amt) {
      // amt -1..1 ; negative = darker
      return amt < 0 ? U.mix(hex, '#000000', -amt) : U.mix(hex, '#ffffff', amt);
    },
    seeded(seed) {
      let a = seed >>> 0;
      return function () {
        a |= 0; a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },
    storage: {
      get(k, d) {
        try {
          const v = localStorage.getItem('emberclash.' + k);
          return v == null ? d : JSON.parse(v);
        } catch (e) { return d; }
      },
      set(k, v) {
        try { localStorage.setItem('emberclash.' + k, JSON.stringify(v)); } catch (e) { /* ignore */ }
      },
    },
    isTouch: () => ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) ||
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches),
  };
  EC.U = U;
})();
