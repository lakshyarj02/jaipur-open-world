import * as THREE from 'three';

export const ROAD_HALF_WIDTH = 7.4;   // 14.8m wide asphalt carriageway
export const CURB_WIDTH = 1.05;
export const BARRIER_HALF_WIDTH = 8.45; // Guardrail / curb collision boundary
export const WATER_Y = -1.8;

export const SECTORS = [
  { t: 0.0,  name: 'HAWA MAHAL',         banner: false },
  { t: 0.22, name: 'JORAWAR SINGH GATE', banner: true,  bg: '#8a3529', sub: 'SECTOR 2' },
  { t: 0.50, name: 'JAL MAHAL',          banner: true,  bg: '#1c5a60', sub: 'MAN SAGAR LAKE' },
  { t: 0.74, name: 'ARAVALLI CLIMB',     banner: true,  bg: '#6d4426', sub: 'FINAL ASCENT' },
  { t: 0.96, name: 'AMER FORT',          banner: false },
];

export function createTrack(scene, textures) {
  // Real-inspired point-to-point route from Hawa Mahal (south) -> Jorawar Singh Gate
  // -> Man Sagar Lake / Jal Mahal Causeway -> Aravalli Foothill Curves -> Amer Fort (north).
  const controlPoints = [
    new THREE.Vector3(0,    0.0,   40),    // Behind start grid
    new THREE.Vector3(0,    0.0,    0),    // START: Hawa Mahal frontage
    new THREE.Vector3(0,    0.0,  -120),   // Sireh Deori Bazaar straight
    new THREE.Vector3(4,    0.0,  -260),   // Old City colonnade stretch
    new THREE.Vector3(18,   0.0,  -400),   // Approaching Jorawar Singh Gate
    new THREE.Vector3(42,   0.0,  -520),   // Past Jorawar Singh Gate
    new THREE.Vector3(82,   0.3,  -650),   // Amer Road sweep
    new THREE.Vector3(110,  0.6,  -810),   // Lake entry curve
    new THREE.Vector3(106,  0.8,  -980),   // Man Sagar Lake causeway (Jal Mahal on right!)
    new THREE.Vector3(88,   0.8, -1140),   // Causeway exit sweep
    new THREE.Vector3(64,   2.8, -1290),   // Foothill ramp
    new THREE.Vector3(102,  8.5, -1430),   // Aravalli Turn 1 (sweeping right)
    new THREE.Vector3(182, 16.5, -1530),   // Ridge traverse
    new THREE.Vector3(212, 24.5, -1675),   // Hairpin approach left
    new THREE.Vector3(148, 32.0, -1805),   // Climbing S-bend toward Amer
    new THREE.Vector3(112, 37.5, -1935),   // Final bend lining up with Amer Fort
    new THREE.Vector3(120, 40.0, -2060),   // Amer Fort Suraj Pol straight
    new THREE.Vector3(120, 40.0, -2175),   // FINISH: Amer Fort courtyard
  ];

  const curve = new THREE.CatmullRomCurve3(controlPoints, false, 'centripetal', 0.45);
  const totalLength = curve.getLength();
  const sampleCount = 720;
  const UP = new THREE.Vector3(0, 1, 0);

  const samples = [];
  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    // Horizontal right vector so road deck never rolls awkwardly
    const flatFwd = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
    const right = new THREE.Vector3().crossVectors(flatFwd, UP).normalize();
    const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();
    const yaw = Math.atan2(tangent.x, tangent.z);
    samples.push({
      i,
      t,
      s: t * totalLength,
      pos,
      tangent,
      flatFwd,
      right,
      normal,
      yaw,
      slope: tangent.y,
    });
  }

  // Compute curvature per sample (for rumble curb highlights & AI braking)
  for (let i = 1; i < samples.length - 1; i++) {
    const a = samples[i - 1].flatFwd;
    const b = samples[i + 1].flatFwd;
    const dot = Math.max(-1, Math.min(1, a.dot(b)));
    samples[i].curvature = Math.acos(dot);
  }
  samples[0].curvature = 0;
  samples[samples.length - 1].curvature = 0;

  // Compute track bounds for minimap & terrain
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const sp of samples) {
    if (sp.pos.x < minX) minX = sp.pos.x;
    if (sp.pos.x > maxX) maxX = sp.pos.x;
    if (sp.pos.z < minZ) minZ = sp.pos.z;
    if (sp.pos.z > maxZ) maxZ = sp.pos.z;
  }

  function getSampleAtT(t) {
    const clamped = Math.max(0, Math.min(1, t));
    const idx = clamped * sampleCount;
    const i0 = Math.floor(idx);
    const i1 = Math.min(sampleCount, i0 + 1);
    const f = idx - i0;
    const a = samples[i0];
    const b = samples[i1];
    return {
      t: clamped,
      s: clamped * totalLength,
      pos: new THREE.Vector3().lerpVectors(a.pos, b.pos, f),
      tangent: new THREE.Vector3().lerpVectors(a.tangent, b.tangent, f).normalize(),
      flatFwd: new THREE.Vector3().lerpVectors(a.flatFwd, b.flatFwd, f).normalize(),
      right: new THREE.Vector3().lerpVectors(a.right, b.right, f).normalize(),
      yaw: Math.atan2(
        THREE.MathUtils.lerp(a.tangent.x, b.tangent.x, f),
        THREE.MathUtils.lerp(a.tangent.z, b.tangent.z, f)
      ),
      slope: THREE.MathUtils.lerp(a.slope, b.slope, f),
      curvature: THREE.MathUtils.lerp(a.curvature || 0, b.curvature || 0, f),
    };
  }

  function projectToTrack(x, z, hintIndex = null) {
    let start = 0;
    let end = samples.length - 1;
    if (hintIndex !== null && hintIndex >= 0 && hintIndex < samples.length) {
      start = Math.max(0, hintIndex - 38);
      end = Math.min(samples.length - 1, hintIndex + 38);
    }

    let bestIdx = start;
    let bestD2 = Infinity;
    for (let i = start; i <= end; i++) {
      const sp = samples[i];
      const dx = x - sp.pos.x;
      const dz = z - sp.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestIdx = i;
      }
    }

    // Fallback global search if drifted far from hint
    if (hintIndex !== null && bestD2 > 1600) {
      for (let i = 0; i < samples.length; i++) {
        const sp = samples[i];
        const dx = x - sp.pos.x;
        const dz = z - sp.pos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestIdx = i;
        }
      }
    }

    const sp = samples[bestIdx];
    const dx = x - sp.pos.x;
    const dz = z - sp.pos.z;
    const lateral = dx * sp.right.x + dz * sp.right.z;
    const along = dx * sp.flatFwd.x + dz * sp.flatFwd.z;
    const ds = totalLength / sampleCount;
    const tExact = Math.max(0, Math.min(1, sp.t + along / totalLength));
    const exactSample = Math.abs(along) < ds * 2 ? getSampleAtT(tExact) : sp;

    return {
      index: bestIdx,
      t: exactSample.t,
      s: exactSample.s,
      y: exactSample.pos.y,
      lateral,
      pos: exactSample.pos,
      tangent: exactSample.tangent,
      flatFwd: exactSample.flatFwd,
      right: exactSample.right,
      yaw: exactSample.yaw,
      slope: exactSample.slope,
      curvature: exactSample.curvature || 0,
    };
  }

  // Helper to build a continuous ribbon strip along the track
  function buildRibbon(leftOffset, rightOffset, yLeft, yRight, uvScaleU, uvLengthPerTile, material, castShadow = false) {
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];

    for (let i = 0; i < samples.length; i++) {
      const sp = samples[i];
      const pl = sp.pos.clone().addScaledVector(sp.right, leftOffset);
      pl.y += yLeft;
      const pr = sp.pos.clone().addScaledVector(sp.right, rightOffset);
      pr.y += yRight;

      positions.push(pl.x, pl.y, pl.z, pr.x, pr.y, pr.z);
      normals.push(sp.normal.x, sp.normal.y, sp.normal.z, sp.normal.x, sp.normal.y, sp.normal.z);
      const v = sp.s / uvLengthPerTile;
      uvs.push(0, v, uvScaleU, v);

      if (i < samples.length - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, material);
    mesh.receiveShadow = true;
    mesh.castShadow = castShadow;
    return mesh;
  }

  // 1. Main Asphalt Carriageway
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltColor,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.08,
    roughness: 0.86,
    metalness: 0.05,
  });
  const roadMesh = buildRibbon(-ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, 0, 0, 1, 14, roadMat);
  scene.add(roadMesh);

  // 2. Heritage Painted Rumble Curbs (Left & Right)
  const curbMat = new THREE.MeshStandardMaterial({
    map: textures.curb,
    roughness: 0.78,
    metalness: 0.04,
  });
  scene.add(buildRibbon(-(ROAD_HALF_WIDTH + CURB_WIDTH), -ROAD_HALF_WIDTH, 0.06, 0.02, 1, 5.2, curbMat));
  scene.add(buildRibbon(ROAD_HALF_WIDTH, ROAD_HALF_WIDTH + CURB_WIDTH, 0.02, 0.06, 1, 5.2, curbMat));

  // 3. Raised Jaipur Sandstone Sidewalks (wide apron outside curbs)
  const swMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    roughness: 0.88,
    metalness: 0.02,
  });
  scene.add(buildRibbon(-(ROAD_HALF_WIDTH + CURB_WIDTH + 3.6), -(ROAD_HALF_WIDTH + CURB_WIDTH), 0.16, 0.16, 2.0, 6.5, swMat));
  scene.add(buildRibbon(ROAD_HALF_WIDTH + CURB_WIDTH, ROAD_HALF_WIDTH + CURB_WIDTH + 3.6, 0.16, 0.16, 2.0, 6.5, swMat));

  // 4. Embankment retaining slopes beneath road (so elevated causeway & mountain road feel solid!)
  const embankMat = new THREE.MeshStandardMaterial({
    map: textures.pinkStonePlain,
    color: 0xa47b60,
    roughness: 0.94,
    metalness: 0.02,
  });
  scene.add(buildRibbon(-(ROAD_HALF_WIDTH + CURB_WIDTH + 10.5), -(ROAD_HALF_WIDTH + CURB_WIDTH + 3.5), -14.0, 0.12, 1, 16, embankMat));
  scene.add(buildRibbon(ROAD_HALF_WIDTH + CURB_WIDTH + 3.5, ROAD_HALF_WIDTH + CURB_WIDTH + 10.5, 0.12, -14.0, 1, 16, embankMat));

  // 5. Continuous Sandstone Parapet Walls / Guardrails along lakeside & mountain sections
  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.pinkStone,
    color: 0xc97d6b,
    roughness: 0.85,
    metalness: 0.04,
  });

  function buildParapet(side, startT, endT, height = 1.05, width = 0.55) {
    const segs = [];
    const positions = [];
    const uvs = [];
    const indices = [];
    const offsetIn = side * (ROAD_HALF_WIDTH + CURB_WIDTH + 0.12);
    const offsetOut = side * (ROAD_HALF_WIDTH + CURB_WIDTH + 0.12 + width);

    for (const sp of samples) {
      if (sp.t >= startT && sp.t <= endT) segs.push(sp);
    }
    if (segs.length < 2) return;

    for (let i = 0; i < segs.length; i++) {
      const sp = segs[i];
      const pi = sp.pos.clone().addScaledVector(sp.right, offsetIn);
      const po = sp.pos.clone().addScaledVector(sp.right, offsetOut);
      const v = sp.s / 6;

      // 4 verts per slice: inner-bot, inner-top, outer-top, outer-bot
      positions.push(
        pi.x, pi.y + 0.08, pi.z,
        pi.x, pi.y + height, pi.z,
        po.x, po.y + height, po.z,
        po.x, po.y + 0.08, po.z
      );
      uvs.push(0, v, 0.4, v, 0.6, v, 1.0, v);

      if (i < segs.length - 1) {
        const b = i * 4;
        const n = b + 4;
        if (side > 0) {
          indices.push(b, b + 1, n, b + 1, n + 1, n);
          indices.push(b + 1, b + 2, n + 1, b + 2, n + 2, n + 1);
          indices.push(b + 2, b + 3, n + 2, b + 3, n + 3, n + 2);
        } else {
          indices.push(b, n, b + 1, b + 1, n, n + 1);
          indices.push(b + 1, n + 1, b + 2, b + 2, n + 1, n + 2);
          indices.push(b + 2, n + 2, b + 3, b + 3, n + 2, n + 3);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, wallMat);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }

  // Lakeside stone balustrade on right side + retaining parapet on mountain climb
  buildParapet(1, 0.34, 0.96, 1.08, 0.55);
  buildParapet(-1, 0.34, 0.96, 1.02, 0.55);

  // 6. Start Grid Painted Markings & Finish Line Checkered Strip
  const gridGroup = new THREE.Group();
  const startSample = getSampleAtT(0.018); // Starting line at z ~ 0 (right beside Hawa Mahal!)
  const startStripGeo = new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 1.92, 2.8);
  const startStripMat = new THREE.MeshStandardMaterial({
    map: textures.checkered,
    roughness: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const startStrip = new THREE.Mesh(startStripGeo, startStripMat);
  startStrip.rotation.x = -Math.PI / 2;
  startStrip.rotation.z = startSample.yaw;
  startStrip.position.set(startSample.pos.x, startSample.pos.y + 0.03, startSample.pos.z);
  startStrip.receiveShadow = true;
  gridGroup.add(startStrip);

  // 4 starting grid boxes behind line
  const boxMat = new THREE.MeshBasicMaterial({ color: 0xf6efe4 });
  const gridSlots = [
    { t: 0.011, lat: -2.4 },
    { t: 0.013, lat: 2.4 },
    { t: 0.015, lat: -2.4 },
    { t: 0.017, lat: 2.4 },
  ];
  gridSlots.forEach((slot) => {
    const sp = getSampleAtT(slot.t);
    const p = sp.pos.clone().addScaledVector(sp.right, slot.lat);
    const line = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.25), boxMat);
    line.rotation.x = -Math.PI / 2;
    line.rotation.z = sp.yaw;
    line.position.set(p.x, p.y + 0.035, p.z);
    gridGroup.add(line);
  });

  // Finish Line checkered strip
  const finishSample = getSampleAtT(0.96);
  const finishStrip = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 1.94, 3.6), startStripMat);
  finishStrip.rotation.x = -Math.PI / 2;
  finishStrip.rotation.z = finishSample.yaw;
  finishStrip.position.set(finishSample.pos.x, finishSample.pos.y + 0.04, finishSample.pos.z);
  finishStrip.receiveShadow = true;
  gridGroup.add(finishStrip);
  scene.add(gridGroup);

  return {
    curve,
    samples,
    totalLength,
    sampleCount,
    bounds: { minX, maxX, minZ, maxZ },
    getSampleAtT,
    projectToTrack,
    startT: 0.018,
    finishT: 0.96,
    gridSlots,
  };
}
