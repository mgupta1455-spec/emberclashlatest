/* EMBERCLASH - cinematic finishing moves ("Annihilations") */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});
  const U = EC.U;
  const FX = () => EC.fx;
  const A = (n) => EC.audio.play(n);

  function chest(f) { return f.J ? { x: (f.J.neck.x + f.J.hip.x) / 2, y: (f.J.neck.y + f.J.hip.y) / 2 } : { x: f.x, y: -110 }; }
  function bolt(ctx, x0, y0, x1, y1, col, w) {
    ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x0, y0);
    const n = 10;
    for (let i = 1; i < n; i++) { const k = i / n; ctx.lineTo(x0 + (x1 - x0) * k + U.rand(-26, 26), y0 + (y1 - y0) * k); }
    ctx.lineTo(x1, y1); ctx.stroke();
  }

  const STYLES = {
    burn: {
      dur: 270,
      update(F, G, w, v, t) {
        if (t === 18) w.forcePose = 'castW';
        if (t === 32) { w.forcePose = 'castE'; A('fire'); FX().ring(v.x, 0, 120, '#ff7a1a', 30, 6, true); G.shake(6); }
        if (t > 32 && t < 145) {
          for (let i = 0; i < 6; i++) FX().add({ x: v.x + U.rand(-46, 46), y: U.rand(-10, 0), vx: U.rand(-0.6, 0.6), vy: U.rand(-14, -7), life: U.randi(20, 40), size: U.rand(5, 12), color: U.choice(EC.ELEM.fire), type: 'glow', add: true, g: -0.05 });
          v.tint = '#1a0a05'; v.tintAmt = U.clamp((t - 32) / 100, 0, 0.88);
          if (t % 12 === 0) { v.flash = 3; A('fire'); }
          G.shake(2); F.light = '#ff6a1a'; F.lightA = 0.25;
          v.forcePose = 'hit';
        }
        if (t === 145) {
          FX().dissolve(v, 'fire', { lift: 1.8, keep: 0.25, spread: 1.4 });
          v.hidden = true; A('boom'); G.shake(10); F.lightA = 0.5;
          for (let i = 0; i < 40; i++) FX().add({ x: v.x + U.rand(-40, 40), y: -U.rand(0, 60), vx: U.rand(-1, 1), vy: U.rand(-1, 1), life: 160, size: U.rand(3, 6), color: U.choice(['#2a2522', '#3a3330', '#151210']), type: 'sq', g: 0.12, floor: true, drag: 0.99 });
          w.forcePose = 'victory';
        }
      },
      world(ctx, F, t, w, v) {
        if (t > 32 && t < 160) {
          const a = U.clamp((t - 32) / 20, 0, 1) * U.clamp((160 - t) / 20, 0, 1);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createLinearGradient(v.x - 60, 0, v.x + 60, 0);
          g.addColorStop(0, 'rgba(255,90,20,0)'); g.addColorStop(0.5, U.rgba('#ffb000', 0.55 * a)); g.addColorStop(1, 'rgba(255,90,20,0)');
          ctx.fillStyle = g; ctx.fillRect(v.x - 60, -700, 120, 700);
          EC.render.glow(ctx, v.x, -20, 160, '#ff5a1a', 0.6 * a);
          ctx.restore();
        }
      },
    },

    void: {
      dur: 255,
      update(F, G, w, v, t) {
        if (t === 4) { A('void'); FX().burst(w.x, -100, 'void', 30, 6); w.alpha = 0; }
        if (t === 14) { w.x = U.clamp(v.x - v.facing * 150, 80, U.STAGE_W - 80); w.facing = v.x > w.x ? 1 : -1; FX().burst(w.x, -100, 'void', 30, 6); }
        if (t > 14 && t < 26) w.alpha = (t - 14) / 12;
        if (t === 26) { w.alpha = 1; w.forcePose = 'charge'; A('charge'); }
        F.r = t < 30 ? 0 : t < 85 ? U.easeOutCubic((t - 30) / 55) * 150 : t < 150 ? 150 + Math.sin(t * 0.3) * 6 : t < 168 ? 150 * (1 - U.easeInCubic((t - 150) / 18)) : 0;
        const c = chest(v);
        F.cx = v.x; F.cy = c.y;
        if (t > 85 && t < 150) {
          const k = (t - 85) / 65;
          v.scaleMul = 1 - k * 0.92; v.rot = k * 9; v.alpha = 1 - k * 0.3;
          v.forcePose = 'tumble'; v.y = k * 80;
          if (t % 2 === 0) { const a = Math.random() * 6.28; FX().add({ x: F.cx + Math.cos(a) * 160, y: F.cy + Math.sin(a) * 160, vx: -Math.cos(a) * 7, vy: -Math.sin(a) * 7, life: 22, size: 4, color: U.choice(EC.ELEM.void), type: 'glow', add: true, drag: 1 }); }
          G.shake(2);
        }
        if (t === 150) A('void');
        if (t === 168) { v.hidden = true; A('boom'); G.flash(0.9, '#e9d5ff'); G.shake(14); FX().ring(F.cx, F.cy, 300, '#c77dff', 30, 8); FX().burst(F.cx, F.cy, 'void', 70, 14); w.forcePose = 'victory'; }
      },
      world(ctx, F) {
        if (!F.r) return;
        ctx.save();
        const g = ctx.createRadialGradient(F.cx, F.cy, F.r * 0.2, F.cx, F.cy, F.r);
        g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(0.8, 'rgba(20,5,40,0.85)'); g.addColorStop(1, 'rgba(160,80,255,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(F.cx, F.cy, F.r, 0, 6.28); ctx.fill();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) {
          ctx.strokeStyle = U.rgba(i % 2 ? '#c77dff' : '#7b2cff', 0.6); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(F.cx, F.cy, F.r * (1 + i * 0.08), F.r * 0.3, F.t * 0.05 + i, 0, 6.28); ctx.stroke();
        }
        ctx.restore();
      },
    },

    tectonic: {
      dur: 255,
      update(F, G, w, v, t) {
        if (t === 10) w.forcePose = 'slamA';
        if (t === 26) { w.forcePose = 'slamD'; G.shake(16); A('stone'); FX().dust(w.x, 0, 20, '#8a7a6a'); F.crack = 0; }
        if (t > 26 && t < 50) F.crack = (t - 26) / 24;
        if (t === 50) { A('stone'); G.shake(18); F.spikes = 0.01; FX().burst(v.x, -10, 'stone', 40, 12, { dir: -Math.PI / 2, spread: 0.8 }); }
        if (F.spikes && t < 200) F.spikes = Math.min(1, F.spikes + 0.12);
        if (t >= 200) F.spikes = Math.max(0, F.spikes - 0.05);
        if (t > 50 && t < 100) {
          const k = (t - 50) / 50;
          v.y = Math.sin(Math.min(1, k * 1.2) * Math.PI * 0.5) * 170; v.forcePose = 'tumble'; v.rot = k * 1.6 * -v.facing;
          v.tint = '#8a8278'; v.tintAmt = Math.min(0.9, k * 1.3);
        }
        if (t === 100) {
          FX().shatter(v, 'stone', { color: '#8a8278', power: 10, split: 3 });
          FX().dust(v.x, -v.y, 20, '#9a8a7a');
          v.hidden = true; A('shatter'); A('stone'); G.shake(16); w.forcePose = 'victory';
        }
      },
      world(ctx, F, t, w, v) {
        if (F.crack != null && F.crack > 0) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = U.rgba('#ff8a2a', 0.9); ctx.lineWidth = 3;
          const r = U.seeded(7);
          ctx.beginPath(); ctx.moveTo(w.x, 0);
          const ex = w.x + (v.x - w.x) * F.crack;
          for (let i = 1; i <= 12; i++) { const x = w.x + (ex - w.x) * i / 12; ctx.lineTo(x, (r() - 0.5) * 14); }
          ctx.stroke();
          EC.render.glow(ctx, ex, 0, 50, '#ff8a2a', 0.5);
          ctx.restore();
        }
        if (F.spikes) {
          const r = U.seeded(11);
          for (let i = 0; i < 6; i++) {
            const x = v.x + (i - 2.5) * 26 + (r() - 0.5) * 12, h = (130 + r() * 110) * F.spikes, ww = 16 + r() * 10;
            const g = ctx.createLinearGradient(x - ww, 0, x + ww, 0);
            g.addColorStop(0, '#3a2e24'); g.addColorStop(0.4, '#8a7460'); g.addColorStop(1, '#2a211a');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.moveTo(x - ww, 6); ctx.lineTo(x + (r() - 0.5) * 20, -h); ctx.lineTo(x + ww, 6); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = 'rgba(255,140,60,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
          }
        }
      },
    },

    freeze: {
      dur: 245,
      update(F, G, w, v, t) {
        if (t === 10) w.forcePose = 'castW';
        if (t === 22) { w.forcePose = 'castE'; A('ice'); }
        if (t > 22 && t < 60) {
          v.tint = '#cdeeff'; v.tintAmt = Math.min(0.85, (t - 22) / 30);
          for (let i = 0; i < 3; i++) { const c = chest(v); FX().add({ x: c.x + U.rand(-50, 50), y: c.y + U.rand(-90, 90), vx: 0, vy: 0, life: 30, size: U.rand(4, 9), color: U.choice(EC.ELEM.ice), type: 'shard', rot: Math.random() * 3, vr: 0.05, add: true }); }
          if (t % 6 === 0) A('ice');
        }
        if (t === 60) { v.lockPose = true; F.statue = true; A('ice'); }
        if (t > 60 && t < 118) F.shine = (t - 60) / 58;
        if (t === 112) { w.forcePose = 'kickW'; }
        if (t > 112 && t < 124) { w.x += (v.x - v.facing * 0 - w.x - (v.x > w.x ? 90 : -90)) * 0.3; }
        if (t === 124) {
          w.forcePose = 'kickE'; G.shake(16); A('shatter'); A('kick');
          FX().shatter(v, 'ice', { color: 'rgba(200,240,255,0.85)', power: 9, split: 3, vx: w.facing * 4 });
          FX().burst(chest(v).x, chest(v).y, 'ice', 60, 12);
          v.hidden = true; F.statue = false;
        }
        if (t === 150) w.forcePose = 'victory';
      },
      world(ctx, F, t, w, v) {
        if (t > 22 && t < 62 && w.J && v.J) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const c = chest(v);
          ctx.strokeStyle = U.rgba('#bfeaff', 0.8); ctx.lineWidth = 10 + Math.sin(t) * 3;
          ctx.beginPath(); ctx.moveTo(w.J.hdF.x, w.J.hdF.y); ctx.lineTo(c.x, c.y); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
          ctx.restore();
        }
        if (F.statue && v.J) {
          // ice block around the statue
          const c = chest(v);
          ctx.save();
          ctx.fillStyle = 'rgba(180,230,255,0.22)'; ctx.strokeStyle = 'rgba(230,250,255,0.7)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(c.x - 70, 0); ctx.lineTo(c.x - 80, -170); ctx.lineTo(c.x - 30, -240); ctx.lineTo(c.x + 50, -230); ctx.lineTo(c.x + 80, -150); ctx.lineTo(c.x + 70, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
          if (F.shine) {
            ctx.clip();
            ctx.globalCompositeOperation = 'lighter';
            const sx = c.x - 120 + F.shine * 240;
            const g = ctx.createLinearGradient(sx - 30, 0, sx + 30, 0);
            g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g; ctx.fillRect(sx - 30, -260, 60, 260);
          }
          ctx.restore();
        }
      },
    },

    skyfall: {
      dur: 250,
      update(F, G, w, v, t) {
        if (t === 8) { w.forcePose = 'victory'; A('charge'); }
        F.clouds = Math.min(1, t / 40);
        F.bolts = F.bolts || [];
        if ([44, 64, 80, 94, 106].includes(t)) {
          F.bolts.push({ x: v.x + U.rand(-30, 30), life: 10 });
          A('lightning'); G.flash(0.35, '#e6f4ff'); G.shake(10);
          v.flash = 5; v.tint = '#05070c'; v.tintAmt = Math.min(0.9, (v.tintAmt || 0) + 0.2);
          v.forcePose = U.choice(['hit', 'hitLow', 'dizzy']);
          const c = chest(v); FX().burst(c.x, c.y, 'lightning', 30, 10);
        }
        if (t === 132) {
          F.bolts.push({ x: v.x, life: 18, big: true });
          A('lightning'); A('boom'); G.flash(0.7, '#ffffff'); G.shake(18);
          FX().dissolve(v, 'lightning', { spread: 4, lift: 1.5, keep: 0.4, vx: w.facing * 2 });
          v.hidden = true;
        }
        F.bolts.forEach((b) => b.life--);
        F.bolts = F.bolts.filter((b) => b.life > 0);
      },
      world(ctx, F) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        (F.bolts || []).forEach((b) => {
          bolt(ctx, b.x + U.rand(-80, 80), -900, b.x, -20, U.rgba('#9fdcff', 0.7), b.big ? 18 : 9);
          bolt(ctx, b.x + U.rand(-40, 40), -900, b.x, -20, '#ffffff', b.big ? 6 : 3);
          EC.render.glow(ctx, b.x, -20, b.big ? 260 : 140, '#9fdcff', 0.8);
        });
        ctx.restore();
      },
      screen(ctx, F) {
        if (!F.clouds) return;
        const g = ctx.createLinearGradient(0, 0, 0, 380);
        g.addColorStop(0, U.rgba('#05070c', 0.85 * F.clouds)); g.addColorStop(1, 'rgba(5,7,12,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, U.W, 380);
      },
    },

    ossuary: {
      dur: 260,
      update(F, G, w, v, t) {
        if (t === 8) { w.forcePose = 'charge'; A('drain'); }
        F.glowR = Math.min(1, t / 30);
        F.arms = t < 30 ? 0 : t < 80 ? (t - 30) / 50 : 1;
        if (t > 40) v.forcePose = 'hit';
        if (t === 60) A('bone');
        if (t > 90 && t < 175) {
          v.clipGround = true;
          v.sink = (t - 90) * 3.2;
          F.sink = v.sink;
          if (t % 3 === 0) FX().add({ x: v.x + U.rand(-60, 60), y: -U.rand(0, 20), vx: 0, vy: U.rand(-6, -3), life: 30, size: U.rand(6, 12), color: U.choice(EC.ELEM.bone), type: 'glow', add: true, g: -0.05 });
          if (t % 20 === 0) A('bone');
          G.shake(2);
        }
        if (t === 175) {
          v.hidden = true; A('boom'); G.shake(10);
          for (let i = 0; i < 6; i++) FX().add({ x: v.x + U.rand(-40, 40), y: -10, vx: U.rand(-2, 2), vy: U.rand(-9, -5), life: 60, size: 12, color: '#e8f5d8', type: 'glow', add: true, g: 0.05 });
          FX().ring(v.x, 0, 180, '#5dff8a', 26, 5, true);
          w.forcePose = 'victory';
        }
      },
      world(ctx, F, t, w, v) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.save(); ctx.translate(v.x, 0); ctx.scale(1, 0.22);
        EC.render.glow(ctx, 0, 0, 220 * (F.glowR || 0), '#2aff6a', 0.6);
        ctx.restore();
        ctx.globalCompositeOperation = 'source-over';
        if (F.arms) {
          const sink = F.sink || 0;
          for (let i = 0; i < 4; i++) {
            const bx = v.x + (i - 1.5) * 34, h = (110 + (i % 2) * 40) * F.arms;
            const sway = Math.sin(t * 0.1 + i) * 8;
            const top = { x: bx + sway + (v.x - bx) * 0.4, y: -h + sink };
            const mid = { x: bx + sway * 0.5, y: -h * 0.5 + sink * 0.5 };
            ctx.strokeStyle = '#d9d2bf'; ctx.lineWidth = 7; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(bx, 4); ctx.lineTo(mid.x, Math.min(0, mid.y)); ctx.lineTo(top.x, Math.min(0, top.y)); ctx.stroke();
            ctx.strokeStyle = '#8a846f'; ctx.lineWidth = 2; ctx.stroke();
            if (top.y < 0) {
              ctx.strokeStyle = '#d9d2bf'; ctx.lineWidth = 3;
              for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(top.x + k * 6, top.y - 16 + Math.abs(k) * 3); ctx.stroke(); }
            }
          }
        }
        ctx.restore();
      },
    },

    cuts: {
      dur: 250,
      update(F, G, w, v, t) {
        if (t === 6) w.forcePose = 'castW';
        if (t === 18) { F.sx = w.x; A('blade'); w.forcePose = 'dash'; }
        if (t >= 18 && t < 26) {
          const tx = U.clamp(v.x + (v.x > F.sx ? 220 : -220), 80, U.STAGE_W - 80);
          w.x += (tx - w.x) * 0.5; F.ex = w.x;
          G.flash(0.25, '#ffffff');
        }
        if (t === 26) { w.facing = v.x > w.x ? -1 : 1; w.facing *= -1; w.forcePose = 'idle'; v.flash = 6; G.shake(8); A('blade'); }
        if (t === 40) w.facing = v.x > w.x ? 1 : -1;
        F.cuts = F.cuts || [];
        if ([50, 58, 66, 74, 82].includes(t)) {
          const c = chest(v);
          const a = U.rand(-0.9, 0.9);
          F.cuts.push({ x: c.x + U.rand(-20, 20), y: c.y + U.rand(-60, 60), a, life: 200 });
          A('blade');
        }
        if (t === 100) {
          FX().shatter(v, 'solid', { edge: '#ff4d6a', power: 4, split: 3 });
          FX().burst(chest(v).x, chest(v).y, 'blade', 40, 8, { g: 0.05 });
          for (let i = 0; i < 40; i++) FX().add({ x: v.x + U.rand(-60, 60), y: -U.rand(20, 200), vx: U.rand(-2, 2), vy: U.rand(-2, 0), life: 120, size: U.rand(3, 6), color: '#ffb3c8', type: 'shard', rot: Math.random() * 3, vr: 0.1, g: 0.02, drag: 0.99 });
          v.hidden = true; A('blade'); A('kick'); G.shake(10); F.cuts = [];
          w.forcePose = 'victory';
        }
      },
      world(ctx, F, t) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        if (t >= 18 && t < 40 && F.sx != null) {
          const a = 1 - (t - 18) / 22;
          ctx.strokeStyle = U.rgba('#ffffff', a); ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(F.sx, -110); ctx.lineTo(F.ex, -110); ctx.stroke();
          ctx.strokeStyle = U.rgba('#ff4d6a', a * 0.6); ctx.lineWidth = 18; ctx.stroke();
        }
        (F.cuts || []).forEach((c) => {
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(c.x - Math.cos(c.a) * 70, c.y - Math.sin(c.a) * 70); ctx.lineTo(c.x + Math.cos(c.a) * 70, c.y + Math.sin(c.a) * 70); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,77,106,.5)'; ctx.lineWidth = 10; ctx.stroke();
        });
        ctx.restore();
      },
    },

    abyss: {
      dur: 265,
      update(F, G, w, v, t) {
        if (t === 8) { w.forcePose = 'charge'; A('water'); }
        const c = chest(v);
        F.cx = c.x;
        F.r = t < 20 ? 0 : t < 60 ? U.easeOutBack((t - 20) / 40) * 120 : t < 140 ? 120 + Math.sin(t * 0.2) * 6 : t < 165 ? 120 - (t - 140) * 2.2 : 0;
        if (t > 60 && t < 165) {
          v.y = Math.min(260, (t - 60) * 2.6); v.forcePose = 'tumble'; v.rot = Math.sin(t * 0.05) * 0.8;
          if (t % 4 === 0) FX().add({ x: c.x + U.rand(-80, 80), y: c.y + U.rand(-80, 80), vx: 0, vy: -1.5, life: 30, size: U.rand(3, 8), color: '#bffcf5', type: 'bubble' });
          if (t % 25 === 0) A('water');
        }
        if (t > 140 && t < 165) v.scaleMul = 1 - (t - 140) / 25 * 0.45;
        F.cy = c.y;
        if (t === 165) {
          FX().dissolve(v, 'water', { spread: 5, lift: 2, keep: 0.3, g: 0.25, add: false });
          for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, sp = U.rand(4, 12); FX().add({ x: F.cx, y: F.cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 3, life: 60, size: U.rand(3, 6), color: U.choice(EC.ELEM.water), type: 'glow', add: true, g: 0.3, floor: true }); }
          FX().ring(F.cx, F.cy, 220, '#7ff5e8', 24, 6);
          v.hidden = true; A('boom'); A('water'); G.shake(14); G.flash(0.5, '#bffcf5');
          w.forcePose = 'victory';
        }
      },
      world(ctx, F, t, w, v) {
        // vortex on the floor
        if (t > 8 && t < 170) {
          ctx.save(); ctx.translate(v.x, 0); ctx.scale(1, 0.25); ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 5; i++) { ctx.strokeStyle = U.rgba('#2ad6c8', 0.4); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, 40 + i * 30, t * 0.1 + i, t * 0.1 + i + 4); ctx.stroke(); }
          ctx.restore();
        }
        if (F.r > 0) {
          ctx.save();
          const g = ctx.createRadialGradient(F.cx - F.r * 0.3, F.cy - F.r * 0.3, F.r * 0.1, F.cx, F.cy, F.r);
          g.addColorStop(0, 'rgba(255,255,255,0.25)'); g.addColorStop(0.7, 'rgba(60,220,210,0.18)'); g.addColorStop(1, 'rgba(120,255,240,0.55)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(F.cx, F.cy, F.r * (1 + Math.sin(t * 0.3) * 0.04), F.r * (1 - Math.sin(t * 0.3) * 0.04), 0, 0, 6.28); ctx.fill();
          ctx.strokeStyle = 'rgba(220,255,250,.8)'; ctx.lineWidth = 2; ctx.stroke();
          ctx.restore();
        }
      },
    },

    hollow: {
      dur: 245,
      update(F, G, w, v, t) {
        if (t === 8) { w.forcePose = 'charge'; A('void'); }
        if (t > 30 && t < 140) {
          v.forcePose = 'dizzy';
          v.tint = '#6a6670'; v.tintAmt = Math.min(0.9, (t - 30) / 90);
          if (v.J && w.J) {
            const c = chest(v);
            for (let i = 0; i < 2; i++) FX().add({ x: c.x + U.rand(-20, 20), y: c.y + U.rand(-40, 40), vx: (w.J.head.x - c.x) / 24 + U.rand(-1.5, 1.5), vy: (w.J.head.y - 30 - c.y) / 24 + U.rand(-2, 2), life: 24, size: U.rand(3, 7), color: U.choice(EC.ELEM.hollow), type: 'glow', add: true, drag: 1 });
          }
          if (t % 30 === 0) A('drain');
          G.shake(1.5);
        }
        if (t === 140) {
          FX().dissolve(v, 'hollow', { spread: 1.5, lift: 0.4, keep: 0.6, g: 0.06, type: 'sq', add: false });
          v.hidden = true; A('boom'); G.flash(0.6, '#ff3355'); G.shake(12);
          w.forcePose = 'victory';
        }
      },
      world() { },
    },
  };

  const KILL = { burn: 145, void: 168, tectonic: 100, freeze: 124, skyfall: 132, ossuary: 175, cuts: 100, abyss: 165, hollow: 140 };
  const BLOODY = { tectonic: 1, cuts: 1, ossuary: 1, abyss: 1 };
  const VOICES = {
    burn: { 34: 'scream', 90: 'ko' }, void: { 30: 'pain', 88: 'scream' }, tectonic: { 28: 'pain', 52: 'scream' }, freeze: { 26: 'scream', 70: 'cry' },
    skyfall: { 44: 'scream', 80: 'scream', 120: 'ko' }, ossuary: { 42: 'scream', 110: 'cry' }, cuts: { 27: 'pain', 60: 'cry' },
    abyss: { 30: 'pain', 64: 'scream', 120: 'cry' }, hollow: { 40: 'cry', 100: 'ko' },
  };

  EC.finishers = {
    STYLES,
    start(G, w, v) {
      const style = STYLES[w.def.fin.style] ? w.def.fin.style : 'burn';
      const F = { style, t: 0, w, v, dur: STYLES[style].dur, light: null, lightA: 0 };
      w.setState('finisher'); v.setState('victim');
      w.forcePose = 'idle'; v.forcePose = 'dizzy';
      w.vx = 0; v.vx = 0; w.sp = null; v.sp = null;
      w.y = 0;
      // bring the winner to a good distance
      const dist = Math.abs(w.x - v.x);
      if (dist > 280 || dist < 110) {
        FX().burst(w.x, -100, w.def.element, 20, 5);
        w.x = U.clamp(v.x + (w.x < v.x ? -170 : 170), 80, U.STAGE_W - 80);
        if (Math.abs(w.x - v.x) < 100) w.x = U.clamp(v.x + (w.x < v.x ? 170 : -170), 80, U.STAGE_W - 80);
        FX().burst(w.x, -100, w.def.element, 20, 5);
      }
      w.facing = v.x > w.x ? 1 : -1; v.facing = -w.facing;
      G.projectiles.length = 0;
      EC.audio.duck(0.25, 6);
      return F;
    },
    update(F, G) {
      F.t++;
      const S = STYLES[F.style];
      S.update(F, G, F.w, F.v, F.t);
      // victim screams / cries, crowd reactions, blood
      const vo = VOICES[F.style] || {};
      if (vo[F.t]) EC.audio.voice(vo[F.t], F.v, true);
      if (F.t === F.dur - 120 - (KILL[F.style] ? 0 : 0) && false) EC.audio.crowd('gasp');
      const kt = KILL[F.style];
      if (F.t === kt) {
        EC.audio.crowd('gasp');
        setTimeout(() => EC.audio.crowd('cheer'), 700);
        const kind = F.v.def.blood || 'red';
        if (BLOODY[F.style] && kind !== 'dust') {
          const c = chest(F.v);
          EC.fx.blood(c.x, c.y, 1, 45, kind, 1.6); EC.fx.blood(c.x, c.y, -1, 45, kind, 1.6);
          EC.fx.blood(c.x, c.y - 40, 1, 20, kind, 2); EC.audio.play('splat', true);
        }
      }
      if (kt && F.t === kt + 45) EC.audio.voice(Math.random() < 0.6 ? 'laugh' : 'smirk', F.w, true);
      if (F.style === 'ossuary' && F.t > 95 && F.t < 170 && F.t % 9 === 0 && F.v.def.blood !== 'dust') EC.fx.blood(F.v.x + U.rand(-30, 30), -10, U.chance(0.5) ? 1 : -1, 6, F.v.def.blood || 'red', 1);
      if (F.style === 'cuts' && F.t > 50 && F.t < 100 && F.t % 8 === 2 && F.v.def.blood !== 'dust') { const c = chest(F.v); EC.fx.blood(c.x, c.y + U.rand(-50, 50), U.chance(0.5) ? 1 : -1, 6, F.v.def.blood || 'red', 0.8); }
      if (F.v.lockPose) F.v.forcePose = null;
      if (F.lightA > 0) F.lightA *= 0.985;
      return F.t >= F.dur;
    },
    world(ctx, F) { const S = STYLES[F.style]; if (S.world) S.world(ctx, F, F.t, F.w, F.v); },
    screen(ctx, F) { const S = STYLES[F.style]; if (S.screen) S.screen(ctx, F, F.t); },
  };
})();
