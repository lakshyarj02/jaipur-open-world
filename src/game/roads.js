import * as THREE from 'three';
import { batchStaticGroup } from './places.js';

function buildMaskedRibbon(samples, leftOff, rightOff, yLeft, yRight, uvU, tileLen, material, skipFn = null) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i < samples.length; i++) {
    const sp = samples[i];
    const pl = sp.pos.clone().addScaledVector(sp.right, leftOff);
    pl.y += yLeft;
    const pr = sp.pos.clone().addScaledVector(sp.right, rightOff);
    pr.y += yRight;

    positions.push(pl.x, pl.y, pl.z, pr.x, pr.y, pr.z);
    const v = sp.s / tileLen;
    uvs.push(0, v, uvU, v);
  }

  for (let i = 0; i < samples.length - 1; i++) {
    if (skipFn && (skipFn(samples[i]) || skipFn(samples[i + 1]))) continue;
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    // Verified upward-facing (+Y) winding
    indices.push(a, b, c, b, d, c);
  }

  if (indices.length === 0) return null;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

export function buildRoadNetworkAndTerrain(scene, worldData, textures) {
  const pbr = textures.pbr;

  const roadMat = new THREE.MeshStandardMaterial({
    map: pbr.asphaltRoad.map,
    normalMap: pbr.asphaltRoad.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: pbr.asphaltRoad.roughnessMap,
    roughness: 1.0,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const plainRoadMat = new THREE.MeshStandardMaterial({
    map: pbr.asphaltPlain.map,
    normalMap: pbr.asphaltPlain.normalMap,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: pbr.asphaltPlain.roughnessMap,
    roughness: 1.0,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  const curbMat = new THREE.MeshStandardMaterial({
    map: textures.curb,
    roughness: 0.78,
    metalness: 0.04,
  });

  const swMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    roughness: 0.88,
    metalness: 0.02,
  });

  const embankMat = new THREE.MeshStandardMaterial({
    map: pbr.gravel.map,
    normalMap: pbr.gravel.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: pbr.gravel.roughnessMap,
    roughness: 1.0,
    metalness: 0.03,
  });

  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x26211e, metalness: 0.72, roughness: 0.38 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });
  const lampGroup = new THREE.Group();

  // Build all roads with MASKED curbs, sidewalks, and circle cutouts so NO road or curb ever cuts/overlaps!
  worldData.roads.forEach((road, rIdx) => {
    const hw = road.width * 0.5;
    const cw = 0.85;
    const yBias = rIdx * 0.002;

    // Skip road asphalt strictly INSIDE circular roundabout central islands!
    const skipAsphaltInsideCircle = (sp) => {
      for (const c of worldData.circles) {
        if (Math.hypot(sp.pos.x - c.cx, sp.pos.z - c.cz) < c.innerR + 4.0) return true;
      }
      return false;
    };

    const roadMesh = buildMaskedRibbon(road.samples, -hw, hw, 0.06 + yBias, 0.06 + yBias, 1, 14, roadMat, skipAsphaltInsideCircle);
    if (roadMesh) scene.add(roadMesh);

    // Side-aware skip mask for curbs & sidewalks: NEVER emit curb/sidewalk inside ANY circle, junction, OR another road!
    const makeEdgeSkip = (sideSign, offset) => (sp) => {
      const px = sp.pos.x + sp.right.x * (sideSign * offset);
      const pz = sp.pos.z + sp.right.z * (sideSign * offset);
      if (worldData.isInsideCircle(px, pz, 0.8)) return true;
      if (worldData.isInsideJunction(px, pz, 0.8)) return true;
      const other = worldData.getRoadInfo(px, pz, road.id);
      if (other.dist < other.halfW + 1.8) return true;
      return false;
    };

    const leftCurb = buildMaskedRibbon(road.samples, -(hw + cw), -hw, 0.045 + yBias, 0.02 + yBias, 1, 5.2, curbMat, makeEdgeSkip(-1, hw + 0.5));
    const rightCurb = buildMaskedRibbon(road.samples, hw, hw + cw, 0.02 + yBias, 0.045 + yBias, 1, 5.2, curbMat, makeEdgeSkip(1, hw + 0.5));
    if (leftCurb) scene.add(leftCurb);
    if (rightCurb) scene.add(rightCurb);

    if (road.hasSidewalk) {
      const leftSw = buildMaskedRibbon(road.samples, -(hw + cw + 3.0), -(hw + cw), 0.036 + yBias, 0.036 + yBias, 1.5, 6.2, swMat, makeEdgeSkip(-1, hw + cw + 1.5));
      const rightSw = buildMaskedRibbon(road.samples, hw + cw, hw + cw + 3.0, 0.036 + yBias, 0.036 + yBias, 1.5, 6.2, swMat, makeEdgeSkip(1, hw + cw + 1.5));
      if (leftSw) scene.add(leftSw);
      if (rightSw) scene.add(rightSw);
    }

    // Embankment retaining slopes tucked cleanly UNDER outer curb edge on mountain climbs & lake causeway!
    const needsEmbank = road.id === 'heritage_north' || road.id === 'nahargarh_ghat' || road.id === 'ridge_skyway';
    if (needsEmbank) {
      const le = buildMaskedRibbon(road.samples, -(hw + cw + 5.8), -(hw + cw - 0.1), -8.5, -0.06, 1, 14, embankMat, makeEdgeSkip(-1, hw + cw + 1.6));
      const re = buildMaskedRibbon(road.samples, hw + cw - 0.1, hw + cw + 5.8, -0.06, -8.5, 1, 14, embankMat, makeEdgeSkip(1, hw + cw + 1.6));
      if (le) scene.add(le);
      if (re) scene.add(re);

      // Subtle low sandstone safety shoulder edge along mountain drops (clean solid road finish!)
      const edgeWallMat = new THREE.MeshStandardMaterial({ map: textures.amerStonePlain, color: 0xba8d68, roughness: 0.88 });
      const lw = buildMaskedRibbon(road.samples, -(hw + cw + 0.55), -(hw + cw + 0.05), 0.42, 0.42, 0.5, 8, edgeWallMat, makeEdgeSkip(-1, hw + cw + 0.4));
      const rw = buildMaskedRibbon(road.samples, hw + cw + 0.05, hw + cw + 0.55, 0.42, 0.42, 0.5, 8, edgeWallMat, makeEdgeSkip(1, hw + cw + 0.4));
      if (lw) scene.add(lw);
      if (rw) scene.add(rw);
    }

    // Heritage streetlamps placed strictly clear of ALL circles, junctions, roads, and gates!
    const step = road.hasSidewalk ? 11 : 15;
    for (let i = 4; i < road.samples.length - 4; i += step) {
      const sp = road.samples[i];
      for (const side of [-1, 1]) {
        const lp = sp.pos.clone().addScaledVector(sp.right, side * (hw + cw + 1.25));
        if (worldData.isInsideCircle(lp.x, lp.z, 3.5)) continue;
        if (worldData.isInsideJunction(lp.x, lp.z, 4.0)) continue;
        const other = worldData.getRoadInfo(lp.x, lp.z, road.id);
        if (other.dist < other.halfW + 3.4) continue;
        // Clear gates & fort plazas
        if (Math.hypot(lp.x - 22, lp.z + 245) < 24) continue;   // Jorawar Gate
        if (Math.hypot(lp.x - 0, lp.z - 720) < 48) continue;    // Patrika Gate
        if (Math.hypot(lp.x - 45, lp.z + 760) < 44) continue;   // Jaigarh
        if (Math.hypot(lp.x - 270, lp.z + 738) < 44) continue;  // Amer Fort
        if (lp.x < -240 && lp.z < -360) continue;               // Nahargarh

        const lamp = new THREE.Group();
        lamp.position.set(lp.x, lp.y + 0.06, lp.z);
        lamp.rotation.y = sp.yaw;

        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.2, 6), lampPoleMat);
        pole.position.y = 2.6;
        lamp.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.07), lampPoleMat);
        arm.position.set(-side * 0.4, 5.1, 0);
        lamp.add(arm);

        const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 5, 4), lampGlowMat);
        globe.position.set(-side * 0.82, 4.9, 0);
        lamp.add(globe);
        lampGroup.add(lamp);
      }
    }
  });
  batchStaticGroup(lampGroup);
  scene.add(lampGroup);

  // Seamless plain-asphalt Junction Pads covering EVERY 4-way & T-intersection cleanly!
  worldData.junctions.forEach((j) => {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(j.r, 32), plainRoadMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(j.cx, j.y + 0.12, j.cz);
    disc.receiveShadow = true;
    scene.add(disc);
  });

  // True Seamless Circular Roundabouts (Badi Chaupar, Albert Hall Circle, Jawahar Circle!)
  const ringCurbMat = new THREE.MeshStandardMaterial({ color: 0xf0e4d4, roughness: 0.72 });
  const lawnMat = new THREE.MeshStandardMaterial({
    map: pbr.grass.map,
    normalMap: pbr.grass.normalMap,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: pbr.grass.roughnessMap,
    roughness: 1.0,
    metalness: 0.02,
  });
  worldData.circles.forEach((c) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(c.innerR, c.outerR, 48), plainRoadMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(c.cx, c.y + 0.13, c.cz);
    ring.receiveShadow = true;
    scene.add(ring);

    const innerCurb = new THREE.Mesh(new THREE.TorusGeometry(c.innerR, 0.35, 6, 48), ringCurbMat);
    innerCurb.rotation.x = Math.PI / 2;
    innerCurb.position.set(c.cx, c.y + 0.25, c.cz);
    scene.add(innerCurb);

    if (c.id === 'albert_circle' || c.id === 'jawahar_circle') {
      const grass = new THREE.Mesh(new THREE.CircleGeometry(c.innerR - 0.1, 40), lawnMat);
      grass.rotation.x = -Math.PI / 2;
      grass.position.set(c.cx, c.y + 0.18, c.cz);
      grass.receiveShadow = true;
      scene.add(grass);
    }
  });

  // Paved courtyard plazas kept STRICTLY clear of sloping approach roads (dropped safely below road level!)
  const plazaStoneMat = new THREE.MeshStandardMaterial({
    map: textures.sidewalk,
    color: 0xdba994,
    roughness: 0.9,
  });
  const wtpPlazaMat = new THREE.MeshStandardMaterial({
    color: 0xc2c8ce,
    roughness: 0.75,
    metalness: 0.08,
  });

  worldData.landmarks.forEach((lm) => {
    if (lm.id === 'jal_mahal' || lm.id === 'badi_chaupar' || lm.id === 'patrika_gate') return;
    const pl = lm.plaza;
    const mat = lm.id === 'albert_hall' ? lawnMat : (lm.id === 'wtp' ? wtpPlazaMat : plazaStoneMat);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pl.rx * 1.9, pl.rz * 1.9), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pl.cx, pl.y - 0.18, pl.cz);
    mesh.receiveShadow = true;
    scene.add(mesh);
  });

  // High-resolution Continuous Open-World Aravalli Terrain Heightfield
  const b = worldData.bounds;
  const sizeX = b.maxX - b.minX + 540;
  const sizeZ = b.maxZ - b.minZ + 540;
  const cx = (b.minX + b.maxX) * 0.5;
  const cz = (b.minZ + b.maxZ) * 0.5;

  const tGeo = new THREE.PlaneGeometry(sizeX, sizeZ, 160, 185);
  tGeo.rotateX(-Math.PI / 2);
  tGeo.translate(cx, 0, cz);

  const posAttr = tGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    posAttr.setY(i, worldData.getGroundHeight(x, z, true));
  }
  tGeo.computeVertexNormals();

  // Slope-aware Aravalli strata & vegetation coloring: lush green scrub on gentle hills, exposed quartzite rock cliffs where steep!
  const normAttr = tGeo.attributes.normal;
  const colors = new Float32Array(posAttr.count * 3);
  const cSand = new THREE.Color(0xc5a27d);
  const cLushGreen = new THREE.Color(0x326629);
  const cOliveScrub = new THREE.Color(0x4b7a35);
  const cCliffRock = new THREE.Color(0x8e694d);
  const cPeakStone = new THREE.Color(0x6e5542);
  const cTmp = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = posAttr.getY(i);
    const ny = normAttr.getY(i); // 1 = flat, < 0.82 = steep cliff!
    const steep = THREE.MathUtils.clamp((0.86 - ny) / 0.28, 0, 1);
    const patch = 0.5 + 0.5 * Math.sin(x * 0.035 + z * 0.028) * Math.cos(x * 0.022 - z * 0.041);

    if (h < 2.2) {
      cTmp.copy(cSand);
    } else if (h < 20) {
      cTmp.copy(cSand).lerp(patch > 0.35 ? cLushGreen : cOliveScrub, THREE.MathUtils.clamp((h - 2.2) / 11, 0, 1));
    } else if (h < 68) {
      cTmp.copy(patch > 0.30 ? cLushGreen : cOliveScrub);
    } else {
      cTmp.copy(cLushGreen).lerp(cPeakStone, Math.min(1, (h - 68) / 34));
    }

    // Blend exposed buff/ochre cliff rock onto genuinely steep cliff faces!
    if (h > 5) {
      cTmp.lerp(cCliffRock, steep * 0.72);
    }

    // Subtle mossy dark shade in cool northern ravines
    if (h > 10 && normAttr.getZ(i) < -0.22) {
      cTmp.multiplyScalar(0.84);
    }

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  tGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const terrainMesh = new THREE.Mesh(
    tGeo,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: pbr.terrainGrass.map,
      normalMap: pbr.terrainGrass.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: pbr.terrainGrass.roughnessMap,
      roughness: 1.0,
      metalness: 0.02,
    })
  );
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // Collectible Golden Heritage Gems
  const gemMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xd98a1a,
    emissiveIntensity: 0.65,
    metalness: 0.85,
    roughness: 0.18,
  });
  const ringHaloMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.65,
  });

  const gems = worldData.gemSpawns.map((gs, idx) => {
    const gy = worldData.getGroundHeight(gs.x, gs.z) + 1.45;
    const g = new THREE.Group();
    g.position.set(gs.x, gy, gs.z);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), gemMat);
    crystal.scale.set(0.85, 1.35, 0.85);
    g.add(crystal);

    const halo = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.55, 20), ringHaloMat);
    halo.rotation.x = Math.PI / 2;
    g.add(halo);

    scene.add(g);
    return { id: idx, label: gs.label, x: gs.x, y: gy, z: gs.z, mesh: g, collected: false };
  });

  function updateGems(time) {
    for (const gem of gems) {
      if (gem.collected) continue;
      gem.mesh.position.y = gem.y + Math.sin(time * 2.8 + gem.id * 0.7) * 0.35;
      gem.mesh.rotation.y = time * 1.9 + gem.id;
    }
  }

  return { gems, updateGems, terrainMesh };
}
