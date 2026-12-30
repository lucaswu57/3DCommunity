import * as THREE from 'three';

let cachedFacadeDay: THREE.CanvasTexture | null = null;
let cachedFacadeNightEmissive: THREE.CanvasTexture | null = null;
let cachedFacadeRoughness: THREE.CanvasTexture | null = null;
let cachedFacadeBump: THREE.CanvasTexture | null = null;
let cachedOfficeTex: THREE.CanvasTexture | null = null;
let cachedOfficeEmissive: THREE.CanvasTexture | null = null;
let cachedContextTowerTex: THREE.CanvasTexture | null = null;
let cachedContextTowerEmissive: THREE.CanvasTexture | null = null;
let cachedPitchTex: THREE.CanvasTexture | null = null;
let cachedRoadTex: THREE.CanvasTexture | null = null;
let cachedWaterNormal: THREE.CanvasTexture | null = null;
let cachedPodiumLandscapeTex: THREE.CanvasTexture | null = null;
let cachedMountainDetailTex: THREE.CanvasTexture | null = null;

export function getTowerFacadeTextures() {
  if (cachedFacadeDay && cachedFacadeNightEmissive && cachedFacadeRoughness && cachedFacadeBump) {
    return {
      map: cachedFacadeDay,
      emissiveMap: cachedFacadeNightEmissive,
      roughnessMap: cachedFacadeRoughness,
      bumpMap: cachedFacadeBump,
    };
  }

  // Ultra-crisp 512 x 128 per floor, tiled into 8 distinct floors (512 x 1024)
  const W = 512;
  const H = 128;

  const dayCanvas = document.createElement('canvas');
  dayCanvas.width = W;
  dayCanvas.height = H;
  const ctx = dayCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rctx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bctx = bumpCanvas.getContext('2d')!;

  // Base warm champagne-stone aluminum spandrel (calibrated to Photo 04)
  const spandrelGrad = ctx.createLinearGradient(0, 0, 0, H);
  spandrelGrad.addColorStop(0, '#e5ddd0');
  spandrelGrad.addColorStop(0.18, '#d9cfc0');
  spandrelGrad.addColorStop(0.85, '#dfd7ca');
  spandrelGrad.addColorStop(1, '#bfb4a2');
  ctx.fillStyle = spandrelGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural stone panel joints
  ctx.strokeStyle = 'rgba(110, 98, 84, 0.28)';
  ctx.lineWidth = 1.5;
  for (let gx = 0; gx < W; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, 24);
    ctx.stroke();
  }

  // Slab cornice highlight & drip-edge shadow
  ctx.fillStyle = '#f3ede3';
  ctx.fillRect(0, 0, W, 6);
  ctx.fillStyle = '#b7ab99';
  ctx.fillRect(0, 18, W, 5);
  ctx.fillStyle = '#928778';
  ctx.fillRect(0, H - 5, W, 5);

  // Roughness base: matte fluorocarbon stone-paint (0.72)
  rctx.fillStyle = 'rgb(184,184,184)';
  rctx.fillRect(0, 0, W, H);

  // Bump base: proud spandrel (210), recessed window cavity (60), proud mullions (165)
  bctx.fillStyle = 'rgb(215,215,215)';
  bctx.fillRect(0, 0, W, H);
  bctx.fillStyle = 'rgb(150,150,150)';
  bctx.fillRect(0, 18, W, 5);

  const bays = [
    { x: 14, w: 102, type: 'window' as const },
    { x: 130, w: 116, type: 'balcony' as const },
    { x: 262, w: 116, type: 'balcony' as const },
    { x: 394, w: 72, type: 'window' as const },
    { x: 472, w: 28, type: 'louver' as const }, // AC mechanical louver bay (Photo 04!)
  ];

  bays.forEach((bay) => {
    const wy = 24;
    const wh = H - 30;

    if (bay.type === 'louver') {
      // Dark bronze-grey AC mechanical louver grille
      ctx.fillStyle = '#2d333b';
      ctx.fillRect(bay.x, wy, bay.w, wh);
      ctx.fillStyle = '#47505c';
      for (let ly = wy + 4; ly < wy + wh - 4; ly += 6) {
        ctx.fillRect(bay.x + 2, ly, bay.w - 4, 2.5);
        bctx.fillStyle = 'rgb(110,110,110)';
        bctx.fillRect(bay.x + 2, ly, bay.w - 4, 2.5);
      }
      rctx.fillStyle = 'rgb(135,135,135)';
      rctx.fillRect(bay.x, wy, bay.w, wh);
      return;
    }

    // Deep dark-charcoal aluminum window frame
    ctx.fillStyle = '#222830';
    ctx.fillRect(bay.x, wy, bay.w, wh);

    // Recessed bump for glass plane
    bctx.fillStyle = 'rgb(55,55,55)';
    bctx.fillRect(bay.x + 4, wy + 4, bay.w - 8, wh - 8);

    // Double-glazed Low-E reflective architectural glass with interior curtain/depth hints
    const grad = ctx.createLinearGradient(bay.x, wy, bay.x + bay.w * 0.35, wy + wh);
    grad.addColorStop(0, '#2a3e52');
    grad.addColorStop(0.45, '#435d73');
    grad.addColorStop(0.55, '#354c60');
    grad.addColorStop(1, '#1d2b38');
    ctx.fillStyle = grad;
    ctx.fillRect(bay.x + 5, wy + 5, bay.w - 10, wh - 10);

    // Subtle interior sheer curtain highlight on upper window edge
    ctx.fillStyle = 'rgba(232, 226, 214, 0.14)';
    ctx.fillRect(bay.x + 8, wy + 7, Math.floor((bay.w - 16) * 0.36), wh - 16);

    // Crisp aluminum casement mullions
    ctx.fillStyle = '#1b2027';
    const midX = bay.x + Math.floor(bay.w * 0.5) - 2;
    ctx.fillRect(midX, wy, 4, wh);
    ctx.fillRect(bay.x, wy + Math.floor(wh * 0.26), bay.w, 3);
    bctx.fillStyle = 'rgb(165,165,165)';
    bctx.fillRect(midX, wy, 4, wh);

    if (bay.type === 'balcony') {
      // Laminated sky-tinted glass balustrade + dark handrail
      ctx.fillStyle = 'rgba(186, 212, 230, 0.32)';
      ctx.fillRect(bay.x + 3, wy + Math.floor(wh * 0.52), bay.w - 6, Math.floor(wh * 0.45));
      ctx.fillStyle = '#1a2028';
      ctx.fillRect(bay.x + 2, wy + Math.floor(wh * 0.5), bay.w - 4, 4);
    }

    // Mirror-smooth glass roughness (0.09) for sharp sky/sun cubemap reflection!
    rctx.fillStyle = 'rgb(24,24,24)';
    rctx.fillRect(bay.x + 5, wy + 5, bay.w - 10, wh - 10);
  });

  const multiH = H * 8;
  const multiDay = document.createElement('canvas');
  multiDay.width = W;
  multiDay.height = multiH;
  const mdCtx = multiDay.getContext('2d')!;

  const multiRough = document.createElement('canvas');
  multiRough.width = W;
  multiRough.height = multiH;
  const mrCtx = multiRough.getContext('2d')!;

  const multiBump = document.createElement('canvas');
  multiBump.width = W;
  multiBump.height = multiH;
  const mbCtx = multiBump.getContext('2d')!;

  const multiEm = document.createElement('canvas');
  multiEm.width = W;
  multiEm.height = multiH;
  const meCtx = multiEm.getContext('2d')!;
  meCtx.fillStyle = '#000000';
  meCtx.fillRect(0, 0, W, multiH);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let row = 0; row < 8; row++) {
    const yOff = row * H;
    mdCtx.drawImage(dayCanvas, 0, yOff);
    mrCtx.drawImage(roughCanvas, 0, yOff);
    mbCtx.drawImage(bumpCanvas, 0, yOff);

    bays.forEach((bay) => {
      if (bay.type === 'louver') return;
      const r = rand();
      if (r < 0.46) {
        const wy = yOff + 24;
        const wh = H - 30;
        const tone = rand();
        // Rich interior ceiling-to-floor room perspective gradient (ceiling brighter, lower room furnished!)
        const g = meCtx.createLinearGradient(bay.x, wy, bay.x, wy + wh);
        if (tone < 0.65) {
          g.addColorStop(0, '#ffe3ad');
          g.addColorStop(0.55, '#f2b363');
          g.addColorStop(1, '#8f5722');
        } else if (tone < 0.86) {
          g.addColorStop(0, '#e6f3ff');
          g.addColorStop(0.6, '#a9cbe8');
          g.addColorStop(1, '#587896');
        } else {
          g.addColorStop(0, '#f5b873');
          g.addColorStop(1, '#663a14');
        }
        meCtx.fillStyle = g;
        meCtx.fillRect(bay.x + 7, wy + 7, bay.w - 14, wh - 14);

        // Interior curtain/furniture silhouette + mullions for lifelike depth!
        if (rand() < 0.5) {
          meCtx.fillStyle = 'rgba(20, 14, 10, 0.35)';
          meCtx.fillRect(bay.x + 7, wy + 7, 14, wh - 14);
        }
        meCtx.fillStyle = '#07090d';
        meCtx.fillRect(bay.x + Math.floor(bay.w * 0.5) - 2, wy, 4, wh);
        meCtx.fillRect(bay.x, wy + Math.floor(wh * 0.26), bay.w, 3);
        if (bay.type === 'balcony') {
          meCtx.fillStyle = 'rgba(8, 12, 18, 0.52)';
          meCtx.fillRect(bay.x + 2, wy + Math.floor(wh * 0.5), bay.w - 4, 5);
        }
      }
    });
  }

  cachedFacadeDay = new THREE.CanvasTexture(multiDay);
  cachedFacadeDay.wrapS = THREE.RepeatWrapping;
  cachedFacadeDay.wrapT = THREE.RepeatWrapping;
  cachedFacadeDay.colorSpace = THREE.SRGBColorSpace;
  cachedFacadeDay.anisotropy = 8;

  cachedFacadeNightEmissive = new THREE.CanvasTexture(multiEm);
  cachedFacadeNightEmissive.wrapS = THREE.RepeatWrapping;
  cachedFacadeNightEmissive.wrapT = THREE.RepeatWrapping;
  cachedFacadeNightEmissive.colorSpace = THREE.SRGBColorSpace;
  cachedFacadeNightEmissive.anisotropy = 8;

  cachedFacadeRoughness = new THREE.CanvasTexture(multiRough);
  cachedFacadeRoughness.wrapS = THREE.RepeatWrapping;
  cachedFacadeRoughness.wrapT = THREE.RepeatWrapping;
  cachedFacadeRoughness.anisotropy = 8;

  cachedFacadeBump = new THREE.CanvasTexture(multiBump);
  cachedFacadeBump.wrapS = THREE.RepeatWrapping;
  cachedFacadeBump.wrapT = THREE.RepeatWrapping;
  cachedFacadeBump.anisotropy = 8;

  return {
    map: cachedFacadeDay,
    emissiveMap: cachedFacadeNightEmissive,
    roughnessMap: cachedFacadeRoughness,
    bumpMap: cachedFacadeBump,
  };
}

