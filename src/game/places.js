import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WATER_Y, LAKE } from './worldData.js';
import { createAutoRickshaw } from './car.js';
import { buildGLBInstancedSet } from './modelLoader.js';

// Merge static child meshes sharing the same material & shadow flags to slash draw calls
export function batchStaticGroup(root, skipSet = new Set()) {
  if (globalThis.__DISABLE_BATCH__) return root;
  root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const relMat = new THREE.Matrix4();

  const buckets = new Map();
  const candidates = [];

  root.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh) return;
    if (skipSet.has(obj)) return;
    if (!obj.material || Array.isArray(obj.material)) return;
    if (!obj.geometry?.attributes?.position) return;
    // Skip transparent/additive meshes to preserve draw order
    if (obj.material.transparent) return;

    const geo = obj.geometry;
    const hasUV = Boolean(geo.attributes.uv);
    const hasColor = Boolean(geo.attributes.color);
    const key = `${obj.material.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}|${hasUV ? 1 : 0}|${hasColor ? 1 : 0}`;
    if (!buckets.has(key)) {
      buckets.set(key, {
        material: obj.material,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        hasUV,
        hasColor,
        items: [],
      });
    }
    buckets.get(key).items.push(obj);
    candidates.push(obj);
  });

  const mergedMeshes = [];
  for (const bucket of buckets.values()) {
    if (bucket.items.length < 3) continue; // Only merge when worthwhile
    const geos = [];
    for (const mesh of bucket.items) {
      let g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      // Keep strictly matching attributes so mergeGeometries never fails
      for (const attr of Object.keys(g.attributes)) {
        if (attr !== 'position' && attr !== 'normal' && !(bucket.hasUV && attr === 'uv') && !(bucket.hasColor && attr === 'color')) {
          g.deleteAttribute(attr);
        }
      }
      relMat.multiplyMatrices(invRoot, mesh.matrixWorld);
      g.applyMatrix4(relMat);
      geos.push(g);
    }

    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;

    const m = new THREE.Mesh(merged, bucket.material);
    m.castShadow = bucket.castShadow;
    m.receiveShadow = bucket.receiveShadow;
    m.matrixAutoUpdate = false;
    m.updateMatrix();
    mergedMeshes.push(m);

    for (const old of bucket.items) {
      if (old.parent) old.parent.remove(old);
    }
  }

  mergedMeshes.forEach((m) => root.add(m));
  return root;
}

// Shared architectural helper: Rajasthani Chhatri cupola
function createChhatri(radius, height, stoneMat, trimMat, domeMat, brassMat) {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.15, radius * 1.22, height * 0.14, 8), stoneMat);
  plinth.position.y = height * 0.07;
  g.add(plinth);

  const colH = height * 0.44;
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.09, radius * 0.1, colH, 6), trimMat);
    col.position.set(Math.cos(ang) * radius * 0.85, height * 0.14 + colH * 0.5, Math.sin(ang) * radius * 0.85);
    col.castShadow = true;
    g.add(col);
  }

  const eave = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius * 1.38, height * 0.14, 8), trimMat);
  eave.position.y = height * 0.62;
  eave.castShadow = true;
  g.add(eave);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.88, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), domeMat);
  dome.scale.set(1, 1.08, 1);
  dome.position.y = height * 0.68;
  dome.castShadow = true;
  g.add(dome);

  const orb = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.12, 8, 8), brassMat);
  orb.position.y = height * 1.13;
  g.add(orb);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.2, height * 0.22, 8), brassMat);
  cap.position.y = height * 1.22;
  g.add(cap);

  return g;
}

// Helper for waving Rajput flag
function createFlagPole(height, poleMat, flagMat, flagMeshes) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, height, 6), poleMat);
  pole.position.y = height * 0.5;
  g.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 2.2, 5, 1), flagMat);
  flag.position.set(2.5, height - 1.2, 0);
  g.add(flag);
  flagMeshes.push(flag);
  return g;
}

// 1. HAWA MAHAL (x=-22, z=-24 facing +X across Sireh Deori Boulevard)
function buildHawaMahal(mats, textures) {
  const group = new THREE.Group();
  const { pinkMat, deepPinkMat, trimMat, jaliMat, shopMat, brassMat } = mats;
  const totalW = 46;
  const baseD = 12;
  const groundH = 5.4;

  const groundBox = new THREE.Mesh(new THREE.BoxGeometry(totalW, groundH, baseD), pinkMat);
  groundBox.position.y = groundH * 0.5;
  groundBox.castShadow = true;
  groundBox.receiveShadow = true;
  group.add(groundBox);

  for (let i = -2; i <= 2; i++) {
    const bay = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 4.8), shopMat);
    bay.position.set(i * 9.0, 2.45, baseD * 0.5 + 0.06);
    group.add(bay);
  }
  const gc = new THREE.Mesh(new THREE.BoxGeometry(totalW + 1.4, 0.5, baseD + 1.4), trimMat);
  gc.position.y = groundH + 0.1;
  group.add(gc);

  const tiers = [
    { w: 44, h: 4.5, d: 10.2, bays: 9 },
    { w: 38, h: 4.3, d: 8.6,  bays: 7 },
    { w: 30, h: 4.0, d: 7.2,  bays: 5 },
    { w: 18, h: 3.8, d: 6.0,  bays: 3 },
  ];

  let curY = groundH + 0.3;
  tiers.forEach((tier, tIdx) => {
    const backD = baseD * 0.5;
    const body = new THREE.Mesh(new THREE.BoxGeometry(tier.w, tier.h, tier.d), tIdx % 2 === 0 ? pinkMat : deepPinkMat);
    body.position.set(0, curY + tier.h * 0.5, backD - tier.d * 0.5);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(tier.w + 1.2, 0.36, tier.d + 1.2), trimMat);
    cornice.position.set(0, curY + tier.h, backD - tier.d * 0.5);
    group.add(cornice);

    const step = tier.w / (tier.bays + 0.4);
    for (let b = 0; b < tier.bays; b++) {
      const bx = (b - (tier.bays - 1) * 0.5) * step;
      const isHero = (b === Math.floor(tier.bays / 2)) || (b % 2 === 0);
      const bayW = isHero ? 2.85 : 2.15;
      const bayProj = isHero ? 1.85 : 1.05;

      const bayGroup = new THREE.Group();
      bayGroup.position.set(bx, curY, backD);
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(bayW * 0.52, bayW * 0.48, tier.h - 0.3, isHero ? 8 : 6),
        tIdx % 2 === 0 ? deepPinkMat : pinkMat
      );
      cyl.position.set(0, (tier.h - 0.3) * 0.5, bayProj * 0.35);
      cyl.castShadow = true;
      bayGroup.add(cyl);

      const jaliPlane = new THREE.Mesh(new THREE.PlaneGeometry(bayW * 0.78, tier.h * 0.68), jaliMat);
      jaliPlane.position.set(0, tier.h * 0.52, bayProj * 0.35 + bayW * 0.51);
      bayGroup.add(jaliPlane);

      if (isHero) {
        const bangla = new THREE.Mesh(
          new THREE.SphereGeometry(bayW * 0.62, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
          tIdx === tiers.length - 1 ? trimMat : pinkMat
        );
        bangla.scale.set(1.1, 0.75, 0.9);
        bangla.position.set(0, tier.h - 0.1, bayProj * 0.32);
        bayGroup.add(bangla);

        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.85, 6), brassMat);
        finial.position.set(0, tier.h + bayW * 0.48, bayProj * 0.32);
        bayGroup.add(finial);
      }
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(bayW * 1.15, 0.28, bayProj * 1.1), trimMat);
      bracket.position.set(0, 0.12, bayProj * 0.35);
      bayGroup.add(bracket);
      group.add(bayGroup);
    }

    if (tIdx >= 1) {
      const sxOff = tier.w * 0.5 + 1.8;
      [-sxOff, sxOff].forEach((sx) => {
        const ch = createChhatri(1.25, 3.6, pinkMat, trimMat, trimMat, brassMat);
        ch.position.set(sx, curY - 0.1, backD - 2.0);
        group.add(ch);
      });
    }
    curY += tier.h + 0.25;
  });

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 2.5, 8), pinkMat);
  crown.scale.set(1.85, 1, 0.92);
  crown.position.set(0, curY + 1.1, baseD * 0.5 - 3.0);
  group.add(crown);
  const crownRoof = new THREE.Mesh(new THREE.SphereGeometry(3.5, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), trimMat);
  crownRoof.scale.set(1.7, 0.65, 0.85);
  crownRoof.position.set(0, curY + 2.2, baseD * 0.5 - 3.0);
  group.add(crownRoof);
  [-2.6, 0, 2.6].forEach((fx) => {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.35, 6), brassMat);
    fin.position.set(fx, curY + 4.9, baseD * 0.5 - 3.0);
    group.add(fin);
  });

  // Back side subtle arches so driving behind Hawa Mahal (from City Palace) also looks gorgeous!
  for (let i = -2; i <= 2; i++) {
    const bWin = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), jaliMat);
    bWin.position.set(i * 7.8, 3.2, -baseD * 0.5 - 0.08);
    bWin.rotation.y = Math.PI;
    group.add(bWin);
  }

  group.position.set(-20.5, 0, -38);
  group.rotation.y = Math.PI / 2;
  return group;
}

