import * as THREE from 'three';

export const TIME_PRESETS = {
  overcast: {
    label: 'Overcast',
    zenith: 0x7c8997,
    mid: 0xaab4be,
    horizon: 0xd0d6dc,
    sunColor: 0xeef3f7,
    sunIntensity: 1.55,
    sunDir: new THREE.Vector3(0.42, 0.72, 0.55).normalize(),
    hemiSky: 0xcad4de,
    hemiGround: 0x6c7066,
    hemiIntensity: 1.25,
    fillIntensity: 0.0,
    fogColor: 0xc6cdd4,
    fogDensity: 0.00072,
    exposure: 1.04,
    waterTint: 0x3b5963,
    overcast: 1.0,
    shadowRadius: 4.0,
  },
  morning: {
    label: 'Morning',
    zenith: 0x3b72b5,
    mid: 0x8dbce6,
    horizon: 0xf7e3cc,
    sunColor: 0xfff1d6,
    sunIntensity: 2.35,
    sunDir: new THREE.Vector3(0.55, 0.42, 0.72).normalize(),
    hemiSky: 0xbad6f5,
    hemiGround: 0xb98a6f,
    hemiIntensity: 1.05,
    fillIntensity: 0.45,
    fogColor: 0xecd9c5,
    fogDensity: 0.00072,
    exposure: 1.02,
    waterTint: 0x246f78,
    overcast: 0.0,
    shadowRadius: 2.0,
  },
  golden: {
    label: 'Golden',
    zenith: 0x2c4b7d,
    mid: 0xc27b68,
    horizon: 0xf5be82,
    sunColor: 0xffd291,
    sunIntensity: 2.65,
    sunDir: new THREE.Vector3(0.76, 0.25, 0.60).normalize(),
    hemiSky: 0xf2c79d,
    hemiGround: 0x8f5542,
    hemiIntensity: 0.92,
    fillIntensity: 0.45,
    fogColor: 0xe6b68b,
    fogDensity: 0.00084,
    exposure: 1.06,
    waterTint: 0x1e5c63,
    overcast: 0.0,
    shadowRadius: 2.0,
  },
  sunset: {
    label: 'Sunset',
    zenith: 0x1c254a,
    mid: 0x9b4b4f,
    horizon: 0xf2935c,
    sunColor: 0xff9e5e,
    sunIntensity: 2.4,
    sunDir: new THREE.Vector3(0.86, 0.14, 0.49).normalize(),
    hemiSky: 0xd98a73,
    hemiGround: 0x5c332d,
    hemiIntensity: 0.78,
    fillIntensity: 0.35,
    fogColor: 0xc97b5d,
    fogDensity: 0.00096,
    exposure: 1.0,
    waterTint: 0x16414a,
    overcast: 0.0,
    shadowRadius: 2.0,
  },
};