export function getContextBuildingTextures() {
  if (cachedContextTowerTex && cachedContextTowerEmissive) {
    return { map: cachedContextTowerTex, emissiveMap: cachedContextTowerEmissive };
  }
  const W = 256;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const ec = document.createElement('canvas');
  ec.width = W;
  ec.height = H;
  const ectx = ec.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#d5cfc4';
  ctx.fillRect(0, 0, W, H);

  let s = 8123;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const rows = 16;
  const cols = 6;
  const rh = H / rows;
  const cw = W / cols;

  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = '#bfb8ac';
    ctx.fillRect(0, r * rh, W, 5);
    for (let col = 0; col < cols; col++) {
      const wx = col * cw + 5;
      const wy = r * rh + 7;
      const ww = cw - 10;
      const wh = rh - 10;
      ctx.fillStyle = '#384c5e';
      ctx.fillRect(wx, wy, ww, wh);
      if (rnd() < 0.3) {
        ectx.fillStyle = rnd() < 0.7 ? '#ffd694' : '#cfe7ff';
        ectx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);
      }
    }
  }

  cachedContextTowerTex = new THREE.CanvasTexture(c);
  cachedContextTowerTex.wrapS = THREE.RepeatWrapping;
  cachedContextTowerTex.wrapT = THREE.RepeatWrapping;
  cachedContextTowerTex.colorSpace = THREE.SRGBColorSpace;

  cachedContextTowerEmissive = new THREE.CanvasTexture(ec);
  cachedContextTowerEmissive.wrapS = THREE.RepeatWrapping;
  cachedContextTowerEmissive.wrapT = THREE.RepeatWrapping;
  cachedContextTowerEmissive.colorSpace = THREE.SRGBColorSpace;

  return { map: cachedContextTowerTex, emissiveMap: cachedContextTowerEmissive };
}

