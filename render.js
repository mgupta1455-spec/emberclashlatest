/* EMBERCLASH - skeletal fighter renderer (procedural, IK-driven, shaded "3D" limbs) */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});
  const U = EC.U;

  // Pose = [hipX, hipY, torsoLean, headTilt, handF x,y (rel. shoulder), handB x,y, footF x,y (rel. root), footB x,y]
  const P = {
    idle: [0, -84, 0.1, 0, 30, -16, 22, -6, 24, 0, -26, 0],
    crouch: [0, -52, 0.35, 0.1, 30, -14, 22, -4, 30, 0, -30, 0],
    jump: [0, -90, 0.15, 0, 24, -20, 14, -8, 26, -36, -10, -26],
    tuck: [0, -96, 0.5, 0.2, 26, 10, 18, 14, 22, -52, -2, -46],
    jabW: [-2, -84, 0.05, 0, 14, -10, 20, -6, 24, 0, -26, 0],
    jabE: [8, -84, 0.22, 0.05, 66, -8, 14, -6, 30, 0, -24, 0],
    powW: [-6, -84, -0.12, 0, -6, 4, 26, -10, 24, 0, -28, 0],
    powE: [16, -82, 0.38, 0.05, 68, -4, -10, 10, 44, 0, -30, 0],
    uppW: [0, -58, 0.4, 0.1, 14, 24, 24, -6, 30, 0, -28, 0],
    uppE: [8, -94, 0.05, -0.2, 26, -62, 10, 10, 26, 0, -20, -6],
    kickW: [-4, -86, -0.15, 0, 24, -20, 10, -4, 22, -50, -18, 0],
    kickE: [-6, -88, -0.42, 0.1, 20, -16, -16, 6, 92, -116, -16, 0],
    roundW: [-8, -86, -0.25, 0, 22, -18, 8, -4, 10, -60, -14, 0],
    roundE: [-4, -92, -0.55, 0.2, 10, -22, -20, 0, 96, -142, -12, 0],
    sweepW: [0, -46, 0.5, 0.1, 30, -10, 30, 20, 20, 0, -28, 0],
    sweepE: [-6, -40, 0.55, 0.1, 20, 30, 30, 40, 98, -4, -30, 0],
    jpunch: [0, -90, 0.4, 0.1, 56, 26, 10, 0, 20, -40, -10, -30],
    jkick: [0, -90, -0.3, 0.1, 20, -20, -10, -4, 82, -48, -6, -40],
    block: [-6, -82, -0.05, 0.15, 20, -34, 26, -26, 20, 0, -30, 0],
    cblock: [-4, -50, 0.25, 0.2, 24, -34, 28, -24, 28, 0, -30, 0],
    hit: [-12, -82, -0.35, -0.45, 4, 16, -10, 14, 22, 0, -30, 0],
    hitLow: [-6, -74, 0.45, 0.4, 10, 30, 0, 30, 26, 0, -26, 0],
    tumble: [0, -70, -1.1, -0.4, -20, -30, -34, -10, 40, -80, 24, -70],
    down: [-10, -14, -1.48, 0.1, 20, 20, 6, 22, 50, -4, 44, -14],
    dizzy: [0, -82, -0.1, 0.5, 6, 62, -4, 62, 16, 0, -20, 0],
    castW: [-6, -84, -0.12, 0, -16, 8, -24, 4, 30, 0, -30, 0],
    castE: [12, -80, 0.25, 0, 64, -12, 58, -4, 44, 0, -36, 0],
    rise: [0, -96, 0.05, -0.2, 24, -64, -10, -14, 22, -46, -6, -10],
    dash: [10, -70, 0.65, -0.3, 62, -6, -46, 20, 44, 0, -56, -10],
    slide: [0, -34, -0.9, 0.3, -30, 20, -40, 24, 96, -6, 60, -4],
    slamA: [0, -96, 0.3, 0, 30, -50, 20, -50, 20, -40, -10, -40],
    slamD: [0, -86, 0.55, 0.2, 40, 50, 30, 54, 26, -20, -14, -14],
    grab: [10, -82, 0.3, 0, 60, -14, 52, -6, 36, 0, -30, 0],
    victory: [0, -86, -0.08, -0.15, 14, -68, 26, 12, 22, 0, -24, 0],
    charge: [0, -86, -0.2, -0.3, 40, -50, -40, -50, 36, 0, -36, 0],
    spin: [0, -86, 0, 0, 60, -6, -60, -6, 22, 0, -22, 0],
  };
  EC.POSES = P;

  function lerpPose(a, b, t, out) {
    out = out || new Array(12);
    for (let i = 0; i < 12; i++) out[i] = a[i] + (b[i] - a[i]) * t;
    return out;
  }

  function ik(ax, ay, bx, by, l1, l2, sgn) {
    let dx = bx - ax, dy = by - ay;
    let d = Math.hypot(dx, dy);
    const max = l1 + l2 - 0.01;
    if (d > max) { bx = ax + (dx / d) * max; by = ay + (dy / d) * max; d = max; }
    if (d < 0.001) d = 0.001;
    const ang = Math.atan2(dy, dx);
    const c = U.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
    const th = Math.acos(c);
    return [ax + Math.cos(ang + sgn * th) * l1, ay + Math.sin(ang + sgn * th) * l1, bx, by];
  }

  // Build a palette of shaded colours for a fighter definition (optionally tinted)
  function makePal(colors, tint, amt) {
    const pal = {};
    for (const k in colors) {
      const base = tint ? U.mix(colors[k], tint, amt) : colors[k];
      pal[k] = { b: base, d: U.shade(base, -0.32), o: U.shade(base, -0.72), l: U.shade(base, 0.38) };
    }
    return pal;
  }

  // compute world-space joints for a fighter-like object
  function solve(f) {
    const p = f.rp, def = f.def;
    const s = def.scale * (f.scaleMul || 1);
    const fs = f.facing * ((f.xscale == null || (EC.game && EC.game.use3D)) ? 1 : f.xscale);
    const rx = f.x, ry = -f.y + (f.sink || 0);
    const T = 60 * s, NK = 22 * s, UA = 34 * s, FA = 34 * s, TH = 44 * s, SH = 46 * s;
    const hipx = p[0] * s, hipy = p[1] * s, t = p[2], h = p[3];
    const ux = Math.sin(t), uy = -Math.cos(t);
    const neckx = hipx + ux * T, necky = hipy + uy * T;
    const shx = hipx + ux * (T - 7 * s), shy = hipy + uy * (T - 7 * s);
    const ha = t + h * 0.6;
    const headx = neckx + Math.sin(ha) * NK * 0.75, heady = necky - Math.cos(ha) * NK * 0.75;
    const sFx = shx + 3 * s, sFy = shy, sBx = shx - 6 * s, sBy = shy + 1;
    const aF = ik(sFx, sFy, sFx + p[4] * s, sFy + p[5] * s, UA, FA, 1);
    const aB = ik(sBx, sBy, sBx + p[6] * s, sBy + p[7] * s, UA, FA, 1);
    const hFx = hipx + 4 * s, hBx = hipx - 5 * s;
    const lF = ik(hFx, hipy, p[8] * s, p[9] * s, TH, SH, -1);
    const lB = ik(hBx, hipy, p[10] * s, p[11] * s, TH, SH, -1);
    const W = (x, y) => ({ x: rx + x * fs, y: ry + y });
    return {
      s, fs, t, h, ha,
      hip: W(hipx, hipy), neck: W(neckx, necky), sh: W(shx, shy), head: W(headx, heady),
      shF: W(sFx, sFy), elF: W(aF[0], aF[1]), hdF: W(aF[2], aF[3]),
      shB: W(sBx, sBy), elB: W(aB[0], aB[1]), hdB: W(aB[2], aB[3]),
      hpF: W(hFx, hipy), knF: W(lF[0], lF[1]), ftF: W(lF[2], lF[3]),
      hpB: W(hBx, hipy), knB: W(lB[0], lB[1]), ftB: W(lB[2], lB[3]),
    };
  }

  function seg(ctx, a, b, w, col) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Volumetric limb: outline, base, highlight, rim light
  function limb(ctx, a, b, w, c, rim, back) {
    const base = back ? c.d : c.b;
    seg(ctx, a, b, w + 4, c.o);
    seg(ctx, a, b, w, base);
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1;
    let nx = -dy / L, ny = dx / L;
    if (ny > 0) { nx = -nx; ny = -ny; }
    const o = w * 0.22;
    ctx.globalAlpha *= 0.55;
    seg(ctx, { x: a.x + nx * o, y: a.y + ny * o }, { x: b.x + nx * o, y: b.y + ny * o }, w * 0.32, back ? c.b : c.l);
    ctx.globalAlpha /= 0.55;
    if (rim) {
      ctx.globalAlpha *= 0.35;
      seg(ctx, { x: a.x - nx * w * 0.42, y: a.y - ny * w * 0.42 }, { x: b.x - nx * w * 0.42, y: b.y - ny * w * 0.42 }, 1.6, rim);
      ctx.globalAlpha /= 0.35;
    }
  }
  function circle(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 2; ctx.stroke(); }
  }
  function glow(ctx, x, y, r, col, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, U.rgba(col, a == null ? 0.8 : a));
    g.addColorStop(1, U.rgba(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // ---- cloth (verlet ribbon) ----
  function updateCloth(f, J) {
    const def = f.def;
    if (!def.cloth || def.cloth === 'none') return;
    let ax, ay, n, len;
    if (def.cloth === 'tails') { ax = J.head.x - J.fs * 12 * J.s; ay = J.head.y - 4 * J.s; n = 6; len = 9 * J.s; }
    else if (def.cloth === 'cape') { ax = (J.shB.x + J.neck.x) / 2 - J.fs * 4; ay = J.neck.y + 6 * J.s; n = 7; len = 15 * J.s; }
    else { ax = J.hpB.x - J.fs * 6 * J.s; ay = J.hip.y + 4 * J.s; n = 6; len = 10 * J.s; }
    if (!f.cloth || f.cloth.length !== n) {
      f.cloth = [];
      for (let i = 0; i < n; i++) f.cloth.push({ x: ax - J.fs * i * len, y: ay + i * len * 0.5, px: ax - J.fs * i * len, py: ay + i * len * 0.5 });
    }
    const c = f.cloth;
    const wind = (EC.game && EC.game.wind) || 0;
    c[0].x = ax; c[0].y = ay; c[0].px = ax; c[0].py = ay;
    for (let i = 1; i < n; i++) {
      const p = c[i];
      const vx = (p.x - p.px) * 0.9, vy = (p.y - p.py) * 0.9;
      p.px = p.x; p.py = p.y;
      p.x += vx - J.fs * 0.35 + wind + Math.sin(f.age * 0.12 + i) * 0.25;
      p.y += vy + (def.cloth === 'cape' ? 0.7 : 0.45);
    }
    for (let it = 0; it < 3; it++) {
      for (let i = 1; i < n; i++) {
        const a = c[i - 1], b = c[i];
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
        const k = (d - len) / d;
        if (i === 1) { b.x -= dx * k; b.y -= dy * k; } else { a.x += dx * k * 0.5; a.y += dy * k * 0.5; b.x -= dx * k * 0.5; b.y -= dy * k * 0.5; }
      }
      // keep cloth above floor
      for (let i = 1; i < n; i++) if (c[i].y > 0 && !f.sink) c[i].y = 0;
    }
  }
  function drawCloth(ctx, f, pal, J) {
    const c = f.cloth; if (!c) return;
    const def = f.def;
    const w0 = def.cloth === 'cape' ? 20 * J.s : def.cloth === 'tails' ? 5 * J.s : 7 * J.s;
    const col = def.cloth === 'tails' ? pal.trim : def.cloth === 'sash' ? pal.trim : pal.cloth;
    // ribbon polygon
    const L = [], R = [];
    for (let i = 0; i < c.length; i++) {
      const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)];
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      const w = w0 * (def.cloth === 'cape' ? (0.8 + i * 0.12) : (1 - i / c.length * 0.6));
      L.push([c[i].x - dy / d * w, c[i].y + dx / d * w]);
      R.push([c[i].x + dy / d * w, c[i].y - dx / d * w]);
    }
    ctx.beginPath();
    ctx.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i < L.length; i++) ctx.lineTo(L[i][0], L[i][1]);
    for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
    ctx.closePath();
    const g = ctx.createLinearGradient(c[0].x, c[0].y, c[c.length - 1].x, c[c.length - 1].y);
    g.addColorStop(0, col.d); g.addColorStop(1, col.o);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = col.o; ctx.lineWidth = 2; ctx.stroke();
    if (def.cloth === 'cape') {
      ctx.strokeStyle = pal.trim.b; ctx.globalAlpha *= 0.6; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(R[0][0], R[0][1]);
      for (let i = 1; i < R.length; i++) ctx.lineTo(R[i][0], R[i][1]);
      ctx.stroke(); ctx.globalAlpha /= 0.6;
    }
  }

  // ---- torso ----
  function drawTorso(ctx, f, pal, J, rim) {
    const def = f.def, s = J.s, b = def.build;
    const ux = Math.sin(J.t) * 1, uy = -Math.cos(J.t);
    const nx = Math.cos(J.t) * J.fs, ny = Math.sin(J.t) * (J.fs > 0 ? 1 : 1);
    // forward normal in world space (account for facing): local n = (cos t, sin t)
    const fnx = Math.cos(J.t) * J.fs, fny = Math.sin(J.t);
    const hw = 14 * s * b, cw = 21 * s * b;
    const hip = J.hip, sh = J.sh;
    const pts = [
      [hip.x - fnx * hw, hip.y - fny * hw],
      [hip.x + fnx * hw * 0.9, hip.y + fny * hw * 0.9],
      [sh.x + fnx * cw * 0.95, sh.y + fny * cw * 0.95 + 4 * s],
      [J.neck.x + fnx * 6 * s, J.neck.y + 2 * s],
      [J.neck.x - fnx * 8 * s, J.neck.y + 2 * s],
      [sh.x - fnx * cw * 0.85, sh.y - fny * cw * 0.85 + 4 * s],
    ];
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1], p1 = pts[i];
      ctx.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
    }
    ctx.quadraticCurveTo(pts[5][0], pts[5][1], pts[0][0], pts[0][1]);
    ctx.closePath();
    const tc = def.head === 'rock' ? pal.skin : pal.cloth;
    const g = ctx.createLinearGradient(hip.x - fnx * cw, hip.y - fny * cw, hip.x + fnx * cw, hip.y + fny * cw);
    g.addColorStop(0, tc.o); g.addColorStop(0.45, tc.b); g.addColorStop(0.85, tc.l); g.addColorStop(1, tc.b);
    ctx.fillStyle = g; ctx.fill();
    ctx.strokeStyle = tc.o; ctx.lineWidth = 2.5; ctx.stroke();
    void ux; void uy; void nx; void ny;
    // midline helper
    const mid = (k) => ({ x: hip.x + (sh.x - hip.x) * k, y: hip.y + (sh.y - hip.y) * k });
    // details per style
    ctx.lineCap = 'round';
    if (def.head === 'monk') {
      seg(ctx, { x: sh.x - fnx * cw * 0.7, y: sh.y + 2 }, { x: hip.x + fnx * hw * 0.8, y: hip.y - 6 * s }, 7 * s, pal.trim.b);
      seg(ctx, { x: sh.x + fnx * cw * 0.5, y: sh.y + 4 * s }, { x: J.neck.x + fnx * 4 * s, y: J.neck.y + 6 * s }, 6 * s, pal.skin.b);
    } else if (def.head === 'rock') {
      ctx.strokeStyle = pal.glow.b; ctx.lineWidth = 2.2;
      const m1 = mid(0.3), m2 = mid(0.7);
      ctx.beginPath(); ctx.moveTo(m1.x - fnx * 8, m1.y); ctx.lineTo(m1.x + fnx * 4, m1.y - 10); ctx.lineTo(m2.x - fnx * 2, m2.y); ctx.lineTo(m2.x + fnx * 10, m2.y - 8); ctx.stroke();
      glow(ctx, m2.x, m2.y, 22 * s, pal.glow.b, 0.35);
    } else if (def.head === 'kasa') {
      const n0 = J.neck, m = mid(0.62);
      ctx.fillStyle = pal.skin.b;
      ctx.beginPath(); ctx.moveTo(n0.x - fnx * 6 * s, n0.y + 2 * s); ctx.lineTo(n0.x + fnx * 8 * s, n0.y + 2 * s); ctx.lineTo(m.x + fnx * 2 * s, m.y); ctx.closePath(); ctx.fill();
    } else if (def.head === 'storm') {
      const a = mid(0.95), b2 = mid(0.15);
      seg(ctx, { x: a.x - fnx * 14 * s, y: a.y }, { x: b2.x + fnx * 12 * s, y: b2.y }, 4 * s, pal.trim.b);
      seg(ctx, { x: a.x + fnx * 14 * s, y: a.y }, { x: b2.x - fnx * 10 * s, y: b2.y }, 4 * s, pal.trim.b);
    } else if (def.head === 'finhelm') {
      const m = mid(0.62);
      circle(ctx, m.x + fnx * 4 * s, m.y, 12 * s * b, pal.gear.b, pal.gear.o, 2);
      glow(ctx, m.x + fnx * 4 * s, m.y, 16 * s, pal.glow.b, 0.5);
    } else if (def.head === 'icecrown') {
      ctx.fillStyle = pal.gear.l;
      [J.shF, J.shB].forEach((p) => { ctx.beginPath(); ctx.moveTo(p.x - 10 * s, p.y + 4 * s); ctx.lineTo(p.x, p.y - 12 * s); ctx.lineTo(p.x + 10 * s, p.y + 4 * s); ctx.closePath(); ctx.fill(); });
    } else {
      const a = mid(0.92), b2 = mid(0.12);
      seg(ctx, a, b2, 3 * s, pal.trim.d);
      const m = mid(0.66);
      glow(ctx, m.x + fnx * 6 * s, m.y, 14 * s, pal.glow.b, 0.55);
    }
    // belt
    const bL = { x: hip.x - fnx * hw * 1.05, y: hip.y - fny * hw - 6 * s }, bR = { x: hip.x + fnx * hw, y: hip.y + fny * hw - 6 * s };
    seg(ctx, bL, bR, 7 * s, def.head === 'kasa' ? pal.gear.b : pal.trim.d);
    if (rim) {
      ctx.globalAlpha *= 0.3; seg(ctx, { x: hip.x - fnx * hw, y: hip.y }, { x: sh.x - fnx * cw * 0.85, y: sh.y + 4 }, 2, rim); ctx.globalAlpha /= 0.3;
    }
  }

  // ---- heads ----
  function drawHead(ctx, f, pal, J) {
    const def = f.def, s = J.s, r = 15 * s;
    ctx.save();
    ctx.translate(J.head.x, J.head.y);
    ctx.scale(J.fs < 0 ? -1 : 1, 1);
    ctx.rotate(J.ha);
    const eyes = (ex, ey, col, w) => {
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, ex + 3 * s, ey, 9 * s, col, 0.55);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(ex, ey, (w || 4) * s, 1.8 * s, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(ex + 8 * s, ey, (w || 4) * s * 0.75, 1.6 * s, 0, 0, Math.PI * 2); ctx.fill();
    };
    const skinHead = () => {
      const g = ctx.createRadialGradient(4 * s, -5 * s, 2, 0, 0, r * 1.2);
      g.addColorStop(0, pal.skin.l); g.addColorStop(0.6, pal.skin.b); g.addColorStop(1, pal.skin.d);
      circle(ctx, 0, 0, r, g, pal.skin.o, 2.5);
      // jaw
      ctx.fillStyle = pal.skin.b;
      ctx.beginPath(); ctx.moveTo(-2 * s, 8 * s); ctx.quadraticCurveTo(10 * s, 18 * s, 14 * s, 4 * s); ctx.lineTo(10 * s, 0); ctx.closePath(); ctx.fill();
    };
    switch (def.head) {
      case 'monk':
        skinHead();
        ctx.fillStyle = pal.trim.b; ctx.fillRect(-r, -7 * s, r * 2, 5 * s);
        eyes(5 * s, -1 * s, pal.eye.b, 3);
        break;
      case 'hood': {
        ctx.fillStyle = pal.cloth.d; ctx.strokeStyle = pal.cloth.o; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-r * 1.6, 8 * s); ctx.quadraticCurveTo(-r * 1.3, -r * 1.5, r * 0.3, -r * 1.25);
        ctx.quadraticCurveTo(r * 1.4, -r * 0.8, r * 1.2, r * 0.9); ctx.lineTo(-r * 0.6, r * 1.2); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#05020a'; ctx.beginPath(); ctx.ellipse(r * 0.45, 1 * s, r * 0.62, r * 0.78, 0.1, 0, Math.PI * 2); ctx.fill();
        eyes(3 * s, -1 * s, pal.eye.b, 3.2);
        break;
      }
      case 'rock': {
        ctx.fillStyle = pal.skin.b; ctx.strokeStyle = pal.skin.o; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-r, -r * 0.7); ctx.lineTo(-r * 0.2, -r * 1.15); ctx.lineTo(r * 1.0, -r * 0.8); ctx.lineTo(r * 1.15, r * 0.4);
        ctx.lineTo(r * 0.5, r * 1.1); ctx.lineTo(-r * 0.8, r * 0.9); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = pal.skin.l; ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 1.1); ctx.lineTo(r * 0.9, -r * 0.75); ctx.lineTo(r * 0.3, -r * 0.4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = pal.glow.b; ctx.fillRect(2 * s, -3 * s, 13 * s, 3 * s);
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, 9 * s, -2 * s, 12 * s, pal.glow.b, 0.6); ctx.globalCompositeOperation = 'source-over';
        break;
      }
      case 'icecrown': {
        // flowing hair behind
        ctx.fillStyle = pal.hair.b;
        ctx.beginPath(); ctx.moveTo(4 * s, -r); ctx.quadraticCurveTo(-r * 2.2, -r * 0.6 + Math.sin(f.age * 0.1) * 3, -r * 2.4, r * 2.2);
        ctx.quadraticCurveTo(-r * 0.8, r * 0.8, -r * 0.2, r * 0.9); ctx.closePath(); ctx.fill();
        skinHead();
        ctx.fillStyle = pal.hair.l; ctx.beginPath(); ctx.arc(-1 * s, -2 * s, r * 1.02, Math.PI * 0.95, Math.PI * 1.85); ctx.fill();
        ctx.fillStyle = pal.glow.l; ctx.strokeStyle = pal.gear.o; ctx.lineWidth = 1.5;
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI * 0.85 + i * 0.32, x = Math.cos(a) * r, y = Math.sin(a) * r;
          ctx.beginPath(); ctx.moveTo(x - 3 * s, y); ctx.lineTo(x * 1.6, y * 1.6 - (i === 2 ? 8 * s : 3 * s)); ctx.lineTo(x + 3 * s, y + 2 * s); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        eyes(5 * s, 0, pal.eye.b, 2.6);
        break;
      }
      case 'storm': {
        ctx.fillStyle = pal.hair.b;
        ctx.beginPath(); ctx.moveTo(r * 0.8, -r * 0.6);
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI * 0.35 - i * 0.32;
          ctx.lineTo(Math.cos(a) * r * 2.1 - i * 2 * s, Math.sin(a) * r * 2.0 + Math.sin(f.age * 0.3 + i) * 2);
          ctx.lineTo(Math.cos(a - 0.16) * r * 0.9, Math.sin(a - 0.16) * r * 0.9);
        }
        ctx.closePath(); ctx.fill();
        skinHead();
        ctx.fillStyle = pal.gear.b; ctx.fillRect(-r, -8 * s, r * 2, 4 * s);
        eyes(5 * s, -1 * s, pal.eye.b, 3);
        break;
      }
      case 'skull': {
        ctx.fillStyle = pal.cloth.d; ctx.strokeStyle = pal.cloth.o; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-r * 1.6, 10 * s); ctx.quadraticCurveTo(-r * 1.5, -r * 1.6, r * 0.2, -r * 1.35);
        ctx.quadraticCurveTo(r * 1.5, -r * 0.9, r * 1.3, r * 0.8); ctx.lineTo(-r * 0.5, r * 1.3); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = pal.skin.b; ctx.strokeStyle = pal.skin.o; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(r * 0.4, 0, r * 0.75, r * 0.85, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#050805';
        ctx.beginPath(); ctx.ellipse(r * 0.15, -2 * s, 3.6 * s, 4 * s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(r * 0.85, -2 * s, 3.2 * s, 3.8 * s, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(r * 0.05, 7 * s, r * 0.8, 2 * s);
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, r * 0.15, -2 * s, 7 * s, pal.eye.b, 0.9); glow(ctx, r * 0.85, -2 * s, 6 * s, pal.eye.b, 0.9);
        ctx.globalCompositeOperation = 'source-over';
        break;
      }
      case 'kasa': {
        ctx.fillStyle = pal.hair.b; circle(ctx, -6 * s, -4 * s, 8 * s, pal.hair.b);
        skinHead();
        ctx.fillStyle = pal.gear.b; ctx.beginPath(); ctx.moveTo(-r * 0.2, 2 * s); ctx.lineTo(r * 1.05, 0); ctx.lineTo(r * 0.8, r * 0.9); ctx.lineTo(-r * 0.4, r * 0.9); ctx.closePath(); ctx.fill();
        // conical hat
        const hg = ctx.createLinearGradient(0, -r * 2, 0, -r * 0.3);
        hg.addColorStop(0, pal.cloth.l); hg.addColorStop(1, pal.cloth.d);
        ctx.fillStyle = hg; ctx.strokeStyle = pal.cloth.o; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-r * 2.2, -r * 0.45); ctx.lineTo(0, -r * 1.75); ctx.lineTo(r * 2.3, -r * 0.45); ctx.quadraticCurveTo(0, -r * 0.2, -r * 2.2, -r * 0.45); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = pal.trim.b; ctx.beginPath(); ctx.moveTo(-r * 1.7, -r * 0.55); ctx.quadraticCurveTo(0, -r * 0.35, r * 1.8, -r * 0.55); ctx.stroke();
        eyes(5 * s, -2 * s, pal.eye.b, 2.6);
        break;
      }
      case 'finhelm': {
        const g = ctx.createLinearGradient(0, -r, 0, r);
        g.addColorStop(0, pal.gear.l); g.addColorStop(1, pal.gear.d);
        circle(ctx, 0, 0, r * 1.08, g, pal.gear.o, 2.5);
        ctx.fillStyle = pal.trim.b; ctx.strokeStyle = pal.gear.o; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(r * 0.6, -r * 0.8); ctx.quadraticCurveTo(-r * 0.8, -r * 2.6, -r * 2.2, -r * 1.2); ctx.quadraticCurveTo(-r * 1, -r * 1.2, -r * 0.4, -r * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#021014'; ctx.fillRect(1 * s, -4 * s, r * 1.05, 7 * s);
        eyes(5 * s, -1 * s, pal.eye.b, 3.4);
        break;
      }
      case 'king': {
        ctx.fillStyle = pal.cloth.d; ctx.strokeStyle = pal.cloth.o; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-r * 1.4, 12 * s); ctx.quadraticCurveTo(-r * 1.4, -r * 1.2, r * 0.2, -r * 1.1);
        ctx.quadraticCurveTo(r * 1.4, -r * 0.6, r * 1.2, r * 1.0); ctx.lineTo(-r * 0.4, r * 1.3); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(r * 0.4, 1 * s, r * 0.7, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
        // horns
        ctx.fillStyle = pal.gear.l; ctx.strokeStyle = pal.gear.o;
        ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.8); ctx.quadraticCurveTo(-r * 2.2, -r * 1.4, -r * 1.6, -r * 2.6); ctx.quadraticCurveTo(-r * 1.3, -r * 1.5, -r * 0.1, -r * 1.0); ctx.closePath(); ctx.fill(); ctx.stroke();
        // crown
        const cg = ctx.createLinearGradient(0, -r * 2.4, 0, -r);
        cg.addColorStop(0, '#fff2a8'); cg.addColorStop(1, pal.trim.d);
        ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(-r * 0.9, -r * 0.95);
        for (let i = 0; i <= 4; i++) { const x = -r * 0.9 + i * r * 0.48; ctx.lineTo(x, -r * (i % 2 ? 1.6 : 2.3)); ctx.lineTo(x + r * 0.24, -r * 1.25); }
        ctx.lineTo(r * 1.1, -r * 0.95); ctx.closePath(); ctx.fill(); ctx.strokeStyle = pal.trim.o; ctx.stroke();
        ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -r * 1.6, r * 1.6, pal.glow.b, 0.25); ctx.globalCompositeOperation = 'source-over';
        eyes(4 * s, 0, pal.eye.b, 3.4);
        break;
      }
      default:
        skinHead(); eyes(5 * s, -1 * s, pal.eye.b, 3);
    }
    ctx.restore();
  }

  function hand(ctx, p, r, col) { circle(ctx, p.x, p.y, r, col.b, col.o, 2); }
  function foot(ctx, k, p, w, col) {
    const dx = p.x - k.x, dy = p.y - k.y, L = Math.hypot(dx, dy) || 1;
    // foot points forward perpendicular to shin
    const fx = -dy / L, fy = dx / L;
    const sg = (fx * (p.x - k.x) > 0 ? 1 : 1);
    void sg;
    seg(ctx, p, { x: p.x + (dy / L < 0 ? -1 : 1) * 0, y: p.y }, w, col.b);
    void fx; void fy;
  }

  // Kestrel's blade
  function drawBlade(ctx, f, J, pal) {
    const drawn = f.state === 'attack' || f.state === 'special' || f.state === 'super' || f.state === 'finisher' || f.state === 'victory';
    ctx.lineCap = 'round';
    if (drawn) {
      const dx = J.hdF.x - J.elF.x, dy = J.hdF.y - J.elF.y, L = Math.hypot(dx, dy) || 1;
      const tip = { x: J.hdF.x + dx / L * 78 * J.s, y: J.hdF.y + dy / L * 78 * J.s };
      seg(ctx, J.hdF, tip, 5, '#20242c');
      seg(ctx, J.hdF, tip, 3, '#e8eef8');
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= 0.5; seg(ctx, J.hdF, tip, 7, pal.glow.b); ctx.globalAlpha /= 0.5;
      ctx.globalCompositeOperation = 'source-over';
      seg(ctx, { x: J.hdF.x - dx / L * 10, y: J.hdF.y - dy / L * 10 }, J.hdF, 5, pal.gear.d);
    } else {
      const a = { x: J.hpB.x - J.fs * 18 * J.s, y: J.hip.y - 2 }, b = { x: J.hpB.x + J.fs * 46 * J.s, y: J.hip.y - 26 * J.s };
      seg(ctx, a, b, 6, pal.gear.o); seg(ctx, a, b, 4, pal.gear.b);
    }
  }

  function drawFighter(ctx, f, opts) {
    if (f.hidden) return;
    opts = opts || {};
    const def = f.def;
    let pal = f.pal;
    if (f.tint && f.tintAmt > 0) pal = makePal(def.colors, f.tint, f.tintAmt);
    if (f.flash > 0) pal = makePal(def.colors, '#ffffff', Math.min(0.75, f.flash / 6));
    const J = f.J || solve(f);
    const rim = opts.rim || null;
    ctx.save();
    ctx.globalAlpha = (f.alpha == null ? 1 : f.alpha) * (opts.alpha == null ? 1 : opts.alpha);
    if (f.clipGround) { ctx.beginPath(); ctx.rect(f.x - 400, -2000, 800, 2000); ctx.clip(); }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const s = J.s, b = def.build;
    const armC = def.bareArms ? pal.skin : pal.cloth;
    const legC = pal.pants;
    if (!opts.noCloth) drawCloth(ctx, f, pal, J);
    // back limbs
    limb(ctx, J.shB, J.elB, 12 * s * b, armC, null, true);
    limb(ctx, J.elB, J.hdB, 10.5 * s * b, def.bareArms ? pal.skin : pal.gear, null, true);
    hand(ctx, J.hdB, 7 * s * b, pal.gear);
    limb(ctx, J.hpB, J.knB, 15 * s * b, legC, null, true);
    limb(ctx, J.knB, J.ftB, 12 * s * b, pal.gear, null, true);
    seg(ctx, J.ftB, { x: J.ftB.x + J.fs * 13 * s, y: J.ftB.y + 1 }, 8 * s, pal.gear.o);
    // torso + head
    drawTorso(ctx, f, pal, J, rim);
    // front leg
    limb(ctx, J.hpF, J.knF, 15.5 * s * b, legC, rim);
    limb(ctx, J.knF, J.ftF, 12.5 * s * b, pal.gear, rim);
    seg(ctx, J.ftF, { x: J.ftF.x + J.fs * 14 * s, y: J.ftF.y + 1 }, 8.5 * s, pal.gear.d);
    drawHead(ctx, f, pal, J);
    // front arm
    limb(ctx, J.shF, J.elF, 12.5 * s * b, armC, rim);
    limb(ctx, J.elF, J.hdF, 11 * s * b, def.bareArms ? pal.skin : pal.gear, rim);
    // wrist wrap / glove
    const wx = J.elF.x + (J.hdF.x - J.elF.x) * 0.7, wy = J.elF.y + (J.hdF.y - J.elF.y) * 0.7;
    seg(ctx, { x: wx, y: wy }, J.hdF, 11.5 * s * b, pal.gear.b);
    hand(ctx, J.hdF, 7.5 * s * b, pal.gear);
    if (def.id === 'kestrel' || def.id === 'shadow_kestrel') drawBlade(ctx, f, J, pal);
    // elemental hand glow while using specials
    if (f.handGlow > 0) {
      ctx.globalCompositeOperation = 'lighter';
      glow(ctx, J.hdF.x, J.hdF.y, 30 * s * f.handGlow, pal.glow.b, 0.8);
      glow(ctx, J.hdB.x, J.hdB.y, 22 * s * f.handGlow, pal.glow.b, 0.5);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.restore();
    void foot;
  }

  // segments for finisher debris / particle dissolves
  function segments(f) {
    const J = f.J || solve(f);
    const pal = f.tint ? makePal(f.def.colors, f.tint, f.tintAmt || 0) : f.pal;
    const s = J.s, b = f.def.build;
    const armC = f.def.bareArms ? pal.skin : pal.cloth;
    return [
      { a: J.shB, b: J.elB, w: 12 * s * b, c: armC.d },
      { a: J.elB, b: J.hdB, w: 10 * s * b, c: pal.gear.d },
      { a: J.hpB, b: J.knB, w: 15 * s * b, c: pal.pants.d },
      { a: J.knB, b: J.ftB, w: 12 * s * b, c: pal.gear.d },
      { a: J.hip, b: { x: (J.hip.x + J.sh.x) / 2, y: (J.hip.y + J.sh.y) / 2 }, w: 28 * s * b, c: pal.cloth.b },
      { a: { x: (J.hip.x + J.sh.x) / 2, y: (J.hip.y + J.sh.y) / 2 }, b: J.neck, w: 34 * s * b, c: pal.cloth.l },
      { a: J.hpF, b: J.knF, w: 15 * s * b, c: pal.pants.b },
      { a: J.knF, b: J.ftF, w: 12 * s * b, c: pal.gear.b },
      { a: { x: J.head.x - 6 * s, y: J.head.y }, b: { x: J.head.x + 6 * s, y: J.head.y }, w: 26 * s, c: f.def.head === 'hood' || f.def.head === 'skull' || f.def.head === 'king' ? pal.cloth.d : pal.skin.b, head: true },
      { a: J.shF, b: J.elF, w: 12 * s * b, c: armC.b },
      { a: J.elF, b: J.hdF, w: 11 * s * b, c: pal.gear.b },
    ];
  }

  // Draw a fighter in a static pose (portraits, select screen)
  function drawStatic(ctx, def, x, y, scale, poseName, facing, age) {
    const f = {
      def, x: 0, y: 0, facing: facing || 1, rp: (P[poseName] || P.idle).slice(), pal: def._pal || (def._pal = makePal(def.colors)),
      age: age || 0, state: 'idle', handGlow: 0,
    };
    if (poseName === 'idle' && age) {
      const br = Math.sin(age * 0.06) * 1.6;
      f.rp[1] += br; f.rp[5] += br * 0.5; f.rp[7] += br * 0.5;
    }
    f.J = solve(f);
    updateCloth(f, f.J);
    for (let i = 0; i < 20; i++) updateCloth(f, f.J);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    drawFighter(ctx, f);
    ctx.restore();
    return f;
  }

  EC.render = { P, lerpPose, solve, makePal, drawFighter, updateCloth, segments, drawStatic, glow, seg, circle, limb };
})();
