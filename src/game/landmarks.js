import * as THREE from 'three';
import { ROAD_HALF_WIDTH, CURB_WIDTH, WATER_Y, SECTORS } from './track.js';
import { createAutoRickshaw } from './car.js';

// Shared architectural helper: Rajasthani Chhatri cupola (octagonal pillared pavilion + fluted dome + brass finial)
function createChhatri(radius, height, stoneMat, trimMat, domeMat, brassMat) {
  const g = new THREE.Group();

  // Base plinth
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.15, radius * 1.22, height * 0.14, 8), stoneMat);
  plinth.position.y = height * 0.07;
  g.add(plinth);

  // 8 slender columns
  const colH = height * 0.44;
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.09, radius * 0.1, colH, 6), trimMat);
    col.position.set(Math.cos(ang) * radius * 0.85, height * 0.14 + colH * 0.5, Math.sin(ang) * radius * 0.85);
    col.castShadow = true;
    g.add(col);
  }

  // Overhanging curved chhajja eaves
  const eave = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius * 1.38, height * 0.14, 8), trimMat);
  eave.position.y = height * 0.62;
  eave.castShadow = true;
  g.add(eave);

  // Onion / fluted Rajput dome
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.88, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), domeMat);
  dome.scale.set(1, 1.08, 1);
  dome.position.y = height * 0.68;
  dome.castShadow = true;
  g.add(dome);

  // Inverted lotus cap + brass kalash finial
  const cap = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.2, height * 0.22, 8), brassMat);
  cap.position.y = height * 1.22;
  g.add(cap);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.12, 8, 8), brassMat);
  orb.position.y = height * 1.13;
  g.add(orb);

  return g;
}

// 1. Iconic Hawa Mahal ("Palace of Winds") — 5-tier pyramidal honeycomb façade with Jharokhas & Bangla roofs
function buildHawaMahal(track, textures) {
  const group = new THREE.Group();
  const pinkMat = new THREE.MeshStandardMaterial({ map: textures.pinkStone, roughness: 0.82 });
  const deepPinkMat = new THREE.MeshStandardMaterial({ map: textures.deepTerracotta, roughness: 0.84 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf6ece0, roughness: 0.72 });
  const jaliMat = new THREE.MeshStandardMaterial({ map: textures.jali, roughness: 0.78 });
  const shopMat = new THREE.MeshStandardMaterial({ map: textures.bazaarShop, roughness: 0.85 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a74a, metalness: 0.82, roughness: 0.26 });

  const totalW = 46;
  const baseD = 12;

  // Ground Floor Colonnade Arcade Plinth
  const groundH = 5.4;
  const groundBox = new THREE.Mesh(new THREE.BoxGeometry(totalW, groundH, baseD), pinkMat);
  groundBox.position.y = groundH * 0.5;
  groundBox.castShadow = true;
  groundBox.receiveShadow = true;
  group.add(groundBox);

  // Front arcade shopfronts facing +X (toward track after rotation)
  for (let i = -2; i <= 2; i++) {
    const bay = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 4.8), shopMat);
    bay.position.set(i * 9.0, 2.45, baseD * 0.5 + 0.06);
    group.add(bay);
  }
  const groundCornice = new THREE.Mesh(new THREE.BoxGeometry(totalW + 1.4, 0.5, baseD + 1.4), trimMat);
  groundCornice.position.y = groundH + 0.1;
  group.add(groundCornice);

  // 4 upper receding honeycomb tiers (Total 5 stories like the real Hawa Mahal!)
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

    // Horizontal white cornice & overhanging chhajja ledge
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(tier.w + 1.2, 0.36, tier.d + 1.2), trimMat);
    cornice.position.set(0, curY + tier.h, backD - tier.d * 0.5);
    cornice.castShadow = true;
    group.add(cornice);

    // Projecting octagonal/semi-octagonal Jharokha bays across the front façade!
    const step = tier.w / (tier.bays + 0.4);
    for (let b = 0; b < tier.bays; b++) {
      const bx = (b - (tier.bays - 1) * 0.5) * step;
      const isHero = (b === Math.floor(tier.bays / 2)) || (b % 2 === 0);
      const bayW = isHero ? 2.85 : 2.15;
      const bayProj = isHero ? 1.85 : 1.05;

      const bayGroup = new THREE.Group();
      bayGroup.position.set(bx, curY, backD);

      // Jharokha projecting body
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(bayW * 0.52, bayW * 0.48, tier.h - 0.3, isHero ? 8 : 6),
        tIdx % 2 === 0 ? deepPinkMat : pinkMat
      );
      cyl.position.set(0, (tier.h - 0.3) * 0.5, bayProj * 0.35);
      cyl.castShadow = true;
      bayGroup.add(cyl);

      // Jali lattice window panel
      const jaliPlane = new THREE.Mesh(new THREE.PlaneGeometry(bayW * 0.78, tier.h * 0.68), jaliMat);
      jaliPlane.position.set(0, tier.h * 0.52, bayProj * 0.35 + bayW * 0.51);
      bayGroup.add(jaliPlane);

      // Curved Bangla eave dome crowning hero bays
      if (isHero) {
        const bangla = new THREE.Mesh(
          new THREE.SphereGeometry(bayW * 0.62, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
          tIdx === tiers.length - 1 ? trimMat : pinkMat
        );
        bangla.scale.set(1.1, 0.75, 0.9);
        bangla.position.set(0, tier.h - 0.1, bayProj * 0.32);
        bangla.castShadow = true;
        bayGroup.add(bangla);

        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.85, 6), brassMat);
        finial.position.set(0, tier.h + bayW * 0.48, bayProj * 0.32);
        bayGroup.add(finial);
      }

      // White balcony bracket base
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(bayW * 1.15, 0.28, bayProj * 1.1), trimMat);
      bracket.position.set(0, 0.12, bayProj * 0.35);
      bayGroup.add(bracket);

      group.add(bayGroup);
    }

    // Side wing chhatris on stepped shoulders
    if (tIdx >= 1) {
      const shoulderX = tier.w * 0.5 + 1.8;
      [-shoulderX, shoulderX].forEach((sx) => {
        const chhatri = createChhatri(1.25, 3.6, pinkMat, trimMat, trimMat, brassMat);
        chhatri.position.set(sx, curY - 0.1, backD - 2.0);
        group.add(chhatri);
      });
    }

    curY += tier.h + 0.25;
  });

  // Grand crowning central Bangla Pavilion & 3 rooftop Chhatris
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.4, 2.5, 8), pinkMat);
  crown.scale.set(1.85, 1, 0.92);
  crown.position.set(0, curY + 1.1, baseD * 0.5 - 3.0);
  crown.castShadow = true;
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

  // Position right along the left side of the starting straight, angled gracefully so both the title orbit & launch view show the whole palace!
  const startSp = track.getSampleAtT(0.02);
  const place = startSp.pos.clone().addScaledVector(startSp.right, -(ROAD_HALF_WIDTH + CURB_WIDTH + 10.2));
  group.position.set(place.x, place.y, place.z - 8);
  group.rotation.y = Math.PI / 2; // Front ornate façade faces straight across the starting grid road!
  return group;
}

