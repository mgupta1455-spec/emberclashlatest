/* EMBERCLASH - procedural audio engine (Web Audio API, no audio files needed) */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});
  const U = EC.U;

  let ctx = null, master, comp, sfxBus, musicBus, revSend, reverb, noiseBuf;
  const settings = Object.assign({ music: 0.55, sfx: 0.85, voice: true, voices: true }, U.storage.get('audio', {}));

  function midi(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function makeIR(seconds, decay) {
    const rate = ctx.sampleRate, len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
    master = ctx.createGain(); master.gain.value = 0.9;
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = settings.sfx; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = settings.music * 0.6; musicBus.connect(master);
    reverb = ctx.createConvolver(); reverb.buffer = makeIR(2.4, 2.6);
    revSend = ctx.createGain(); revSend.gain.value = 0.32;
    revSend.connect(reverb); reverb.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    if (ctx.state === 'suspended') ctx.resume();
  }

  // ---- primitive voices ----
  function out(node, wet) {
    node.connect(sfxBus);
    if (wet) { const g = ctx.createGain(); g.gain.value = wet; node.connect(g); g.connect(revSend); }
  }
  function tone(o) {
    // o: type,f0,f1,dur,gain,t,attack,wet,dest,detune
    const t = (o.t || ctx.currentTime);
    const osc = ctx.createOscillator();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.f1), t + o.dur);
    if (o.detune) osc.detune.value = o.detune;
    const g = ctx.createGain();
    const a = o.attack || 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain || 0.3, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    osc.connect(g);
    if (o.dest) g.connect(o.dest); else out(g, o.wet);
    osc.start(t); osc.stop(t + o.dur + 0.05);
    return osc;
  }
  function noise(o) {
    // o: dur,gain,t,ftype,f0,f1,q,attack,wet,dest
    const t = (o.t || ctx.currentTime);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = o.rate || 1;
    const f = ctx.createBiquadFilter();
    f.type = o.ftype || 'lowpass';
    f.frequency.setValueAtTime(o.f0 || 2000, t);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(20, o.f1), t + o.dur);
    f.Q.value = o.q || 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.gain || 0.3, t + (o.attack || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f); f.connect(g);
    if (o.dest) g.connect(o.dest); else out(g, o.wet);
    src.start(t, Math.random() * 1.5); src.stop(t + o.dur + 0.05);
  }

  // ---- sound effects library ----
  const S = {
    whoosh(p) {
      const k = p || 1;
      noise({ dur: 0.16 * k, gain: 0.18, ftype: 'bandpass', f0: 500, f1: 2600, q: 1.4 });
    },
    punch(heavy) {
      const t = ctx.currentTime;
      tone({ type: 'sine', f0: heavy ? 150 : 210, f1: 45, dur: heavy ? 0.22 : 0.13, gain: heavy ? 0.75 : 0.55, t });
      noise({ dur: heavy ? 0.16 : 0.09, gain: heavy ? 0.55 : 0.4, ftype: 'lowpass', f0: heavy ? 2400 : 3200, f1: 300, t, wet: 0.25 });
      tone({ type: 'triangle', f0: heavy ? 90 : 120, f1: 40, dur: 0.08, gain: 0.3, t });
    },
    kick(heavy) {
      const t = ctx.currentTime;
      tone({ type: 'sine', f0: heavy ? 120 : 170, f1: 38, dur: heavy ? 0.26 : 0.16, gain: 0.8, t });
      noise({ dur: 0.14, gain: 0.5, ftype: 'bandpass', f0: 1200, f1: 300, q: 0.9, t, wet: 0.3 });
    },
    block() {
      const t = ctx.currentTime;
      tone({ type: 'square', f0: 1400, f1: 900, dur: 0.06, gain: 0.12, t });
      tone({ type: 'triangle', f0: 2600, f1: 2200, dur: 0.12, gain: 0.08, t, wet: 0.4 });
      noise({ dur: 0.07, gain: 0.25, ftype: 'highpass', f0: 3000, t });
    },
    land() { tone({ type: 'sine', f0: 90, f1: 40, dur: 0.1, gain: 0.3 }); noise({ dur: 0.06, gain: 0.1, f0: 600 }); },
    jump() { noise({ dur: 0.1, gain: 0.08, ftype: 'bandpass', f0: 800, f1: 1800 }); },
    fall() {
      const t = ctx.currentTime;
      tone({ type: 'sine', f0: 80, f1: 30, dur: 0.4, gain: 0.8, t });
      noise({ dur: 0.35, gain: 0.35, f0: 900, f1: 100, t, wet: 0.4 });
    },
    ui() { tone({ type: 'triangle', f0: 660, f1: 880, dur: 0.07, gain: 0.12 }); },
    confirm() {
      const t = ctx.currentTime;
      tone({ type: 'triangle', f0: 523, dur: 0.12, gain: 0.15, t });
      tone({ type: 'triangle', f0: 784, dur: 0.22, gain: 0.15, t: t + 0.07, wet: 0.4 });
    },
    back() { tone({ type: 'triangle', f0: 500, f1: 300, dur: 0.12, gain: 0.12 }); },
    gong() {
      const t = ctx.currentTime;
      [1, 1.48, 2.02, 2.74, 3.5].forEach((m, i) =>
        tone({ type: 'sine', f0: 92 * m, f1: 92 * m * 0.985, dur: 3.2 - i * 0.4, gain: 0.32 / (i + 1), t, attack: 0.01, wet: 0.9 }));
      noise({ dur: 0.5, gain: 0.25, f0: 1800, f1: 200, t, wet: 0.8 });
    },
    boom() {
      const t = ctx.currentTime;
      tone({ type: 'sine', f0: 110, f1: 25, dur: 1.4, gain: 0.95, t });
      noise({ dur: 1.2, gain: 0.6, f0: 1600, f1: 60, t, wet: 0.9 });
    },
    ko() {
      const t = ctx.currentTime;
      S.boom();
      tone({ type: 'sawtooth', f0: 220, f1: 55, dur: 1.2, gain: 0.18, t, wet: 0.8 });
    },
    charge() {
      const t = ctx.currentTime;
      tone({ type: 'sawtooth', f0: 110, f1: 880, dur: 0.6, gain: 0.12, t, attack: 0.3, wet: 0.6 });
      noise({ dur: 0.6, gain: 0.2, ftype: 'bandpass', f0: 300, f1: 4000, q: 3, t, attack: 0.4, wet: 0.5 });
    },
    // elemental
    fire() {
      const t = ctx.currentTime;
      noise({ dur: 0.5, gain: 0.45, ftype: 'lowpass', f0: 300, f1: 3500, t, attack: 0.05, wet: 0.4 });
      tone({ type: 'sawtooth', f0: 90, f1: 60, dur: 0.4, gain: 0.12, t });
    },
    ice() {
      const t = ctx.currentTime;
      for (let i = 0; i < 5; i++) tone({ type: 'sine', f0: 1800 + Math.random() * 2200, dur: 0.25, gain: 0.06, t: t + i * 0.03, wet: 0.8 });
      noise({ dur: 0.3, gain: 0.2, ftype: 'highpass', f0: 4000, t });
    },
    shatter() {
      const t = ctx.currentTime;
      for (let i = 0; i < 12; i++) tone({ type: 'triangle', f0: 1500 + Math.random() * 4000, dur: 0.3 + Math.random() * 0.4, gain: 0.07, t: t + Math.random() * 0.15, wet: 0.7 });
      noise({ dur: 0.6, gain: 0.5, ftype: 'highpass', f0: 2500, f1: 800, t, wet: 0.5 });
    },
    lightning() {
      const t = ctx.currentTime;
      for (let i = 0; i < 6; i++) noise({ dur: 0.05, gain: 0.5, ftype: 'highpass', f0: 1500 + Math.random() * 3000, t: t + i * 0.035 });
      tone({ type: 'sawtooth', f0: 60, f1: 30, dur: 0.6, gain: 0.25, t, wet: 0.7 });
      noise({ dur: 0.9, gain: 0.4, f0: 600, f1: 60, t: t + 0.05, wet: 0.8 });
    },
    void() {
      const t = ctx.currentTime;
      tone({ type: 'sine', f0: 70, f1: 140, dur: 0.6, gain: 0.5, t, attack: 0.1 });
      tone({ type: 'sawtooth', f0: 220, f1: 55, dur: 0.6, gain: 0.08, t, detune: 15, wet: 0.8 });
      noise({ dur: 0.4, gain: 0.2, ftype: 'bandpass', f0: 2000, f1: 200, q: 4, t, wet: 0.6 });
    },
    water() {
      const t = ctx.currentTime;
      for (let i = 0; i < 7; i++) tone({ type: 'sine', f0: 300 + Math.random() * 500, f1: 900 + Math.random() * 600, dur: 0.08, gain: 0.12, t: t + i * 0.04 });
      noise({ dur: 0.5, gain: 0.3, ftype: 'lowpass', f0: 1200, f1: 300, t, wet: 0.5 });
    },
    bone() {
      const t = ctx.currentTime;
      for (let i = 0; i < 4; i++) tone({ type: 'square', f0: 700 + Math.random() * 500, f1: 300, dur: 0.05, gain: 0.08, t: t + i * 0.05 });
      tone({ type: 'sine', f0: 160, f1: 80, dur: 0.5, gain: 0.25, t, wet: 0.7 });
    },
    blade() {
      const t = ctx.currentTime;
      noise({ dur: 0.18, gain: 0.35, ftype: 'bandpass', f0: 6000, f1: 2500, q: 6, t });
      tone({ type: 'triangle', f0: 3200, f1: 2900, dur: 0.5, gain: 0.06, t, wet: 0.8 });
    },
    stone() {
      const t = ctx.currentTime;
      tone({ type: 'sine', f0: 70, f1: 28, dur: 0.6, gain: 0.9, t });
      noise({ dur: 0.5, gain: 0.5, ftype: 'lowpass', f0: 900, f1: 80, t, wet: 0.5 });
      for (let i = 0; i < 5; i++) tone({ type: 'square', f0: 200 + Math.random() * 200, f1: 80, dur: 0.07, gain: 0.05, t: t + 0.05 + i * 0.06 });
    },
    drain() {
      const t = ctx.currentTime;
      tone({ type: 'sine', f0: 400, f1: 120, dur: 0.9, gain: 0.18, t, attack: 0.2, wet: 0.9 });
      tone({ type: 'sine', f0: 404, f1: 122, dur: 0.9, gain: 0.18, t, attack: 0.2, wet: 0.9 });
    },
    elem(name) { if (S[name]) S[name](); else S.whoosh(); },

    // ---- layered, more realistic impacts ----
    impact(o) {
      // o: {heavy, kick, blocked, blood, armor}
      const t = ctx.currentTime, h = o.heavy;
      if (o.blocked) {
        tone({ type: 'sine', f0: 140, f1: 70, dur: 0.12, gain: 0.55, t });
        noise({ dur: 0.09, gain: 0.35, ftype: 'bandpass', f0: 700, q: 1.2, t });
        noise({ dur: 0.05, gain: 0.25, ftype: 'highpass', f0: 3500, t });
        if (o.armor) tone({ type: 'triangle', f0: 1900, f1: 1700, dur: 0.18, gain: 0.07, t, wet: 0.5 });
        return;
      }
      // body thump
      tone({ type: 'sine', f0: h ? 120 : 175, f1: 38, dur: h ? 0.26 : 0.12, gain: h ? 0.95 : 0.65, t });
      tone({ type: 'triangle', f0: h ? 70 : 95, f1: 30, dur: h ? 0.3 : 0.12, gain: 0.35, t });
      // skin slap / cloth snap
      noise({ dur: o.kick ? 0.07 : 0.045, gain: h ? 0.55 : 0.45, ftype: 'highpass', f0: o.kick ? 1400 : 2200, t });
      noise({ dur: h ? 0.18 : 0.1, gain: 0.45, ftype: 'lowpass', f0: o.kick ? 1600 : 2600, f1: 250, t, wet: 0.2 });
      if (h) {
        // crunch + bone crack clicks
        noise({ dur: 0.12, gain: 0.4, ftype: 'bandpass', f0: 950, f1: 500, q: 2.5, t: t + 0.01 });
        for (let i = 0; i < 4; i++) tone({ type: 'square', f0: 1400 + Math.random() * 2600, f1: 600, dur: 0.012 + Math.random() * 0.01, gain: 0.12, t: t + 0.008 + Math.random() * 0.035 });
        tone({ type: 'sine', f0: 55, f1: 28, dur: 0.45, gain: 0.5, t });
      }
      if (o.blood) S.splat(h);
    },
    splat(h) {
      const t = ctx.currentTime;
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3;
      bp.frequency.setValueAtTime(380, t); bp.frequency.exponentialRampToValueAtTime(1500, t + 0.06); bp.frequency.exponentialRampToValueAtTime(500, t + 0.16);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(h ? 0.5 : 0.3, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + (h ? 0.22 : 0.14));
      const am = ctx.createOscillator(); am.frequency.value = 38; const ag = ctx.createGain(); ag.gain.value = 0.35; am.connect(ag); ag.connect(g.gain);
      src.connect(bp); bp.connect(g); out(g, 0.15);
      src.start(t, Math.random()); src.stop(t + 0.3); am.start(t); am.stop(t + 0.3);
    },
    bodyfall() {
      const t = ctx.currentTime;
      tone({ type: 'sine', f0: 95, f1: 32, dur: 0.35, gain: 0.9, t });
      noise({ dur: 0.3, gain: 0.4, ftype: 'lowpass', f0: 1100, f1: 120, t, wet: 0.35 });
      tone({ type: 'sine', f0: 80, f1: 35, dur: 0.18, gain: 0.45, t: t + 0.16 });
      noise({ dur: 0.12, gain: 0.18, ftype: 'lowpass', f0: 800, t: t + 0.16 });
    },
    grab() { noise({ dur: 0.14, gain: 0.3, ftype: 'bandpass', f0: 1200, f1: 600, q: 1.5 }); },
    dash() { noise({ dur: 0.18, gain: 0.25, ftype: 'bandpass', f0: 300, f1: 1800, q: 1.2 }); },
    breaker() {
      const t = ctx.currentTime;
      S.boom();
      tone({ type: 'sawtooth', f0: 220, f1: 880, dur: 0.35, gain: 0.15, t, wet: 0.7 });
    },
  };

  // ---------------- character voices (formant synthesis) ----------------
  const VOW = { a: [800, 1150, 2900], ah: [700, 1220, 2600], uh: [600, 1040, 2250], o: [450, 800, 2830], u: [325, 700, 2530], e: [430, 1700, 2600], i: [300, 2200, 3000], m: [250, 900, 2200] };
  function vocal(o) {
    const t = o.t || ctx.currentTime;
    const dur = o.dur, f0 = o.f0, sc = o.scale || 1;
    const dest = o.dest || sfxBus;
    const osc = ctx.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0 * (o.c0 || 1), t);
    if (o.c1) osc.frequency.linearRampToValueAtTime(f0 * o.c1, t + dur * (o.peak || 0.25));
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, f0 * (o.c2 || 0.8)), t + dur);
    const vib = ctx.createOscillator(); vib.frequency.value = o.vibF || 5.5;
    const vg = ctx.createGain(); vg.gain.value = f0 * (o.vib || 0.015);
    vib.connect(vg); vg.connect(osc.frequency);
    const glot = ctx.createGain(); glot.gain.value = 0.5;
    osc.connect(glot);
    // breath / rasp noise
    const nz = ctx.createBufferSource(); nz.buffer = noiseBuf;
    const nf = ctx.createBiquadFilter(); nf.type = 'highpass'; nf.frequency.value = 900;
    const ng = ctx.createGain(); ng.gain.value = (o.breath || 0.2) * 0.9;
    nz.connect(nf); nf.connect(ng); ng.connect(glot);
    const sum = ctx.createGain(); sum.gain.value = 1;
    const v1 = VOW[o.v1 || 'a'], v2 = VOW[o.v2 || o.v1 || 'a'];
    [0, 1, 2].forEach((k) => {
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.Q.value = [7, 11, 13][k];
      bp.frequency.setValueAtTime(v1[k] * sc, t);
      bp.frequency.linearRampToValueAtTime(v2[k] * sc, t + dur);
      const g = ctx.createGain(); g.gain.value = [1.4, 0.7, 0.35][k];
      glot.connect(bp); bp.connect(g); g.connect(sum);
    });
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4800;
    const env = ctx.createGain();
    const a = o.attack || 0.015;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(o.gain || 0.5, t + a);
    env.gain.setValueAtTime(o.gain || 0.5, t + Math.max(a, dur * (o.hold || 0.45)));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    sum.connect(lp); lp.connect(env); env.connect(dest);
    const w = ctx.createGain(); w.gain.value = o.wet == null ? 0.18 : o.wet; env.connect(w); w.connect(revSend);
    osc.start(t); vib.start(t); nz.start(t, Math.random() * 1.5);
    osc.stop(t + dur + 0.05); vib.stop(t + dur + 0.05); nz.stop(t + dur + 0.05);
  }
  function breath(t, dur, g, inhale) {
    noise({ t, dur, gain: g, ftype: 'bandpass', f0: inhale ? 1200 : 1800, f1: inhale ? 2600 : 900, q: 0.9, attack: dur * 0.5 });
  }
  const R = (a, b) => a + Math.random() * (b - a);
  const VOICE = {
    effort(v, big) { // "hah!" / "hyah!"
      vocal({ f0: v.base * R(1.15, 1.4), c0: 1, c1: big ? 1.15 : 1.05, c2: 0.75, dur: big ? R(0.28, 0.36) : R(0.14, 0.2), v1: big ? 'i' : 'a', v2: 'uh', scale: v.scale, breath: 0.25 + v.rasp * 0.4, gain: big ? 0.55 : 0.42, attack: 0.008, hold: 0.3 });
    },
    hup(v) { vocal({ f0: v.base * 1.2, c2: 0.9, dur: 0.09, v1: 'uh', v2: 'uh', scale: v.scale, breath: 0.4, gain: 0.25 }); },
    grunt(v) { // "uh" / "ugh"
      vocal({ f0: v.base * R(1.0, 1.15), c2: 0.8, dur: R(0.12, 0.17), v1: Math.random() < 0.5 ? 'uh' : 'u', v2: 'm', scale: v.scale, breath: 0.35 + v.rasp * 0.4, gain: 0.45, attack: 0.006, hold: 0.25 });
    },
    pain(v) { // "oooh" / "aagh"
      const ah = Math.random() < 0.5;
      vocal({ f0: v.base * R(1.5, 1.8), c1: 1.1, c2: 0.75, dur: R(0.3, 0.42), v1: ah ? 'a' : 'o', v2: ah ? 'uh' : 'u', scale: v.scale, breath: 0.3 + v.rasp * 0.4, gain: 0.55, vib: 0.03, attack: 0.01 });
    },
    scream(v) { // "AAAH!"
      vocal({ f0: v.base * R(2.1, 2.4), c0: 0.9, c1: 1.15, peak: 0.2, c2: 0.65, dur: R(0.55, 0.7), v1: 'a', v2: 'ah', scale: v.scale, breath: 0.35 + v.rasp * 0.3, gain: 0.6, vib: 0.045, vibF: 6.5, attack: 0.02 });
    },
    ko(v) {
      vocal({ f0: v.base * 2.3, c0: 0.95, c1: 1.1, peak: 0.15, c2: 0.4, dur: 1.25, v1: 'a', v2: 'o', scale: v.scale, breath: 0.4 + v.rasp * 0.3, gain: 0.6, vib: 0.05, vibF: 5, hold: 0.55, wet: 0.35 });
    },
    sob(v) { // weeping: shaky breathy cries with inhales
      const t0 = ctx.currentTime;
      const n = 3 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) {
        const t = t0 + i * 0.27;
        vocal({ t, f0: v.base * R(1.7, 2.0), c1: 1.08, c2: 0.8, dur: R(0.16, 0.22), v1: Math.random() < 0.5 ? 'u' : 'e', v2: 'u', scale: v.scale, breath: 0.65, gain: 0.32, vib: 0.07, vibF: 9, attack: 0.02, wet: 0.3 });
      }
      breath(t0 + n * 0.27, 0.35, 0.18, true);
    },
    cry(v) { // long wail
      vocal({ f0: v.base * 2.0, c1: 1.2, peak: 0.4, c2: 0.7, dur: 0.9, v1: 'u', v2: 'a', scale: v.scale, breath: 0.55, gain: 0.4, vib: 0.08, vibF: 7.5, wet: 0.35 });
    },
    laugh(v) { // "ha-ha-ha"
      const t0 = ctx.currentTime;
      for (let i = 0; i < 4; i++) {
        const t = t0 + i * 0.15;
        breath(t, 0.04, 0.15, false);
        vocal({ t: t + 0.02, f0: v.base * (1.45 - i * 0.06), c2: 0.9, dur: 0.11, v1: 'a', v2: 'ah', scale: v.scale, breath: 0.35 + v.rasp * 0.3, gain: 0.42, attack: 0.01, hold: 0.4 });
      }
    },
    smirk(v) { // closed-mouth "hm-hm"
      const t0 = ctx.currentTime;
      for (let i = 0; i < 2; i++) vocal({ t: t0 + i * 0.14, f0: v.base * 1.1, c2: 0.95, dur: 0.1, v1: 'm', v2: 'm', scale: v.scale, breath: 0.5, gain: 0.3 });
    },
    taunt(v) { vocal({ f0: v.base * 1.05, c1: 1.2, c2: 0.7, dur: 0.5, v1: 'o', v2: 'a', scale: v.scale, breath: 0.3, gain: 0.45 }); },
  };
  const lastVoice = new WeakMap();
  function voice(type, f, force) {
    if (!ctx || !settings.voices || settings.sfx <= 0) return;
    const v = (f && f.def && f.def.voice) || { base: 120, scale: 1, rasp: 0.2 };
    const now = ctx.currentTime;
    const last = f ? lastVoice.get(f) || 0 : 0;
    if (!force && now - last < 0.16) return;
    if (f) lastVoice.set(f, now);
    try { (VOICE[type] || VOICE.grunt)(v); } catch (e) { /* ignore */ }
  }
  // ---- crowd reactions ----
  function crowd(kind) {
    if (!ctx || !settings.voices || settings.sfx <= 0) return;
    const t0 = ctx.currentTime;
    const n = 12;
    const g = ctx.createGain(); g.gain.value = 0.22; g.connect(sfxBus);
    const w = ctx.createGain(); w.gain.value = 0.5; g.connect(w); w.connect(revSend);
    for (let i = 0; i < n; i++) {
      const fem = Math.random() < 0.45;
      const base = fem ? R(190, 280) : R(95, 150);
      const t = t0 + Math.random() * 0.18;
      if (kind === 'ooh') vocal({ t, f0: base, c1: 1.08, peak: 0.3, c2: 0.82, dur: R(0.9, 1.3), v1: 'o', v2: 'u', scale: fem ? 1.15 : 1, breath: 0.4, gain: 0.25, vib: 0.02, dest: g, wet: 0.5 });
      else if (kind === 'aah') vocal({ t, f0: base, c1: 1.15, peak: 0.3, c2: 0.85, dur: R(0.9, 1.3), v1: 'a', v2: 'ah', scale: fem ? 1.15 : 1, breath: 0.4, gain: 0.25, vib: 0.02, dest: g, wet: 0.5 });
      else if (kind === 'cheer') vocal({ t, f0: base * 1.3, c1: 1.2, peak: 0.2, c2: 0.9, dur: R(1.0, 1.6), v1: Math.random() < 0.5 ? 'e' : 'a', v2: 'a', scale: fem ? 1.15 : 1, breath: 0.45, gain: 0.25, vib: 0.04, dest: g, wet: 0.5 });
      else if (kind === 'gasp') noise({ t, dur: R(0.25, 0.4), gain: 0.05, ftype: 'bandpass', f0: 1200, f1: 2600, q: 1, attack: 0.1, dest: g });
    }
    if (kind === 'cheer') for (let i = 0; i < 30; i++) noise({ t: t0 + Math.random() * 1.4, dur: 0.03, gain: 0.25, ftype: 'bandpass', f0: 1800 + Math.random() * 1500, q: 1.5, dest: g });
    noise({ t: t0, dur: 1.4, gain: kind === 'gasp' ? 0.06 : 0.12, ftype: 'bandpass', f0: 700, q: 0.6, attack: 0.3, dest: g });
  }

  // ---- announcer voice (Speech Synthesis) ----
  let annVoice = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return;
    const vs = speechSynthesis.getVoices();
    if (!vs.length) return;
    annVoice = vs.find((v) => /en/i.test(v.lang) && /male|daniel|fred|alex|google uk english male|arthur|guy/i.test(v.name)) ||
      vs.find((v) => /en/i.test(v.lang)) || vs[0];
  }
  if ('speechSynthesis' in window) {
    pickVoice();
    try { speechSynthesis.onvoiceschanged = pickVoice; } catch (e) { /* ignore */ }
  }
  function say(text, rate) {
    if (!settings.voice || !('speechSynthesis' in window)) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      if (annVoice) u.voice = annVoice;
      u.rate = rate || 0.82; u.pitch = 0.35; u.volume = 1;
      speechSynthesis.speak(u);
    } catch (e) { /* ignore */ }
  }

  // ---- procedural music sequencer ----
  const STYLES = {
    menu: { bpm: 84, root: 45, prog: [0, -4, 3, -2], scale: [0, 2, 3, 5, 7, 8, 10], drums: 'sparse', lead: 0.35, bass: 'slow', pad: 1 },
    select: { bpm: 112, root: 43, prog: [0, 3, -4, -2], scale: [0, 2, 3, 5, 7, 8, 10], drums: 'taiko', lead: 0.3, bass: 'pulse', pad: 0.8 },
    story: { bpm: 70, root: 40, prog: [0, -4, -2, -5], scale: [0, 2, 3, 5, 7, 8, 10], drums: 'none', lead: 0.5, bass: 'slow', pad: 1 },
    fight: { bpm: 138, root: 40, prog: [0, 0, -4, -2], scale: [0, 2, 3, 5, 7, 8, 10], drums: 'full', lead: 0.6, bass: 'drive', pad: 0.6 },
    boss: { bpm: 148, root: 38, prog: [0, 1, 0, -2], scale: [0, 1, 3, 5, 7, 8, 10], drums: 'full', lead: 0.7, bass: 'drive', pad: 0.8 },
    victory: { bpm: 100, root: 48, prog: [0, -4, 3, -5], scale: [0, 2, 4, 5, 7, 9, 11], drums: 'taiko', lead: 0.6, bass: 'slow', pad: 1 },
  };
  const mus = { on: false, style: null, step: 0, next: 0, timer: null, seed: 1, rng: Math.random, melody: [], key: 0 };

  function chordTones(style, bar) {
    const deg = style.prog[bar % style.prog.length];
    return [deg, deg + 3 + (style.scale[2] === 4 ? 1 : 0), deg + 7];
  }

  function schedStep(st, step, t) {
    const sixteenth = 60 / st.bpm / 4;
    const bar = Math.floor(step / 16), s = step % 16;
    const root = st.root + mus.key + st.prog[bar % st.prog.length];
    const dst = musicBus;
    // drums
    if (st.drums === 'full') {
      if (s === 0 || s === 8 || s === 10 || (s === 14 && bar % 2)) tone({ type: 'sine', f0: 140, f1: 40, dur: 0.22, gain: 0.85, t, dest: dst });
      if (s === 4 || s === 12) noise({ dur: 0.16, gain: 0.32, ftype: 'bandpass', f0: 1800, q: 0.7, t, dest: dst });
      if (s % 2 === 0) noise({ dur: 0.04, gain: s % 4 === 2 ? 0.12 : 0.06, ftype: 'highpass', f0: 7000, t, dest: dst });
      if (s === 15 && bar % 4 === 3) for (let i = 0; i < 3; i++) tone({ type: 'sine', f0: 180 - i * 30, f1: 60, dur: 0.15, gain: 0.4, t: t - sixteenth + i * sixteenth / 3, dest: dst });
    } else if (st.drums === 'taiko') {
      if (s === 0 || s === 6 || s === 10) tone({ type: 'sine', f0: 110, f1: 45, dur: 0.4, gain: 0.8, t, dest: dst });
      if (s === 12 || s === 14) tone({ type: 'sine', f0: 180, f1: 90, dur: 0.18, gain: 0.35, t, dest: dst });
      if (s === 4) noise({ dur: 0.05, gain: 0.12, ftype: 'highpass', f0: 5000, t, dest: dst });
    } else if (st.drums === 'sparse') {
      if (s === 0 && bar % 2 === 0) tone({ type: 'sine', f0: 90, f1: 40, dur: 0.6, gain: 0.6, t, dest: dst });
      if (s === 8) noise({ dur: 0.05, gain: 0.05, ftype: 'highpass', f0: 6000, t, dest: dst });
    }
    // bass
    if (st.bass === 'drive') {
      if (s % 2 === 0) {
        const n = root - 12 + ((s === 6 || s === 14) ? 12 : 0);
        bassNote(midi(n), sixteenth * 1.8, t, 0.22);
      }
    } else if (st.bass === 'pulse') {
      if (s % 4 === 0) bassNote(midi(root - 12), sixteenth * 3, t, 0.25);
    } else if (s === 0) {
      bassNote(midi(root - 12), sixteenth * 15, t, 0.25);
    }
    // pad on bar start
    if (s === 0 && st.pad) {
      const ct = chordTones(st, bar);
      ct.forEach((d) => {
        const f = midi(st.root + mus.key + d + 12);
        padNote(f, sixteenth * 16, t, 0.035 * st.pad);
      });
    }
    // arpeggio
    if (st.drums !== 'none' && st.bass === 'drive' && s % 2 === 1) {
      const ct = chordTones(st, bar);
      const d = ct[(s >> 1) % 3] + 24;
      tone({ type: 'square', f0: midi(st.root + mus.key + d), dur: sixteenth * 0.9, gain: 0.03, t, dest: dst });
    }
    // lead melody
    if (bar % 4 >= 2 || st.drums === 'none' || st.drums === 'sparse') {
      const m = mus.melody[(bar % 2) * 16 + s];
      if (m != null && mus.rng() < st.lead + 0.3) {
        const f = midi(st.root + mus.key + 24 + m);
        leadNote(f, sixteenth * (st.bpm < 100 ? 3.5 : 1.8), t, 0.05);
      }
    }
  }
  function bassNote(f, dur, t, g) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(900, t); fl.frequency.exponentialRampToValueAtTime(140, t + dur); fl.Q.value = 6;
    const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(g, t + 0.01); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(gn); gn.connect(musicBus); o.start(t); o.stop(t + dur + 0.05);
  }
  function padNote(f, dur, t, g) {
    [-8, 8].forEach((dt) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt;
      const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 1100;
      const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(g, t + dur * 0.3); gn.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(fl); fl.connect(gn); gn.connect(musicBus);
      const w = ctx.createGain(); w.gain.value = 0.6; gn.connect(w); w.connect(revSend);
      o.start(t); o.stop(t + dur + 0.1);
    });
  }
  function leadNote(f, dur, t, g) {
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5.5; const lg = ctx.createGain(); lg.gain.value = 4;
    lfo.connect(lg); lg.connect(o.detune);
    const gn = ctx.createGain(); gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(g, t + 0.03); gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn); gn.connect(musicBus); const w = ctx.createGain(); w.gain.value = 0.7; gn.connect(w); w.connect(revSend);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  function playMusic(name, seed) {
    if (!ctx) return;
    if (mus.on && mus.style === name && mus.seed === (seed || 1)) return;
    stopMusic();
    const st = STYLES[name] || STYLES.fight;
    mus.style = name; mus.seed = seed || 1; mus.rng = U.seeded(mus.seed * 7919 + name.length);
    mus.key = name === 'fight' ? Math.floor(mus.rng() * 6) - 2 : 0;
    // generate a 2-bar melody from the scale
    mus.melody = [];
    let deg = 0;
    for (let i = 0; i < 32; i++) {
      if (mus.rng() < (st.bpm < 100 ? 0.22 : 0.42)) {
        deg = U.clamp(deg + Math.floor(mus.rng() * 5) - 2, -2, 8);
        const idx = ((deg % 7) + 7) % 7;
        mus.melody.push(st.scale[idx] + Math.floor(deg / 7) * 12);
      } else mus.melody.push(null);
    }
    mus.on = true; mus.step = 0; mus.next = ctx.currentTime + 0.08;
    const tick = () => {
      if (!mus.on) return;
      const sixteenth = 60 / st.bpm / 4;
      while (mus.next < ctx.currentTime + 0.15) {
        schedStep(st, mus.step, mus.next);
        mus.step++; mus.next += sixteenth;
      }
    };
    mus.timer = setInterval(tick, 30);
    tick();
  }
  function stopMusic() {
    mus.on = false;
    if (mus.timer) clearInterval(mus.timer);
    mus.timer = null;
  }
  function duck(amount, time) {
    if (!ctx) return;
    const t = ctx.currentTime, base = settings.music * 0.6;
    musicBus.gain.cancelScheduledValues(t);
    musicBus.gain.setValueAtTime(musicBus.gain.value, t);
    musicBus.gain.linearRampToValueAtTime(base * amount, t + 0.1);
    musicBus.gain.linearRampToValueAtTime(base, t + (time || 1.5));
  }

  function setVolume(kind, v) {
    settings[kind] = v;
    U.storage.set('audio', settings);
    if (!ctx) return;
    if (kind === 'music') musicBus.gain.value = v * 0.6;
    if (kind === 'sfx') sfxBus.gain.value = v;
  }

  EC.audio = {
    init,
    settings,
    setVolume,
    play(name, arg) {
      if (!ctx || settings.sfx <= 0) return;
      try { (S[name] || S.whoosh)(arg); } catch (e) { /* ignore */ }
    },
    say,
    voice,
    crowd,
    playMusic,
    stopMusic,
    duck,
    get ready() { return !!ctx; },
  };
})();
