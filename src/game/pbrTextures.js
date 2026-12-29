import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0 || 1e-6));
  return t * t * (3 - 2 * t);
}

// Deterministic integer hash for seamless periodic value noise
function hash2(ix, iy, periodX, periodY, seed) {
  const wx = ((ix % periodX) + periodX) % periodX;
  const wy = ((iy % periodY) + periodY) % periodY;
  let h = (wx * 374761393 + wy * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

// Seamless periodic 2D value noise in [0..1]
function periodicNoise(u, v, px, py, seed) {
  const x = u * px;
  const y = v * py;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const n00 = hash2(x0, y0, px, py, seed);
  const n10 = hash2(x0 + 1, y0, px, py, seed);
  const n01 = hash2(x0, y0 + 1, px, py, seed);
  const n11 = hash2(x0 + 1, y0 + 1, px, py, seed);
  return lerp(lerp(n00, n10, sx), lerp(n01, n11, sx), sy);
}

// Seamless periodic multi-octave fBM in [0..1]
function periodicFBM(u, v, baseX, baseY, octaves, seed) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let px = baseX;
  let py = baseY;
  for (let i = 0; i < octaves; i++) {
    sum += amp * periodicNoise(u, v, px, py, seed + i * 97);
    norm += amp;
    amp *= 0.5;
    px *= 2;
    py *= 2;
  }
  return sum / norm;
}

// Seamless periodic 1D value noise (for vertical dirt streaks & longitudinal rail grain)
function periodicNoise1D(t, p, seed) {
  const x = t * p;
  const i0 = Math.floor(x);
  const fx = x - i0;
  const s = fx * fx * (3 - 2 * fx);
  const a = hash2(i0, 0, p, 1, seed);
  const b = hash2(i0 + 1, 0, p, 1, seed);
  return lerp(a, b, s);
}

// Seamless periodic Voronoi cells (for crushed gravel stones & coarse mineral clusters)
function makePeriodicVoronoi(count, seed) {
  const rng = mulberry32(seed);
  const pts = [];
  for (let i = 0; i < count; i++) {
    pts.push({
      x: rng(),
      y: rng(),
      tint: rng(),
      height: 0.45 + rng() * 0.55,
      tiltX: (rng() - 0.5) * 0.9,
      tiltY: (rng() - 0.5) * 0.9,
    });
  }
  return pts;
}

function sampleVoronoi(u, v, pts) {
  let d1 = 999;
  let d2 = 999;
  let best = pts[0];
  let bdx = 0;
  let bdy = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    let dx = u - p.x;
    let dy = v - p.y;
    if (dx > 0.5) dx -= 1;
    else if (dx < -0.5) dx += 1;
    if (dy > 0.5) dy -= 1;
    else if (dy < -0.5) dy += 1;
    const d = Math.hypot(dx, dy);
    if (d < d1) {
      d2 = d1;
      d1 = d;
      best = p;
      bdx = dx;
      bdy = dy;
    } else if (d < d2) {
      d2 = d;
    }
  }
  return { d1, d2, edge: d2 - d1, cell: best, dx: bdx, dy: bdy };
}

function makeCanvas(size) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