// 2. Old City Pink City Bazaar (continuous varied haveli colonnades, festoons, streetlamps, auto-rickshaws)
function buildPinkCityBazaar(track, textures, scene) {
  const bazaarGroup = new THREE.Group();
  const pinkMat = new THREE.MeshStandardMaterial({ map: textures.pinkStone, roughness: 0.84 });
  const deepMat = new THREE.MeshStandardMaterial({ map: textures.deepTerracotta, roughness: 0.85 });
  const salmonMat = new THREE.MeshStandardMaterial({ map: textures.pinkStonePlain, color: 0xe3937e, roughness: 0.86 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf6ece0, roughness: 0.72 });
  const shopMat = new THREE.MeshStandardMaterial({ map: textures.bazaarShop, roughness: 0.84 });
  const jaliMat = new THREE.MeshStandardMaterial({ map: textures.jali, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a243, metalness: 0.8, roughness: 0.3 });

  const facades = [pinkMat, deepMat, salmonMat];

  // Place continuous haveli blocks from t=0.00 to t=0.33 (skipping directly over Hawa Mahal footprint on left!)
  for (let i = 0; i < 236; i += 5) {
    const sp = track.samples[i];
    if (!sp) continue;

    for (const side of [-1, 1]) {
      // Leave grand opening for Hawa Mahal on the left at start
      if (side === -1 && sp.t < 0.048) continue;
      // Leave clearance for Jorawar Singh Gate
      if (sp.t > 0.205 && sp.t < 0.238) continue;

      const width = 16.4 + (i % 4) * 1.1;
      const height = 9.0 + ((i * 7 + (side > 0 ? 3 : 0)) % 5) * 1.55;
      const depth = 12.2;
      const offset = side * (ROAD_HALF_WIDTH + CURB_WIDTH + 9.6);
      const pos = sp.pos.clone().addScaledVector(sp.right, offset);

      const haveli = new THREE.Group();
      haveli.position.set(pos.x, pos.y, pos.z);
      haveli.rotation.y = sp.yaw + (side === 1 ? Math.PI / 2 : -Math.PI / 2);

      // Main mass
      const mainMat = facades[(i + (side > 0 ? 1 : 0)) % facades.length];
      const box = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mainMat);
      box.position.y = height * 0.5;
      box.castShadow = i % 15 === 0;
      box.receiveShadow = true;
      haveli.add(box);

      // Ground floor colonnade shopfront facing road (+Z local)
      const shopPlane = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.5, 4.3), shopMat);
      shopPlane.position.set(0, 2.2, depth * 0.5 + 0.06);
      haveli.add(shopPlane);

      // Wrap-around white cornice belt separating ground arcade & upper stories
      const midTrim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.32, depth + 0.5), trimMat);
      midTrim.position.y = 4.65;
      haveli.add(midTrim);

      // Sloped sandstone chhajja overhang
      const chhajja = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.3, 1.5), trimMat);
      chhajja.position.set(0, 4.6, depth * 0.5 + 0.55);
      chhajja.rotation.x = 0.22;
      haveli.add(chhajja);

      // Upper story Jali windows (front + side flanks so no blank brick walls show!)
      const winCols = Math.max(3, Math.floor(width / 4.0));
      for (let w = 0; w < winCols; w++) {
        const wx = (w - (winCols - 1) * 0.5) * 3.7;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.4), jaliMat);
        win.position.set(wx, 6.75, depth * 0.5 + 0.07);
        haveli.add(win);
      }

      // Side-wall Jali windows facing oncoming/departing traffic
      [-1, 1].forEach((endDir) => {
        for (const sz of [-2.4, 2.4]) {
          const sWin = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.3), jaliMat);
          sWin.position.set(endDir * (width * 0.5 + 0.07), 6.75, sz);
          sWin.rotation.y = endDir * Math.PI * 0.5;
          haveli.add(sWin);
        }
      });

      // White roof cornice
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.48, depth + 0.6), trimMat);
      cornice.position.y = height + 0.16;
      haveli.add(cornice);

      // Rooftop kangura parapet or corner chhatri on select havelis
      if (i % 20 === 0) {
        const ch = createChhatri(1.25, 3.4, mainMat, trimMat, trimMat, brassMat);
        ch.position.set(width * 0.28, height + 0.35, depth * 0.25);
        haveli.add(ch);
      } else {
        for (let k = -2; k <= 2; k++) {
          const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 0.45), trimMat);
          merlon.position.set(k * (width * 0.2), height + 0.65, depth * 0.5 - 0.25);
          haveli.add(merlon);
        }
      }

      bazaarGroup.add(haveli);
    }

    // Second-row background Pink City skyline blocks so empty flat tan ground never shows!
    if (i % 10 === 0 && i < 210) {
      for (const side of [-1, 1]) {
        const bgOff = side * (ROAD_HALF_WIDTH + CURB_WIDTH + 28 + (i % 3) * 6);
        const bp = sp.pos.clone().addScaledVector(sp.right, bgOff);
        const bh = 11 + ((i * 3 + (side > 0 ? 5 : 2)) % 6) * 2.2;
        const bw = 26 + (i % 3) * 5;
        const bd = 18;
        const bgBlock = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          facades[(i + 2 + (side > 0 ? 0 : 1)) % facades.length]
        );
        bgBlock.position.set(bp.x, bp.y + bh * 0.5, bp.z);
        bgBlock.rotation.y = sp.yaw;
        bgBlock.receiveShadow = true;
        bazaarGroup.add(bgBlock);

        const bgCornice = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.8, 0.55, bd + 0.8), trimMat);
        bgCornice.position.set(bp.x, bp.y + bh + 0.2, bp.z);
        bgCornice.rotation.y = sp.yaw;
        bazaarGroup.add(bgCornice);
      }
    }

    // Marigold / Saffron festive string pennants crossing overhead every 36 samples
    if (i > 15 && i < 140 && i % 36 === 0) {
      const span = (ROAD_HALF_WIDTH + CURB_WIDTH + 3.4) * 2;
      const festoon = new THREE.Group();
      festoon.position.set(sp.pos.x, sp.pos.y + 9.2, sp.pos.z);
      festoon.rotation.y = sp.yaw;
      const flagColors = [0xf59e0b, 0xd9463e, 0xfde047, 0x16a34a];
      for (let f = -6; f <= 6; f++) {
        const fx = (f / 6) * (span * 0.46);
        const sag = Math.cos((f / 6) * Math.PI * 0.5) * -1.1;
        const flag = new THREE.Mesh(
          new THREE.ConeGeometry(0.42, 0.95, 3),
          new THREE.MeshStandardMaterial({ color: flagColors[Math.abs(f) % flagColors.length], roughness: 0.7 })
        );
        flag.rotation.x = Math.PI;
        flag.position.set(fx, sag, 0);
        festoon.add(flag);
      }
      bazaarGroup.add(festoon);
    }

    // Parked authentic Jaipur Auto-Rickshaw safely on the outer sidewalk
    if (i > 22 && i < 150 && i % 42 === 10) {
      const side = (i % 84 === 10) ? 1 : -1;
      const rick = createAutoRickshaw();
      const rp = sp.pos.clone().addScaledVector(sp.right, side * (ROAD_HALF_WIDTH + CURB_WIDTH + 1.85));
      rick.position.set(rp.x, rp.y + 0.16, rp.z);
      rick.rotation.y = sp.yaw + (Math.random() - 0.5) * 0.16;
      bazaarGroup.add(rick);
    }
  }

  // Ornate Heritage Streetlamps lining the entire Old City & Jal Mahal causeway
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: 0x26211e, metalness: 0.7, roughness: 0.4 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });
  for (let i = 6; i < 440; i += 20) {
    const sp = track.samples[i];
    if (!sp) continue;
    for (const side of [-1, 1]) {
      const lp = sp.pos.clone().addScaledVector(sp.right, side * (ROAD_HALF_WIDTH + CURB_WIDTH + 0.75));
      const lamp = new THREE.Group();
      lamp.position.set(lp.x, lp.y + 0.15, lp.z);
      lamp.rotation.y = sp.yaw;

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 5.4, 6), lampPoleMat);
      pole.position.y = 2.7;
      lamp.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 0.08), lampPoleMat);
      arm.position.set(-side * 0.42, 5.3, 0);
      lamp.add(arm);

      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), lampGlowMat);
      globe.position.set(-side * 0.85, 5.08, 0);
      lamp.add(globe);
      bazaarGroup.add(lamp);
    }
  }

  scene.add(bazaarGroup);
}

