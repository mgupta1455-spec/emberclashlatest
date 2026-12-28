/* EMBERCLASH - match flow, camera, HUD and rendering */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});
  const U = EC.U;
  const W = U.W, H = U.H;
  const FONT = '"Trebuchet MS","Segoe UI",system-ui,-apple-system,sans-serif';
  const DISPLAY = 'Impact,"Arial Black","Segoe UI Black",system-ui,sans-serif';

  const defaults = { shake: true, touch: 'auto', vibrate: true, quality: 'auto', difficulty: 0.6, rounds: 2, finishers: true, blood: true, renderer: '3d' };
  const G = (EC.game = {
    scene: 'title',
    settings: Object.assign({}, defaults, U.storage.get('settings', {})),
    frame: 0,
    cam: { x: U.STAGE_W / 2, zoom: 1, lift: 0 },
    shakeA: 0, freezeF: 0, timeScale: 1, slowT: 0,
    flashA: 0, flashCol: '#ffffff',
    dim: 0, dimT: 0, letter: 0, letterT: 0,
    fighters: [], projectiles: [], hazards: [],
    stage: null, menuStage: null, showcase: [null, null],
    phase: 'none', phaseT: 0, match: null, fin: null,
    superT: 0, superBy: null,
    ann: [], combos: [{ n: 0, t: 0 }, { n: 0, t: 0 }], labels: [],
    wind: 0, paused: false,
    hooks: {},
    isKOable: false,
  });

  G.saveSettings = function () { U.storage.set('settings', G.settings); };

  // ---------- effects API used by fighters ----------
  G.shake = function (n) { G.shakeA = Math.max(G.shakeA, n * (G.settings.shake ? 1 : 0.25)); };
  G.hitstop = function (n) { G.freezeF = Math.max(G.freezeF, n); };
  G.flash = function (a, col) { G.flashA = Math.max(G.flashA, a); G.flashCol = col || '#ffffff'; };
  G.spawnProjectile = function (p) { p.t = 0; G.projectiles.push(p); if (p.owner) p.owner.projOut++; };
  G.checkKO = function () { };
  G.sidestep = function (f, dir) { if (G.use3D && EC.W3.ok) EC.W3.sidestep(dir); };
  G.hitLight = function (x, y, heavy, elem) { if (G.use3D && EC.W3.ok) EC.W3.hitFlash(x, y, heavy, elem); };
  G.announce = function (text, opts) {
    opts = opts || {};
    G.ann = G.ann.filter((a) => !opts.replace || a.layer !== (opts.layer || 0));
    G.ann.push({ text, sub: opts.sub || '', t: 0, dur: opts.dur || 70, size: opts.size || 96, col: opts.col || ['#fff7d6', '#ffb000', '#7a1a05'], layer: opts.layer || 0, y: opts.y || 300 });
  };
  G.onHit = function (att, def, dmg) {
    const ai = G.fighters.indexOf(att), di = G.fighters.indexOf(def);
    if (!G.match) return;
    if (di >= 0) G.match.damaged[di] = true;
    if (ai >= 0) {
      G.combos[ai] = { n: def.comboTaken, t: 80, dmg: (G.combos[ai].t > 0 ? G.combos[ai].dmg || 0 : 0) + dmg };
      G.match.stats.maxCombo[ai] = Math.max(G.match.stats.maxCombo[ai], def.comboTaken);
      G.match.stats.dmg[ai] += dmg;
      if (def.comboTaken === 4) G.labelAt(att, 'BRUTAL!', '#ffb000');
      if (def.comboTaken === 6) G.labelAt(att, 'SAVAGE!', '#ff5a1a');
      if (def.comboTaken === 8) G.labelAt(att, 'UNSTOPPABLE!', '#ff3355');
    }
    if (di >= 0 && !def.cpu && G.settings.vibrate && navigator.vibrate) { try { navigator.vibrate(dmg > 70 ? 40 : 18); } catch (e) { /* */ } }
  };
  G.labelAt = function (f, text, col) { G.labels.push({ f, text, col: col || '#ffffff', t: 0 }); };
  G.onSpecial = function (f, spec) { G.labelAt(f, spec.name.toUpperCase(), f.pal.glow.l); };
  G.onSuper = function (f) {
    G.superT = 42; G.superBy = f; G.dimT = 0.75;
    EC.audio.play('charge'); EC.audio.say(f.def.superName, 1);
    G.announce(f.def.superName.toUpperCase(), { size: 54, dur: 60, layer: 2, y: 200, col: ['#ffffff', f.pal.glow.l, f.pal.glow.o] });
    G.shake(6);
  };

  // ---------- match management ----------
  G.startMatch = function (cfg) {
    const diff = cfg.difficulty == null ? G.settings.difficulty : cfg.difficulty;
    G.match = {
      cfg, round: 1, wins: [0, 0], timer: 99, damaged: [false, false],
      stats: { maxCombo: [0, 0], dmg: [0, 0], time: 0 }, result: null, roundsToWin: cfg.roundsToWin || G.settings.rounds || 2,
    };
    G.stage = EC.stages.build(cfg.stage);
    const f1 = new EC.Fighter(cfg.p1.def, 0, { cpu: cfg.p1.cpu, difficulty: diff, hpMul: cfg.p1.hpMul, hp: cfg.p1.hp });
    const cpuDmg = cfg.p2.dmgMul || (cfg.p2.cpu && cfg.mode !== 'story' ? (diff >= 0.99 ? 1.3 : diff >= 0.9 ? 1.15 : 1) : 1);
    const f2 = new EC.Fighter(cfg.p2.def, 1, { cpu: cfg.p2.cpu, difficulty: cfg.p2.difficulty == null ? diff : cfg.p2.difficulty, hpMul: cfg.p2.hpMul, hp: cfg.p2.hp, dmgMul: cpuDmg, armor: cfg.p2.armor });
    f1.startHp = cfg.p1.hp; f2.startHp = cfg.p2.hp;
    if (cfg.training && f2.ai) f2.ai.mode = cfg.dummyMode || 'dummy';
    G.fighters = [f1, f2];
    if (G.use3D && EC.W3.ok) { EC.W3.clearModels(); EC.W3.theta = EC.W3.thetaT = 0; }
    G.hudPortraits = [cfg.p1.def, cfg.p2.def].map((d) => (EC.ui && EC.ui.portrait) ? EC.ui.portrait(d, 96, 96, 'idle', true) : null);
    EC.input.setVersus(cfg.mode === 'versus');
    EC.input.reset();
    G.scene = 'fight'; G.paused = false;
    G.startRound(true);
    const sIdx = EC.STAGE_ORDER.indexOf(cfg.stage) + 1;
    EC.audio.playMusic(cfg.music || (cfg.p2.def.boss ? 'boss' : 'fight'), sIdx);
  };

  G.startRound = function (first) {
    const m = G.match;
    G.fighters.forEach((f) => {
      f.hp = first && f.startHp != null ? Math.min(f.startHp, f.maxHp) : f.maxHp;
      f.reset();
      f.setState('intro');
    });
    G.projectiles = []; G.hazards = []; G.fin = null; G.superT = 0;
    EC.fx.clear();
    m.timer = 99; m.timerF = 0;
    G.phase = first ? 'versus' : 'intro'; G.phaseT = 0;
    G.cam.x = U.STAGE_W / 2; G.cam.zoom = 1.25;
    G.timeScale = 1; G.dimT = 0; G.letterT = first ? 1 : 0;
    G.combos = [{ n: 0, t: 0 }, { n: 0, t: 0 }];
    G.labels = []; G.ann = [];
    m.damaged = [false, false];
  };

  G.togglePause = function (force) {
    if (G.scene !== 'fight' || G.phase === 'over') return;
    G.paused = force == null ? !G.paused : force;
    if (G.hooks.pause) G.hooks.pause(G.paused);
  };

  G.quitMatch = function () {
    G.scene = 'menu'; G.match = null; G.fighters = []; G.projectiles = []; G.paused = false; G.fin = null;
    G.dimT = 0; G.letterT = 0; G.timeScale = 1;
    EC.fx.clear();
  };

  function winnerIdx() {
    const [a, b] = G.fighters;
    if (a.hp <= 0 && b.hp <= 0) return -1;
    if (b.hp <= 0) return 0;
    if (a.hp <= 0) return 1;
    const ra = a.hp / a.maxHp, rb = b.hp / b.maxHp;
    if (Math.abs(ra - rb) < 0.001) return -1;
    return ra > rb ? 0 : 1;
  }

  function resolveRound(wi, byKO) {
    const m = G.match;
    m.lastWinner = wi;
    if (wi < 0) { G.announce('DRAW', { dur: 90 }); EC.audio.say('Draw'); G.phase = 'roundEnd'; G.phaseT = 0; return; }
    m.wins[wi]++;
    const w = G.fighters[wi], l = G.fighters[1 - wi];
    if (!m.damaged[wi]) { G.announce('FLAWLESS', { sub: 'VICTORY', dur: 110, layer: 1, y: 200, col: ['#ffffff', '#9fdcff', '#1a3a7a'] }); EC.audio.say('Flawless victory'); }
    if (m.wins[wi] >= m.roundsToWin) {
      m.winner = wi;
      if (byKO && G.settings.finishers && m.cfg.finishers !== false && !m.cfg.training) {
        G.phase = 'finish'; G.phaseT = 0;
        G.projectiles.forEach((p) => { if (p.owner) p.owner.projOut = 0; });
        G.projectiles.length = 0;
        l.ko = false; l.hp = 0; l.setState('dizzy'); l.y = 0; l.vx = 0; l.invuln = 0;
        if (w.state !== 'dead') { w.setState('idle'); }
        G.announce('SEAL THEIR FATE', { dur: 120, size: 78, col: ['#ffe3e8', '#ff3355', '#3a0008'] });
        EC.audio.play('gong'); setTimeout(() => EC.audio.say('Seal their fate'), 200);
        if (G.hooks.finishPhase) G.hooks.finishPhase(true, w);
        return;
      }
      G.phase = 'over'; G.phaseT = 0;
      return;
    }
    G.phase = 'roundEnd'; G.phaseT = 0;
  }

  function cpuFinishIntent(w, l) {
    const i = EC.input.blank();
    if (!w.finPlan) w.finPlan = { t: U.randi(50, 90), fin: Math.random() < 0.8 };
    if (G.phaseT > w.finPlan.t) {
      if (w.finPlan.fin) i.pressed.fin = true;
      else {
        const d = Math.abs(l.x - w.x);
        if (d > 110) { if ((l.x > w.x) === (w.facing > 0)) { if (w.facing > 0) i.right = true; else i.left = true; } }
        else { i.pressed.k = true; i.right = w.facing > 0; i.left = w.facing < 0; }
      }
    }
    return i;
  }

  // ---------- simulation step (60 Hz) ----------
  G.step = function () {
    G.frame++;
    EC.fx.update(1);
    G.ann.forEach((a) => a.t++); G.ann = G.ann.filter((a) => a.t < a.dur);
    G.labels.forEach((l) => l.t++); G.labels = G.labels.filter((l) => l.t < 50);
    G.combos.forEach((c) => { if (c.t > 0) c.t--; });
    G.dim += (G.dimT - G.dim) * 0.1;
    G.letter += (G.letterT - G.letter) * 0.12;
    G.flashA *= 0.86;
    if (G.scene !== 'fight') { stepMenuCam(); return; }
    if (G.paused) return;
    const m = G.match;
    const [a, b] = G.fighters;
    G.phaseT++;

    // gather inputs
    const live = G.phase === 'fight';
    G.fighters.forEach((f, idx) => {
      let intent;
      if (G.phase === 'finish' && idx === m.winner) intent = f.cpu ? cpuFinishIntent(f, G.fighters[1 - idx]) : EC.input.getIntent(idx);
      else if (!live) { intent = EC.input.blank(); if (!f.cpu) EC.input.getIntent(idx); }
      else intent = f.cpu ? f.ai.think(G.fighters[1 - idx], G) : EC.input.getIntent(idx);
      if (G.freezeF > 0 || (G.superT > 0 && G.superBy !== f)) {
        // keep presses during hit-stop so combos feel responsive
        for (const k in intent.pressed) if (intent.pressed[k]) f.buf[k] = f.age;
      }
      f.input = intent;
    });

    if (G.freezeF > 0) { G.freezeF--; updateCamera(); return; }
    if (G.superT > 0) {
      G.superT--;
      const o = G.superBy === a ? b : a;
      G.superBy.update(o, G);
      if (G.superT === 0) G.dimT = G.fin ? G.dimT : 0;
      updateCamera();
      return;
    }

    // fighters (alternate update order for fairness)
    if (G.frame % 2) { a.update(b, G); b.update(a, G); } else { b.update(a, G); a.update(b, G); }

    // projectiles
    for (let i = 0; i < G.projectiles.length; i++) EC.Proj.update(G.projectiles[i], G, G.fighters);
    // projectile clashes
    for (let i = 0; i < G.projectiles.length; i++) for (let j = i + 1; j < G.projectiles.length; j++) {
      const p = G.projectiles[i], q = G.projectiles[j];
      if (p.owner === q.owner || p.life <= 0 || q.life <= 0 || p.kind === 'quake' || q.kind === 'quake') continue;
      if (Math.abs(p.x - q.x) < (p.w + q.w) / 2 && Math.abs(p.y - q.y) < (p.h + q.h) / 2) {
        if (p.kind === 'beam' && q.kind !== 'beam') { q.life = 0; } else if (q.kind === 'beam' && p.kind !== 'beam') { p.life = 0; } else { p.life = 0; q.life = 0; }
        EC.fx.burst((p.x + q.x) / 2, -(p.y + q.y) / 2, p.elem, 30, 9); EC.fx.burst((p.x + q.x) / 2, -(p.y + q.y) / 2, q.elem, 30, 9);
        EC.audio.play('boom'); G.shake(6);
      }
    }
    G.projectiles = G.projectiles.filter((p) => { if (p.life <= 0 && p.owner) p.owner.projOut = Math.max(0, p.owner.projOut - 1); return p.life > 0; });

    pushApart(a, b);
    if (m.cfg.mods && m.cfg.mods.indexOf('storm') >= 0 && live) stepStorm();

    // ---- phase logic ----
    switch (G.phase) {
      case 'versus':
        if (G.phaseT === 1) EC.audio.play('gong');
        if (G.phaseT === 20) EC.audio.say(a.def.name.toLowerCase() + ' versus ' + b.def.name.toLowerCase(), 0.9);
        if (G.phaseT > 130) { G.phase = 'intro'; G.phaseT = 0; G.letterT = 0; }
        break;
      case 'intro': {
        const final = m.wins[0] === m.roundsToWin - 1 && m.wins[1] === m.roundsToWin - 1 && m.roundsToWin > 1;
        if (G.phaseT === 8) {
          G.announce(final ? 'FINAL ROUND' : 'ROUND ' + m.round, { dur: 62 });
          EC.audio.play('gong');
          EC.audio.say(final ? 'Final round' : 'Round ' + m.round);
        }
        if (G.phaseT === 74) { G.announce('CLASH!', { dur: 50, size: 130, col: ['#ffffff', '#ff7a1a', '#5a0a00'] }); EC.audio.say('Clash!', 1.1); EC.audio.play('boom'); G.shake(8); }
        if (G.phaseT === 50) G.fighters.forEach((f) => f.setState('idle'));
        if (G.phaseT === 24 && m.round === 1) EC.audio.voice('taunt', a, true);
        if (G.phaseT === 40 && m.round === 1) EC.audio.voice('smirk', b, true);
        if (G.phaseT > 92) { G.phase = 'fight'; G.phaseT = 0; }
        break;
      }
      case 'fight': {
        m.stats.time++;
        if (!m.cfg.training) {
          if (++m.timerF >= 60) { m.timerF = 0; m.timer--; if (m.timer <= 10 && m.timer > 0) EC.audio.play('ui'); }
        } else stepTraining();
        if (a.hp <= 0 || b.hp <= 0) {
          G.phase = 'ko'; G.phaseT = 0; G.timeScale = 0.35; G.slowT = 45;
          G.announce('K.O.', { dur: 100, size: 150, col: ['#ffffff', '#ff3355', '#3a0008'] });
          EC.audio.play('ko'); EC.audio.say('K. O.'); G.flash(0.6, '#ffffff'); G.shake(16);
        } else if (m.timer <= 0) {
          G.phase = 'timeout'; G.phaseT = 0;
          G.announce('TIME', { dur: 90 }); EC.audio.say('Time');
          G.fighters.forEach((f) => { if (f.actionable() || f.state === 'jump') f.setState('idleLock'); });
        }
        break;
      }
      case 'ko': {
        if (G.slowT > 0 && --G.slowT === 0) G.timeScale = 1;
        const loser = a.hp <= 0 ? a : b;
        const done = (a.hp > 0 || a.state === 'dead') && (b.hp > 0 || b.state === 'dead');
        if ((done && G.phaseT > 70) || G.phaseT > 240) { G.timeScale = 1; resolveRound(winnerIdx(), true); }
        void loser;
        break;
      }
      case 'timeout':
        if (G.phaseT > 90) resolveRound(winnerIdx(), false);
        break;
      case 'roundEnd': {
        const wi = m.lastWinner;
        if (G.phaseT === 10 && wi >= 0) {
          const w = G.fighters[wi];
          if (w.state !== 'dead') { w.setState('victory'); w.vx = 0; }
          G.announce(w.def.name + ' WINS', { sub: 'ROUND ' + m.round, dur: 100, size: 72, layer: 0 });
          EC.audio.voice('smirk', w, true); EC.audio.crowd('cheer');
        }
        if (G.phaseT > 150) { m.round++; G.startRound(false); }
        break;
      }
      case 'finish': {
        const w = G.fighters[m.winner], l = G.fighters[1 - m.winner];
        if (l.state === 'dizzy') {
          if (G.phaseT % 95 === 30) EC.audio.voice(G.phaseT % 190 === 30 ? 'sob' : 'cry', l, true);
          if (G.phaseT % 7 === 0 && l.J && l.def.blood !== 'dust') EC.fx.add({ x: l.J.head.x + l.facing * 8, y: l.J.head.y + 2, vx: l.facing * 0.3, vy: 0.5, life: 26, size: 2.5, color: '#9fd8ff', type: 'glow', add: true, g: 0.12 });
          if (G.phaseT % 40 === 0 && l.def.blood !== 'dust' && G.settings.blood !== false && l.J) EC.fx.blood(l.J.head.x, l.J.head.y + 14, l.facing, 2, l.def.blood || 'red', 0.3);
        }
        const pr = w.input.pressed;
        if (pr.fin || (pr.k && w.motion(['d', 'd', 'f'], 40))) {
          if (w.actionable() || w.state === 'landing' || w.state === 'idle') {
            G.fin = EC.finishers.start(G, w, l);
            G.phase = 'finisher'; G.phaseT = 0; G.letterT = 1; G.dimT = 0.55;
            G.ann = [];
            if (G.hooks.finishPhase) G.hooks.finishPhase(false);
            break;
          }
        }
        if (l.state !== 'dizzy') {
          // the winner chose to strike instead
          if (l.state === 'dead' || (l.state === 'down' && l.st > 20)) { G.phase = 'over'; G.phaseT = 0; if (G.hooks.finishPhase) G.hooks.finishPhase(false); }
          if (l.state === 'down') l.ko = true;
        }
        if (G.phaseT > 360 && l.state === 'dizzy') {
          l.ko = true; l.setState('air_hit'); l.vy = 4; l.y = 1; l.vx = -2 * l.facing;
          if (G.hooks.finishPhase) G.hooks.finishPhase(false);
        }
        break;
      }
      case 'finisher': {
        const F = G.fin;
        const done = EC.finishers.update(F, G);
        if (F.t === F.dur - 95) {
          G.announce('ANNIHILATION', { sub: F.w.def.fin.name, dur: 150, size: 92, col: ['#fff2f2', '#ff2a3a', '#2a0004'] });
          EC.audio.play('gong'); EC.audio.say('Annihilation', 0.75);
        }
        if (done) {
          G.phase = 'over'; G.phaseT = 0; G.letterT = 0; G.dimT = 0;
          m.annihilated = true;
        }
        break;
      }
      case 'over': {
        const wi = m.winner == null ? winnerIdx() : m.winner;
        if (G.phaseT === 5 && wi >= 0) {
          const w = G.fighters[wi];
          w.forcePose = null;
          if (w.state !== 'dead') { w.setState('victory'); w.vx = 0; }
          G.announce(w.def.name + ' WINS', { sub: m.annihilated ? 'ANNIHILATION' : '', dur: 200, size: 78 });
          EC.audio.crowd('cheer');
          setTimeout(() => EC.audio.voice(Math.random() < 0.5 ? 'laugh' : 'smirk', w, true), 900);
          EC.audio.say(w.def.name.toLowerCase() + ' wins');
          EC.audio.playMusic('victory', 1);
        }
        if (G.phaseT === 175) G.endMatch(wi);
        break;
      }
      default: break;
    }
    updateCamera();
  };

  G.endMatch = function (wi) {
    const m = G.match;
    m.result = { winner: wi, p1Won: wi === 0, stats: m.stats, wins: m.wins.slice(), annihilated: !!m.annihilated, p1HpLeft: G.fighters[0].hp, flawless: wi >= 0 && !m.damaged[wi] };
    if (m.cfg.onEnd) m.cfg.onEnd(m.result);
  };

  function stepTraining() {
    G.fighters.forEach((f) => {
      f.meter = Math.min(100, f.meter + 0.4);
      if (f.hp < f.maxHp && f.age - f.lastHitAt > 90 && f.actionable()) f.hp = Math.min(f.maxHp, f.hp + 25);
      if (f.hp <= 0) f.hp = 1;
    });
    G.match.timer = 99;
  }

  // Storm Trial hazard: telegraphed lightning strikes
  function stepStorm() {
    const m = G.match;
    m.stormT = (m.stormT == null ? 150 : m.stormT) - 1;
    if (m.stormT <= 0) {
      const target = U.choice(G.fighters);
      G.hazards.push({ x: U.clamp(target.x + U.rand(-60, 60), 80, U.STAGE_W - 80), t: 0 });
      m.stormT = U.randi(110, 200);
    }
    G.hazards.forEach((h) => {
      h.t++;
      if (h.t === 62) {
        EC.audio.play('lightning'); G.flash(0.5, '#e6f4ff'); G.shake(10);
        h.strike = 14;
        G.fighters.forEach((f) => {
          if (Math.abs(f.x - h.x) < 70 && f.y < 230) {
            const att = { x: h.x + (f.x > h.x ? -1 : 1), meter: 0, vx: 0, y: 0, airborne: true };
            f.receive({ dmg: 70, lvl: 'unblockable', hs: 20, heavy: true, special: true, elem: 'lightning', knock: [9, 3] }, att, G, f.x, -100);
          }
        });
        EC.fx.burst(h.x, -10, 'lightning', 40, 10, { dir: -Math.PI / 2, spread: 1.2 });
      }
      if (h.strike) h.strike--;
    });
    G.hazards = G.hazards.filter((h) => h.t < 80);
  }

  function pushApart(a, b) {
    if (a.state === 'victim' || b.state === 'victim' || a.state === 'grabbed' || b.state === 'grabbed') return;
    if (a.hidden || b.hidden) return;
    const minD = 25 * (a.def.scale * a.def.build + b.def.scale * b.def.build) * 0.85 + 6;
    const dx = b.x - a.x;
    if (Math.abs(dx) < minD && Math.abs(a.y - b.y) < 130) {
      const o = (minD - Math.abs(dx)) / 2;
      const s = dx === 0 ? (a.facing > 0 ? 1 : -1) : Math.sign(dx);
      a.x -= o * s; b.x += o * s;
      const lo = 50, hi = U.STAGE_W - 50;
      if (a.x < lo) { b.x += lo - a.x; a.x = lo; } if (a.x > hi) { b.x -= a.x - hi; a.x = hi; }
      if (b.x < lo) { a.x += lo - b.x; b.x = lo; } if (b.x > hi) { a.x -= b.x - hi; b.x = hi; }
    }
    // keep both fighters on screen
    const maxD = 1000;
    const d = b.x - a.x;
    if (Math.abs(d) > maxD) {
      const ex = (Math.abs(d) - maxD) / 2, s = Math.sign(d);
      a.x += ex * s; b.x -= ex * s;
    }
  }

  // ---------- camera ----------
  function updateCamera() {
    const c = G.cam;
    let tx, tz;
    const [a, b] = G.fighters;
    if (G.fin) { const F = G.fin; tx = (F.w.x + F.v.x) / 2; tz = 1.34; }
    else if (G.superT > 0 && G.superBy) { tx = G.superBy.x + G.superBy.facing * 60; tz = 1.32; }
    else if (G.phase === 'versus') { tx = (a.x + b.x) / 2; tz = 1.2; }
    else {
      const dist = Math.abs(a.x - b.x);
      tx = (a.x + b.x) / 2;
      tz = U.clamp(1.34 - dist / 1500, 0.95, 1.28);
      tz = Math.min(tz, (W - 200) / Math.max(dist + 80, 1));
      if (G.phase === 'over' || G.phase === 'roundEnd') {
        const wi = G.match.lastWinner != null ? G.match.lastWinner : G.match.winner;
        if (wi >= 0 && G.phaseT > 20) { tx = G.fighters[wi].x; tz = 1.25; }
      }
    }
    c.zoom += (tz - c.zoom) * 0.07;
    c.x += (tx - c.x) * 0.12;
    const half = W / 2 / c.zoom;
    c.x = U.clamp(c.x, half - 300, U.STAGE_W - half + 300);
    const maxY = Math.max(a.y, b.y);
    c.lift += (U.clamp((maxY - 90) * 0.6 * c.zoom, 0, 140) - c.lift) * 0.08;
    G.shakeA *= 0.86;
  }
  function stepMenuCam() {
    const c = G.cam;
    c.x = U.STAGE_W / 2 + Math.sin(G.frame * 0.0025) * 420;
    c.zoom += (1.05 - c.zoom) * 0.05;
    c.lift *= 0.9;
    G.shakeA *= 0.86;
  }

  // ---------- rendering ----------
  function drawText3D(ctx, text, x, y, size, cols, depth, font) {
    ctx.font = '900 ' + size + 'px ' + (font || DISPLAY);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const d = depth == null ? Math.max(3, size / 12) : depth;
    for (let i = d; i > 0; i--) {
      ctx.fillStyle = i === d ? 'rgba(0,0,0,0.6)' : U.shade(cols[2], -0.2 - i / d * 0.4);
      ctx.fillText(text, x + i * 0.6, y + i);
    }
    const g = ctx.createLinearGradient(0, y - size / 2, 0, y + size / 2);
    g.addColorStop(0, cols[0]); g.addColorStop(0.55, cols[1]); g.addColorStop(1, cols[2]);
    ctx.fillStyle = g;
    ctx.fillText(text, x, y);
    ctx.lineWidth = Math.max(1.5, size / 40); ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText(text, x, y);
  }
  G.drawText3D = drawText3D;

  function worldTransform(ctx) {
    const c = G.cam;
    const sx = (Math.random() - 0.5) * G.shakeA * 2, sy = (Math.random() - 0.5) * G.shakeA * 2;
    ctx.translate(W / 2 + sx, U.GROUND + c.lift + sy);
    ctx.scale(c.zoom, c.zoom);
    ctx.translate(-c.x, 0);
  }

  function drawShadow(ctx, f) {
    if (f.hidden) return;
    const s = f.def.scale * (f.scaleMul || 1);
    const k = U.clamp(1 - f.y / 420, 0.3, 1);
    ctx.fillStyle = 'rgba(0,0,0,' + (0.45 * k) + ')';
    ctx.beginPath(); ctx.ellipse(f.x, 2, 52 * s * k * f.def.build, 11 * s * k, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawFighters(ctx, rim) {
    const fs = G.fighters.slice();
    const busy = (f) => f.state === 'attack' || f.state === 'special' || f.state === 'super' || f.state === 'finisher';
    if (busy(fs[0]) && !busy(fs[1])) fs.reverse();
    // meter aura
    fs.forEach((f) => {
      if (f.meter >= 100 && !f.hidden && G.scene === 'fight') {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        EC.render.glow(ctx, f.x, -f.y - 100 * f.def.scale, 150 * f.def.scale, f.pal.glow.b, 0.18 + Math.sin(G.frame * 0.15) * 0.06);
        ctx.restore();
      }
    });
    fs.forEach((f) => EC.render.drawFighter(ctx, f, { rim }));
  }

  function render3D(ctx) {
    const q = G.renderScale || 1;
    EC.W3.frame(G);
    ctx.setTransform(q, 0, 0, q, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const st = G.scene === 'fight' ? G.stage : G.menuStage;
    ctx.save();
    const mx = EC.W3.overlayMatrix();
    ctx.setTransform(mx[0] * q, mx[1] * q, mx[2] * q, mx[3] * q, mx[4] * q, mx[5] * q);
    if (G.scene === 'fight') {
      G.hazards.forEach((h) => {
        const k = Math.min(1, h.t / 60);
        ctx.save(); ctx.translate(h.x, 0); ctx.scale(1, 0.25);
        ctx.strokeStyle = U.rgba('#9fdcff', 0.4 + 0.5 * Math.abs(Math.sin(h.t * 0.3))); ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(0, 0, 70 * (1.4 - k * 0.4), 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        if (h.strike) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); let x = h.x + U.rand(-60, 60); ctx.moveTo(x, -900);
          for (let y = -900; y < 0; y += 60) { x += U.rand(-25, 25); ctx.lineTo(x, y); } ctx.lineTo(h.x, 0); ctx.stroke(); EC.render.glow(ctx, h.x, -10, 180, '#9fdcff', 0.8); ctx.restore();
        }
      });
      if (G.fin) EC.finishers.world(ctx, G.fin);
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      G.fighters.forEach((f) => {
        if (f.hidden || !f.J) return;
        if (f.handGlow > 0) { EC.render.glow(ctx, f.J.hdF.x, f.J.hdF.y, 34 * f.handGlow, f.pal.glow.b, 0.75); EC.render.glow(ctx, f.J.hdB.x, f.J.hdB.y, 24 * f.handGlow, f.pal.glow.b, 0.5); }
        if (f.meter >= 100) EC.render.glow(ctx, f.x, -f.y - 100 * f.def.scale, 150 * f.def.scale, f.pal.glow.b, 0.12 + Math.sin(G.frame * 0.15) * 0.05);
      });
      ctx.restore();
      G.projectiles.forEach((p) => EC.Proj.draw(ctx, p, G.frame));
      EC.fx.drawDebris(ctx);
      EC.fx.draw(ctx);
      G.labels.forEach((l) => {
        const f = l.f; if (!f.J) return;
        const a = l.t < 40 ? 1 : 1 - (l.t - 40) / 10;
        ctx.globalAlpha = a; ctx.font = '900 22px ' + DISPLAY; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillText(l.text, f.x + 2, f.J.head.y - 62 - l.t * 0.6 + 2);
        ctx.fillStyle = l.col; ctx.fillText(l.text, f.x, f.J.head.y - 62 - l.t * 0.6);
        ctx.globalAlpha = 1;
      });
    } else EC.fx.draw(ctx);
    ctx.restore();
    ctx.setTransform(q, 0, 0, q, 0, 0);
    if (st) EC.stages.drawFront(ctx, st, G.cam, G.frame, true);
    if (G.fin) EC.finishers.screen(ctx, G.fin);
    if (G.superT > 0 && G.superBy) drawSpeedLines(ctx, G.superBy);
    if (G.flashA > 0.02) { ctx.fillStyle = U.rgba(G.flashCol, Math.min(1, G.flashA)); ctx.fillRect(0, 0, W, H); }
    if (G.letter > 0.01) { const hh = 70 * G.letter; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, hh); ctx.fillRect(0, H - hh, W, hh); }
    if (G.scene === 'fight') {
      if (G.phase === 'versus') drawVersus(ctx); else drawHUD(ctx);
      drawAnnouncements(ctx);
    }
  }

  G.render = function (ctx) {
    if (G.use3D && EC.W3.ok) { render3D(ctx); return; }
    ctx.save();
    const st = G.scene === 'fight' ? G.stage : G.menuStage;
    if (!st) { ctx.fillStyle = '#07040a'; ctx.fillRect(0, 0, W, H); ctx.restore(); return; }
    EC.stages.drawBack(ctx, st, G.cam, G.frame);
    if (G.dim > 0.01) { ctx.fillStyle = 'rgba(0,0,0,' + G.dim + ')'; ctx.fillRect(0, 0, W, H); }
    if (G.fin && G.fin.lightA > 0.01) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = U.rgba(G.fin.light || '#ffffff', G.fin.lightA * 0.5); ctx.fillRect(0, 0, W, H); ctx.restore(); }
    const rim = st.def.fog;

    ctx.save();
    worldTransform(ctx);
    if (G.scene === 'fight') {
      // storm warnings
      G.hazards.forEach((h) => {
        const k = Math.min(1, h.t / 60);
        ctx.save(); ctx.translate(h.x, 0); ctx.scale(1, 0.25);
        ctx.strokeStyle = U.rgba('#9fdcff', 0.4 + 0.5 * Math.abs(Math.sin(h.t * 0.3))); ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(0, 0, 70 * (1.4 - k * 0.4), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        if (h.strike) {
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); let x = h.x + U.rand(-60, 60); ctx.moveTo(x, -900);
          for (let y = -900; y < 0; y += 60) { x += U.rand(-25, 25); ctx.lineTo(x, y); } ctx.lineTo(h.x, 0); ctx.stroke();
          EC.render.glow(ctx, h.x, -10, 180, '#9fdcff', 0.8);
          ctx.restore();
        }
      });
      // floor reflections
      const refl = st.def.reflect || 0;
      if (refl > 0 && G.quality !== 'low') {
        ctx.save(); ctx.scale(1, -1); ctx.globalAlpha = refl * 0.55;
        G.fighters.forEach((f) => EC.render.drawFighter(ctx, f, { alpha: refl * 0.55 }));
        ctx.restore();
      }
      EC.fx.drawStains(ctx);
      G.fighters.forEach((f) => drawShadow(ctx, f));
      if (G.fin) EC.finishers.world(ctx, G.fin);
      drawFighters(ctx, rim);
      G.projectiles.forEach((p) => EC.Proj.draw(ctx, p, G.frame));
      EC.fx.drawDebris(ctx);
      EC.fx.draw(ctx);
      // floating labels (special names, combo praise)
      G.labels.forEach((l) => {
        const f = l.f; if (!f.J) return;
        const a = l.t < 40 ? 1 : 1 - (l.t - 40) / 10;
        ctx.globalAlpha = a;
        ctx.font = '900 22px ' + DISPLAY; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillText(l.text, f.x + 2, f.J.head.y - 52 - l.t * 0.6 + 2);
        ctx.fillStyle = l.col; ctx.fillText(l.text, f.x, f.J.head.y - 52 - l.t * 0.6);
        ctx.globalAlpha = 1;
      });
    } else {
      // menu showcase
      drawShowcase(ctx);
      EC.fx.draw(ctx);
    }
    ctx.restore();

    EC.stages.drawFront(ctx, st, G.cam, G.frame);
    if (G.fin) EC.finishers.screen(ctx, G.fin);
    if (G.superT > 0 && G.superBy) drawSpeedLines(ctx, G.superBy);
    if (G.flashA > 0.02) { ctx.fillStyle = U.rgba(G.flashCol, Math.min(1, G.flashA)); ctx.fillRect(0, 0, W, H); }
    if (G.letter > 0.01) {
      const h = 70 * G.letter;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, h); ctx.fillRect(0, H - h, W, h);
    }
    if (G.scene === 'fight') {
      if (G.phase === 'versus') drawVersus(ctx);
      else drawHUD(ctx);
      drawAnnouncements(ctx);
    }
    ctx.restore();
  };

  function drawSpeedLines(ctx, f) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const cx = W / 2, cy = H / 2;
    ctx.strokeStyle = U.rgba(f.pal.glow.l, 0.25); ctx.lineWidth = 2;
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * 6.28, r0 = U.rand(260, 420), r1 = r0 + U.rand(200, 500);
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.stroke();
    }
    ctx.restore();
  }

  function drawShowcase(ctx) {
    const sc = G.showcase;
    [0, 1].forEach((i) => {
      const def = sc[i];
      if (!def) return;
      const x = G.cam.x + (i ? 1 : -1) * (G.scene === 'select' ? 400 : 330);
      const t = G.frame;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      EC.render.glow(ctx, x, -100, 240, def.colors.glow, 0.25 + Math.sin(t * 0.05) * 0.05);
      ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(x, 2, 60 * def.scale, 12, 0, 0, 6.28); ctx.fill();
      const key = '_sc' + i;
      if (!G[key] || G[key].def !== def) G[key] = { def, f: null };
      const f = EC.render.drawStatic(ctx, def, x, 0, 1.15, 'idle', i ? -1 : 1, t);
      void f;
    });
  }

  // ---------- HUD ----------
  function bar(ctx, x, y, w, h, pct, ghost, flip, cols, low) {
    const sk = 14;
    const path = (p) => {
      ctx.beginPath();
      if (!flip) { ctx.moveTo(x + sk, y); ctx.lineTo(x + w * p + sk, y); ctx.lineTo(x + w * p, y + h); ctx.lineTo(x, y + h); }
      else { ctx.moveTo(x + w - sk, y); ctx.lineTo(x + w - w * p - sk, y); ctx.lineTo(x + w - w * p, y + h); ctx.lineTo(x + w, y + h); }
      ctx.closePath();
    };
    path(1); ctx.fillStyle = 'rgba(10,4,6,.85)'; ctx.fill();
    if (ghost > pct) { path(ghost); ctx.fillStyle = '#ff3a2a'; ctx.fill(); }
    if (pct > 0) {
      path(pct);
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, cols[0]); g.addColorStop(0.5, cols[1]); g.addColorStop(1, cols[2]);
      ctx.fillStyle = g; ctx.fill();
      if (low) { ctx.fillStyle = 'rgba(255,40,40,' + (0.25 + 0.25 * Math.sin(G.frame * 0.3)) + ')'; ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(flip ? x + w - w * pct : x + 4, y + 3, w * pct - 8 > 0 ? w * pct - 8 : 0, 3);
    }
    path(1); ctx.strokeStyle = 'rgba(255,220,170,.8)'; ctx.lineWidth = 2; ctx.stroke();
  }

  function drawHUD(ctx) {
    const m = G.match; if (!m) return;
    const [a, b] = G.fighters;
    const top = 26 + G.letter * 50;
    [a, b].forEach((f, i) => {
      if (f.dmgDelay > 0) f.dmgDelay--; else f.dmgShown += (f.hp - f.dmgShown) * 0.08;
      if (f.dmgShown < f.hp) f.dmgShown = f.hp;
      const x = i ? W - 40 - 500 : 40;
      bar(ctx, x, top, 500, 28, Math.max(0, f.hp / f.maxHp), Math.max(0, f.dmgShown / f.maxHp), i === 1, ['#fff3a0', '#ffb000', '#d9480f'], f.hp / f.maxHp < 0.25);
      // portrait
      const pc = G.hudPortraits && G.hudPortraits[i];
      const px = i ? W - 40 - 62 : 40, py = top + 34;
      if (pc) {
        ctx.save(); ctx.beginPath(); ctx.moveTo(px + 8, py); ctx.lineTo(px + 62, py); ctx.lineTo(px + 54, py + 58); ctx.lineTo(px, py + 58); ctx.closePath();
        ctx.fillStyle = 'rgba(10,4,6,.85)'; ctx.fill(); ctx.clip();
        if (i) { ctx.translate(px + 62, py); ctx.scale(-1, 1); ctx.drawImage(pc, -4, -4, 70, 70); } else ctx.drawImage(pc, px - 4, py - 4, 70, 70);
        ctx.restore();
        ctx.strokeStyle = f.hp / f.maxHp < 0.25 ? 'rgba(255,60,60,.9)' : 'rgba(255,220,170,.8)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px + 8, py); ctx.lineTo(px + 62, py); ctx.lineTo(px + 54, py + 58); ctx.lineTo(px, py + 58); ctx.closePath(); ctx.stroke();
      }
      const nx = pc ? (i ? W - 112 : 112) : (i ? W - 52 : 52);
      ctx.font = '900 22px ' + DISPLAY; ctx.textBaseline = 'top';
      ctx.textAlign = i ? 'right' : 'left';
      ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillText(f.def.name, nx + 2, top + 34 + 2);
      ctx.fillStyle = '#fff2d6'; ctx.fillText(f.def.name, nx, top + 34);
      ctx.font = '600 13px ' + FONT; ctx.fillStyle = 'rgba(255,220,190,.75)';
      ctx.fillText(f.cpu && m.cfg.mode !== 'training' ? 'CPU' : (m.cfg.mode === 'versus' ? 'P' + (i + 1) : (i ? 'CPU' : 'PLAYER')), nx, top + 60);
      // round wins
      for (let k = 0; k < m.roundsToWin; k++) {
        const cx = i ? W / 2 + 92 + k * 24 : W / 2 - 92 - k * 24, cy = top + 48;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = k < m.wins[i] ? '#ffb000' : 'rgba(0,0,0,.6)'; ctx.strokeStyle = '#ffdca0'; ctx.lineWidth = 1.5;
        ctx.fillRect(-7, -7, 14, 14); ctx.strokeRect(-7, -7, 14, 14);
        ctx.restore();
      }
      // super meter
      const mw = 260, mx = i ? W - 40 - mw : 40, my = H - 40 - G.letter * 50;
      const full = f.meter >= 100;
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(mx, my, mw, 12);
      const mg = ctx.createLinearGradient(mx, 0, mx + mw, 0);
      mg.addColorStop(0, f.pal.glow.d); mg.addColorStop(1, full ? '#ffffff' : f.pal.glow.l);
      ctx.fillStyle = mg;
      const fw = mw * f.meter / 100;
      ctx.fillRect(i ? mx + mw - fw : mx, my, fw, 12);
      ctx.strokeStyle = full ? U.rgba(f.pal.glow.l, 0.6 + 0.4 * Math.sin(G.frame * 0.25)) : 'rgba(255,220,170,.5)'; ctx.lineWidth = 2; ctx.strokeRect(mx, my, mw, 12);
      for (let k = 1; k < 4; k++) { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(mx + mw * k / 4 - 1, my, 2, 12); }
      ctx.font = '800 12px ' + FONT; ctx.textAlign = i ? 'right' : 'left'; ctx.textBaseline = 'bottom';
      ctx.fillStyle = full ? '#ffffff' : 'rgba(255,220,190,.7)';
      ctx.fillText(full ? 'REALM BURST READY' : 'REALM METER', i ? W - 40 : 40, my - 3);
      // combo counter
      const c = G.combos[i];
      if (c.t > 0 && c.n >= 2) {
        const pop = c.t > 72 ? 1 + (c.t - 72) * 0.06 : 1;
        ctx.save();
        ctx.globalAlpha = Math.min(1, c.t / 20);
        ctx.translate(i ? W - 150 : 150, 230); ctx.scale(pop, pop); ctx.rotate(i ? 0.06 : -0.06);
        drawText3D(ctx, c.n + ' HITS', 0, 0, 46, ['#ffffff', '#ffcf4a', '#8a2a00'], 5);
        ctx.font = '700 16px ' + FONT; ctx.fillStyle = '#ffe2c0';
        ctx.fillText(Math.round(c.dmg || 0) + ' DMG', 0, 36);
        ctx.restore();
      }
    });
    // timer
    ctx.save();
    ctx.translate(W / 2, top + 16);
    ctx.fillStyle = 'rgba(10,4,6,.9)'; ctx.strokeStyle = '#ffcf8a'; ctx.lineWidth = 2;
    ctx.beginPath(); for (let k = 0; k < 6; k++) { const an = Math.PI / 6 + k * Math.PI / 3; ctx.lineTo(Math.cos(an) * 40, Math.sin(an) * 40); } ctx.closePath(); ctx.fill(); ctx.stroke();
    const tt = m.cfg.training ? '∞' : String(Math.max(0, m.timer));
    drawText3D(ctx, tt, 0, 2, 40, m.timer <= 10 && !m.cfg.training ? ['#ffffff', '#ff5a5a', '#5a0000'] : ['#ffffff', '#ffd27a', '#6a2a00'], 3);
    ctx.restore();
    // mode badge
    if (m.cfg.badge) {
      ctx.font = '800 14px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(0,0,0,.55)'; const tw = ctx.measureText(m.cfg.badge).width + 24;
      ctx.fillRect(W / 2 - tw / 2, top + 64, tw, 22);
      ctx.fillStyle = '#ffcf8a'; ctx.fillText(m.cfg.badge, W / 2, top + 68);
    }
    if (G.phase === 'finish') {
      const w = G.fighters[m.winner];
      if (!w.cpu) {
        ctx.font = '800 20px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = U.rgba('#ffffff', 0.6 + 0.4 * Math.sin(G.frame * 0.2));
        const hint = EC.U.isTouch() ? 'TAP  ☠ FINISH  TO PERFORM ' + w.def.fin.name : 'PRESS F  (or ↓ ↓ → + KICK)  TO PERFORM ' + w.def.fin.name;
        ctx.fillText(hint, W / 2, H - 120);
      }
    }
  }

  function drawAnnouncements(ctx) {
    G.ann.forEach((a) => {
      const t = a.t, d = a.dur;
      let sc = 1, al = 1;
      if (t < 12) { sc = 2.2 - U.easeOutBack(t / 12) * 1.2; al = t / 12; }
      if (t > d - 14) { al = (d - t) / 14; sc = 1 + (t - (d - 14)) * 0.01; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, al);
      ctx.translate(W / 2, a.y);
      ctx.scale(sc, sc);
      // glow plate
      ctx.globalCompositeOperation = 'lighter';
      EC.render.glow(ctx, 0, 0, a.size * 2.2, a.col[1], 0.18);
      ctx.globalCompositeOperation = 'source-over';
      drawText3D(ctx, a.text, 0, 0, a.size, a.col);
      if (a.sub) {
        ctx.font = '800 ' + Math.round(a.size * 0.32) + 'px ' + FONT;
        ctx.fillStyle = '#fff0d8'; ctx.textAlign = 'center';
        ctx.fillText(a.sub, 0, a.size * 0.72);
      }
      ctx.restore();
    });
  }

  function drawVersus(ctx) {
    const t = G.phaseT;
    const [a, b] = G.fighters;
    const k = U.easeOutCubic(Math.min(1, t / 22));
    ctx.save();
    [a, b].forEach((f, i) => {
      const dir = i ? 1 : -1;
      const off = (1 - k) * 700 * dir;
      ctx.save();
      ctx.translate(off, 0);
      const g = ctx.createLinearGradient(i ? W : 0, 0, W / 2, 0);
      g.addColorStop(0, U.rgba(f.def.colors.glow, 0.55)); g.addColorStop(1, U.rgba(f.def.colors.glow, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      if (!i) { ctx.moveTo(0, 220); ctx.lineTo(W / 2 + 40, 220); ctx.lineTo(W / 2 - 40, 470); ctx.lineTo(0, 470); }
      else { ctx.moveTo(W, 250); ctx.lineTo(W / 2 + 40, 250); ctx.lineTo(W / 2 - 40, 500); ctx.lineTo(W, 500); }
      ctx.fill();
      ctx.textAlign = i ? 'right' : 'left';
      drawText3D(ctx, '', 0, 0, 10, ['#fff', '#fff', '#000']);
      ctx.font = '900 64px ' + DISPLAY; ctx.textAlign = i ? 'right' : 'left'; ctx.textBaseline = 'middle';
      const nx = i ? W - 70 : 70, ny = i ? 360 : 330;
      ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillText(f.def.name, nx + 4, ny + 4);
      ctx.fillStyle = '#fff2dc'; ctx.fillText(f.def.name, nx, ny);
      ctx.font = 'italic 700 22px ' + FONT; ctx.fillStyle = U.shade(f.def.colors.glow, 0.4);
      ctx.fillText(f.def.title.toUpperCase(), nx, ny + 46);
      ctx.restore();
    });
    const vk = U.clamp((t - 14) / 14, 0, 1);
    if (vk > 0) {
      ctx.save(); ctx.translate(W / 2, 360); const s = 2.5 - U.easeOutBack(vk) * 1.5; ctx.scale(s, s); ctx.globalAlpha = vk;
      ctx.globalCompositeOperation = 'lighter'; EC.render.glow(ctx, 0, 0, 160, '#ff7a1a', 0.5); ctx.globalCompositeOperation = 'source-over';
      drawText3D(ctx, 'VS', 0, 0, 120, ['#ffffff', '#ffb000', '#6a1400']);
      ctx.restore();
    }
    if (G.match.cfg.badge) {
      ctx.font = '800 20px ' + FONT; ctx.textAlign = 'center'; ctx.fillStyle = '#ffcf8a';
      ctx.fillText(G.match.cfg.badge, W / 2, 560);
    }
    ctx.restore();
  }

  // ---------- menu backdrop ----------
  G.setMenuStage = function (id) {
    G.menuStage = EC.stages.build(id || U.choice(EC.STAGE_ORDER));
  };
  G.setShowcase = function (a, b) { G.showcase = [a, b]; };
})();