// 2. BADI CHAUPAR (x=0, z=210) — Grand Pink City Square Fountain Roundabout
function buildBadiChaupar(mats) {
  const g = new THREE.Group();
  const { pinkMat, trimMat, brassMat } = mats;
  g.position.set(0, 0, 210);

  // Outer stepped sandstone octagonal base curb (drive right around it!)
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.8, 0.9, 8), pinkMat);
  outer.position.y = 0.45;
  outer.receiveShadow = true;
  outer.castShadow = true;
  g.add(outer);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(12.4, 12.4, 0.25, 8), trimMat);
  rim.position.y = 0.95;
  g.add(rim);

  // Shimmering turquoise step-pool water
  const poolWater = new THREE.Mesh(
    new THREE.CylinderGeometry(10.8, 10.8, 0.15, 8),
    new THREE.MeshStandardMaterial({ color: 0x25969c, roughness: 0.15, metalness: 0.45 })
  );
  poolWater.position.y = 0.88;
  g.add(poolWater);

  // Central octagonal fountain pavilion chhatri
  const centerPlinth = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.4, 2.2, 8), pinkMat);
  centerPlinth.position.y = 1.6;
  centerPlinth.castShadow = true;
  g.add(centerPlinth);

  const chhatri = createChhatri(3.2, 7.6, pinkMat, trimMat, trimMat, brassMat);
  chhatri.position.y = 2.6;
  g.add(chhatri);

  // 4 corner ornate heritage lamp pedestals
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const ped = createChhatri(1.05, 3.2, pinkMat, trimMat, trimMat, brassMat);
    ped.position.set(Math.cos(ang) * 9.6, 0.9, Math.sin(ang) * 9.6);
    g.add(ped);
  }

  return g;
}

// 3. CITY PALACE (CHANDRA MAHAL) & JANTAR MANTAR (x=-210, z=0)
function buildCityPalaceAndJantarMantar(mats, flagMeshes) {
  const g = new THREE.Group();
  const { pinkMat, deepPinkMat, creamMat, trimMat, jaliMat, amerMat, brassMat, flagMat } = mats;
  g.position.set(-242, 0, 0);

  // --- Chandra Mahal (Royal City Palace) on North-West side of courtyard ---
  const palace = new THREE.Group();
  palace.position.set(-26, 0, -28);

  const tiers = [
    { w: 46, d: 20, h: 7.5, mat: pinkMat },
    { w: 38, d: 16, h: 6.2, mat: creamMat },
    { w: 28, d: 13, h: 5.5, mat: deepPinkMat },
    { w: 18, d: 10, h: 4.8, mat: creamMat },
  ];
  let py = 0;
  tiers.forEach((tr) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(tr.w, tr.h, tr.d), tr.mat);
    b.position.y = py + tr.h * 0.5;
    b.castShadow = true;
    b.receiveShadow = true;
    palace.add(b);

    const corn = new THREE.Mesh(new THREE.BoxGeometry(tr.w + 1.0, 0.45, tr.d + 1.0), trimMat);
    corn.position.y = py + tr.h;
    palace.add(corn);

    // Front arched windows
    const nWin = Math.max(3, Math.floor(tr.w / 6.5));
    for (let w = 0; w < nWin; w++) {
      const wx = (w - (nWin - 1) * 0.5) * 5.6;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(2.6, tr.h * 0.58), jaliMat);
      win.position.set(wx, py + tr.h * 0.46, tr.d * 0.5 + 0.08);
      palace.add(win);
    }
    py += tr.h + 0.25;
  });

  // Roof chhatris + royal Rajput flag
  [-14, 0, 14].forEach((cx, idx) => {
    const c = createChhatri(idx === 1 ? 3.1 : 2.1, idx === 1 ? 8.2 : 5.6, pinkMat, trimMat, creamMat, brassMat);
    c.position.set(cx, idx === 1 ? py : py - 5.2, 0);
    palace.add(c);
  });
  const flag = createFlagPole(8.5, brassMat, flagMat, flagMeshes);
  flag.position.set(0, py + 7.2, 0);
  palace.add(flag);
  g.add(palace);

  // --- Mubarak Mahal welcome pavilion closer to road ---
  const mubarak = new THREE.Mesh(new THREE.BoxGeometry(16, 7.2, 16), creamMat);
  mubarak.position.set(16, 3.6, -24);
  mubarak.castShadow = true;
  g.add(mubarak);
  // Decorative arches facing approaching players (south + east walls!)
  for (let mi = -1; mi <= 1; mi++) {
    const mwS = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.8), jaliMat);
    mwS.position.set(16 + mi * 4.5, 3.3, -15.9);
    g.add(mwS);
    const mwE = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.8), jaliMat);
    mwE.position.set(24.1, 3.3, -24 + mi * 4.5);
    mwE.rotation.y = Math.PI * 0.5;
    g.add(mwE);
  }
  const mRoof = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.6, 17.5), pinkMat);
  mRoof.position.set(16, 7.4, -24);
  g.add(mRoof);
  [[-6, -6], [6, -6], [-6, 6], [6, 6]].forEach(([dx, dz]) => {
    const c = createChhatri(1.3, 3.6, creamMat, trimMat, creamMat, brassMat);
    c.position.set(16 + dx, 7.7, -24 + dz);
    g.add(c);
  });

  // --- JANTAR MANTAR: Iconic Samrat Yantra giant triangular sundial (South-West quadrant!) ---
  const jm = new THREE.Group();
  jm.position.set(-22, 0, 32);

  // Giant triangular sandstone gnomon wall (Samrat Yantra!)
  const gnomonShape = new THREE.Shape();
  gnomonShape.moveTo(-16, 0);
  gnomonShape.lineTo(16, 0);
  gnomonShape.lineTo(16, 18.5); // ~27 degree Jaipur latitude hypotenuse!
  gnomonShape.closePath();
  const gnomonGeo = new THREE.ExtrudeGeometry(gnomonShape, { depth: 3.2, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.12 });
  gnomonGeo.translate(0, 0, -1.6);
  const gnomon = new THREE.Mesh(gnomonGeo, amerMat);
  gnomon.castShadow = true;
  gnomon.receiveShadow = true;
  jm.add(gnomon);

  // Twin curved white marble quadrant scales flanking the sundial
  [-1, 1].forEach((side) => {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(11.5, 0.9, 10, 24, Math.PI * 0.55),
      trimMat
    );
    arc.position.set(0, 0.6, side * 5.8);
    arc.rotation.z = -Math.PI * 0.78;
    arc.rotation.x = Math.PI * 0.12 * side;
    arc.castShadow = true;
    jm.add(arc);
  });

  // Rama Yantra cylindrical open observatory beside it
  const rama = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 7.1, 6.2, 16, 1, true),
    pinkMat
  );
  rama.material.side = THREE.DoubleSide;
  rama.position.set(24, 3.1, 4);
  rama.castShadow = true;
  jm.add(rama);
  const ramaPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.75, 6.4, 8), trimMat);
  ramaPillar.position.set(24, 3.2, 4);
  jm.add(ramaPillar);

  g.add(jm);
  return g;
}

