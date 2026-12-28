/* EMBERCLASH - particles, debris, impact effects */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});
  const U = EC.U;

  const ELEM = {
    fire: ['#fff3b0', '#ffb000', '#ff5a1a', '#b3200a'],
    void: ['#f3e1ff', '#c77dff', '#7b2cff', '#2a0a55'],
    ice: ['#ffffff', '#d8f6ff', '#7fdcff', '#2c8ac0'],
    lightning: ['#ffffff', '#fff7b0', '#9fdcff', '#4a7aff'],
    bone: ['#f5ffe9', '#b8ffcc', '#5dff8a', '#1f7a3a'],
    blade: ['#ffffff', '#ffd0d8', '#ff4d6a', '#8a0f22'],
    water: ['#e0fffb', '#7ff5e8', '#2ad6c8', '#0a6a7a'],
    stone: ['#ffe0b0', '#ffb066', '#9a7a5a', '#4a3a2a'],
    hollow: ['#ffe3e8', '#ff5a6e', '#a0102a', '#2a0008'],
    hit: ['#ffffff', '#fff2c0', '#ffc04a', '#ff6a2a'],
    block: ['#ffffff', '#d8ecff', '#7fb8ff', '#3a6aff'],
  };
  EC.ELEM = ELEM;

  const parts = [];
  const debris = [];
  const rings = [];
  const MAX = 900;

  function add(p) {
    if (parts.length >= MAX) parts.shift();
    p.life = p.life || 30; p.max = p.life;
    p.vx = p.vx || 0; p.vy = p.vy || 0; p.g = p.g || 0; p.drag = p.drag == null ? 0.98 : p.drag;
    p.size = p.size || 4; p.rot = p.rot || 0; p.vr = p.vr || 0;
    parts.push(p);
    return p;
  }

  const FX = {
    parts, debris, rings, ELEM, stains: [], onStain: null,
    clear() { parts.length = 0; debris.length = 0; rings.length = 0; FX.stains.length = 0; if (FX.onClear) FX.onClear(); },
    add,
    burst(x, y, elem, n, power, opts) {
      const cols = ELEM[elem] || ELEM.hit;
      opts = opts || {};
      for (let i = 0; i < n; i++) {
        const a = opts.dir != null ? opts.dir + U.rand(-opts.spread || -0.8, opts.spread || 0.8) : U.rand(0, Math.PI * 2);
        const sp = U.rand(0.3, 1) * (power || 6);
        add({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: U.randi(14, 32) * (opts.lifeMul || 1),
          size: U.rand(2, 5) * (opts.sizeMul || 1), color: U.choice(cols), type: opts.type || 'spark', g: opts.g == null ? 0.15 : opts.g, add: true, drag: 0.93,
        });
      }
    },
    hitSpark(x, y, dir, heavy, elem) {
      const cols = ELEM[elem] || ELEM.hit;
      const n = heavy ? 26 : 14;
      for (let i = 0; i < n; i++) {
        const a = (dir > 0 ? 0 : Math.PI) + U.rand(-1.1, 1.1);
        const sp = U.rand(4, heavy ? 15 : 10);
        add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: U.randi(8, 18), size: U.rand(1.5, 3.2), color: U.choice(cols), type: 'line', g: 0.2, add: true, drag: 0.88 });
      }
      add({ x, y, life: heavy ? 10 : 7, size: heavy ? 70 : 44, color: cols[1], type: 'flash', add: true });
      FX.ring(x, y, heavy ? 80 : 50, cols[2], heavy ? 14 : 10, 3);
    },
    blockSpark(x, y, dir) {
      const cols = ELEM.block;
      for (let i = 0; i < 12; i++) {
        const a = (dir > 0 ? Math.PI : 0) + U.rand(-1.3, 1.3);
        const sp = U.rand(3, 8);
        add({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: U.randi(8, 14), size: 2, color: U.choice(cols), type: 'line', g: 0.1, add: true, drag: 0.85 });
      }
      add({ x, y, life: 8, size: 36, color: '#9fd0ff', type: 'flash', add: true });
      FX.ring(x, y, 40, '#7fb8ff', 8, 2);
    },
    // blood / body-fluid spray. kind: red | ecto | ichor | dust
    blood(x, y, dir, n, kind, power) {
      if (EC.game && EC.game.settings.blood === false && kind !== 'dust') kind = 'spark';
      kind = kind || 'red';
      const PAL = {
        red: ['#8a0010', '#b0001a', '#6a000c', '#c3102a', '#4a0008'],
        ecto: ['#3dff7a', '#1fbf55', '#7dffa4', '#0e7a34'],
        ichor: ['#2a0a2e', '#4a0f3a', '#16061a', '#6a1040'],
        dust: ['#9a8a7a', '#7a6a5a', '#c0b0a0', '#5a4a3a'],
        spark: ['#ffffff', '#ffd27a', '#ffb000'],
      };
      const cols = PAL[kind] || PAL.red;
      const p = power || 1;
      for (let i = 0; i < n; i++) {
        const a = (dir > 0 ? 0 : Math.PI) + U.rand(-0.9, 0.5) * (dir > 0 ? 1 : -1) - 0.35 * (dir > 0 ? 1 : -1) * 0;
        const sp = U.rand(2.5, 9) * p;
        add({
          x: x + U.rand(-4, 4), y: y + U.rand(-4, 4), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - U.rand(2, 6) * p,
          life: U.randi(40, 80), size: U.rand(2, 5.5) * (kind === 'dust' ? 1.4 : 1), color: U.choice(cols),
          type: kind === 'dust' ? 'smoke' : kind === 'spark' ? 'line' : 'blood', g: kind === 'dust' ? 0.02 : 0.42, drag: 0.985,
          bleed: kind === 'red' || kind === 'ichor' || kind === 'ecto' ? kind : null, add: kind === 'ecto' || kind === 'spark',
        });
      }
      if (kind === 'red' || kind === 'ichor') {
        for (let i = 0; i < Math.ceil(n / 4); i++) add({ x, y, vx: dir * U.rand(0.5, 2.5), vy: U.rand(-1.5, 0.5), life: U.randi(18, 30), size: U.rand(8, 16), color: cols[0], type: 'smoke', g: 0.02, drag: 0.94, alpha: 0.7 });
      }
    },
    ring(x, y, r, color, life, w, flat) { rings.push({ x, y, r, color, life, max: life, w: w || 3, flat: !!flat }); },
    dust(x, y, n, col) {
      for (let i = 0; i < n; i++) add({ x: x + U.rand(-20, 20), y: y - 2, vx: U.rand(-2.5, 2.5), vy: U.rand(-2, -0.2), life: U.randi(20, 40), size: U.rand(6, 14), color: col || '#9a8a7a', type: 'smoke', g: -0.01, drag: 0.95 });
    },
    trail(x, y, elem, size) {
      const cols = ELEM[elem] || ELEM.hit;
      add({ x: x + U.rand(-4, 4), y: y + U.rand(-4, 4), vx: U.rand(-0.6, 0.6), vy: U.rand(-1, 0.2), life: U.randi(12, 24), size: size || U.rand(4, 9), color: U.choice(cols), type: 'glow', add: true, g: -0.03 });
    },
    // turn a fighter's body into particles (dissolve)
    dissolve(f, elem, opts) {
      opts = opts || {};
      const segs = EC.render.segments(f);
      const cols = ELEM[elem] || ELEM.hit;
      segs.forEach((s) => {
        const L = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) + s.w;
        const n = Math.ceil(L / 3.5);
        for (let i = 0; i < n; i++) {
          const t = Math.random();
          const x = s.a.x + (s.b.x - s.a.x) * t + U.rand(-s.w / 2, s.w / 2);
          const y = s.a.y + (s.b.y - s.a.y) * t + U.rand(-s.w / 2, s.w / 2);
          add({
            x, y, vx: U.rand(-1, 1) * (opts.spread || 1.5) + (opts.vx || 0), vy: U.rand(-2.5, 0.5) * (opts.lift || 1) + (opts.vy || 0),
            life: U.randi(40, 90), size: U.rand(2, 4.5), color: Math.random() < (opts.keep || 0.35) ? s.c : U.choice(cols),
            type: opts.type || 'glow', add: opts.add !== false, g: opts.g == null ? -0.04 : opts.g, drag: 0.97,
          });
        }
      });
    },
    // break a fighter into physical pieces
    shatter(f, style, opts) {
      opts = opts || {};
      const segs = EC.render.segments(f);
      segs.forEach((s) => {
        const pieces = s.head ? 1 : (opts.split || 2);
        for (let k = 0; k < pieces; k++) {
          const t0 = k / pieces, t1 = (k + 1) / pieces;
          const a = { x: s.a.x + (s.b.x - s.a.x) * t0, y: s.a.y + (s.b.y - s.a.y) * t0 };
          const b = { x: s.a.x + (s.b.x - s.a.x) * t1, y: s.a.y + (s.b.y - s.a.y) * t1 };
          const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
          const ang = Math.atan2(b.y - a.y, b.x - a.x);
          const len = Math.hypot(b.x - a.x, b.y - a.y) + (s.head ? 0 : 2);
          const dx = cx - f.x, p = opts.power || 7;
          debris.push({
            x: cx, y: cy, vx: (dx * 0.06 + U.rand(-1, 1)) * p * 0.4 + (opts.vx || 0), vy: U.rand(-1.2, -0.3) * p + (opts.vy || 0),
            ang, va: U.rand(-0.3, 0.3), len, w: s.w, color: opts.color ? opts.color : s.c, edge: opts.edge || null,
            life: opts.life || 260, max: opts.life || 260, style: style || 'solid', head: s.head, alpha: opts.alpha || 1,
          });
        }
      });
    },
    update(dt) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.vx *= p.drag; p.vy *= p.drag; p.vy += p.g;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        if (p.floor && p.y > 0) { p.y = 0; p.vy *= -0.3; p.vx *= 0.7; }
        if (p.bleed && p.y > -1) {
          // droplet hit the floor: leave a stain
          if (FX.onStain) FX.onStain(p.x, p.size, p.bleed);
          else FX.stains.push({ x: p.x, r: p.size * U.rand(1.2, 2.6), kind: p.bleed, life: 900, sx: U.rand(1.4, 2.4) });
          if (FX.stains.length > 70) FX.stains.shift();
          parts.splice(i, 1);
          continue;
        }
        p.life -= dt;
        if (p.life <= 0) parts.splice(i, 1);
      }
      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i];
        d.vy += 0.45 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.ang += d.va * dt;
        if (d.y > -d.w * 0.4) {
          d.y = -d.w * 0.4; d.vy *= -0.32; d.vx *= 0.75; d.va *= 0.6;
          if (Math.abs(d.vy) < 1) d.vy = 0;
        }
        d.life -= dt;
        if (d.life <= 0) debris.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) { rings[i].life -= dt; if (rings[i].life <= 0) rings.splice(i, 1); }
    },
    drawStains(ctx) {
      const COL = { red: '#5a0008', ichor: '#1a0610', ecto: '#1f8a40' };
      FX.stains.forEach((s) => {
        ctx.fillStyle = COL[s.kind] || COL.red; ctx.globalAlpha = 0.75;
        ctx.beginPath(); ctx.ellipse(s.x, 1, s.r * s.sx, s.r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
      });
      ctx.globalAlpha = 1;
    },
    drawDebris(ctx) {
      ctx.lineCap = 'round';
      debris.forEach((d) => {
        const a = Math.min(1, d.life / 40) * d.alpha;
        ctx.save(); ctx.globalAlpha = a;
        ctx.translate(d.x, d.y); ctx.rotate(d.ang);
        if (d.head) {
          ctx.fillStyle = d.color; ctx.beginPath(); ctx.arc(0, 0, d.w / 2, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 2; ctx.stroke();
        } else if (d.style === 'ice' || d.style === 'stone') {
          ctx.fillStyle = d.color;
          ctx.beginPath(); ctx.moveTo(-d.len / 2, -d.w / 2); ctx.lineTo(d.len / 2, -d.w / 2.6); ctx.lineTo(d.len / 2 + 3, d.w / 3); ctx.lineTo(-d.len / 2 - 2, d.w / 2); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = d.style === 'ice' ? 'rgba(255,255,255,.8)' : 'rgba(0,0,0,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = d.w + 3;
          ctx.beginPath(); ctx.moveTo(-d.len / 2, 0); ctx.lineTo(d.len / 2, 0); ctx.stroke();
          ctx.strokeStyle = d.color; ctx.lineWidth = d.w;
          ctx.beginPath(); ctx.moveTo(-d.len / 2, 0); ctx.lineTo(d.len / 2, 0); ctx.stroke();
        }
        if (d.edge) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = d.edge; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(d.len / 2, -d.w / 2); ctx.lineTo(d.len / 2, d.w / 2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-d.len / 2, -d.w / 2); ctx.lineTo(-d.len / 2, d.w / 2); ctx.stroke();
        }
        ctx.restore();
      });
    },
    draw(ctx) {
      // normal particles
      for (let pass = 0; pass < 2; pass++) {
        ctx.globalCompositeOperation = pass ? 'lighter' : 'source-over';
        for (let i = 0; i < parts.length; i++) {
          const p = parts[i];
          if (!!p.add !== !!pass) continue;
          const k = p.life / p.max;
          ctx.globalAlpha = Math.min(1, k * 1.6) * (p.alpha || 1);
          switch (p.type) {
            case 'line':
              ctx.strokeStyle = p.color; ctx.lineWidth = p.size;
              ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2); ctx.stroke();
              break;
            case 'flash': {
              const r = p.size * (1.2 - k * 0.4);
              const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
              g.addColorStop(0, U.rgba('#ffffff', k)); g.addColorStop(0.3, U.rgba(p.color, k * 0.7)); g.addColorStop(1, U.rgba(p.color, 0));
              ctx.fillStyle = g; ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
              break;
            }
            case 'glow': {
              const r = p.size * (0.6 + k * 0.6);
              ctx.fillStyle = p.color;
              ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
              ctx.globalAlpha *= 0.25; ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.4, 0, Math.PI * 2); ctx.fill();
              break;
            }
            case 'smoke': {
              ctx.globalAlpha *= 0.35;
              ctx.fillStyle = p.color;
              ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - k * 0.6), 0, Math.PI * 2); ctx.fill();
              break;
            }
            case 'shard':
              ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
              ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(0, -p.size); ctx.lineTo(p.size * 0.5, 0); ctx.lineTo(0, p.size); ctx.lineTo(-p.size * 0.5, 0); ctx.closePath(); ctx.fill();
              ctx.restore();
              break;
            case 'blood': {
              ctx.globalAlpha = Math.min(1, k * 3);
              ctx.strokeStyle = p.color; ctx.lineWidth = p.size; ctx.lineCap = 'round';
              ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.9, p.y - p.vy * 0.9); ctx.stroke();
              break;
            }
            case 'bubble':
              ctx.strokeStyle = p.color; ctx.lineWidth = 1.5;
              ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.stroke();
              break;
            default:
              ctx.fillStyle = p.color;
              ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
          }
        }
      }
      ctx.globalCompositeOperation = 'lighter';
      rings.forEach((r) => {
        const k = r.life / r.max;
        ctx.globalAlpha = k;
        ctx.strokeStyle = r.color; ctx.lineWidth = r.w * (0.5 + k);
        const rad = r.r * (1.3 - k * 0.9);
        ctx.beginPath();
        if (r.flat) ctx.ellipse(r.x, r.y, rad * 1.6, rad * 0.32, 0, 0, Math.PI * 2);
        else ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    },
  };
  EC.fx = FX;
})();