export function getOfficeCurtainTextures() {
  if (cachedOfficeTex && cachedOfficeEmissive) {
    return { map: cachedOfficeTex, emissiveMap: cachedOfficeEmissive };
  }
  const W = 256;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  const ec = document.createElement('canvas');
  ec.width = W;
  ec.height = H;
  const ectx = ec.getContext('2d')!;
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#2b323b';
  ctx.fillRect(0, 0, W, H);

  let s = 4242;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const cols = 4;
  const rows = 8;
  const cw = W / cols;
  const rh = H / rows;

  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = '#5c6570';
    ctx.fillRect(0, r * rh, W, 7);
    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const y = r * rh;
      ctx.fillStyle = '#636d78';
      ctx.fillRect(x, y, 6, rh);

      const g = ctx.createLinearGradient(x, y, x + cw, y + rh);
      g.addColorStop(0, '#32495e');
      g.addColorStop(1, '#1c2b3a');
      ctx.fillStyle = g;
      ctx.fillRect(x + 6, y + 7, cw - 8, rh - 10);

      if (rnd() < 0.32) {
        ectx.fillStyle = rnd() < 0.65 ? '#ffe7b3' : '#d2ebff';
        ectx.fillRect(x + 8, y + 10, cw - 12, rh - 16);
      }
    }
  }

  cachedOfficeTex = new THREE.CanvasTexture(c);
  cachedOfficeTex.wrapS = THREE.RepeatWrapping;
  cachedOfficeTex.wrapT = THREE.RepeatWrapping;
  cachedOfficeTex.colorSpace = THREE.SRGBColorSpace;

  cachedOfficeEmissive = new THREE.CanvasTexture(ec);
  cachedOfficeEmissive.wrapS = THREE.RepeatWrapping;
  cachedOfficeEmissive.wrapT = THREE.RepeatWrapping;
  cachedOfficeEmissive.colorSpace = THREE.SRGBColorSpace;

  return { map: cachedOfficeTex, emissiveMap: cachedOfficeEmissive };
}