// 4. ALBERT HALL MUSEUM (x=0, z=455) in Ram Niwas Garden
function buildAlbertHallMuseum(mats, flagMeshes) {
  const g = new THREE.Group();
  const { amerMat, creamMat, trimMat, jaliMat, pinkMat, brassMat, flagMat } = mats;
  g.position.set(0, 0, 458);
  g.rotation.y = Math.PI; // Grand front portico faces -Z straight toward approaching players!

  // Stepped wide terrace plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(76, 1.8, 28), amerMat);
  plinth.position.y = 0.9;
  plinth.receiveShadow = true;
  g.add(plinth);

  // Main long Indo-Saracenic sandstone gallery wing
  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(66, 12.5, 20), creamMat);
  mainWing.position.y = 8.05;
  mainWing.castShadow = true;
  mainWing.receiveShadow = true;
  g.add(mainWing);

  // Decorative warm sandstone horizontal cornice & frieze bands
  [1.9, 7.6, 14.3].forEach((by) => {
    const band = new THREE.Mesh(new THREE.BoxGeometry(67.2, 0.55, 21.2), pinkMat);
    band.position.y = by;
    g.add(band);
  });

  // Ground & upper arched colonnade bays along front facade
  for (let i = -4; i <= 4; i++) {
    if (Math.abs(i) <= 1) continue; // Reserved for grand central portico
    const arch1 = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 4.6), jaliMat);
    arch1.position.set(i * 6.5, 4.7, 10.1);
    g.add(arch1);
    const arch2 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.0), jaliMat);
    arch2.position.set(i * 6.5, 10.8, 10.1);
    g.add(arch2);
  }

  // Grand projecting Central Triple-Arched Entrance Portico
  const portico = new THREE.Mesh(new THREE.BoxGeometry(22, 16.5, 24), amerMat);
  portico.position.set(0, 9.8, 1.5);
  portico.castShadow = true;
  g.add(portico);
  for (let i = -1; i <= 1; i++) {
    const pArch = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 9.5), jaliMat);
    pArch.position.set(i * 6.4, 6.8, 13.6);
    g.add(pArch);
  }

  // Signature central grand Indo-Saracenic dome + 2 symmetrical tall corner towers!
  const centerDome = createChhatri(6.2, 14.5, amerMat, trimMat, trimMat, brassMat);
  centerDome.position.set(0, 18.0, 1.0);
  g.add(centerDome);

  [-29, 29].forEach((tx) => {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(10.5, 21, 10.5), amerMat);
    tower.position.set(tx, 11.4, 6.5);
    tower.castShadow = true;
    g.add(tower);
    const tCap = createChhatri(4.2, 9.5, amerMat, trimMat, trimMat, brassMat);
    tCap.position.set(tx, 21.9, 6.5);
    g.add(tCap);
  });

  // Flanking smaller roofline chhatris
  [-15, 15].forEach((cx) => {
    const ch = createChhatri(2.6, 6.6, creamMat, trimMat, pinkMat, brassMat);
    ch.position.set(cx, 14.6, 6.0);
    g.add(ch);
  });

  // Flag atop center
  const flag = createFlagPole(7.5, brassMat, flagMat, flagMeshes);
  flag.position.set(0, 32.5, 1.0);
  g.add(flag);

  return g;
}

// 5. JORAWAR SINGH GATE spanning cleanly over Amer Road (dynamically aligned to exact curve tangent!)
function buildJorawarSinghGate(mats, textures, worldData) {
  const { pinkMat, trimMat, creamMat, brassMat } = mats;
  const frame = worldData.getRoadFrameAtNearest('heritage_north', 22, -245);
  const g = new THREE.Group();
  g.position.set(frame.pos.x, frame.pos.y, frame.pos.z);
  g.rotation.y = frame.yaw;

  // Flanking bastion towers well outside road + curbs (halfW 7.4 + curb 0.85 + margin!)
  [-13.4, 13.4].forEach((tx) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.85, 16.5, 10), pinkMat);
    tower.position.set(tx, 8.25, 0);
    tower.castShadow = true;
    g.add(tower);
    const chhatri = createChhatri(2.35, 6.2, pinkMat, trimMat, creamMat, brassMat);
    chhatri.position.set(tx, 16.6, 0);
    g.add(chhatri);
  });

  // Wide clear arch opening (+/-9.8m = 19.6m clear span, ZERO road overlap!)
  const archShape = new THREE.Shape();
  archShape.moveTo(-13.2, 0);
  archShape.lineTo(-13.2, 16.0);
  archShape.lineTo(13.2, 16.0);
  archShape.lineTo(13.2, 0);
  archShape.lineTo(9.8, 0);
  archShape.lineTo(9.8, 7.8);
  archShape.quadraticCurveTo(9.2, 11.8, 0, 13.2);
  archShape.quadraticCurveTo(-9.2, 11.8, -9.8, 7.8);
  archShape.lineTo(-9.8, 0);
  archShape.closePath();

  const gateGeo = new THREE.ExtrudeGeometry(archShape, { depth: 6.0, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.16 });
  gateGeo.translate(0, 0, -3.0);
  const gateMesh = new THREE.Mesh(gateGeo, pinkMat);
  gateMesh.castShadow = true;
  g.add(gateMesh);

  [-4.4, 0, 4.4].forEach((cx, idx) => {
    const c = createChhatri(idx === 1 ? 1.9 : 1.3, idx === 1 ? 5.2 : 3.8, pinkMat, trimMat, creamMat, brassMat);
    c.position.set(cx, 16.2, 0);
    g.add(c);
  });

  const bannerTex = textures.makeBanner('JORAWAR SINGH GATE', 'OLD CITY NORTH GATE', '#8a3529', '#f5ca74');
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(13.2, 2.3),
    new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide })
  );
  banner.position.set(0, 14.3, -3.25);
  banner.rotation.y = Math.PI;
  g.add(banner);

  return g;
}

