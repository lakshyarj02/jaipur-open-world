import * as THREE from 'three';

export const WATER_Y = -1.8;
export const WORLD_BOUNDS = { minX: -540, maxX: 540, minZ: -960, maxZ: 900 };

// Man Sagar Lake oval basin (east of Jal Mahal causeway)
export const LAKE = {
  cx: 245,
  cz: -360,
  rx: 185,
  rz: 205,
};

// All true circular roundabouts (straight roads & curbs stop cleanly outside outerR!)
export const CIRCLES = [
  { id: 'badi_chaupar_circle', cx: 0, cz: 210, innerR: 13.0, outerR: 25.0, y: 0.0, hasFountain: true },
  { id: 'albert_circle',       cx: 0, cz: 390, innerR: 14.0, outerR: 26.0, y: 0.0, hasFountain: false },
  { id: 'jawahar_circle',      cx: 0, cz: 720, innerR: 30.0, outerR: 42.0, y: 0.0, hasFountain: true },
];

// Clean 4-way & T-junction asphalt discs (no jagged corners or overlapping yellow stripes!)
export const JUNCTIONS = [
  { cx: 0,    cz: 0,    r: 13.5, y: 0.0 },   // Hawa Mahal Plaza / Tripolia
  { cx: -182, cz: 0,    r: 13.2, y: 0.0 },   // City Palace East Gate
  { cx: 182,  cz: 0,    r: 12.8, y: 0.0 },   // East Royal Hub
  { cx: -182, cz: 210,  r: 12.8, y: 0.0 },   // West Chaupar
  { cx: 182,  cz: 210,  r: 12.8, y: 0.0 },   // East Chaupar
  { cx: 10,   cz: -200, r: 12.2, y: 0.0 },   // Jorawar South Connector (strictly clear of Jorawar Gate!)
  { cx: 182,  cz: -165, r: 12.0, y: 0.0 },   // North East Connector
  { cx: 0,    cz: 585,  r: 13.5, y: 0.0 },   // JLN Marg South Merge
  { cx: 0,    cz: 650,  r: 12.8, y: 0.0 },   // WTP Branch Junction
  { cx: 268,  cz: -725, r: 13.5, y: 40.0 },  // Amer Fort Suraj Pol Y-Junction!
];

