import * as THREE from 'three';

export const LIVERIES = [
  {
    id: 'saffron',
    name: 'Saffron GT',
    body: 0xe66f24,
    accent: 0x1b1a1e,
    caliper: 0xffd166,
    swatch: '#e66f24',
  },
  {
    id: 'crimson',
    name: 'Maharaja Crimson',
    body: 0xa81d26,
    accent: 0x18161a,
    caliper: 0xf5ca74,
    swatch: '#a81d26',
  },
  {
    id: 'teal',
    name: 'Peacock Teal',
    body: 0x187e85,
    accent: 0x16191e,
    caliper: 0xff8c42,
    swatch: '#187e85',
  },
  {
    id: 'ivory',
    name: 'Ivory Marble',
    body: 0xf0e9de,
    accent: 0xb68646,
    caliper: 0xd9382c,
    swatch: '#e8dfd1',
  },
];

// Builds a realistic multi-part GT supercar mesh facing +Z locally
export function createSupercar(livery, textures) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group(); // Suspends / pitches / rolls independently of wheels!
  root.add(bodyGroup);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: livery.body,
    metalness: 0.62,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    reflectivity: 0.9,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x1b1c20,
    metalness: 0.35,
    roughness: 0.42,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: livery.accent,
    metalness: 0.48,
    roughness: 0.35,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1a24,
    metalness: 0.2,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.78,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe0e5,
    metalness: 0.92,
    roughness: 0.14,
  });

  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xb81d18,
    emissive: 0xff2218,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff5dc,
    emissiveIntensity: 1.8,
    roughness: 0.1,
  });

  // 1. Extruded Side-Profile Main Chassis (authentic low-slung mid-engine GT wedge!)
  const sideShape = new THREE.Shape();
  // Coordinates: x = length (-2.28 rear to +2.32 front), y = height from ground
  sideShape.moveTo(-2.22, 0.34);
  sideShape.lineTo(2.05, 0.26);
  sideShape.quadraticCurveTo(2.34, 0.30, 2.34, 0.46);   // Front nose splitter tip
  sideShape.quadraticCurveTo(2.26, 0.64, 1.82, 0.74);   // Sculpted hood drop
  sideShape.lineTo(1.12, 0.88);                          // Base of windshield
  sideShape.quadraticCurveTo(0.45, 0.96, -0.35, 0.95);  // Upper beltline
  sideShape.lineTo(-1.35, 0.96);                         // Rear engine deck haunch
  sideShape.quadraticCurveTo(-1.98, 0.94, -2.26, 0.82); // Ducktail lip
  sideShape.lineTo(-2.30, 0.46);
  sideShape.closePath();

  const chassisGeo = new THREE.ExtrudeGeometry(sideShape, {
    depth: 1.76,
    bevelEnabled: true,
    bevelThickness: 0.11,
    bevelSize: 0.06,
    bevelSegments: 3,
    curveSegments: 14,
  });
  // Rotate so side profile (+X) becomes forward (+Z), centered on X=0
  chassisGeo.translate(0, 0, -0.88);
  chassisGeo.rotateY(-Math.PI / 2);

  const chassisMesh = new THREE.Mesh(chassisGeo, paintMat);
  chassisMesh.castShadow = true;
  chassisMesh.receiveShadow = true;
  bodyGroup.add(chassisMesh);

  // 2. Sculpted Greenhouse / Tinted Cockpit Canopy
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.05, 0.88);
  cabinShape.lineTo(1.10, 0.84);
  cabinShape.quadraticCurveTo(0.62, 1.24, 0.15, 1.28);  // Fastback windshield rake
  cabinShape.lineTo(-0.42, 1.27);                        // Roof crest
  cabinShape.quadraticCurveTo(-0.98, 1.15, -1.32, 0.92); // Rear louvered slope
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 1.22,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 12,
  });
  cabinGeo.translate(0, 0, -0.61);
  cabinGeo.rotateY(-Math.PI / 2);
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
  cabinMesh.castShadow = true;
  bodyGroup.add(cabinMesh);

  // Painted Roof Panel cap over cockpit
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 0.84), trimMat);
  roofCap.position.set(0, 1.31, -0.18);
  bodyGroup.add(roofCap);

  // Interior bucket seat headrests silhouette (visible through tinted glass)
  [-0.3, 0.3].forEach((sx) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.2), carbonMat);
    seat.position.set(sx, 0.95, -0.2);
    seat.rotation.x = -0.2;
    bodyGroup.add(seat);
  });

  // 3. Flared Wheel Arch Haunches (4 corners)
  const archPositions = [
    { x: -0.92, z: 1.38, r: 0.44 },
    { x: 0.92,  z: 1.38, r: 0.44 },
    { x: -0.95, z: -1.38, r: 0.47 },
    { x: 0.95,  z: -1.38, r: 0.47 },
  ];
  archPositions.forEach((ap) => {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(ap.r, 0.085, 8, 18, Math.PI),
      paintMat
    );
    arch.rotation.y = Math.PI / 2;
    arch.position.set(ap.x, 0.37, ap.z);
    arch.castShadow = true;
    bodyGroup.add(arch);

    // Dark recessed wheel well liner
    const well = new THREE.Mesh(
      new THREE.CylinderGeometry(ap.r * 0.94, ap.r * 0.94, 0.36, 16),
      new THREE.MeshBasicMaterial({ color: 0x0b0b0c })
    );
    well.rotation.z = Math.PI / 2;
    well.position.set(ap.x * 0.88, 0.38, ap.z);
    bodyGroup.add(well);
  });

  // 4. Lower Aero Kit: Front Splitter, Side Skirts, Rear Diffuser
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.06, 0.65), carbonMat);
  splitter.position.set(0, 0.22, 2.08);
  splitter.castShadow = true;
  bodyGroup.add(splitter);

  // Side aero skirts + dark air intakes behind doors
  [-0.96, 0.96].forEach((sx) => {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.11, 2.18), carbonMat);
    skirt.position.set(sx, 0.24, -0.02);
    bodyGroup.add(skirt);

    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.68), carbonMat);
    intake.position.set(sx * 0.97, 0.62, -0.62);
    bodyGroup.add(intake);

    // Aero wing mirror
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.08), carbonMat);
    arm.position.set(sx * 0.92, 0.94, 0.72);
    bodyGroup.add(arm);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.24), paintMat);
    mirror.position.set(sx * 1.04, 0.96, 0.68);
    bodyGroup.add(mirror);
  });

  // Hood twin racing stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 1.4), trimMat);
  stripe.position.set(0, 0.78, 1.46);
  stripe.rotation.x = 0.18;
  bodyGroup.add(stripe);

  // Engine cover louver slats
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.03, 0.12), carbonMat);
    slat.position.set(0, 0.99 - i * 0.02, -1.05 - i * 0.2);
    bodyGroup.add(slat);
  }

  // Rear Diffuser + Fins
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.26, 0.32), carbonMat);
  diffuser.position.set(0, 0.34, -2.26);
  bodyGroup.add(diffuser);
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.28), carbonMat);
    fin.position.set(i * 0.22, 0.3, -2.32);
    bodyGroup.add(fin);
  }

  // Quad Chrome Exhaust Tips + Dynamic Nitro Flame Cones
  const nitroFlames = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x3bf0ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  [-0.56, -0.4, 0.4, 0.56].forEach((ex, idx) => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.18, 12), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.42, -2.38);
    bodyGroup.add(pipe);

    if (idx === 0 || idx === 3) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.85, 10), flameMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(ex, 0.42, -2.85);
      cone.visible = false;
      bodyGroup.add(cone);
      nitroFlames.push(cone);
    }
  });

  // 5. Strut-mounted Carbon-Fiber GT Rear Wing
  [-0.52, 0.52].forEach((sx) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.36, 0.24), carbonMat);
    strut.position.set(sx, 1.09, -2.02);
    strut.rotation.x = -0.22;
    bodyGroup.add(strut);
  });
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.06, 0.34), carbonMat);
  wingBlade.position.set(0, 1.26, -2.14);
  wingBlade.rotation.x = 0.14;
  wingBlade.castShadow = true;
  bodyGroup.add(wingBlade);
  [-0.97, 0.97].forEach((ex) => {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.44), paintMat);
    endplate.position.set(ex, 1.24, -2.14);
    bodyGroup.add(endplate);
  });

  // 6. Headlights & Dynamic LED Brake Light Bar
  [-0.68, 0.68].forEach((hx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.09, 0.14), headlightMat);
    hl.position.set(hx, 0.61, 2.15);
    hl.rotation.y = hx > 0 ? -0.22 : 0.22;
    hl.rotation.x = 0.28;
    bodyGroup.add(hl);
  });

  const rearBar = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.075, 0.08), taillightMat);
  rearBar.position.set(0, 0.74, -2.31);
  bodyGroup.add(rearBar);

  // 7. Articulated Realistic Wheels (low-profile tire, 10-spoke alloy rim, brake disc & caliper)
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x18181a,
    bumpMap: textures.tireTread,
    bumpScale: 0.05,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xbfc5cc,
    metalness: 0.88,
    roughness: 0.22,
  });
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x7a7e82,
    metalness: 0.75,
    roughness: 0.38,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: livery.caliper,
    metalness: 0.45,
    roughness: 0.3,
  });

  const wheels = [];
  const wheelCoords = [
    { x: -0.94, y: 0.36, z: 1.38, r: 0.36, w: 0.27, front: true },
    { x: 0.94,  y: 0.36, z: 1.38, r: 0.36, w: 0.27, front: true },
    { x: -0.97, y: 0.38, z: -1.38, r: 0.38, w: 0.33, front: false },
    { x: 0.97,  y: 0.38, z: -1.38, r: 0.38, w: 0.33, front: false },
  ];

  wheelCoords.forEach((wc) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wc.x, wc.y, wc.z);
    root.add(steerPivot);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    // Tire
    const tire = new THREE.Mesh(
      new THREE.CylinderGeometry(wc.r, wc.r, wc.w, 24),
      tireMat
    );
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    spinGroup.add(tire);

    // Rim lip
    const rimOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(wc.r * 0.72, wc.r * 0.72, wc.w + 0.02, 20),
      rimMat
    );
    rimOuter.rotation.z = Math.PI / 2;
    spinGroup.add(rimOuter);

    // Dark recessed barrel behind spokes
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(wc.r * 0.63, wc.r * 0.63, wc.w + 0.028, 18),
      new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.5 })
    );
    barrel.rotation.z = Math.PI / 2;
    spinGroup.add(barrel);

    // Brake disc rotor inside
    const sideSign = Math.sign(wc.x);
    const rotor = new THREE.Mesh(
      new THREE.CylinderGeometry(wc.r * 0.5, wc.r * 0.5, 0.05, 16),
      rotorMat
    );
    rotor.rotation.z = Math.PI / 2;
    rotor.position.x = sideSign * (wc.w * 0.25);
    spinGroup.add(rotor);

    // 5 twin Y-spokes (10 visual spokes)
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.03, wc.r * 1.32, 0.045), rimMat);
      spoke.position.x = sideSign * (wc.w * 0.48);
      spoke.rotation.x = ang;
      spinGroup.add(spoke);
    }

    // Center lock nut
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10),
      caliperMat
    );
    hub.rotation.z = Math.PI / 2;
    hub.position.x = sideSign * (wc.w * 0.48);
    spinGroup.add(hub);

    // Fixed brake caliper (mounted on steerPivot, doesn't spin!)
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.19, 0.14), caliperMat);
    caliper.position.set(sideSign * (wc.w * 0.3), 0.06, wc.front ? -0.15 : 0.15);
    steerPivot.add(caliper);

    wheels.push({ steerPivot, spinGroup, front: wc.front, radius: wc.r });
  });

  // Soft grounded contact shadow blob beneath chassis
  const shadowGeo = new THREE.PlaneGeometry(2.55, 5.2);
  const sc = document.createElement('canvas');
  sc.width = 128; sc.height = 256;
  const sctx = sc.getContext('2d');
  const sg = sctx.createRadialGradient(64, 128, 18, 64, 128, 64);
  sg.addColorStop(0, 'rgba(0,0,0,0.62)');
  sg.addColorStop(0.65, 'rgba(0,0,0,0.28)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 128, 256);
  const shadowMesh = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.04;
  root.add(shadowMesh);

  function setLivery(nextLivery) {
    paintMat.color.setHex(nextLivery.body);
    trimMat.color.setHex(nextLivery.accent);
    caliperMat.color.setHex(nextLivery.caliper);
  }

  function setBrakeLights(active) {
    taillightMat.emissiveIntensity = active ? 3.2 : 0.95;
  }

  function setNitroFlames(active, time = 0) {
    const pulse = 0.85 + Math.sin(time * 42) * 0.28;
    for (const f of nitroFlames) {
      f.visible = active;
      if (active) {
        f.scale.set(0.9 + Math.random() * 0.2, pulse * (1 + Math.random() * 0.35), 0.9 + Math.random() * 0.2);
      }
    }
  }

  return {
    root,
    bodyGroup,
    wheels,
    setLivery,
    setBrakeLights,
    setNitroFlames,
  };
}

