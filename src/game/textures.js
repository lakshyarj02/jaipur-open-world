import * as THREE from 'three';
import {
  createPaintedMetalRustPBR,
  createSteelRailsPBR,
  createGravelPBR,
  createAsphaltPBR,
  createGrassPBR,
  createWeatheredConcretePBR,
} from './pbrTextures.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function configureTex(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTextures() {
  // 1. Multi-lane Asphalt Road (Albedo + Bump/Roughness)
  const asphaltColor = (() => {
    const { c, ctx } = makeCanvas(512, 512);
    ctx.fillStyle = '#333133';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle aggregate grain
    for (let i = 0; i < 14000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 36 + Math.floor(Math.random() * 40);
      ctx.fillStyle = `rgb(${v},${v - 1},${v})`;
      ctx.fillRect(x, y, Math.random() > 0.7 ? 2 : 1, Math.random() > 0.7 ? 2 : 1);
    }

    // Subtle worn tire tracks (4 bands)
    const tracks = [110, 185, 327, 402];
    tracks.forEach((tx) => {
      const g = ctx.createLinearGradient(tx - 24, 0, tx + 24, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, 'rgba(15,14,15,0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(tx - 24, 0, 48, 512);
    });

    // Edge sandstone dust
    const dustL = ctx.createLinearGradient(0, 0, 44, 0);
    dustL.addColorStop(0, 'rgba(178,125,95,0.45)');
    dustL.addColorStop(1, 'rgba(178,125,95,0)');
    ctx.fillStyle = dustL;
    ctx.fillRect(0, 0, 44, 512);

    const dustR = ctx.createLinearGradient(468, 0, 512, 0);
    dustR.addColorStop(0, 'rgba(178,125,95,0)');
    dustR.addColorStop(1, 'rgba(178,125,95,0.45)');
    ctx.fillStyle = dustR;
    ctx.fillRect(468, 0, 44, 512);

    // Outer white shoulder lines
    ctx.fillStyle = 'rgba(244,235,222,0.88)';
    ctx.fillRect(22, 0, 9, 512);
    ctx.fillRect(481, 0, 9, 512);

    // Double amber center line
    ctx.fillStyle = 'rgba(235,175,68,0.88)';
    ctx.fillRect(247, 0, 6, 512);
    ctx.fillRect(259, 0, 6, 512);

    // Dashed lane dividers
    ctx.fillStyle = 'rgba(244,235,222,0.72)';
    for (let y = 24; y < 512; y += 128) {
      ctx.fillRect(136, y, 6, 58);
      ctx.fillRect(370, y, 6, 58);
    }

    // Subtle transverse tar crack
    ctx.strokeStyle = 'rgba(18,16,18,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(40, 220);
    ctx.lineTo(140, 226);
    ctx.lineTo(205, 219);
    ctx.stroke();

    const t = configureTex(c, 1, 1, true);
    t.wrapT = THREE.RepeatWrapping;
    return t;
  })();

  const asphaltBump = (() => {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 12000; i++) {
      const v = 70 + Math.floor(Math.random() * 115);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    return configureTex(c, 1, 1, false);
  })();

  // 2. Heritage Curb (Terracotta Pink & Cream alternating)
  const curb = (() => {
    const { c, ctx } = makeCanvas(128, 256);
    const stripes = 4;
    const h = 256 / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#be493e' : '#f2e6d8';
      ctx.fillRect(0, i * h, 128, h);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, i * h, 128, 4);
    }
    return configureTex(c, 1, 1, true);
  })();

  // 3. Jaipur Sandstone Sidewalk
  const sidewalk = (() => {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#ba7a68';
    ctx.fillRect(0, 0, 256, 256);
    const rows = 4;
    const cols = 4;
    const rh = 256 / rows;
    const cw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      for (let col = 0; col < cols; col++) {
        const ox = (r % 2) * (cw / 2);
        const shade = Math.floor(Math.random() * 18) - 9;
        ctx.fillStyle = `rgb(${194 + shade},${122 + shade},${103 + shade})`;
        ctx.fillRect((col * cw + ox) % 256, r * rh + 2, cw - 3, rh - 3);
      }
    }
    for (let i = 0; i < 2000; i++) {
      ctx.fillStyle = `rgba(60,30,22,${Math.random() * 0.14})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    return configureTex(c, 1, 1, true);
  })();

  // 4. Sandstone ashlar facade builder
  function makeSandstone(baseR, baseG, baseB, withTrim = true) {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    ctx.fillRect(0, 0, 256, 256);

    const rows = 8;
    const cols = 4;
    const rh = 256 / rows;
    const cw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const d = Math.floor((Math.random() - 0.5) * 18);
        ctx.fillStyle = `rgb(${Math.min(255, baseR + d)},${Math.min(255, baseG + d)},${Math.min(255, baseB + d)})`;
        ctx.fillRect(col * cw + offset + 1, r * rh + 1, cw - 2, rh - 2);
      }
    }

    // Fine stone grain
    for (let i = 0; i < 3200; i++) {
      const a = Math.random() * 0.11;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,242,228,${a})` : `rgba(48,22,16,${a})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }

    if (withTrim) {
      // Iconic Jaipur white lime-plaster decorative border bands
      ctx.fillStyle = 'rgba(248,240,230,0.82)';
      ctx.fillRect(0, 12, 256, 5);
      ctx.fillRect(0, 238, 256, 6);
      ctx.fillStyle = 'rgba(248,240,230,0.58)';
      for (let x = 8; x < 256; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x, 22);
        ctx.lineTo(x + 8, 30);
        ctx.lineTo(x + 16, 22);
        ctx.strokeStyle = 'rgba(248,240,230,0.72)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
    return configureTex(c, 1, 1, true);
  }

  const pinkStone = makeSandstone(206, 102, 86, true);
  const pinkStonePlain = makeSandstone(201, 96, 80, false);
  const deepTerracotta = makeSandstone(181, 80, 68, true);
  const amerStone = makeSandstone(214, 174, 118, true);
  const amerStonePlain = makeSandstone(202, 160, 106, false);
  const creamStone = makeSandstone(224, 198, 164, false);

  // 5. Hawa Mahal Jali Lattice Window Panel
  const jali = (() => {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#c86051';
    ctx.fillRect(0, 0, 256, 256);

    // Outer white frame trim
    ctx.strokeStyle = '#f5ece0';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 236, 236);

    // Cusped Rajasthani arch interior
    ctx.fillStyle = '#2d1614';
    ctx.beginPath();
    ctx.moveTo(34, 234);
    ctx.lineTo(34, 105);
    ctx.quadraticCurveTo(36, 48, 86, 40);
    ctx.quadraticCurveTo(116, 36, 128, 22);
    ctx.quadraticCurveTo(140, 36, 170, 40);
    ctx.quadraticCurveTo(220, 48, 222, 105);
    ctx.lineTo(222, 234);
    ctx.closePath();
    ctx.fill();

    // Subtle warm interior glow behind lattice
    const glow = ctx.createRadialGradient(128, 150, 10, 128, 150, 95);
    glow.addColorStop(0, 'rgba(130, 74, 52, 0.45)');
    glow.addColorStop(1, 'rgba(26, 12, 12, 0.0)');
    ctx.fillStyle = glow;
    ctx.fillRect(34, 40, 188, 194);

    // Intricate sandstone Jali lattice
    ctx.save();
    ctx.clip();
    ctx.strokeStyle = '#dfa088';
    ctx.lineWidth = 3.5;
    for (let y = 30; y < 245; y += 22) {
      for (let x = 24; x < 240; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x + 11, y);
        ctx.lineTo(x + 22, y + 11);
        ctx.lineTo(x + 11, y + 22);
        ctx.lineTo(x, y + 11);
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();

    // White filigree outline tracing arch
    ctx.strokeStyle = '#f5ece0';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(34, 234);
    ctx.lineTo(34, 105);
    ctx.quadraticCurveTo(36, 48, 86, 40);
    ctx.quadraticCurveTo(116, 36, 128, 22);
    ctx.quadraticCurveTo(140, 36, 170, 40);
    ctx.quadraticCurveTo(220, 48, 222, 105);
    ctx.lineTo(222, 234);
    ctx.stroke();

    return configureTex(c, 1, 1, true);
  })();

  // 6. Bazaar Ground-Floor Colonnade Shopfront
  const bazaarShop = (() => {
    const { c, ctx } = makeCanvas(512, 256);
    ctx.fillStyle = '#cf6b5a';
    ctx.fillRect(0, 0, 512, 256);

    // Upper white Jaipur stripe & cornice
    ctx.fillStyle = '#f6ece0';
    ctx.fillRect(0, 0, 512, 14);
    ctx.fillRect(0, 22, 512, 6);

    // 3 arched shop bays
    for (let i = 0; i < 3; i++) {
      const x = 18 + i * 164;
      const w = 148;

      // Dark interior alcove
      ctx.fillStyle = i === 1 ? '#3b241c' : '#2c1b16';
      ctx.beginPath();
      ctx.moveTo(x, 256);
      ctx.lineTo(x, 118);
      ctx.quadraticCurveTo(x + w * 0.1, 62, x + w * 0.5, 48);
      ctx.quadraticCurveTo(x + w * 0.9, 62, x + w, 118);
      ctx.lineTo(x + w, 256);
      ctx.closePath();
      ctx.fill();

      // Warm shop lantern light glow
      const lg = ctx.createRadialGradient(x + w * 0.5, 145, 6, x + w * 0.5, 160, 74);
      lg.addColorStop(0, 'rgba(255,196,112,0.58)');
      lg.addColorStop(1, 'rgba(40,22,16,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(x, 60, w, 196);

      // Colorful fabric displays / wooden shutters inside
      ctx.fillStyle = ['#9e2f2b', '#c97e29', '#1f6a6c'][i];
      ctx.fillRect(x + 14, 152, w - 28, 74);
      ctx.fillStyle = 'rgba(255,214,140,0.4)';
      ctx.fillRect(x + 18, 158, w - 36, 12);

      // White arch border
      ctx.strokeStyle = '#f6ece0';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(x, 256);
      ctx.lineTo(x, 118);
      ctx.quadraticCurveTo(x + w * 0.1, 62, x + w * 0.5, 48);
      ctx.quadraticCurveTo(x + w * 0.9, 62, x + w, 118);
      ctx.lineTo(x + w, 256);
      ctx.stroke();

      // Striped cloth awning at mid-arch
      const stripes = 6;
      const sw = w / stripes;
      for (let s = 0; s < stripes; s++) {
        ctx.fillStyle = s % 2 === 0 ? (i === 1 ? '#b83c2f' : '#d48228') : '#f6ece0';
        ctx.fillRect(x + s * sw, 112, sw, 16);
      }
    }

    return configureTex(c, 1, 1, true);
  })();

  // 7. Tire tread bump
  const tireTread = (() => {
    const { c, ctx } = makeCanvas(128, 256);
    ctx.fillStyle = '#404040';
    ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = '#101010';
    ctx.fillRect(28, 0, 10, 256);
    ctx.fillRect(90, 0, 10, 256);
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(26, y + 14);
      ctx.lineTo(26, y + 20);
      ctx.lineTo(0, y + 6);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(128, y);
      ctx.lineTo(102, y + 14);
      ctx.lineTo(102, y + 20);
      ctx.lineTo(128, y + 6);
      ctx.fill();
    }
    return configureTex(c, 1, 2, false);
  })();

  // 8. Checkered racing pattern
  const checkered = (() => {
    const { c, ctx } = makeCanvas(256, 128);
    const sz = 32;
    for (let y = 0; y < 128; y += sz) {
      for (let x = 0; x < 256; x += sz) {
        ctx.fillStyle = ((x / sz) + (y / sz)) % 2 === 0 ? '#f8f5ef' : '#181414';
        ctx.fillRect(x, y, sz, sz);
      }
    }
    return configureTex(c, 1, 1, true);
  })();

  // 9. Overhead Arch Banner factory
  function makeBanner(title, subtitle, bg = '#8d2f28', accent = '#f5ca74') {
    const { c, ctx } = makeCanvas(1024, 200);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1024, 200);

    // Checkered end caps
    const sz = 25;
    for (let y = 0; y < 200; y += sz) {
      for (let x = 0; x < 75; x += sz) {
        ctx.fillStyle = ((x / sz) + (y / sz)) % 2 === 0 ? '#f7f1e6' : '#1b1414';
        ctx.fillRect(x, y, sz, sz);
        ctx.fillRect(1024 - 75 + x, y, sz, sz);
      }
    }

    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(84, 14, 856, 172);

    ctx.fillStyle = accent;
    ctx.font = '700 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(subtitle.toUpperCase(), 512, 62);

    ctx.fillStyle = '#faf4ec';
    ctx.font = '800 66px Georgia, serif';
    ctx.fillText(title.toUpperCase(), 512, 128);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 10. Plain Asphalt (for seamless intersection pads & circular roundabouts — no crossing yellow lines!)
  const plainAsphalt = (() => {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#333133';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 6500; i++) {
      const v = 38 + Math.floor(Math.random() * 34);
      ctx.fillStyle = `rgb(${v},${v - 1},${v})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    return configureTex(c, 2, 2, true);
  })();

  // 11. Patrika Gate Vibrant Rainbow Rajasthani Fresco Panel
  const patrikaPanel = (() => {
    const { c, ctx } = makeCanvas(512, 512);
    const stripes = ['#1e5fa8', '#0f8b8d', '#d94f3d', '#e89d24', '#c9386b', '#2e7d4f', '#8f3f7f', '#c96f32'];
    const sw = 512 / stripes.length;
    stripes.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(i * sw, 0, sw + 1, 512);
      // Ornate cream floral band motifs
      ctx.fillStyle = 'rgba(250, 240, 224, 0.85)';
      for (let y = 32; y < 512; y += 64) {
        ctx.beginPath();
        ctx.arc(i * sw + sw * 0.5, y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(i * sw + sw * 0.5, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(250, 240, 224, 0.85)';
      }
      // Vertical ivory pillar border
      ctx.fillStyle = '#faf0e0';
      ctx.fillRect(i * sw, 0, 4, 512);
    });
    // Horizontal scalloped cream cornices
    [0, 128, 256, 384, 502].forEach((y) => {
      ctx.fillStyle = '#faf0e0';
      ctx.fillRect(0, y, 512, 10);
    });
    return configureTex(c, 1, 1, true);
  })();

  // 12. World Trade Park (WTP) Reflective Blue Glass Curtain Wall
  const wtpGlass = (() => {
    const { c, ctx } = makeCanvas(512, 512);
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#0f3961');
    grad.addColorStop(0.45, '#1d6fa3');
    grad.addColorStop(0.75, '#46a3c7');
    grad.addColorStop(1, '#103457');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle sunlit sky reflection bands
    ctx.fillStyle = 'rgba(255, 245, 220, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, 80); ctx.lineTo(512, 0); ctx.lineTo(512, 95); ctx.lineTo(0, 195); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 310); ctx.lineTo(512, 220); ctx.lineTo(512, 275); ctx.lineTo(0, 365); ctx.fill();

    // Brushed steel architectural mullion grid
    ctx.strokeStyle = 'rgba(210, 232, 248, 0.65)';
    ctx.lineWidth = 4;
    for (let x = 0; x <= 512; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
    }
    ctx.lineWidth = 5;
    for (let y = 0; y <= 512; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    }
    return configureTex(c, 2, 2, true);
  })();

  // 13. Jaipur Metro Pink Line Station Signboard Generator
  function makeMetroSign(stationName, code = 'M') {
    const { c, ctx } = makeCanvas(1024, 220);
    ctx.fillStyle = '#1f2329';
    ctx.fillRect(0, 0, 1024, 220);

    // Signature Jaipur Metro Pink Line stripe
    ctx.fillStyle = '#d93d7a';
    ctx.fillRect(0, 0, 1024, 38);
    ctx.fillRect(0, 196, 1024, 24);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('JAIPUR METRO  •  PINK LINE  •  PRESS [E] TO BOARD', 34, 20);

    // Station badge pill
    ctx.fillStyle = '#d93d7a';
    ctx.fillRect(34, 72, 92, 92);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 42px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(code, 80, 118);

    // Station Name
    ctx.fillStyle = '#faf7f2';
    ctx.font = '800 62px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText(stationName.toUpperCase(), 156, 118);

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 8;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 14. Seamless Aravalli Terrain Rock & Scrub Detail Texture
  const terrainRock = (() => {
    const { c, ctx } = makeCanvas(512, 512);
    ctx.fillStyle = '#cfcfcf';
    ctx.fillRect(0, 0, 512, 512);
    // Fine mottled rocky strata
    for (let i = 0; i < 18000; i++) {
      const v = 165 + Math.floor((Math.random() - 0.5) * 90);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      const s = Math.random() > 0.78 ? 3 : 2;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, s, Math.random() > 0.6 ? 1 : s);
    }
    // Subtle horizontal sedimentary rock striations
    for (let y = 0; y < 512; y += 16) {
      ctx.fillStyle = `rgba(95, 82, 70, ${0.06 + Math.random() * 0.1})`;
      ctx.fillRect(0, y, 512, 2 + Math.random() * 4);
    }
    const tex = configureTex(c, 28, 34, true);
    tex.anisotropy = 1;
    return tex;
  })();

  // 15. Sandstone Carved Ashlar Bump Map (gives walls, forts & havelis crisp sunlit depth!)
  const stoneBump = (() => {
    const { c, ctx } = makeCanvas(256, 256);
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, 256, 256);
    const rows = 8;
    const cols = 4;
    const rh = 256 / rows;
    const cw = 256 / cols;
    for (let r = 0; r < rows; r++) {
      const ox = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const v = 148 + Math.floor((Math.random() - 0.5) * 42);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(col * cw + ox + 2, r * rh + 2, cw - 4, rh - 4);
      }
    }
    for (let i = 0; i < 4000; i++) {
      const v = 80 + Math.floor(Math.random() * 140);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    return configureTex(c, 1, 1, false);
  })();

  // 16. Seamless Single-Heightfield PBR Material Sets (color=sRGB, normal/roughness/metalness=linear)
  const pbr = {
    paintedMetalSilver: createPaintedMetalRustPBR({
      size: 256,
      baseColor: [0.80, 0.83, 0.86],
      baseRough: 0.27,
      baseMetal: 0.65,
      rustAmount: 0.64,
      lowerRust: true,
      seed: 101,
    }),
    paintedMetalPink: createPaintedMetalRustPBR({
      size: 256,
      baseColor: [0.84, 0.24, 0.48],
      baseRough: 0.34,
      baseMetal: 0.36,
      rustAmount: 0.38,
      lowerRust: false,
      seed: 151,
    }),
    steelRails: createSteelRailsPBR({ size: 256, repeatX: 28, repeatY: 1, seed: 202 }),
    gravel: createGravelPBR({ size: 256, repeatX: 2, repeatY: 2, seed: 303 }),
    asphaltRoad: createAsphaltPBR({ size: 256, withMarkings: true, repeatX: 1, repeatY: 1, seed: 404 }),
    asphaltPlain: createAsphaltPBR({ size: 256, withMarkings: false, repeatX: 2, repeatY: 2, seed: 439 }),
    grass: createGrassPBR({ size: 256, repeatX: 6, repeatY: 6, seed: 505 }),
    terrainGrass: (() => {
      const g = createGrassPBR({ size: 256, repeatX: 32, repeatY: 38, seed: 577, neutralForVertexColor: true });
      g.map.anisotropy = 1;
      g.normalMap.anisotropy = 1;
      g.roughnessMap.anisotropy = 1;
      return g;
    })(),
    concrete: createWeatheredConcretePBR({ size: 256, repeatX: 1, repeatY: 1, seed: 606, dark: false }),
    darkConcrete: createWeatheredConcretePBR({ size: 256, repeatX: 1, repeatY: 1, seed: 641, dark: true }),
  };

  return {
    pbr,
    asphaltColor: pbr.asphaltRoad.map,
    asphaltBump,
    plainAsphalt: pbr.asphaltPlain.map,
    curb,
    sidewalk,
    pinkStone,
    pinkStonePlain,
    deepTerracotta,
    amerStone,
    amerStonePlain,
    creamStone,
    jali,
    bazaarShop,
    patrikaPanel,
    wtpGlass,
    tireTread,
    checkered,
    terrainRock,
    stoneBump,
    makeBanner,
    makeMetroSign,
  };
}