// 6. JAL MAHAL & MAN SAGAR LAKE
function buildJalMahalAndLake(mats) {
  const { amerMat, pinkMat, creamMat, jaliMat, brassMat } = mats;
  const group = new THREE.Group();

  const waterUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(0x1e5c63) },
    uSkyColor: { value: new THREE.Color(0xf0c28e) },
    uSunDir: { value: new THREE.Vector3(0.76, 0.25, 0.60).normalize() },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 0.08 + uTime * 1.4) * 0.14 + cos(p.y * 0.11 - uTime * 1.1) * 0.12;
        p.z += w;
        vWave = w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec3 n = normalize(vec3(sin(vWorldPos.x * 0.22) * 0.07 + vWave * 0.25, 1.0, cos(vWorldPos.z * 0.19) * 0.07));
        vec3 v = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(v, n), 0.0), 3.2);
        vec3 col = mix(uColor, uSkyColor, clamp(fresnel * 0.85, 0.12, 0.78));
        vec3 r = reflect(-normalize(uSunDir), n);
        float spec = pow(max(dot(v, r), 0.0), 64.0) * 1.45;
        col += vec3(1.0, 0.86, 0.62) * spec;
        gl_FragColor = vec4(col, 0.94);
      }
    `,
    transparent: true,
  });

  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(LAKE.rx * 2.18, LAKE.rz * 2.18, 42, 42), waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(LAKE.cx, WATER_Y, LAKE.cz);
  group.add(waterMesh);

  // Floating Jal Mahal Palace inside Man Sagar Lake
  const palace = new THREE.Group();
  palace.position.set(185, WATER_Y - 0.6, -360);
  const baseW = 34;
  const baseH = 9.5;
  const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(baseW, baseH, baseW), amerMat);
  baseBlock.position.y = baseH * 0.5;
  baseBlock.castShadow = true;
  palace.add(baseBlock);

  for (let side = 0; side < 4; side++) {
    const face = new THREE.Group();
    face.rotation.y = (side * Math.PI) / 2;
    for (let k = -2; k <= 2; k++) {
      const arch = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 4.4), jaliMat);
      arch.position.set(k * 5.8, 4.8, baseW * 0.5 + 0.08);
      face.add(arch);
    }
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(baseW + 1.6, 0.7, 1.4), creamMat);
    cornice.position.set(0, baseH + 0.2, baseW * 0.5 + 0.2);
    face.add(cornice);
    palace.add(face);
  }

  const garden = new THREE.Mesh(new THREE.BoxGeometry(baseW - 2.4, 0.4, baseW - 2.4), new THREE.MeshStandardMaterial({ color: 0x3b6335, roughness: 0.95 }));
  garden.position.y = baseH + 0.25;
  palace.add(garden);

  const off = baseW * 0.42;
  [[-off, -off], [off, -off], [-off, off], [off, off]].forEach(([cx, cz]) => {
    const tower = createChhatri(4.2, 10.5, amerMat, creamMat, creamMat, brassMat);
    tower.position.set(cx, baseH + 0.2, cz);
    palace.add(tower);
  });

  const pavBase = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 9.5), pinkMat);
  pavBase.position.set(0, baseH + 2.8, 0);
  palace.add(pavBase);
  const pavRoof = new THREE.Mesh(new THREE.SphereGeometry(6.8, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), creamMat);
  pavRoof.scale.set(1.25, 0.48, 0.85);
  pavRoof.position.set(0, baseH + 5.2, 0);
  palace.add(pavRoof);

  group.add(palace);
  return { group, waterUniforms };
}

// 7. NAHARGARH FORT (x=-310, y=54, z=-430) — Hilltop Overlook & Madhavendra Bhawan
function buildNahargarhFort(mats, flagMeshes) {
  const g = new THREE.Group();
  const { amerMat, amerPlain, creamMat, trimMat, jaliMat, brassMat, flagMat } = mats;
  g.position.set(-328, 54, -460);
  g.rotation.y = 0.55;

  // Massive hilltop battered rampart foundation
  const wallBase = new THREE.Mesh(new THREE.BoxGeometry(66, 22, 42), amerPlain);
  wallBase.position.y = -4;
  wallBase.castShadow = true;
  wallBase.receiveShadow = true;
  g.add(wallBase);

  // Madhavendra Bhawan symmetrical royal palace wings
  const palace = new THREE.Mesh(new THREE.BoxGeometry(52, 11.5, 22), amerMat);
  palace.position.set(0, 12.2, -6);
  palace.castShadow = true;
  g.add(palace);

  for (let i = -3; i <= 3; i++) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 4.2), jaliMat);
    win.position.set(i * 6.5, 11.8, 5.1);
    g.add(win);
  }
  const corn = new THREE.Mesh(new THREE.BoxGeometry(53.5, 0.7, 23.5), trimMat);
  corn.position.set(0, 18.2, -6);
  g.add(corn);

  // Corner watchtower bastions & chhatri domes
  [[-31, 14], [31, 14], [-31, -18], [31, -18]].forEach(([bx, bz]) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.2, 24, 10), amerPlain);
    b.position.set(bx, 6, bz);
    b.castShadow = true;
    g.add(b);
    const ch = createChhatri(3.2, 7.2, amerMat, creamMat, creamMat, brassMat);
    ch.position.set(bx, 18, bz);
    g.add(ch);
  });

  // Sunset overlook terrace pavilion
  const overlook = createChhatri(4.2, 8.8, amerMat, creamMat, creamMat, brassMat);
  overlook.position.set(0, 7.0, 18);
  g.add(overlook);

  const flag = createFlagPole(10, brassMat, flagMat, flagMeshes);
  flag.position.set(0, 18.5, -6);
  g.add(flag);

  return g;
}

// 8. JAIGARH FORT (x=45, y=66, z=-760) — High-Ridge Citadel + Giant Jaivana Cannon!
function buildJaigarhFort(mats, flagMeshes) {
  const g = new THREE.Group();
  const { amerMat, amerPlain, creamMat, brassMat, flagMat } = mats;
  g.position.set(45, 66, -772);

  // Heavy battered defensive fortress walls
  const keep = new THREE.Mesh(new THREE.BoxGeometry(56, 18, 38), amerPlain);
  keep.position.set(0, 5, -14);
  keep.castShadow = true;
  keep.receiveShadow = true;
  g.add(keep);

  [[-28, -32], [28, -32], [-28, 4], [28, 4]].forEach(([tx, tz]) => {
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 6.4, 24, 10), amerMat);
    turret.position.set(tx, 9, tz);
    turret.castShadow = true;
    g.add(turret);
    const dome = createChhatri(3.0, 6.5, amerMat, creamMat, creamMat, brassMat);
    dome.position.set(tx, 21, tz);
    g.add(dome);
  });

  // Giant historic JAIVANA CANNON displayed on stone platform right in front of the fort!
  const cannonGrp = new THREE.Group();
  cannonGrp.position.set(0, 0.2, 22);
  cannonGrp.rotation.y = Math.PI * 0.14;

  const platform = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.8, 1.4, 12), amerMat);
  platform.position.y = 0.7;
  platform.receiveShadow = true;
  cannonGrp.add(platform);

  const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2b2f, metalness: 0.78, roughness: 0.38 });
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.92, 9.2, 16), ironMat);
  barrel.rotation.x = Math.PI * 0.44;
  barrel.position.set(0, 3.3, 0.4);
  barrel.castShadow = true;
  cannonGrp.add(barrel);

  // Giant spoked iron wheels
  [-1.65, 1.65].forEach((wx) => {
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.24, 8, 18), ironMat);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(wx, 2.7, -0.4);
    cannonGrp.add(wheel);
  });
  g.add(cannonGrp);

  const flag = createFlagPole(11, brassMat, flagMat, flagMeshes);
  flag.position.set(0, 14, -14);
  g.add(flag);

  return g;
}

// 9. AMER FORT (x=270, y=40, z=-745) — Suraj Pol + Tiered Golden Citadel
function buildAmerFort(mats, textures, flagMeshes, worldData) {
  const g = new THREE.Group();
  const { amerMat, amerPlain, pinkMat, creamMat, jaliMat, brassMat, flagMat } = mats;
  const endFrame = worldData.getRoadFrameAtNearest('heritage_north', 268, -725);
  g.position.set(endFrame.pos.x, endFrame.pos.y, endFrame.pos.z);
  g.rotation.y = endFrame.yaw;

  // Suraj Pol grand gateway with generous +/-10.2m opening clear of road & curbs
  const archShape = new THREE.Shape();
  archShape.moveTo(-15.5, 0);
  archShape.lineTo(-15.5, 17.5);
  archShape.lineTo(15.5, 17.5);
  archShape.lineTo(15.5, 0);
  archShape.lineTo(10.2, 0);
  archShape.lineTo(10.2, 8.6);
  archShape.quadraticCurveTo(9.2, 13.0, 0, 14.4);
  archShape.quadraticCurveTo(-9.2, 13.0, -10.2, 8.6);
  archShape.lineTo(-10.2, 0);
  archShape.closePath();

  const surajGeo = new THREE.ExtrudeGeometry(archShape, { depth: 6.2, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.2 });
  surajGeo.translate(0, 0, -3.1);
  const surajPol = new THREE.Mesh(surajGeo, amerMat);
  surajPol.castShadow = true;
  g.add(surajPol);

  [-15.8, 15.8].forEach((bx) => {
    const bastion = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.2, 20, 10), amerPlain);
    bastion.position.set(bx, 10, 0);
    bastion.castShadow = true;
    g.add(bastion);
    const dome = createChhatri(3.2, 8.2, amerMat, creamMat, creamMat, brassMat);
    dome.position.set(bx, 20, 0);
    g.add(dome);
  });

  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(14.0, 2.7),
    new THREE.MeshBasicMaterial({
      map: textures.makeBanner('AMER FORT', 'SURAJ POL • SHEESH MAHAL', '#75411c', '#f5ca74'),
      side: THREE.DoubleSide,
    })
  );
  banner.position.set(0, 15.2, -3.6);
  banner.rotation.y = Math.PI;
  g.add(banner);

  // Towering Tiered Citadel behind Suraj Pol
  const citadelZ = 48;
  const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(92, 18, 22), amerPlain);
  lowerWall.position.set(0, 9, citadelZ);
  lowerWall.castShadow = true;
  g.add(lowerWall);

  const midPalace = new THREE.Mesh(new THREE.BoxGeometry(74, 15, 18), amerMat);
  midPalace.position.set(0, 25.5, citadelZ + 6);
  midPalace.castShadow = true;
  g.add(midPalace);

  const ganeshPol = new THREE.Mesh(new THREE.BoxGeometry(16, 17, 19.2), pinkMat);
  ganeshPol.position.set(0, 26.5, citadelZ + 6);
  g.add(ganeshPol);

  for (let i = -5; i <= 5; i++) {
    if (i === 0) continue;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 5.2), jaliMat);
    win.position.set(i * 6.2, 24.5, citadelZ - 3.1);
    win.rotation.y = Math.PI;
    g.add(win);
  }

  const upperTier = new THREE.Mesh(new THREE.BoxGeometry(46, 12, 14), creamMat);
  upperTier.position.set(0, 39, citadelZ + 10);
  g.add(upperTier);

  [-32, -16, 0, 16, 32].forEach((cx, idx) => {
    const isCenter = idx === 2;
    const ch = createChhatri(isCenter ? 4.4 : 3.0, isCenter ? 11.5 : 8.2, amerMat, creamMat, creamMat, brassMat);
    ch.position.set(cx, isCenter ? 45 : (Math.abs(idx - 2) === 1 ? 33 : 18), isCenter ? citadelZ + 10 : citadelZ + 2);
    g.add(ch);
  });

  [-14.5, 0, 14.5].forEach((fx, idx) => {
    const f = createFlagPole(10, brassMat, flagMat, flagMeshes);
    f.position.set(fx, idx === 1 ? 56 : 29, idx === 1 ? citadelZ + 10 : 0);
    g.add(f);
  });

  return g;
}

// 10. Dense Pink City Bazaar Haveli Blocks along Old City streets + Flora + Great Wall
function buildCityBlocksAndNature(scene, worldData, mats, textures, models = null) {
  const { pinkMat, deepPinkMat, creamMat, trimMat, shopMat, jaliMat, amerPlain, brassMat } = mats;
  const salmonMat = pinkMat.clone();
  salmonMat.color.setHex(0xeba390);
  const facades = [pinkMat, deepPinkMat, salmonMat];
  const cityGroup = new THREE.Group();

  // Check if a position is strictly clear of ALL roads, circles, junctions, landmarks & metro stations!
  function isClearForBuilding(x, z) {
    const ri = worldData.getRoadInfo(x, z);
    if (ri.dist < ri.halfW + 14.5) return false;
    if (worldData.isInsideCircle(x, z, 14)) return false;
    if (worldData.isInsideJunction(x, z, 14)) return false;
    for (const lm of worldData.landmarks) {
      const pl = lm.plaza;
      if (Math.abs(x - pl.cx) < pl.rx * 0.85 && Math.abs(z - pl.cz) < pl.rz * 0.85) return false;
    }
    for (const st of worldData.metroStations) {
      if (Math.hypot(x - st.x, z - st.z) < 22) return false;
      if (Math.hypot(x - st.boardX, z - st.boardZ) < 16) return false;
    }
    return true;
  }

  // Place heritage haveli rows neatly along Old City grids (z from -195 to 300, x from -165 to 165)
  const blockCoords = [
    // East & West of Sireh Deori north of Hawa Mahal
    ...[-140, -108, -76].flatMap((z) => [[22, z], [-22, z], [54, z], [-54, z]]),
    // East of Hawa Mahal straight
    ...[-44, -18, 28, 56, 86, 118, 150].map((z) => [24, z]),
    // South-West & South-East inner Old City blocks (between Royal Axis, Johari Bazaar, West/East Drives!)
    ...[-136, -104, -72, -40, 42, 74, 106, 138].flatMap((x) => [
      [x, 34], [x, 76], [x, 128], [x, 168], [x, 246], [x, 290],
    ]),
    // North-East inner Old City blocks (east of Heritage Spine)
    ...[54, 88, 122, 148].flatMap((x) => [[x, -42], [x, -86], [x, -130], [x, -165]]),
    // Outer Pink City backdrop blocks so Old City skyline feels rich and sprawling!
    ...[-248, -220, 220, 250].flatMap((x) => [
      [-120, -60, 0, 60, 120, 180, 240].map((z) => [x, z]),
    ]).flat(),
  ];

  blockCoords.forEach(([x, z], idx) => {
    if (!isClearForBuilding(x, z)) return;
    if (z < -180 && x < -100) return; // Leave mountain climb clear

    const w = 18 + (idx % 3) * 4;
    const d = 16 + ((idx * 2) % 3) * 3;
    const h = 9.5 + (idx % 5) * 1.9;
    const y = worldData.getGroundHeight(x, z);
    const mat = facades[idx % facades.length];

    const b = new THREE.Group();
    b.position.set(x, y, z);

    // Main masonry mass grounded firmly below terrain
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h + 1.0, d), mat);
    box.position.y = (h - 1.0) * 0.5;
    box.castShadow = idx % 3 === 0;
    box.receiveShadow = true;
    b.add(box);

    // Wrap-around white cornice bands + ground/mid belts
    const corn = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.5, d + 0.8), trimMat);
    corn.position.y = h + 0.15;
    b.add(corn);
    const midBand = new THREE.Mesh(new THREE.BoxGeometry(w + 0.55, 0.34, d + 0.55), trimMat);
    midBand.position.y = 4.55;
    b.add(midBand);

    // Rich 4-sided Jaipur detailing (shopfronts, chhajja eaves, jali windows & mini-jharokha bays!)
    for (let side = 0; side < 4; side++) {
      const faceW = side % 2 === 0 ? w : d;
      const faceD = side % 2 === 0 ? d : w;
      const face = new THREE.Group();
      face.rotation.y = (side * Math.PI) / 2;

      // Ground-floor arched bazaar colonnade
      const shopF = new THREE.Mesh(new THREE.PlaneGeometry(faceW - 1.2, 4.1), shopMat);
      shopF.position.set(0, 2.05, faceD * 0.5 + 0.08);
      face.add(shopF);

      // Sloped overhanging chhajja eave
      const eave = new THREE.Mesh(new THREE.BoxGeometry(faceW + 0.4, 0.24, 1.1), trimMat);
      eave.position.set(0, 4.5, faceD * 0.5 + 0.45);
      eave.rotation.x = 0.24;
      face.add(eave);

      // Upper story Jali windows across every wall (zero blank walls!)
      const nWin = Math.max(2, Math.floor(faceW / 5.5));
      for (let wi = 0; wi < nWin; wi++) {
        const wx = (wi - (nWin - 1) * 0.5) * 4.6;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.5), jaliMat);
        win.position.set(wx, 6.85, faceD * 0.5 + 0.09);
        face.add(win);

        // Projecting mini-jharokha balcony on center hero windows of main facades
        if (side < 2 && wi === Math.floor(nWin / 2) && idx % 2 === 0) {
          const jBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 1.2), trimMat);
          jBase.position.set(wx, 5.45, faceD * 0.5 + 0.55);
          face.add(jBase);
          const jHood = new THREE.Mesh(new THREE.SphereGeometry(1.45, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), mat);
          jHood.scale.set(1.05, 0.55, 0.72);
          jHood.position.set(wx, 8.2, faceD * 0.5 + 0.45);
          face.add(jHood);
        }
      }

      // Rooftop kangura battlements along all 4 sides
      const nMerl = Math.max(3, Math.floor(faceW / 3.8));
      for (let mi = 0; mi < nMerl; mi++) {
        const mx = (mi - (nMerl - 1) * 0.5) * 3.4;
        const merl = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.4), trimMat);
        merl.position.set(mx, h + 0.72, faceD * 0.5 - 0.15);
        face.add(merl);
      }

      b.add(face);
    }

    // Rooftop chhatri cupolas or recessed terrace cabin
    if (idx % 4 === 0) {
      const ch = createChhatri(1.45, 3.8, mat, trimMat, creamMat, brassMat);
      ch.position.set(w * 0.26, h + 0.4, d * 0.26);
      b.add(ch);
    }
    if (idx % 6 === 2) {
      const ch2 = createChhatri(1.2, 3.2, mat, trimMat, pinkMat, brassMat);
      ch2.position.set(-w * 0.26, h + 0.4, -d * 0.24);
      b.add(ch2);
    }
    cityGroup.add(b);
  });

  // Universal strict prop clearance guard (ZERO trees/palms/bushes/boulders/rickshaws on ANY road!)
  function isClearForProp(x, z, extra = 8.0) {
    if (worldData.isNearLakeWater(x, z)) return false;
    const ri = worldData.getRoadInfo(x, z);
    if (ri.dist < ri.halfW + extra) return false;
    if (worldData.isInsideCircle(x, z, 8)) return false;
    if (worldData.isInsideJunction(x, z, 8)) return false;
    for (const lm of worldData.landmarks) {
      const pl = lm.plaza;
      if (Math.abs(x - pl.cx) < pl.rx * 0.95 && Math.abs(z - pl.cz) < pl.rz * 0.95) return false;
    }
    for (const st of worldData.metroStations) {
      if (Math.hypot(x - st.x, z - st.z) < 20) return false;
      if (Math.hypot(x - st.boardX, z - st.boardZ) < 14) return false;
    }
    return true;
  }

  // Parked authentic Jaipur auto-rickshaws safely outside road curbs
  const rickSpots = [
    [11, -38, Math.PI],
    [-11, 88, 0],
    [11, 145, Math.PI],
    [-46, 11, -Math.PI / 2],
    [48, -11, Math.PI / 2],
    [48, 221, Math.PI / 2],
  ];
  rickSpots.forEach(([x, z, rot]) => {
    const ri = worldData.getRoadInfo(x, z);
    if (ri.dist < ri.halfW + 2.4) return;
    const r = createAutoRickshaw();
    r.position.set(x, 0.14, z);
    r.rotation.y = rot;
    cityGroup.add(r);
  });

  // Great Wall of Amer–Jaigarh placed cleanly ALONG the far outer ridge crest (>= 45m clear of ALL roads!)
  const wallPts = [
    new THREE.Vector3(-345, 58, -510),
    new THREE.Vector3(-255, 68, -685),
    new THREE.Vector3(-120, 74, -790),
    new THREE.Vector3(35,   76, -845),
    new THREE.Vector3(175,  66, -825),
    new THREE.Vector3(270,  54, -810),
  ];
  for (let i = 0; i < wallPts.length - 1; i++) {
    const a = wallPts[i];
    const bb = wallPts[i + 1];
    const seg = new THREE.Mesh(new THREE.BoxGeometry(5.5, 22, a.distanceTo(bb)), amerPlain);
    seg.position.lerpVectors(a, bb, 0.5);
    seg.lookAt(bb);
    cityGroup.add(seg);

    const bastion = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.2, 28, 8), amerPlain);
    bastion.position.copy(a);
    cityGroup.add(bastion);
  }

  // Lush Date Palms around Ram Niwas Garden (Albert Hall) & Man Sagar Lakefront
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.92 });
  const palmMat = new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.82 });
  const bougMat = new THREE.MeshStandardMaterial({ color: 0xb82e68, roughness: 0.82 });

  const palmSpots = [
    [-56, 415], [-46, 438], [56, 415], [46, 438],
    [-36, 410], [36, 410], [-68, 448], [68, 448],
    [42, -315], [46, -355], [48, -395], [46, -435],
    [-32, 725], [32, 725], [0, 762], [-22, 756], [22, 756], // Jawahar Circle palms!
  ];
  const validPalms = palmSpots
    .filter(([x, z]) => isClearForProp(x, z, 8.5))
    .map(([x, z], i) => ({
      x,
      y: worldData.getGroundHeight(x, z) - 0.15,
      z,
      s: 0.92 + ((Math.abs(x * z) % 5) * 0.08),
      rotY: (i * 1.9) % (Math.PI * 2),
    }));

  if (models?.palm_curved || models?.palm_tall) {
    const pA = validPalms.filter((_, i) => i % 2 === 0);
    const pB = validPalms.filter((_, i) => i % 2 === 1);
    if (models.palm_curved && pA.length) cityGroup.add(buildGLBInstancedSet(models.palm_curved, pA, { castShadow: true }));
    if (models.palm_tall && pB.length) cityGroup.add(buildGLBInstancedSet(models.palm_tall, pB, { castShadow: true }));
  } else {
    validPalms.forEach(({ x, y, z }) => {
      const tg = new THREE.Group();
      tg.position.set(x, y - 0.15, z);
      const h = 7.5 + (Math.abs(x * z) % 3);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.34, h, 6), trunkMat);
      trunk.position.y = h * 0.5;
      tg.add(trunk);
      for (let f = 0; f < 7; f++) {
        const ang = (f / 7) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.75, 4.5, 4), palmMat);
        frond.position.set(Math.cos(ang) * 1.5, h - 0.3, Math.sin(ang) * 1.5);
        frond.rotation.z = -Math.cos(ang) * 1.15;
        frond.rotation.x = Math.sin(ang) * 1.15;
        tg.add(frond);
      }
      cityGroup.add(tg);
    });
  }

  // =========================================================================
  // DENSE INSTANCED ARAVALLI MOUNTAIN FOREST, GREEN BUSHES & ROCK BOULDERS!
  // (Real CC0 .glb trees/acacias/bushes/rocks via GPU instancing!)
  // =========================================================================
  let seed = 4219;
  const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  const treePositions = [];
  for (let attempt = 0; attempt < 2000 && treePositions.length < 240; attempt++) {
    const tx = -540 + rand() * 1080;
    const tz = -960 + rand() * 1550;
    const ty = worldData.getGroundHeight(tx, tz, true);
    const isHill = ty > 3.5 || tz < -200;
    if (!isHill && rand() > 0.14) continue;
    const n = worldData.getGroundNormal(tx, tz);
    if (n.y < 0.66) continue;
    if (!isClearForProp(tx, tz, 10.5)) continue;
    if (Math.abs(tx) < 200 && tz > -160 && tz < 320) continue;
    treePositions.push({ x: tx, y: ty - 0.25, z: tz, s: 1.15 + rand() * 1.1, rotY: rand() * Math.PI * 2 });
  }

  if (models?.tree_oak || models?.tree_acacia) {
    const oaks = [];
    const acacias = [];
    treePositions.forEach((tp, i) => {
      if ((i % 2 === 0 && models.tree_oak) || !models.tree_acacia) oaks.push(tp);
      else acacias.push(tp);
    });
    if (models.tree_oak && oaks.length) cityGroup.add(buildGLBInstancedSet(models.tree_oak, oaks, { castShadow: false }));
    if (models.tree_acacia && acacias.length) cityGroup.add(buildGLBInstancedSet(models.tree_acacia, acacias, { castShadow: false }));
  } else {
    const tCount = treePositions.length;
    const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.5, 4.8, 5), trunkMat, tCount);
    const crownGeo = new THREE.IcosahedronGeometry(2.75, 0);
    const cMatA = new THREE.MeshStandardMaterial({ color: 0x245520, roughness: 0.88 });
    const cMatB = new THREE.MeshStandardMaterial({ color: 0x356d2a, roughness: 0.86 });
    const cMatC = new THREE.MeshStandardMaterial({ color: 0x4d8236, roughness: 0.85 });
    const crownA = new THREE.InstancedMesh(crownGeo, cMatA, tCount);
    const crownB = new THREE.InstancedMesh(crownGeo, cMatB, tCount);
    const crownC = new THREE.InstancedMesh(crownGeo, cMatC, tCount);
    crownA.receiveShadow = true;

    const dummy = new THREE.Object3D();
    treePositions.forEach((tp, i) => {
      const s = tp.s;
      dummy.position.set(tp.x, tp.y + 1.8 * s, tp.z);
      dummy.rotation.set(0, tp.rotY, (rand() - 0.5) * 0.08);
      dummy.scale.set(s, s * 1.15, s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tp.x, tp.y + 4.7 * s, tp.z);
      dummy.rotation.set(rand() * 0.3, tp.rotY, rand() * 0.3);
      dummy.scale.set(s * 1.42, s * 0.8, s * 1.38);
      dummy.updateMatrix();
      crownA.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tp.x + Math.cos(tp.rotY) * 1.35 * s, tp.y + 5.5 * s, tp.z + Math.sin(tp.rotY) * 1.35 * s);
      dummy.scale.set(s * 1.02, s * 0.74, s * 1.02);
      dummy.updateMatrix();
      crownB.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tp.x - Math.sin(tp.rotY) * 0.95 * s, tp.y + 6.3 * s, tp.z + Math.cos(tp.rotY) * 0.95 * s);
      dummy.scale.set(s * 0.85, s * 0.7, s * 0.88);
      dummy.updateMatrix();
      crownC.setMatrixAt(i, dummy.matrix);
    });
    cityGroup.add(trunkInst, crownA, crownB, crownC);
  }

  // Dense Green Wild Flowering Scrub Bushes across mountain slopes & valleys (220 fuller instanced GLB shrubs!)
  const bushPositions = [];
  for (let attempt = 0; attempt < 1400 && bushPositions.length < 220; attempt++) {
    const bx = -540 + rand() * 1080;
    const bz = -960 + rand() * 1650;
    const by = worldData.getGroundHeight(bx, bz, true);
    if (by < 1.5 && bz > -180 && rand() > 0.2) continue;
    if (!isClearForProp(bx, bz, 6.8)) continue;
    if (Math.abs(bx) < 195 && bz > -155 && bz < 310) continue;
    bushPositions.push({ x: bx, y: by - 0.15, z: bz, s: 1.15 + rand() * 1.15, rotY: rand() * Math.PI * 2 });
  }
  if (models?.bush) {
    cityGroup.add(buildGLBInstancedSet(models.bush, bushPositions, { castShadow: false }));
  } else {
    const dummy = new THREE.Object3D();
    const bushInst = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1.65, 0),
      new THREE.MeshStandardMaterial({ color: 0x2d5e24, roughness: 0.92 }),
      bushPositions.length
    );
    bushPositions.forEach((bp, i) => {
      dummy.position.set(bp.x, bp.y + 0.45 * bp.s, bp.z);
      dummy.rotation.set(rand() * 0.4, bp.rotY, rand() * 0.4);
      dummy.scale.set(bp.s * 1.4, bp.s * 0.72, bp.s * 1.3);
      dummy.updateMatrix();
      bushInst.setMatrixAt(i, dummy.matrix);
    });
    cityGroup.add(bushInst);
  }

  // Angular Aravalli Sandstone/Mossy Boulders seated firmly on ledges (never stuck on sheer cliffs!)
  const rockPositions = [];
  for (let attempt = 0; attempt < 650 && rockPositions.length < 70; attempt++) {
    const rx = -520 + rand() * 1040;
    const rz = -940 + rand() * 900;
    const ry = worldData.getGroundHeight(rx, rz, true);
    if (ry < 6.0) continue;
    if (worldData.getGroundNormal(rx, rz).y < 0.82) continue;
    if (!isClearForProp(rx, rz, 9.0)) continue;
    rockPositions.push({ x: rx, y: ry - 0.25, z: rz, s: 1.25 + rand() * 1.85, rotY: rand() * Math.PI * 2 });
  }
  if (models?.rock) {
    cityGroup.add(buildGLBInstancedSet(models.rock, rockPositions, { castShadow: false }));
  } else {
    const dummy = new THREE.Object3D();
    const rockInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1.4, 0),
      new THREE.MeshStandardMaterial({ color: 0x946e50, roughness: 0.95 }),
      rockPositions.length
    );
    rockPositions.forEach((rp, i) => {
      dummy.position.set(rp.x, rp.y + 0.15 * rp.s, rp.z);
      dummy.rotation.set(rand() * 0.6, rp.rotY, rand() * 0.6);
      dummy.scale.set(rp.s * (0.95 + rand() * 0.55), rp.s * (0.48 + rand() * 0.35), rp.s * (0.9 + rand() * 0.5));
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    });
    cityGroup.add(rockInst);
  }

  // Grounded Flowering Planters (real CC0 planter.glb around landmark plazas!)
  const planterCoords = [[-26, 196], [26, 196], [-228, -18], [-228, 18], [-22, 422], [22, 422], [-18, 706], [18, 706]]
    .filter(([bx, bz]) => isClearForProp(bx, bz, 6.5))
    .map(([bx, bz], i) => ({ x: bx, y: worldData.getGroundHeight(bx, bz), z: bz, s: 1.0, rotY: i * 0.7 }));

  if (models?.planter && planterCoords.length) {
    cityGroup.add(buildGLBInstancedSet(models.planter, planterCoords, { castShadow: true }));
  } else {
    planterCoords.forEach(({ x: bx, y: by, z: bz }) => {
      const planter = new THREE.Group();
      planter.position.set(bx, by, bz);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.15, 0.7, 8), trimMat);
      pot.position.y = 0.35;
      planter.add(pot);
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 0), palmMat);
      leaf.scale.set(1.15, 0.65, 1.15);
      leaf.position.y = 1.05;
      planter.add(leaf);
      for (let k = 0; k < 3; k++) {
        const ang = (k / 3) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), bougMat);
        puff.position.set(Math.cos(ang) * 0.65, 1.35 + (k % 2) * 0.18, Math.sin(ang) * 0.65);
        planter.add(puff);
      }
      cityGroup.add(planter);
    });
  }

  // Plaza Benches (real CC0 bench.glb along Albert Hall, City Palace & Jawahar Circle!)
  if (models?.bench) {
    const benchCoords = [
      [-18, 412, 0], [18, 412, 0], [-222, -10, Math.PI / 2], [-222, 10, Math.PI / 2],
      [-16, 728, Math.PI / 4], [16, 728, -Math.PI / 4],
    ]
      .filter(([bx, bz]) => isClearForProp(bx, bz, 6.2))
      .map(([bx, bz, rotY]) => ({ x: bx, y: worldData.getGroundHeight(bx, bz), z: bz, s: 1.0, rotY }));
    if (benchCoords.length) cityGroup.add(buildGLBInstancedSet(models.bench, benchCoords, { castShadow: true }));
  }

  // Street Traffic Lights at major Pink City junctions (strictly clear of road asphalt & circles!)
  if (models?.traffic_light) {
    const tlCoords = [
      [11, 11, 0], [-11, -11, Math.PI],
      [193, 11, 0], [-193, -11, Math.PI],
      [193, 221, 0], [-193, 221, Math.PI],
      [11, 597, 0], [-11, 662, Math.PI],
    ]
      .filter(([tx, tz]) => {
        const ri = worldData.getRoadInfo(tx, tz);
        return ri.dist >= ri.halfW + 1.8 && !worldData.isInsideCircle(tx, tz, 2.0);
      })
      .map(([tx, tz, rotY]) => ({ x: tx, y: worldData.getGroundHeight(tx, tz), z: tz, s: 1.0, rotY }));
    if (tlCoords.length) cityGroup.add(buildGLBInstancedSet(models.traffic_light, tlCoords, { castShadow: true }));
  }

  batchStaticGroup(cityGroup);
  scene.add(cityGroup);
}

// 11. PATRIKA GATE at Jawahar Circle (x=0, z=720) — Iconic Rainbow-Painted 9-Arch Gate & Garden Fountain!
function buildPatrikaGate(mats, textures) {
  const { pinkMat, trimMat, creamMat, brassMat } = mats;
  const g = new THREE.Group();
  g.position.set(0, 0, 720);

  const patrikaMat = new THREE.MeshStandardMaterial({ map: textures.patrikaPanel, roughness: 0.65 });

  // Monumental Patrika Gate archway standing cleanly across the north entrance to Jawahar Circle garden
  // (placed at local z = -26, well inside the outer road edge r=42 so ZERO curb or road overlaps!)
  const gate = new THREE.Group();
  gate.position.set(0, 0, -18);

  // Sculpted central tall rainbow gate + flanking symmetrical lower wing pavilions
  const mainFrameShape = new THREE.Shape();
  mainFrameShape.moveTo(-24, 0);
  mainFrameShape.lineTo(-24, 10.5);
  mainFrameShape.lineTo(-11.5, 10.5);
  mainFrameShape.lineTo(-11.5, 16.5);
  mainFrameShape.lineTo(11.5, 16.5);
  mainFrameShape.lineTo(11.5, 10.5);
  mainFrameShape.lineTo(24, 10.5);
  mainFrameShape.lineTo(24, 0);
  // Central grand clear arch (inner opening +/-6.5m walkway into Jawahar Circle garden!)
  mainFrameShape.lineTo(6.5, 0);
  mainFrameShape.lineTo(6.5, 8.2);
  mainFrameShape.quadraticCurveTo(5.8, 12.6, 0, 13.8);
  mainFrameShape.quadraticCurveTo(-5.8, 12.6, -6.5, 8.2);
  mainFrameShape.lineTo(-6.5, 0);
  mainFrameShape.closePath();

  const pGeo = new THREE.ExtrudeGeometry(mainFrameShape, { depth: 5.2, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.16 });
  pGeo.translate(0, 0, -2.6);
  const pMesh = new THREE.Mesh(pGeo, pinkMat);
  pMesh.castShadow = true;
  gate.add(pMesh);

  // Vibrant Rainbow Rajasthani Fresco inner panels flanking both faces (outside 2.6 + 0.2 bevel!)
  [-1, 1].forEach((side) => {
    const wingFresco = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 9.8), patrikaMat);
    wingFresco.position.set(side * 17.6, 5.1, -2.88);
    wingFresco.rotation.y = Math.PI;
    gate.add(wingFresco);

    const wingFrescoBack = wingFresco.clone();
    wingFrescoBack.position.z = 2.88;
    wingFrescoBack.rotation.y = 0;
    gate.add(wingFrescoBack);

    const pillarFresco = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 15.2), patrikaMat);
    pillarFresco.position.set(side * 9.0, 7.8, -2.88);
    pillarFresco.rotation.y = Math.PI;
    gate.add(pillarFresco);

    const pillarFrescoBack = pillarFresco.clone();
    pillarFrescoBack.position.z = 2.88;
    pillarFrescoBack.rotation.y = 0;
    gate.add(pillarFrescoBack);
  });

  // Signature skyline of 7 ornate white-and-pink chhatri cupolas across Patrika Gate!
  [-21, -14.5, -7.8, 0, 7.8, 14.5, 21].forEach((cx, idx) => {
    const isCenter = idx === 3;
    const isMid = idx === 2 || idx === 4;
    const ch = createChhatri(
      isCenter ? 2.6 : (isMid ? 1.85 : 1.35),
      isCenter ? 6.8 : (isMid ? 5.0 : 3.8),
      pinkMat, trimMat, idx % 2 === 0 ? pinkMat : creamMat, brassMat
    );
    ch.position.set(cx, isCenter || isMid ? 16.6 : 10.6, 0);
    gate.add(ch);
  });

  // Patrika Gate decorative banner
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(13.2, 2.3),
    new THREE.MeshBasicMaterial({
      map: textures.makeBanner('PATRIKA GATE', 'JAWAHAR CIRCLE • JAIPUR', '#a12a5c', '#f5ca74'),
      side: THREE.FrontSide,
    })
  );
  banner.position.set(0, 15.0, -2.96);
  banner.rotation.y = Math.PI;
  gate.add(banner);
  g.add(gate);

  // Jawahar Circle central musical fountain inside the lush green garden island (local z = 4)
  const pool = new THREE.Mesh(
    new THREE.CylinderGeometry(8.8, 9.2, 0.75, 28),
    new THREE.MeshStandardMaterial({ color: 0xf4e8d8, roughness: 0.7 })
  );
  pool.position.set(0, 0.52, 6);
  g.add(pool);
  const water = new THREE.Mesh(
    new THREE.CylinderGeometry(7.9, 7.9, 0.12, 28),
    new THREE.MeshStandardMaterial({ color: 0x2299a8, roughness: 0.12, metalness: 0.5 })
  );
  water.position.set(0, 0.92, 6);
  g.add(water);
  const spout = createChhatri(1.8, 4.6, pinkMat, trimMat, creamMat, brassMat);
  spout.position.set(0, 0.92, 6);
  g.add(spout);

  return g;
}

// 12. WORLD TRADE PARK (WTP) at Malviya Nagar (x=146, z=650) — Modern Twin Blue-Glass Towers & Skywalk!
function buildWorldTradePark(textures) {
  const g = new THREE.Group();
  g.position.set(162, 0, 650);

  const glassMat = new THREE.MeshPhysicalMaterial({
    map: textures.wtpGlass,
    color: 0x8fd6f2,
    metalness: 0.78,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.28 });
  const darkBaseMat = new THREE.MeshStandardMaterial({ color: 0x4b5f73, roughness: 0.58, metalness: 0.42 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // North & South futuristic asymmetric glass wings flanking central forecourt
  [-22, 22].forEach((tz, idx) => {
    const wing = new THREE.Group();
    wing.position.set(0, 0, tz);

    const podium = new THREE.Mesh(new THREE.BoxGeometry(34, 8, 22), darkBaseMat);
    podium.position.y = 4;
    podium.castShadow = true;
    wing.add(podium);

    const tower = new THREE.Mesh(new THREE.BoxGeometry(28, 30, 18), glassMat);
    tower.position.set(idx === 0 ? -1.5 : 1.5, 22, 0);
    tower.rotation.z = idx === 0 ? -0.07 : 0.07; // Iconic angled modern tilt!
    tower.castShadow = true;
    wing.add(tower);

    // Silver steel exoskeleton ribs
    for (let r = -12; r <= 12; r += 8) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.9, 32, 19.2), steelMat);
      rib.position.set(r, 22, 0);
      rib.rotation.z = idx === 0 ? -0.07 : 0.07;
      wing.add(rib);
    }

    // Glowing cyan architectural roof trim
    const roofLed = new THREE.Mesh(new THREE.BoxGeometry(29, 0.55, 19), ledMat);
    roofLed.position.set(idx === 0 ? -2.5 : 2.5, 37.2, 0);
    wing.add(roofLed);

    g.add(wing);
  });

  // Iconic elevated WTP Skywalk Glass Bridge connecting both towers high above the central plaza!
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(16, 4.6, 26), glassMat);
  bridge.position.set(0, 18.5, 0);
  bridge.castShadow = true;
  g.add(bridge);
  const bridgeFrame = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.7, 26.5), steelMat);
  bridgeFrame.position.set(0, 16.0, 0);
  g.add(bridgeFrame);
  const bridgeTop = new THREE.Mesh(new THREE.BoxGeometry(16.8, 0.65, 26.5), ledMat);
  bridgeTop.position.set(0, 21.1, 0);
  g.add(bridgeTop);

  // Sleek WTP Signboard facing approaching cars from JLN Marg (-X direction!)
  const signTex = textures.makeBanner('WORLD TRADE PARK', 'MALVIYA NAGAR • JAIPUR', '#0e3659', '#38bdf8');
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 3.0),
    new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide })
  );
  sign.position.set(-14, 18.5, 0);
  sign.rotation.y = -Math.PI / 2;
  g.add(sign);

  return g;
}

export function buildAllJaipurPlaces(scene, worldData, textures, models = null) {
  const mats = {
    pinkMat: new THREE.MeshStandardMaterial({ map: textures.pinkStone, roughness: 0.82 }),
    deepPinkMat: new THREE.MeshStandardMaterial({ map: textures.deepTerracotta, roughness: 0.84 }),
    amerMat: new THREE.MeshStandardMaterial({ map: textures.amerStone, roughness: 0.8 }),
    amerPlain: new THREE.MeshStandardMaterial({ map: textures.amerStonePlain, roughness: 0.86 }),
    creamMat: new THREE.MeshStandardMaterial({ map: textures.creamStone, roughness: 0.76 }),
    trimMat: new THREE.MeshStandardMaterial({ color: 0xf6ece0, roughness: 0.72 }),
    jaliMat: new THREE.MeshStandardMaterial({ map: textures.jali, roughness: 0.78 }),
    shopMat: new THREE.MeshStandardMaterial({ map: textures.bazaarShop, roughness: 0.84 }),
    brassMat: new THREE.MeshStandardMaterial({ color: 0xe0ae4a, metalness: 0.84, roughness: 0.25 }),
    flagMat: new THREE.MeshStandardMaterial({ color: 0xb92228, side: THREE.DoubleSide, roughness: 0.65 }),
  };

  const flagMeshes = [];

  const flagSkip = new Set(flagMeshes);
  [
    buildHawaMahal(mats, textures),
    buildBadiChaupar(mats),
    buildCityPalaceAndJantarMantar(mats, flagMeshes),
    buildAlbertHallMuseum(mats, flagMeshes),
    buildPatrikaGate(mats, textures),
    buildWorldTradePark(textures),
    buildJorawarSinghGate(mats, textures, worldData),
  ].forEach((grp) => {
    flagMeshes.forEach((f) => flagSkip.add(f));
    scene.add(batchStaticGroup(grp, flagSkip));
  });

  const { group: lakeGroup, waterUniforms } = buildJalMahalAndLake(mats);
  scene.add(batchStaticGroup(lakeGroup, flagSkip));

  [
    buildNahargarhFort(mats, flagMeshes),
    buildJaigarhFort(mats, flagMeshes),
    buildAmerFort(mats, textures, flagMeshes, worldData),
  ].forEach((grp) => {
    flagMeshes.forEach((f) => flagSkip.add(f));
    scene.add(batchStaticGroup(grp, flagSkip));
  });

  buildCityBlocksAndNature(scene, worldData, mats, textures, models);

  // Subtle floating landmark beacons (only visible from afar on unvisited landmarks!)
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xf5ca74,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beacons = {};
  worldData.landmarks.forEach((lm) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.2, 78, 8, 1, true), beaconMat.clone());
    col.position.set(lm.spawn.x, lm.spawn.y + 39, lm.spawn.z);
    scene.add(col);
    beacons[lm.id] = col;
  });

  function updatePlaces(time, sunDir, waterTint, skyHorizon) {
    waterUniforms.uTime.value = time;
    if (sunDir) waterUniforms.uSunDir.value.copy(sunDir);
    if (waterTint !== undefined) waterUniforms.uColor.value.setHex(waterTint);
    if (skyHorizon !== undefined) waterUniforms.uSkyColor.value.setHex(skyHorizon);

    flagMeshes.forEach((f, idx) => {
      f.rotation.y = Math.sin(time * 3.1 + idx * 1.4) * 0.18;
    });
  }

  function setBeaconVisited(id) {
    const b = beacons[id];
    if (b) b.visible = false;
  }

  function updateBeacons(playerPos) {
    worldData.landmarks.forEach((lm) => {
      const b = beacons[lm.id];
      if (!b || !b.visible) return;
      const d = Math.hypot(playerPos.x - lm.spawn.x, playerPos.z - lm.spawn.z);
      b.material.opacity = d < 52 ? 0 : 0.14;
    });
  }

  return { updatePlaces, setBeaconVisited, updateBeacons };
}