export function createSkySystem(scene, renderer) {
  const initPreset = TIME_PRESETS.overcast;
  const uniforms = {
    uZenith: { value: new THREE.Color(initPreset.zenith) },
    uMid: { value: new THREE.Color(initPreset.mid) },
    uHorizon: { value: new THREE.Color(initPreset.horizon) },
    uSunColor: { value: new THREE.Color(initPreset.sunColor) },
    uSunDir: { value: initPreset.sunDir.clone() },
    uOvercast: { value: initPreset.overcast },
  };

  const skyGeo = new THREE.SphereGeometry(2800, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uOvercast;
      varying vec3 vWorldDir;

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.22, 0.88, h));

        // Subtle atmospheric haze below horizon
        if (d.y < 0.0) {
          col = mix(uHorizon, uMid * 0.55, clamp(-d.y * 4.0, 0.0, 1.0));
        }

        float sunDot = max(dot(d, normalize(uSunDir)), 0.0);

        // Clear/golden sky sun disk vs diffused overcast stratus cloud deck
        float halo = pow(sunDot, mix(12.0, 3.0, uOvercast)) * mix(0.38, 0.22, uOvercast);
        float glow = pow(sunDot, 96.0) * 0.65 * (1.0 - uOvercast);
        float disk = smoothstep(0.9985, 0.9994, sunDot) * 2.1 * (1.0 - uOvercast);
        col += uSunColor * (halo + glow + disk);

        // Layered horizontal overcast stratus cloud blanket (planar projection prevents vertical stripes!)
        vec2 skyUV = d.xz / (h + 0.28);
        float c1 = sin(skyUV.x * 2.1 + skyUV.y * 1.3) * cos(skyUV.y * 1.9 - skyUV.x * 1.4);
        float c2 = sin(skyUV.x * 4.7 - skyUV.y * 3.8 + 1.2) * cos(skyUV.y * 4.1 + skyUV.x * 3.2);
        float c3 = sin(skyUV.x * 9.3 + skyUV.y * 7.6 + 2.4) * 0.5 + 0.5;
        float cloudNoise = (c1 * 0.5 + c2 * 0.3 + c3 * 0.2) * 0.5 + 0.5;
        vec3 overcastCol = mix(uZenith * 0.90, vec3(0.89, 0.91, 0.93), smoothstep(0.18, 0.86, cloudNoise));
        col = mix(col, overcastCol, uOvercast * smoothstep(0.02, 0.28, h) * 0.52);

        // Soft wispy Rajasthani horizon clouds (for clear presets)
        float cloudBand = exp(-pow((h - 0.19) * 5.2, 2.0));
        float wave = sin(d.x * 11.0 + d.z * 7.0) * cos(d.z * 13.0 - d.x * 5.0);
        float puff = smoothstep(0.15, 0.72, wave * 0.5 + 0.5) * cloudBand * 0.18 * (1.0 - uOvercast);
        col = mix(col, uHorizon + uSunColor * 0.25, puff);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  // Lights
  const hemiLight = new THREE.HemisphereLight(
    initPreset.hemiSky,
    initPreset.hemiGround,
    initPreset.hemiIntensity
  );
  scene.add(hemiLight);

  // One soft sun with shadows
  const sunLight = new THREE.DirectionalLight(
    initPreset.sunColor,
    initPreset.sunIntensity
  );
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.radius = initPreset.shadowRadius;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 380;
  const sc = 95;
  sunLight.shadow.camera.left = -sc;
  sunLight.shadow.camera.right = sc;
  sunLight.shadow.camera.top = sc;
  sunLight.shadow.camera.bottom = -sc;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  // Soft warm rim fill (disabled in overcast mode so only one soft sun + sky env map lights the scene)
  const fillLight = new THREE.DirectionalLight(0xf6b99c, initPreset.fillIntensity);
  fillLight.position.set(-120, 60, -100);
  scene.add(fillLight);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  let envRT = null;
  let currentSunDir = initPreset.sunDir.clone();

  function applyPreset(name) {
    const p = TIME_PRESETS[name] || TIME_PRESETS.overcast;
    uniforms.uZenith.value.setHex(p.zenith);
    uniforms.uMid.value.setHex(p.mid);
    uniforms.uHorizon.value.setHex(p.horizon);
    uniforms.uSunColor.value.setHex(p.sunColor);
    uniforms.uSunDir.value.copy(p.sunDir);
    uniforms.uOvercast.value = p.overcast ?? 0.0;
    currentSunDir.copy(p.sunDir);

    sunLight.color.setHex(p.sunColor);
    sunLight.intensity = p.sunIntensity;
    sunLight.shadow.radius = p.shadowRadius ?? 2.0;
    hemiLight.color.setHex(p.hemiSky);
    hemiLight.groundColor.setHex(p.hemiGround);
    hemiLight.intensity = p.hemiIntensity;
    fillLight.intensity = p.fillIntensity ?? 0.0;

    scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);
    renderer.toneMappingExposure = p.exposure;

    // Build crisp PMREM environment map directly from the sky shader dome
    const envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), skyMat);
    envScene.add(envSky);
    if (envRT) envRT.dispose();
    envRT = pmrem.fromScene(envScene, p.overcast ? 0.04 : 0.02);
    scene.environment = envRT.texture;
    envSky.geometry.dispose();

    return p;
  }

  function updateSunTarget(pos) {
    skyMesh.position.set(pos.x, 0, pos.z);
    sunLight.target.position.copy(pos);
    sunLight.position.copy(pos).addScaledVector(currentSunDir, 180);
  }

  applyPreset('overcast');

  return { skyMesh, sunLight, hemiLight, applyPreset, updateSunTarget, getSunDir: () => currentSunDir };
}