// 10 Iconic Discoverable Jaipur Landmarks (Hawa Mahal -> Patrika Gate -> World Trade Park -> Amer Fort!)
export const LANDMARKS = [
  {
    id: 'hawa_mahal',
    name: 'Hawa Mahal',
    subtitle: 'Palace of Winds',
    tag: 'PINK CITY',
    color: '#e06b58',
    x: -22, y: 0, z: -38,
    spawn: { x: 0, y: 0, z: 22, heading: Math.PI },
    discoverR: 48,
    plaza: { cx: -22, cz: -38, rx: 14, rz: 28, y: 0 },
    desc: '1799 mein Maharaja Sawai Pratap Singh dwara banwaya gaya 5-manzila honeycomb mahal — 953 jharokhon se thandi hawa aati hai.',
  },
  {
    id: 'badi_chaupar',
    name: 'Badi Chaupar',
    subtitle: 'Grand City Square',
    tag: 'HERITAGE PLAZA',
    color: '#f0a43b',
    x: 0, y: 0, z: 210,
    spawn: { x: 0, y: 0, z: 248, heading: Math.PI },
    discoverR: 44,
    plaza: { cx: 0, cz: 210, rx: 30, rz: 30, y: 0 },
    desc: 'Jaipur ke iconic walled city ka sabse bada chaupar — charo taraf pink sandstone bazaar aur beech mein heritage fountain pavilion.',
  },
  {
    id: 'city_palace',
    name: 'City Palace & Jantar Mantar',
    subtitle: 'Royal Court & Observatory',
    tag: 'ROYAL HERITAGE',
    color: '#d97f4a',
    x: -242, y: 0, z: 0,
    spawn: { x: -196, y: 0, z: 0, heading: -Math.PI / 2 },
    discoverR: 60,
    plaza: { cx: -244, cz: 0, rx: 52, rz: 64, y: 0 },
    desc: 'Chandra Mahal ka shahi courtyard aur pass hi Samrat Yantra — duniya ka sabse bada patthar ka sundial (Jantar Mantar).',
  },
  {
    id: 'albert_hall',
    name: 'Albert Hall Museum',
    subtitle: 'Ram Niwas Garden',
    tag: 'INDO-SARACENIC',
    color: '#e5b869',
    x: 0, y: 0, z: 468,
    spawn: { x: 0, y: 0, z: 416, heading: 0 },
    discoverR: 58,
    plaza: { cx: 0, cz: 472, rx: 68, rz: 58, y: 0 },
    desc: 'Ram Niwas Garden ke beech sthit Rajasthan ka sabse purana museum — Indo-Saracenic domes aur bhavya arches ka shandar namuna.',
  },
  {
    id: 'patrika_gate',
    name: 'Patrika Gate',
    subtitle: 'Jawahar Circle Rainbow Gate',
    tag: 'SOUTH JAIPUR',
    color: '#d93d7a',
    x: 0, y: 0, z: 720,
    spawn: { x: 0, y: 0, z: 660, heading: 0 },
    discoverR: 58,
    plaza: { cx: 0, cz: 720, rx: 56, rz: 56, y: 0 },
    desc: 'Jawahar Circle par bana world-famous rainbow painted 9-arch gateway — Rajasthan ki kala aur sanskriti ka zinda prateek.',
  },
  {
    id: 'wtp',
    name: 'World Trade Park',
    subtitle: 'Malviya Nagar Icon',
    tag: 'MODERN JAIPUR',
    color: '#38a3d1',
    x: 142, y: 0, z: 650,
    spawn: { x: 74, y: 0, z: 650, heading: Math.PI / 2 },
    discoverR: 58,
    plaza: { cx: 146, cz: 650, rx: 54, rz: 50, y: 0 },
    desc: 'Jaipur ka iconic modern blue-glass twin tower mall, jiska futuristic skywalk bridge poore plaza ke upar tairta hua dikhta hai.',
  },
  {
    id: 'jal_mahal',
    name: 'Jal Mahal',
    subtitle: 'Man Sagar Water Palace',
    tag: 'LAKESIDE',
    color: '#2ea6a6',
    x: 185, y: 0.8, z: -360,
    spawn: { x: 74, y: 0.8, z: -360, heading: Math.PI / 2 - 0.12 },
    discoverR: 138,
    plaza: { cx: 74, cz: -360, rx: 14, rz: 84, y: 0.8 },
    desc: 'Man Sagar jheel ke beech tairta hua Rajput mahal — 4 kone mein chhatri towers aur beech mein chameli bagh terrace.',
  },
  {
    id: 'nahargarh',
    name: 'Nahargarh Fort',
    subtitle: 'Aravalli Skyline Overlook',
    tag: 'HILLTOP FORT',
    color: '#c9884f',
    x: -310, y: 54, z: -430,
    spawn: { x: -298, y: 54, z: -412, heading: Math.PI + 0.56 },
    discoverR: 60,
    plaza: { cx: -322, cz: -468, rx: 42, rz: 28, y: 54 },
    desc: 'Aravalli pahadi ki choti par sthit Nahargarh kila — yahan se pure Pink City ka sunset panorama dikhta hai.',
  },
  {
    id: 'jaigarh',
    name: 'Jaigarh Fort',
    subtitle: 'Home of Jaivana Cannon',
    tag: 'CITADEL RIDGE',
    color: '#b87642',
    x: 45, y: 66, z: -760,
    spawn: { x: 45, y: 66, z: -726, heading: Math.PI },
    discoverR: 58,
    plaza: { cx: 45, cz: -778, rx: 42, rz: 30, y: 66 },
    desc: 'Amer se upar Aravalli ridge par bana ajey kila, jahan vishv ki sabse badi pahiye wali top "Jaivana" maujood hai.',
  },
  {
    id: 'amer_fort',
    name: 'Amer Fort',
    subtitle: 'Suraj Pol & Sheesh Mahal',
    tag: 'GRAND CITADEL',
    color: '#f5ca74',
    x: 270, y: 40, z: -745,
    spawn: { x: 256, y: 40, z: -692, heading: Math.PI - 0.16 },
    discoverR: 66,
    plaza: { cx: 276, cz: -778, rx: 48, rz: 34, y: 40 },
    desc: 'Honey-yellow sandstone se bana iconic Amber Fort — Suraj Pol, Ganesh Pol aur chamatkari Sheesh Mahal ke liye prasiddh.',
  },
];

