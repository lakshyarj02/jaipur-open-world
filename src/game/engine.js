import * as THREE from 'three';
import { createTextures } from './textures.js';
import { createSkySystem } from './sky.js';
import { createWorldData } from './worldData.js';
import { buildRoadNetworkAndTerrain } from './roads.js';
import { buildAllJaipurPlaces } from './places.js';
import { buildJaipurMetro } from './metro.js';
import { createSupercar, createAutoRickshaw, LIVERIES } from './car.js';
import { ParticleSystem } from './particles.js';
import { SoundEngine } from './audio.js';
import { createPlayerState, stepFreeRoamCar, stepTraffic } from './physics.js';
import { loadAllModels, buildGLBPlayerCar, buildGLBTrafficVehicle } from './modelLoader.js';

export class JaipurOpenWorldEngine {
  constructor(canvas, minimapCanvas, worldMapCanvas, callbacks) {
    this.canvas = canvas;
    this.minimapCanvas = minimapCanvas;
    this.minimapCtx = minimapCanvas.getContext('2d');
    this.worldMapCanvas = worldMapCanvas;
    this.worldMapCtx = worldMapCanvas.getContext('2d');
    this.callbacks = callbacks;

    this.state = 'loading'; // loading | title | roam | metro | map
    this.selectedLiveryIdx = 0;
    this.timePreset = 'overcast';
    this.cameraMode = 0; // Car: 0 Chase Close, 1 Wide, 2 Hood, 3 Aerial | Metro: 0 Exterior, 1 Window, 2 Front Cab
    this.elapsed = 0;

    this.discoveredIds = new Set(['hawa_mahal']);
    this.collectedGems = 0;
    this.currentPlaceName = 'Hawa Mahal';
    this.nearbyMetroStation = null;

    this.input = {
      gas: false,
      brake: false,
      left: false,
      right: false,
      drift: false,
      nitro: false,
    };

    this.sound = new SoundEngine();
    this.camPos = new THREE.Vector3();
    this.camLook = new THREE.Vector3();
    this.camInit = false;
    this.traffic = [];

    this.initRenderer();
    this.bindEvents();
  }

  initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, 4200);
  }

  async initWorld(onProgress) {
    onProgress?.(10);
    await tick();

    this.textures = createTextures();
    onProgress?.(22);
    await tick();

    this.models = await loadAllModels((frac) => {
      onProgress?.(22 + Math.round(frac * 28));
    });
    onProgress?.(50);
    await tick();

    this.sky = createSkySystem(this.scene, this.renderer);
    onProgress?.(60);
    await tick();

    this.worldData = createWorldData();
    this.roadSystem = buildRoadNetworkAndTerrain(this.scene, this.worldData, this.textures);
    onProgress?.(72);
    await tick();

    this.places = buildAllJaipurPlaces(this.scene, this.worldData, this.textures, this.models);
    this.places.setBeaconVisited('hawa_mahal');
    onProgress?.(84);
    await tick();

    this.metro = buildJaipurMetro(this.scene, this.worldData, this.textures, this.models);
    this.particles = new ParticleSystem(this.scene, 360);
    onProgress?.(92);
    await tick();

    this.spawnPlayer();
    this.spawnTraffic();
    this.setTimePreset(this.timePreset);
    this.state = 'title';
    onProgress?.(100);

    this.lastTime = performance.now();
    this.loop();
  }

  spawnPlayer() {
    const startLm = this.worldData.landmarks[0];
    this.player = createPlayerState(startLm.spawn, LIVERIES[this.selectedLiveryIdx]);
    if (this.playerMesh) this.scene.remove(this.playerMesh.root);
    this.playerMesh = this.models?.player_sport
      ? buildGLBPlayerCar(this.models.player_sport, this.player.livery)
      : createSupercar(this.player.livery, this.textures);
    this.playerMesh.root.position.copy(this.player.pos);
    this.playerMesh.root.rotation.y = this.player.heading;
    this.scene.add(this.playerMesh.root);
    this.camInit = false;
  }

  spawnTraffic() {
    const routes = [
      { id: 'heritage_north',  s: 120, dir: 1,  speed: 14, kind: 'suv' },
      { id: 'heritage_mid',    s: 80,  dir: 1,  speed: 11, kind: 'taxi' },
      { id: 'heritage_south',  s: 80,  dir: -1, speed: 11, kind: 'auto' },
      { id: 'royal_axis',      s: 90,  dir: 1,  speed: 12, kind: 'hatch' },
      { id: 'south_axis',      s: 120, dir: -1, speed: 11, kind: 'bus' },
      { id: 'jln_marg_south',  s: 45,  dir: 1,  speed: 14, kind: 'suv' },
      { id: 'wtp_road',        s: 60,  dir: -1, speed: 13, kind: 'taxi' },
      { id: 'mansarovar_road', s: 110, dir: 1,  speed: 12, kind: 'auto' },
      { id: 'nahargarh_ghat',  s: 210, dir: 1,  speed: 13, kind: 'hatch' },
      { id: 'ridge_skyway',    s: 240, dir: -1, speed: 14, kind: 'suv' },
    ];
    const tints = [0xd64545, 0x2d7dd2, 0xf2f4f7, 0xe89d24, 0x1e8f7b, 0x6b7280];
    routes.forEach((cfg, idx) => {
      const road = this.worldData.roads.find((r) => r.id === cfg.id);
      if (!road || road.length < 30) return;
      let mesh = null;
      if (cfg.kind === 'auto') {
        mesh = createAutoRickshaw();
      } else if (cfg.kind === 'hatch' && this.models?.traffic_hatch) {
        mesh = buildGLBTrafficVehicle(this.models.traffic_hatch, tints[idx % tints.length]);
      } else if (cfg.kind === 'suv' && this.models?.traffic_suv) {
        mesh = buildGLBTrafficVehicle(this.models.traffic_suv, tints[(idx + 2) % tints.length]);
      } else if (cfg.kind === 'taxi' && this.models?.traffic_taxi) {
        mesh = buildGLBTrafficVehicle(this.models.traffic_taxi, null);
      } else if (cfg.kind === 'bus' && this.models?.traffic_bus) {
        mesh = buildGLBTrafficVehicle(this.models.traffic_bus, null);
      } else {
        mesh = createSupercar(LIVERIES[(idx + 1) % LIVERIES.length], this.textures).root;
      }
      this.scene.add(mesh);
      this.traffic.push({
        road,
        s: Math.max(12, Math.min(road.length - 12, cfg.s)),
        dir: cfg.dir,
        speed: cfg.speed,
        isAuto: cfg.kind === 'auto',
        mesh,
      });
    });
  }

  startExplore() {
    this.sound.unlock();
    this.state = 'roam';
    this.callbacks.onStateChange?.('roam');
    this.callbacks.onLandmarkDiscovered?.(this.worldData.landmarks[0], true);
  }

  boardMetro(stationId = null) {
    this.sound.unlock();
    const target = stationId
      ? this.metro.jumpToStation(stationId)
      : (this.nearbyMetroStation ? this.metro.jumpToStation(this.nearbyMetroStation.id) : null);
    if (!target) {
      this.metro.jumpToStation(this.metro.stations[0].id);
    }
    this.state = 'metro';
    this.cameraMode = 0; // Exterior viaduct chase view
    this.sound.silenceContinuous();
    this.sound.playCheckpoint();
    this.callbacks.onStateChange?.('metro');
  }

  exitMetro(stationId = null) {
    const pose = this.metro.getTrainHeadPose();
    const st = stationId
      ? this.metro.stations.find((s) => s.id === stationId)
      : this.metro.getNearestStationToT(pose.t);

    if (st) {
      const exX = st.boardX;
      const exZ = st.boardZ + 11.5;
      const gY = this.worldData.getGroundHeight(exX, exZ);
      this.player.pos.set(exX, gY, exZ);
      this.player.y = gY;
      this.player.heading = 0;
      this.player.vx = 0;
      this.player.vz = 0;
      this.player.speed = 0;
      this.player.speedKmh = 0;
    }
    this.state = 'roam';
    this.cameraMode = 0;
    this.camInit = false;
    this.sound.playCheckpoint();
    this.callbacks.onStateChange?.('roam');
  }

  jumpMetroToStation(stationId) {
    const st = this.metro.jumpToStation(stationId);
    if (st) this.sound.playCheckpoint();
  }

  setMetroDirection(dir) {
    this.metro.setTrainDir(dir);
  }

  toggleMap() {
    if (this.state === 'roam' || this.state === 'metro') {
      this.prevStateBeforeMap = this.state;
      this.state = 'map';
      this.sound.silenceContinuous();
      this.drawWorldMap();
      this.callbacks.onStateChange?.('map');
    } else if (this.state === 'map') {
      this.state = this.prevStateBeforeMap || 'roam';
      this.callbacks.onStateChange?.(this.state);
    }
  }

  fastTravelTo(landmarkId) {
    const lm = this.worldData.landmarks.find((l) => l.id === landmarkId);
    if (!lm) return;
    this.sound.unlock();
    this.player.pos.set(lm.spawn.x, lm.spawn.y, lm.spawn.z);
    this.player.y = lm.spawn.y;
    this.player.heading = lm.spawn.heading;
    this.player.vx = 0;
    this.player.vz = 0;
    this.player.speed = 0;
    this.player.speedKmh = 0;
    this.camInit = false;
    this.currentPlaceName = lm.name;

    if (!this.discoveredIds.has(lm.id)) {
      this.discoveredIds.add(lm.id);
      this.places.setBeaconVisited(lm.id);
      this.sound.playCheckpoint();
    }
    this.state = 'roam';
    this.callbacks.onStateChange?.('roam');
    this.callbacks.onLandmarkDiscovered?.(lm, false);
  }

  setLivery(idx) {
    this.selectedLiveryIdx = idx;
    if (this.player && this.playerMesh) {
      this.player.livery = LIVERIES[idx];
      this.playerMesh.setLivery(LIVERIES[idx]);
    }
  }

  setTimePreset(name) {
    this.timePreset = name;
    const p = this.sky.applyPreset(name);
    this.currentWaterTint = p.waterTint;
    this.currentSkyHorizon = p.horizon;
    this.places.updatePlaces(this.elapsed, this.sky.getSunDir(), this.currentWaterTint, this.currentSkyHorizon);
  }

  resetCar() {
    const lm = this.getNearestLandmark();
    if (lm) {
      this.player.pos.set(lm.spawn.x, lm.spawn.y, lm.spawn.z);
      this.player.y = lm.spawn.y;
      this.player.heading = lm.spawn.heading;
      this.player.vx = 0;
      this.player.vz = 0;
      this.player.speed = 0;
    }
  }

  cycleCamera() {
    const maxModes = this.state === 'metro' ? 3 : 4;
    this.cameraMode = (this.cameraMode + 1) % maxModes;
  }

  toggleMute() {
    this.sound.unlock();
    return this.sound.toggleMute();
  }

  setTouchInput(key, active) {
    if (key in this.input) this.input[key] = active;
  }

  getNearestLandmark() {
    let best = this.worldData.landmarks[0];
    let bestD2 = Infinity;
    for (const lm of this.worldData.landmarks) {
      const dx = this.player.pos.x - lm.x;
      const dz = this.player.pos.z - lm.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = lm;
      }
    }
    return best;
  }

  bindEvents() {
    this.onResize = () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', this.onResize);

    this.onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;

      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp': this.input.gas = true; break;
        case 'KeyS':
        case 'ArrowDown': this.input.brake = true; break;
        case 'KeyA':
        case 'ArrowLeft':
          this.input.left = true;
          if (this.state === 'metro') this.setMetroDirection(-1);
          break;
        case 'KeyD':
        case 'ArrowRight':
          this.input.right = true;
          if (this.state === 'metro') this.setMetroDirection(1);
          break;
        case 'Space': this.input.drift = true; break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyN': this.input.nitro = true; break;
        case 'KeyE':
          if (this.state === 'roam' && this.nearbyMetroStation) {
            this.boardMetro(this.nearbyMetroStation.id);
          } else if (this.state === 'metro') {
            this.exitMetro();
          }
          break;
        case 'KeyC': this.cycleCamera(); break;
        case 'KeyR': if (this.state === 'roam') this.resetCar(); break;
        case 'Tab':
          if (this.state === 'roam' || this.state === 'metro' || this.state === 'map') this.toggleMap();
          break;
        case 'KeyM': {
          const muted = this.toggleMute();
          this.callbacks.onMuteChange?.(muted);
          break;
        }
        case 'Escape':
          if (this.state === 'map') this.toggleMap();
          break;
        case 'Enter':
          if (this.state === 'title') this.startExplore();
          break;
      }
    };

    this.onKeyUp = (e) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp': this.input.gas = false; break;
        case 'KeyS':
        case 'ArrowDown': this.input.brake = false; break;
        case 'KeyA':
        case 'ArrowLeft': this.input.left = false; break;
        case 'KeyD':
        case 'ArrowRight': this.input.right = false; break;
        case 'Space': this.input.drift = false; break;
        case 'ShiftLeft':
        case 'ShiftRight':
        case 'KeyN': this.input.nitro = false; break;
      }
    };

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  loop = () => {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    this.update(dt);
    if (this.state !== 'map') {
      this.renderer.render(this.scene, this.camera);
    }
    this.rafId = requestAnimationFrame(this.loop);
  };

  update(dt) {
    this.places.updatePlaces(this.elapsed, this.sky.getSunDir(), this.currentWaterTint, this.currentSkyHorizon);
    this.places.updateBeacons(this.player.pos);
    this.roadSystem.updateGems(this.elapsed);

    const rideDir = this.state === 'metro' ? (this.input.right ? 1 : (this.input.left ? -1 : 0)) : 0;
    this.metro.updateMetro(dt, this.elapsed, this.state === 'metro', rideDir);

    if (this.state === 'roam') {
      stepFreeRoamCar(this.player, this.input, this.worldData, dt, this.particles, this.sound);
      stepTraffic(this.traffic, this.worldData, this.player, dt, this.sound);

      // Check nearby Metro station boarding pad
      this.nearbyMetroStation = this.metro.getNearbyBoardingStation(this.player.pos.x, this.player.pos.z);

      // Landmark discovery
      const nearest = this.getNearestLandmark();
      const nd = Math.hypot(this.player.pos.x - nearest.x, this.player.pos.z - nearest.z);
      if (nd <= nearest.discoverR) {
        this.currentPlaceName = nearest.name;
        if (!this.discoveredIds.has(nearest.id)) {
          this.discoveredIds.add(nearest.id);
          this.places.setBeaconVisited(nearest.id);
          this.sound.playFinish();
          this.particles.emitConfetti(this.player.pos, 55);
          this.callbacks.onLandmarkDiscovered?.(nearest, true);
        }
      } else {
        const road = this.worldData.getRoadInfo(this.player.pos.x, this.player.pos.z);
        this.currentPlaceName = road.dist < road.halfW + 3
          ? (this.player.pos.z > 550 ? 'South Jaipur • JLN Marg' : (this.player.pos.z < -480 ? 'Aravalli Ridge' : (this.player.pos.y > 18 ? 'Nahargarh Ghat' : 'Pink City Roads')))
          : 'Open Grounds';
      }

      // Gem collection
      for (const gem of this.roadSystem.gems) {
        if (gem.collected) continue;
        const dx = this.player.pos.x - gem.x;
        const dz = this.player.pos.z - gem.z;
        if (dx * dx + dz * dz < 16.0) {
          gem.collected = true;
          gem.mesh.visible = false;
          this.collectedGems++;
          this.player.nitro = Math.min(100, this.player.nitro + 35);
          this.sound.playCheckpoint();
          this.particles.emitSparks({ x: gem.x, y: gem.y, z: gem.z }, 14);
          this.callbacks.onGemCollected?.(gem.label, this.collectedGems, this.roadSystem.gems.length);
        }
      }
    }

    // Sync car mesh
    const p = this.player;
    this.playerMesh.root.position.copy(p.pos);
    this.playerMesh.root.rotation.y = p.heading;
    this.playerMesh.bodyGroup.rotation.x = p.pitch;
    this.playerMesh.bodyGroup.rotation.z = p.roll;
    this.playerMesh.setBrakeLights(this.input.brake);
    this.playerMesh.setNitroFlames(p.nitroActive, this.elapsed);
    this.playerMesh.wheels.forEach((w) => {
      if (w.front) w.steerPivot.rotation.y = p.steerAngle;
      w.spinGroup.rotation.x = p.wheelSpin;
    });

    this.particles.update(dt);
    const focusTarget = this.state === 'metro' ? this.metro.getTrainHeadPose().pos : p.pos;
    this.sky.updateSunTarget(focusTarget);
    this.updateCamera(dt);

    this.sound.update({
      active: this.state === 'roam',
      speedKmh: p.speedKmh,
      rpmNorm: p.rpmNorm,
      gear: p.gear,
      throttle: this.input.gas,
      driftAmount: p.drifting ? Math.min(1, p.driftAngle * 2.2) : 0,
      nitroActive: p.nitroActive,
    });

    if (this.state === 'roam') {
      this.callbacks.onHudUpdate?.({
        placeName: this.currentPlaceName,
        discovered: this.discoveredIds.size,
        totalLandmarks: this.worldData.landmarks.length,
        gems: this.collectedGems,
        totalGems: this.roadSystem.gems.length,
        speedKmh: Math.round(p.speedKmh),
        gear: p.gear,
        rpmNorm: p.rpmNorm,
        nitro: p.nitro,
        drifting: p.drifting && p.driftPoints > 5,
        driftPoints: Math.round(p.driftPoints),
        elevation: Math.max(0, Math.round(p.y)),
        headingDeg: ((Math.round((-p.heading * 180) / Math.PI) % 360) + 360) % 360,
        nearbyStation: this.nearbyMetroStation,
      });
      this.drawMinimap();
    } else if (this.state === 'metro') {
      const pose = this.metro.getTrainHeadPose();
      const nearestSt = this.metro.getNearestStationToT(pose.t);
      this.callbacks.onMetroHudUpdate?.({
        currentStation: nearestSt,
        trainT: pose.t,
        dir: pose.dir,
      });
    }
  }

  updateCamera(dt) {
    const p = this.player;
    if (this.state === 'title') {
      const angle = 0.72 + Math.sin(this.elapsed * 0.22) * 0.34;
      const dist = 15.2;
      const targetPos = new THREE.Vector3(
        p.pos.x + Math.sin(angle) * dist + 2.8,
        p.pos.y + 4.4 + Math.sin(this.elapsed * 0.35) * 0.3,
        p.pos.z + Math.cos(angle) * dist + 1.8
      );
      const lookAt = new THREE.Vector3(p.pos.x - 5.2, p.pos.y + 4.4, p.pos.z - 6.0);
      this.camera.position.lerp(targetPos, this.camInit ? Math.min(1, dt * 4) : 1);
      this.camLook.lerp(lookAt, this.camInit ? Math.min(1, dt * 4) : 1);
      this.camera.lookAt(this.camLook);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 58, dt * 3);
      this.camera.updateProjectionMatrix();
      this.camInit = true;
      return;
    }

    if (this.state === 'metro') {
      const pose = this.metro.getTrainHeadPose();
      const right = new THREE.Vector3(-pose.tan.z, 0, pose.tan.x).normalize();
      let desiredPos, desiredLook;
      if (this.cameraMode === 0) {
        // Elevated scenic exterior chase camera gliding alongside Pink Line train!
        desiredPos = pose.pos.clone().addScaledVector(pose.tan, -19).addScaledVector(right, 8.5);
        desiredPos.y += 7.5;
        desiredLook = pose.pos.clone().addScaledVector(pose.tan, 12);
        desiredLook.y += 2.2;
      } else if (this.cameraMode === 1) {
        // Passenger Window Seat View overlooking Jaipur Pink City!
        desiredPos = pose.pos.clone().addScaledVector(right, 2.2);
        desiredPos.y += 2.7;
        desiredLook = pose.pos.clone().addScaledVector(right, 26).addScaledVector(pose.tan, 14);
        desiredLook.y -= 1.8;
      } else {
        // Front Driver Cab View right down the elevated track!
        desiredPos = pose.pos.clone().addScaledVector(pose.tan, 5.5);
        desiredPos.y += 3.0;
        desiredLook = pose.pos.clone().addScaledVector(pose.tan, 45);
        desiredLook.y += 1.6;
      }
      this.camera.position.lerp(desiredPos, Math.min(1, dt * 7));
      this.camLook.lerp(desiredLook, Math.min(1, dt * 8));
      this.camera.lookAt(this.camLook);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 60, dt * 4);
      this.camera.updateProjectionMatrix();
      return;
    }

    const fx = Math.sin(p.heading);
    const fz = Math.cos(p.heading);
    let desiredPos, desiredLook, targetFov = 62;

    if (this.cameraMode === 0) {
      desiredPos = new THREE.Vector3(p.pos.x - fx * 8.4, p.pos.y + 3.55, p.pos.z - fz * 8.4);
      desiredLook = new THREE.Vector3(p.pos.x + fx * 12, p.pos.y + 1.5, p.pos.z + fz * 12);
      targetFov = 62 + Math.min(14, (p.speedKmh / 220) * 12) + (p.nitroActive ? 8 : 0);
    } else if (this.cameraMode === 1) {
      desiredPos = new THREE.Vector3(p.pos.x - fx * 14.5, p.pos.y + 6.4, p.pos.z - fz * 14.5);
      desiredLook = new THREE.Vector3(p.pos.x + fx * 14, p.pos.y + 2.0, p.pos.z + fz * 14);
      targetFov = 60 + Math.min(12, (p.speedKmh / 220) * 10);
    } else if (this.cameraMode === 2) {
      desiredPos = new THREE.Vector3(p.pos.x + fx * 1.15, p.pos.y + 1.32, p.pos.z + fz * 1.15);
      desiredLook = new THREE.Vector3(p.pos.x + fx * 28, p.pos.y + 1.15, p.pos.z + fz * 28);
      targetFov = 72 + Math.min(14, (p.speedKmh / 220) * 12);
    } else {
      desiredPos = new THREE.Vector3(p.pos.x - fx * 26, p.pos.y + 28, p.pos.z - fz * 26);
      desiredLook = new THREE.Vector3(p.pos.x + fx * 10, p.pos.y + 1.5, p.pos.z + fz * 10);
      targetFov = 58;
    }

    const followLerp = this.cameraMode === 2 ? 1 : Math.min(1, dt * 8.5);
    if (!this.camInit) {
      this.camPos.copy(desiredPos);
      this.camLook.copy(desiredLook);
      this.camInit = true;
    } else {
      this.camPos.lerp(desiredPos, followLerp);
      this.camLook.lerp(desiredLook, Math.min(1, dt * 11));
    }
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 6));
    this.camera.updateProjectionMatrix();
  }

  drawMapToCanvas(ctx, w, h, interactive = false) {
    ctx.clearRect(0, 0, w, h);
    const b = this.worldData.bounds;
    const pad = interactive ? 26 : 10;
    const rangeX = b.maxX - b.minX;
    const rangeZ = b.maxZ - b.minZ;
    const scale = Math.min((w - pad * 2) / rangeX, (h - pad * 2) / rangeZ);
    const offX = (w - rangeX * scale) * 0.5;
    const offZ = (h - rangeZ * scale) * 0.5;

    const toMap = (x, z) => ({
      mx: offX + (x - b.minX) * scale,
      my: offZ + (z - b.minZ) * scale,
    });

    if (interactive) {
      ctx.fillStyle = '#241714';
      ctx.fillRect(0, 0, w, h);
    }

    // Man Sagar Lake
    const lk = toMap(this.worldData.lake.cx, this.worldData.lake.cz);
    ctx.fillStyle = 'rgba(46, 166, 166, 0.45)';
    ctx.beginPath();
    ctx.ellipse(lk.mx, lk.my, this.worldData.lake.rx * scale, this.worldData.lake.rz * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Roads
    ctx.strokeStyle = 'rgba(250, 240, 224, 0.34)';
    ctx.lineWidth = interactive ? 4.5 : 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    this.worldData.roads.forEach((road) => {
      ctx.beginPath();
      road.samples.forEach((sp, i) => {
        const { mx, my } = toMap(sp.pos.x, sp.pos.z);
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.stroke();
    });

    // Circular Roundabouts
    this.worldData.circles.forEach((c) => {
      const { mx, my } = toMap(c.cx, c.cz);
      ctx.strokeStyle = 'rgba(250, 240, 224, 0.55)';
      ctx.lineWidth = interactive ? 3 : 1.5;
      ctx.beginPath();
      ctx.arc(mx, my, (c.innerR + c.outerR) * 0.5 * scale, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Jaipur Metro Pink Line!
    ctx.strokeStyle = '#ff4d94';
    ctx.lineWidth = interactive ? 3.2 : 1.8;
    ctx.beginPath();
    this.worldData.metroStations.forEach((st, i) => {
      const { mx, my } = toMap(st.x, st.z);
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.stroke();
    this.worldData.metroStations.forEach((st) => {
      const { mx, my } = toMap(st.x, st.z);
      ctx.fillStyle = '#ff4d94';
      ctx.beginPath();
      ctx.arc(mx, my, interactive ? 3.2 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    });

    // Gems
    this.roadSystem.gems.forEach((g) => {
      if (g.collected) return;
      const { mx, my } = toMap(g.x, g.z);
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(mx, my, interactive ? 3.0 : 1.6, 0, Math.PI * 2);
      ctx.fill();
    });

    // Landmarks
    const labelOffsets = {
      hawa_mahal:   { dx: 12, dy: -10, align: 'left',   txt: 'Hawa Mahal' },
      city_palace:  { dx: -12, dy: -10, align: 'right', txt: 'City Palace' },
      badi_chaupar: { dx: 14, dy: 4, align: 'left',     txt: 'Badi Chaupar' },
      albert_hall:  { dx: -14, dy: 4, align: 'right',   txt: 'Albert Hall' },
      patrika_gate: { dx: 0, dy: 19, align: 'center',   txt: 'Patrika Gate' },
      wtp:          { dx: 12, dy: 4, align: 'left',     txt: 'WTP' },
      jal_mahal:    { dx: 0, dy: -12, align: 'center',  txt: 'Jal Mahal' },
      nahargarh:    { dx: -10, dy: -12, align: 'left',  txt: 'Nahargarh' },
      jaigarh:      { dx: -10, dy: -12, align: 'right', txt: 'Jaigarh' },
      amer_fort:    { dx: 10, dy: -12, align: 'center', txt: 'Amer Fort' },
    };

    this.worldData.landmarks.forEach((lm) => {
      const { mx, my } = toMap(lm.x, lm.z);
      const found = this.discoveredIds.has(lm.id);
      ctx.fillStyle = found ? '#f5ca74' : '#5eead4';
      ctx.strokeStyle = '#1d120f';
      ctx.lineWidth = interactive ? 1.8 : 1;
      ctx.beginPath();
      ctx.arc(mx, my, interactive ? 6.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (interactive) {
        const lo = labelOffsets[lm.id] || { dx: 0, dy: -10, align: 'center', txt: lm.name };
        ctx.fillStyle = '#faf4ec';
        ctx.font = '600 10.5px Plus Jakarta Sans, sans-serif';
        ctx.textAlign = lo.align;
        ctx.fillText(lo.txt, mx + lo.dx, my + lo.dy);
      }
    });

    // Player chevron
    const { mx, my } = toMap(this.player.pos.x, this.player.pos.z);
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(-this.player.heading + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#1b110f';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -(interactive ? 8 : 5));
    ctx.lineTo(interactive ? 5.5 : 3.5, interactive ? 6 : 4);
    ctx.lineTo(0, interactive ? 3 : 1.8);
    ctx.lineTo(-(interactive ? 5.5 : 3.5), interactive ? 6 : 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawMinimap() {
    this.drawMapToCanvas(this.minimapCtx, this.minimapCanvas.width, this.minimapCanvas.height, false);
  }

  drawWorldMap() {
    this.drawMapToCanvas(this.worldMapCtx, this.worldMapCanvas.width, this.worldMapCanvas.height, true);
  }

  getLandmarksStatus() {
    return this.worldData.landmarks.map((lm) => ({
      ...lm,
      discovered: this.discoveredIds.has(lm.id),
    }));
  }

  getMetroStations() {
    return this.metro.stations;
  }
}

function tick() {
  return new Promise((resolve) => setTimeout(resolve, 16));
}
