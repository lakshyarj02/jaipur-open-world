import * as THREE from 'three';

const GEAR_SPEEDS = [0, 48, 86, 126, 166, 206, 260];

export function computeGearAndRpm(speedKmh) {
  const s = Math.abs(speedKmh);
  let gear = 1;
  for (let g = 1; g <= 6; g++) {
    if (s >= GEAR_SPEEDS[g - 1]) gear = g;
  }
  const low = GEAR_SPEEDS[gear - 1];
  const high = GEAR_SPEEDS[gear];
  const span = Math.max(1, high - low);
  const rpmNorm = Math.min(1, Math.max(0.14, 0.22 + ((s - low) / span) * 0.78));
  return { gear, rpmNorm };
}

export function createPlayerState(spawn, livery) {
  return {
    livery,
    pos: new THREE.Vector3(spawn.x, spawn.y, spawn.z),
    y: spawn.y,
    vx: 0,
    vz: 0,
    heading: spawn.heading,
    steerAngle: 0,
    wheelSpin: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    speedKmh: 0,
    gear: 1,
    rpmNorm: 0.14,
    nitro: 100,
    nitroActive: false,
    drifting: false,
    driftAngle: 0,
    driftPoints: 0,
    totalDriftScore: 0,
    topSpeedKmh: 0,
    surface: 'asphalt',
  };
}

export function stepFreeRoamCar(car, input, worldData, dt, particles, sound) {
  const fwdX = Math.sin(car.heading);
  const fwdZ = Math.cos(car.heading);
  const rightX = Math.cos(car.heading);
  const rightZ = -Math.sin(car.heading);

  const vFwd = car.vx * fwdX + car.vz * fwdZ;
  const vLat = car.vx * rightX + car.vz * rightZ;

  const steerInput = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const speedNorm = Math.min(1, Math.abs(vFwd) / 50);
  const targetSteer = steerInput * THREE.MathUtils.lerp(0.58, 0.34, speedNorm);
  car.steerAngle = THREE.MathUtils.lerp(car.steerAngle, targetSteer, Math.min(1, dt * 10));

  // Nitro boost (charges gently over time, faster while drifting!)
  const canNitro = input.nitro && car.nitro > 4 && input.gas;
  car.nitroActive = canNitro;
  if (canNitro) {
    car.nitro = Math.max(0, car.nitro - dt * 28);
  } else {
    car.nitro = Math.min(100, car.nitro + dt * 5.2);
  }

  // Sample terrain surface & slope under car
  const surface = worldData.getSurfaceType(car.pos.x, car.pos.z);
  car.surface = surface;
  const groundNormal = worldData.getGroundNormal(car.pos.x, car.pos.z);
  const slopeFwd = -(groundNormal.x * fwdX + groundNormal.z * fwdZ);
  const slopeLat = -(groundNormal.x * rightX + groundNormal.z * rightZ);

  const offroad = surface === 'offroad';
  const maxSpeed = canNitro ? (offroad ? 56 : 67.5) : (offroad ? 42 : 55.5);

  let accel = 0;
  if (input.gas) {
    const accelCurve = 1.0 - Math.pow(Math.max(0, vFwd) / maxSpeed, 1.8) * 0.62;
    accel += (canNitro ? 34.5 : (offroad ? 19.5 : 23.0)) * Math.max(0.25, accelCurve);
  }
  if (input.brake) {
    if (vFwd > 1.5) accel -= 34.0;
    else accel -= 15.0;
  }

  // Natural slope gravity pull on Aravalli climbs (Nahargarh / Jaigarh / Amer!)
  accel -= slopeFwd * 9.8 * 0.38;

  const drag = offroad ? 0.56 : 0.24;
  let newVFwd = vFwd + accel * dt;
  newVFwd *= Math.exp(-drag * dt);
  if (!input.gas && !input.brake && Math.abs(newVFwd) < 0.25) newVFwd = 0;
  newVFwd = Math.max(-16, Math.min(maxSpeed, newVFwd));

  const isDrifting = input.drift && Math.abs(newVFwd) > 10 && Math.abs(steerInput) > 0.1;
  car.drifting = isDrifting || (Math.abs(vLat) > 5.0 && Math.abs(newVFwd) > 13);

  const dirSign = newVFwd >= -0.4 ? 1 : -1;
  const turnFactor = Math.min(1, Math.abs(newVFwd) / 7.5);
  const turnPower = isDrifting ? 2.65 : (offroad ? 1.82 : 2.02);
  car.heading += steerInput * turnPower * turnFactor * dirSign * THREE.MathUtils.lerp(1.0, 0.64, speedNorm) * dt;

  const lateralGrip = isDrifting ? 2.0 : (offroad ? 5.2 : 8.8);
  const newVLat = vLat * Math.exp(-lateralGrip * dt);

  const nfx = Math.sin(car.heading);
  const nfz = Math.cos(car.heading);
  const nrx = Math.cos(car.heading);
  const nrz = -Math.sin(car.heading);
  car.vx = nfx * newVFwd + nrx * newVLat;
  car.vz = nfz * newVFwd + nrz * newVLat;

  const prevX = car.pos.x;
  const prevZ = car.pos.z;
  car.pos.x += car.vx * dt;
  car.pos.z += car.vz * dt;

  // Soft collision against Man Sagar Lake deep water (keeps car cruising along lake promenade!)
  if (worldData.isNearLakeWater(car.pos.x, car.pos.z)) {
    const lx = car.pos.x - worldData.lake.cx;
    const lz = car.pos.z - worldData.lake.cz;
    const len = Math.max(0.01, Math.hypot(lx, lz));
    car.pos.x = prevX;
    car.pos.z = prevZ;
    car.vx = (lx / len) * 6;
    car.vz = (lz / len) * 6;
    sound.playBump(0.45);
    particles.emitSmoke(car.pos, 4, 0xd8f3f4);
  }

  // Soft collision around Badi Chaupar central fountain island (0, 210, r=14.4)
  const bdx = car.pos.x;
  const bdz = car.pos.z - 210;
  const bd = Math.hypot(bdx, bdz);
  if (bd < 14.4) {
    const nx = bdx / Math.max(0.01, bd);
    const nz = bdz / Math.max(0.01, bd);
    car.pos.x = nx * 14.4;
    car.pos.z = 210 + nz * 14.4;
    const vn = car.vx * nx + car.vz * nz;
    if (vn < 0) {
      car.vx -= nx * vn * 1.3;
      car.vz -= nz * vn * 1.3;
      sound.playBump(0.4);
      particles.emitSparks(car.pos, 6);
    }
  }

  // Soft outer Jaipur Valley world boundaries
  const b = worldData.bounds;
  if (car.pos.x < b.minX + 18) { car.pos.x = b.minX + 18; car.vx = Math.abs(car.vx) * 0.4; }
  if (car.pos.x > b.maxX - 18) { car.pos.x = b.maxX - 18; car.vx = -Math.abs(car.vx) * 0.4; }
  if (car.pos.z < b.minZ + 18) { car.pos.z = b.minZ + 18; car.vz = Math.abs(car.vz) * 0.4; }
  if (car.pos.z > b.maxZ - 18) { car.pos.z = b.maxZ - 18; car.vz = -Math.abs(car.vz) * 0.4; }

  // Snap smoothly to open-world terrain/road height
  const targetY = worldData.getGroundHeight(car.pos.x, car.pos.z);
  car.y = THREE.MathUtils.lerp(car.y, targetY, Math.min(1, dt * 15));
  car.pos.y = car.y;

  car.speed = Math.hypot(car.vx, car.vz);
  car.speedKmh = car.speed * 3.6;
  if (car.speedKmh > car.topSpeedKmh) car.topSpeedKmh = car.speedKmh;
  const gInfo = computeGearAndRpm(car.speedKmh);
  car.gear = gInfo.gear;
  car.rpmNorm = gInfo.rpmNorm;

  // Suspension pitch/roll aligned with ground slope + acceleration/steering
  const targetPitch = THREE.MathUtils.clamp(-accel * 0.002 - slopeFwd * 0.9, -0.22, 0.22);
  const targetRoll = THREE.MathUtils.clamp(-steerInput * speedNorm * (isDrifting ? 0.075 : 0.048) + slopeLat * 0.65, -0.14, 0.14);
  car.pitch = THREE.MathUtils.lerp(car.pitch, targetPitch, Math.min(1, dt * 8));
  car.roll = THREE.MathUtils.lerp(car.roll, targetRoll, Math.min(1, dt * 9));

  car.wheelSpin += (newVFwd * dt) / 0.37;

  if (car.drifting && car.speedKmh > 30) {
    const pts = Math.round(dt * car.speedKmh * 1.9);
    car.driftPoints += pts;
    car.totalDriftScore += pts;
    car.nitro = Math.min(100, car.nitro + dt * 17);

    const rearL = { x: car.pos.x - nfx * 1.4 - nrx * 0.9, y: car.pos.y, z: car.pos.z - nfz * 1.4 - nrz * 0.9 };
    const rearR = { x: car.pos.x - nfx * 1.4 + nrx * 0.9, y: car.pos.y, z: car.pos.z - nfz * 1.4 + nrz * 0.9 };
    particles.emitSmoke(rearL, 1, offroad ? 0xd9a882 : 0xebe5dc);
    particles.emitSmoke(rearR, 1, offroad ? 0xd9a882 : 0xebe5dc);
  } else {
    car.driftPoints = 0;
  }

  if (offroad && car.speedKmh > 25 && Math.random() < 0.45) {
    particles.emitSmoke({ x: car.pos.x - nfx * 1.6, y: car.pos.y, z: car.pos.z - nfz * 1.6 }, 1, 0xd4a47e);
  }

  car.driftAngle = Math.atan2(Math.abs(newVLat), Math.max(1, Math.abs(newVFwd)));
}