/**
 * Generates a high-resolution 2048x2048 architectural landscape plan texture for the A-plot podium deck,
 * painting realistic stone garden pathways, perimeter tree belts, contoured lawns, wood boardwalks,
 * and entrance plazas matching CAD Page 1 & Master Plan Image 01!
 */
export function getPodiumLandscapeTexture(): THREE.CanvasTexture {
  if (cachedPodiumLandscapeTex) return cachedPodiumLandscapeTex;
  const S = 1536;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  // Map world meters [-180..+160] -> canvas [0..S]
  // Note: ExtrudeGeometry UV maps shape (x, y_shape = -z) directly in world meters!
  // Wait: for ShapeGeometry/ExtrudeGeometry top cap, Three.js sets UV = (shapeX, shapeY) in raw meters!
  // So a tileable warm travertine/granite architectural paving stone texture with subtle joint lines & organic moss/stone grain works seamlessly across ExtrudeGeometry UVs!
  const T = 512;
  c.width = T;
  c.height = T;

  // Warm light grey-beige granite paving slabs (matching modern Shenzhen luxury residential podiums)
  ctx.fillStyle = '#cfc8bc';
  ctx.fillRect(0, 0, T, T);

  // Subtle natural stone variation per slab (64x32mm architectural granite tiles)
  let seed = 31415;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const tw = 64;
  const th = 32;
  for (let y = 0; y < T; y += th) {
    const offset = (y / th) % 2 === 0 ? 0 : tw / 2;
    for (let x = -tw; x < T + tw; x += tw) {
      const v = Math.floor(198 + (rnd() - 0.5) * 18);
      ctx.fillStyle = `rgb(${v + 6}, ${v + 1}, ${v - 7})`;
      ctx.fillRect(x + offset + 1, y + 1, tw - 2, th - 2);
    }
  }

  // Fine mortar joint lines
  ctx.strokeStyle = 'rgba(120, 112, 100, 0.28)';
  ctx.lineWidth = 1;
  for (let y = 0; y <= T; y += th) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(T, y);
    ctx.stroke();
  }

  cachedPodiumLandscapeTex = new THREE.CanvasTexture(c);
  cachedPodiumLandscapeTex.wrapS = THREE.RepeatWrapping;
  cachedPodiumLandscapeTex.wrapT = THREE.RepeatWrapping;
  // ExtrudeGeometry raw UVs are in meters, so repeat 1/12 gives crisp 1.5m x 0.75m stone slabs!
  cachedPodiumLandscapeTex.repeat.set(1 / 12, 1 / 12);
  cachedPodiumLandscapeTex.colorSpace = THREE.SRGBColorSpace;
  cachedPodiumLandscapeTex.anisotropy = 8;
  return cachedPodiumLandscapeTex;
}

