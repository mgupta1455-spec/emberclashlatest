/* EMBERCLASH - bootstrap: 3D/2D canvases, scaling, fixed-step game loop, PWA service worker */
(function () {
  'use strict';
  const EC = window.EC;
  const U = EC.U, G = EC.game;
  const canvas = document.getElementById('game');
  const canvas3d = document.getElementById('game3d');
  const ctx = canvas.getContext('2d', { alpha: true });
  let q = 1;

  // 3D renderer (falls back to the classic 2D renderer when WebGL is not available)
  G.use3D = false;
  if (G.settings.renderer !== '2d' && EC.W3 && EC.W3.init && canvas3d) G.use3D = EC.W3.init(canvas3d);
  canvas3d.style.display = G.use3D ? 'block' : 'none';

  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const scale = Math.min(vw / U.W, vh / U.H);
    const cssW = Math.round(U.W * scale), cssH = Math.round(U.H * scale);
    const left = Math.round((vw - cssW) / 2) + 'px', top = Math.round((vh - cssH) / 2) + 'px';
    [canvas, canvas3d].forEach((c) => { c.style.width = cssW + 'px'; c.style.height = cssH + 'px'; c.style.left = left; c.style.top = top; });
    const s = G.settings.quality;
    const lowEnd = U.isTouch() && (navigator.hardwareConcurrency || 4) <= 4;
    G.quality = s === 'low' || (s === 'auto' && lowEnd) ? 'low' : 'high';
    const dpr = window.devicePixelRatio || 1;
    q = U.clamp(scale * Math.min(dpr, G.quality === 'low' ? 1 : 2), 0.5, G.quality === 'low' ? 0.85 : 1.6);
    canvas.width = Math.round(U.W * q);
    canvas.height = Math.round(U.H * q);
    G.renderScale = q;
    if (G.use3D) EC.W3.resize(cssW, cssH, Math.min(dpr, G.quality === 'low' ? 0.8 : 1.6), G.quality);
    const ui = document.getElementById('ui');
    ui.style.left = left; ui.style.top = top;
    ui.style.width = cssW + 'px'; ui.style.height = cssH + 'px';
    ui.style.right = 'auto'; ui.style.bottom = 'auto';
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));

  const STEP = 1000 / 60;
  let last = performance.now(), acc = 0, errors = 0;
  function loop(now) {
    let dt = now - last; last = now;
    if (dt > 250) dt = 250;
    acc += dt * (G.timeScale || 1);
    EC.input.pollMenuPad();
    let n = 0;
    try {
      while (acc >= STEP && n < 5) { G.step(); acc -= STEP; n++; }
      if (n >= 5) acc = 0;
      ctx.setTransform(q, 0, 0, q, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      if (G.use3D && !EC.W3.ok) { G.use3D = false; canvas3d.style.display = 'none'; }
      G.render(ctx);
      EC.ui.frame();
    } catch (e) {
      errors++;
      if (errors < 5) console.error(e);
    }
    requestAnimationFrame(loop);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && G.scene === 'fight' && !G.paused && G.phase !== 'over') G.togglePause(true);
    last = performance.now();
  });

  EC.main = { resize };
  EC.input.setupTouch();
  resize();
  EC.ui.init();
  requestAnimationFrame(loop);

  // PWA: offline support + installability
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW registration failed', e));
    });
  }
})();
