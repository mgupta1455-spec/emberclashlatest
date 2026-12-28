/* EMBERCLASH - fighter state machine, combat, specials and projectiles */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});
  const U = EC.U;
  const P = EC.POSES;
  const R = EC.render;

  const GRAV = 0.92;
  const JUMP_V = 19.5;

  // Normal moves. hb = [front offset, bottom height, width, height]
  const MOVES = {
    jab: { dmg: 35, st: 4, ac: 3, rc: 8, hb: [20, 116, 62, 28], lvl: 'high', hs: 13, bs: 9, push: 4, keys: [[0, 'jabW'], [4, 'jabE'], [7, 'jabE'], [15, 'idle']], chain: { p: 'jab2', k: 'kick' } },
    jab2: { dmg: 40, st: 4, ac: 3, rc: 10, hb: [20, 116, 64, 28], lvl: 'high', hs: 14, bs: 9, push: 5, keys: [[0, 'jabE'], [2, 'jabW'], [4, 'jabE'], [7, 'jabE'], [17, 'idle']], chain: { p: 'power', k: 'kick' } },
    power: { dmg: 75, st: 9, ac: 4, rc: 16, hb: [20, 110, 70, 32], lvl: 'high', hs: 18, bs: 12, push: 9, heavy: true, keys: [[0, 'powW'], [9, 'powE'], [13, 'powE'], [29, 'idle']], chain: {} },
    upper: { dmg: 90, st: 6, ac: 5, rc: 22, hb: [6, 90, 56, 130], lvl: 'mid', hs: 20, bs: 12, push: 4, heavy: true, launch: [15, 3], crouchy: 0.5, keys: [[0, 'uppW'], [6, 'uppE'], [11, 'uppE'], [33, 'crouch']], chain: {} },
    kick: { dmg: 55, st: 7, ac: 4, rc: 13, hb: [36, 104, 74, 38], lvl: 'mid', hs: 15, bs: 10, push: 7, keys: [[0, 'kickW'], [7, 'kickE'], [11, 'kickE'], [24, 'idle']], chain: { k: 'round' } },
    round: { dmg: 85, st: 11, ac: 5, rc: 18, hb: [36, 122, 84, 44], lvl: 'high', hs: 20, bs: 12, push: 8, heavy: true, knock: [8, 6], keys: [[0, 'roundW'], [11, 'roundE'], [16, 'roundE'], [34, 'idle']], chain: {} },
    sweep: { dmg: 50, st: 8, ac: 5, rc: 20, hb: [24, 0, 98, 32], lvl: 'low', hs: 16, bs: 10, push: 5, trip: true, crouchy: 1, keys: [[0, 'sweepW'], [8, 'sweepE'], [13, 'sweepE'], [33, 'crouch']], chain: {} },
    jpunch: { dmg: 50, st: 4, ac: 14, rc: 2, hb: [14, 40, 64, 56], lvl: 'over', hs: 15, bs: 10, push: 5, air: true, keys: [[0, 'jump'], [4, 'jpunch'], [40, 'jpunch']] },
    jkick: { dmg: 65, st: 5, ac: 14, rc: 2, hb: [18, 26, 84, 46], lvl: 'over', hs: 16, bs: 10, push: 6, air: true, keys: [[0, 'tuck'], [5, 'jkick'], [40, 'jkick']] },
  };
  EC.MOVES = MOVES;

  function poseAt(keys, t) {
    if (t <= keys[0][0]) return P[keys[0][1]];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const a = keys[i - 1], b = keys[i];
        const k = U.easeInOut((t - a[0]) / Math.max(1, b[0] - a[0]));
        return R.lerpPose(P[a[1]], P[b[1]], k);
      }
    }
    return P[keys[keys.length - 1][1]];
  }

  const ACTIONABLE = { idle: 1, walk: 1, crouch: 1, block: 1 };

  class Fighter {
    constructor(def, side, opts) {
      opts = opts || {};
      this.def = def;
      this.side = side;
      this.cpu = !!opts.cpu;
      this.maxHp = Math.round(1000 * (opts.hpMul || 1));
      this.hp = opts.hp != null ? Math.min(opts.hp, this.maxHp) : this.maxHp;
      this.meter = opts.meter || 0;
      this.reset();
      this.pal = R.makePal(def.colors);
      this.ai = this.cpu ? new EC.AI(this, opts.difficulty == null ? 0.5 : opts.difficulty) : null;
      this.dmgMul = opts.dmgMul || 1;
      this.armor = !!opts.armor;
    }
    reset() {
      this.x = U.STAGE_W / 2 + (this.side ? 230 : -230);
      this.y = 0; this.vx = 0; this.vy = 0;
      this.facing = this.side ? -1 : 1;
      this.state = 'idle'; this.st = 0;
      this.move = null; this.mt = 0; this.hasHit = false; this.contact = false;
      this.stun = 0; this.comboTaken = 0; this.juggle = 0;
      this.invuln = 0; this.crouching = false;
      this.sp = null; this.projOut = 0;
      this.rp = P.idle.slice(); this.walkPh = 0;
      this.flash = 0; this.alpha = 1; this.xscale = 1; this.rot = 0; this.scaleMul = 1; this.sink = 0;
      this.tint = null; this.tintAmt = 0; this.hidden = false; this.clipGround = false;
      this.handGlow = 0; this.cloth = null; this.age = 0; this.hist = [];
      this.input = EC.input.blank();
      this.ko = false; this.dmgShown = this.hp; this.dmgDelay = 0;
      this.lastHitAt = -999;
      this.buf = {};
      this.forcePose = null; this.lockPose = false;
    }
    bp(b) { return this.buf[b] != null && this.age - this.buf[b] <= 7; }
    get s() { return this.def.scale; }
    get airborne() { return this.y > 0.01; }
    actionable() { return !!ACTIONABLE[this.state]; }

    setState(s) { this.state = s; this.st = 0; }

    hurtbox() {
      const s = this.def.scale;
      if (this.state === 'down' || this.state === 'getup' || this.state === 'dead' || this.invuln > 0 || this.hidden) return null;
      let h = 185 * s, b = this.y;
      if (this.crouching) h = 112 * s;
      if (this.state === 'special' && this.sp && this.sp.type === 'slide') h = 60 * s;
      if (this.state === 'air_hit') { b = this.y + 10; h = 120 * s; }
      return { x0: this.x - 27 * s * this.def.build, x1: this.x + 27 * s * this.def.build, y0: b, y1: b + h };
    }
    box(hb) {
      const s = this.def.scale;
      const x0 = this.facing > 0 ? this.x + hb[0] * s : this.x - (hb[0] + hb[2]) * s;
      return { x0, x1: x0 + hb[2] * s, y0: this.y + hb[1] * s, y1: this.y + (hb[1] + hb[3]) * s };
    }

    // record directional history for motion inputs (relative to facing)
    trackDir() {
      const i = this.input;
      const fwd = this.facing > 0 ? i.right : i.left;
      const back = this.facing > 0 ? i.left : i.right;
      const d = i.down ? (fwd ? 'df' : back ? 'db' : 'd') : fwd ? 'f' : back ? 'b' : i.up ? 'u' : 'n';
      const last = this.hist[this.hist.length - 1];
      if (!last || last.d !== d) this.hist.push({ d, t: this.age });
      if (this.hist.length > 12) this.hist.shift();
    }
    motion(seq, win) {
      // seq like ['d','f'] ; check the latest directions within window frames
      const h = this.hist.filter((e) => this.age - e.t <= (win || 18) && e.d !== 'n');
      let j = seq.length - 1;
      for (let i = h.length - 1; i >= 0 && j >= 0; i--) {
        const d = h[i].d;
        if (d === seq[j] || (seq[j] === 'f' && d === 'df') || (seq[j] === 'd' && (d === 'df' || d === 'db')) || (seq[j] === 'b' && d === 'db')) j--;
      }
      return j < 0;
    }

    // ---------- main update ----------
    update(opp, G) {
      this.age++;
      if (this.flash > 0) this.flash--;
      if (this.invuln > 0) this.invuln--;
      const inp = this.input;
      // input buffer: a press stays valid for a few frames (helps combos on touch screens)
      for (const b in inp.pressed) if (inp.pressed[b]) this.buf[b] = this.age;
      this.trackDir();
      const fwd = this.facing > 0 ? inp.right : inp.left;
      const back = this.facing > 0 ? inp.left : inp.right;
      const spd = this.def.speed;
      this.crouching = false;
      this.st++;
      if (this.handGlow > 0) this.handGlow = Math.max(0, this.handGlow - 0.04);

      switch (this.state) {
        case 'idle': case 'walk': case 'crouch': case 'block': {
          if (this.comboTaken && this.state !== 'block') this.comboTaken = 0;
          this.juggle = 0;
          this.faceOpp(opp);
          if (this.tryActions(opp, G, fwd, back)) break;
          // sidestep into / out of the screen: hold BLOCK + flick up / down
          if (inp.b && (inp.pressed.up || inp.pressed.down)) { this.startSidestep(inp.pressed.up ? 1 : -1, G); break; }
          // double-tap forward = dash in, double-tap back = backdash
          const fEdge = fwd && !this.prevFwd, bEdge = back && !this.prevBack;
          this.prevFwd = fwd; this.prevBack = back;
          if (fEdge) { if (this.age - (this.tapF || -99) < 13) { this.startDash(1); this.tapF = -99; break; } this.tapF = this.age; }
          if (bEdge) { if (this.age - (this.tapB || -99) < 13) { this.startDash(-1); this.tapB = -99; break; } this.tapB = this.age; }
          if (inp.up && !inp.b) {
            this.setState('jump');
            this.vy = JUMP_V; this.y = 0.1;
            this.vx = (fwd ? 5.4 : back ? -5.4 : 0) * this.facing * (0.9 + spd * 0.1);
            this.rot = 0; this.flip = fwd || back ? (fwd ? 1 : -1) : 0;
            EC.audio.play('jump');
            break;
          }
          if (inp.b) {
            if (this.state !== 'block') this.setState('block');
            this.crouching = inp.down; this.vx = 0;
            break;
          }
          if (inp.down) { if (this.state !== 'crouch') this.setState('crouch'); this.crouching = true; this.vx = 0; break; }
          if (fwd) { if (this.state !== 'walk') this.setState('walk'); this.vx = 4.3 * spd * this.facing; }
          else if (back) { if (this.state !== 'walk') this.setState('walk'); this.vx = -3.5 * spd * this.facing; }
          else { if (this.state !== 'idle') this.setState('idle'); this.vx = 0; }
          break;
        }
        case 'jump': {
          if (this.bp('p') || this.bp('k')) { this.startMove(this.bp('k') ? 'jkick' : 'jpunch'); break; }
          if (this.bp('s1') || this.bp('s2')) {
            const spec = this.bp('s1') ? this.def.s1 : this.def.s2;
            if (spec.type === 'projectile' && this.y > 60) { this.startSpecial(spec, G, opp, true); break; }
          }
          break;
        }
        case 'landing':
          this.vx *= 0.6;
          if (this.st >= this.landT) this.setState('idle');
          break;
        case 'attack': this.updateAttack(opp, G); break;
        case 'special': this.updateSpecial(opp, G); break;
        case 'super': this.updateSuper(opp, G); break;
        case 'hit':
          this.vx *= 0.86;
          // Combo Breaker: BLOCK + FORWARD while being comboed, costs half the meter
          if (this.comboTaken >= 2 && this.meter >= 50 && inp.b && fwd && this.st > 2) { this.startBreaker(opp, G); break; }
          if (--this.stun <= 0) this.setState('idle');
          break;
        case 'dash':
          if (this.st > (this.dashDir > 0 ? 14 : 16)) { this.setState('idle'); this.vx = 0; break; }
          this.vx = (this.dashDir > 0 ? 10 : -8.5) * this.facing * (1 - this.st / 22) * this.def.speed;
          if (this.dashDir < 0 && this.st < 8) this.invuln = 2;
          if (this.st % 3 === 0) EC.fx.dust(this.x, 0, 1);
          break;
        case 'sidestep':
          this.vx *= 0.7;
          if (this.st >= 2 && this.st <= 14) this.invuln = 2;
          if (this.st >= 18) this.setState('idle');
          break;
        case 'thrown':
          break;
        case 'blockstun':
          this.vx *= 0.82; this.crouching = this.blockLow;
          if (--this.stun <= 0) this.setState('block');
          break;
        case 'frozen':
          this.vx *= 0.9;
          this.tint = this.freezeTint || '#bfeaff'; this.tintAmt = 0.6;
          if (--this.stun <= 0) { this.tint = null; this.tintAmt = 0; this.freezeTint = null; this.setState('idle'); }
          break;
        case 'grabbed':
          break;
        case 'air_hit':
          this.rot += this.spinV || 0;
          break;
        case 'down':
          this.vx *= 0.8;
          if (this.ko) { this.setState('dead'); break; }
          if (this.st > 38) { this.setState('getup'); this.invuln = 22; }
          break;
        case 'getup':
          if (this.st > 18) { this.setState('idle'); this.rot = 0; }
          break;
        case 'dizzy': case 'dead': case 'victory': case 'intro': case 'victim': case 'finisher': case 'idleLock':
          this.vx *= 0.8;
          break;
        default: break;
      }

      // physics
      if (this.state !== 'grabbed' && this.state !== 'victim' && this.state !== 'finisher' && this.state !== 'thrown') {
        this.x += this.vx;
        if (this.y > 0 || this.vy > 0) {
          this.y += this.vy;
          this.vy -= GRAV * (this.state === 'air_hit' ? 0.85 : 1);
          if (this.state === 'jump' && this.flip) this.rot = this.flip * U.clamp(1 - Math.abs(this.vy) / JUMP_V, 0, 1) * 0;
          if (this.y <= 0) this.land(G);
        }
      }
      this.x = U.clamp(this.x, 50, U.STAGE_W - 50);
      this.updatePose();
    }

    faceOpp(opp) {
      if (Math.abs(opp.x - this.x) > 4) this.facing = opp.x > this.x ? 1 : -1;
    }

    tryActions(opp, G, fwd, back) {
      const inp = this.input, bp = (b) => this.bp(b);
      if (bp('su') || (bp('s1') && inp.held.s2) || (bp('s2') && inp.held.s1)) {
        if (this.meter >= 100) { this.startSuper(G, opp); return true; }
      }
      // throw: BLOCK + PUNCH up close (hold back to throw behind you)
      if (bp('p') && inp.b) { this.startThrow(opp, G, back); return true; }
      // motion inputs: ↓→ + P = special 1 ; ←→ + K = special 2 ; ↓← + P = special 3
      if (bp('p') && this.motion(['d', 'f'])) { this.startSpecial(this.def.s1, G, opp); return true; }
      if (bp('p') && this.motion(['d', 'b']) && this.def.s3) { this.startSpecial(this.def.s3, G, opp); return true; }
      if (bp('k') && this.motion(['b', 'f'])) { this.startSpecial(this.def.s2, G, opp); return true; }
      if (bp('s1')) { this.startSpecial(this.def.s1, G, opp); return true; }
      if (bp('s2')) { this.startSpecial(this.def.s2, G, opp); return true; }
      if (bp('s3') && this.def.s3) { this.startSpecial(this.def.s3, G, opp); return true; }
      if (bp('p')) { this.startMove(inp.down ? 'upper' : fwd ? 'power' : 'jab'); return true; }
      if (bp('k')) { this.startMove(inp.down ? 'sweep' : fwd ? 'round' : 'kick'); return true; }
      void back;
      return false;
    }

    startMove(name) {
      const m = MOVES[name];
      this.move = m; this.moveName = name; this.mt = 0; this.hasHit = false; this.contact = false;
      this.buf = {};
      if (!m.air) this.vx = 0;
      this.setState('attack');
      EC.audio.play('whoosh', m.heavy ? 1.4 : 1);
      if (m.heavy ? Math.random() < 0.75 : Math.random() < 0.22) EC.audio.voice(m.heavy ? 'effort' : 'hup', this);
    }

    // ---------- movement options ----------
    startDash(dir) {
      this.dashDir = dir; this.setState('dash'); this.buf = {};
      EC.audio.play('dash');
      if (Math.random() < 0.3) EC.audio.voice('hup', this);
    }
    startSidestep(dir, G) {
      this.setState('sidestep'); this.ssDir = dir; this.buf = {};
      EC.audio.play('dash');
      if (G.sidestep) G.sidestep(this, dir);
    }
    startThrow(opp, G, backThrow) {
      this.sp = { type: 'throw', t: 0, back: !!backThrow, spec: { dmg: 110, name: 'Throw' } };
      this.move = null; this.buf = {};
      this.setState('special');
      this.vx = 0;
      EC.audio.play('grab');
    }
    startBreaker(opp, G) {
      this.meter -= 50;
      this.sp = { type: 'breaker', t: 0, spec: { name: 'Breaker' } };
      this.setState('special'); this.invuln = 20; this.comboTaken = 0;
      EC.audio.play('breaker'); EC.audio.voice('effort', this, true);
      G.flash(0.5, this.pal.glow.l); G.shake(10);
      const J = this.J; const cx = J ? J.neck.x : this.x, cy = J ? J.neck.y + 30 : -120;
      EC.fx.ring(cx, cy, 200, this.pal.glow.b, 22, 6); EC.fx.burst(cx, cy, this.def.element, 40, 12);
      G.labelAt(this, 'BREAKER!', '#ffffff');
      if (opp.state !== 'down' && opp.state !== 'dead') {
        opp.sp = null; opp.move = null; opp.alpha = 1; opp.xscale = 1;
        opp.setState('air_hit'); opp.y = Math.max(opp.y, 1); opp.vy = 9; opp.vx = 9 * (opp.x > this.x ? 1 : -1); opp.spinV = 0.05;
      }
    }

    updateAttack(opp, G) {
      const m = this.move;
      this.mt++;
      if (m.crouchy && this.mt < m.st + m.ac + m.rc * (m.crouchy)) this.crouching = true;
      if (!m.air) this.vx *= 0.7;
      if (this.mt >= m.st && this.mt < m.st + m.ac && !this.hasHit) {
        const r = this.hitCheck(opp, this.box(m.hb), {
          dmg: m.dmg * this.def.power, lvl: m.lvl, hs: m.hs, bs: m.bs, push: m.push, heavy: m.heavy,
          launch: m.launch, knock: m.knock, trip: m.trip, elem: 'hit',
        }, G);
        if (r) { this.hasHit = true; this.contact = true; }
      }
      // chains & special cancels
      if (this.contact && this.mt >= m.st) {
        const bp = (b) => this.bp(b);
        if (bp('s1') || (bp('p') && this.motion(['d', 'f']))) { this.startSpecial(this.def.s1, G, opp); return; }
        if (bp('s2') || (bp('k') && this.motion(['b', 'f']))) { this.startSpecial(this.def.s2, G, opp); return; }
        if (m.chain) {
          if (bp('p') && m.chain.p) { this.startMove(m.chain.p); return; }
          if (bp('k') && m.chain.k) { this.startMove(m.chain.k); return; }
        }
      }
      if (!m.air && this.mt >= m.st + m.ac + m.rc) { this.move = null; this.setState(m.crouchy ? 'crouch' : 'idle'); }
    }

    land(G) {
      this.y = 0; this.vy = 0;
      if (this.state === 'air_hit') {
        this.setState('down'); this.rot = 0; this.vx *= 0.4;
        EC.fx.dust(this.x, 0, 10); EC.audio.play('fall');
        G.shake(this.ko ? 12 : 6);
        return;
      }
      if (this.state === 'special' && this.sp) { this.sp.landed = true; return; }
      this.rot = 0;
      this.landT = this.state === 'attack' ? 6 : 3;
      this.move = null;
      this.setState('landing');
      EC.audio.play('land');
      EC.fx.dust(this.x, 0, 4);
    }

    // ---------- hit resolution ----------
    hitCheck(opp, box, h, G) {
      const hb = opp.hurtbox();
      if (!hb) return null;
      if (box.x1 < hb.x0 || box.x0 > hb.x1 || box.y1 < hb.y0 || box.y0 > hb.y1) return null;
      const cx = (Math.max(box.x0, hb.x0) + Math.min(box.x1, hb.x1)) / 2;
      const cy = -((Math.max(box.y0, hb.y0) + Math.min(box.y1, hb.y1)) / 2);
      return opp.receive(h, this, G, cx, cy);
    }

    canBlock(lvl) {
      if (lvl === 'unblockable') return false;
      if (lvl === 'low') return this.crouching;
      if (lvl === 'over') return !this.crouching;
      return true;
    }

    receive(h, att, G, cx, cy) {
      if (this.invuln > 0 || this.state === 'down' || this.state === 'getup' || this.state === 'dead') return null;
      const dir = att.x < this.x ? 1 : -1; // push direction
      const blocking = (this.state === 'block' || this.state === 'blockstun') && this.canBlock(h.lvl);
      if (blocking) {
        const chip = h.special ? h.dmg * (h.chip || 0.12) : 0;
        this.hp = Math.max(1, this.hp - chip);
        this.blockLow = this.crouching;
        this.setState('blockstun'); this.stun = h.bs || 10;
        this.vx = (h.push || 5) * 0.9 * dir;
        att.vx = att.airborne ? att.vx : -(h.push || 5) * 0.4 * dir;
        this.meter = Math.min(100, this.meter + 4);
        att.meter = Math.min(100, att.meter + 2);
        EC.fx.blockSpark(cx, cy, dir);
        EC.audio.play('impact', { blocked: true, armor: this.def.id === 'oryn' || this.def.id === 'torrak' });
        if (Math.random() < 0.15) EC.audio.voice('grunt', this);
        G.hitstop(4);
        return 'block';
      }
      if (this.state === 'sidestep' || this.state === 'thrown') return null;
      if (this.state === 'air_hit' && this.juggle >= 4) return null;
      const scale = Math.max(0.35, 1 - this.comboTaken * 0.09);
      const dmg = Math.round(h.dmg * scale * (att.dmgMul || 1) * (this.def.boss ? 0.92 : 1));
      this.hp -= dmg;
      this.comboTaken++;
      this.lastHitAt = this.age;
      this.flash = 7;
      this.dmgDelay = 30;
      if (this.state === 'frozen') { this.tint = null; this.tintAmt = 0; EC.audio.play('shatter'); }
      att.meter = Math.min(100, att.meter + (h.special ? 5 : 7));
      this.meter = Math.min(100, this.meter + 5);
      // boss armour: light hits do damage but don't interrupt the boss
      if (this.armor && this.hp > 0 && !h.heavy && !h.launch && !h.knock && !h.trip && dmg < 80 && Math.random() < 0.5) {
        EC.fx.hitSpark(cx, cy, -dir, false, 'hollow');
        EC.audio.play('impact', { blocked: true, armor: true });
        G.hitstop(4); G.onHit(att, this, dmg);
        if (this.comboTaken === 1) G.labelAt(this, 'ARMOR', '#ff5a6e');
        return 'hit';
      }
      if (this.sp && this.sp.victim) { this.sp.victim.setState('air_hit'); this.sp.victim = null; }
      this.sp = null; this.move = null; this.handGlow = 0; this.alpha = 1; this.xscale = 1;
      const heavy = h.heavy || dmg >= 80;
      EC.fx.hitSpark(cx, cy, -dir, heavy, h.elem && h.elem !== 'hit' ? h.elem : 'hit');
      if (h.elem && h.elem !== 'hit') EC.fx.burst(cx, cy, h.elem, 14, 7);
      const bloodKind = this.def.blood || 'red';
      const bleeds = bloodKind !== 'dust';
      EC.audio.play('impact', { heavy, kick: !!(att.moveName && /kick|round|sweep|jk/.test(att.moveName)), blood: bleeds && G.settings.blood !== false && (heavy || Math.random() < 0.5) });
      // blood / dust spray from the impact point
      EC.fx.blood(cx, cy, dir, heavy ? 22 : 9, bloodKind, heavy ? 1.2 : 0.8);
      if (heavy && this.J) EC.fx.blood(this.J.head.x, this.J.head.y + 6, dir, 8, bloodKind, 0.9);
      // vocal reactions
      const willKO = this.hp <= 0;
      if (willKO) EC.audio.voice('ko', this, true);
      else if (h.launch || h.knock || dmg >= 100) EC.audio.voice('scream', this, true);
      else if (heavy) EC.audio.voice('pain', this, true);
      else if (Math.random() < 0.7) EC.audio.voice('grunt', this);
      if (this.comboTaken === 4 || h.launch) EC.audio.crowd('ooh');
      G.hitstop(heavy ? 9 : 6);
      G.shake(heavy ? 9 : 4);
      if (G.hitLight) G.hitLight(cx, cy, heavy, h.elem);
      G.onHit(att, this, dmg);
      if (this.hp <= 0) {
        this.hp = 0; this.ko = true;
        EC.fx.blood(cx, cy, dir, 40, bloodKind, 1.5);
        EC.audio.crowd('aah');
        this.setState('air_hit'); this.vy = 11; this.vx = 7 * dir; this.y = Math.max(this.y, 1); this.spinV = -0.12 * dir * -1;
        return 'hit';
      }
      if (h.grab) return 'hit';
      if (h.freeze && !this.airborne) {
        this.setState('frozen'); this.stun = h.freeze; this.vx = 2 * dir;
        return 'hit';
      }
      if (h.launch || h.knock || h.trip || this.airborne || this.state === 'air_hit') {
        this.setState('air_hit'); this.juggle++;
        if (h.launch) { this.vy = h.launch[0]; this.vx = h.launch[1] * dir; }
        else if (h.knock) { this.vy = h.knock[0]; this.vx = h.knock[1] * dir; }
        else if (h.trip) { this.vy = 6; this.vx = 1.5 * dir; }
        else { this.vy = Math.max(this.vy, 7); this.vx = 3.5 * dir; }
        this.y = Math.max(this.y, 1);
        this.spinV = (h.launch ? 0.06 : 0.03) * dir;
        return 'hit';
      }
      this.setState('hit');
      this.hitLow = h.lvl === 'low' || this.crouching;
      this.stun = h.hs || 14;
      this.vx = (h.push || 5) * dir;
      if (att.y === 0 && Math.abs(att.x - this.x) < 90) att.vx = -(h.push || 5) * 0.3 * dir;
      return 'hit';
    }

    // ---------- specials ----------
    startSpecial(spec, G, opp, air) {
      if (!spec) return;
      if (spec.type === 'projectile' && this.projOut > 0) {
        // allow one projectile at a time; fall back to a normal attack
        this.startMove('power');
        return;
      }
      this.sp = { spec, type: spec.type, t: 0, air: !!air, hits: 0, landed: false };
      this.move = null; this.buf = {};
      this.setState('special');
      if (!air && spec.type !== 'slam') this.vx = 0;
      this.handGlow = 0.2;
      this.hasHit = false;
      G.onSpecial(this, spec);
      EC.audio.voice('effort', this, true);
    }

    spHit(opp, G, hb, extra) {
      const spec = this.sp.spec;
      return this.hitCheck(opp, this.box(hb), Object.assign({
        dmg: spec.dmg * this.def.power, lvl: 'mid', hs: 18, bs: 14, push: 8, heavy: true, special: true, elem: this.def.element,
      }, extra || {}), G);
    }

    updateSpecial(opp, G) {
      const sp = this.sp; if (!sp) { this.setState('idle'); return; }
      sp.t++;
      const t = sp.t, el = this.def.element, s = this.def.scale;
      const J = this.J;
      switch (sp.type) {
        case 'projectile': {
          this.handGlow = Math.min(1, t / 10);
          if (sp.air) { this.vy = Math.max(this.vy, -1); }
          if (t === 10) this.fireProjectile(G, sp.spec);
          if (sp.spec.proj === 'dagger' && (t === 14 || t === 18)) this.fireProjectile(G, sp.spec, true);
          if (J && t < 10 && G.frame % 2 === 0) EC.fx.trail(J.hdF.x, J.hdF.y, el, 6);
          if (sp.air) { if (sp.landed || this.y <= 0) { this.sp = null; this.y = 0; this.setState('landing'); this.landT = 8; } }
          else if (t >= 30) this.endSpecial();
          break;
        }
        case 'rising': {
          if (t < 4) { this.invuln = 6; this.crouching = true; }
          if (t === 4) { this.vy = 17.5; this.y = 1; this.vx = 3.2 * this.facing; EC.audio.play(el === 'blade' ? 'blade' : el); }
          if (t >= 4 && t < 20) {
            if (t === 12) this.hasHit = false;
            if (!this.hasHit) {
              const r = this.spHit(opp, G, [-6, 50, 70, 150], { launch: [14, 3.5], lvl: 'mid', dmg: sp.spec.dmg * 0.55 * this.def.power });
              if (r) this.hasHit = true;
            }
          }
          if (J && G.frame % 1 === 0 && t > 3 && t < 26) EC.fx.trail(J.hdF.x, J.hdF.y, el, 8);
          if (sp.landed) { this.sp = null; this.setState('landing'); this.landT = 16; }
          break;
        }
        case 'dash': {
          if (t < 8) { this.vx = -1 * this.facing; this.handGlow = t / 8; }
          if (t === 8) EC.audio.play(el === 'blade' ? 'blade' : el === 'stone' ? 'stone' : 'whoosh', 1.5);
          if (t >= 8 && t < 24) {
            this.vx = 15 * this.facing * (0.9 + this.def.speed * 0.1);
            if (!this.hasHit) {
              const r = this.spHit(opp, G, [-10, 30, 80, 140], { knock: [9, 7] });
              if (r) { this.hasHit = true; if (r === 'hit') this.vx = 2 * this.facing; }
            }
            if (J) { EC.fx.trail(this.x - this.facing * 20, -90 * s, el, 12); if (el === 'blade') EC.fx.trail(J.hdF.x, J.hdF.y, el, 6); }
          }
          if (t >= 24) this.vx *= 0.75;
          if (t >= 40) this.endSpecial();
          break;
        }
        case 'slide': {
          if (t === 6) EC.audio.play('ice');
          if (t >= 6 && t < 24) {
            this.vx = 13 * this.facing; this.crouching = true;
            if (!this.hasHit) { const r = this.spHit(opp, G, [0, 0, 96, 46], { lvl: 'low', trip: true }); if (r) this.hasHit = true; }
            if (G.frame % 2 === 0) EC.fx.burst(this.x, -6, el, 2, 3, { g: 0.05, dir: -Math.PI / 2, spread: 1 });
          }
          if (t >= 24) { this.vx *= 0.7; this.crouching = true; }
          if (t >= 38) this.endSpecial();
          break;
        }
        case 'teleport': {
          if (t < 12) { this.alpha = 1 - t / 12; this.invuln = 4; if (t === 1) { EC.audio.play('void'); EC.fx.burst(this.x, -100 * s, el, 24, 6); } }
          if (t === 12) {
            let nx = opp.x + (opp.x > this.x ? 95 : -95);
            if (nx < 70 || nx > U.STAGE_W - 70) nx = opp.x + (opp.x > this.x ? -95 : 95);
            this.x = U.clamp(nx, 60, U.STAGE_W - 60); this.y = 0;
            this.faceOpp(opp);
            EC.fx.burst(this.x, -100 * s, el, 24, 6);
          }
          if (t > 12 && t <= 18) { this.alpha = (t - 12) / 6; this.invuln = 2; }
          if (t >= 18 && t < 24 && !this.hasHit) {
            const r = this.spHit(opp, G, [10, 70, 90, 100], { knock: [8, 6], lvl: 'mid' });
            if (r) this.hasHit = true;
          }
          if (t === 18) EC.audio.play('whoosh', 1.4);
          if (t >= 40) { this.alpha = 1; this.endSpecial(); }
          break;
        }
        case 'slam': {
          if (t === 6) { this.vy = 15; this.y = 1; this.vx = U.clamp((opp.x - this.x) / 32, -7, 7); EC.audio.play('jump'); }
          if (t > 6 && this.vy < 3 && !sp.dive && this.y > 0) { sp.dive = true; this.vy = -22; this.vx = 0; }
          if (sp.landed && !sp.boom) {
            sp.boom = t; this.vx = 0;
            G.shake(14); EC.audio.play('stone');
            EC.fx.dust(this.x, 0, 24, '#8a7a6a');
            EC.fx.ring(this.x, 0, 160, this.pal.glow.b, 22, 5, true);
            EC.fx.burst(this.x, -10, el === 'void' ? 'hollow' : 'stone', 30, 10, { dir: -Math.PI / 2, spread: 1.2 });
            // quake wave both sides
            G.spawnProjectile({ owner: this, x: this.x + 40 * this.facing, y: 10, vx: 9 * this.facing, kind: 'quake', elem: el, dmg: sp.spec.dmg * 0.8 * this.def.power, w: 70, h: 40, life: 40, lvl: 'low', trip: true });
            const hb = opp.hurtbox();
            if (hb && !opp.airborne && Math.abs(opp.x - this.x) < 150 * s) {
              this.hitCheck(opp, { x0: this.x - 150 * s, x1: this.x + 150 * s, y0: 0, y1: 60 }, { dmg: sp.spec.dmg * this.def.power, lvl: 'low', trip: true, heavy: true, special: true, elem: el, hs: 18, bs: 14, push: 8 }, G);
            }
          }
          if (sp.dive && !sp.landed && !this.hasHit) {
            const r = this.spHit(opp, G, [-30, -10, 90, 90], { knock: [9, 6], lvl: 'over' });
            if (r) this.hasHit = true;
          }
          if (sp.boom && t - sp.boom > 22) { this.sp = null; this.setState('idle'); }
          if (t > 120) { this.sp = null; this.setState('idle'); }
          break;
        }
        case 'grab': {
          if (t >= 5 && t <= 9 && !sp.victim) {
            const dx = Math.abs(opp.x - this.x);
            if (dx < 110 * s && !opp.airborne && opp.hurtbox() && opp.state !== 'air_hit') {
              sp.victim = opp; opp.setState('grabbed'); opp.comboTaken++;
              opp.vx = 0; EC.audio.play('drain');
              G.onHit(this, opp, 0);
            }
          }
          if (sp.victim) {
            const v = sp.victim;
            this.handGlow = 1;
            v.x = this.x + this.facing * 78 * s; v.y = Math.min(40, v.y + 2);
            v.rp = R.lerpPose(v.rp, P.hit, 0.3);
            const per = (sp.spec.dmg * this.def.power) / 46;
            v.hp = Math.max(1, v.hp - per); v.dmgDelay = 30;
            this.hp = Math.min(this.maxHp, this.hp + 1.1);
            if (t % 8 === 0) { v.flash = 4; G.shake(3); }
            if (v.J && J && G.frame % 2 === 0) {
              EC.fx.add({ x: v.J.neck.x, y: v.J.neck.y + 20, vx: (J.neck.x - v.J.neck.x) / 18 + U.rand(-1, 1), vy: (J.neck.y - v.J.neck.y) / 18 + U.rand(-2, 2), life: 18, size: U.rand(3, 6), color: U.choice(EC.ELEM.bone), type: 'glow', add: true, drag: 1 });
            }
            if (t >= 56) {
              v.y = Math.max(v.y, 1);
              v.setState('air_hit'); v.vy = 8; v.vx = 5 * this.facing; v.spinV = 0.04 * this.facing;
              if (v.hp <= 1 && G.isKOable) { v.hp = 0; }
              sp.victim = null;
              G.checkKO(v);
              this.endSpecial();
            }
          } else if (t >= 32) this.endSpecial();
          break;
        }
        case 'spin': {
          if (t >= 6 && t < 48) {
            this.xscale = Math.cos(t * 0.55); this.spinA = t * 0.55;
            this.vx = 3 * this.facing;
            if ((t - 6) % 8 === 0) { this.hasHit = false; EC.audio.play(el === 'water' ? 'water' : 'whoosh', 1.2); }
            if (!this.hasHit) {
              const last = t >= 40;
              const r = this.hitCheck(opp, { x0: this.x - 80 * s, x1: this.x + 80 * s, y0: this.y + 20, y1: this.y + 170 * s }, {
                dmg: sp.spec.dmg * this.def.power, lvl: 'mid', hs: 12, bs: 8, push: last ? 10 : 1, special: true, chip: 0.2, elem: el, knock: last ? [8, 7] : null,
              }, G);
              if (r) { this.hasHit = true; if (r === 'hit' && !last) opp.x += (this.x + this.facing * 60 - opp.x) * 0.3; }
            }
            if (G.frame % 2 === 0) EC.fx.burst(this.x + U.rand(-60, 60), -U.rand(20, 160) * s, el, 2, 4);
          }
          if (t >= 48) { this.xscale = 1; this.spinA = 0; this.vx *= 0.7; }
          if (t >= 62) this.endSpecial();
          break;
        }
        // ---- third specials and system moves ----
        case 'palm': {
          this.handGlow = Math.min(1.4, t / 8);
          if (t < 9) this.vx = 0;
          if (t === 9) { this.vx = 4 * this.facing; EC.audio.play(el); }
          if (t >= 9 && t < 14 && !this.hasHit) {
            const r = this.spHit(opp, G, [10, 70, 74, 90], { knock: [10, 12] });
            if (r) { this.hasHit = true; if (J) { EC.fx.burst(J.hdF.x, J.hdF.y, el, 40, 12); EC.fx.ring(J.hdF.x, J.hdF.y, 120, this.pal.glow.b, 16, 5); } }
          }
          if (t === 10 && J) EC.fx.burst(J.hdF.x, J.hdF.y, el, 16, 6);
          if (t >= 34) this.endSpecial();
          break;
        }
        case 'trap': {
          this.handGlow = Math.min(1, t / 10);
          if (t === 12) {
            const tx = U.clamp(opp.x, 80, U.STAGE_W - 80);
            G.spawnProjectile({ owner: this, x: tx, y: 4, vx: 0, kind: 'snare', elem: el, dmg: sp.spec.dmg * this.def.power, w: 70, h: 40, life: 300, lvl: 'low', delay: 22, stationary: true, root: 70 });
            EC.audio.play('void');
          }
          if (t >= 30) this.endSpecial();
          break;
        }
        case 'lob': {
          this.handGlow = Math.min(1, t / 10);
          if (t === 12) {
            const dist = U.clamp(Math.abs(opp.x - this.x), 120, 700);
            const vy = 11, g = 0.45, tf = (2 * vy) / g;
            G.spawnProjectile({ owner: this, x: this.x + this.facing * 40, y: 150 * this.def.scale, vx: this.facing * dist / tf, vy, g, kind: 'boulder', elem: 'stone', dmg: sp.spec.dmg * this.def.power, w: 56, h: 56, life: 160, lvl: 'over', knock: [8, 5] });
            EC.audio.play('stone');
          }
          if (t >= 32) this.endSpecial();
          break;
        }
        case 'erupt': {
          this.handGlow = Math.min(1.2, t / 10);
          if (t === 10) {
            G.spawnProjectile({ owner: this, x: U.clamp(opp.x, 80, U.STAGE_W - 80), y: 70, vx: 0, kind: sp.spec.proj || 'icespire', elem: el, dmg: sp.spec.dmg * this.def.power, w: 80, h: 150, life: 70, lvl: 'mid', delay: 30, stationary: true, launch: [15, 1] });
          }
          if (t >= 34) this.endSpecial();
          break;
        }
        case 'field': {
          this.handGlow = 1.3; this.vx = 0;
          if (t >= 8 && t < 44) {
            if ((t - 8) % 12 === 0) { this.hasHit = false; EC.audio.play('lightning'); }
            if (!this.hasHit) {
              const r = this.hitCheck(opp, { x0: this.x - 120, x1: this.x + 120, y0: 0, y1: 200 }, { dmg: sp.spec.dmg * this.def.power, lvl: 'mid', hs: 14, bs: 8, push: 4, special: true, elem: el, chip: 0.2, knock: t >= 32 ? [8, 7] : null }, G);
              if (r) this.hasHit = true;
            }
            if (G.frame % 2 === 0) { const a = Math.random() * 6.28; EC.fx.add({ x: this.x + Math.cos(a) * 110, y: -100 + Math.sin(a) * 100, vx: 0, vy: 0, life: 8, size: 2.5, color: '#ffffff', type: 'line', add: true }); EC.fx.burst(this.x, -100, el, 3, 8); }
          }
          if (t >= 56) this.endSpecial();
          break;
        }
        case 'groundwave': {
          this.handGlow = Math.min(1, t / 10);
          if (t === 12) {
            G.spawnProjectile({ owner: this, x: this.x + this.facing * 50, y: 20, vx: 8 * this.facing, kind: 'spikes', elem: el, dmg: sp.spec.dmg * this.def.power, w: 70, h: 60, life: 70, lvl: 'low', launch: [12, 2] });
            EC.audio.play('bone');
          }
          if (t >= 32) this.endSpecial();
          break;
        }
        case 'throw': {
          if (t >= 4 && t <= 7 && !sp.victim) {
            const dx = Math.abs(opp.x - this.x);
            const ok = dx < 100 * s && !opp.airborne && opp.invuln <= 0 && ['idle', 'walk', 'crouch', 'block', 'blockstun', 'hit', 'landing', 'dash'].includes(opp.state);
            if (ok) {
              sp.victim = opp; opp.setState('thrown'); opp.sp = null; opp.move = null; opp.vx = 0;
              opp.facing = -this.facing; sp.sx = opp.x; sp.t0 = t;
              EC.audio.play('grab'); EC.audio.voice('effort', this, true); EC.audio.voice('pain', opp, true);
            }
          }
          if (sp.victim) {
            const v = sp.victim, k = (t - sp.t0) / 30;
            if (k <= 1) {
              // lift the victim over (back throw) or hurl forward
              const end = sp.back ? this.x - this.facing * 110 : this.x + this.facing * 150;
              v.x = U.lerp(this.x + this.facing * 60, end, U.easeInOut(k));
              v.y = Math.sin(k * Math.PI) * (sp.back ? 150 : 90) + 1;
              v.rot = (sp.back ? -1 : 1) * this.facing * k * Math.PI * 1.1;
              v.forcePose = 'tumble';
            } else {
              v.y = 1; v.vy = 4; v.vx = (sp.back ? -2 : 3) * this.facing; v.rot = 0;
              v.setState('air_hit'); v.spinV = 0;
              v.hp -= Math.round(sp.spec.dmg * this.def.power * (this.dmgMul || 1)); v.comboTaken++; v.flash = 8; v.dmgDelay = 30;
              if (v.hp <= 0) { v.hp = 0; v.ko = true; }
              EC.audio.play('bodyfall'); EC.audio.play('impact', { heavy: true, blood: v.def.blood !== 'dust' });
              EC.audio.voice(v.ko ? 'ko' : 'scream', v, true); EC.audio.crowd('ooh');
              EC.fx.blood(v.x, -60, this.facing, 20, v.def.blood || 'red', 1);
              EC.fx.dust(v.x, 0, 16); G.shake(12); G.hitstop(8);
              G.onHit(this, v, sp.spec.dmg);
              if (sp.back) { this.facing *= -1; }
              sp.victim = null; sp.done = t;
            }
            this.forcePose = null;
          }
          if (!sp.victim && !sp.done && t >= 24) this.endSpecial();
          if (sp.done && t - sp.done > 16) this.endSpecial();
          break;
        }
        case 'breaker': {
          this.vx *= 0.8;
          if (t >= 22) this.endSpecial();
          break;
        }
        default: this.endSpecial();
      }
    }
    endSpecial() { this.sp = null; this.alpha = 1; this.xscale = 1; this.spinA = 0; this.setState('idle'); }

    fireProjectile(G, spec, extra) {
      const s = this.def.scale;
      const kind = spec.proj;
      const y = (this.sp && this.sp.air) ? this.y + 60 * s : (kind === 'bolt' ? 120 : 100) * s;
      const p = {
        owner: this, x: this.x + this.facing * 60 * s, y, vx: spec.speed * this.facing, vy: 0,
        kind, elem: this.def.element, dmg: (extra ? spec.dmg * 0.45 : spec.dmg) * this.def.power, w: 46, h: 36, life: 150,
        lvl: 'mid', freeze: spec.freeze || 0, t: 0, extra: !!extra,
      };
      if (kind === 'dagger') { p.w = 40; p.h = 14; p.dmg = spec.dmg * 0.5 * this.def.power; p.y += extra ? (this.sp.t === 14 ? 20 : -14) : 0; }
      if (kind === 'bolt') { p.w = 90; p.h = 20; }
      if (kind === 'water') { p.w = 64; p.h = 56; p.knock = [7, 7]; }
      if (kind === 'void') { p.w = 60; p.h = 60; p.vx *= 0.6; p.accel = 1.04; }
      if (kind === 'crescent') { p.w = 70; p.h = 60; p.knock = [7, 6]; }
      if (this.sp && this.sp.air) { p.vy = -4; }
      G.spawnProjectile(p);
      if (!extra) EC.audio.play(this.def.element === 'void' ? 'void' : this.def.element);
      this.handGlow = 1;
    }

    // ---------- super move ----------
    startSuper(G, opp) {
      this.meter = 0; this.buf = {};
      this.sp = { type: 'super', t: 0 };
      this.setState('super');
      this.vx = 0;
      G.onSuper(this, opp);
    }
    updateSuper(opp, G) {
      const sp = this.sp; sp.t++;
      const t = sp.t;
      this.handGlow = Math.min(1.6, t / 20);
      this.invuln = 3;
      if (t < 40 && this.J && G.frame % 1 === 0) {
        const a = Math.random() * 6.28, r = 120;
        EC.fx.add({ x: this.x + Math.cos(a) * r, y: -100 * this.def.scale + Math.sin(a) * r, vx: -Math.cos(a) * 5, vy: -Math.sin(a) * 5, life: 22, size: U.rand(3, 6), color: U.choice(EC.ELEM[this.def.element] || EC.ELEM.hit), type: 'glow', add: true, drag: 1 });
      }
      if (t === 40) {
        G.spawnProjectile({
          owner: this, x: this.x + this.facing * 50, y: 70 * this.def.scale, vx: 21 * this.facing, kind: 'beam', elem: this.def.element,
          dmg: 250 * this.def.power, w: 170, h: 150, life: 90, lvl: 'mid', chip: 0.3, knock: [12, 9], heavy: true,
        });
        EC.audio.play('boom'); EC.audio.play(this.def.element);
        G.shake(16);
      }
      if (t >= 66) { this.sp = null; this.setState('idle'); }
    }

    // ---------- animation ----------
    updatePose() {
      let target, k = 0.3;
      const t = this.st;
      switch (this.state) {
        case 'idle': case 'intro0': {
          target = P.idle.slice();
          const br = Math.sin(this.age * 0.07) * 2;
          target[1] += br; target[5] += br * 0.6; target[7] += br * 0.6; target[2] += Math.sin(this.age * 0.035) * 0.03;
          break;
        }
        case 'walk': {
          this.walkPh += Math.abs(this.vx) * 0.075;
          const ph = this.walkPh, dirS = Math.sign(this.vx * this.facing) || 1;
          target = P.idle.slice();
          target[8] = 6 + Math.sin(ph) * 26 * dirS; target[9] = -Math.max(0, Math.cos(ph)) * 14;
          target[10] = -6 - Math.sin(ph) * 26 * dirS; target[11] = -Math.max(0, -Math.cos(ph)) * 14;
          target[1] += Math.abs(Math.cos(ph)) * -3 + 2;
          target[2] += dirS > 0 ? 0.08 : -0.06;
          k = 0.4;
          break;
        }
        case 'crouch': target = P.crouch; k = 0.4; break;
        case 'block': target = this.crouching ? P.cblock : P.block; k = 0.5; break;
        case 'blockstun': target = this.crouching ? P.cblock : P.block; k = 0.6; break;
        case 'jump': {
          const ph = U.clamp(1 - this.vy / JUMP_V, 0, 2);
          target = R.lerpPose(P.jump, P.tuck, ph < 1 ? ph : 2 - ph);
          k = 0.35;
          if (this.flip) this.rot = this.flip * Math.PI * 2 * U.clamp((JUMP_V - this.vy) / (2 * JUMP_V), 0, 1) * this.facing;
          break;
        }
        case 'landing': target = P.crouch; this.rot = 0; k = 0.5; break;
        case 'attack': target = poseAt(this.move.keys, this.mt); k = 0.6; if (!this.move.air) this.rot = 0; else this.rot = 0; break;
        case 'hit': target = this.hitLow ? P.hitLow : P.hit; k = 0.6; break;
        case 'frozen': target = this.rp; break;
        case 'grabbed': target = P.hit; k = 0.5; break;
        case 'thrown': target = P.tumble; k = 0.4; break;
        case 'dash': target = this.dashDir > 0 ? P.dash : P.hit; k = 0.45; break;
        case 'sidestep': target = P.crouch; k = 0.4; break;
        case 'air_hit': target = P.tumble; k = 0.35; break;
        case 'down': case 'dead': target = P.down; this.rot *= 0.7; k = 0.35; break;
        case 'getup': target = t < 10 ? P.crouch : P.idle; k = 0.25; this.rot = 0; break;
        case 'dizzy': {
          target = P.dizzy.slice();
          target[0] += Math.sin(this.age * 0.05) * 10; target[2] += Math.sin(this.age * 0.05) * 0.18; target[3] += Math.sin(this.age * 0.07) * 0.3;
          k = 0.2; break;
        }
        case 'victory': {
          target = P.victory.slice();
          target[5] += Math.sin(this.age * 0.15) * 6; k = 0.2; break;
        }
        case 'intro': target = this.st < 50 ? P.charge : P.idle; k = 0.12; break;
        case 'super': target = this.sp && this.sp.t < 40 ? P.charge : P.castE; k = 0.35; break;
        case 'special': {
          const sp = this.sp; const st = sp ? sp.t : 0;
          k = 0.5;
          switch (sp && sp.type) {
            case 'projectile': target = sp.air ? (st < 10 ? P.tuck : P.castE) : poseAt([[0, 'castW'], [9, 'castE'], [22, 'castE'], [30, 'idle']], st); break;
            case 'rising': target = st < 4 ? P.crouch : P.rise; break;
            case 'dash': target = st < 8 ? P.castW : st < 26 ? P.dash : P.idle; break;
            case 'slide': target = st < 6 ? P.crouch : st < 26 ? P.slide : P.crouch; break;
            case 'teleport': target = st < 12 ? P.castW : st < 18 ? P.kickW : st < 30 ? P.kickE : P.idle; break;
            case 'slam': target = st < 6 ? P.crouch : sp.boom ? P.crouch : sp.dive ? P.slamD : P.slamA; break;
            case 'grab': target = sp.victim ? P.grab : st < 20 ? P.grab : P.idle; break;
            case 'spin': target = P.spin; break;
            case 'palm': target = st < 9 ? P.castW : st < 22 ? P.castE : P.idle; break;
            case 'trap': case 'erupt': case 'groundwave': target = st < 10 ? P.castW : st < 24 ? P.slamD : P.idle; break;
            case 'lob': target = st < 12 ? P.slamA : st < 24 ? P.castE : P.idle; break;
            case 'field': target = P.charge; break;
            case 'throw': target = sp.victim ? (sp.back ? P.charge : P.grab) : st < 14 ? P.grab : P.idle; break;
            case 'breaker': target = P.castE; break;
            default: target = P.idle;
          }
          break;
        }
        case 'finisher': case 'victim': case 'idleLock':
          target = this.lockPose ? this.rp : (this.forcePose && P[this.forcePose]) ? P[this.forcePose] : P.idle; k = 0.25; break;
        default: target = P.idle;
      }
      this.rp = R.lerpPose(this.rp, target, k, this.rp);
      // facial expression for the 3D models
      const st2 = this.state;
      this.expr = (st2 === 'dead') ? 'ko' : (st2 === 'hit' || st2 === 'air_hit' || st2 === 'grabbed' || st2 === 'thrown' || st2 === 'down' || st2 === 'frozen' || st2 === 'blockstun' || st2 === 'victim') ? 'pain'
        : st2 === 'dizzy' ? 'cry' : st2 === 'victory' ? 'smile' : (st2 === 'attack' || st2 === 'special' || st2 === 'super' || st2 === 'finisher') ? 'fierce' : 'neutral';
      if (this.flash > 0 && this.expr === 'neutral') this.expr = 'pain';
      this.J = this.solveJ();
      R.updateCloth(this, this.J);
    }
    solveJ() {
      if (!this.rot) return R.solve(this);
      // rotate the whole body around the waist for flips / tumbles
      const J = R.solve(this);
      const px = this.x, py = -this.y - 90 * this.def.scale;
      const c = Math.cos(this.rot), sn = Math.sin(this.rot);
      for (const k in J) {
        const p = J[k];
        if (p && typeof p === 'object' && 'x' in p) {
          const dx = p.x - px, dy = p.y - py;
          p.x = px + dx * c - dy * sn; p.y = py + dx * sn + dy * c;
        }
      }
      J.ha += this.rot * (this.facing > 0 ? 1 : -1);
      J.t += this.rot * (this.facing > 0 ? 1 : -1);
      return J;
    }
  }

  // ---------- projectiles ----------
  const Proj = {
    update(p, G, fighters) {
      p.t = (p.t || 0) + 1;
      if (p.accel) p.vx *= p.accel;
      p.x += p.vx; p.y += p.vy || 0;
      if (p.g) p.vy -= p.g; else if (p.vy) p.vy -= 0.12;
      if (p.kind === 'boulder' && p.y <= 20) {
        p.life = 0; EC.fx.dust(p.x, 0, 14, '#8a7a6a'); EC.fx.burst(p.x, -10, 'stone', 20, 8, { dir: -Math.PI / 2, spread: 1 }); EC.audio.play('stone'); G.shake(6);
        return;
      }
      if (p.delay) {
        // telegraphed ground attacks: harmless until the delay passes
        if (p.t < p.delay) { p.life = Math.max(p.life, 2); if (p.t % 4 === 0) EC.fx.trail(p.x + U.rand(-30, 30), -4, p.elem, 5); return; }
        if (p.t === p.delay) {
          EC.audio.play(p.kind === 'geyser' ? 'water' : p.kind === 'snare' ? 'void' : 'ice'); G.shake(5);
          if (p.kind !== 'snare') EC.fx.burst(p.x, -60, p.elem, 30, 10, { dir: -Math.PI / 2, spread: 0.5 });
        }
        if (p.kind !== 'snare' && p.t > p.delay + 12) { p.life--; return; }
      }
      if (p.kind === 'skull') p.y += Math.sin(p.t * 0.2) * 2.2;
      p.life--;
      // trails
      const e = p.elem;
      if (p.kind === 'beam') { for (let i = 0; i < 4; i++) EC.fx.trail(p.x - p.vx * Math.random() * 2, -p.y - U.rand(-p.h / 2, p.h / 2), e, U.rand(6, 14)); }
      else if (p.kind === 'quake') { if (p.t % 2 === 0) EC.fx.burst(p.x, -4, e === 'void' ? 'hollow' : 'stone', 3, 5, { dir: -Math.PI / 2, spread: 0.6 }); }
      else if (p.t % 1 === 0) EC.fx.trail(p.x - p.vx * 0.5, -p.y, e, p.kind === 'dagger' ? 3 : 7);
      const opp = fighters[0] === p.owner ? fighters[1] : fighters[0];
      if (p.hitDone) return;
      const box = { x0: p.x - p.w / 2, x1: p.x + p.w / 2, y0: p.y - p.h / 2, y1: p.y + p.h / 2 };
      const r = p.owner.hitCheck(opp, box, {
        dmg: p.dmg, lvl: p.lvl || 'mid', hs: 18, bs: 14, push: p.kind === 'beam' ? 10 : 7, heavy: p.kind !== 'dagger', special: true,
        elem: e, freeze: p.freeze || p.root, knock: p.knock, trip: p.trip, chip: p.chip, launch: p.launch,
      }, G);
      if (r) {
        p.life = p.delay && p.kind !== 'snare' ? Math.min(p.life, 14) : 0;
        if (p.root && r === 'hit') opp.freezeTint = '#b47cff';
        if (p.kind === 'beam') { G.shake(20); EC.fx.burst(p.x, -p.y, e, 60, 14); EC.audio.play('boom'); EC.audio.crowd('aah'); }
        else EC.fx.burst(p.x, -p.y, e, 20, 7);
      }
      if (p.x < -200 || p.x > U.STAGE_W + 200) p.life = 0;
    },
    draw(ctx, p, t) {
      const cols = EC.ELEM[p.elem] || EC.ELEM.hit;
      const x = p.x, y = -p.y, f = Math.sign(p.vx) || 1;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      switch (p.kind) {
        case 'beam': {
          const len = Math.min(900, p.t * 30);
          const g = ctx.createLinearGradient(x - f * len, 0, x, 0);
          g.addColorStop(0, U.rgba(cols[2], 0)); g.addColorStop(1, U.rgba(cols[1], 0.85));
          ctx.fillStyle = g;
          const hh = p.h / 2 * (1 + Math.sin(p.t * 0.6) * 0.08);
          ctx.beginPath(); ctx.moveTo(x - f * len, y - hh * 0.3); ctx.lineTo(x, y - hh); ctx.lineTo(x + f * 40, y); ctx.lineTo(x, y + hh); ctx.lineTo(x - f * len, y + hh * 0.3); ctx.fill();
          ctx.fillStyle = U.rgba('#ffffff', 0.85);
          ctx.beginPath(); ctx.ellipse(x - f * len * 0.4, y, len * 0.42, hh * 0.25, 0, 0, Math.PI * 2); ctx.fill();
          R.glow(ctx, x, y, p.h * 1.3, cols[1], 0.9);
          break;
        }
        case 'bolt': {
          ctx.strokeStyle = cols[0]; ctx.lineWidth = 3;
          for (let k = 0; k < 2; k++) {
            ctx.beginPath(); ctx.moveTo(x - f * 70, y);
            for (let i = 1; i <= 7; i++) ctx.lineTo(x - f * 70 + f * i * 12, y + U.rand(-10, 10));
            ctx.stroke(); ctx.strokeStyle = cols[2]; ctx.lineWidth = 6; ctx.globalAlpha = 0.5;
          }
          ctx.globalAlpha = 1;
          R.glow(ctx, x, y, 50, cols[2], 0.7);
          break;
        }
        case 'dagger': {
          ctx.fillStyle = cols[1];
          ctx.beginPath(); ctx.moveTo(x + f * 24, y); ctx.lineTo(x - f * 10, y - 6); ctx.lineTo(x - f * 18, y); ctx.lineTo(x - f * 10, y + 6); ctx.closePath(); ctx.fill();
          R.glow(ctx, x, y, 26, cols[2], 0.6);
          break;
        }
        case 'ice': {
          R.glow(ctx, x, y, 46, cols[2], 0.6);
          ctx.fillStyle = U.rgba(cols[1], 0.9); ctx.strokeStyle = cols[0]; ctx.lineWidth = 2;
          ctx.save(); ctx.translate(x, y); ctx.rotate(p.t * 0.15);
          ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22); ctx.lineTo(Math.cos(a + 0.52) * 9, Math.sin(a + 0.52) * 9); } ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.restore();
          break;
        }
        case 'skull': {
          ctx.globalCompositeOperation = 'source-over';
          R.glow(ctx, x, y, 48, cols[2], 0.55);
          ctx.fillStyle = '#e8f5d8'; ctx.beginPath(); ctx.arc(x, y - 3, 16, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(x - 9, y + 6, 18, 9);
          ctx.fillStyle = '#062a10'; ctx.beginPath(); ctx.arc(x - 6 + f * 3, y - 4, 4.5, 0, 6.28); ctx.arc(x + 6 + f * 3, y - 4, 4.5, 0, 6.28); ctx.fill();
          ctx.globalCompositeOperation = 'lighter'; R.glow(ctx, x - 6 + f * 3, y - 4, 8, cols[2], 1); R.glow(ctx, x + 6 + f * 3, y - 4, 8, cols[2], 1);
          break;
        }
        case 'water': {
          R.glow(ctx, x, y, 70, cols[2], 0.5);
          ctx.strokeStyle = cols[1]; ctx.lineWidth = 3;
          for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x, y, 14 + i * 9 + Math.sin(p.t * 0.3 + i) * 3, p.t * 0.2 + i, p.t * 0.2 + i + 4.2); ctx.stroke(); }
          ctx.fillStyle = U.rgba(cols[0], 0.7); ctx.beginPath(); ctx.arc(x, y, 12, 0, 6.28); ctx.fill();
          break;
        }
        case 'crescent': {
          ctx.save(); ctx.translate(x, y); ctx.scale(f, 1);
          ctx.strokeStyle = cols[1]; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(-20, 0, 34, -1.2, 1.2); ctx.stroke();
          ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
          ctx.restore(); R.glow(ctx, x, y, 60, cols[2], 0.5);
          break;
        }
        case 'boulder': {
          ctx.globalCompositeOperation = 'source-over';
          ctx.save(); ctx.translate(x, y); ctx.rotate(p.t * 0.2);
          const gb = ctx.createRadialGradient(-8, -8, 4, 0, 0, 30); gb.addColorStop(0, '#b8a690'); gb.addColorStop(1, '#4a3a2c');
          ctx.fillStyle = gb; ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * 0.785, r = 26 + (i % 3) * 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#ff8a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-10, -4); ctx.lineTo(4, 2); ctx.lineTo(12, -8); ctx.stroke();
          ctx.restore();
          break;
        }
        case 'snare': case 'icespire': case 'geyser': {
          const armed = p.t >= (p.delay || 0);
          const k = armed ? Math.min(1, (p.t - p.delay) / 5) : 0;
          ctx.save(); ctx.translate(x, 0); ctx.scale(1, 0.25);
          ctx.strokeStyle = U.rgba(cols[1], armed ? 0.8 : 0.35 + 0.35 * Math.abs(Math.sin(p.t * 0.3))); ctx.lineWidth = 5;
          ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
          if (armed && p.kind === 'snare') {
            ctx.strokeStyle = cols[2]; ctx.lineWidth = 4;
            for (let i = 0; i < 6; i++) { const a = i * 1.05 + p.t * 0.05; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 46, 0); ctx.quadraticCurveTo(x + Math.cos(a) * 20, -50, x, -70 - Math.sin(p.t * 0.2 + i) * 10); ctx.stroke(); }
          }
          if (armed && p.kind === 'icespire') {
            const fade = Math.min(1, (p.life) / 14);
            ctx.globalAlpha = fade; ctx.globalCompositeOperation = 'source-over';
            for (let i = -2; i <= 2; i++) { const hh = (170 - Math.abs(i) * 40) * k; ctx.fillStyle = i % 2 ? 'rgba(190,235,255,.85)' : 'rgba(230,250,255,.9)'; ctx.beginPath(); ctx.moveTo(x + i * 22 - 16, 2); ctx.lineTo(x + i * 22, -hh); ctx.lineTo(x + i * 22 + 16, 2); ctx.fill(); }
            ctx.globalCompositeOperation = 'lighter'; R.glow(ctx, x, -60, 120, cols[2], 0.4);
          }
          if (armed && p.kind === 'geyser') {
            const fade = Math.min(1, p.life / 14);
            const gg = ctx.createLinearGradient(0, -260, 0, 0); gg.addColorStop(0, U.rgba(cols[0], 0)); gg.addColorStop(1, U.rgba(cols[1], 0.8 * fade));
            ctx.fillStyle = gg; ctx.beginPath(); ctx.moveTo(x - 40, 0); ctx.quadraticCurveTo(x - 30 + Math.sin(p.t) * 6, -150, x - 10, -260 * k); ctx.lineTo(x + 10, -260 * k); ctx.quadraticCurveTo(x + 30, -150, x + 40, 0); ctx.fill();
            R.glow(ctx, x, -100, 140, cols[2], 0.45 * fade);
          }
          break;
        }
        case 'spikes': {
          ctx.globalCompositeOperation = 'source-over';
          for (let i = 0; i < 5; i++) { const xx = x - f * i * 14; const hh = 46 - i * 8 + Math.sin(p.t + i) * 5; ctx.fillStyle = '#e8e0c8'; ctx.beginPath(); ctx.moveTo(xx - 8, 2); ctx.lineTo(xx + f * 4, -hh); ctx.lineTo(xx + 8, 2); ctx.fill(); }
          ctx.globalCompositeOperation = 'lighter'; R.glow(ctx, x, -10, 50, cols[2], 0.5);
          break;
        }
        case 'quake': {
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = U.rgba('#6a5040', 0.95);
          for (let i = 0; i < 4; i++) { const xx = x - f * i * 16; const hh = 30 - i * 6 + Math.sin(p.t + i) * 4; ctx.beginPath(); ctx.moveTo(xx - 12, 0); ctx.lineTo(xx, -hh); ctx.lineTo(xx + 12, 0); ctx.fill(); }
          ctx.globalCompositeOperation = 'lighter'; R.glow(ctx, x, -6, 40, cols[2], 0.5);
          break;
        }
        default: { // orb / void
          const r = p.kind === 'void' ? 28 : 22;
          R.glow(ctx, x, y, r * 3, cols[2], 0.6);
          const g = ctx.createRadialGradient(x - f * 4, y - 4, 2, x, y, r);
          g.addColorStop(0, cols[0]); g.addColorStop(0.5, cols[1]); g.addColorStop(1, U.rgba(cols[3], 0.2));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * (1 + Math.sin(t * 0.5) * 0.08), 0, 6.28); ctx.fill();
          if (p.kind === 'void') { ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(x, y, r * 0.45, 0, 6.28); ctx.fill(); }
        }
      }
      ctx.restore();
    },
  };

  EC.Fighter = Fighter;
  EC.Proj = Proj;
})();
