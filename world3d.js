/* EMBERCLASH - real-time 3D world (Three.js): lit arenas, shadows, cinematic camera,
   3D sidestep axis, blood stains, dynamic hit/projectile lights and 3D portraits. */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});
  const U = EC.U;
  const W3 = (EC.W3 = { ok: false });
  if (!window.THREE) return;
  const T = window.THREE;
  const CX = () => U.STAGE_W / 2;

  let renderer = null, scene = null, camera = null;
  let hemi, key, rim, fill, hitLight, dimPlane, projLights = [];
  let stageGroup = null, stageAnims = [], stageLights = [], propList = [];
  let stains = [];
  const tmp = new T.Vector3(), tmp2 = new T.Vector3();
  W3.theta = 0; W3.thetaT = 0; W3.orbit = 0;
  W3.models = new Map();
  W3.showModels = [null, null];

  // ---------- mapping between the fight plane and 3D world ----------
  W3.toWorld = function (x, y2d, z, out) {
    const c = Math.cos(W3.theta), s = Math.sin(W3.theta), dx = x - CX();
    return (out || new T.Vector3()).set(dx * c - z * s, -y2d, dx * s + z * c);
  };
  W3.dir = function (dx, dy, dz, out) {
    const c = Math.cos(W3.theta), s = Math.sin(W3.theta);
    return (out || new T.Vector3()).set(dx * c - dz * s, dy, dx * s + dz * c);
  };
  const flatMapper = { toWorld: (x, y, z, out) => (out || new T.Vector3()).set(x - CX(), -y, z), dir: (dx, dy, dz, out) => (out || new T.Vector3()).set(dx, dy, dz) };

  // ---------- init ----------
  W3.init = function (canvas) {
    try {
      renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    } catch (e) { console.warn('WebGL unavailable, using 2D renderer', e); return false; }
    if (!renderer.getContext()) return false;
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(36, 16 / 9, 5, 12000);
    hemi = new T.HemisphereLight(0xffffff, 0x222222, 0.7); scene.add(hemi);
    key = new T.DirectionalLight(0xffffff, 1.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera; sc.left = -650; sc.right = 650; sc.top = 650; sc.bottom = -250; sc.near = 50; sc.far = 3000;
    key.shadow.bias = -0.0008; key.shadow.normalBias = 0.8;
    scene.add(key); scene.add(key.target);
    rim = new T.DirectionalLight(0xffffff, 1.2); scene.add(rim); scene.add(rim.target);
    fill = new T.DirectionalLight(0xffffff, 0.35); scene.add(fill); scene.add(fill.target);
    hitLight = new T.PointLight(0xffffff, 0, 500, 2); scene.add(hitLight);
    for (let i = 0; i < 2; i++) { const l = new T.PointLight(0xffffff, 0, 700, 2); scene.add(l); projLights.push(l); }
    dimPlane = new T.Mesh(new T.PlaneGeometry(30000, 12000), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    dimPlane.renderOrder = 5;
    scene.add(dimPlane);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); W3.ok = false; if (EC.game) EC.game.use3D = false; });
    EC.fx.onStain = (x, size, kind) => { if (W3.ok && EC.game.use3D) W3.addStain(x, size, kind); else EC.fx.stains.push({ x, r: size * U.rand(1.2, 2.6), kind, sx: U.rand(1.4, 2.4) }); };
    EC.fx.onClear = () => W3.clearStains();
    W3.ok = true;
    return true;
  };

  W3.resize = function (cssW, cssH, pr, quality) {
    if (!renderer) return;
    renderer.setPixelRatio(pr);
    renderer.setSize(cssW, cssH, false);
    camera.aspect = cssW / cssH; camera.updateProjectionMatrix();
    renderer.shadowMap.enabled = quality !== 'low';
    key.castShadow = quality !== 'low';
    W3.quality = quality;
  };

  // ---------- procedural textures ----------
  function canvasTex(w, h, draw, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4; }
    return t;
  }
  let flameTex = null, glowTex = null;
  function getFlameTex() {
    if (flameTex) return flameTex;
    flameTex = canvasTex(128, 128, (g) => {
      const r = g.createRadialGradient(64, 76, 4, 64, 70, 60);
      r.addColorStop(0, 'rgba(255,255,230,1)'); r.addColorStop(0.25, 'rgba(255,200,90,0.9)'); r.addColorStop(0.6, 'rgba(255,90,20,0.35)'); r.addColorStop(1, 'rgba(255,40,0,0)');
      g.fillStyle = r; g.beginPath(); g.ellipse(64, 70, 40, 60, 0, 0, Math.PI * 2); g.fill();
    });
    return flameTex;
  }
  function getGlowTex() {
    if (glowTex) return glowTex;
    glowTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    return glowTex;
  }
  const FLOOR = { temple: 'tiles', temple2: 'planks', rift: 'obsidian', quarry: 'sand', spire: 'ice', bridge: 'planks', catacombs: 'tiles', sanctum: 'tiles', throne: 'obsidian' };
  function floorTexture(id, def) {
    const style = FLOOR[id] || 'tiles';
    const r = U.seeded(id.length * 977 + 13);
    return canvasTex(1024, 1024, (g, w, h) => {
      g.fillStyle = def.floor[0]; g.fillRect(0, 0, w, h);
      if (style === 'tiles') {
        const n = 8, ts = w / n;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          g.fillStyle = U.mix(def.floor[0], def.floor[1], r() * 0.6);
          g.fillRect(x * ts + 3, y * ts + 3, ts - 6, ts - 6);
          for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(0,0,0,' + r() * 0.15 + ')'; g.fillRect(x * ts + r() * ts, y * ts + r() * ts, 3 + r() * 8, 2 + r() * 6); }
        }
        g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 6;
        for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * ts, 0); g.lineTo(i * ts, h); g.stroke(); g.beginPath(); g.moveTo(0, i * ts); g.lineTo(w, i * ts); g.stroke(); }
      } else if (style === 'planks') {
        const n = 10, ph = h / n;
        for (let i = 0; i < n; i++) {
          g.fillStyle = U.mix(def.floor[0], def.floor[1], r() * 0.5); g.fillRect(0, i * ph + 2, w, ph - 4);
          g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1;
          for (let k = 0; k < 14; k++) { g.beginPath(); const y = i * ph + r() * ph; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + r() * 6, w * 0.6, y - r() * 6, w, y); g.stroke(); }
          g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(r() * w, i * ph, 6, ph);
        }
      } else if (style === 'sand') {
        for (let k = 0; k < 9000; k++) { g.fillStyle = 'rgba(' + (r() < 0.5 ? '255,220,170,' : '40,20,10,') + r() * 0.12 + ')'; g.fillRect(r() * w, r() * h, 2, 2); }
        g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 3;
        for (let k = 0; k < 20; k++) { g.beginPath(); const y = r() * h; g.moveTo(0, y); for (let x = 0; x <= w; x += 64) g.lineTo(x, y + Math.sin(x * 0.01 + k) * 10); g.stroke(); }
      } else if (style === 'ice') {
        g.fillStyle = def.floor[0]; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(230,250,255,.35)'; g.lineWidth = 2;
        for (let k = 0; k < 40; k++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let j = 0; j < 5; j++) { x += (r() - 0.5) * 160; y += (r() - 0.5) * 160; g.lineTo(x, y); } g.stroke(); }
      } else { // obsidian with glowing veins
        g.fillStyle = def.floor[1]; g.fillRect(0, 0, w, h);
        for (let k = 0; k < 200; k++) { g.fillStyle = 'rgba(255,255,255,' + r() * 0.04 + ')'; g.fillRect(r() * w, r() * h, 20 + r() * 80, 2 + r() * 20); }
        g.strokeStyle = U.rgba(def.line, 0.55); g.lineWidth = 3;
        for (let k = 0; k < 14; k++) { g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let j = 0; j < 6; j++) { x += (r() - 0.5) * 200; y += (r() - 0.5) * 200; g.lineTo(x, y); } g.stroke(); }
      }
    }, 9);
  }
  function panorama(id, def) {
    return canvasTex(4096, 1024, (g, w, h) => {
      const hz = 880;
      const gr = g.createLinearGradient(0, 0, 0, hz);
      gr.addColorStop(0, def.sky[0]); gr.addColorStop(0.55, def.sky[1]); gr.addColorStop(1, def.sky[2]);
      g.fillStyle = gr; g.fillRect(0, 0, w, hz);
      g.fillStyle = U.mix(def.fog, def.floor[0], 0.5); g.fillRect(0, hz, w, h - hz);
      const r = U.seeded(id.length * 31 + 7);
      if (def.particles === 'star' || def.aurora || def.portal || def.lightning) { for (let i = 0; i < 400; i++) { g.fillStyle = 'rgba(255,255,255,' + r() * 0.8 + ')'; g.fillRect(r() * w, r() * hz * 0.7, 2, 2); } }
      [w * 0.25, w * 0.75].forEach((x) => {
        const sg = g.createRadialGradient(x, hz - 260, 10, x, hz - 260, 520);
        sg.addColorStop(0, U.rgba(def.sun, 0.85)); sg.addColorStop(0.15, U.rgba(def.sun, 0.35)); sg.addColorStop(1, U.rgba(def.sun, 0));
        g.fillStyle = sg; g.fillRect(0, 0, w, hz);
      });
      if (def.aurora) {
        for (let k = 0; k < 3; k++) {
          g.fillStyle = U.rgba(k === 1 ? '#7dffc8' : '#7fdcff', 0.12);
          g.beginPath(); g.moveTo(0, 150 + k * 60);
          for (let x = 0; x <= w; x += 60) g.lineTo(x, 150 + k * 60 + Math.sin(x * 0.004 + k) * 70);
          for (let x = w; x >= 0; x -= 60) g.lineTo(x, 300 + k * 60 + Math.sin(x * 0.003 + k) * 80);
          g.fill();
        }
      }
      const far = EC.stages.silhouette(def.far, U.mix(def.farColor, def.sky[2], 0.45), id.length + 1, 2600, 300, 0);
      const mid = EC.stages.silhouette(def.far, def.midColor, id.length + 2, 2800, 340, 1);
      for (let i = 0; i < 2; i++) g.drawImage(far, i * w / 2, hz - 380, w / 2 + 2, 380);
      const hzg = g.createLinearGradient(0, hz - 200, 0, hz);
      hzg.addColorStop(0, U.rgba(def.fog, 0)); hzg.addColorStop(1, U.rgba(def.fog, 0.35));
      g.fillStyle = hzg; g.fillRect(0, hz - 200, w, 200);
      for (let i = 0; i < 2; i++) g.drawImage(mid, i * w / 2 + w / 4, hz - 300, w / 2 + 2, 300);
      for (let i = 0; i < 2; i++) g.drawImage(mid, i * w / 2 - w / 4, hz - 300, w / 2 + 2, 300);
      const hb = g.createLinearGradient(0, hz - 60, 0, hz + 40);
      hb.addColorStop(0, U.rgba(def.fog, 0)); hb.addColorStop(1, U.rgba(U.mix(def.fog, def.floor[0], 0.5), 1));
      g.fillStyle = hb; g.fillRect(0, hz - 60, w, 100);
    });
  }

  // ---------- 3D props ----------
  function stoneMat(def, k) { return new T.MeshStandardMaterial({ color: U.shade(def.midColor, k == null ? 0.38 : k), roughness: 0.92, metalness: 0.02 }); }
  function glowMat(col, i) { return new T.MeshStandardMaterial({ color: col, emissive: new T.Color(col), emissiveIntensity: i || 1.6, roughness: 0.4 }); }
  function flame(group, y, scale, col) {
    const sp = new T.Sprite(new T.SpriteMaterial({ map: getFlameTex(), color: new T.Color(col || '#ffd27a'), blending: T.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.position.y = y; sp.scale.set(scale * 0.7, scale, 1);
    group.add(sp);
    stageAnims.push((t) => { const f = 1 + Math.sin(t * 0.3 + y) * 0.08 + Math.sin(t * 0.77 + scale) * 0.06; sp.scale.set(scale * 0.7 * f, scale * f, 1); });
    const halo = new T.Sprite(new T.SpriteMaterial({ map: getGlowTex(), color: new T.Color(col || '#ff8a2a'), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.35 }));
    halo.position.y = y; halo.scale.set(scale * 3, scale * 3, 1); group.add(halo);
    return sp;
  }
  function mesh(geo, mat, x, y, z, parent) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; }
  function buildProp(type, def, seed) {
    const g = new T.Group();
    const st = stoneMat(def);
    let lightY = 0;
    switch (type) {
      case 'pillar':
        mesh(new T.CylinderGeometry(28, 32, 400, 18), st, 0, 200, 0, g);
        mesh(new T.BoxGeometry(84, 26, 84), stoneMat(def, 0.25), 0, 413, 0, g);
        mesh(new T.BoxGeometry(84, 26, 84), stoneMat(def, 0.25), 0, 13, 0, g);
        break;
      case 'torch':
        mesh(new T.CylinderGeometry(5, 7, 170, 8), st, 0, 85, 0, g);
        mesh(new T.CylinderGeometry(22, 10, 18, 12), stoneMat(def, 0.1), 0, 175, 0, g);
        flame(g, 205, 62, '#ffd27a'); lightY = 210;
        break;
      case 'brazier':
        for (let i = 0; i < 3; i++) { const l = mesh(new T.CylinderGeometry(4, 4, 130, 6), st, Math.cos(i * 2.1) * 26, 62, Math.sin(i * 2.1) * 26, g); l.rotation.z = Math.cos(i * 2.1) * 0.25; l.rotation.x = -Math.sin(i * 2.1) * 0.25; }
        mesh(new T.CylinderGeometry(48, 26, 34, 16), stoneMat(def, 0.1), 0, 132, 0, g);
        flame(g, 182, 120, '#ff9a4a'); lightY = 190;
        break;
      case 'lantern': {
        mesh(new T.BoxGeometry(56, 22, 56), st, 0, 11, 0, g);
        mesh(new T.CylinderGeometry(10, 12, 110, 8), st, 0, 77, 0, g);
        mesh(new T.BoxGeometry(56, 52, 56), st, 0, 158, 0, g);
        mesh(new T.BoxGeometry(42, 36, 58), glowMat(def.line, 1.8), 0, 158, 0, g);
        mesh(new T.BoxGeometry(58, 36, 42), glowMat(def.line, 1.8), 0, 158, 0, g);
        const roof = mesh(new T.ConeGeometry(52, 44, 4), stoneMat(def, 0.15), 0, 206, 0, g); roof.rotation.y = Math.PI / 4;
        lightY = 160;
        break;
      }
      case 'crystal': {
        const m = new T.MeshStandardMaterial({ color: def.line, emissive: new T.Color(def.line), emissiveIntensity: 0.9, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.85 });
        [[0, 150, 34], [40, 100, 24], [-38, 80, 20], [16, 60, 16]].forEach((c, i) => { const o = mesh(new T.OctahedronGeometry(1, 0), m, c[0], c[1] / 2, (i % 2 ? 1 : -1) * 12, g); o.scale.set(c[2], c[1] / 2 + 10, c[2]); o.rotation.z = (i - 1.5) * 0.2; });
        lightY = 90;
        break;
      }
      case 'monolith': {
        mesh(new T.BoxGeometry(86, 340, 40), stoneMat(def, 0.05), 0, 170, 0, g);
        const rm = glowMat(def.line, 2);
        for (let i = 0; i < 5; i++) mesh(new T.BoxGeometry(14, 24, 42), rm, 0, 60 + i * 52, 0, g);
        stageAnims.push((t) => { rm.emissiveIntensity = 1.4 + Math.sin(t * 0.04 + seed) * 0.8; });
        break;
      }
      case 'rock': { const m = mesh(new T.DodecahedronGeometry(90, 0), new T.MeshStandardMaterial({ color: U.shade(def.midColor, 0.45), roughness: 1, flatShading: true }), 0, 40, 0, g); m.scale.set(1.3, 0.75, 1); m.rotation.y = seed; break; }
      case 'statue': {
        mesh(new T.BoxGeometry(150, 50, 110), st, 0, 25, 0, g);
        mesh(new T.BoxGeometry(90, 200, 70), st, 0, 150, 0, g);
        mesh(new T.SphereGeometry(36, 12, 8), st, 0, 286, 0, g);
        mesh(new T.BoxGeometry(32, 150, 40), st, -64, 180, 0, g); mesh(new T.BoxGeometry(32, 150, 40), st, 64, 180, 0, g);
        mesh(new T.BoxGeometry(44, 6, 74), glowMat(def.line, 2.2), 0, 290, 0, g);
        break;
      }
      case 'railpost':
        mesh(new T.CylinderGeometry(10, 12, 150, 10), st, 0, 75, 0, g);
        mesh(new T.SphereGeometry(15, 12, 8), st, 0, 156, 0, g);
        break;
      case 'banner': {
        mesh(new T.CylinderGeometry(4, 5, 340, 8), st, 0, 170, 0, g);
        const cl = mesh(new T.PlaneGeometry(110, 160, 6, 1), new T.MeshStandardMaterial({ color: U.shade(def.line, -0.4), side: T.DoubleSide, roughness: 0.9 }), 58, 250, 0, g);
        stageAnims.push((t) => { cl.rotation.y = Math.sin(t * 0.03 + seed) * 0.3; });
        break;
      }
      case 'tomb': {
        mesh(new T.BoxGeometry(84, 90, 30), st, 0, 45, 0, g);
        const top = mesh(new T.CylinderGeometry(42, 42, 30, 16, 1, false, 0, Math.PI), st, 0, 90, 0, g); top.rotation.x = Math.PI / 2; top.rotation.z = Math.PI / 2;
        mesh(new T.BoxGeometry(8, 50, 32), stoneMat(def, -0.1), 0, 100, 0, g);
        break;
      }
      case 'candles':
        for (let i = 0; i < 4; i++) {
          const hh = 30 + ((Math.floor(seed) * 7 + i * 13) % 30);
          const cg = new T.Group(); cg.position.set(-30 + i * 20, 0, (i % 2) * 12); g.add(cg);
          mesh(new T.CylinderGeometry(5, 5, hh, 8), new T.MeshStandardMaterial({ color: '#d8d0b8', roughness: 0.6 }), 0, hh / 2, 0, cg);
          flame(cg, hh + 10, 18, '#ffd27a');
        }
        lightY = 60;
        break;
      case 'kelp': {
        const km = new T.MeshStandardMaterial({ color: U.shade(def.line, -0.55), roughness: 0.8 });
        for (let k = 0; k < 3; k++) {
          const stalk = mesh(new T.CylinderGeometry(3, 9, 320, 8, 6), km, k * 24 - 24, 160, (k % 2) * 16, g);
          stageAnims.push((t) => { stalk.rotation.z = Math.sin(t * 0.03 + k + seed) * 0.12; stalk.rotation.x = Math.cos(t * 0.025 + k) * 0.08; });
        }
        break;
      }
      case 'tree': {
        mesh(new T.CylinderGeometry(14, 24, 260, 10), new T.MeshStandardMaterial({ color: '#3a1a20', roughness: 0.95 }), 0, 130, 0, g);
        const bm = new T.MeshStandardMaterial({ color: '#ff9ab8', roughness: 0.8, emissive: new T.Color('#5a1a2a'), emissiveIntensity: 0.4 });
        [[-60, 270, 0, 60], [10, 310, 20, 74], [70, 262, -10, 56], [-10, 248, -30, 64], [30, 220, 40, 46]].forEach((c) => mesh(new T.SphereGeometry(c[3], 14, 10), bm, c[0], c[1], c[2], g));
        break;
      }
      default: break;
    }
    g.userData.lightY = lightY;
    return g;
  }

  // ---------- stage ----------
  W3.buildStage = function (id) {
    if (!W3.ok) return;
    if (W3.stageId === id && stageGroup) return;
    if (stageGroup) {
      scene.remove(stageGroup);
      stageGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
      stageLights.forEach((l) => scene.remove(l));
    }
    W3.clearStains();
    stageAnims = []; stageLights = []; propList = [];
    W3.stageId = id;
    const def = EC.STAGES[id] || EC.STAGES.temple;
    W3.def = def;
    stageGroup = new T.Group();
    scene.add(stageGroup);
    const fogCol = new T.Color(U.mix(def.fog, def.floor[0], 0.5));
    scene.fog = new T.Fog(fogCol, 1600, 4400);
    scene.background = new T.Color(def.sky[0]);
    // sky panorama cylinder + dome
    const pano = new T.Mesh(new T.CylinderGeometry(3400, 3400, 2000, 72, 1, true), new T.MeshBasicMaterial({ map: panorama(id, def), side: T.BackSide, fog: false }));
    pano.position.y = 2000 / 2 - 2000 * (1 - 880 / 1024) + 0;
    stageGroup.add(pano);
    const dome = new T.Mesh(new T.SphereGeometry(3450, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: def.sky[0], side: T.BackSide, fog: false }));
    dome.position.y = pano.position.y + 990; dome.scale.y = 0.35;
    stageGroup.add(dome);
    // floor
    const reflective = (def.reflect || 0) > 0.2;
    const floor = new T.Mesh(new T.CircleGeometry(4200, 64), new T.MeshStandardMaterial({ map: floorTexture(id, def), roughness: reflective ? 0.5 : 0.88, metalness: reflective ? 0.15 : 0.04, color: 0xffffff }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    stageGroup.add(floor);
    // arena rune ring
    const ring = new T.Mesh(new T.RingGeometry(1040, 1058, 128), new T.MeshBasicMaterial({ color: def.line, transparent: true, opacity: 0.35, fog: true }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.6; stageGroup.add(ring);
    const ring2 = new T.Mesh(new T.RingGeometry(1080, 1084, 128), new T.MeshBasicMaterial({ color: def.line, transparent: true, opacity: 0.2 }));
    ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.6; stageGroup.add(ring2);
    // props in a ring around the arena
    const r = U.seeded(id.length * 101 + 3);
    const N = 22;
    for (let i = 0; i < N; i++) {
      const type = def.props[i % def.props.length];
      const ang = (i / N) * Math.PI * 2 + r() * 0.15;
      const rad = 1250 + r() * 900;
      const p = buildProp(type, def, r() * 100);
      p.position.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
      p.rotation.y = -ang + Math.PI / 2;
      const sc = 0.9 + r() * 0.5; p.scale.set(sc, sc, sc);
      stageGroup.add(p); propList.push(p);
      if (p.userData.lightY && stageLights.length < 3 && rad < 1700) {
        const l = new T.PointLight(new T.Color(def.line).lerp(new T.Color('#ffb060'), 0.4), 1.4, 1500, 2);
        l.position.set(p.position.x, p.userData.lightY * sc, p.position.z);
        scene.add(l); stageLights.push(l);
        const base = 1.4, ph = r() * 10;
        stageAnims.push((t) => { l.intensity = base + Math.sin(t * 0.21 + ph) * 0.15 + Math.sin(t * 0.53 + ph) * 0.1; });
      }
    }
    // portal for void stages
    if (def.portal) {
      const pg = new T.Group(); pg.position.set(0, 1100, 3000);
      for (let i = 0; i < 5; i++) {
        const tor = new T.Mesh(new T.TorusGeometry(220 + i * 70, 6 + i * 2, 8, 64), new T.MeshBasicMaterial({ color: def.line, transparent: true, opacity: 0.55 - i * 0.08, blending: T.AdditiveBlending, fog: false }));
        tor.scale.y = 0.4; pg.add(tor);
        stageAnims.push((t) => { tor.rotation.z = t * 0.004 * (i % 2 ? 1 : -1.3); });
      }
      const core = new T.Sprite(new T.SpriteMaterial({ map: getGlowTex(), color: new T.Color(def.sun), blending: T.AdditiveBlending, transparent: true, fog: false }));
      core.scale.set(600, 600, 1); pg.add(core);
      stageGroup.add(pg);
      stageAnims.push(() => { pg.lookAt(camera.position); });
    }
    if (def.rays) {
      for (let i = 0; i < 5; i++) {
        const ray = new T.Mesh(new T.ConeGeometry(160, 1800, 16, 1, true), new T.MeshBasicMaterial({ color: '#bffcf5', transparent: true, opacity: 0.05, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
        ray.position.set(-1200 + i * 600, 800, 600 + (i % 2) * 400); ray.rotation.z = 0.25;
        stageGroup.add(ray);
        stageAnims.push((t) => { ray.material.opacity = 0.04 + 0.03 * Math.sin(t * 0.02 + i); });
      }
    }
    // lighting mood
    hemi.color.set(U.mix(def.sky[2], '#ffffff', 0.35)); hemi.groundColor.set(U.mix(def.floor[1], '#000000', 0.2)); hemi.intensity = 0.75;
    key.color.set(U.mix(def.sun, '#ffffff', 0.55)); key.intensity = (def.reflect || 0) > 0.2 ? 1.25 : 1.5;
    rim.color.set(def.fog); rim.intensity = 1.5;
    fill.color.set(U.mix(def.sky[1], '#ffffff', 0.3)); fill.intensity = 0.35;
  };

  // ---------- blood stains on the floor ----------
  const stainGeo = new T.CircleGeometry(1, 14);
  const stainMats = {
    red: new T.MeshStandardMaterial({ color: '#4a0006', roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -2 }),
    ichor: new T.MeshStandardMaterial({ color: '#12040c', roughness: 0.2, transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }),
    ecto: new T.MeshStandardMaterial({ color: '#1f8a40', emissive: new T.Color('#1f8a40'), emissiveIntensity: 0.8, roughness: 0.3, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -2 }),
  };
  W3.addStain = function (x, size, kind) {
    if (!scene) return;
    if (Math.random() < 0.45) return;
    const m = new T.Mesh(stainGeo, stainMats[kind] || stainMats.red);
    W3.toWorld(x, 0, U.rand(-22, 22), m.position);
    m.position.y = 0.8 + stains.length * 0.002;
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.random() * Math.PI;
    const r = size * U.rand(0.7, 1.5);
    m.scale.set(r * U.rand(1.1, 1.8), r, 1);
    m.receiveShadow = true;
    scene.add(m); stains.push(m);
    if (stains.length > 45) scene.remove(stains.shift());
  };
  W3.clearStains = function () { stains.forEach((m) => scene && scene.remove(m)); stains = []; };

  // ---------- per-frame ----------
  function poseDummy(def, age, facing) {
    const P = EC.POSES;
    const f = { def, x: 0, y: 0, facing, rp: P.idle.slice(), age, state: 'idle', hp: 1, maxHp: 1, pal: def._pal || (def._pal = EC.render.makePal(def.colors)), expr: 'neutral', cloth: null };
    const br = Math.sin(age * 0.06) * 1.8;
    f.rp[1] += br; f.rp[5] += br * 0.5; f.rp[7] += br * 0.5;
    return f;
  }
  function syncModel(f, scene3) {
    let m = W3.models.get(f);
    if (!m) { m = new EC.Human3D(f.def); W3.models.set(f, m); scene3.add(m.root); }
    m.update(f, W3);
    return m;
  }
  W3.clearModels = function () {
    W3.models.forEach((m) => m.dispose());
    W3.models.clear();
  };

  W3.hitFlash = function (x, y, heavy, elem) {
    if (!hitLight) return;
    const cols = (EC.ELEM[elem] || EC.ELEM.hit);
    W3.toWorld(x, y, -60, hitLight.position);
    hitLight.color.set(cols[1]);
    hitLight.intensity = heavy ? 5 : 3;
  };
  W3.sidestep = function (dir) { W3.thetaT += dir * 0.38; };

  W3.frame = function (G) {
    if (!W3.ok) return;
    const t = G.frame;
    const stId = G.scene === 'fight' ? (G.stage && G.stage.id) : (G.menuStage && G.menuStage.id);
    if (stId) W3.buildStage(stId);
    W3.theta += (W3.thetaT - W3.theta) * 0.12;
    // fighters / showcase models
    const live = new Set();
    if (G.scene === 'fight') {
      G.fighters.forEach((f) => { syncModel(f, scene); live.add(f); });
      W3.showModels.forEach((m, i) => { if (m) { m.dispose(); W3.showModels[i] = null; } });
    } else {
      [0, 1].forEach((i) => {
        const def = G.showcase[i];
        let sm = W3.showModels[i];
        if (!def) { if (sm) { sm.dispose(); W3.showModels[i] = null; } return; }
        if (!sm || sm.def !== def) { if (sm) sm.dispose(); sm = W3.showModels[i] = new EC.Human3D(def); scene.add(sm.root); sm.dummy = null; }
        const facing = i ? -1 : 1;
        const d = sm.dummy || (sm.dummy = poseDummy(def, t, facing));
        const nd = poseDummy(def, t, facing);
        d.rp = nd.rp; d.age = t;
        d.x = G.cam.x + (i ? 1 : -1) * (G.scene === 'select' ? 300 : 260);
        d.J = EC.render.solve(d);
        EC.render.updateCloth(d, d.J);
        sm.update(d, W3);
      });
    }
    W3.models.forEach((m, f) => { if (!live.has(f)) { m.dispose(); W3.models.delete(f); } });

    // camera
    const c = G.cam;
    let orbitT = 0;
    if (G.scene !== 'fight') orbitT = Math.sin(t * 0.004) * 0.35;
    else if (G.phase === 'versus') orbitT = 1.0 * Math.max(0, 1 - G.phaseT / 120);
    else if (G.phase === 'intro') orbitT = 0;
    else if (G.superT > 0 && G.superBy) orbitT = -0.45 * G.superBy.facing;
    else if (G.fin) orbitT = 0.4 * Math.sin(G.fin.t * 0.012 + 0.6);
    else if (G.phase === 'ko') orbitT = 0.3;
    else if (G.phase === 'over' || G.phase === 'roundEnd') orbitT = Math.sin(G.phaseT * 0.008) * 0.55;
    W3.orbit += (orbitT - W3.orbit) * 0.05;
    const M = W3.toWorld(c.x, 0, 0, tmp);
    const Zd = W3.dir(0, 0, 1, tmp2);
    const dist = 700 / c.zoom;
    const ox = -Zd.x * dist, oz = -Zd.z * dist;
    const co = Math.cos(W3.orbit), so = Math.sin(W3.orbit);
    const sx = (Math.random() - 0.5) * G.shakeA * 1.2, sy = (Math.random() - 0.5) * G.shakeA * 1.2;
    camera.position.set(M.x + ox * co - oz * so + sx, 175 + c.lift * 0.9 + sy, M.z + ox * so + oz * co);
    camera.lookAt(M.x, 112 + c.lift * 0.75, M.z);
    // lights follow the action
    key.position.set(M.x - 420, 950, M.z - 700); key.target.position.set(M.x, 0, M.z); key.target.updateMatrixWorld();
    rim.position.set(M.x + Zd.x * 800, 500, M.z + Zd.z * 800); rim.target.position.set(M.x, 100, M.z); rim.target.updateMatrixWorld();
    fill.position.set(M.x + 600, 300, M.z - 400); fill.target.position.set(M.x, 100, M.z); fill.target.updateMatrixWorld();
    hitLight.intensity *= 0.82;
    // projectile lights
    projLights.forEach((l, i) => {
      const p = G.scene === 'fight' && G.projectiles[i];
      if (p) { W3.toWorld(p.x, -p.y, -30, l.position); l.color.set((EC.ELEM[p.elem] || EC.ELEM.hit)[1]); l.intensity = p.kind === 'beam' ? 6 : 2.4; } else l.intensity = 0;
    });
    // lightning flashes on storm stages
    if (W3.def && W3.def.lightning) { if (Math.random() < 0.004) W3.flashT = 12; if (W3.flashT > 0) { W3.flashT--; hemi.intensity = 0.75 + W3.flashT * 0.15; } else hemi.intensity = 0.75; }
    // background dimming behind the fighters (supers / finishers)
    const dim = G.dim || 0;
    dimPlane.visible = dim > 0.01;
    if (dimPlane.visible) {
      dimPlane.material.opacity = Math.min(0.92, dim * 1.1);
      dimPlane.position.copy(M).addScaledVector(Zd, 170); dimPlane.position.y = 0;
      dimPlane.lookAt(camera.position.x, 0, camera.position.z);
    }
    // hide props that would block the camera
    propList.forEach((p) => { const dx = p.position.x - camera.position.x, dz = p.position.z - camera.position.z; p.visible = dx * dx + dz * dz > 420 * 420; });
    stageAnims.forEach((fn) => fn(t));
    renderer.render(scene, camera);
  };

  // affine transform that maps the old 2D fight-plane coordinates onto the 3D camera view
  const pv = new T.Vector3();
  function project(x, y, out) {
    W3.toWorld(x, y, 0, pv).project(camera);
    out.x = (pv.x + 1) / 2 * U.W; out.y = (1 - pv.y) / 2 * U.H;
    return out;
  }
  W3.project = project;
  W3.overlayMatrix = function () {
    const cx = EC.game.cam.x;
    const a = project(cx, 0, {}), b = project(cx + 100, 0, {}), c = project(cx, -100, {});
    const ex = { x: (b.x - a.x) / 100, y: (b.y - a.y) / 100 };
    const ey = { x: (c.x - a.x) / -100, y: (c.y - a.y) / -100 };
    return [ex.x, ex.y, ey.x, ey.y, a.x - cx * ex.x, a.y - cx * ex.y];
  };

  // ---------- 3D portraits ----------
  let pRenderer = null, pScene = null, pCam = null;
  W3.portrait = function (def, w, h) {
    try {
      if (!pRenderer) {
        const cv = document.createElement('canvas');
        pRenderer = new T.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true });
        pRenderer.outputEncoding = T.sRGBEncoding; pRenderer.toneMapping = T.ACESFilmicToneMapping; pRenderer.toneMappingExposure = 1.2;
        pScene = new T.Scene();
        pScene.add(new T.HemisphereLight(0xffffff, 0x332222, 0.9));
        const kl = new T.DirectionalLight(0xffffff, 1.4); kl.position.set(-200, 300, -400); pScene.add(kl);
        const rl = new T.DirectionalLight(0xff9a50, 1.2); rl.position.set(300, 200, 300); pScene.add(rl);
        pCam = new T.PerspectiveCamera(26, 1, 1, 5000);
      }
      pRenderer.setSize(w, h, false);
      pCam.aspect = w / h; pCam.updateProjectionMatrix();
      const m = new EC.Human3D(def);
      pScene.add(m.root);
      const d = poseDummy(def, 0, 1); d.x = CX();
      d.J = EC.render.solve(d);
      for (let i = 0; i < 30; i++) EC.render.updateCloth(d, d.J);
      m.update(d, flatMapper);
      const headY = -d.J.head.y, s = def.scale;
      pCam.position.set(90 * s, headY - 10 * s, -260 * s);
      pCam.lookAt(0, headY - 34 * s, 0);
      pRenderer.render(pScene, pCam);
      const out = document.createElement('canvas'); out.width = w; out.height = h;
      out.getContext('2d').drawImage(pRenderer.domElement, 0, 0);
      m.dispose();
      return out;
    } catch (e) { return null; }
  };
})();