// 3. Monumental Jorawar Singh Gate spanning cleanly across the road
function buildJorawarSinghGate(track, textures) {
  const sp = track.getSampleAtT(0.22);
  const g = new THREE.Group();
  g.position.set(sp.pos.x, sp.pos.y, sp.pos.z);
  g.rotation.y = sp.yaw;

  const stoneMat = new THREE.MeshStandardMaterial({ map: textures.pinkStone, roughness: 0.82 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf6ece0, roughness: 0.72 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0xf4e8d8, roughness: 0.6 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xdca94a, metalness: 0.82, roughness: 0.25 });

  // Massive flanking bastion towers outside road guardrails
  [-11.6, 11.6].forEach((tx) => {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.85, 16.5, 10), stoneMat);
    tower.position.set(tx, 8.25, 0);
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    const band = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 0.7, 10), trimMat);
    band.position.set(tx, 16.3, 0);
    g.add(band);

    const chhatri = createChhatri(2.35, 6.2, stoneMat, trimMat, domeMat, brassMat);
    chhatri.position.set(tx, 16.6, 0);
    g.add(chhatri);
  });

  // Tall arched gateway bridge spanning above the full 15m road (clearance ~ 10.6m)
  const archShape = new THREE.Shape();
  archShape.moveTo(-11.5, 0);
  archShape.lineTo(-11.5, 15.6);
  archShape.lineTo(11.5, 15.6);
  archShape.lineTo(11.5, 0);
  archShape.lineTo(8.5, 0);
  archShape.lineTo(8.5, 7.6);
  archShape.quadraticCurveTo(8.1, 11.2, 0, 12.6);
  archShape.quadraticCurveTo(-8.1, 11.2, -8.5, 7.6);
  archShape.lineTo(-8.5, 0);
  archShape.closePath();

  const gateGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 6.4,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.16,
    bevelSegments: 2,
  });
  gateGeo.translate(0, 0, -3.2);
  const gateMesh = new THREE.Mesh(gateGeo, stoneMat);
  gateMesh.castShadow = true;
  gateMesh.receiveShadow = true;
  g.add(gateMesh);

  // Decorative white parapet crest & central chhatri
  const crest = new THREE.Mesh(new THREE.BoxGeometry(20.5, 0.65, 6.8), trimMat);
  crest.position.set(0, 15.9, 0);
  g.add(crest);

  [-3.8, 0, 3.8].forEach((cx, idx) => {
    const c = createChhatri(idx === 1 ? 1.85 : 1.25, idx === 1 ? 5.2 : 3.8, stoneMat, trimMat, domeMat, brassMat);
    c.position.set(cx, 16.2, 0);
    g.add(c);
  });

  // Gate Banner
  const bannerTex = textures.makeBanner('JORAWAR SINGH GATE', 'OLD CITY EXIT', '#8a3529', '#f5ca74');
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(11.8, 2.3),
    new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide })
  );
  banner.position.set(0, 13.8, -3.45);
  banner.rotation.y = Math.PI;
  g.add(banner);

  return g;
}