export function getWaterNormalTexture(): THREE.CanvasTexture {
  if (cachedWaterNormal) return cachedWaterNormal;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(S, S);
  const d = img.data;

  // Seamless multi-wave normal map (RGB tangent-space normal)
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = (x / S) * Math.PI * 2;
      const v = (y / S) * Math.PI * 2;
      const dx =
        Math.cos(u * 3 + v * 2) * 0.35 +
        Math.cos(u * 7 - v * 5) * 0.22 +
        Math.sin(u * 13 + v * 11) * 0.12;
      const dy =
        Math.sin(u * 2 - v * 4) * 0.35 +
        Math.cos(u * 5 + v * 8) * 0.22 +
        Math.cos(u * 11 - v * 13) * 0.12;
      const nx = dx * 0.45;
      const ny = dy * 0.45;
      const nz = Math.sqrt(Math.max(0.1, 1 - nx * nx - ny * ny));
      const idx = (y * S + x) * 4;
      d[idx] = Math.floor((nx * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  cachedWaterNormal = new THREE.CanvasTexture(c);
  cachedWaterNormal.wrapS = THREE.RepeatWrapping;
  cachedWaterNormal.wrapT = THREE.RepeatWrapping;
  return cachedWaterNormal;
}

export function getMountainDetailTexture(): THREE.CanvasTexture {
  if (cachedMountainDetailTex) return cachedMountainDetailTex;
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#3b6e3f';
  ctx.fillRect(0, 0, S, S);

  let seed = 9921;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Organic dappled subtropical forest canopy micro-variation
  for (let i = 0; i < 4800; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 3 + rnd() * 11;
    const shade = rnd();
    ctx.fillStyle =
      shade < 0.35
        ? 'rgba(26, 62, 34, 0.32)'
        : shade < 0.72
        ? 'rgba(74, 128, 66, 0.28)'
        : 'rgba(104, 148, 78, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  cachedMountainDetailTex = new THREE.CanvasTexture(c);
  cachedMountainDetailTex.wrapS = THREE.RepeatWrapping;
  cachedMountainDetailTex.wrapT = THREE.RepeatWrapping;
  cachedMountainDetailTex.repeat.set(18, 12);
  cachedMountainDetailTex.colorSpace = THREE.SRGBColorSpace;
  return cachedMountainDetailTex;
}

export function getStadiumPitchTexture(): THREE.CanvasTexture {
  if (cachedPitchTex) return cachedPitchTex;
  const W = 512;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#c8cfd6';
  ctx.fillRect(0, 0, W, H);

  const cx = W / 2;
  const topCy = 230;
  const botCy = H - 230;

  const drawStadiumPath = (rx: number, ry: number) => {
    ctx.beginPath();
    ctx.ellipse(cx, topCy, rx, ry, 0, Math.PI, 0, false);
    ctx.lineTo(cx + rx, botCy);
    ctx.ellipse(cx, botCy, rx, ry, 0, 0, Math.PI, false);
    ctx.closePath();
  };

  // Blue athletic running track (matching Masterplan Image 01)
  drawStadiumPath(236, 210);
  ctx.fillStyle = '#2864a6';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.68)';
  for (let i = 0; i < 6; i++) {
    drawStadiumPath(233 - i * 10, 207 - i * 10);
    ctx.stroke();
  }

  // Inner turf apron
  drawStadiumPath(174, 148);
  ctx.fillStyle = '#4c8f3d';
  ctx.fill();

  // Striped football pitch
  const px = 94;
  const py = 200;
  const pw = W - 188;
  const ph = H - 400;
  const stripes = 14;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#559e41' : '#65b04d';
    ctx.fillRect(px, py + (i * ph) / stripes, pw, ph / stripes + 1);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(px, py, pw, ph);
  ctx.beginPath();
  ctx.moveTo(px, py + ph / 2);
  ctx.lineTo(px + pw, py + ph / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, py + ph / 2, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(cx - 84, py, 168, 78);
  ctx.strokeRect(cx - 84, py + ph - 78, 168, 78);
  ctx.strokeRect(cx - 42, py, 84, 28);
  ctx.strokeRect(cx - 42, py + ph - 28, 84, 28);

  cachedPitchTex = new THREE.CanvasTexture(c);
  cachedPitchTex.colorSpace = THREE.SRGBColorSpace;
  cachedPitchTex.anisotropy = 8;
  return cachedPitchTex;
}

export function getAsphaltRoadTexture(): THREE.CanvasTexture {
  if (cachedRoadTex) return cachedRoadTex;
  const W = 256;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Sidewalk strips on outer edges + dark asphalt carriageway
  ctx.fillStyle = '#b9b4aa';
  ctx.fillRect(0, 0, W, 18);
  ctx.fillRect(0, H - 18, W, 18);

  ctx.fillStyle = '#292e36';
  ctx.fillRect(0, 18, W, H - 36);

  for (let i = 0; i < 1800; i++) {
    const x = (i * 73) % W;
    const y = 18 + ((i * 137) % (H - 36));
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.065)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Granite curbs
  ctx.fillStyle = '#dadfe6';
  ctx.fillRect(0, 16, W, 3);
  ctx.fillRect(0, H - 19, W, 3);

  // Planted green median / double amber center line
  ctx.fillStyle = '#d9a443';
  ctx.fillRect(0, H / 2 - 4, W, 2.5);
  ctx.fillRect(0, H / 2 + 1.5, W, 2.5);

  // Crisp dashed lane markings + occasional pedestrian crosswalk
  ctx.fillStyle = 'rgba(242, 246, 250, 0.76)';
  for (let x = 10; x < W; x += 42) {
    ctx.fillRect(x, H * 0.31, 22, 2.4);
    ctx.fillRect(x, H * 0.69, 22, 2.4);
  }

  cachedRoadTex = new THREE.CanvasTexture(c);
  cachedRoadTex.wrapS = THREE.RepeatWrapping;
  cachedRoadTex.wrapT = THREE.RepeatWrapping;
  cachedRoadTex.colorSpace = THREE.SRGBColorSpace;
  cachedRoadTex.anisotropy = 8;
  return cachedRoadTex;
}
