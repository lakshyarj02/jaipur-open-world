import * as THREE from 'three';
import { METRO_Y } from './worldData.js';

// Builds the complete Jaipur Metro Pink Line (11 stations from Mansarovar -> Badi Chaupar)
// with elevated concrete viaduct, twin rails, T-piers placed cleanly OFF roads,
// realistic station canopies with pink-and-white signboards, glowing boarding pads,
// and an animated 3-car rideable Pink-and-Silver Jaipur Metro Train!
export function buildJaipurMetro(scene, worldData, textures, models = null) {
  const group = new THREE.Group();
  const curve = worldData.metroCurve;
  const totalLen = worldData.metroLength;

  const pbr = textures.pbr;

  const concreteMat = new THREE.MeshStandardMaterial({
    map: pbr.concrete.map,
    normalMap: pbr.concrete.normalMap,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughnessMap: pbr.concrete.roughnessMap,
    roughness: 1.0,
    metalness: 0.04,
  });
  const darkConcrete = new THREE.MeshStandardMaterial({
    map: pbr.darkConcrete.map,
    normalMap: pbr.darkConcrete.normalMap,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: pbr.darkConcrete.roughnessMap,
    roughness: 1.0,
    metalness: 0.05,
  });
  const ballastMat = new THREE.MeshStandardMaterial({
    map: pbr.gravel.map,
    normalMap: pbr.gravel.normalMap,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: pbr.gravel.roughnessMap,
    roughness: 1.0,
    metalness: 0.03,
  });
  const railMat = new THREE.MeshStandardMaterial({
    map: pbr.steelRails.map,
    normalMap: pbr.steelRails.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: pbr.steelRails.roughnessMap,
    metalnessMap: pbr.steelRails.metalnessMap,
    roughness: 1.0,
    metalness: 1.0,
  });
  const pinkAccentMat = new THREE.MeshStandardMaterial({
    map: pbr.paintedMetalPink.map,
    normalMap: pbr.paintedMetalPink.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: pbr.paintedMetalPink.roughnessMap,
    metalnessMap: pbr.paintedMetalPink.metalnessMap,
    roughness: 1.0,
    metalness: 1.0,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    map: pbr.paintedMetalSilver.map,
    normalMap: pbr.paintedMetalSilver.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: pbr.paintedMetalSilver.roughnessMap,
    metalnessMap: pbr.paintedMetalSilver.metalnessMap,
    roughness: 1.0,
    metalness: 1.0,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x172b3b,
    metalness: 0.62,
    roughness: 0.08,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xdbe6f0,
    metalness: 0.22,
    roughness: 0.2,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
  });

  // 1. Continuous Elevated Viaduct Box Girder Deck (using Extrude/Tube-like ribbon along metroCurve)
  const deckSegs = 140;
  const deckHalfW = 3.6;
  const deckThickness = 1.15;
  const dPos = [];
  const dUV = [];
  const dIdx = [];
  const UP = new THREE.Vector3(0, 1, 0);
  let arcDist = 0;
  let prevP = null;

  for (let i = 0; i <= deckSegs; i++) {
    const t = i / deckSegs;
    const p = curve.getPointAt(t);
    if (prevP) arcDist += p.distanceTo(prevP);
    prevP = p;
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, UP).normalize();

    const tl = p.clone().addScaledVector(right, -deckHalfW);
    const tr = p.clone().addScaledVector(right, deckHalfW);
    const bl = tl.clone(); bl.y -= deckThickness;
    const br = tr.clone(); br.y -= deckThickness;

    dPos.push(tl.x, tl.y, tl.z, tr.x, tr.y, tr.z, br.x, br.y, br.z, bl.x, bl.y, bl.z);
    const vCoord = arcDist / 4.2;
    dUV.push(0, vCoord, 1.6, vCoord, 2.0, vCoord, 0.4, vCoord);

    if (i < deckSegs) {
      const a = i * 4;
      const b = a + 4;
      // Top
      dIdx.push(a, a + 1, b, a + 1, b + 1, b);
      // Right
      dIdx.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
      // Bottom
      dIdx.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2);
      // Left
      dIdx.push(a + 3, a, b + 3, a, b, b + 3);
    }
  }
  const deckGeo = new THREE.BufferGeometry();
  deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
  deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(dUV, 2));
  deckGeo.setIndex(dIdx);
  deckGeo.computeVertexNormals();
  const deckMesh = new THREE.Mesh(deckGeo, ballastMat);
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  group.add(deckMesh);

  // Side pink-line safety parapet rails + steel tracks
  [-deckHalfW + 0.18, deckHalfW - 0.18].forEach((off) => {
    const railPts = [];
    for (let i = 0; i <= 110; i++) {
      const p = curve.getPointAt(i / 110);
      const tan = curve.getTangentAt(i / 110).normalize();
      const right = new THREE.Vector3().crossVectors(tan, UP).normalize();
      railPts.push(p.clone().addScaledVector(right, off).add(new THREE.Vector3(0, 0.55, 0)));
    }
    const rGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 110, 0.14, 5, false);
    group.add(new THREE.Mesh(rGeo, pinkAccentMat));
  });

  [-0.95, 0.95].forEach((off) => {
    const rPts = [];
    for (let i = 0; i <= 110; i++) {
      const p = curve.getPointAt(i / 110);
      const tan = curve.getTangentAt(i / 110).normalize();
      const right = new THREE.Vector3().crossVectors(tan, UP).normalize();
      rPts.push(p.clone().addScaledVector(right, off).add(new THREE.Vector3(0, 0.16, 0)));
    }
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rPts), 110, 0.08, 4, false), railMat));
  });

  // 2. Concrete Viaduct T-Piers placed strictly CLEAR of ALL roads & circles!
  for (let i = 2; i < 42; i++) {
    const t = i / 42;
    const p = curve.getPointAt(t);
    const ri = worldData.getRoadInfo(p.x, p.z);
    // Skip placing pillar directly inside any road carriageway or circle!
    if (ri.dist < ri.halfW + 3.2) continue;
    if (worldData.isInsideCircle(p.x, p.z, 2.5)) continue;
    if (worldData.isInsideJunction(p.x, p.z, 2.5)) continue;

    const groundY = worldData.getGroundHeight(p.x, p.z);
    const h = Math.max(4, METRO_Y - deckThickness - groundY);
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, h, 8), darkConcrete);
    pier.position.set(p.x, groundY + h * 0.5, p.z);
    pier.castShadow = true;
    group.add(pier);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.85, 2.4), concreteMat);
    cap.position.set(p.x, METRO_Y - deckThickness - 0.3, p.z);
    const tan = curve.getTangentAt(t).normalize();
    cap.rotation.y = Math.atan2(tan.x, tan.z);
    group.add(cap);
  }

  // 3. ALL 11 Jaipur Metro Pink Line Stations!
  const boardingMarkers = [];
  const padMat = new THREE.MeshBasicMaterial({
    color: 0xff4d94,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.72,
  });

  worldData.metroStations.forEach((st) => {
    const sg = new THREE.Group();
    const p = curve.getPointAt(st.t);
    sg.position.set(p.x, METRO_Y, p.z);
    sg.rotation.y = st.yaw;

    // Platform deck
    const plat = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.8, 22), concreteMat);
    plat.position.y = -0.35;
    plat.receiveShadow = true;
    sg.add(plat);

    // Curved modern steel-and-glass awning roof
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 22, 12, 1, true, -Math.PI * 0.35, Math.PI * 0.7), canopyMat);
    canopy.rotation.x = Math.PI / 2;
    canopy.rotation.z = Math.PI / 2;
    canopy.position.y = 4.2;
    sg.add(canopy);

    // Pink Line structural arches
    [-9.5, 0, 9.5].forEach((az) => {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(6.1, 0.22, 6, 16, Math.PI), pinkAccentMat);
      arch.position.set(0, 1.0, az);
      sg.add(arch);
    });

    // Official-style Jaipur Metro Station Signboards on both sides
    const signTex = textures.makeMetroSign(st.name, st.code);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.FrontSide });
    [-5.6, 5.6].forEach((sx) => {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 2.45), signMat);
      sign.position.set(sx, 3.6, 0);
      sign.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      sg.add(sign);
    });

    // Ground-level Entrance Kiosk + Staircase + Glowing Boarding Pad (outside roads!)
    const gY = worldData.getGroundHeight(st.boardX, st.boardZ);
    const kiosk = new THREE.Group();
    kiosk.position.set(st.boardX, gY, st.boardZ);

    const kBox = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.2, 4.4), silverMat);
    kBox.position.y = 1.6;
    kBox.castShadow = true;
    kiosk.add(kBox);
    const kTrim = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.55, 4.8), pinkAccentMat);
    kTrim.position.y = 3.2;
    kiosk.add(kTrim);

    // Glowing ground boarding ring (drive near & press E to ride Metro!)
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.4, 28), padMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.22, 4.2);
    kiosk.add(ring);

    const miniSign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.15), signMat);
    miniSign.position.set(0, 2.5, 2.25);
    kiosk.add(miniSign);

    group.add(sg);
    group.add(kiosk);
    boardingMarkers.push({ ...st, padRing: ring, padX: st.boardX, padZ: st.boardZ + 4.2, padY: gY });
  });

  // 4. Sleek 3-Car Animated Jaipur Metro Train (real GLB aerodynamic train with Jaipur Pink Line accent, PBR fallback!)
  const trainCars = [];
  for (let c = 0; c < 3; c++) {
    const carGrp = new THREE.Group();
    if (models?.metro_train) {
      const mClone = models.metro_train.root.clone(true);
      // Tail car reverses nose so both ends are aerodynamic
      if (c === 2) mClone.rotation.y = Math.PI;
      carGrp.add(mClone);
      // Subtle Jaipur Pink Line side marker ribbon along upper skirt
      const badge = new THREE.Mesh(
        new THREE.BoxGeometry(models.metro_train.size.x * 1.02, 0.24, models.metro_train.size.z * 0.62),
        pinkAccentMat
      );
      badge.position.set(0, models.metro_train.size.y * 0.34, c === 0 ? -0.6 : (c === 2 ? 0.6 : 0));
      carGrp.add(badge);
    } else {
      const len = 10.6;
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.95, 3.25, len), silverMat);
      body.position.y = 1.95;
      body.castShadow = true;
      carGrp.add(body);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.58, len + 0.06), pinkAccentMat);
      stripe.position.y = 1.45;
      carGrp.add(stripe);

      [-1.49, 1.49].forEach((wx) => {
        for (let w = -3; w <= 3; w += 2) {
          const win = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.25), glassMat);
          win.position.set(wx, 2.45, w * 1.28);
          win.rotation.y = wx > 0 ? Math.PI / 2 : -Math.PI / 2;
          carGrp.add(win);
        }
      });

      if (c === 0 || c === 2) {
        const noseZ = c === 0 ? len * 0.5 + 0.04 : -(len * 0.5 + 0.04);
        const cab = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 1.45), glassMat);
        cab.position.set(0, 2.45, noseZ);
        cab.rotation.y = c === 0 ? 0 : Math.PI;
        carGrp.add(cab);

        const led = new THREE.Mesh(
          new THREE.BoxGeometry(2.1, 0.16, 0.08),
          new THREE.MeshBasicMaterial({ color: c === 0 ? 0xfff5dc : 0xff3b30 })
        );
        led.position.set(0, 0.95, noseZ);
        carGrp.add(led);
      }

      const under = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, len - 1.2), darkConcrete);
      under.position.y = 0.28;
      carGrp.add(under);
    }

    group.add(carGrp);
    trainCars.push(carGrp);
  }

  scene.add(group);

  // Train state along [0..1] spline
  let trainT = 0.18;
  let trainDir = 1;
  let pauseTimer = 0;

  function placeTrain(tVal) {
    const carGapT = 11.4 / totalLen;
    trainCars.forEach((carMesh, idx) => {
      const ct = Math.max(0.01, Math.min(0.99, tVal - idx * carGapT * trainDir));
      const pos = curve.getPointAt(ct);
      const tan = curve.getTangentAt(ct).normalize();
      carMesh.position.set(pos.x, pos.y + 0.18, pos.z);
      carMesh.rotation.y = Math.atan2(tan.x, tan.z);
    });
  }
  placeTrain(trainT);

  function getTrainHeadPose() {
    const pos = curve.getPointAt(trainT);
    const tan = curve.getTangentAt(trainT).normalize().multiplyScalar(trainDir);
    return { pos, tan, yaw: Math.atan2(tan.x, tan.z), t: trainT, dir: trainDir };
  }

  function jumpToStation(stationId) {
    const st = worldData.metroStations.find((s) => s.id === stationId);
    if (!st) return null;
    trainT = Math.max(0.02, Math.min(0.98, st.t));
    pauseTimer = 1.6;
    placeTrain(trainT);
    return st;
  }

  function getNearestStationToT(tVal) {
    let best = worldData.metroStations[0];
    let bestD = Infinity;
    for (const st of worldData.metroStations) {
      const d = Math.abs(st.t - tVal);
      if (d < bestD) { bestD = d; best = st; }
    }
    return best;
  }

  function getNearbyBoardingStation(x, z) {
    for (const st of boardingMarkers) {
      if (Math.hypot(x - st.padX, z - st.padZ) < 16.5) return st;
    }
    return null;
  }

  function updateMetro(dt, time, isRiding, rideSpeedDir = 0) {
    // Pulse glowing boarding rings gently
    const s = 0.94 + Math.sin(time * 4.2) * 0.08;
    boardingMarkers.forEach((m) => {
      m.padRing.scale.set(s, s, 1);
    });

    if (isRiding) {
      if (rideSpeedDir !== 0) trainDir = rideSpeedDir;
      const moveSpeed = 34 / totalLen; // Smooth scenic ~120 km/h city glide!
      trainT += trainDir * moveSpeed * dt;
      if (trainT >= 0.98) { trainT = 0.98; trainDir = -1; }
      if (trainT <= 0.02) { trainT = 0.02; trainDir = 1; }
    } else {
      if (pauseTimer > 0) {
        pauseTimer -= dt;
      } else {
        trainT += (trainDir * 24 * dt) / totalLen;
        if (trainT >= 0.98) { trainT = 0.98; trainDir = -1; pauseTimer = 1.4; }
        if (trainT <= 0.02) { trainT = 0.02; trainDir = 1; pauseTimer = 1.4; }
      }
    }
    placeTrain(trainT);
  }

  return {
    updateMetro,
    getTrainHeadPose,
    getNearestStationToT,
    getNearbyBoardingStation,
    jumpToStation,
    setTrainDir: (d) => { trainDir = d >= 0 ? 1 : -1; },
    stations: worldData.metroStations,
  };
}