// 4. Man Sagar Lake & Floating Jal Mahal Palace
function buildJalMahalAndLake(track, textures, skyPresetColor = 0x1e5c63) {
  const group = new THREE.Group();
  const midSp = track.getSampleAtT(0.50);

  // Expansive Man Sagar Lake centered off to the right of the causeway
  const lakeCenter = midSp.pos.clone().addScaledVector(midSp.right, 165);
  const waterGeo = new THREE.PlaneGeometry(440, 560, 48, 48);
  const waterUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(skyPresetColor) },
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

        // Sparkling sun reflection path on lake water
        vec3 r = reflect(-normalize(uSunDir), n);
        float spec = pow(max(dot(v, r), 0.0), 64.0) * 1.45;
        col += vec3(1.0, 0.86, 0.62) * spec;

        gl_FragColor = vec4(col, 0.94);
      }
    `,
    transparent: true,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(lakeCenter.x, WATER_Y, lakeCenter.z);
  group.add(waterMesh);

  // Floating Jal Mahal Palace!
  const palace = new THREE.Group();
  const palacePos = midSp.pos.clone().addScaledVector(midSp.right, 92);
  palace.position.set(palacePos.x, WATER_Y - 0.6, palacePos.z);
  palace.rotation.y = midSp.yaw + Math.PI * 0.5;

  const ochreMat = new THREE.MeshStandardMaterial({ map: textures.amerStone, roughness: 0.78 });
  const redTrimMat = new THREE.MeshStandardMaterial({ map: textures.pinkStone, roughness: 0.8 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf4e8d6, roughness: 0.68 });
  const jaliMat = new THREE.MeshStandardMaterial({ map: textures.jali, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xdca94a, metalness: 0.82, roughness: 0.25 });

  // Main floating rectangular sandstone block
  const baseW = 34;
  const baseD = 34;
  const baseH = 9.5;
  const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(baseW, baseH, baseD), ochreMat);
  baseBlock.position.y = baseH * 0.5;
  baseBlock.castShadow = true;
  baseBlock.receiveShadow = true;
  palace.add(baseBlock);

  // Recessed dark water-level arch windows around all 4 sides
  for (let side = 0; side < 4; side++) {
    const face = new THREE.Group();
    face.rotation.y = (side * Math.PI) / 2;
    for (let k = -2; k <= 2; k++) {
      const arch = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 4.4), jaliMat);
      arch.position.set(k * 5.8, 4.8, baseD * 0.5 + 0.08);
      face.add(arch);
    }
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(baseW + 1.6, 0.7, 1.4), creamMat);
    cornice.position.set(0, baseH + 0.2, baseD * 0.5 + 0.2);
    face.add(cornice);
    palace.add(face);
  }

  // Rooftop Chameli Bagh greenery terrace
  const garden = new THREE.Mesh(
    new THREE.BoxGeometry(baseW - 2.4, 0.4, baseD - 2.4),
    new THREE.MeshStandardMaterial({ color: 0x3b6335, roughness: 0.95 })
  );
  garden.position.y = baseH + 0.25;
  palace.add(garden);

  // 4 Iconic Corner Octagonal Chhatri Towers
  const off = baseW * 0.42;
  [[-off, -off], [off, -off], [-off, off], [off, off]].forEach(([cx, cz]) => {
    const tower = createChhatri(4.2, 10.5, ochreMat, creamMat, creamMat, brassMat);
    tower.position.set(cx, baseH + 0.2, cz);
    palace.add(tower);
  });

  // Central Rectangular Baradari Pavilion with curved Bangla Roof
  const pavBase = new THREE.Mesh(new THREE.BoxGeometry(14, 5.2, 9.5), redTrimMat);
  pavBase.position.set(0, baseH + 2.8, 0);
  pavBase.castShadow = true;
  palace.add(pavBase);

  const pavRoof = new THREE.Mesh(
    new THREE.SphereGeometry(6.8, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    creamMat
  );
  pavRoof.scale.set(1.25, 0.48, 0.85);
  pavRoof.position.set(0, baseH + 5.2, 0);
  palace.add(pavRoof);

  [-2.8, 2.8].forEach((fx) => {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.0, 6), brassMat);
    fin.position.set(fx, baseH + 9.0, 0);
    palace.add(fin);
  });

  group.add(palace);
  return { group, waterUniforms };
}

// 5. Continuous Sculpted Aravalli Mountains + Great Wall + Desert Flora
function buildAravalliTerrainAndWall(track, textures, scene) {
  const b = track.bounds;
  const cx = (b.minX + b.maxX) * 0.5 + 80;
  const cz = (b.minZ + b.maxZ) * 0.5;
  const sizeX = 1600;
  const sizeZ = 3100;
  const segX = 96;
  const segZ = 140;

  const geo = new THREE.PlaneGeometry(sizeX, sizeZ, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(cx, 0, cz);

  const posAttr = geo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);

  const midLakeSp = track.getSampleAtT(0.50);
  const lakeCenter = midLakeSp.pos.clone().addScaledVector(midLakeSp.right, 165);

  const cSand = new THREE.Color(0xcfa782);
  const cGrass = new THREE.Color(0x8c7f52);
  const cRock = new THREE.Color(0xa67452);
  const cPeak = new THREE.Color(0x7c543e);
  const cTemp = new THREE.Color();

  // Sample downsampled track lookup for fast distance carving
  const trackPts = [];
  for (let i = 0; i < track.samples.length; i += 4) trackPts.push(track.samples[i].pos);

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);

    // Closest track point distance + elevation
    let bestD2 = Infinity;
    let roadY = 0;
    for (let j = 0; j < trackPts.length; j++) {
      const tp = trackPts[j];
      const dx = x - tp.x;
      const dz = z - tp.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        roadY = tp.y;
      }
    }
    const dist = Math.sqrt(bestD2);

    // Sculpt majestic Aravalli hills framing the northern half (z < -620) & behind lake
    const ridgeFactor = THREE.MathUtils.smoothstep(dist, 24, 185);
    const northWeight = THREE.MathUtils.smoothstep(-z, 480, 1550);
    const noise =
      Math.sin(x * 0.0085 + z * 0.005) * 0.5 +
      Math.cos(x * 0.017 - z * 0.012) * 0.35 +
      Math.sin(z * 0.026 + x * 0.013) * 0.2;

    let h = -0.35; // Flat city desert floor below road
    h += ridgeFactor * (northWeight * 98 + 18) * Math.max(0.1, 0.65 + noise * 0.55);

    // Extra towering ridge right behind Amer Fort (z < -2180)
    if (z < -2050) {
      h += THREE.MathUtils.smoothstep(-z, 2050, 2480) * 58 * ridgeFactor;
    }

    // Carve Man Sagar Lake basin cleanly under water
    const lx = (x - lakeCenter.x) / 185;
    const lz = (z - lakeCenter.z) / 255;
    const lDist = Math.sqrt(lx * lx + lz * lz);
    if (lDist < 1.12) {
      const dip = 1.0 - THREE.MathUtils.smoothstep(lDist, 0.65, 1.12);
      h = THREE.MathUtils.lerp(h, WATER_Y - 5.5, dip);
    }

    // Blend cleanly below road surface near the corridor so terrain never pokes through asphalt!
    if (dist < 42) {
      const blend = THREE.MathUtils.smoothstep(dist, 16, 42);
      h = THREE.MathUtils.lerp(roadY - 0.55, Math.max(h, roadY - 0.55), blend);
    }
    if (dist < 18) {
      h = roadY - 0.55;
    }

    posAttr.setY(i, h);

    // Strata vertex color
    if (h < 2) {
      cTemp.copy(cSand);
    } else if (h < 28) {
      cTemp.copy(cSand).lerp(cGrass, (h - 2) / 26);
    } else if (h < 68) {
      cTemp.copy(cGrass).lerp(cRock, (h - 28) / 40);
    } else {
      cTemp.copy(cRock).lerp(cPeak, Math.min(1, (h - 68) / 45));
    }
    colors[i * 3] = cTemp.r;
    colors[i * 3 + 1] = cTemp.g;
    colors[i * 3 + 2] = cTemp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0.01,
  });
  const terrainMesh = new THREE.Mesh(geo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);

  // Iconic Amer–Jaigarh Fortification Wall snaking along the western ridge crest!
  const wallMat = new THREE.MeshStandardMaterial({ map: textures.amerStonePlain, color: 0xb99166, roughness: 0.9 });
  const wallPts = [
    new THREE.Vector3(-42, 48, -1380),
    new THREE.Vector3(-68, 66, -1560),
    new THREE.Vector3(-28, 72, -1760),
    new THREE.Vector3(18,  68, -1960),
    new THREE.Vector3(64,  62, -2140),
  ];
  for (let i = 0; i < wallPts.length - 1; i++) {
    const a = wallPts[i];
    const bb = wallPts[i + 1];
    const len = a.distanceTo(bb);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(5.5, 16, len), wallMat);
    seg.position.lerpVectors(a, bb, 0.5);
    seg.lookAt(bb);
    scene.add(seg);

    // Watchtower bastion
    const bastion = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 6.2, 22, 8), wallMat);
    bastion.position.copy(a);
    scene.add(bastion);
  }

  // Scattered Khejri trees, date palms, and bougainvillea shrubs along roadside & lake!
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e2a, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b6936, roughness: 0.88 });
  const palmMat = new THREE.MeshStandardMaterial({ color: 0x457038, roughness: 0.82 });
  const bougMat = new THREE.MeshStandardMaterial({ color: 0xb82e68, roughness: 0.82 });

  const treeGroup = new THREE.Group();
  for (let i = 200; i < track.samples.length - 18; i += 14) {
    const sp = track.samples[i];
    for (const side of [-1, 1]) {
      // Avoid trees sticking out of the lake on the right side near Jal Mahal
      if (side === 1 && sp.t > 0.37 && sp.t < 0.61) continue;
      if (Math.random() > 0.68) continue;

      const lat = side * (ROAD_HALF_WIDTH + CURB_WIDTH + 6.5 + Math.random() * 14);
      const p = sp.pos.clone().addScaledVector(sp.right, lat);

      if (sp.t > 0.34 && sp.t < 0.64 && side === -1) {
        // Date Palm near Man Sagar Lake promenade
        const palm = new THREE.Group();
        palm.position.set(p.x, p.y - 0.5, p.z);
        const h = 7 + Math.random() * 3.5;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, h, 6), trunkMat);
        trunk.position.y = h * 0.5;
        trunk.rotation.z = (Math.random() - 0.5) * 0.14;
        palm.add(trunk);
        for (let f = 0; f < 6; f++) {
          const ang = (f / 6) * Math.PI * 2;
          const frond = new THREE.Mesh(new THREE.ConeGeometry(0.75, 4.2, 4), palmMat);
          frond.position.set(Math.cos(ang) * 1.4, h - 0.3, Math.sin(ang) * 1.4);
          frond.rotation.z = -Math.cos(ang) * 1.15;
          frond.rotation.x = Math.sin(ang) * 1.15;
          palm.add(frond);
        }
        treeGroup.add(palm);
      } else {
        // Khejri / Neem Tree
        const tree = new THREE.Group();
        tree.position.set(p.x, p.y - 0.6, p.z);
        const h = 4.5 + Math.random() * 2.8;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, h, 6), trunkMat);
        trunk.position.y = h * 0.5;
        tree.add(trunk);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6 + Math.random() * 1.2, 0), leafMat);
        crown.scale.set(1.15, 0.78, 1.15);
        crown.position.y = h + 0.8;
        crown.castShadow = true;
        tree.add(crown);
        treeGroup.add(tree);
      }

      // Bougainvillea flowering shrub accents close to curb
      if (Math.random() > 0.55) {
        const bp = sp.pos.clone().addScaledVector(sp.right, side * (ROAD_HALF_WIDTH + CURB_WIDTH + 3.2));
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 0), bougMat);
        bush.position.set(bp.x, bp.y + 0.55, bp.z);
        bush.scale.set(1.3, 0.75, 1.1);
        treeGroup.add(bush);
      }
    }
  }
  scene.add(treeGroup);
}

// 6. Grand Finish Landmark: Amer Fort (Suraj Pol Rampart + Tiered Honey-Yellow Citadel + Ganesh Pol + Flags!)
function buildAmerFort(track, textures) {
  const sp = track.getSampleAtT(track.finishT);
  const g = new THREE.Group();
  g.position.set(sp.pos.x, sp.pos.y, sp.pos.z);
  g.rotation.y = sp.yaw;

  const amerMat = new THREE.MeshStandardMaterial({ map: textures.amerStone, roughness: 0.8 });
  const amerPlain = new THREE.MeshStandardMaterial({ map: textures.amerStonePlain, roughness: 0.84 });
  const pinkAccent = new THREE.MeshStandardMaterial({ map: textures.pinkStone, roughness: 0.78 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf7ebd9, roughness: 0.68 });
  const jaliMat = new THREE.MeshStandardMaterial({ map: textures.jali, roughness: 0.78 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xe2b14d, metalness: 0.85, roughness: 0.24 });
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xb92228, side: THREE.DoubleSide, roughness: 0.65 });

  // Suraj Pol Grand Finish Arch spanning right across the checkered line (z = 0 local)
  const archShape = new THREE.Shape();
  archShape.moveTo(-14, 0);
  archShape.lineTo(-14, 17);
  archShape.lineTo(14, 17);
  archShape.lineTo(14, 0);
  archShape.lineTo(8.8, 0);
  archShape.lineTo(8.8, 8.2);
  archShape.quadraticCurveTo(8.0, 12.6, 0, 14.0);
  archShape.quadraticCurveTo(-8.0, 12.6, -8.8, 8.2);
  archShape.lineTo(-8.8, 0);
  archShape.closePath();

  const surajGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 6.5,
    bevelEnabled: true,
    bevelThickness: 0.25,
    bevelSize: 0.2,
    bevelSegments: 2,
  });
  surajGeo.translate(0, 0, -3.25);
  const surajPol = new THREE.Mesh(surajGeo, amerMat);
  surajPol.castShadow = true;
  surajPol.receiveShadow = true;
  g.add(surajPol);

  // Flanking corner rampart bastions with golden domes
  [-14.5, 14.5].forEach((bx) => {
    const bastion = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 5.2, 20, 10), amerPlain);
    bastion.position.set(bx, 10, 0);
    bastion.castShadow = true;
    g.add(bastion);

    const dome = createChhatri(3.2, 8.2, amerMat, creamMat, creamMat, brassMat);
    dome.position.set(bx, 20, 0);
    g.add(dome);
  });

  // Grand Finish Banner on Suraj Pol facing incoming racers (-Z direction in local coords!)
  const finishBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(14.0, 2.7),
    new THREE.MeshBasicMaterial({
      map: textures.makeBanner('AMER FORT', 'FINISH • SURAJ POL', '#75411c', '#f5ca74'),
      side: THREE.DoubleSide,
    })
  );
  finishBanner.position.set(0, 15.2, -3.6);
  g.add(finishBanner);

  // Towering Tiered Amer Palace Citadel rising majestically right behind the courtyard (+Z local = ahead!)
  const citadelZ = 48;

  // Lower battered rampart wall (Jaleb Chowk foundation)
  const lowerWall = new THREE.Mesh(new THREE.BoxGeometry(92, 18, 22), amerPlain);
  lowerWall.position.set(0, 9, citadelZ);
  lowerWall.castShadow = true;
  lowerWall.receiveShadow = true;
  g.add(lowerWall);

  // Mid Terrace: Diwan-e-Aam colonnade & Ganesh Pol inspired painted centerpiece
  const midPalace = new THREE.Mesh(new THREE.BoxGeometry(74, 15, 18), amerMat);
  midPalace.position.set(0, 25.5, citadelZ + 6);
  midPalace.castShadow = true;
  g.add(midPalace);

  // Central Ganesh Pol ornate salmon-pink portal
  const ganeshPol = new THREE.Mesh(new THREE.BoxGeometry(16, 17, 19.2), pinkAccent);
  ganeshPol.position.set(0, 26.5, citadelZ + 6);
  g.add(ganeshPol);

  for (let i = -5; i <= 5; i++) {
    if (i === 0) continue;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 5.2), jaliMat);
    win.position.set(i * 6.2, 24.5, citadelZ - 3.1);
    win.rotation.y = Math.PI;
    g.add(win);
  }

  // Upper Sheesh Mahal Royal Pavilion Tier
  const upperTier = new THREE.Mesh(new THREE.BoxGeometry(46, 12, 14), creamMat);
  upperTier.position.set(0, 39, citadelZ + 10);
  upperTier.castShadow = true;
  g.add(upperTier);

  // Golden Chhatri cluster crowning Amer Fort skyline
  [-32, -16, 0, 16, 32].forEach((cx, idx) => {
    const isCenter = idx === 2;
    const ch = createChhatri(
      isCenter ? 4.4 : 3.0,
      isCenter ? 11.5 : 8.2,
      amerMat,
      creamMat,
      creamMat,
      brassMat
    );
    ch.position.set(cx, isCenter ? 45 : (Math.abs(idx - 2) === 1 ? 33 : 18), isCenter ? citadelZ + 10 : citadelZ + 2);
    g.add(ch);
  });

  // Fluttering Royal Rajput crimson flags
  const flagMeshes = [];
  [-14.5, 0, 14.5].forEach((fx, idx) => {
    const poleY = idx === 1 ? 56 : 29;
    const poleZ = idx === 1 ? citadelZ + 10 : 0;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 10, 6), brassMat);
    pole.position.set(fx, poleY + 4, poleZ);
    g.add(pole);

    const flag = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 2.4, 6, 1), flagMat);
    flag.position.set(fx + 2.75, poleY + 7.2, poleZ);
    g.add(flag);
    flagMeshes.push(flag);
  });

  return { group: g, flagMeshes };
}

// 7. Overhead Start Line Gantry & Sector Checkpoint Arches
function buildRaceGantries(track, textures, scene) {
  const startSp = track.getSampleAtT(track.startT);
  const startGantry = new THREE.Group();
  startGantry.position.set(startSp.pos.x, startSp.pos.y, startSp.pos.z);
  startGantry.rotation.y = startSp.yaw;

  const trussMat = new THREE.MeshStandardMaterial({ color: 0x261d1b, metalness: 0.72, roughness: 0.36 });
  [-ROAD_HALF_WIDTH - 1.1, ROAD_HALF_WIDTH + 1.1].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 9.2, 0.75), trussMat);
    pillar.position.set(px, 4.6, 0);
    pillar.castShadow = true;
    startGantry.add(pillar);
  });

  const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 3.0, 0.8, 0.9), trussMat);
  beam.position.set(0, 8.8, 0);
  startGantry.add(beam);

  const startBanner = new THREE.Mesh(
    new THREE.PlaneGeometry(14.6, 2.2),
    new THREE.MeshBasicMaterial({
      map: textures.makeBanner('HAWA MAHAL', 'START GRID • JAIPUR GP', '#9c362c', '#f5ca74'),
      side: THREE.DoubleSide,
    })
  );
  startBanner.position.set(0, 9.8, -0.46);
  startBanner.rotation.y = Math.PI;
  startGantry.add(startBanner);

  // Physical 3D Start Lights mounted under the gantry
  const lightPods = [];
  [-2.2, 0, 2.2].forEach((lx) => {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x2a1414,
      emissive: 0xff2a20,
      emissiveIntensity: 0,
      roughness: 0.2,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 12), mat);
    bulb.position.set(lx, 8.2, -0.45);
    startGantry.add(bulb);
    lightPods.push(mat);
  });

  scene.add(startGantry);

  // Sector banners at Jal Mahal and Aravalli Climb
  SECTORS.forEach((sec) => {
    if (!sec.banner || sec.name === 'JORAWAR SINGH GATE') return;
    const sp = track.getSampleAtT(sec.t);
    const arch = new THREE.Group();
    arch.position.set(sp.pos.x, sp.pos.y, sp.pos.z);
    arch.rotation.y = sp.yaw;

    [-ROAD_HALF_WIDTH - 1.2, ROAD_HALF_WIDTH + 1.2].forEach((px) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 8.6, 0.6), trussMat);
      p.position.set(px, 4.3, 0);
      arch.add(p);
    });
    const b = new THREE.Mesh(
      new THREE.PlaneGeometry(14.8, 2.1),
      new THREE.MeshBasicMaterial({
        map: textures.makeBanner(sec.name, sec.sub, sec.bg, '#f5ca74'),
        side: THREE.DoubleSide,
      })
    );
    b.position.set(0, 8.8, 0);
    b.rotation.y = Math.PI;
    arch.add(b);
    scene.add(arch);
  });

  return { startGantry, lightPods };
}

export function buildJaipurWorld(scene, track, textures) {
  const hawaMahal = buildHawaMahal(track, textures);
  scene.add(hawaMahal);

  buildPinkCityBazaar(track, textures, scene);

  const jorawarGate = buildJorawarSinghGate(track, textures);
  scene.add(jorawarGate);

  const { group: lakeGroup, waterUniforms } = buildJalMahalAndLake(track, textures);
  scene.add(lakeGroup);

  buildAravalliTerrainAndWall(track, textures, scene);

  const { group: amerFort, flagMeshes } = buildAmerFort(track, textures);
  scene.add(amerFort);

  const { lightPods } = buildRaceGantries(track, textures, scene);

  function updateWorld(time, sunDir, waterTint) {
    waterUniforms.uTime.value = time;
    if (sunDir) waterUniforms.uSunDir.value.copy(sunDir);
    if (waterTint !== undefined) waterUniforms.uColor.value.setHex(waterTint);

    // Subtle Rajasthani breeze on Amer Fort flags
    flagMeshes.forEach((f, idx) => {
      f.rotation.y = Math.sin(time * 3.1 + idx * 1.4) * 0.16;
    });
  }

  return { updateWorld, lightPods };
}