// ALL 11 Authentic Jaipur Metro Pink Line Stations (Mansarovar -> Badi Chaupar!)
// Positioned on a clean elevated viaduct (y = 10.5m) with station stairs placed cleanly beside roads!
export const METRO_STATIONS = [
  { id: 'mansarovar',        name: 'Mansarovar',        code: 'M1',  x: -440, z: 330, boardOff: [0, 14] },
  { id: 'new_aatish_market', name: 'New Aatish Market', code: 'M2',  x: -378, z: 272, boardOff: [0, 14] },
  { id: 'vivek_vihar',       name: 'Vivek Vihar',       code: 'M3',  x: -322, z: 218, boardOff: [0, 14] },
  { id: 'shyam_nagar',       name: 'Shyam Nagar',       code: 'M4',  x: -274, z: 168, boardOff: [14, 0] },
  { id: 'ram_nagar',         name: 'Ram Nagar',         code: 'M5',  x: -252, z: 118, boardOff: [14, 0] },
  { id: 'civil_lines',       name: 'Civil Lines',       code: 'M6',  x: -206, z: 96,  boardOff: [0, 14] },
  { id: 'railway_station',   name: 'Railway Station',   code: 'M7',  x: -146, z: 96,  boardOff: [0, 14] },
  { id: 'sindhi_camp',       name: 'Sindhi Camp',       code: 'M8',  x: -94,  z: 96,  boardOff: [0, 14] },
  { id: 'chandpole',         name: 'Chandpole',         code: 'M9',  x: -42,  z: 96,  boardOff: [0, 14] },
  { id: 'chhoti_chaupar',    name: 'Chhoti Chaupar',    code: 'M10', x: -34,  z: 146, boardOff: [0, 14] },
  { id: 'badi_chaupar_m',    name: 'Badi Chaupar',      code: 'M11', x: 38,   z: 174, boardOff: [14, 0] },
];

export const METRO_Y = 10.6; // Clear elevated viaduct above every road & car!