function makeTexFromCanvas(canvas, repeatX, repeatY, isColor, anisotropy = 4) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  // Color maps MUST be sRGB; normal, roughness, and metalness stay linear (NoColorSpace)
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// Single-heightfield PBR map generator: builds color (sRGB), normal (linear),
// roughness (linear), and optional metalness (linear) from ONE seamless height array.
function buildPBRFromHeight({
  size,
  height,
  normalStrength = 3.2,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4,
  useMetalness = false,
  shadePixel,
}) {
  const colCanvas = makeCanvas(size);
  const normCanvas = makeCanvas(size);
  const roughCanvas = makeCanvas(size);
  const metalCanvas = useMetalness ? makeCanvas(size) : null;

  const colCtx = colCanvas.getContext('2d');
  const normCtx = normCanvas.getContext('2d');
  const roughCtx = roughCanvas.getContext('2d');
  const metalCtx = metalCanvas ? metalCanvas.getContext('2d') : null;

  const colImg = colCtx.createImageData(size, size);
  const normImg = normCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const metalImg = metalCtx ? metalCtx.createImageData(size, size) : null;

  const cd = colImg.data;
  const nd = normImg.data;
  const rd = roughImg.data;
  const md = metalImg ? metalImg.data : null;

  for (let y = 0; y < size; y++) {
    const yU = (y - 1 + size) % size;
    const yD = (y + 1) % size;
    const v = 1 - y / size; // UV v=0 at bottom edge, v=1 at top edge (CanvasTexture flipY=true)
    const vTopDown = y / size;

    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const p = idx * 4;
      const u = x / size;
      const h = height[idx];

      // Wrapped finite central-difference tangent normal (zero border seam!)
      const hL = height[y * size + ((x - 1 + size) % size)];
      const hR = height[y * size + ((x + 1) % size)];
      const hU = height[yU * size + x];
      const hD = height[yD * size + x];
      let nx = (hL - hR) * normalStrength;
      let ny = (hD - hU) * normalStrength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      nd[p] = Math.round((nx * 0.5 + 0.5) * 255);
      nd[p + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nd[p + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nd[p + 3] = 255;

      const s = shadePixel(x, y, u, v, vTopDown, h, idx);
      cd[p] = Math.round(clamp01(s.r) * 255);
      cd[p + 1] = Math.round(clamp01(s.g) * 255);
      cd[p + 2] = Math.round(clamp01(s.b) * 255);
      cd[p + 3] = 255;

      const rv = Math.round(clamp01(s.rough) * 255);
      rd[p] = rv;
      rd[p + 1] = rv;
      rd[p + 2] = rv;
      rd[p + 3] = 255;

      if (md) {
        const mv = Math.round(clamp01(s.metal ?? 0) * 255);
        md[p] = mv;
        md[p + 1] = mv;
        md[p + 2] = mv;
        md[p + 3] = 255;
      }
    }
  }

  colCtx.putImageData(colImg, 0, 0);
  normCtx.putImageData(normImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  if (metalCtx) metalCtx.putImageData(metalImg, 0, 0);

  return {
    map: makeTexFromCanvas(colCanvas, repeatX, repeatY, true, anisotropy),
    normalMap: makeTexFromCanvas(normCanvas, repeatX, repeatY, false, anisotropy),
    roughnessMap: makeTexFromCanvas(roughCanvas, repeatX, repeatY, false, anisotropy),
    metalnessMap: metalCanvas ? makeTexFromCanvas(metalCanvas, repeatX, repeatY, false, anisotropy) : null,
  };
}

// 1. PAINTED METAL WITH RUST (lower edge rust, seam rust, rivets, downward dirt streaks)
export function createPaintedMetalRustPBR({
  size = 256,
  baseColor = [0.81, 0.84, 0.87],
  baseRough = 0.28,
  baseMetal = 0.62,
  rustAmount = 0.68,
  lowerRust = true,
  seed = 101,
  repeatX = 1,
  repeatY = 1,
} = {}) {
  const n = size * size;
  const height = new Float32Array(n);
  const rustMaskArr = new Float32Array(n);
  const dirtMaskArr = new Float32Array(n);
  const seamArr = new Float32Array(n);

  for (let y = 0; y < size; y++) {
    const v = 1 - y / size; // 0 = lower edge, 1 = upper edge
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;

      // Subtle sheet-metal oil-canning & micro brush grain
      const macro = periodicFBM(u, v, 4, 4, 3, seed);
      const micro = periodicFBM(u, v, 24, 24, 3, seed + 23);

      // Panel seams: 2 vertical seams shifted inside tile so left/right borders tile seamlessly + mid/top/bot seams
      const seamU = (u * 2 + 0.5) % 1;
      const duV = Math.min(seamU, 1 - seamU);
      const vSeam = 1 - smoothstep(0.0, 0.018, duV);
      const hSeamMid = 1 - smoothstep(0.0, 0.013, Math.abs(v - 0.34));
      const hSeamTop = 1 - smoothstep(0.0, 0.014, Math.abs(v - 0.96));
      const hSeamBot = 1 - smoothstep(0.0, 0.014, Math.abs(v - 0.04));
      const seam = Math.max(vSeam, hSeamMid * 0.85, hSeamTop * 0.6, hSeamBot * 0.9);

      // Stamped rivets flanking vertical seams & mid horizontal seam
      let rivet = 0;
      if (duV > 0.028 && duV < 0.056) {
        const rv = ((v * 14) % 1) - 0.5;
        const rd = Math.hypot((duV - 0.042) * 18, rv * 2.2);
        rivet = Math.max(rivet, 1 - smoothstep(0.18, 0.38, rd));
      }
      if (Math.abs(v - 0.38) < 0.016 || Math.abs(v - 0.30) < 0.016) {
        const ru = ((u * 22) % 1) - 0.5;
        const rv2 = Math.abs(v - (v > 0.34 ? 0.38 : 0.30)) / 0.016;
        const rd = Math.hypot(ru * 2.6, rv2);
        rivet = Math.max(rivet, 1 - smoothstep(0.32, 0.65, rd));
      }

      // Rust patches: concentrated near LOWER EDGE (v low) & along SEAMS, finely broken up
      const rustNoise = periodicFBM(u, v, 10, 10, 4, seed + 55);
      const rustFine = periodicFBM(u, v, 32, 32, 3, seed + 89);
      const lowerBias = lowerRust ? Math.pow(clamp01(1 - v / 0.22), 1.8) * 0.86 : 0;
      const seamBias = (1 - smoothstep(0.0, 0.075, duV)) * 0.52 +
        (lowerRust ? (1 - smoothstep(0.0, 0.06, Math.abs(v - 0.34))) * 0.28 : 0);
      const rustRaw = (lowerBias + seamBias) * rustAmount + (rustNoise - 0.52) * 0.62 + (rustFine - 0.5) * 0.32;
      const rust = smoothstep(0.28, 0.54, rustRaw) * clamp01((lowerBias + seamBias) * 2.6 + (rustNoise - 0.56) * 0.5);

      // Vertical downward dirt / rain streaks bleeding down from top & mid drip seam
      const streakCol = periodicNoise1D(u, 32, seed + 131);
      const streakColFine = periodicNoise1D(u, 72, seed + 173);
      const streakVal = streakCol * 0.6 + streakColFine * 0.4;
      const topDrip = clamp01((v - 0.35) / 0.65);
      const midDrip = v < 0.35 ? clamp01(1 - (0.34 - v) / 0.34) : 0;
      const streakLen = smoothstep(0.46, 0.86, streakVal) * Math.max(Math.pow(topDrip, 0.85) * 0.45, Math.pow(midDrip, 0.65) * 0.58);
      const lowerSplash = lowerRust ? Math.pow(clamp01(1 - v / 0.18), 1.4) * (0.35 + 0.45 * rustNoise) : 0;
      const dirt = clamp01((streakLen * 0.6 + lowerSplash * 0.55) * (0.55 + 0.45 * rustAmount));

      // Single unified heightfield: paint dips slightly at seams, rivets rise, rust BLISTERS & RAISES!
      const h = clamp01(
        0.42 +
        (macro - 0.5) * 0.05 +
        (micro - 0.5) * 0.025 -
        seam * 0.14 +
        rivet * 0.12 +
        rust * (0.14 + rustFine * 0.18) +
        dirt * 0.015
      );

      height[idx] = h;
      rustMaskArr[idx] = rust;
      dirtMaskArr[idx] = dirt;
      seamArr[idx] = seam;
    }
  }

  return buildPBRFromHeight({
    size,
    height,
    normalStrength: 4.5,
    repeatX,
    repeatY,
    useMetalness: true,
    shadePixel(x, y, u, v, vTopDown, h, idx) {
      const rust = rustMaskArr[idx];
      const dirt = dirtMaskArr[idx];
      const seam = seamArr[idx];
      const grain = periodicFBM(u, v, 20, 20, 3, seed + 211);

      // Painted metal base with slight panel variation
      let r = baseColor[0] * (0.94 + 0.09 * h);
      let g = baseColor[1] * (0.94 + 0.09 * h);
      let b = baseColor[2] * (0.94 + 0.09 * h);

      // Dark crevice AO in seams
      const seamAO = 1 - seam * 0.48;
      r *= seamAO;
      g *= seamAO;
      b *= seamAO;

      // Downward grime/dirt streaks
      r = lerp(r, 0.27, dirt * 0.56);
      g = lerp(g, 0.24, dirt * 0.56);
      b = lerp(b, 0.19, dirt * 0.56);

      // Rust color ramps from bright orange oxide to deep crusted brown-red (raised & rough!)
      const rustR = lerp(0.32, 0.62, grain);
      const rustG = lerp(0.14, 0.27, grain);
      const rustB = lerp(0.08, 0.12, grain);
      r = lerp(r, rustR, rust);
      g = lerp(g, rustG, rust);
      b = lerp(b, rustB, rust);

      // Roughness: smooth paint (0.28), gritty dirt streaks (0.76), crusty raised rust (0.92)!
      let rough = baseRough + (h - 0.42) * 0.18;
      rough = lerp(rough, 0.78, dirt * 0.72);
      rough = lerp(rough, 0.86 + grain * 0.1, rust);

      // Metalness: metallic paint, completely non-metallic dirt/rust!
      let metal = baseMetal;
      metal = lerp(metal, 0.18, dirt * 0.65);
      metal = lerp(metal, 0.04, rust);

      return { r, g, b, rough, metal };
    },
  });
}

// 2. STEEL RAILS (bright wheel-rubbed polished crown at v=0/1, rusty pitted sides/foot)
export function createSteelRailsPBR({ size = 256, repeatX = 28, repeatY = 1, seed = 202 } = {}) {
  const n = size * size;
  const height = new Float32Array(n);
  const polishArr = new Float32Array(n);
  const rustArr = new Float32Array(n);

  for (let y = 0; y < size; y++) {
    const v = 1 - y / size; // On TubeGeometry: v=0 / v=1 is EXACT TOP where wheels rub!
    // Periodic distance from top center (0 or 1)
    const distTop = Math.min(v, 1 - v);
    const polishBase = 1 - smoothstep(0.055, 0.16, distTop);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;

      // Longitudinal brushed wear streaks along track direction (u)
      const streak = periodicNoise1D(v, 48, seed) * 0.55 + periodicNoise1D(v, 96, seed + 17) * 0.45;
      const microU = periodicFBM(u, v, 32, 8, 3, seed + 41);
      const pit = periodicFBM(u, v, 14, 14, 4, seed + 79);

      // Slight waviness at edge of polished wheel-contact band
      const edgeNoise = (periodicNoise1D(u, 18, seed + 111) - 0.5) * 0.025;
      const polish = clamp01(1 - smoothstep(0.055, 0.15, distTop + edgeNoise));
      const rust = clamp01((1 - polish) * smoothstep(0.26, 0.68, pit + (1 - polishBase) * 0.25));

      // Height: polished railhead is slightly smoother & burnished; sides are pitted & crusty with rust!
      const h = clamp01(
        0.52 +
        polish * (0.08 + (streak - 0.5) * 0.02) +
        (1 - polish) * ((microU - 0.5) * 0.16 - (1 - pit) * 0.16 + rust * 0.2)
      );

      height[idx] = h;
      polishArr[idx] = polish;
      rustArr[idx] = rust;
    }
  }

  return buildPBRFromHeight({
    size,
    height,
    normalStrength: 3.4,
    repeatX,
    repeatY,
    useMetalness: true,
    shadePixel(x, y, u, v, vTopDown, h, idx) {
      const polish = polishArr[idx];
      const rust = rustArr[idx];
      const fine = periodicFBM(u, v, 24, 10, 2, seed + 151);

      // Dark oxidized rolled steel on web/foot
      let r = 0.26 + fine * 0.08;
      let g = 0.23 + fine * 0.07;
      let b = 0.21 + fine * 0.06;

      // Crusty orange-brown rail rust on sides & lower flange
      r = lerp(r, 0.44 + fine * 0.14, rust * 0.85);
      g = lerp(g, 0.21 + fine * 0.07, rust * 0.85);
      b = lerp(b, 0.11 + fine * 0.04, rust * 0.85);

      // Gleaming wheel-rubbed steel crown
      r = lerp(r, 0.78 + h * 0.08, polish);
      g = lerp(g, 0.81 + h * 0.08, polish);
      b = lerp(b, 0.85 + h * 0.07, polish);

      let rough = lerp(0.58, 0.88, rust);
      rough = lerp(rough, 0.15 + (1 - h) * 0.07, polish);

      let metal = lerp(0.68, 0.06, rust);
      metal = lerp(metal, 0.96, polish);

      return { r, g, b, rough, metal };
    },
  });
}

