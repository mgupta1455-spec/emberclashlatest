/* EMBERCLASH - procedural 3D humanoid models (Three.js) driven by the fighter's IK skeleton.
   Faces with eyes, brows, nose, ears, mouth expressions, tears and blood marks; per-character
   hair/headgear, clothing, armour, capes and weapons. */
(function () {
  'use strict';
  const EC = (window.EC = window.EC || {});
  const U = EC.U;
  if (!window.THREE) { EC.Human3D = null; return; }
  const T = window.THREE;
  const UPV = new T.Vector3(0, 1, 0);

  const GEO = {
    sphere: new T.SphereGeometry(1, 22, 16),
    sphereLo: new T.SphereGeometry(1, 12, 8),
    box: new T.BoxGeometry(1, 1, 1),
    cone: new T.ConeGeometry(1, 1, 14),
    cone4: new T.ConeGeometry(1, 1, 4),
    torus: new T.TorusGeometry(1, 0.12, 8, 28),
    smile: new T.TorusGeometry(1, 0.2, 6, 14, Math.PI),
    cyl: new T.CylinderGeometry(1, 1, 1, 16, 1, true),
    dodeca: new T.DodecahedronGeometry(1, 0),
    octa: new T.OctahedronGeometry(1, 0),
    hood: new T.SphereGeometry(1, 20, 14, Math.PI + 0.8, Math.PI * 2 - 1.6, 0, Math.PI * 0.78),
    helm: new T.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
  };
  const tmpA = new T.Vector3(), tmpB = new T.Vector3(), tmpC = new T.Vector3();
  const tmpM = new T.Matrix4();
  const clipPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);

  function taper(rb, rt) { return new T.CylinderGeometry(rt, rb, 1, 16, 1); }

  class Human3D {
    constructor(def) {
      this.def = def;
      const s = def.scale, b = def.build, sb = s * b;
      this.s = s; this.sb = sb;
      this.root = new T.Group();
      this.root.name = 'fighter-' + def.id;
      this.mats = [];
      this.geos = [];
      const c = def.colors;
      const reg = (m) => { this.mats.push({ m, color: m.color.clone(), em: m.emissive.clone(), ei: m.emissiveIntensity }); return m; };
      const std = (col, rough, metal, extra) => reg(new T.MeshStandardMaterial(Object.assign({ color: col, roughness: rough == null ? 0.8 : rough, metalness: metal || 0 }, extra || {})));
      const rock = def.head === 'rock';
      const armored = def.head === 'finhelm' || def.head === 'king';
      const M = (this.M = {
        skin: std(c.skin, rock ? 0.95 : 0.52, 0, rock ? { flatShading: true } : null),
        cloth: std(c.cloth, 0.82),
        pants: std(c.pants, 0.85),
        gear: std(c.gear, armored ? 0.35 : 0.6, armored ? 0.6 : 0.15),
        trim: std(c.trim, 0.35, 0.45),
        hair: std(c.hair, 0.65),
        glow: std(c.glow, 0.4, 0, { emissive: new T.Color(c.glow), emissiveIntensity: 1.5 }),
        eyeW: std('#f4f0ea', 0.25),
        iris: std(def.head === 'monk' || def.head === 'storm' || def.head === 'icecrown' || def.head === 'kasa' ? '#3a2416' : c.eye, 0.25, 0, { emissive: new T.Color(c.eye), emissiveIntensity: 0.35 }),
        glowEye: std(c.eye, 0.3, 0, { emissive: new T.Color(c.eye), emissiveIntensity: 2.2 }),
        mouth: std('#2a0606', 0.6),
        lips: std(U.mix(c.skin, '#8a2a2a', 0.35), 0.45),
        teeth: std('#efe9dc', 0.3),
        blood: std('#5c0008', 0.22, 0.1),
        tear: std('#cfeeff', 0.05, 0.1, { emissive: new T.Color('#6ab8ff'), emissiveIntensity: 0.4 }),
        socket: std('#050805', 0.9),
        metal: std('#d8dee8', 0.15, 0.95),
      });
      // ---- builders ----
      const add = (geo, mat, parent, shadow) => {
        const m = new T.Mesh(geo, mat);
        m.castShadow = shadow !== false; m.receiveShadow = false;
        (parent || this.root).add(m);
        return m;
      };
      const tap = (rb, rt) => { const g = taper(rb, rt); this.geos.push(g); return g; };
      this.add = add;
      const armMat = def.bareArms ? M.skin : M.cloth;
      const foreMat = def.bareArms ? M.skin : M.cloth;
      const bare = def.head === 'monk' || def.head === 'rock';
      // limbs (placed in world space every frame)
      this.L = {};
      ['F', 'B'].forEach((k) => {
        this.L['ua' + k] = add(tap(7.6 * sb, 5.8 * sb), armMat);
        this.L['bi' + k] = add(GEO.sphere, armMat);
        this.L['fm' + k] = add(GEO.sphere, foreMat);
        this.L['cf' + k] = add(GEO.sphere, M.pants);
        this.L['qd' + k] = add(GEO.sphere, M.pants);
        this.L['el' + k] = add(GEO.sphereLo, armMat); this.L['el' + k].userData.r = 5.8 * sb;
        this.L['fa' + k] = add(tap(5.8 * sb, 4.3 * sb), foreMat);
        this.L['gl' + k] = add(tap(5.2 * sb, 4.7 * sb), def.head === 'monk' ? M.trim : M.gear);
        this.L['hd' + k] = add(GEO.sphere, def.head === 'monk' ? M.skin : M.gear);
        this.L['dl' + k] = add(GEO.sphere, armMat); this.L['dl' + k].userData.r = 8.6 * sb;
        this.L['hp' + k] = add(GEO.sphereLo, M.pants); this.L['hp' + k].userData.r = 10 * sb;
        this.L['th' + k] = add(tap(10.6 * sb, 7.4 * sb), M.pants);
        this.L['kn' + k] = add(GEO.sphereLo, M.pants); this.L['kn' + k].userData.r = 7.3 * sb;
        this.L['sh' + k] = add(tap(7.1 * sb, 4.9 * sb), M.pants);
        this.L['bt' + k] = add(tap(6.6 * sb, 5.6 * sb), M.gear);
        this.L['ft' + k] = add(GEO.box, M.gear);
      });
      this.neck = add(tap(6.4 * sb, 5.8 * sb), M.skin);

      // ---- torso (local: X forward, Y up, Z side) ----
      const tor = (this.torso = new T.Group());
      tor.matrixAutoUpdate = false;
      this.root.add(tor);
      const chestMat = rock ? M.skin : bare ? M.skin : def.head === 'finhelm' ? M.gear : M.cloth;
      const bellyMat = rock || bare || def.head === 'storm' || def.head === 'finhelm' ? M.skin : M.cloth;
      const el = (geo, mat, x, y, z, sx, sy, sz, parent) => { const m = add(geo, mat, parent || tor); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; };
      el(GEO.sphere, M.pants, 0, 4 * s, 0, 12 * sb, 11 * s, 16 * sb);
      el(GEO.sphere, bellyMat, 1 * s, 24 * s, 0, 11.5 * sb, 16 * s, 14.5 * sb);
      el(GEO.sphere, chestMat, 2 * s, 43 * s, 0, 14 * sb, 17.5 * s, 19.5 * sb);
      if (bare || def.head === 'storm') {
        [-1, 1].forEach((sd) => el(GEO.sphere, def.head === 'storm' ? M.cloth : chestMat, 10 * sb, 45 * s, sd * 8 * sb, 6 * sb, 7.5 * s, 8.5 * sb));
      }
      if (bare && !rock) {
        // abdominal definition
        for (let i = 0; i < 3; i++) [-1, 1].forEach((sd) => el(GEO.sphereLo, M.skin, 10.6 * sb, (16 + i * 8) * s, sd * 3.6 * sb, 2 * sb, 3.4 * s, 3.2 * sb));
      }
      // belt
      const belt = el(GEO.torus, def.head === 'kasa' ? M.gear : M.trim, 0, 12 * s, 0, 12.8 * sb, 16.2 * sb, 26);
      belt.rotation.x = Math.PI / 2;
      if (def.head === 'kasa') belt.scale.z = 60;
      // style details
      if (def.head === 'monk') { const sash = el(GEO.box, M.trim, 13.5 * sb, 33 * s, 0, 3 * s, 46 * s, 7 * s); sash.rotation.x = 0.62; }
      if (def.head === 'storm') { [-1, 1].forEach((sd) => { const st = el(GEO.box, M.trim, 13 * sb, 32 * s, 0, 2.5 * s, 44 * s, 4 * s); st.rotation.x = 0.55 * sd; }); }
      if (def.head === 'icecrown') { [-1, 1].forEach((sd) => { const sp = el(GEO.cone, M.glow, 0, 57 * s, sd * 19 * sb, 7 * s, 16 * s, 7 * s); sp.rotation.x = -sd * 0.5; }); }
      if (def.head === 'finhelm') { [-1, 1].forEach((sd) => el(GEO.sphere, M.gear, 0, 52 * s, sd * 19 * sb, 10 * sb, 8 * s, 10 * sb)); el(GEO.sphere, M.glow, 15 * sb, 44 * s, 0, 2.5 * s, 5 * s, 5 * s); }
      if (rock) { for (let i = 0; i < 4; i++) { const cr = el(GEO.box, M.glow, 15.2 * sb, (30 + i * 6) * s, (i % 2 ? 4 : -5) * s, 0.8 * s, 7 * s, 1.4 * s); cr.rotation.x = i % 2 ? 0.6 : -0.5; } }
      if (def.head === 'hood' || def.head === 'skull' || def.head === 'king' || def.head === 'kasa') {
        el(GEO.box, M.trim, 14.6 * sb, 32 * s, 0, 1.2 * s, 34 * s, 3 * s);
        el(GEO.octa, M.glow, 15.5 * sb, 45 * s, 0, 3 * s, 4 * s, 3 * s);
      }
      if (def.head === 'king') { const col = el(GEO.torus, M.trim, 0, 56 * s, 0, 12 * sb, 15 * sb, 40); col.rotation.x = Math.PI / 2; }
      if (def.head === 'kasa') { const v = el(GEO.box, M.skin, 14 * sb, 50 * s, 0, 1 * s, 10 * s, 6 * s); v.rotation.x = 0; }
      // torso blood mark
      this.chestBlood = el(GEO.sphereLo, M.blood, 15.8 * sb, 40 * s, 4 * s, 1.2 * s, 5 * s, 4 * s);
      this.chestBlood.visible = false;

      // ---- head (local: X face direction, Y up, Z side) ----
      const hd = (this.head = new T.Group());
      hd.matrixAutoUpdate = false;
      this.root.add(hd);
      const r = (this.r = 14 * s);
      const H = (this.H = {});
      const he = (geo, mat, x, y, z, sx, sy, sz) => el(geo, mat, x * r, y * r, z * r, sx * r, sy * r, sz * r, hd);
      const faceDark = def.head === 'king';
      H.skull = he(rock ? GEO.dodeca : GEO.sphere, faceDark ? M.cloth : M.skin, 0, 0, 0, 0.95, 1.06, 0.86);
      H.jaw = he(rock ? GEO.dodeca : GEO.sphere, faceDark ? M.cloth : M.skin, 0.2, -0.5, 0, 0.7, 0.52, 0.72);
      const human = !rock && def.head !== 'skull' && def.head !== 'king';
      if (human) {
        H.nose = he(GEO.sphere, M.skin, 0.9, -0.1, 0, 0.18, 0.3, 0.14);
        he(GEO.sphere, M.skin, 0.86, 0.12, 0, 0.12, 0.2, 0.1);
        [-1, 1].forEach((sd) => he(GEO.sphere, M.skin, -0.05, -0.02, sd * 0.84, 0.14, 0.26, 0.1));
        H.eyes = []; H.irises = []; H.brows = []; H.tears = [];
        [-1, 1].forEach((sd) => {
          H.eyes.push(he(GEO.sphere, M.eyeW, 0.72, 0.13, sd * 0.33, 0.15, 0.13, 0.17));
          H.irises.push(he(GEO.sphere, M.iris, 0.84, 0.13, sd * 0.33, 0.07, 0.09, 0.09));
          const br = he(GEO.box, def.head === 'icecrown' ? M.hair : M.hair, 0.86, 0.36, sd * 0.33, 0.07, 0.06, 0.3);
          br.userData.sd = sd; H.brows.push(br);
          const tr = he(GEO.sphere, M.tear, 0.84, -0.05, sd * 0.33, 0.04, 0.07, 0.04); tr.visible = false; tr.userData.sd = sd; H.tears.push(tr);
        });
        H.mouth = he(GEO.box, M.mouth, 0.8, -0.44, 0, 0.05, 0.05, 0.34);
        H.lip = he(GEO.box, M.lips, 0.82, -0.5, 0, 0.05, 0.04, 0.3);
        H.teeth = he(GEO.box, M.teeth, 0.83, -0.42, 0, 0.03, 0.06, 0.26); H.teeth.visible = false;
        H.smile = he(GEO.smile, M.mouth, 0.82, -0.38, 0, 0.17, 0.12, 0.17);
        H.smile.rotation.set(0, Math.PI / 2, Math.PI); H.smile.visible = false;
        H.bloods = [[0.82, 0.55, 0.15], [0.74, -0.16, 0.46], [0.86, -0.56, 0.08], [0.95, -0.24, 0], [0.7, 0.35, -0.42]].map((p) => {
          const m = he(GEO.sphereLo, M.blood, p[0], p[1], p[2], 0.13, 0.09, 0.13); m.visible = false; return m;
        });
      }
      // headgear per character
      switch (def.head) {
        case 'monk': {
          const band = he(GEO.torus, M.trim, 0, 0.28, 0, 0.98, 0.9, 3); band.rotation.x = Math.PI / 2; band.scale.set(r * 0.98, r * 0.9, 34);
          he(GEO.sphere, M.trim, -0.95, 0.28, 0, 0.18, 0.18, 0.2);
          break;
        }
        case 'hood': {
          const h = he(GEO.hood, M.cloth, -0.08, 0.1, 0, 1.24, 1.3, 1.16); h.material = M.cloth; h.material.side = T.DoubleSide;
          he(GEO.sphere, M.gear, 0.48, -0.44, 0, 0.52, 0.42, 0.78);
          break;
        }
        case 'rock': {
          H.slit = he(GEO.box, M.glowEye, 0.82, 0.05, 0, 0.08, 0.1, 0.7);
          break;
        }
        case 'icecrown': {
          he(GEO.sphere, M.hair, -0.18, 0.12, 0, 0.92, 1.08, 0.94);
          he(GEO.sphere, M.hair, 0.08, 0.5, 0, 0.92, 0.55, 0.93);
          he(GEO.sphere, M.hair, -0.58, -0.95, 0, 0.42, 1.5, 0.82);
          for (let i = 0; i < 5; i++) {
            const a = -0.9 + i * 0.45;
            const sp = he(GEO.cone, M.glow, 0.25, 0.95 + (i === 2 ? 0.25 : 0), Math.sin(a) * 0.62, 0.12, i === 2 ? 0.7 : 0.45, 0.12);
            sp.rotation.x = -a * 0.6;
          }
          break;
        }
        case 'storm': {
          for (let i = 0; i < 8; i++) {
            const a = -1.1 + (i % 4) * 0.7, back = i >= 4;
            const sp = he(GEO.cone, M.hair, back ? -0.55 : -0.05, 0.85, Math.sin(a) * 0.55, 0.26, 0.95, 0.26);
            sp.rotation.set(-a * 0.5, 0, back ? 0.95 : 0.35);
          }
          const band = he(GEO.torus, M.gear, 0, 0.24, 0, 1, 1, 1); band.rotation.x = Math.PI / 2; band.scale.set(r * 0.99, r * 0.9, 30);
          break;
        }
        case 'skull': {
          const h = he(GEO.hood, M.cloth, -0.1, 0.12, 0, 1.28, 1.34, 1.2); h.material.side = T.DoubleSide;
          he(GEO.sphere, M.trim, 0.4, 0.02, 0, 0.62, 0.88, 0.8);
          [-1, 1].forEach((sd) => { he(GEO.sphere, M.socket, 0.88, 0.14, sd * 0.3, 0.12, 0.17, 0.16); he(GEO.sphere, M.glowEye, 0.95, 0.14, sd * 0.3, 0.05, 0.06, 0.06); });
          he(GEO.box, M.socket, 0.95, -0.42, 0, 0.04, 0.12, 0.4);
          break;
        }
        case 'kasa': {
          he(GEO.sphere, M.hair, -0.1, 0.25, 0, 0.98, 0.92, 0.9);
          he(GEO.sphere, M.hair, -0.85, 0.55, 0, 0.32, 0.3, 0.3);
          const hat = he(GEO.cone, M.cloth, 0, 1.05, 0, 2.3, 0.85, 2.3); hat.castShadow = true;
          const brim = he(GEO.torus, M.trim, 0, 0.68, 0, 1, 1, 1); brim.rotation.x = Math.PI / 2; brim.scale.set(r * 1.6, r * 1.6, 18);
          he(GEO.sphere, M.gear, 0.5, -0.46, 0, 0.56, 0.4, 0.8);
          break;
        }
        case 'finhelm': {
          he(GEO.helm, M.gear, 0, 0.02, 0, 1.12, 1.15, 1.06);
          const fin = he(GEO.box, M.trim, -0.25, 1.05, 0, 1.3, 0.75, 0.08); fin.rotation.z = -0.45;
          he(GEO.box, M.glowEye, 0.9, 0.13, 0, 0.08, 0.14, 0.85);
          [-1, 1].forEach((sd) => he(GEO.sphere, M.gear, 0, -0.1, sd * 0.9, 0.35, 0.55, 0.2));
          break;
        }
        case 'king': {
          [-1, 1].forEach((sd) => { he(GEO.sphere, M.glowEye, 0.86, 0.1, sd * 0.3, 0.09, 0.07, 0.12); });
          const crown = he(GEO.cyl, M.trim, 0, 0.95, 0, 0.82, 0.45, 0.82); crown.material.side = T.DoubleSide;
          for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; he(GEO.cone, M.trim, Math.cos(a) * 0.8, 1.38 + (i % 2) * 0.15, Math.sin(a) * 0.8, 0.12, 0.5 + (i % 2) * 0.3, 0.12); }
          he(GEO.octa, M.glow, 0.85, 1.0, 0, 0.12, 0.16, 0.12);
          [-1, 1].forEach((sd) => {
            const h1 = he(GEO.cone, M.gear, -0.2, 0.75, sd * 0.85, 0.2, 1.0, 0.2); h1.rotation.set(sd * 0.9, 0, 0.6);
          });
          break;
        }
        default: break;
      }
      // ---- cloth ribbon (cape / tails / sash) ----
      if (def.cloth && def.cloth !== 'none') {
        const n = def.cloth === 'cape' ? 7 : 6;
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 2 * 3), 3));
        const idx = [];
        for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
        g.setIndex(idx);
        this.geos.push(g);
        const mat = def.cloth === 'cape' ? std(c.cloth, 0.9, 0, { side: T.DoubleSide }) : std(c.trim, 0.6, 0.1, { side: T.DoubleSide });
        this.cape = add(g, mat);
        this.cape.frustumCulled = false;
        this.capeN = n;
      }
      // ---- weapon (blade dancer) ----
      if (def.id === 'kestrel' || def.id === 'shadow_kestrel') {
        this.blade = add(GEO.box, M.metal);
        this.bladeEdge = add(GEO.box, M.glow, null, false);
        this.hilt = add(GEO.box, M.gear);
      }
      this.state = { alpha: 1, tintKey: '', clip: false };
    }

    dispose() {
      this.geos.forEach((g) => g.dispose());
      this.mats.forEach((o) => o.m.dispose());
      if (this.root.parent) this.root.parent.remove(this.root);
    }

    seg(mesh, a, b, k) {
      tmpA.subVectors(b, a);
      const len = tmpA.length() || 0.001;
      mesh.position.addVectors(a, b).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(UPV, tmpA.multiplyScalar(1 / len));
      mesh.scale.set(k, len, k);
    }
    ball(mesh, p, r) { mesh.position.copy(p); mesh.scale.set(r, r, r); }
    muscle(mesh, a, b, t, r, lenK) {
      tmpA.subVectors(b, a);
      const len = tmpA.length() || 0.001;
      mesh.position.copy(a).addScaledVector(tmpA, t);
      mesh.quaternion.setFromUnitVectors(UPV, tmpA.multiplyScalar(1 / len));
      mesh.scale.set(r, len * lenK, r);
    }

    basis(group, pos, up, side, facing, k) {
      const Y = tmpA.copy(up).normalize();
      const Z = tmpB.copy(side).addScaledVector(Y, -side.dot(Y)).normalize();
      const X = tmpC.crossVectors(Y, Z).multiplyScalar(facing);
      tmpM.makeBasis(X.multiplyScalar(k), Y.multiplyScalar(k), Z.multiplyScalar(k));
      tmpM.setPosition(pos);
      group.matrix.copy(tmpM);
      group.matrixWorldNeedsUpdate = true;
    }

    // apply tint / flash / alpha / clipping to every material (only when something changes)
    materials(f) {
      const flash = f.flash > 0 ? Math.min(0.8, f.flash / 6) : 0;
      const tint = f.tint && f.tintAmt > 0 ? f.tint : null;
      const key = (tint || '') + ':' + (tint ? f.tintAmt.toFixed(2) : '') + ':' + flash.toFixed(2);
      if (key !== this.state.tintKey) {
        this.state.tintKey = key;
        const tc = tint ? new T.Color(tint) : null;
        this.mats.forEach((o) => {
          o.m.color.copy(o.color);
          if (tc) o.m.color.lerp(tc, f.tintAmt);
          o.m.emissive.copy(o.em);
          o.m.emissiveIntensity = o.ei;
          if (flash > 0) { o.m.emissive.setRGB(1, 1, 1); o.m.emissiveIntensity = flash * 0.9 + (o.ei > 0.5 ? o.ei * 0.3 : 0); }
          if (tc && (f.tint === '#bfeaff' || f.tint === '#cdeeff')) { o.m.emissive.set('#2a5a7a'); o.m.emissiveIntensity = 0.5 * f.tintAmt; }
        });
      }
      const alpha = f.alpha == null ? 1 : f.alpha;
      if (Math.abs(alpha - this.state.alpha) > 0.01) {
        this.state.alpha = alpha;
        this.mats.forEach((o) => { o.m.transparent = alpha < 0.99 || o.m === this.M.tear; o.m.opacity = alpha; o.m.needsUpdate = true; });
      }
      const clip = !!f.clipGround;
      if (clip !== this.state.clip) {
        this.state.clip = clip;
        this.mats.forEach((o) => { o.m.clippingPlanes = clip ? [clipPlane] : null; o.m.needsUpdate = true; });
      }
    }

    update(f, W3) {
      const J = f.J;
      this.root.visible = !f.hidden && !!J;
      if (!J) return;
      this.materials(f);
      const def = this.def;
      const k = f.scaleMul || 1;
      const sb = this.sb * k;
      const fc = f.facing;
      const a = 0.5 + (f.spinA || 0);
      const Sx = fc * Math.sin(a), Sz = Math.cos(a);
      const P = (pt, side, hw, out) => W3.toWorld(pt.x + Sx * side * hw, pt.y, Sz * side * hw, out || new T.Vector3());
      const L = this.L;
      const pts = this._pts || (this._pts = {});
      const hwS = 15 * sb, hwH = 8.5 * sb;
      P(J.shF, -1, hwS, pts.shF || (pts.shF = new T.Vector3())); P(J.elF, -1, hwS, pts.elF || (pts.elF = new T.Vector3())); P(J.hdF, -1, hwS * 0.85, pts.hdF || (pts.hdF = new T.Vector3()));
      P(J.shB, 1, hwS, pts.shB || (pts.shB = new T.Vector3())); P(J.elB, 1, hwS, pts.elB || (pts.elB = new T.Vector3())); P(J.hdB, 1, hwS * 0.85, pts.hdB || (pts.hdB = new T.Vector3()));
      P(J.hpF, -1, hwH, pts.hpF || (pts.hpF = new T.Vector3())); P(J.knF, -1, hwH, pts.knF || (pts.knF = new T.Vector3())); P(J.ftF, -1, hwH, pts.ftF || (pts.ftF = new T.Vector3()));
      P(J.hpB, 1, hwH, pts.hpB || (pts.hpB = new T.Vector3())); P(J.knB, 1, hwH, pts.knB || (pts.knB = new T.Vector3())); P(J.ftB, 1, hwH, pts.ftB || (pts.ftB = new T.Vector3()));
      const hip = P(J.hip, 0, 0, pts.hip || (pts.hip = new T.Vector3()));
      const neck = P(J.neck, 0, 0, pts.neck || (pts.neck = new T.Vector3()));
      const head = P(J.head, -1, 2 * k, pts.head || (pts.head = new T.Vector3()));
      ['F', 'B'].forEach((s) => {
        const sh = pts['sh' + s], elb = pts['el' + s], hd = pts['hd' + s], hp = pts['hp' + s], kn = pts['kn' + s], ft = pts['ft' + s];
        this.seg(L['ua' + s], sh, elb, k);
        this.ball(L['el' + s], elb, L['el' + s].userData.r * k);
        this.seg(L['fa' + s], elb, hd, k);
        // muscle volumes: biceps, forearm, quads, calves
        this.muscle(L['bi' + s], sh, elb, 0.5, 6.9 * sb, 0.42);
        this.muscle(L['fm' + s], elb, hd, 0.3, 5.5 * sb, 0.36);
        this.muscle(L['qd' + s], hp, kn, 0.45, 10.2 * sb, 0.45);
        this.muscle(L['cf' + s], kn, ft, 0.3, 7.4 * sb, 0.36);
        tmpC.lerpVectors(elb, hd, 0.62);
        this.seg(L['gl' + s], tmpC.clone(), hd, k);
        this.ball(L['dl' + s], sh, L['dl' + s].userData.r * k);
        L['hd' + s].position.copy(hd); L['hd' + s].scale.set(6.2 * sb, 5.6 * sb, 5.6 * sb);
        this.ball(L['hp' + s], hp, L['hp' + s].userData.r * k);
        this.seg(L['th' + s], hp, kn, k);
        this.ball(L['kn' + s], kn, L['kn' + s].userData.r * k);
        this.seg(L['sh' + s], kn, ft, k);
        tmpC.lerpVectors(kn, ft, 0.45);
        this.seg(L['bt' + s], tmpC.clone(), ft, k);
        // foot: points along the facing direction
        const fw = W3.dir(fc, 0, 0, tmpA);
        const foot = L['ft' + s];
        foot.position.copy(ft).addScaledVector(fw, 8 * sb).y -= 3 * sb;
        if (foot.position.y < 3 * sb && f.y < 1) foot.position.y = Math.max(foot.position.y, 3.5 * sb);
        foot.quaternion.setFromUnitVectors(new T.Vector3(1, 0, 0), fw);
        foot.scale.set(24 * this.s * k, 8 * sb, 10.5 * sb);
      });
      // torso
      const up = tmpA.subVectors(neck, hip).clone();
      const side = W3.dir(Sx, 0, Sz, new T.Vector3());
      this.basis(this.torso, hip, up, side, fc, k);
      // neck + head
      const ha = J.ha;
      const hup = W3.dir(fc * Math.sin(ha), Math.cos(ha), 0, new T.Vector3());
      const ah = a + 0.28;
      const hside = W3.dir(fc * Math.sin(ah), 0, Math.cos(ah), new T.Vector3());
      this.basis(this.head, head, hup, hside, fc, k);
      tmpC.copy(head).addScaledVector(hup, -this.r * 0.6);
      this.seg(this.neck, neck, tmpC.clone(), k);
      this.expression(f);
      // blood marks grow as health drops
      if (this.H.bloods) {
        const show = def.blood === 'red' && EC.game.settings.blood !== false;
        const r = f.hp / f.maxHp;
        const n = !show ? 0 : r > 0.75 ? 0 : r > 0.55 ? 1 : r > 0.4 ? 2 : r > 0.25 ? 3 : r > 0.12 ? 4 : 5;
        this.H.bloods.forEach((m, i) => { m.visible = i < n; });
        this.chestBlood.visible = show && r < 0.35;
      }
      // cape
      if (this.cape && f.cloth) {
        const c = f.cloth, n = Math.min(this.capeN, c.length);
        const pos = this.cape.geometry.attributes.position;
        const backX = -fc * Math.cos(a) * 9 * k, backZ = Math.sin(a) * 9 * k;
        const wide = def.cloth === 'cape';
        for (let i = 0; i < n; i++) {
          const w = (wide ? 17 + i * 2.6 : def.cloth === 'tails' ? 2.6 : 4) * this.s * k * (wide ? def.build : 1);
          for (let sd = 0; sd < 2; sd++) {
            const sgn = sd ? 1 : -1;
            W3.toWorld(c[i].x + Sx * sgn * w + backX, c[i].y, Sz * sgn * w + backZ, tmpB);
            pos.setXYZ(i * 2 + sd, tmpB.x, tmpB.y, tmpB.z);
          }
        }
        pos.needsUpdate = true;
        this.cape.geometry.computeVertexNormals();
        this.cape.geometry.computeBoundingSphere();
      }
      // blade
      if (this.blade) {
        const drawn = ['attack', 'special', 'super', 'finisher', 'victory'].includes(f.state);
        const hd = pts.hdF, elb = pts.elF;
        const dir = tmpA.subVectors(hd, elb).normalize();
        if (drawn) {
          const tip = tmpB.copy(hd).addScaledVector(dir, 80 * this.s * k);
          this.seg(this.blade, hd, tip, 1); this.blade.scale.set(1.6 * k, this.blade.scale.y, 4.2 * k);
          this.seg(this.bladeEdge, hd, tip, 1); this.bladeEdge.scale.set(0.6 * k, this.bladeEdge.scale.y, 1.2 * k); this.bladeEdge.position.addScaledVector(UPV, 1.5);
          const hb = tmpC.copy(hd).addScaledVector(dir, -12 * this.s);
          this.seg(this.hilt, hb, hd, 1); this.hilt.scale.set(3 * k, this.hilt.scale.y, 3 * k);
        } else {
          const a1 = W3.toWorld(J.hpB.x - fc * 22 * this.s, J.hip.y + 4, 16 * this.s, tmpB);
          const a2 = W3.toWorld(J.hpB.x + fc * 50 * this.s, J.hip.y - 26 * this.s, 16 * this.s, new T.Vector3());
          this.seg(this.blade, a1, a2, 1); this.blade.scale.set(3 * k, this.blade.scale.y, 4 * k);
          this.bladeEdge.scale.set(0.001, 0.001, 0.001);
          this.seg(this.hilt, a2, a2.clone().add(new T.Vector3(0, 0.1, 0)), 1); this.hilt.scale.set(0.001, 0.001, 0.001);
        }
      }
    }

    expression(f) {
      const H = this.H, r = this.r;
      if (!H.mouth) return;
      const e = f.expr || 'neutral';
      if (e === this._expr && e !== 'cry' && e !== 'neutral') return;
      this._expr = e;
      // defaults
      let eyeY = 1, mouthH = 0.05, mouthW = 0.34, browA = 0, browY = 0.36, smile = false, teeth = false, tears = false;
      switch (e) {
        case 'fierce': browA = 0.35; mouthH = 0.06; mouthW = 0.38; teeth = true; eyeY = 0.8; browY = 0.32; break;
        case 'pain': browA = -0.4; eyeY = 0.45; mouthH = 0.2; mouthW = 0.3; browY = 0.4; break;
        case 'cry': browA = -0.55; eyeY = 0.3; mouthH = 0.13 + Math.abs(Math.sin(f.age * 0.15)) * 0.08; mouthW = 0.28; tears = true; browY = 0.42; break;
        case 'ko': eyeY = 0.08; mouthH = 0.12; mouthW = 0.25; break;
        case 'smile': smile = true; browA = 0.12; eyeY = 0.75; break;
        default: {
          // occasional blink
          const bl = (f.age % 190) < 6;
          eyeY = bl ? 0.1 : 1;
        }
      }
      H.eyes.forEach((m) => { m.scale.y = 0.13 * r * eyeY; });
      H.irises.forEach((m) => { m.scale.y = 0.09 * r * Math.min(1, eyeY * 1.2); m.visible = eyeY > 0.2; });
      H.brows.forEach((m) => { m.rotation.x = browA * m.userData.sd; m.position.y = browY * r; });
      H.mouth.visible = !smile; H.smile.visible = smile;
      H.mouth.scale.set(0.05 * r, mouthH * r, mouthW * r);
      H.mouth.position.y = (-0.44 - (mouthH - 0.05) * 0.4) * r;
      H.teeth.visible = teeth;
      H.tears.forEach((m) => {
        m.visible = tears;
        if (tears) { const ph = ((f.age + m.userData.sd * 13) % 40) / 40; m.position.y = (-0.05 - ph * 0.5) * r; }
      });
    }
  }

  EC.Human3D = Human3D;
})();
