/* EMBERCLASH - menus, character select, story mode flow, settings */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});
  const U = EC.U;
  const G = EC.game;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.prototype.slice.call(document.querySelectorAll(s));

  const ui = (EC.ui = { current: 's-title', overlay: null });
  let sel = null;
  let story = U.storage.get('story', null);
  let typeTimer = null;
  let deferredInstall = null;

  // ---------- screen management ----------
  function show(id) {
    $$('.screen').forEach((s) => { if (!s.classList.contains('overlay')) s.classList.remove('active'); });
    hideOverlay();
    if (id) { $('#' + id).classList.add('active'); ui.current = id; }
    clearFocus();
    setTimeout(() => focusFirst(), 30);
    updateTouchVisibility();
  }
  function showOverlay(id) {
    hideOverlay();
    $('#' + id).classList.add('active');
    ui.overlay = id;
    clearFocus();
    setTimeout(() => focusFirst(), 30);
  }
  function hideOverlay() {
    $$('.screen.overlay').forEach((s) => s.classList.remove('active'));
    ui.overlay = null;
  }
  function hideAll() { $$('.screen').forEach((s) => s.classList.remove('active')); ui.current = null; ui.overlay = null; updateTouchVisibility(); }
  ui.show = show;

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200);
  }
  ui.toast = toast;

  // ---------- focus navigation (keyboard / gamepad) ----------
  function activeRoot() {
    if (ui.overlay) return $('#' + ui.overlay);
    if (ui.current) return $('#' + ui.current);
    return null;
  }
  function focusables() {
    const r = activeRoot(); if (!r) return [];
    return Array.prototype.slice.call(r.querySelectorAll('.btn, .slot, .seg button, input[type=range]'))
      .filter((e) => e.offsetParent !== null && !e.disabled && !e.classList.contains('locked'));
  }
  function clearFocus() { $$('.focus').forEach((e) => e.classList.remove('focus')); }
  function setFocus(el) {
    clearFocus();
    if (!el) return;
    el.classList.add('focus');
    if (el.classList.contains('slot')) previewSlot(el);
    try { el.focus({ preventScroll: false }); } catch (e) { /* */ }
    if (el.scrollIntoView) { try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { /* */ } }
  }
  function focusFirst() {
    if (U.isTouch() && !navigator.getGamepads) return;
    const f = focusables();
    const pref = f.find((e) => e.classList.contains('primary') && !e.disabled) || f.find((e) => e.classList.contains('slot')) || f[0];
    if (pref && !U.isTouch()) setFocus(pref);
  }
  function navigate(dir) {
    const list = focusables();
    if (!list.length) return false;
    let cur = list.find((e) => e.classList.contains('focus'));
    if (dir === 'ok') {
      if (cur) {
        if (cur.type === 'range') return true;
        cur.click(); return true;
      }
      setFocus(list[0]); return true;
    }
    if (dir === 'back') {
      const r = activeRoot();
      const b = r && r.querySelector('[data-act=back],[data-act=moves-back],[data-act=resume],[data-act=install-close],[data-act=menu]');
      if (b) { b.click(); return true; }
      return false;
    }
    if (!cur) { setFocus(list[0]); return true; }
    if (cur.type === 'range' && (dir === 'left' || dir === 'right')) {
      cur.value = Number(cur.value) + (dir === 'left' ? -5 : 5); cur.dispatchEvent(new Event('input')); return true;
    }
    const a = cur.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bs = Infinity;
    list.forEach((e) => {
      if (e === cur) return;
      const b = e.getBoundingClientRect();
      const bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const dx = bx - ax, dy = by - ay;
      let ok = false;
      if (dir === 'up') ok = dy < -4; if (dir === 'down') ok = dy > 4;
      if (dir === 'left') ok = dx < -4; if (dir === 'right') ok = dx > 4;
      if (!ok) return;
      const main = dir === 'up' || dir === 'down' ? Math.abs(dy) : Math.abs(dx);
      const cross = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy);
      const sc = main + cross * 2.2;
      if (sc < bs) { bs = sc; best = e; }
    });
    if (best) { setFocus(best); EC.audio.play('ui'); }
    return true;
  }
  EC.input.on('menuNav', (dir) => {
    if (G.scene === 'fight' && !G.paused && !ui.overlay) return false;
    if (ui.current === 's-title' && dir === 'ok') { $('#btn-start').click(); return true; }
    if (ui.current === 's-story' && dir === 'ok' && typeTimer) { finishType(); return true; }
    return navigate(dir);
  });
  EC.input.on('pause', () => {
    if (G.scene !== 'fight' || ui.overlay === 's-results') return;
    G.togglePause();
  });
  G.hooks.pause = (p) => {
    if (p) { showOverlay('s-pause'); EC.audio.duck(0.3, 0.3); }
    else { hideOverlay(); }
    updateTouchVisibility();
  };

  // ---------- touch controls ----------
  function touchEnabled() {
    const t = G.settings.touch;
    return t === 'on' || (t === 'auto' && U.isTouch());
  }
  function updateTouchVisibility() {
    const on = touchEnabled() && G.scene === 'fight' && !G.paused && !ui.overlay;
    $('#touch').classList.toggle('hidden', !on);
  }
  ui.updateTouchVisibility = updateTouchVisibility;
  let lastSu = null, lastFin = null;
  ui.frame = function () {
    if (G.scene !== 'fight' || !G.fighters.length) return;
    const p1 = G.fighters[0];
    const su = p1.meter >= 100;
    if (su !== lastSu) { $('.tb-su').classList.toggle('ready', su); lastSu = su; }
    const fin = G.phase === 'finish' && G.match && G.match.winner === 0 && !p1.cpu;
    if (fin !== lastFin) { $('.tb-fin').classList.toggle('show', fin); lastFin = fin; }
  };
  G.hooks.finishPhase = function () { /* handled by ui.frame */ };

  // ---------- portraits ----------
  const pcache = {};
  function portrait(def, w, h, pose, noBg) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    if (!noBg) {
      const g = ctx.createRadialGradient(w / 2, h * 0.35, 4, w / 2, h * 0.35, h * 0.8);
      g.addColorStop(0, U.rgba(def.colors.glow, 0.55)); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    } else { ctx.fillStyle = U.rgba(def.colors.glow, 0.25); ctx.fillRect(0, 0, w, h); }
    if (G.use3D && EC.W3.ok) {
      const key = def.id + ':' + w + 'x' + h;
      const img = pcache[key] || (pcache[key] = EC.W3.portrait(def, w * 2, h * 2));
      if (img) { ctx.drawImage(img, 0, 0, w, h); return c; }
    }
    const sc = (h / 150) * 1.15;
    EC.render.drawStatic(ctx, def, w / 2, h * 0.28 + 175 * sc * def.scale, sc, pose || 'idle', 1, 0);
    return c;
  }
  ui.portrait = portrait;

  // ---------- character select ----------
  function unlockedBoss() { return !!U.storage.get('unlock.hollow', false); }
  function selectList() {
    const list = EC.ROSTER.slice();
    list.push(EC.BOSS);
    return list;
  }
  function buildGrid() {
    const grid = $('#grid');
    grid.innerHTML = '';
    selectList().forEach((def) => {
      const b = document.createElement('button');
      b.className = 'slot';
      b.dataset.id = def.id;
      if (def.boss && !unlockedBoss()) { b.classList.add('locked'); b.title = 'Beat Story Mode to unlock'; }
      b.appendChild(portrait(def, 120, 150));
      const n = document.createElement('div'); n.className = 'nm'; n.textContent = def.boss && !unlockedBoss() ? 'LOCKED' : def.name.split(' ')[0];
      b.appendChild(n);
      b.addEventListener('click', () => pickSlot(b));
      b.addEventListener('mouseenter', () => previewSlot(b));
      grid.appendChild(b);
    });
    const r = document.createElement('button');
    r.className = 'slot random'; r.dataset.id = 'random';
    r.innerHTML = '<div class="q">?</div><div class="nm">RANDOM</div>';
    r.addEventListener('click', () => pickSlot(r));
    r.addEventListener('mouseenter', () => previewSlot(r));
    grid.appendChild(r);
  }
  function infoHTML(def, label) {
    if (!def) return '<h3>???</h3><div class="ttl">' + (label || '') + '</div>';
    const pips = (n) => { let s = '<span class="pips">'; for (let i = 0; i < 5; i++) s += '<i class="pip' + (i < n ? ' on' : '') + '"></i>'; return s + '</span>'; };
    return '<div class="ttl">' + (label || '') + '</div><h3>' + def.name + '</h3><div class="ttl">' + def.title + '</div>' +
      '<div class="stat"><b>POWER</b>' + pips(def.stats.power) + '</div>' +
      '<div class="stat"><b>SPEED</b>' + pips(def.stats.speed) + '</div>' +
      '<div class="stat"><b>RANGE</b>' + pips(def.stats.range) + '</div>' +
      '<p>' + def.bio + '</p>' +
      '<p><b>' + def.s1.name + '</b> · <b>' + def.s2.name + '</b><br>Finisher: <b>' + def.fin.name + '</b></p>';
  }
  function previewSlot(el) {
    if (!sel) return;
    const id = el.dataset.id;
    const def = id === 'random' ? null : EC.byId(id);
    const side = sel.step;
    if (def) {
      if (side === 0) G.setShowcase(def, sel.picks[1] || G.showcase[1]);
      else G.setShowcase(sel.picks[0], def);
    }
    $(side === 0 ? '#info-p1' : '#info-p2').innerHTML = infoHTML(def, labelFor(side));
  }
  function labelFor(side) {
    if (!sel) return '';
    if (sel.mode === 'versus') return side ? 'PLAYER 2' : 'PLAYER 1';
    if (sel.mode === 'training') return side ? 'TRAINING DUMMY' : 'YOU';
    return side ? 'OPPONENT (CPU)' : 'YOU';
  }
  function pickSlot(el) {
    let id = el.dataset.id;
    if (id === 'random') id = U.choice(EC.ROSTER).id;
    const def = EC.byId(id);
    EC.audio.play('confirm');
    EC.audio.say(def.name.toLowerCase(), 1);
    sel.picks[sel.step] = def;
    $$('.slot').forEach((s) => s.classList.remove(sel.step ? 'p2' : 'p1'));
    const slot = $('.slot[data-id="' + def.id + '"]'); if (slot) slot.classList.add(sel.step ? 'p2' : 'p1');
    $(sel.step === 0 ? '#info-p1' : '#info-p2').innerHTML = infoHTML(def, labelFor(sel.step));
    if (sel.step === 0) G.setShowcase(def, G.showcase[1]); else G.setShowcase(sel.picks[0], def);
    if (sel.mode === 'story') { startNewStory(def.id); return; }
    if (sel.step === 0) {
      sel.step = 1;
      updateSelHeader();
      if (sel.mode !== 'versus') {
        // pre-pick a random opponent, player may change it
        const opp = U.choice(EC.ROSTER.filter((d) => d.id !== def.id));
        sel.picks[1] = opp;
        $('#info-p2').innerHTML = infoHTML(opp, labelFor(1));
        G.setShowcase(def, opp);
        $$('.slot').forEach((s) => s.classList.toggle('p2', s.dataset.id === opp.id));
      }
    }
    $('#btn-fight').disabled = !(sel.picks[0] && sel.picks[1]);
    if (sel.picks[0] && sel.picks[1]) setFocus($('#btn-fight'));
  }
  function updateSelHeader() {
    const titles = { arcade: ['CHOOSE YOUR CHAMPION', 'CHOOSE YOUR OPPONENT'], versus: ['PLAYER 1 SELECT', 'PLAYER 2 SELECT'], training: ['CHOOSE YOUR CHAMPION', 'CHOOSE A TRAINING DUMMY'], story: ['CHOOSE YOUR CHAMPION', ''] };
    $('#sel-title').textContent = titles[sel.mode][sel.step];
    $('#sel-player').textContent = sel.mode === 'versus' ? 'PLAYER ' + (sel.step + 1) : sel.step ? 'OPPONENT' : 'PLAYER';
    $('#stage-row').classList.toggle('hidden', sel.mode === 'story');
    $('#btn-fight').classList.toggle('hidden', sel.mode === 'story');
  }
  function stageLabel() { return sel.stage < 0 ? 'RANDOM ARENA' : EC.STAGES[EC.STAGE_ORDER[sel.stage]].name.toUpperCase(); }
  function openSelect(mode) {
    sel = { mode, step: 0, picks: [null, null], stage: -1 };
    buildGrid();
    $('#info-p1').innerHTML = infoHTML(null, labelFor(0));
    $('#info-p2').innerHTML = mode === 'story' ? '' : infoHTML(null, labelFor(1));
    $('#info-p2').classList.toggle('hidden', mode === 'story');
    $('#stage-name').textContent = stageLabel();
    $('#btn-fight').disabled = true;
    updateSelHeader();
    G.scene = 'select';
    G.setShowcase(null, null);
    EC.audio.playMusic('select', 1);
    show('s-select');
  }
  $('#stage-prev').addEventListener('click', () => { sel.stage = sel.stage <= -1 ? EC.STAGE_ORDER.length - 1 : sel.stage - 1; $('#stage-name').textContent = stageLabel(); EC.audio.play('ui'); if (sel.stage >= 0) G.setMenuStage(EC.STAGE_ORDER[sel.stage]); });
  $('#stage-next').addEventListener('click', () => { sel.stage = sel.stage >= EC.STAGE_ORDER.length - 1 ? -1 : sel.stage + 1; $('#stage-name').textContent = stageLabel(); EC.audio.play('ui'); if (sel.stage >= 0) G.setMenuStage(EC.STAGE_ORDER[sel.stage]); });

  function selBack() {
    EC.audio.play('back');
    if (sel && sel.step === 1) {
      sel.step = 0; sel.picks = [null, null];
      $$('.slot').forEach((s) => s.classList.remove('p1', 'p2'));
      $('#info-p2').innerHTML = infoHTML(null, labelFor(1));
      $('#btn-fight').disabled = true;
      updateSelHeader();
      return;
    }
    goMenu();
  }

  function startFromSelect() {
    if (!sel || !sel.picks[0] || !sel.picks[1]) return;
    const mode = sel.mode;
    const stage = sel.stage < 0 ? (U.chance(0.5) ? sel.picks[1].stage : U.choice(EC.STAGE_ORDER)) : EC.STAGE_ORDER[sel.stage];
    const cfg = {
      mode, stage,
      p1: { def: sel.picks[0], cpu: false },
      p2: { def: sel.picks[1], cpu: mode !== 'versus' },
      training: mode === 'training',
      dummyMode: 'dummy',
      badge: mode === 'training' ? 'TRAINING' : mode === 'versus' ? 'VERSUS' : '',
      roundsToWin: mode === 'training' ? 99 : G.settings.rounds,
      onEnd: (res) => showResults(res, cfg),
    };
    beginFight(cfg);
  }

  function beginFight(cfg) {
    hideAll();
    document.body.classList.toggle('training', !!cfg.training);
    ui.lastCfg = cfg;
    G.startMatch(cfg);
    updateTouchVisibility();
    $('#dummy-mode').textContent = 'STAND';
  }

  // ---------- results ----------
  function showResults(res, cfg) {
    const s = res.stats;
    const youWon = res.p1Won;
    let title, sub = '';
    if (cfg.mode === 'versus') { title = res.winner < 0 ? 'DRAW' : 'PLAYER ' + (res.winner + 1) + ' WINS'; sub = res.winner >= 0 ? (res.winner ? cfg.p2.def.name : cfg.p1.def.name) : ''; }
    else { title = youWon ? 'VICTORY' : 'DEFEAT'; sub = youWon ? (res.annihilated ? 'ANNIHILATION: ' + cfg.p1.def.fin.name : res.flawless ? 'FLAWLESS VICTORY' : cfg.p1.def.name + ' prevails') : cfg.p2.def.name + ' stands victorious'; }
    $('#res-title').textContent = title;
    $('#res-sub').textContent = sub;
    const secs = Math.round(s.time / 60);
    $('#res-stats').innerHTML = '<div><b>' + s.maxCombo[0] + '</b><span>MAX COMBO</span></div><div><b>' + Math.round(s.dmg[0]) + '</b><span>DAMAGE DEALT</span></div><div><b>' + Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0') + '</b><span>FIGHT TIME</span></div>';
    const acts = $('#res-actions'); acts.innerHTML = '';
    const add = (label, fn, primary) => { const b = document.createElement('button'); b.className = 'btn' + (primary ? ' primary' : ''); b.textContent = label; b.addEventListener('click', () => { EC.audio.play('confirm'); fn(); }); acts.appendChild(b); };
    if (cfg.story) {
      cfg.story(res, add);
    } else {
      add('REMATCH', () => beginFight(cfg), true);
      add('CHARACTER SELECT', () => { G.quitMatch(); openSelect(cfg.mode); });
      add('MAIN MENU', goMenu);
    }
    updateTouchVisibility();
    showOverlay('s-results');
    updateTouchVisibility();
  }

  // ---------- story mode ----------
  function levelOpponents(st, lvl) {
    const L = EC.STORY.levels[lvl];
    if (L.mod === 'mirror') return ['shadow_' + st.char];
    if (L.mod === 'boss') return ['hollow'];
    if (L.mod === 'gauntlet') return [st.opps[5], st.opps[6]];
    return [st.opps[lvl]];
  }
  function startNewStory(charId) {
    const others = EC.ROSTER.filter((d) => d.id !== charId).map((d) => d.id);
    for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = others[i]; others[i] = others[j]; others[j] = t; }
    story = { char: charId, level: 0, opps: others, g: 0, carry: null, intro: true };
    U.storage.set('story', story);
    openStory();
  }
  function buildLadder() {
    const lad = $('#ladder'); lad.innerHTML = '';
    EC.STORY.levels.forEach((L, i) => {
      const ids = levelOpponents(story, i);
      const r = document.createElement('div');
      r.className = 'rung' + (i < story.level ? ' done' : '') + (i === story.level ? ' cur' : '') + (L.mod === 'boss' ? ' boss' : '');
      const def = EC.byId(ids[ids.length - 1]);
      const c = portrait(def, 60, 60);
      r.appendChild(c);
      const t = document.createElement('div');
      t.innerHTML = (i === 7 ? 'FINAL' : (i + 1)) + '<br>' + (ids.length > 1 ? '2 FOES' : (i > story.level && L.mod === 'boss' ? '???' : def.name.split(' ')[0]));
      r.appendChild(t);
      lad.appendChild(r);
    });
  }
  function typeText(text) {
    const el = $('#story-text');
    clearInterval(typeTimer);
    el.textContent = '';
    let i = 0;
    typeTimer = setInterval(() => {
      i += 2;
      el.textContent = text.slice(0, i);
      if (i % 8 === 0) EC.audio.play('ui');
      if (i >= text.length) finishType();
    }, 22);
    finishType.text = text;
  }
  function finishType() { clearInterval(typeTimer); typeTimer = null; if (finishType.text) $('#story-text').textContent = finishType.text; }
  $('#story-text').addEventListener('click', finishType);

  function openStory(msg) {
    if (!story) { openSelect('story'); return; }
    G.quitMatch();
    G.scene = 'story';
    const me = EC.byId(story.char);
    G.setShowcase(me, null);
    buildLadder();
    const L = EC.STORY.levels[story.level];
    const ids = levelOpponents(story, story.level);
    const opp = EC.byId(ids[story.g] || ids[0]);
    G.setShowcase(me, opp);
    G.setMenuStage(L.mod === 'boss' ? 'throne' : opp.stage);
    EC.audio.playMusic('story', 1);
    let text;
    if (story.intro) {
      $('#story-tier').textContent = 'PROLOGUE';
      text = EC.STORY.intro.join('\n\n') + '\n\nYou are ' + me.name + ', ' + me.title + '.\n' + me.bio;
    } else {
      $('#story-tier').textContent = L.tier;
      text = (msg ? msg + '\n\n' : '') + L.text + '\n\nNext opponent: ' + (ids.length > 1 ? ids.map((x) => EC.byId(x).name).join(' then ') : opp.name + ', ' + opp.title) + '.';
    }
    $('#story-mod').textContent = !story.intro && L.mod ? EC.MODS[L.mod].label + ': ' + EC.MODS[L.mod].desc : '';
    $('#btn-story-go').textContent = story.intro ? 'BEGIN' : 'FIGHT!';
    // "new story" button when resuming
    let nb = $('#btn-new-story');
    if (!nb) {
      nb = document.createElement('button'); nb.className = 'btn'; nb.id = 'btn-new-story'; nb.textContent = 'NEW STORY';
      nb.addEventListener('click', () => { EC.audio.play('confirm'); openSelect('story'); });
      $('.story-actions').appendChild(nb);
    }
    nb.classList.toggle('hidden', story.intro || story.level === 0);
    show('s-story');
    typeText(text);
  }
  function storyGo() {
    finishType();
    EC.audio.play('confirm');
    if (story.intro) { story.intro = false; U.storage.set('story', story); openStory(); return; }
    startStoryFight();
  }
  function startStoryFight() {
    const L = EC.STORY.levels[story.level];
    const ids = levelOpponents(story, story.level);
    const opp = EC.byId(ids[story.g] || ids[0]);
    const me = EC.byId(story.char);
    const mods = L.mod ? [L.mod] : [];
    const cfg = {
      mode: 'story', stage: L.mod === 'boss' ? 'throne' : L.mod === 'storm' ? 'bridge' : opp.stage,
      p1: { def: me, cpu: false, hpMul: L.mod === 'glass' ? 0.5 : 1, hp: L.mod === 'gauntlet' && story.g === 1 && story.carry ? story.carry : undefined },
      p2: { def: opp, cpu: true, difficulty: L.diff, dmgMul: L.dmg || 1, armor: L.mod === 'boss', hpMul: L.mod === 'endurance' ? 1.8 : L.mod === 'glass' ? 0.5 : L.mod === 'boss' ? 2.0 : L.mod === 'gauntlet' ? 1.15 : 1 },
      difficulty: L.diff, mods,
      roundsToWin: L.mod === 'gauntlet' ? 1 : 2,
      badge: L.tier + (L.mod ? ' · ' + EC.MODS[L.mod].label : '') + (L.mod === 'gauntlet' ? ' ' + (story.g + 1) + '/2' : ''),
      music: L.mod === 'boss' ? 'boss' : null,
      onEnd: (res) => showResults(res, cfg),
      story: storyResult,
    };
    beginFight(cfg);
  }
  function storyResult(res, add) {
    const L = EC.STORY.levels[story.level];
    if (res.p1Won) {
      if (L.mod === 'gauntlet' && story.g === 0) {
        story.g = 1; story.carry = Math.max(80, res.p1HpLeft);
        U.storage.set('story', story);
        add('NEXT FOE', () => startStoryFight(), true);
        add('MAIN MENU', goMenu);
        return;
      }
      const winLine = EC.STORY.winLines[story.level] || '';
      story.level++; story.g = 0; story.carry = null;
      if (story.level >= EC.STORY.levels.length) {
        U.storage.set('unlock.hollow', true);
        const cleared = U.storage.get('cleared', {}); cleared[story.char] = true; U.storage.set('cleared', cleared);
        const me = EC.byId(story.char);
        story = null; U.storage.set('story', null);
        add('SEE ENDING', () => showEnding(me), true);
        return;
      }
      U.storage.set('story', story);
      add('CONTINUE', () => openStory(winLine), true);
      add('MAIN MENU', goMenu);
    } else {
      story.g = 0; story.carry = null; U.storage.set('story', story);
      add('RETRY', () => startStoryFight(), true);
      add('STORY MAP', () => openStory());
      add('MAIN MENU', goMenu);
    }
  }
  function showEnding(me) {
    G.quitMatch();
    G.scene = 'story';
    G.setShowcase(me, null);
    G.setMenuStage(me.stage);
    EC.audio.playMusic('victory', 2);
    $('#end-title').textContent = me.name + ': ENDING';
    $('#end-text').textContent = me.ending + '\n\nTHE HOLLOW KING is now unlocked as a playable fighter.';
    show('s-ending');
    EC.audio.say(me.name.toLowerCase() + ' is victorious');
  }

  // ---------- move list ----------
  let movesReturn = 'menu';
  function buildMoves(tab) {
    const tabs = $('#move-tabs'); tabs.innerHTML = '';
    const list = [{ id: 'controls', name: 'CONTROLS' }].concat(EC.ROSTER.map((d) => ({ id: d.id, name: d.name.split(' ')[0] }))).concat(unlockedBoss() ? [{ id: 'hollow', name: 'HOLLOW KING' }] : []);
    list.forEach((t) => {
      const b = document.createElement('button'); b.className = 'btn' + (t.id === tab ? ' on' : ''); b.textContent = t.name;
      b.addEventListener('click', () => { EC.audio.play('ui'); buildMoves(t.id); });
      tabs.appendChild(b);
    });
    const k = (s) => s.split(' ').map((x) => '<span class="kbd">' + x + '</span>').join(' ');
    let h = '';
    if (tab === 'controls') {
      h += '<div class="cols"><div><h3>KEYBOARD · PLAYER 1</h3><table>' +
        '<tr><td>Move / Jump / Crouch</td><td>' + k('A D W S') + ' or arrows</td></tr>' +
        '<tr><td>Punch</td><td>' + k('J') + '</td></tr><tr><td>Kick</td><td>' + k('K') + '</td></tr><tr><td>Block (hold)</td><td>' + k('L') + '</td></tr>' +
        '<tr><td>Special 1</td><td>' + k('U') + '</td></tr><tr><td>Special 2</td><td>' + k('I') + '</td></tr><tr><td>Special 3</td><td>' + k('H') + '</td></tr><tr><td>Realm Burst (super)</td><td>' + k('O') + '</td></tr>' +
        '<tr><td>Annihilation (finisher)</td><td>' + k('F') + '</td></tr><tr><td>Pause</td><td>' + k('Esc') + ' / ' + k('Enter') + '</td></tr></table></div>' +
        '<div><h3>KEYBOARD · PLAYER 2 (VERSUS)</h3><table>' +
        '<tr><td>Move</td><td>arrow keys</td></tr><tr><td>Punch / Kick / Block</td><td>' + k('Num1 Num2 Num3') + '</td></tr>' +
        '<tr><td>Special 1 / 2 / 3</td><td>' + k('Num4 Num5 Num7') + '</td></tr><tr><td>Burst / Finisher</td><td>' + k('Num6 Num0') + '</td></tr>' +
        '<tr><td>No numpad?</td><td>' + k(', . / ; \' ] \\') + '</td></tr></table></div>' +
        '<div><h3>TOUCH</h3><table><tr><td>Move</td><td>drag anywhere on the left side</td></tr><tr><td>Jump / Crouch</td><td>drag up / down</td></tr>' +
        '<tr><td>Attack</td><td>PUNCH · KICK · SP 1 · SP 2 · SP 3</td></tr><tr><td>Throw / Sidestep</td><td>hold BLOCK + PUNCH / hold BLOCK + flick up or down</td></tr><tr><td>Super</td><td>BURST (when the meter is full)</td></tr><tr><td>Finisher</td><td>☠ FINISH appears at "SEAL THEIR FATE"</td></tr></table></div>' +
        '<div><h3>GAMEPAD</h3><table><tr><td>Move</td><td>D-pad / left stick</td></tr><tr><td>Punch / Kick</td><td>X / A (□ / ✕)</td></tr><tr><td>Special 1 / 2 / 3</td><td>Y / B / LT</td></tr>' +
        '<tr><td>Block</td><td>RB / RT</td></tr><tr><td>Burst</td><td>LB</td></tr><tr><td>Finisher</td><td>Select / stick click</td></tr><tr><td>Pause</td><td>Start</td></tr></table></div></div>' +
        '<h3>UNIVERSAL MOVES</h3><table>' +
        '<tr><td>Jab chain: Punch, Punch, Punch</td><td>P P P</td></tr><tr><td>Power Strike</td><td>→ + P</td></tr><tr><td>Rising Uppercut (launcher)</td><td>↓ + P</td></tr>' +
        '<tr><td>Kick, then Roundhouse</td><td>K K</td></tr><tr><td>Roundhouse (knockdown)</td><td>→ + K</td></tr><tr><td>Leg Sweep (low)</td><td>↓ + K</td></tr>' +
        '<tr><td>Jump attacks (overhead)</td><td>in air P / K</td></tr><tr><td>Cancel any hit into a special</td><td>hit, then SP</td></tr>' +
        '<tr><td>Throw (unblockable, up close)</td><td>BLOCK + P</td></tr><tr><td>Back Throw</td><td>← + BLOCK + P</td></tr>' +
        '<tr><td>Dash / Backdash</td><td>→ → / ← ←</td></tr><tr><td>3D Sidestep (dodges projectiles)</td><td>BLOCK + ↑ / BLOCK + ↓</td></tr>' +
        '<tr><td>Combo Breaker (costs half meter, while being comboed)</td><td>BLOCK + →</td></tr>' +
        '<tr><td>Realm Burst: needs a full meter</td><td>SP1 + SP2 / O</td></tr><tr><td>Annihilation after the final round</td><td>↓ ↓ → + K or F</td></tr></table>' +
        '<h3>TIPS</h3><table><tr><td>High attacks miss crouching fighters. Sweeps must be blocked low. Jump attacks must be blocked standing.</td><td></td></tr>' +
        '<tr><td>Specials do chip damage through a block. Projectiles cancel each other out.</td><td></td></tr></table>';
    } else {
      const d = EC.byId(tab);
      const desc = { projectile: 'Projectile', rising: 'Anti-air launcher', dash: 'Rushing strike', teleport: 'Teleport cross-up', slam: 'Leaping quake (low)', grab: 'Unblockable drain', spin: 'Multi-hit whirl', slide: 'Low slide', palm: 'Point-blank blast', trap: 'Ground snare (roots)', lob: 'Arcing overhead throw', erupt: 'Delayed eruption under foe', field: 'Multi-hit aura', groundwave: 'Travelling low spikes' };
      h += '<h3>' + d.name + ' · ' + d.title + '</h3><p style="color:var(--muted)">' + d.bio + '</p><table>' +
        '<tr><td><b>' + d.s1.name + '</b> · ' + desc[d.s1.type] + '</td><td>↓ → + P  or  SP 1</td></tr>' +
        '<tr><td><b>' + d.s2.name + '</b> · ' + desc[d.s2.type] + '</td><td>← → + K  or  SP 2</td></tr>' +
        (d.s3 ? '<tr><td><b>' + d.s3.name + '</b> · ' + desc[d.s3.type] + '</td><td>↓ ← + P  or  SP 3</td></tr>' : '') +
        '<tr><td><b>' + d.superName + '</b> · Realm Burst super</td><td>SP 1 + SP 2  or  BURST</td></tr>' +
        '<tr><td><b>ANNIHILATION: ' + d.fin.name + '</b></td><td>↓ ↓ → + K  or  FINISH</td></tr></table>';
    }
    $('#moves-body').innerHTML = h;
  }
  function openMoves(from) { movesReturn = from; buildMoves('controls'); if (from === 'pause') { hideOverlay(); $('#s-moves').classList.add('active'); ui.overlay = 's-moves'; setTimeout(focusFirst, 30); } else show('s-moves'); }

  // ---------- settings ----------
  function buildSettings() {
    const s = G.settings, a = EC.audio.settings;
    const box = $('#settings'); box.innerHTML = '';
    const row = (label, el) => { const r = document.createElement('div'); r.className = 'row'; const l = document.createElement('label'); l.textContent = label; r.appendChild(l); r.appendChild(el); box.appendChild(r); };
    const range = (val, fn) => { const i = document.createElement('input'); i.type = 'range'; i.min = 0; i.max = 100; i.value = Math.round(val * 100); i.addEventListener('input', () => fn(i.value / 100)); return i; };
    const seg = (opts, cur, fn) => {
      const d = document.createElement('div'); d.className = 'seg';
      opts.forEach((o) => { const b = document.createElement('button'); b.textContent = o[0]; if (o[1] === cur) b.classList.add('on'); b.addEventListener('click', () => { d.querySelectorAll('button').forEach((x) => x.classList.remove('on')); b.classList.add('on'); EC.audio.play('ui'); fn(o[1]); }); d.appendChild(b); });
      return d;
    };
    const save = () => G.saveSettings();
    row('MUSIC', range(a.music, (v) => EC.audio.setVolume('music', v)));
    row('SOUND FX', range(a.sfx, (v) => { EC.audio.setVolume('sfx', v); EC.audio.play('punch'); }));
    row('ANNOUNCER VOICE', seg([['ON', true], ['OFF', false]], a.voice, (v) => { a.voice = v; EC.audio.setVolume('music', a.music); }));
    row('FIGHTER VOICES + CROWD', seg([['ON', true], ['OFF', false]], a.voices !== false, (v) => { a.voices = v; EC.audio.setVolume('music', a.music); }));
    row('BLOOD', seg([['ON', true], ['OFF', false]], s.blood !== false, (v) => { s.blood = v; save(); }));
    row('RENDERER', seg([['3D', '3d'], ['CLASSIC 2D', '2d']], s.renderer || '3d', (v) => { s.renderer = v; save(); toast('Reload the page to switch renderer'); }));
    row('CPU DIFFICULTY', seg([['EASY', 0.3], ['NORMAL', 0.6], ['HARD', 0.8], ['BRUTAL', 0.92], ['NIGHTMARE', 1]], s.difficulty, (v) => { s.difficulty = v; save(); }));
    row('ROUNDS', seg([['BEST OF 1', 1], ['BEST OF 3', 2], ['BEST OF 5', 3]], s.rounds, (v) => { s.rounds = v; save(); }));
    row('FINISHERS', seg([['ON', true], ['OFF', false]], s.finishers, (v) => { s.finishers = v; save(); }));
    row('SCREEN SHAKE', seg([['ON', true], ['OFF', false]], s.shake, (v) => { s.shake = v; save(); }));
    row('TOUCH CONTROLS', seg([['AUTO', 'auto'], ['ON', 'on'], ['OFF', 'off']], s.touch, (v) => { s.touch = v; save(); }));
    row('VIBRATION', seg([['ON', true], ['OFF', false]], s.vibrate, (v) => { s.vibrate = v; save(); }));
    row('GRAPHICS', seg([['AUTO', 'auto'], ['HIGH', 'high'], ['LOW', 'low']], s.quality, (v) => { s.quality = v; save(); if (EC.main) EC.main.resize(); }));
    const rb = document.createElement('button'); rb.className = 'btn'; rb.textContent = 'RESET'; rb.style.fontSize = '14px';
    rb.addEventListener('click', () => { if (window.confirm('Reset story progress and unlocks?')) { U.storage.set('story', null); U.storage.set('unlock.hollow', false); story = null; toast('Progress reset'); } });
    row('STORY PROGRESS', rb);
  }

  // ---------- main menu ----------
  function goMenu() {
    G.quitMatch();
    G.paused = false;
    G.scene = 'menu';
    document.body.classList.remove('training');
    const a = U.choice(EC.ROSTER), b = U.choice(EC.ROSTER.filter((d) => d !== a));
    G.setShowcase(a, b);
    G.setMenuStage();
    story = U.storage.get('story', null);
    $('#story-sub').textContent = story ? 'Continue: ' + EC.byId(story.char).name + ' · ' + EC.STORY.levels[story.level].tier : 'Climb the tower of the Nine Realms';
    EC.audio.playMusic('menu', 1);
    show('s-menu');
  }
  ui.goMenu = goMenu;

  // ---------- actions ----------
  const ACT = {
    story: () => { story = U.storage.get('story', null); if (story) openStory(); else openSelect('story'); },
    arcade: () => openSelect('arcade'),
    versus: () => { openSelect('versus'); toast('P1: WASD + J K L U I H O F  ·  P2: Arrows + Numpad 1-7, 0'); },
    training: () => openSelect('training'),
    moves: () => openMoves('menu'),
    'moves-back': () => { if (movesReturn === 'pause') { $('#s-moves').classList.remove('active'); ui.overlay = null; showOverlay('s-pause'); } else goMenu(); },
    settings: () => { buildSettings(); show('s-settings'); },
    install: () => {
      if (deferredInstall) { deferredInstall.prompt(); deferredInstall.userChoice.finally(() => { deferredInstall = null; $('#btn-install').classList.add('hidden'); }); }
      else showOverlay('s-install');
    },
    'install-close': () => { hideOverlay(); setTimeout(focusFirst, 30); },
    back: selBack,
    menu: goMenu,
    fight: startFromSelect,
    'story-go': storyGo,
    resume: () => G.togglePause(false),
    'pause-moves': () => openMoves('pause'),
    restart: () => { G.paused = false; hideOverlay(); beginFight(ui.lastCfg); },
    quit: () => { G.paused = false; goMenu(); },
    dummy: () => {
      const f2 = G.fighters[1]; if (!f2 || !f2.ai) return;
      const order = ['dummy', 'dummyBlock', 'fight'], names = { dummy: 'STAND', dummyBlock: 'BLOCK', fight: 'CPU FIGHTS' };
      f2.ai.mode = order[(order.indexOf(f2.ai.mode) + 1) % order.length];
      $('#dummy-mode').textContent = names[f2.ai.mode];
    },
  };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.getAttribute('data-act');
    if (ACT[act]) { if (act !== 'back' && act !== 'menu') EC.audio.play('confirm'); else EC.audio.play('back'); ACT[act](); }
  });
  $('#tpause').addEventListener('click', () => G.togglePause());

  // title
  $('#btn-start').addEventListener('click', () => {
    EC.audio.init();
    EC.audio.play('gong');
    setTimeout(() => EC.audio.say('Emberclash'), 150);
    if (U.isTouch()) {
      const el = document.documentElement;
      const rf = el.requestFullscreen || el.webkitRequestFullscreen;
      if (rf) {
        try {
          const p = rf.call(el);
          if (p && p.then) p.then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => { }); }).catch(() => { });
        } catch (er) { /* ignore */ }
      }
    }
    goMenu();
  });
  // any key / tap on title starts as well
  $('#s-title').addEventListener('click', (e) => { if (e.target.id !== 'btn-start') $('#btn-start').click(); });

  // install prompt
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; $('#btn-install').classList.remove('hidden'); });
  window.addEventListener('appinstalled', () => { $('#btn-install').classList.add('hidden'); toast('Installed! Launch EMBERCLASH from your home screen.'); });
  const standalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !standalone) $('#btn-install').classList.remove('hidden');

  // attract / demo mode: open the game with #demo to watch CPU vs CPU fights
  function startDemo() {
    const a = U.choice(EC.ROSTER), b = U.choice(EC.ROSTER.filter((d) => d !== a));
    const cfg = {
      mode: 'arcade', stage: U.choice(EC.STAGE_ORDER), badge: 'DEMO · CPU vs CPU', difficulty: 0.85, roundsToWin: 2,
      p1: { def: a, cpu: true }, p2: { def: b, cpu: true },
      onEnd: () => setTimeout(startDemo, 1500),
    };
    beginFight(cfg);
  }
  ui.startDemo = startDemo;

  ui.init = function () {
    G.setMenuStage('temple');
    G.setShowcase(EC.ROSTER[0], EC.ROSTER[1]);
    show('s-title');
    if (location.hash === '#demo') setTimeout(startDemo, 300);
  };
})();