// 3. GRAVEL / CRUSHED BALLAST (seamless periodic Voronoi stones with dusty crevices)
export function createGravelPBR({ size = 256, repeatX = 1, repeatY = 1, seed = 303, tint = [1, 1, 1] } = {}) {
  const n = size * size;
  const height = new Float32Array(n);
  const stoneTint = new Float32Array(n);
  const creviceArr = new Float32Array(n);

  const coarsePts = makePeriodicVoronoi(145, seed);
  const finePts = makePeriodicVoronoi(260, seed + 47);

  for (let y = 0; y < size; y++) {
    const v = 1 - y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;

      const vc = sampleVoronoi(u, v, coarsePts);
      const vf = sampleVoronoi(u, v, finePts);
      const grit = periodicFBM(u, v, 36, 36, 3, seed + 91);

      // Fine angular crushed ballast rock profile with natural dark grit gaps
      const bevelC = smoothstep(0.0, 0.016, vc.edge);
      const facetC = vc.cell.height * (0.72 + clamp01(vc.dx * vc.cell.tiltX + vc.dy * vc.cell.tiltY + 0.35) * 0.32);
      const stoneC = bevelC * facetC;

      const bevelF = smoothstep(0.0, 0.011, vf.edge);
      const stoneF = bevelF * vf.cell.height * 0.7;

      const mixH = stoneC * 0.64 + stoneF * 0.36 + (grit - 0.5) * 0.22;
      const h = clamp01(mixH);

      height[idx] = h;
      stoneTint[idx] = lerp(vc.cell.tint, vf.cell.tint, 0.3);
      creviceArr[idx] = 1 - clamp01(Math.max(bevelC, bevelF * 0.7));
    }
  }

  return buildPBRFromHeight({
    size,
    height,
    normalStrength: 6.2,
    repeatX,
    repeatY,
    shadePixel(x, y, u, v, vTopDown, h, idx) {
      const st = stoneTint[idx];
      const crev = creviceArr[idx];
      const dust = periodicFBM(u, v, 10, 10, 3, seed + 157);

      // Warm Aravalli granite / buff quartzite ballast mix
      let r = lerp(0.38, 0.62, st);
      let g = lerp(0.35, 0.57, st);
      let b = lerp(0.31, 0.50, st);

      // Slight dusty warm undertone in crevices + deep cavity AO
      const ao = lerp(0.42, 1.08, clamp01(h * 1.15));
      r = lerp(r * ao, 0.34, crev * 0.55) * tint[0];
      g = lerp(g * ao, 0.31, crev * 0.55) * tint[1];
      b = lerp(b * ao, 0.26, crev * 0.55) * tint[2];

      // Subtle dry dust patch brightness
      const d = (dust - 0.5) * 0.1;
      r += d;
      g += d * 0.92;
      b += d * 0.8;

      // Exposed rock crowns slightly smoother (0.70); dusty crevices ultra-matte (0.95)
      const rough = lerp(0.95, 0.68, clamp01(h * 1.1 - crev * 0.3));
      return { r, g, b, rough };
    },
  });
}