// Authentic parked Jaipur green-and-yellow auto-rickshaw prop for bazaar sides!
export function createAutoRickshaw() {
  const g = new THREE.Group();
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x1b6642, roughness: 0.52, metalness: 0.15 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xe6ae29, roughness: 0.48, metalness: 0.12 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x1d1c1c, roughness: 0.85 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.55, 2.3), greenMat);
  base.position.set(0, 0.52, 0);
  base.castShadow = true;
  g.add(base);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.72, 1.55), yellowMat);
  hood.position.set(0, 1.15, -0.3);
  hood.castShadow = true;
  g.add(hood);

  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.58, 10, 1, false, 0, Math.PI), blackMat);
  canopy.rotation.z = Math.PI / 2;
  canopy.rotation.y = Math.PI / 2;
  canopy.position.set(0, 1.5, -0.3);
  g.add(canopy);

  const wind = new THREE.Mesh(
    new THREE.PlaneGeometry(1.06, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x223846, roughness: 0.1, metalness: 0.4 })
  );
  wind.position.set(0, 1.12, 0.84);
  wind.rotation.x = -0.18;
  g.add(wind);

  const wPos = [
    [0, 0.26, 0.92],
    [-0.64, 0.26, -0.72],
    [0.64, 0.26, -0.72],
  ];
  wPos.forEach(([x, y, z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 12), blackMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, y, z);
    g.add(w);
  });

  return g;
}
