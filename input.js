/* EMBERCLASH - input: keyboard, touch controls, gamepads */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});

  const BTN = ['p', 'k', 'b', 's1', 's2', 's3', 'su', 'fin'];
  const MAP = [
    { left: ['KeyA'], right: ['KeyD'], up: ['KeyW', 'Space'], down: ['KeyS'],
      p: ['KeyJ'], k: ['KeyK'], b: ['KeyL'], s1: ['KeyU'], s2: ['KeyI'], s3: ['KeyH'], su: ['KeyO'], fin: ['KeyF'] },
    { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
      p: ['Numpad1', 'Comma'], k: ['Numpad2', 'Period'], b: ['Numpad3', 'Slash'], s1: ['Numpad4', 'Semicolon'],
      s2: ['Numpad5', 'Quote'], s3: ['Numpad7', 'BracketLeft'], su: ['Numpad6', 'BracketRight'], fin: ['Numpad0', 'Backslash'] },
  ];

  const keys = {};
  const touch = { left: false, right: false, up: false, down: false, p: false, k: false, b: false, s1: false, s2: false, s3: false, su: false, fin: false };
  const prev = [{}, {}];
  let versus = false; // when false, P1 also accepts arrow keys + any gamepad
  const listeners = { menuNav: null, pause: null };

  function anyKey(codes) { for (let i = 0; i < codes.length; i++) if (keys[codes[i]]) return true; return false; }

  function padState(i) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && pads[i];
    if (!p || !p.connected) return null;
    const b = (n) => !!(p.buttons[n] && p.buttons[n].pressed);
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    return {
      left: b(14) || ax < -0.45, right: b(15) || ax > 0.45, up: b(12) || ay < -0.55, down: b(13) || ay > 0.55,
      p: b(2), k: b(0), b: b(5) || b(7), s1: b(3), s2: b(1), s3: b(6), su: b(4), fin: b(8) || b(10) || b(11),
      start: b(9),
    };
  }
  function anyPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < (pads ? pads.length : 0); i++) { const s = padState(i); if (s) return s; }
    return null;
  }

  function raw(player) {
    const m = MAP[player];
    const r = {};
    ['left', 'right', 'up', 'down'].concat(BTN).forEach((k) => { r[k] = anyKey(m[k]); });
    if (player === 0) {
      if (!versus) {
        const m2 = MAP[1];
        ['left', 'right', 'up', 'down'].forEach((k) => { r[k] = r[k] || anyKey(m2[k]); });
      }
      for (const k in touch) r[k] = r[k] || touch[k];
      const pad = versus ? padState(0) : anyPad();
      if (pad) for (const k in r) r[k] = r[k] || pad[k];
    } else {
      const pad = padState(1);
      if (pad) for (const k in r) r[k] = r[k] || pad[k];
    }
    return r;
  }

  function getIntent(player) {
    const r = raw(player);
    const pv = prev[player];
    const intent = { left: r.left, right: r.right, up: r.up, down: r.down, b: r.b, pressed: {}, held: {} };
    BTN.concat(['up', 'down']).forEach((k) => {
      intent.pressed[k] = r[k] && !pv[k];
      intent.held[k] = r[k];
      pv[k] = r[k];
    });
    return intent;
  }

  // ---- menu navigation from keyboard / gamepad ----
  let padMenuPrev = {};
  let padRepeat = 0;
  function pollMenuPad() {
    const s = anyPad();
    if (!s) return;
    const fire = (k, fn) => { if (s[k] && !padMenuPrev[k]) fn(); };
    if (listeners.menuNav) {
      fire('up', () => listeners.menuNav('up'));
      fire('down', () => listeners.menuNav('down'));
      fire('left', () => listeners.menuNav('left'));
      fire('right', () => listeners.menuNav('right'));
      fire('k', () => listeners.menuNav('ok'));
      fire('s2', () => listeners.menuNav('back'));
    }
    fire('start', () => listeners.pause && listeners.pause());
    padMenuPrev = Object.assign({}, s);
  }

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' && e.target.type !== 'range')) return;
    keys[e.code] = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat && !/Arrow/.test(e.code)) return;
    const inFight = EC.game && EC.game.scene === 'fight';
    if (inFight && (e.code === 'Escape' || e.code === 'Enter' || e.code === 'KeyP')) {
      if (listeners.pause) listeners.pause();
      return;
    }
    if (listeners.menuNav) {
      const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', KeyJ: 'ok', Space: 'ok', Backspace: 'back', Escape: 'back', KeyK: 'back' };
      if (map[e.code]) {
        const handled = listeners.menuNav(map[e.code], e);
        if (handled) e.preventDefault();
      }
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in touch) touch[k] = false; });

  // ---- touch controls ----
  function setupTouch() {
    const zone = document.getElementById('stickZone');
    const base = document.getElementById('stick');
    const knob = document.getElementById('stickKnob');
    if (!zone) return;
    let sid = null, ox = 0, oy = 0;
    const R = 46;
    function setDir(dx, dy) {
      const d = Math.hypot(dx, dy);
      const t = 16;
      touch.left = dx < -t && Math.abs(dx) > Math.abs(dy) * 0.45;
      touch.right = dx > t && Math.abs(dx) > Math.abs(dy) * 0.45;
      touch.up = dy < -t * 1.6 && Math.abs(dy) > Math.abs(dx) * 0.5;
      touch.down = dy > t * 1.4 && Math.abs(dy) > Math.abs(dx) * 0.5;
      const k = d > R ? R / d : 1;
      knob.style.transform = 'translate(' + dx * k + 'px,' + dy * k + 'px)';
    }
    zone.addEventListener('pointerdown', (e) => {
      if (sid !== null) return;
      sid = e.pointerId;
      try { zone.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      const r = zone.getBoundingClientRect();
      ox = e.clientX; oy = e.clientY;
      base.style.left = (e.clientX - r.left) + 'px';
      base.style.top = (e.clientY - r.top) + 'px';
      base.classList.add('active');
      setDir(0, 0);
      e.preventDefault();
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== sid) return;
      setDir(e.clientX - ox, e.clientY - oy);
      e.preventDefault();
    });
    const end = (e) => {
      if (e.pointerId !== sid) return;
      sid = null;
      touch.left = touch.right = touch.up = touch.down = false;
      knob.style.transform = 'translate(0,0)';
      base.classList.remove('active');
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);

    document.querySelectorAll('[data-tb]').forEach((el) => {
      const k = el.getAttribute('data-tb');
      const on = (e) => { touch[k] = true; el.classList.add('down'); e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (er) { /* */ } if (navigator.vibrate && EC.game && EC.game.settings.vibrate) navigator.vibrate(8); };
      const off = (e) => { touch[k] = false; el.classList.remove('down'); e && e.preventDefault && e.preventDefault(); };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointercancel', off);
      el.addEventListener('lostpointercapture', off);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  EC.input = {
    BTN,
    keys,
    touch,
    getIntent,
    setupTouch,
    pollMenuPad,
    setVersus(v) { versus = v; },
    on(name, fn) { listeners[name] = fn; },
    reset() {
      for (const k in touch) touch[k] = false;
      prev[0] = {}; prev[1] = {};
    },
    blank() { return { left: false, right: false, up: false, down: false, b: false, pressed: {}, held: {} }; },
  };
})();