// 4. ASPHALT (seamless aggregate heightfield, tire-track polish, cracks, optional lane paint)
export function createAsphaltPBR({
  size = 256,
  withMarkings = true,
  repeatX = 1,
  repeatY = 1,
  seed = 404,
} = {}) {
  const n = size * size;
  const height = new Float32Array(n);
  const trackArr = new Float32Array(n);
  const crackArr = new Float32Array(n);
  const dustArr = new Float32Array(n);
  const paintArr = new Float32Array(n); // 0=none, 1=white, 2=amber

  for (let y = 0; y < size; y++) {
    const v = 1 - y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;

      const macro = periodicFBM(u, v, 4, 4, 3, seed);
      const med = periodicFBM(u, v, 16, 16, 3, seed + 31);
      const agg = periodicFBM(u, v, 48, 48, 2, seed + 67);
      const speckle = hash2(x, y, size, size, seed + 109);

      // Meandering hairline tar crack wrapping seamlessly
      const crkWave = periodicNoise1D(u, 6, seed + 149) * 0.08;
      const crkDist = Math.abs(((v + crkWave + 0.38) % 1) - 0.5);
      const crkBreak = smoothstep(0.32, 0.58, periodicFBM(u, v, 6, 6, 2, seed + 163));
      const crack = (1 - smoothstep(0.0, 0.009, crkDist)) * crkBreak * 0.85;

      // Tire track wear bands & dusty shoulders on marked roads
      let track = 0;
      let dust = 0;
      let paint = 0;
      if (withMarkings) {
        const bands = [0.215, 0.361, 0.639, 0.785];
        for (let b = 0; b < bands.length; b++) {
          const d = Math.abs(u - bands[b]);
          track = Math.max(track, 1 - smoothstep(0.02, 0.075, d));
        }
        // Subtle outer shoulder sandstone dust
        dust = Math.max(
          1 - smoothstep(0.0, 0.11, u),
          1 - smoothstep(0.0, 0.11, 1 - u)
        ) * (0.55 + 0.45 * med);

        // Worn lane markings (slightly raised paint that chips over low crevices!)
        const chip = smoothstep(0.28, 0.44, med * 0.4 + agg * 0.6);
        const onWhiteEdge = Math.abs(u - 0.052) < 0.009 || Math.abs(u - 0.948) < 0.009;
        const onDash = (Math.abs(u - 0.266) < 0.006 || Math.abs(u - 0.734) < 0.006) && ((v * 4) % 1) < 0.46;
        const onAmber = Math.abs(u - 0.488) < 0.006 || Math.abs(u - 0.512) < 0.006;
        if ((onWhiteEdge || onDash) && chip > 0.25) paint = 1;
        else if (onAmber && chip > 0.25) paint = 2;
      }

      // Single unified asphalt heightfield
      const baseH =
        0.5 +
        (macro - 0.5) * 0.14 +
        (med - 0.5) * 0.18 +
        (agg - 0.5) * 0.34 +
        (speckle - 0.5) * 0.16;
      const h = clamp01(
        baseH -
        track * 0.06 -
        crack * 0.32 +
        (paint > 0 ? 0.065 : 0)
      );

      height[idx] = h;
      trackArr[idx] = track;
      crackArr[idx] = crack;
      dustArr[idx] = dust;
      paintArr[idx] = paint;
    }
  }

  return buildPBRFromHeight({
    size,
    height,
    normalStrength: 3.6,
    repeatX,
    repeatY,
    shadePixel(x, y, u, v, vTopDown, h, idx) {
      const track = trackArr[idx];
      const crack = crackArr[idx];
      const dust = dustArr[idx];
      const paint = paintArr[idx];
      const mineral = hash2(x, y, size, size, seed + 227);

      // Realistic dark warm charcoal asphalt aggregate
      let lum = 0.14 + h * 0.11 + (mineral > 0.9 ? 0.05 : 0);
      let r = lum * 1.02;
      let g = lum * 0.99;
      let b = lum * 1.01;

      // Rubber-burnished darker tire tracks
      r *= 1 - track * 0.24;
      g *= 1 - track * 0.24;
      b *= 1 - track * 0.22;

      // Sealed hairline tar cracks
      r = lerp(r, 0.06, crack);
      g = lerp(g, 0.06, crack);
      b = lerp(b, 0.065, crack);

      // Fine dusty sandstone drift along shoulders
      r = lerp(r, 0.58, dust * 0.45);
      g = lerp(g, 0.43, dust * 0.45);
      b = lerp(b, 0.33, dust * 0.45);

      // Crisp road markings
      if (paint === 1) {
        r = lerp(r, 0.86, 0.88);
        g = lerp(g, 0.84, 0.88);
        b = lerp(b, 0.79, 0.88);
      } else if (paint === 2) {
        r = lerp(r, 0.86, 0.88);
        g = lerp(g, 0.64, 0.88);
        b = lerp(b, 0.22, 0.88);
      }

      // Roughness: polished tire bands (0.56), dry aggregate (0.86-0.94), dusty shoulders (0.95), paint (0.72)
      let rough = lerp(0.94, 0.74, clamp01(h));
      rough = lerp(rough, 0.54, track * 0.72);
      rough = lerp(rough, 0.42, crack * 0.65); // glossy tar sealant
      rough = lerp(rough, 0.95, dust);
      if (paint > 0) rough = 0.72;

      return { r, g, b, rough };
    },
  });
}