// Gentle ambient city auto-rickshaws & cruisers moving along the open-world roads!
export function stepTraffic(traffic, worldData, player, dt, sound) {
  for (const v of traffic) {
    const road = v.road;
    v.s += v.dir * v.speed * dt;
    if (v.s >= road.length - 6) { v.s = road.length - 6; v.dir = -1; }
    if (v.s <= 6) { v.s = 6; v.dir = 1; }

    const t = Math.max(0.01, Math.min(0.99, v.s / road.length));
    const sp = road.curve.getPointAt(t);
    const tan = road.curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3(tan.z, 0, -tan.x).normalize();

    const laneOff = v.dir * 3.6;
    const tx = sp.x - right.x * laneOff;
    const tz = sp.z - right.z * laneOff;
    const ty = worldData.getGroundHeight(tx, tz);
    v.mesh.position.set(tx, ty + (v.isAuto ? 0.08 : 0.0), tz);
    v.mesh.rotation.y = Math.atan2(tan.x * v.dir, tan.z * v.dir);

    // Soft bump check against player
    const dx = player.pos.x - tx;
    const dz = player.pos.z - tz;
    const d = Math.hypot(dx, dz);
    if (d < 2.8 && d > 0.01) {
      const nx = dx / d;
      const nz = dz / d;
      player.pos.x += nx * (2.8 - d);
      player.pos.z += nz * (2.8 - d);
      player.vx = player.vx * 0.55 + nx * 6.0;
      player.vz = player.vz * 0.55 + nz * 6.0;
      sound.playBump(0.45);
    }
  }
}
