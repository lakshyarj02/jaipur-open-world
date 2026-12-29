import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const MODEL_SPECS = {
  player_sport:  { url: './models/player_sport.glb',  size: 4.75, mode: 'length' },
  traffic_hatch: { url: './models/traffic_hatch.glb', size: 4.15, mode: 'length' },
  traffic_suv:   { url: './models/traffic_suv.glb',   size: 4.75, mode: 'length' },
  traffic_taxi:  { url: './models/traffic_taxi.glb',  size: 4.25, mode: 'length' },
  traffic_bus:   { url: './models/traffic_bus.glb',   size: 9.2,  mode: 'length' },
  metro_train:   { url: './models/metro_train.glb',   size: 10.8, mode: 'length' },
  tree_oak:      { url: './models/tree_oak.glb',      size: 10.2, mode: 'height' },
  tree_acacia:   { url: './models/tree_acacia.glb',   size: 9.6,  mode: 'height' },
  palm_curved:   { url: './models/palm_curved.glb',   size: 10.4, mode: 'height' },
  palm_tall:     { url: './models/palm_tall.glb',     size: 12.2, mode: 'height' },
  bush:          { url: './models/bush.glb',          size: 2.35, mode: 'height' },
  rock:          { url: './models/rock.glb',          size: 2.6,  mode: 'height' },
  bench:         { url: './models/bench.glb',         size: 2.35, mode: 'length' },
  planter:       { url: './models/planter.glb',       size: 1.75, mode: 'height' },
  traffic_light: { url: './models/traffic_light.glb', size: 6.0,  mode: 'height' },
};

function enhanceMaterial(mat) {
  if (!mat) return mat;
  if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
  if (mat.isMeshStandardMaterial) {
    const nm = (mat.name || '').toLowerCase();
    if (nm === 'leafsgreen') {
      mat.color.setHex(0x2f6129);
      mat.roughness = 0.88;
      mat.metalness = 0.0;
    } else if (nm === 'woodbark') {
      mat.color.setHex(0x523724);
      mat.roughness = 0.94;
      mat.metalness = 0.0;
    }
    mat.envMapIntensity = 1.0;
    mat.needsUpdate = true;
  }
  return mat;
}

function normalizeGLTFScene(rawScene, targetSize, mode = 'height') {
  rawScene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(rawScene);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const cur = mode === 'length' ? Math.max(size.z, size.x, 0.001) : Math.max(size.y, 0.001);
  const scale = targetSize / cur;

  const wrapper = new THREE.Group();
  rawScene.scale.multiplyScalar(scale);
  rawScene.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  rawScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
      if (Array.isArray(obj.material)) obj.material.forEach(enhanceMaterial);
      else enhanceMaterial(obj.material);
    }
  });
  wrapper.add(rawScene);
  wrapper.updateMatrixWorld(true);

  const finalBox = new THREE.Box3().setFromObject(wrapper);
  const finalSize = new THREE.Vector3();
  finalBox.getSize(finalSize);
  return { root: wrapper, size: finalSize, scale, rawScene };
}

export async function loadAllModels(onProgress) {
  const loader = new GLTFLoader();
  const keys = Object.keys(MODEL_SPECS);
  const models = {};
  let loaded = 0;

  await Promise.all(
    keys.map(async (key) => {
      const spec = MODEL_SPECS[key];
      try {
        const gltf = await loader.loadAsync(spec.url);
        models[key] = normalizeGLTFScene(gltf.scene, spec.size, spec.mode);
      } catch (err) {
        console.warn(`[models] Failed to load ${spec.url}:`, err);
        models[key] = null;
      } finally {
        loaded++;
        onProgress?.(loaded / keys.length);
      }
    })
  );

  return models;
}

// Convert any normalized GLB proto into ultra-fast GPU InstancedMesh(es), preserving multi-material sub-meshes!
export function buildGLBInstancedSet(proto, transforms, { castShadow = false, receiveShadow = true } = {}) {
  const grp = new THREE.Group();
  if (!proto || !transforms || transforms.length === 0) return grp;

  proto.root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(proto.root.matrixWorld).invert();
  const relMat = new THREE.Matrix4();
  const objMat = new THREE.Matrix4();
  const instMat = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const euler = new THREE.Euler();

  const parts = [];
  proto.root.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry) return;
    relMat.multiplyMatrices(invRoot, obj.matrixWorld);
    parts.push({ geometry: obj.geometry, material: obj.material, rel: relMat.clone() });
  });

  parts.forEach(({ geometry, material, rel }) => {
    const inst = new THREE.InstancedMesh(geometry, material, transforms.length);
    inst.castShadow = castShadow;
    inst.receiveShadow = receiveShadow;
    for (let i = 0; i < transforms.length; i++) {
      const t = transforms[i];
      pos.set(t.x, t.y, t.z);
      euler.set(t.rx || 0, t.rotY || 0, t.rz || 0);
      quat.setFromEuler(euler);
      scl.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1);
      objMat.compose(pos, quat, scl);
      instMat.multiplyMatrices(objMat, rel);
      inst.setMatrixAt(i, instMat);
    }
    inst.instanceMatrix.needsUpdate = true;
    grp.add(inst);
  });

  return grp;
}

