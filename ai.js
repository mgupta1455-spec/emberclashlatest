/* EMBERCLASH - CPU opponent brain */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});
  const U = EC.U;

  class AI {
    constructor(f, diff) {
      this.f = f;
      this.d = U.clamp(diff, 0, 1);
      this.plan = null;
      this.cool = 30;
      this.blockT = 0;
      this.blockLow = false;
      this.seen = 0;
      this.mode = 'fight'; // 'fight' | 'dummy' | 'dummyBlock' | 'idle'
    }

    intent(dirFwd, opts) {
      const f = this.f;
      const i = EC.input.blank();
      if (dirFwd === 1) { if (f.facing > 0) i.right = true; else i.left = true; }
      if (dirFwd === -1) { if (f.facing > 0) i.left = true; else i.right = true; }
      if (opts) Object.assign(i, opts);
      return i;
    }

    think(opp, G) {
      const f = this.f, d = this.d;
      if (this.mode === 'idle' || G.phase !== 'fight') return EC.input.blank();
      if (this.mode === 'dummy') return EC.input.blank();
      if (this.mode === 'dummyBlock') {
        const i = EC.input.blank();
        if (opp.state === 'attack' || opp.state === 'special' || G.projectiles.length) { i.b = true; i.down = !!(opp.move && opp.move.lvl === 'low') || (opp.sp && opp.sp.type === 'slide'); }
        return i;
      }
      const dist = Math.abs(opp.x - f.x);
      const boss = f.def.boss;

      // ---- in the middle of an attack: continue combos ----
      if (f.state === 'attack' && this.plan && this.plan.type === 'combo') {
        const p = this.plan;
        if (f.contact && f.mt >= f.move.st + 1 && p.i < p.seq.length && !p.pressedThisMove) {
          p.pressedThisMove = true;
          if (Math.random() < 0.5 + d * 0.6) {
            const b = p.seq[p.i++];
            const i = this.intent(0);
            i.pressed[b] = true;
            return i;
          }
        }
        return this.intent(0);
      }
      if (f.state !== 'attack' && this.plan && this.plan.type === 'combo') this.plan.pressedThisMove = false;

      // ---- blocking ----
      if (this.blockT > 0) {
        this.blockT--;
        if (f.actionable() || f.state === 'blockstun') return this.intent(0, { b: true, down: this.blockLow });
      }

      // combo breaker when being juggled by a combo
      if (f.state === 'hit' && f.comboTaken >= 2 && f.meter >= 50 && Math.random() < d * 0.12) return this.intent(1, { b: true });
      if (!f.actionable() && f.state !== 'jump') return EC.input.blank();

      // ---- threat detection (with reaction lag) ----
      const threat = this.threat(opp, G, dist);
      if (threat) {
        this.seen++;
        const react = U.lerp(16, 2, d);
        if (this.seen >= react) {
          this.seen = 0;
          if (threat.kind === 'air' && f.actionable() && dist < 200 && Math.random() < 0.25 + d * 0.6) {
            // anti-air
            const rise = f.def.s1.type === 'rising' ? 's1' : f.def.s2.type === 'rising' ? 's2' : null;
            const i = this.intent(0);
            if (rise && Math.random() < 0.6) i.pressed[rise] = true; else { i.down = true; i.pressed.p = true; }
            return i;
          }
          if (threat.kind === 'proj' && f.actionable() && Math.random() < 0.25 + d * 0.35 && threat.dist > 140) {
            if (Math.random() < 0.45) { const i = this.intent(0, { b: true }); i.pressed[Math.random() < 0.5 ? 'up' : 'down'] = true; return i; }
            return this.intent(threat.dist < 260 ? 1 : 0, { up: true });
          }
          if (Math.random() < 0.2 + d * 0.72) {
            this.blockT = U.randi(12, 26);
            this.blockLow = threat.low;
            return this.intent(0, { b: true, down: threat.low });
          }
        }
      } else this.seen = 0;

      // ---- jump-in air attacks ----
      if (f.state === 'jump') {
        if (dist < 150 && f.vy < 6 && Math.random() < 0.3 + d * 0.5) {
          const i = this.intent(0); i.pressed[Math.random() < 0.5 ? 'k' : 'p'] = true; return i;
        }
        return EC.input.blank();
      }

      // ---- plans ----
      if (this.plan && this.plan.t > 0 && this.plan.type !== 'combo') {
        this.plan.t--;
        const p = this.plan;
        if (p.type === 'walk') {
          if ((p.dir > 0 && dist < p.stop) || (p.dir < 0 && dist > 420)) { this.plan = null; }
          else return this.intent(p.dir);
        } else if (p.type === 'crouch') return this.intent(0, { down: true });
        else if (p.type === 'guard') return this.intent(0, { b: true });
        else if (p.type === 'wait') return this.intent(0);
      }
      this.plan = null;
      if (this.cool > 0) { this.cool--; return this.intent(0); }

      this.cool = Math.round(U.lerp(22, 1, d) * U.rand(0.5, 1.2) * (boss ? 0.6 : 1));
      return this.decide(opp, G, dist);
    }

    threat(opp, G, dist) {
      const f = this.f;
      for (let k = 0; k < G.projectiles.length; k++) {
        const p = G.projectiles[k];
        if (p.owner === f) continue;
        const pd = (f.x - p.x) * Math.sign(p.vx);
        if (pd > 0 && pd < 340) return { kind: 'proj', dist: pd, low: p.lvl === 'low' };
      }
      if (opp.state === 'jump' && dist < 260 && (opp.x < f.x) === (opp.vx > 0)) return { kind: 'air', low: false };
      if (opp.state === 'attack' && dist < 190 && opp.mt < opp.move.st + 1) return { kind: 'melee', low: opp.move.lvl === 'low' };
      if (opp.state === 'special' && opp.sp && dist < 320 && opp.sp.t < 10 && opp.sp.type !== 'projectile') return { kind: 'melee', low: opp.sp.type === 'slide' || opp.sp.type === 'slam' };
      return null;
    }

    decide(opp, G, dist) {
      const f = this.f, d = this.d, def = f.def;
      const i = this.intent(0);
      const specs = [['s1', def.s1], ['s2', def.s2]].concat(def.s3 ? [['s3', def.s3]] : []);
      const projSlot = specs.find((s) => s[1].type === 'projectile');
      const pick = (arr) => { let sum = 0; arr.forEach((a) => { sum += a[1]; }); let r = Math.random() * sum; for (const a of arr) { r -= a[1]; if (r <= 0) return a[0]; } return arr[0][0]; };

      if (f.meter >= 100 && dist < 700 && Math.random() < 0.25 + d * 0.45 && opp.actionable()) { i.pressed.su = true; return i; }

      // punish a whiffed / recovering opponent
      const recovering = (opp.state === 'attack' && opp.mt > opp.move.st + opp.move.ac) || opp.state === 'landing' || (opp.state === 'special' && opp.sp && opp.sp.t > 24);
      if (recovering && dist < 200 && Math.random() < 0.2 + d) {
        this.plan = { type: 'combo', seq: ['p', 'p'], i: 0 };
        i.pressed.p = true; return i;
      }

      if (dist > 380) {
        const opts = [['walk', 5], ['jump', 1 + d]];
        if (projSlot && f.projOut === 0) opts.push(['proj', 2 + d * 3]);
        specs.forEach((s) => { if ((s[1].type === 'teleport' || s[1].type === 'dash') && dist < 520) opts.push([s[0], 1 + d * 2]); if (['erupt', 'trap', 'lob', 'groundwave'].includes(s[1].type)) opts.push([s[0], 1 + d * 2]); });
        opts.push(['dashin', 1 + d]);
        const c = pick(opts);
        if (c === 'walk') { this.plan = { type: 'walk', dir: 1, t: U.randi(20, 60), stop: U.rand(120, 220) }; return this.intent(1); }
        if (c === 'jump') return this.intent(1, { up: true });
        if (c === 'proj') { i.pressed[projSlot[0]] = true; return i; }
        if (c === 'dashin') { this.plan = { type: 'walk', dir: 1, t: 30, stop: 150 }; f.tapF = f.age - 3; f.prevFwd = false; return this.intent(1); }
        i.pressed[c] = true; return i;
      }
      if (dist > 170) {
        const opts = [['walk', 5], ['jumpin', 1.5 + d], ['guard', 1], ['wait', 1.5 - d]];
        if (projSlot && f.projOut === 0) opts.push(['proj', 1.5 + d]);
        specs.forEach((s) => { if (['dash', 'slide', 'teleport', 'slam', 'spin', 'erupt', 'trap', 'lob', 'groundwave'].includes(s[1].type)) opts.push([s[0], 1.2 + d * 2]); });
        opts.push(['sidestep', 0.6 + d * 0.6]);
        const c = pick(opts);
        if (c === 'walk') { this.plan = { type: 'walk', dir: 1, t: U.randi(15, 45), stop: U.rand(90, 140) }; return this.intent(1); }
        if (c === 'jumpin') return this.intent(1, { up: true });
        if (c === 'guard') { this.plan = { type: 'guard', t: U.randi(15, 35) }; return this.intent(0, { b: true }); }
        if (c === 'wait') { this.plan = { type: 'wait', t: U.randi(10, 30) }; return i; }
        if (c === 'proj') { i.pressed[projSlot[0]] = true; return i; }
        if (c === 'sidestep') { const ii = this.intent(0, { b: true }); ii.pressed[Math.random() < 0.5 ? 'up' : 'down'] = true; return ii; }
        i.pressed[c] = true; return i;
      }
      // close range
      const opts = [['jab', 3], ['kickc', 2], ['sweep', 1.5], ['upper', 1], ['back', 1.6 - d], ['guard', 1.2], ['jab3', 1 + d * 3]];
      specs.forEach((s) => { if (['grab', 'spin', 'rising', 'dash', 'palm', 'field'].includes(s[1].type)) opts.push([s[0], 0.8 + d * 1.5]); });
      opts.push(['throw', dist < 95 ? 1 + d : 0.1]);
      if (opp.state === 'block' || opp.state === 'blockstun') { opts.push(['sweep', 2]); opts.push(['grabish', 1]); opts.push(['throw', 2 + d * 2]); }
      const c = pick(opts);
      switch (c) {
        case 'jab': this.plan = { type: 'combo', seq: ['p', 'k'], i: 0 }; i.pressed.p = true; return i;
        case 'jab3': {
          const sp = Math.random() < d ? (Math.random() < 0.5 ? 's1' : 's2') : 'p';
          this.plan = { type: 'combo', seq: ['p', 'p', sp], i: 0 }; i.pressed.p = true; return i;
        }
        case 'kickc': this.plan = { type: 'combo', seq: ['k'], i: 0 }; i.pressed.k = true; return i;
        case 'sweep': i.down = true; i.pressed.k = true; return i;
        case 'upper': i.down = true; i.pressed.p = true; return i;
        case 'back': this.plan = { type: 'walk', dir: -1, t: U.randi(10, 30), stop: 0 }; return this.intent(-1);
        case 'guard': this.plan = { type: 'guard', t: U.randi(10, 25) }; return this.intent(0, { b: true });
        case 'throw': { const ii = this.intent(Math.random() < 0.3 ? -1 : 0, { b: true }); ii.pressed.p = true; return ii; }
        case 'grabish': { const g = specs.find((s) => s[1].type === 'grab'); if (g) { i.pressed[g[0]] = true; return i; } i.pressed.k = true; i.down = true; return i; }
        default: i.pressed[c] = true; return i;
      }
    }
  }
  EC.AI = AI;
})();