// Interconnected Open-World Road Network (cleanly routed around circles, gates & Albert Hall!)
export const ROAD_DEFS = [
  // 1a. Heritage Spine North: Hawa Mahal -> Jorawar Singh Gate -> Jal Mahal -> Amer Fort
  {
    id: 'heritage_north',
    name: 'Sireh Deori & Amer Road',
    width: 14.8,
    hasSidewalk: true,
    pts: [
      [0,   0.0,    0],   // Hawa Mahal Plaza junction
      [2,   0.0, -135],   // Old City Bazaar
      [22,  0.0, -245],   // Jorawar Singh Gate (exact curve angle!)
      [62,  0.8, -320],   // Man Sagar Lake entry
      [74,  0.8, -420],   // Jal Mahal Promenade
      [88,  4.0, -515],   // Foothill curve
      [158, 17.0, -585],  // Amer ascending bend
      [242, 32.0, -645],  // Final climb
      [268, 40.0, -725],  // Amer Fort Suraj Pol courtyard
    ],
  },
  // 1b. Heritage Spine Central: Badi Chaupar <-> Hawa Mahal
  {
    id: 'heritage_mid',
    name: 'Sireh Deori Bazaar',
    width: 14.6,
    hasSidewalk: true,
    pts: [
      [0, 0.0, 210],
      [0, 0.0, 105],
      [0, 0.0,   0],
    ],
  },
  // 1c. Heritage Spine South: Albert Hall Circle <-> Badi Chaupar Circle
  {
    id: 'heritage_south',
    name: 'Ram Niwas Approach',
    width: 14.4,
    hasSidewalk: true,
    pts: [
      [0, 0.0, 390],
      [0, 0.0, 300],
      [0, 0.0, 210],
    ],
  },
  // 2. Royal East-West Axis: City Palace <-> Hawa Mahal <-> East Bazaar
  {
    id: 'royal_axis',
    name: 'Tripolia Bazaar Boulevard',
    width: 13.6,
    hasSidewalk: true,
    pts: [
      [-182, 0.0, 0],
      [-92,  0.0, 0],
      [0,    0.0, 0],
      [98,   0.0, 0],
      [182,  0.0, 0],
    ],
  },
  // 3. South Axis (Johari Bazaar): West Chaupar <-> Badi Chaupar Circle <-> East Chaupar
  {
    id: 'south_axis',
    name: 'Johari Bazaar Road',
    width: 13.4,
    hasSidewalk: true,
    pts: [
      [-182, 0.0, 210],
      [-92,  0.0, 210],
      [0,    0.0, 210],
      [92,   0.0, 210],
      [182,  0.0, 210],
    ],
  },
  // 4. West City & Ram Niwas Loop (curves gracefully around Albert Hall Museum!)
  {
    id: 'west_boulevard',
    name: 'Ram Niwas West Drive',
    width: 12.8,
    hasSidewalk: true,
    pts: [
      [-182, 0.0,   0],
      [-182, 0.0, 105],
      [-182, 0.0, 210],
      [-150, 0.0, 340],
      [-78,  0.0, 390],
      [0,    0.0, 390],
    ],
  },
  // 5. East City Drive
  {
    id: 'east_boulevard',
    name: 'Sanganeri East Drive',
    width: 12.8,
    hasSidewalk: true,
    pts: [
      [182, 0.0, -165],
      [182, 0.0,    0],
      [182, 0.0,  105],
      [182, 0.0,  210],
      [150, 0.0,  340],
      [78,  0.0,  390],
      [0,   0.0,  390],
    ],
  },
  // 6. Albert Hall West Bypass (routes smoothly WEST around Albert Hall Museum down to JLN Marg!)
  {
    id: 'albert_west_bypass',
    name: 'JLN Marg West',
    width: 12.6,
    hasSidewalk: true,
    pts: [
      [0,   0.0, 390],
      [-86, 0.0, 412],
      [-94, 0.0, 492],
      [-60, 0.0, 560],
      [0,   0.0, 585],
    ],
  },
  // 7. Albert Hall East Bypass (routes smoothly EAST around Albert Hall Museum down to JLN Marg!)
  {
    id: 'albert_east_bypass',
    name: 'JLN Marg East',
    width: 12.6,
    hasSidewalk: true,
    pts: [
      [0,  0.0, 390],
      [86, 0.0, 412],
      [94, 0.0, 492],
      [60, 0.0, 560],
      [0,  0.0, 585],
    ],
  },
  // 8. South JLN Marg: Albert Hall Bypass Merge -> Patrika Gate / Jawahar Circle!
  {
    id: 'jln_marg_south',
    name: 'JLN Marg South',
    width: 14.4,
    hasSidewalk: true,
    pts: [
      [0, 0.0, 585],
      [0, 0.0, 650],
      [0, 0.0, 720],
    ],
  },
  // 9. World Trade Park Boulevard: JLN Marg -> WTP Plaza!
  {
    id: 'wtp_road',
    name: 'World Trade Park Drive',
    width: 13.6,
    hasSidewalk: true,
    pts: [
      [0,   0.0, 650],
      [68,  0.0, 650],
      [146, 0.0, 650],
    ],
  },
  // 10. Mansarovar Link Road (connects West Chaupar smoothly along Metro Line to Mansarovar Terminal!)
  {
    id: 'mansarovar_road',
    name: 'New Sanganer Metro Road',
    width: 12.2,
    hasSidewalk: true,
    pts: [
      [-182, 0.0, 210],
      [-265, 0.0, 215],
      [-340, 0.0, 275],
      [-418, 0.0, 355],
    ],
  },
  // 11. North East Connector (starts cleanly SOUTH of Jorawar Singh Gate!)
  {
    id: 'north_east_link',
    name: 'Jorawar East Bypass',
    width: 12.2,
    hasSidewalk: false,
    pts: [
      [10,  0.0, -200],
      [96,  0.0, -188],
      [182, 0.0, -165],
    ],
  },
  // 12. Nahargarh Ghat Winding Mountain Road
  {
    id: 'nahargarh_ghat',
    name: 'Nahargarh Ghat Switchbacks',
    width: 12.0,
    hasSidewalk: false,
    pts: [
      [-182,  0.0,    0],
      [-188,  0.0, -110],
      [-130,  3.5, -205],
      [-215, 16.0, -255],
      [-335, 31.0, -278],
      [-365, 44.0, -360],
      [-298, 54.0, -412],
    ],
  },
  // 13. High Aravalli Ridge Skyway: Nahargarh -> Jaigarh -> Amer Fort
  {
    id: 'ridge_skyway',
    name: 'Aravalli Ridge Skyway',
    width: 12.0,
    hasSidewalk: false,
    pts: [
      [-298, 54.0, -412],
      [-250, 56.0, -525],
      [-172, 60.0, -610],
      [-76,  64.0, -675],
      [42,   66.0, -722],
      [148,  56.0, -700],
      [212,  43.0, -688],
      [268,  40.0, -725],
    ],
  },
];