// Build player car from player_sport.glb keeping exact car.js engine interface!
export function buildGLBPlayerCar(proto, livery) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const clone = proto.root.clone(true);
  bodyGroup.add(clone);

  // Clone body/spoiler material so livery tint works cleanly without mutating cached textures
  const bodyMats = [];
  const wheels = [];
  const wheelNodes = [];

  clone.traverse((obj) => {
    if (!obj.isMesh) return;
    const nm = (obj.name || '').toLowerCase();
    if (nm.includes('wheel')) {
      wheelNodes.push(obj);
    } else {
      const m = obj.material.clone();
      enhanceMaterial(m);
      obj.material = m;
      bodyMats.push(m);
    }
    obj.castShadow = true;
    obj.receiveShadow = true;
  });

  // Reparent each wheel node under steerPivot -> spinGroup for authentic steering + rolling!
  wheelNodes.forEach((wObj) => {
    const nm = (wObj.name || '').toLowerCase();
    const isFront = nm.includes('front');
    const parent = wObj.parent;
    if (!parent) return;

    const steerPivot = new THREE.Group();
    steerPivot.position.copy(wObj.position);
    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);
    parent.add(steerPivot);

    wObj.position.set(0, 0, 0);
    spinGroup.add(wObj);
    wheels.push({ front: isFront, steerPivot, spinGroup });
  });

  const sz = proto.size;
  const halfZ = sz.z * 0.5;

  // Tail brake glow halos aligned with player_sport.glb built-in tail lights (no blocking black boxes!)
  const brakeGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff2a2a,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  [-0.64, 0.64].forEach((lx) => {
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.26), brakeGlowMat);
    glow.position.set(lx, sz.y * 0.25, -halfZ - 0.02);
    glow.rotation.y = Math.PI;
    bodyGroup.add(glow);
  });

  // Twin nitro exhaust flames
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38e4ff,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flames = [];
  [-0.42, 0.42].forEach((fx) => {
    const fGeo = new THREE.ConeGeometry(0.14, 1.35, 8);
    fGeo.rotateX(-Math.PI / 2);
    fGeo.translate(0, 0, -0.68);
    const flame = new THREE.Mesh(fGeo, flameMat);
    flame.position.set(fx, 0.34, -halfZ + 0.04);
    flame.visible = false;
    bodyGroup.add(flame);
    flames.push(flame);
  });

  // Subtle livery tint blend on body/spoiler while keeping rich GLB colormap shading
  const setLivery = (liv) => {
    if (!liv) return;
    const tint = new THREE.Color(liv.body).lerp(new THREE.Color(0xffffff), 0.35);
    bodyMats.forEach((m) => {
      if (m.color) m.color.copy(tint);
    });
  };
  setLivery(livery);

  return {
    root,
    bodyGroup,
    wheels,
    setBrakeLights(on) {
      brakeGlowMat.opacity = on ? 0.55 : 0.0;
    },
    setNitroFlames(on, elapsed) {
      flames.forEach((f, i) => {
        f.visible = on;
        if (on) {
          const pulse = 0.85 + Math.sin(elapsed * 45 + i * 2) * 0.25;
          f.scale.set(pulse, pulse, pulse * (1.1 + Math.random() * 0.35));
        }
      });
    },
    setLivery,
  };
}

// Build a traffic vehicle clone from GLB proto (hatch, suv, taxi, bus)
export function buildGLBTrafficVehicle(proto, tintHex = null) {
  const clone = proto.root.clone(true);
  if (tintHex !== null) {
    const tint = new THREE.Color(tintHex).lerp(new THREE.Color(0xffffff), 0.38);
    clone.traverse((obj) => {
      if (!obj.isMesh) return;
      const nm = (obj.name || '').toLowerCase();
      if (nm.includes('wheel')) return;
      const m = obj.material.clone();
      enhanceMaterial(m);
      if (m.color) m.color.copy(tint);
      obj.material = m;
    });
  }
  return clone;
}