// 5. GRASS (seamless organic soil/thatch troughs + lush blade tufts)
export function createGrassPBR({
  size = 256,
  repeatX = 1,
  repeatY = 1,
  seed = 505,
  neutralForVertexColor = false,
} = {}) {
  const n = size * size;
  const height = new Float32Array(n);
  const tuftArr = new Float32Array(n);
  const soilArr = new Float32Array(n);

  for (let y = 0; y < size; y++) {
    const v = 1 - y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;

      const patch = periodicFBM(u, v, 5, 5, 3, seed);
      const clump = periodicFBM(u, v, 14, 14, 3, seed + 37);
      const blades = periodicFBM(u, v, 42, 42, 2, seed + 71);
      const tip = hash2(x, y, size, size, seed + 123);

      const soil = 1 - smoothstep(0.22, 0.54, patch * 0.55 + clump * 0.45);
      const h = clamp01(
        0.16 +
        (1 - soil) * 0.34 +
        clump * 0.24 +
        blades * 0.22 +
        tip * 0.08
      );

      height[idx] = h;
      tuftArr[idx] = clamp01(patch * 0.5 + clump * 0.5);
      soilArr[idx] = soil;
    }
  }

  return buildPBRFromHeight({
    size,
    height,
    normalStrength: 4.8,
    repeatX,
    repeatY,
    shadePixel(x, y, u, v, vTopDown, h, idx) {
      const tuft = tuftArr[idx];
      const soil = soilArr[idx];

      if (neutralForVertexColor) {
        // Light neutral organic relief so terrainMesh vertex colors (sand, lush green, cliff rock) stay accurate!
        const l = lerp(0.72, 1.0, h);
        const r = l * (1.0 + soil * 0.04);
        const g = l * (1.0 + (1 - soil) * 0.04);
        const b = l * 0.96;
        const rough = lerp(0.96, 0.78, h);
        return { r, g, b, rough };
      }

      // Rich natural grass: olive-yellow sunlit tips, deep emerald shadows, warm damp soil in crevices
      let r = lerp(0.14, 0.30, tuft * 0.6 + h * 0.4);
      let g = lerp(0.26, 0.46, tuft * 0.4 + h * 0.6);
      let b = lerp(0.09, 0.17, h);

      // Damp earth/thatch peeking through low gaps
      r = lerp(r, 0.28, soil * 0.65);
      g = lerp(g, 0.24, soil * 0.65);
      b = lerp(b, 0.16, soil * 0.65);

      // Dry tips slightly softer; soil & damp troughs matte
      const rough = lerp(0.96, 0.74, clamp01(h - soil * 0.35));
      return { r, g, b, rough };
    },
  });
}