// 18 Collectible Golden Heritage Gems
export const GEM_SPAWNS = [
  { x: 0,    z: -72,  label: 'Hawa Mahal Straight' },
  { x: 0,    z: 118,  label: 'Sireh Deori Bazaar' },
  { x: -95,  z: 0,    label: 'Tripolia Axis' },
  { x: -206, z: -20,  label: 'Jantar Mantar Plaza' },
  { x: -182, z: 120,  label: 'West Boulevard' },
  { x: 96,   z: 210,  label: 'Johari Bazaar' },
  { x: 0,    z: 315,  label: 'Garden Approach' },
  { x: 0,    z: 422,  label: 'Albert Hall Lawn' },
  { x: 0,    z: 622,  label: 'JLN Marg South' },
  { x: 0,    z: 676,  label: 'Patrika Gate Approach' },
  { x: 108,  z: 650,  label: 'World Trade Park Plaza' },
  { x: -340, z: 275,  label: 'Mansarovar Metro Rd' },
  { x: 182,  z: 60,   label: 'East Bazaar' },
  { x: 22,   z: -245, label: 'Jorawar Singh Gate' },
  { x: 74,   z: -365, label: 'Jal Mahal Causeway' },
  { x: 158,  z: -585, label: 'Amer Climb Bend' },
  { x: -292, z: -418, label: 'Nahargarh Overlook' },
  { x: 42,   z: -724, label: 'Jaigarh Citadel' },
];

