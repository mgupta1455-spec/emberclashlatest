/* EMBERCLASH - pseudo-3D arenas: perspective floor, parallax layers, depth props, weather */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});
  const U = EC.U;
  const W = U.W, H = U.H;
  const F = 520; // perspective focal length

  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  // ---------- silhouette generators ----------
  function silhouette(kind, color, seed, w, h, layer) {
    const c = mk(w, h), g = c.getContext('2d');
    const r = U.seeded(seed);
    g.fillStyle = color;
    const base = h;
    const mountains = (amp, step, y0) => {
      g.beginPath(); g.moveTo(0, base);
      let y = y0;
      for (let x = 0; x <= w; x += step) { y = U.clamp(y + (r() - 0.5) * amp, h * 0.15, h * 0.85); g.lineTo(x, y); }
      g.lineTo(w, base); g.closePath(); g.fill();
    };
    switch (kind) {
      case 'pagoda': {
        mountains(70, 40, h * 0.55);
        for (let i = 0; i < 7; i++) {
          const x = r() * w, s = 0.5 + r() * (layer ? 0.9 : 0.5), tiers = 2 + Math.floor(r() * 3);
          let y = base - 20;
          g.fillRect(x - 18 * s, y - 60 * s, 36 * s, 80 * s);
          for (let t = 0; t < tiers; t++) {
            const ww = (90 - t * 18) * s;
            g.beginPath(); g.moveTo(x - ww, y - 40 * s); g.quadraticCurveTo(x, y - 60 * s, x + ww, y - 40 * s); g.lineTo(x + ww * 0.6, y - 70 * s); g.lineTo(x - ww * 0.6, y - 70 * s); g.closePath(); g.fill();
            g.fillRect(x - ww * 0.45, y - 100 * s, ww * 0.9, 34 * s);
            y -= 52 * s;
          }
          g.fillRect(x - 2, y - 70 * s, 4, 40 * s);
        }
        break;
      }
      case 'rocks': {
        for (let i = 0; i < 14; i++) {
          const x = r() * w, y = h * (0.15 + r() * 0.6), s = 20 + r() * (layer ? 90 : 50);
          g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * 0.6, y - s * 0.35); g.lineTo(x + s * 0.7, y - s * 0.4); g.lineTo(x + s, y);
          g.lineTo(x + s * 0.2, y + s * 1.4); g.lineTo(x - s * 0.3, y + s * 0.9); g.closePath(); g.fill();
        }
        mountains(40, 50, h * 0.85);
        break;
      }
      case 'canyon': {
        for (let i = 0; i < 9; i++) {
          const x = r() * w, ww = 120 + r() * 260, top = h * (0.25 + r() * 0.45);
          g.beginPath(); g.moveTo(x - ww / 2 - 30, base); g.lineTo(x - ww / 2, top); g.lineTo(x + ww / 2, top + r() * 20); g.lineTo(x + ww / 2 + 40, base); g.closePath(); g.fill();
        }
        mountains(30, 60, h * 0.75);
        break;
      }
      case 'spires': {
        mountains(90, 35, h * 0.5);
        for (let i = 0; i < 18; i++) {
          const x = r() * w, ht = h * (0.3 + r() * 0.6), ww = 14 + r() * 40;
          g.beginPath(); g.moveTo(x - ww, base); g.lineTo(x, base - ht); g.lineTo(x + ww, base); g.closePath(); g.fill();
        }
        break;
      }
      case 'mountains': {
        mountains(140, 28, h * 0.4);
        if (layer) {
          // bridge towers
          for (let i = 0; i < 3; i++) {
            const x = (i + 0.5) * w / 3 + (r() - 0.5) * 200;
            g.fillRect(x - 22, h * 0.15, 44, h);
            g.beginPath(); g.moveTo(x - 34, h * 0.15); g.lineTo(x, h * 0.02); g.lineTo(x + 34, h * 0.15); g.fill();
          }
        }
        break;
      }
      case 'skulls': {
        mountains(50, 50, h * 0.6);
        for (let i = 0; i < 8; i++) {
          const x = r() * w, s = 0.6 + r() * 0.8;
          g.fillRect(x - 70 * s, base - 200 * s, 22 * s, 200 * s);
          g.fillRect(x + 48 * s, base - 200 * s, 22 * s, 200 * s);
          g.beginPath(); g.arc(x, base - 200 * s, 70 * s, Math.PI, 0); g.lineTo(x + 50 * s, base - 200 * s); g.arc(x, base - 200 * s, 50 * s, 0, Math.PI, true); g.fill();
          g.beginPath(); g.arc(x, base - 285 * s, 26 * s, 0, Math.PI * 2); g.fill();
          g.fillRect(x - 14 * s, base - 270 * s, 28 * s, 22 * s);
          g.save(); g.globalCompositeOperation = 'destination-out';
          g.beginPath(); g.arc(x - 10 * s, base - 288 * s, 6 * s, 0, Math.PI * 2); g.arc(x + 10 * s, base - 288 * s, 6 * s, 0, Math.PI * 2); g.fill();
          g.restore();
        }
        break;
      }
      case 'city': {
        for (let i = 0; i < 16; i++) {
          const x = r() * w, ww = 40 + r() * 120, ht = h * (0.2 + r() * 0.55);
          g.fillRect(x - ww / 2, base - ht, ww, ht);
          if (r() < 0.5) { g.beginPath(); g.arc(x, base - ht, ww / 2, Math.PI, 0); g.fill(); }
          else { for (let k = 0; k < 4; k++) g.fillRect(x - ww / 2 + k * ww / 4 + 3, base - ht - 20, ww / 8, 20); }
        }
        g.save(); g.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 60; i++) g.fillRect(r() * w, h * (0.4 + r() * 0.5), 6, 10);
        g.restore();
        break;
      }
      case 'throne': {
        mountains(60, 40, h * 0.7);
        if (layer) {
          const x = w / 2;
          g.fillRect(x - 160, base - 330, 320, 330);
          for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(x + i * 46 - 20, base - 330); g.lineTo(x + i * 46, base - 330 - 60 - (3 - Math.abs(i)) * 30); g.lineTo(x + i * 46 + 20, base - 330); g.fill(); }
          g.fillRect(x - 220, base - 160, 60, 160); g.fillRect(x + 160, base - 160, 60, 160);
        } else {
          for (let i = 0; i < 20; i++) { const x = r() * w, ht = 60 + r() * 200; g.beginPath(); g.moveTo(x - 12, base); g.lineTo(x, base - ht); g.lineTo(x + 12, base); g.fill(); }
        }
        break;
      }
      default: mountains(100, 30, h * 0.5);
    }
    return c;
  }

  // ---------- depth props ----------
  function drawProp(ctx, p, sx, sy, sc, t, st, fg) {
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(sc, sc);
    const dark = fg ? '#05030a' : st.midColor;
    const lit = U.shade(st.midColor, 0.25);
    const glowCol = st.line;
    const flame = (x, y, s) => {
      const fl = 1 + Math.sin(t * 0.3 + p.seed) * 0.12 + Math.sin(t * 0.71 + p.seed * 3) * 0.08;
      ctx.globalCompositeOperation = 'lighter';
      EC.render.glow(ctx, x, y - 10 * s, 70 * s * fl, glowCol, 0.35);
      ctx.fillStyle = '#ffcf6a';
      ctx.beginPath(); ctx.moveTo(x - 9 * s, y); ctx.quadraticCurveTo(x - 10 * s, y - 18 * s * fl, x, y - 34 * s * fl); ctx.quadraticCurveTo(x + 10 * s, y - 18 * s * fl, x + 9 * s, y); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff6d0';
      ctx.beginPath(); ctx.ellipse(x, y - 8 * s, 4 * s, 9 * s * fl, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    };
    const colGrad = (x0, x1, col) => {
      const g = ctx.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, U.shade(col, -0.5)); g.addColorStop(0.35, U.shade(col, 0.2)); g.addColorStop(1, U.shade(col, -0.6));
      return g;
    };
    switch (p.type) {
      case 'pillar':
        ctx.fillStyle = fg ? dark : colGrad(-28, 28, lit);
        ctx.fillRect(-26, -380, 52, 380);
        ctx.fillStyle = fg ? dark : U.shade(lit, -0.2);
        ctx.fillRect(-36, -400, 72, 26); ctx.fillRect(-36, -20, 72, 20);
        break;
      case 'torch': case 'brazier':
        ctx.fillStyle = fg ? dark : colGrad(-8, 8, lit);
        ctx.fillRect(-6, -150, 12, 150);
        ctx.fillStyle = fg ? dark : U.shade(lit, -0.3);
        ctx.beginPath(); ctx.moveTo(-26, -160); ctx.lineTo(26, -160); ctx.lineTo(14, -140); ctx.lineTo(-14, -140); ctx.closePath(); ctx.fill();
        flame(0, -160, p.type === 'brazier' ? 1.6 : 1.1);
        break;
      case 'lantern':
        ctx.fillStyle = fg ? dark : colGrad(-20, 20, lit);
        ctx.fillRect(-10, -120, 20, 120); ctx.fillRect(-24, -170, 48, 50);
        ctx.beginPath(); ctx.moveTo(-34, -170); ctx.lineTo(0, -200); ctx.lineTo(34, -170); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = U.rgba(glowCol, 0.9); ctx.fillRect(-14, -160, 28, 30);
        EC.render.glow(ctx, 0, -145, 80, glowCol, 0.3);
        ctx.globalCompositeOperation = 'source-over';
        break;
      case 'crystal': {
        const pulse = 0.6 + Math.sin(t * 0.05 + p.seed) * 0.25;
        ctx.globalCompositeOperation = 'lighter';
        EC.render.glow(ctx, 0, -70, 120, glowCol, 0.25 * pulse);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = fg ? dark : U.rgba(glowCol, 0.55);
        ctx.strokeStyle = U.rgba('#ffffff', fg ? 0.1 : 0.5); ctx.lineWidth = 2;
        [[-20, 0, -5, -150, 14], [10, 0, 22, -100, 12], [-40, 0, -46, -80, 10]].forEach((c) => {
          ctx.beginPath(); ctx.moveTo(c[0] - c[4], c[1]); ctx.lineTo(c[2], c[3]); ctx.lineTo(c[0] + c[4], c[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
        });
        break;
      }
      case 'monolith': {
        ctx.fillStyle = fg ? dark : colGrad(-40, 40, U.shade(st.midColor, 0.1));
        ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(-34, -300); ctx.lineTo(0, -330); ctx.lineTo(34, -300); ctx.lineTo(40, 0); ctx.closePath(); ctx.fill();
        if (!fg) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = U.rgba(glowCol, 0.5 + Math.sin(t * 0.04 + p.seed) * 0.3);
          for (let i = 0; i < 5; i++) ctx.fillRect(-6, -270 + i * 46, 12, 22);
          ctx.globalCompositeOperation = 'source-over';
        }
        break;
      }
      case 'rock':
        ctx.fillStyle = fg ? dark : colGrad(-70, 70, lit);
        ctx.beginPath(); ctx.moveTo(-80, 0); ctx.lineTo(-60, -60); ctx.lineTo(-10, -90); ctx.lineTo(50, -70); ctx.lineTo(80, 0); ctx.closePath(); ctx.fill();
        break;
      case 'statue':
        ctx.fillStyle = fg ? dark : colGrad(-60, 60, lit);
        ctx.fillRect(-60, -40, 120, 40); ctx.fillRect(-40, -230, 80, 190);
        ctx.beginPath(); ctx.arc(0, -255, 30, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(-70, -220, 30, 120); ctx.fillRect(40, -220, 30, 120);
        if (!fg) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = U.rgba(glowCol, 0.8); ctx.fillRect(-14, -262, 28, 5); ctx.globalCompositeOperation = 'source-over'; }
        break;
      case 'railpost':
        ctx.fillStyle = fg ? dark : colGrad(-12, 12, lit);
        ctx.fillRect(-10, -140, 20, 140);
        ctx.beginPath(); ctx.arc(0, -146, 14, 0, Math.PI * 2); ctx.fill();
        break;
      case 'banner': {
        ctx.fillStyle = fg ? dark : lit; ctx.fillRect(-4, -320, 8, 320);
        ctx.fillStyle = fg ? dark : U.shade(st.line, -0.45);
        ctx.beginPath(); ctx.moveTo(4, -310);
        for (let i = 0; i <= 6; i++) ctx.lineTo(4 + i * 18, -310 + Math.sin(t * 0.12 + i * 0.8 + p.seed) * 8 * (i / 6));
        for (let i = 6; i >= 0; i--) ctx.lineTo(4 + i * 18, -200 + Math.sin(t * 0.12 + i * 0.8 + p.seed) * 10 * (i / 6));
        ctx.closePath(); ctx.fill();
        break;
      }
      case 'tomb':
        ctx.fillStyle = fg ? dark : colGrad(-40, 40, lit);
        ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(-40, -90); ctx.arc(0, -90, 40, Math.PI, 0); ctx.lineTo(40, 0); ctx.closePath(); ctx.fill();
        if (!fg) { ctx.fillStyle = U.shade(lit, -0.4); ctx.fillRect(-4, -110, 8, 50); ctx.fillRect(-18, -96, 36, 8); }
        break;
      case 'candles':
        for (let i = 0; i < 4; i++) {
          const x = -30 + i * 20, hh = 30 + ((p.seed * 7 + i * 13) % 30);
          ctx.fillStyle = fg ? dark : '#d8d0b8'; ctx.fillRect(x - 5, -hh, 10, hh);
          flame(x, -hh, 0.5);
        }
        break;
      case 'kelp':
        ctx.strokeStyle = fg ? dark : U.shade(st.line, -0.5); ctx.lineWidth = 10; ctx.lineCap = 'round';
        for (let k = 0; k < 3; k++) {
          ctx.beginPath(); ctx.moveTo(k * 18 - 18, 0);
          for (let i = 1; i <= 10; i++) ctx.lineTo(k * 18 - 18 + Math.sin(t * 0.04 + i * 0.6 + k + p.seed) * i * 2.4, -i * 34);
          ctx.stroke();
        }
        break;
      case 'tree': {
        ctx.fillStyle = fg ? dark : '#2a1218';
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-8, -200); ctx.lineTo(-60, -260); ctx.lineTo(-4, -220); ctx.lineTo(10, -300); ctx.lineTo(14, -210); ctx.lineTo(70, -250); ctx.lineTo(16, -180); ctx.lineTo(14, 0); ctx.fill();
        ctx.fillStyle = fg ? dark : U.rgba('#ff9ab8', 0.7);
        [[-60, -270, 50], [10, -310, 60], [70, -260, 46], [-10, -250, 50]].forEach((c) => { ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, Math.PI * 2); ctx.fill(); });
        break;
      }
      default: break;
    }
    ctx.restore();
  }

  // ---------- ambient weather ----------
  function makeAmbient(kind) {
    const arr = [];
    const n = kind === 'rain' ? 120 : kind === 'star' ? 70 : 70;
    for (let i = 0; i < n; i++) arr.push({ x: Math.random() * W, y: Math.random() * H, s: Math.random(), r: Math.random() * 6.28 });
    return arr;
  }
  function drawAmbient(ctx, stage, t, camDX) {
    const kind = stage.def.particles, arr = stage.amb;
    ctx.save();
    for (let i = 0; i < arr.length; i++) {
      const p = arr[i];
      const depth = 0.4 + p.s * 0.9;
      p.x -= camDX * depth;
      switch (kind) {
        case 'ember': p.y -= 0.6 + p.s * 1.4; p.x += Math.sin(t * 0.02 + p.r) * 0.6; break;
        case 'snow': p.y += 0.5 + p.s * 1.4; p.x += Math.sin(t * 0.02 + p.r) * 0.8 - 0.3; break;
        case 'rain': p.y += 16 + p.s * 10; p.x -= 4; break;
        case 'bubble': p.y -= 0.5 + p.s * 1.2; p.x += Math.sin(t * 0.05 + p.r) * 0.5; break;
        case 'petal': p.y += 0.6 + p.s; p.x += Math.sin(t * 0.03 + p.r) * 1.2 - 0.5; p.r += 0.03; break;
        case 'ash': p.y += 0.4 + p.s * 0.8; p.x += Math.sin(t * 0.02 + p.r) * 0.5; break;
        case 'spore': p.y -= 0.2 + p.s * 0.3; p.x += Math.sin(t * 0.03 + p.r) * 0.4; break;
        case 'dust': p.x += 1 + p.s * 2; p.y += Math.sin(t * 0.02 + p.r) * 0.3; break;
        default: break;
      }
      if (p.y < -20) p.y = H + 10; if (p.y > H + 20) p.y = -10;
      if (p.x < -20) p.x = W + 10; if (p.x > W + 20) p.x = -10;
      const a = 0.3 + p.s * 0.6;
      switch (kind) {
        case 'ember': ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = U.rgba(p.s > 0.5 ? '#ffb347' : '#ff5a1a', a); ctx.fillRect(p.x, p.y, 2 + p.s * 3, 2 + p.s * 3); break;
        case 'snow': ctx.fillStyle = U.rgba('#ffffff', a); ctx.beginPath(); ctx.arc(p.x, p.y, 1 + p.s * 2.5, 0, 6.28); ctx.fill(); break;
        case 'rain': ctx.strokeStyle = U.rgba('#9fc4ff', 0.25 + p.s * 0.3); ctx.lineWidth = 1 + p.s; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - 5, p.y - 22); ctx.stroke(); break;
        case 'bubble': ctx.strokeStyle = U.rgba('#bffcf5', a * 0.7); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(p.x, p.y, 2 + p.s * 5, 0, 6.28); ctx.stroke(); break;
        case 'petal': ctx.fillStyle = U.rgba('#ffb3c8', a); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.beginPath(); ctx.ellipse(0, 0, 4 + p.s * 3, 2, 0, 0, 6.28); ctx.fill(); ctx.restore(); break;
        case 'ash': ctx.fillStyle = U.rgba(p.s > 0.8 ? '#ff5a3a' : '#8a8080', a * 0.7); ctx.fillRect(p.x, p.y, 2 + p.s * 2, 2 + p.s * 2); break;
        case 'spore': ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = U.rgba('#5dff8a', a * 0.6); ctx.beginPath(); ctx.arc(p.x, p.y, 1.5 + p.s * 2, 0, 6.28); ctx.fill(); break;
        case 'dust': ctx.fillStyle = U.rgba('#e8b080', a * 0.3); ctx.beginPath(); ctx.arc(p.x, p.y, 2 + p.s * 4, 0, 6.28); ctx.fill(); break;
        case 'star': ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = U.rgba('#e9d5ff', a * (0.5 + 0.5 * Math.sin(t * 0.05 + p.r))); ctx.fillRect(p.x, p.y, 2, 2); break;
        default: break;
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
  }

  // ---------- stage object ----------
  function build(id) {
    const def = EC.STAGES[id] || EC.STAGES.temple;
    const seed = id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
    const r = U.seeded(seed);
    const st = {
      id, def,
      far: silhouette(def.far, U.mix(def.farColor, def.sky[2], 0.35), seed + 1, 2600, 300, 0),
      mid: silhouette(def.far, def.midColor, seed + 2, 2800, 340, 1),
      props: [],
      amb: makeAmbient(def.particles),
      flash: 0,
      lastCamX: null,
      stars: [],
    };
    for (let i = 0; i < 60; i++) st.stars.push([r() * W, r() * H * 0.5, r()]);
    // background props (behind fighters)
    const types = def.props;
    for (let i = 0; i < 16; i++) {
      st.props.push({ type: types[i % types.length], x: -400 + r() * (U.STAGE_W + 800), d: 160 + r() * 900, seed: r() * 100 });
    }
    // foreground props
    for (let i = 0; i < 5; i++) {
      st.props.push({ type: types[i % types.length], x: -200 + (i / 5) * (U.STAGE_W + 400) + r() * 200, d: -150 - r() * 60, seed: r() * 100, fg: true });
    }
    st.props.sort((a, b) => b.d - a.d);
    return st;
  }

  function proj(cam, X, d) {
    const z = cam.zoom, G = U.GROUND + cam.lift;
    const Hy = G - 250 * z;
    const s = F / (F + d);
    return { x: W / 2 + (X - cam.x) * z * s, y: Hy + (G - Hy) * s, s: z * s, Hy };
  }

  function drawBack(ctx, st, cam, t) {
    const def = st.def, z = cam.zoom;
    const G = U.GROUND + cam.lift;
    const Hy = G - 250 * z;
    // sky
    const g = ctx.createLinearGradient(0, 0, 0, Hy + 40);
    g.addColorStop(0, def.sky[0]); g.addColorStop(0.6, def.sky[1]); g.addColorStop(1, def.sky[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hy + 60);
    // stars
    if (def.particles === 'star' || def.aurora || def.portal) {
      ctx.fillStyle = '#ffffff';
      st.stars.forEach((s) => { ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(t * 0.02 + s[2] * 9)) * s[2]; ctx.fillRect(s[0], s[1], 1.5, 1.5); });
      ctx.globalAlpha = 1;
    }
    // sun / moon glow
    const sunX = W * 0.5 - (cam.x - U.STAGE_W / 2) * 0.05;
    ctx.globalCompositeOperation = 'lighter';
    EC.render.glow(ctx, sunX, Hy - 120, 380, def.sun, 0.35);
    EC.render.glow(ctx, sunX, Hy - 120, 90, def.sun, 0.6);
    ctx.globalCompositeOperation = 'source-over';
    // aurora
    if (def.aurora) {
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = U.rgba(k === 1 ? '#7dffc8' : '#7fdcff', 0.08);
        ctx.beginPath(); ctx.moveTo(0, 80 + k * 30);
        for (let x = 0; x <= W; x += 40) ctx.lineTo(x, 80 + k * 30 + Math.sin(x * 0.006 + t * 0.01 + k) * 40);
        for (let x = W; x >= 0; x -= 40) ctx.lineTo(x, 180 + k * 30 + Math.sin(x * 0.005 + t * 0.013 + k) * 50);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // portal vortex
    if (def.portal) {
      const px = W * 0.5 - (cam.x - U.STAGE_W / 2) * 0.08, py = Hy - 170;
      ctx.save(); ctx.translate(px, py); ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        ctx.rotate(t * 0.004 * (i % 2 ? 1 : -1.3));
        ctx.strokeStyle = U.rgba(def.line, 0.12 + i * 0.03); ctx.lineWidth = 3 + i;
        ctx.beginPath(); ctx.ellipse(0, 0, 60 + i * 26, 22 + i * 9, 0, 0, Math.PI * 1.6); ctx.stroke();
      }
      ctx.restore(); ctx.globalCompositeOperation = 'source-over';
    }
    // lightning flash
    if (def.lightning) {
      if (Math.random() < 0.004) st.flash = 12;
      if (st.flash > 0) {
        ctx.fillStyle = U.rgba('#dfefff', st.flash / 30); ctx.fillRect(0, 0, W, Hy);
        if (st.flash > 8) {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath();
          let x = 200 + (t * 37 % 900), y = 0; ctx.moveTo(x, y);
          while (y < Hy - 60) { x += U.rand(-30, 30); y += U.rand(20, 40); ctx.lineTo(x, y); }
          ctx.stroke();
        }
        st.flash--;
      }
    }
    // parallax layers
    const scl = 1 + (z - 1) * 0.35;
    const drawLayer = (img, factor, yOff) => {
      const off = -(cam.x - U.STAGE_W / 2) * factor * z;
      const w = img.width * scl, h = img.height * scl;
      ctx.drawImage(img, W / 2 - w / 2 + off, Hy - h + yOff, w, h);
    };
    drawLayer(st.far, 0.12, 12);
    // haze
    const hz = ctx.createLinearGradient(0, Hy - 140, 0, Hy + 10);
    hz.addColorStop(0, U.rgba(def.fog, 0)); hz.addColorStop(1, U.rgba(def.fog, 0.28));
    ctx.fillStyle = hz; ctx.fillRect(0, Hy - 140, W, 150);
    drawLayer(st.mid, 0.3, 6);
    // god rays
    if (def.rays) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) {
        const x = (i * 300 + t * 0.3) % (W + 400) - 200;
        ctx.fillStyle = U.rgba('#bffcf5', 0.05 + 0.03 * Math.sin(t * 0.02 + i));
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 80, 0); ctx.lineTo(x + 260, Hy); ctx.lineTo(x + 120, Hy); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // ---- perspective floor ----
    const fg = ctx.createLinearGradient(0, Hy, 0, H);
    fg.addColorStop(0, U.mix(def.floor[0], def.fog, 0.35)); fg.addColorStop(0.35, def.floor[0]); fg.addColorStop(1, def.floor[1]);
    ctx.fillStyle = fg; ctx.fillRect(0, Hy, W, H - Hy);
    // horizon glow line
    ctx.globalCompositeOperation = 'lighter';
    const hg = ctx.createLinearGradient(0, Hy - 8, 0, Hy + 30);
    hg.addColorStop(0, U.rgba(def.fog, 0)); hg.addColorStop(0.3, U.rgba(def.fog, 0.35)); hg.addColorStop(1, U.rgba(def.fog, 0));
    ctx.fillStyle = hg; ctx.fillRect(0, Hy - 8, W, 38);
    ctx.globalCompositeOperation = 'source-over';
    // grid lines (true perspective, they move with the camera)
    ctx.lineWidth = 1;
    const step = 130;
    const x0 = Math.floor((cam.x - 2400) / step) * step;
    for (let X = x0; X < cam.x + 2400; X += step) {
      const a = proj(cam, X, 2600), b = proj(cam, X, -300);
      const gr = ctx.createLinearGradient(0, a.y, 0, b.y);
      gr.addColorStop(0, U.rgba(def.line, 0)); gr.addColorStop(1, U.rgba(def.line, 0.22));
      ctx.strokeStyle = gr;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    for (let i = 0; i < 14; i++) {
      const d = -300 + Math.pow(i / 13, 2.2) * 2900;
      const p = proj(cam, 0, d);
      ctx.strokeStyle = U.rgba(def.line, 0.2 * (1 - i / 14));
      ctx.beginPath(); ctx.moveTo(0, p.y); ctx.lineTo(W, p.y); ctx.stroke();
    }
    // background props in depth order
    for (let i = 0; i < st.props.length; i++) {
      const p = st.props[i];
      if (p.fg) continue;
      const q = proj(cam, p.x, p.d);
      if (q.x < -300 || q.x > W + 300) continue;
      ctx.globalAlpha = U.clamp(1 - p.d / 1300, 0.35, 1);
      drawProp(ctx, p, q.x, q.y, q.s, t, def, false);
      ctx.globalAlpha = 1;
    }
    // ambient light pool on floor where fighters stand
    ctx.globalCompositeOperation = 'lighter';
    const pc = proj(cam, cam.x, 0);
    const pool = ctx.createRadialGradient(W / 2, pc.y, 10, W / 2, pc.y, 620 * z);
    pool.addColorStop(0, U.rgba(def.fog, 0.16)); pool.addColorStop(1, U.rgba(def.fog, 0));
    ctx.fillStyle = pool; ctx.save(); ctx.translate(0, pc.y); ctx.scale(1, 0.22); ctx.translate(0, -pc.y); ctx.fillRect(0, pc.y - 700 * z, W, 1400 * z); ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawFront(ctx, st, cam, t, noProps) {
    const def = st.def;
    for (let i = 0; i < (noProps ? 0 : st.props.length); i++) {
      const p = st.props[i];
      if (!p.fg) continue;
      const q = proj(cam, p.x, p.d);
      if (q.x < -400 || q.x > W + 400) continue;
      // fade foreground props near the centre so they never hide the fighters
      const edge = Math.abs(q.x - W / 2) / (W / 2);
      ctx.globalAlpha = U.clamp((edge - 0.35) * 1.4, 0.08, 0.6);
      drawProp(ctx, p, q.x, q.y, q.s, t, def, true);
      ctx.globalAlpha = 1;
    }
    const dx = st.lastCamX == null ? 0 : (cam.x - st.lastCamX) * cam.zoom;
    st.lastCamX = cam.x;
    drawAmbient(ctx, st, t, dx);
    // vignette
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.6)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  EC.stages = { build, drawBack, drawFront, proj, silhouette, drawAmbient };
})();