// Subtle weathered concrete PBR (used on metro viaduct piers & platforms so zero flat surfaces sit beside the train)
export function createWeatheredConcretePBR({ size = 256, repeatX = 1, repeatY = 1, seed = 606, dark = false } = {}) {
  const n = size * size;
  const height = new Float32Array(n);
  const streakArr = new Float32Array(n);
  const seamArr = new Float32Array(n);

  for (let y = 0; y < size; y++) {
    const v = 1 - y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const macro = periodicFBM(u, v, 5, 5, 3, seed);
      const fine = periodicFBM(u, v, 24, 24, 3, seed + 29);
      const streak = smoothstep(0.45, 0.85, periodicNoise1D(u, 22, seed + 77)) * clamp01(1 - Math.abs(v - 0.65) * 1.1);
      const seamU = (u * 2 + 0.5) % 1;
      const seam = 1 - smoothstep(0.0, 0.015, Math.min(seamU, 1 - seamU));
      height[idx] = clamp01(0.5 + (macro - 0.5) * 0.18 + (fine - 0.5) * 0.2 - seam * 0.22);
      streakArr[idx] = streak;
      seamArr[idx] = seam;
    }
  }

  return buildPBRFromHeight({
    size,
    height,
    normalStrength: 3.0,
    repeatX,
    repeatY,
    shadePixel(x, y, u, v, vTopDown, h, idx) {
      const base = dark ? 0.30 : 0.68;
      let lum = base * (0.86 + h * 0.26);
      lum *= 1 - seamArr[idx] * 0.35;
      lum *= 1 - streakArr[idx] * 0.26;
      const rough = lerp(0.95, 0.78, clamp01(h - streakArr[idx] * 0.25));
      return { r: lum * 1.01, g: lum * 0.99, b: lum * 0.95, rough };
    },
  });
}