export function createWorldData() {
  const roads = [];
  const allSamples = [];

  for (const def of ROAD_DEFS) {
    const curve = new THREE.CatmullRomCurve3(
      def.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      false,
      'centripetal',
      0.42
    );
    const len = curve.getLength();
    const count = Math.max(24, Math.round(len / 5.0));
    const samples = [];
    const UP = new THREE.Vector3(0, 1, 0);

    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const pos = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      const flatFwd = new THREE.Vector3(tangent.x, 0, tangent.z).normalize();
      const right = new THREE.Vector3().crossVectors(flatFwd, UP).normalize();
      const normal = new THREE.Vector3().crossVectors(right, tangent).normalize();
      const yaw = Math.atan2(tangent.x, tangent.z);
      const sp = { t, s: t * len, pos, tangent, flatFwd, right, normal, yaw, halfW: def.width * 0.5, id: def.id };
      samples.push(sp);
      if (i > 0) {
        const prev = samples[i - 1].pos;
        allSamples.push({
          x: pos.x, y: pos.y, z: pos.z,
          px: prev.x, py: prev.y, pz: prev.z,
          halfW: def.width * 0.5, id: def.id,
        });
      }
    }
    roads.push({ ...def, curve, length: len, samples });
  }

  // Metro Pink Line continuous elevated spline!
  const metroCurve = new THREE.CatmullRomCurve3(
    METRO_STATIONS.map((s) => new THREE.Vector3(s.x, METRO_Y, s.z)),
    false,
    'centripetal',
    0.4
  );
  const metroLength = metroCurve.getLength();

  // Compute exact normalized t parameter along metroCurve for each station
  const metroStations = METRO_STATIONS.map((st, idx) => {
    let bestT = idx / (METRO_STATIONS.length - 1);
    let bestD2 = Infinity;
    for (let k = 0; k <= 400; k++) {
      const tk = k / 400;
      const p = metroCurve.getPointAt(tk);
      const d2 = (p.x - st.x) ** 2 + (p.z - st.z) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestT = tk;
      }
    }
    const pExact = metroCurve.getPointAt(bestT);
    const tan = metroCurve.getTangentAt(bestT).normalize();
    return {
      ...st,
      t: bestT,
      y: METRO_Y,
      yaw: Math.atan2(tan.x, tan.z),
      boardX: pExact.x + st.boardOff[0],
      boardZ: pExact.z + st.boardOff[1],
    };
  });

  // Fast grid bucket for exact road-segment height & overlap queries
  const CELL = 40;
  const buckets = new Map();
  const key = (cx, cz) => `${cx},${cz}`;
  for (const sp of allSamples) {
    const cx = Math.floor(((sp.x + sp.px) * 0.5) / CELL);
    const cz = Math.floor(((sp.z + sp.pz) * 0.5) / CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const k = key(cx + dx, cz + dz);
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(sp);
      }
    }
  }

  function getRoadInfo(x, z, excludeRoadId = null) {
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    const list = buckets.get(key(cx, cz));
    if (!list) return { dist: Infinity, y: 0, halfW: 6, id: null };
    let bestD2 = Infinity;
    let bestY = 0;
    let bestHW = 6;
    let bestId = null;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (excludeRoadId && s.id === excludeRoadId) continue;
      // Exact closest point on XZ line segment (prev -> cur) for continuous slope interpolation!
      const vx = s.x - s.px;
      const vz = s.z - s.pz;
      const len2 = vx * vx + vz * vz;
      let u = len2 > 1e-6 ? ((x - s.px) * vx + (z - s.pz) * vz) / len2 : 1;
      if (u < 0) u = 0;
      else if (u > 1) u = 1;
      const qx = s.px + vx * u;
      const qz = s.pz + vz * u;
      const dx = x - qx;
      const dz = z - qz;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestY = s.py + (s.y - s.py) * u;
        bestHW = s.halfW;
        bestId = s.id;
      }
    }
    return bestId ? { dist: Math.sqrt(bestD2), y: bestY, halfW: bestHW, id: bestId } : { dist: Infinity, y: 0, halfW: 6, id: null };
  }

  function isInsideCircle(x, z, margin = 0) {
    for (const c of CIRCLES) {
      if (Math.hypot(x - c.cx, z - c.cz) < c.outerR + margin) return c;
    }
    return null;
  }

  function isInsideJunction(x, z, margin = 0) {
    for (const j of JUNCTIONS) {
      if (Math.hypot(x - j.cx, z - j.cz) < j.r + margin) return j;
    }
    return null;
  }

  function getCircleAt(x, z) {
    for (const c of CIRCLES) {
      const d = Math.hypot(x - c.cx, z - c.cz);
      if (d <= c.outerR + 2) return { circle: c, dist: d };
    }
    return null;
  }

  const plazas = LANDMARKS.map((lm) => lm.plaza);

  function rawTerrainHeight(x, z) {
    let h = -0.35;
    const northWeight = THREE.MathUtils.smoothstep(-z, 175, 580);
    const nwHill = THREE.MathUtils.smoothstep(-x, 95, 340) * THREE.MathUtils.smoothstep(-z, 115, 390);
    const farNorth = THREE.MathUtils.smoothstep(-z, 490, 880);
    const eastRidge = THREE.MathUtils.smoothstep(x, 260, 480) * THREE.MathUtils.smoothstep(-z, 120, 420);

    // Multi-octave ridged fBM for authentic craggy Aravalli quartzite peaks & gullies!
    const r1 = 1.0 - Math.abs(Math.sin(x * 0.0072 + z * 0.0054) * Math.cos(z * 0.0068 - x * 0.0038));
    const r2 = 1.0 - Math.abs(Math.sin(x * 0.0145 - z * 0.0125 + 1.1));
    const r3 = 0.5 + 0.5 * Math.sin(x * 0.029 + z * 0.024) * Math.cos(x * 0.019 - z * 0.031);
    const crag = Math.pow(r1, 1.5) * 0.58 + Math.pow(r2, 1.8) * 0.28 + r3 * 0.14;

    h += northWeight * (14 + 62 * crag);
    h += nwHill * (28 + 46 * crag);
    h += farNorth * (36 + 58 * crag);
    h += eastRidge * (18 + 38 * crag);
    return h;
  }

  function getPlazaInfo(x, z) {
    let bestBlend = 0;
    let plazaY = 0;
    for (const pl of plazas) {
      const nx = Math.abs(x - pl.cx) / pl.rx;
      const nz = Math.abs(z - pl.cz) / pl.rz;
      const m = Math.max(nx, nz);
      if (m < 1.45) {
        const b = 1.0 - THREE.MathUtils.smoothstep(m, 0.85, 1.45);
        if (b > bestBlend) {
          bestBlend = b;
          plazaY = pl.y;
        }
      }
    }
    return { blend: bestBlend, y: plazaY };
  }

  function getGroundHeight(x, z, forTerrain = false) {
    let h = rawTerrainHeight(x, z);
    const ri = getRoadInfo(x, z);
    const pi = getPlazaInfo(x, z);

    // Blend onto landmark plazas first
    if (pi.blend > 0) {
      const targetY = forTerrain ? pi.y - 0.35 : pi.y;
      h = THREE.MathUtils.lerp(h, targetY, pi.blend);
    }

    // ROADS ALWAYS WIN cleanly! Drop terrain well underneath entire road + shoulder corridor!
    if (forTerrain) {
      if (x > 240 && x < 285 && z < -690 && z > -745) {
        return 36.2;
      }
      if (ri.dist < ri.halfW + 8.5) {
        return ri.y - 1.45;
      }
      if (ri.dist < ri.halfW + 38) {
        const rb = 1.0 - THREE.MathUtils.smoothstep(ri.dist, ri.halfW + 8.5, ri.halfW + 38);
        h = THREE.MathUtils.lerp(h, ri.y - 1.45, rb);
      }
    } else {
      if (ri.dist <= ri.halfW + 2.0) {
        return ri.y;
      }
      if (ri.dist < ri.halfW + 26) {
        const rb = 1.0 - THREE.MathUtils.smoothstep(ri.dist, ri.halfW + 2.0, ri.halfW + 26);
        h = THREE.MathUtils.lerp(h, ri.y, rb);
      }
    }

    // Flatten strictly for circles & junctions (min safety margin!)
    const jc = isInsideJunction(x, z, 6);
    if (jc) return forTerrain ? jc.y - 1.5 : jc.y;
    const cc = isInsideCircle(x, z, 5);
    if (cc) return forTerrain ? cc.y - 1.5 : cc.y;

    // Strictly carve Man Sagar Lake basin deep below WATER_Y (keeps causeway x <= 90 intact!)
    if (forTerrain && x > 90) {
      const lx = (x - LAKE.cx) / LAKE.rx;
      const lz = (z - LAKE.cz) / LAKE.rz;
      const lDist = Math.sqrt(lx * lx + lz * lz);
      if (lDist < 1.08) {
        const lakeBlend = 1.0 - THREE.MathUtils.smoothstep(lDist, 0.84, 1.08);
        h = THREE.MathUtils.lerp(h, WATER_Y - 5.5, lakeBlend);
      }
    }

    return h;
  }

  function getSurfaceType(x, z) {
    if (getCircleAt(x, z)) return 'asphalt';
    if (isInsideJunction(x, z)) return 'asphalt';
    const ri = getRoadInfo(x, z);
    if (ri.dist <= ri.halfW + 0.8) return 'asphalt';
    const pi = getPlazaInfo(x, z);
    if (pi.blend > 0.72) return 'plaza';
    const lx = (x - LAKE.cx) / (LAKE.rx * 0.92);
    const lz = (z - LAKE.cz) / (LAKE.rz * 0.92);
    if (lx * lx + lz * lz < 1.0) return 'water';
    return 'offroad';
  }

  function getGroundNormal(x, z) {
    const eps = 2.0;
    const hL = getGroundHeight(x - eps, z);
    const hR = getGroundHeight(x + eps, z);
    const hD = getGroundHeight(x, z - eps);
    const hU = getGroundHeight(x, z + eps);
    return new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
  }

  function isNearLakeWater(x, z) {
    const lx = (x - LAKE.cx) / (LAKE.rx * 0.88);
    const lz = (z - LAKE.cz) / (LAKE.rz * 0.88);
    return lx * lx + lz * lz < 1.0;
  }

  // Dynamic tangent orientation helper for gates (Jorawar Singh Gate, Amer Fort Suraj Pol!)
  function getRoadFrameAtNearest(roadId, tx, tz) {
    const road = roads.find((r) => r.id === roadId);
    if (!road) return { pos: new THREE.Vector3(tx, 0, tz), yaw: Math.PI };
    let best = road.samples[0];
    let bestD2 = Infinity;
    for (const sp of road.samples) {
      const d2 = (sp.pos.x - tx) ** 2 + (sp.pos.z - tz) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = sp;
      }
    }
    return best;
  }

  return {
    roads,
    circles: CIRCLES,
    junctions: JUNCTIONS,
    landmarks: LANDMARKS,
    metroStations,
    metroCurve,
    metroLength,
    gemSpawns: GEM_SPAWNS,
    lake: LAKE,
    bounds: WORLD_BOUNDS,
    getGroundHeight,
    getGroundNormal,
    getSurfaceType,
    isNearLakeWater,
    getRoadInfo,
    isInsideCircle,
    isInsideJunction,
    getRoadFrameAtNearest,
  };
}
