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
let cachedPodiumRoughnessTex: THREE.CanvasTexture | null = null;
let cachedCyanTrackTex: THREE.CanvasTexture | null = null;
let cachedMountainDetailTex: THREE.CanvasTexture | null = null;
let cachedYucaiBrickGridTex: THREE.CanvasTexture | null = null;
let cachedYucaiGateSignTex: THREE.CanvasTexture | null = null;
let cachedXifuPortalSignTex: THREE.CanvasTexture | null = null;
let cachedXifuLedSignTex: THREE.CanvasTexture | null = null;
let cachedAcousticShedTex: THREE.CanvasTexture | null = null;
let cachedSoftCloudTex: THREE.CanvasTexture | null = null;
let cachedSunHaloTex: THREE.CanvasTexture | null = null;

export function getTowerFacadeTextures() {
  if (cachedFacadeDay && cachedFacadeNightEmissive && cachedFacadeRoughness && cachedFacadeBump) {
    return {
      map: cachedFacadeDay,
      emissiveMap: cachedFacadeNightEmissive,
      roughnessMap: cachedFacadeRoughness,
      bumpMap: cachedFacadeBump,
    };
  }

  // Calibrated directly to close-up real photos 04, 08, 14, 15:
  // Warm champagne-taupe aluminum corner panels (#cfc0ad) with hairline panel seams,
  // Horizontal dark-bronze 6-slat micro-louver spandrel grilles above 4-pane silver-framed casement windows!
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

  // Base warm champagne-taupe fluorocarbon aluminum cladding (Photos 14 & 15)
  const spandrelGrad = ctx.createLinearGradient(0, 0, 0, H);
  spandrelGrad.addColorStop(0, '#d8cab8');
  spandrelGrad.addColorStop(0.22, '#cbbba7');
  spandrelGrad.addColorStop(0.86, '#d2c3b0');
  spandrelGrad.addColorStop(1, '#b3a390');
  ctx.fillStyle = spandrelGrad;
  ctx.fillRect(0, 0, W, H);

  // Fine architectural aluminum panel seam grid (2x3 joint lines visible in Photo 14 & 15)
  ctx.strokeStyle = 'rgba(88, 76, 64, 0.34)';
  ctx.lineWidth = 1.4;
  for (let gx = 0; gx <= W; gx += 64) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 34);
  ctx.lineTo(W, 34);
  ctx.stroke();

  // Roughness base: satin fluorocarbon aluminum/stone (0.58)
  rctx.fillStyle = 'rgb(152,152,152)';
  rctx.fillRect(0, 0, W, H);

  // Bump base
  bctx.fillStyle = 'rgb(212,212,212)';
  bctx.fillRect(0, 0, W, H);

  const bays = [
    { x: 22, w: 100, type: 'window' as const },
    { x: 134, w: 112, type: 'balcony' as const },
    { x: 264, w: 112, type: 'balcony' as const },
    { x: 390, w: 98, type: 'window' as const },
  ];

  bays.forEach((bay) => {
    // 1) Horizontal 6-slat metallic micro-louver spandrel grille directly above window (Photo 08 & Photo 15!)
    const ly = 5;
    const lh = 27;
    ctx.fillStyle = '#383838';
    ctx.fillRect(bay.x, ly, bay.w, lh);
    for (let s = 0; s < 5; s++) {
      const sy = ly + 3 + s * 5;
      ctx.fillStyle = '#8b837a';
      ctx.fillRect(bay.x + 2, sy, bay.w - 4, 2.2);
      bctx.fillStyle = 'rgb(125,125,125)';
      bctx.fillRect(bay.x + 2, sy, bay.w - 4, 2.2);
    }
    // Silver vertical divider splitting the louver grille into 2 halves (Photo 15!)
    ctx.fillStyle = '#b9b4ac';
    ctx.fillRect(bay.x + Math.floor(bay.w * 0.5) - 1.5, ly, 3, lh);
    rctx.fillStyle = 'rgb(118,118,118)';
    rctx.fillRect(bay.x, ly, bay.w, lh);

    // 2) 4-Pane Silver-Anodized Casement Window + Low-E Blue-Slate Reflective Glass (Photo 08 & 15!)
    const wy = 33;
    const wh = H - 38;

    // Outer silver-grey aluminum window frame
    ctx.fillStyle = '#9aa0a6';
    ctx.fillRect(bay.x, wy, bay.w, wh);
    ctx.fillStyle = '#252c34';
    ctx.fillRect(bay.x + 2, wy + 2, bay.w - 4, wh - 4);

    bctx.fillStyle = 'rgb(52,52,52)';
    bctx.fillRect(bay.x + 4, wy + 4, bay.w - 8, wh - 8);

    // Sky-reflecting Low-E glass gradient
    const grad = ctx.createLinearGradient(bay.x, wy, bay.x + bay.w * 0.4, wy + wh);
    grad.addColorStop(0, '#365169');
    grad.addColorStop(0.48, '#53738c');
    grad.addColorStop(0.6, '#3b566d');
    grad.addColorStop(1, '#1e2e3d');
    ctx.fillStyle = grad;
    ctx.fillRect(bay.x + 4, wy + 4, bay.w - 8, wh - 8);

    // Subtle light interior sheer curtain / room reflection
    ctx.fillStyle = 'rgba(235, 232, 224, 0.16)';
    ctx.fillRect(bay.x + 7, wy + 6, Math.floor((bay.w - 14) * 0.24), wh - 12);

    // 4-pane vertical silver casement mullions + transom bar (exact match to Photo 15!)
    ctx.fillStyle = '#8e959c';
    for (let p = 1; p <= 3; p++) {
      const mx = bay.x + Math.floor((bay.w * p) / 4) - 1.2;
      ctx.fillRect(mx, wy + 2, 2.4, wh - 4);
      bctx.fillStyle = 'rgb(175,175,175)';
      bctx.fillRect(mx, wy + 2, 2.4, wh - 4);
    }
    ctx.fillRect(bay.x + 2, wy + Math.floor(wh * 0.72), bay.w - 4, 2.2);

    if (bay.type === 'balcony') {
      ctx.fillStyle = 'rgba(182, 210, 228, 0.34)';
      ctx.fillRect(bay.x + 3, wy + Math.floor(wh * 0.52), bay.w - 6, Math.floor(wh * 0.45));
      ctx.fillStyle = '#7c848c';
      ctx.fillRect(bay.x + 2, wy + Math.floor(wh * 0.5), bay.w - 4, 3.5);
    }

    // Satin Low-E glass roughness (0.28 — avoids sub-pixel specular firefly shimmer during camera rotation!)
    rctx.fillStyle = 'rgb(72,72,72)';
    rctx.fillRect(bay.x + 4, wy + 4, bay.w - 8, wh - 8);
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

  // Calibrated to Dusk Photos 05, 06, 07: ~24% natural lived-in warm/cool lit rooms so dark glass & golden LED lines shine!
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
      const r = rand();
      if (r < 0.25) {
        const wy = yOff + 33;
        const wh = H - 38;
        const tone = rand();
        const g = meCtx.createLinearGradient(bay.x, wy, bay.x, wy + wh);
        if (tone < 0.68) {
          g.addColorStop(0, '#ffe0a3');
          g.addColorStop(0.6, '#eba854');
          g.addColorStop(1, '#824c1c');
        } else if (tone < 0.88) {
          g.addColorStop(0, '#e3f2ff');
          g.addColorStop(0.6, '#9ec4e6');
          g.addColorStop(1, '#4c6d8c');
        } else {
          g.addColorStop(0, '#f2b26b');
          g.addColorStop(1, '#5e3410');
        }
        meCtx.fillStyle = g;
        meCtx.fillRect(bay.x + 6, wy + 6, bay.w - 12, wh - 12);

        meCtx.fillStyle = '#0a0e14';
        for (let p = 1; p <= 3; p++) {
          const mx = bay.x + Math.floor((bay.w * p) / 4) - 1.2;
          meCtx.fillRect(mx, wy + 2, 2.4, wh - 4);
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

/**
 * Cool light silver-grey granite ashlar strip paving + wet-stone dusk specular roughness map
 * (exact match to Photos 03, 05, 07, 08!).
 */
export function getPodiumLandscapeTexture(): THREE.CanvasTexture {
  if (cachedPodiumLandscapeTex) return cachedPodiumLandscapeTex;
  const T = 512;
  const c = document.createElement('canvas');
  c.width = T;
  c.height = T;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#cfd4d8';
  ctx.fillRect(0, 0, T, T);

  let seed = 31415;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Long staggered silver-grey granite strip tiles (Photo 03 & Photo 08!)
  const tw = 96;
  const th = 24;
  for (let y = 0; y < T; y += th) {
    const offset = ((y / th) * 37) % tw;
    for (let x = -tw; x < T + tw; x += tw) {
      const v = Math.floor(204 + (rnd() - 0.5) * 20);
      ctx.fillStyle = `rgb(${v}, ${v + 3}, ${v + 7})`;
      ctx.fillRect(x + offset + 1, y + 1, tw - 2, th - 1.5);
    }
  }

  ctx.strokeStyle = 'rgba(115, 124, 134, 0.32)';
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
  cachedPodiumLandscapeTex.repeat.set(1 / 10, 1 / 10);
  cachedPodiumLandscapeTex.colorSpace = THREE.SRGBColorSpace;
  cachedPodiumLandscapeTex.anisotropy = 8;
  return cachedPodiumLandscapeTex;
}

export function getPodiumRoughnessTexture(): THREE.CanvasTexture {
  if (cachedPodiumRoughnessTex) return cachedPodiumRoughnessTex;
  const T = 256;
  const c = document.createElement('canvas');
  c.width = T;
  c.height = T;
  const ctx = c.getContext('2d')!;

  // Satin honed stone roughness so warm dusk pavilion lights shimmer across the plaza (Photos 05 & 07!)
  ctx.fillStyle = 'rgb(112,112,112)';
  ctx.fillRect(0, 0, T, T);
  let s = 5151;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let y = 0; y < T; y += 16) {
    for (let x = 0; x < T; x += 48) {
      const r = Math.floor(82 + rnd() * 56);
      ctx.fillStyle = `rgb(${r},${r},${r})`;
      ctx.fillRect(x + 1, y + 1, 46, 14);
    }
  }
  cachedPodiumRoughnessTex = new THREE.CanvasTexture(c);
  cachedPodiumRoughnessTex.wrapS = THREE.RepeatWrapping;
  cachedPodiumRoughnessTex.wrapT = THREE.RepeatWrapping;
  cachedPodiumRoughnessTex.repeat.set(1 / 10, 1 / 10);
  return cachedPodiumRoughnessTex;
}

/**
 * Dual-lane Teal-Cyan EPDM Jogging Track Texture with white lane stripes & RUNNING >>> chevrons (Photo 03 & Photo 07!).
 */
export function getCyanTrackTexture(): THREE.CanvasTexture {
  if (cachedCyanTrackTex) return cachedCyanTrackTex;
  const W = 512;
  const H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Teal-cyan EPDM rubber surface (#2c8d98)
  ctx.fillStyle = '#2d8e99';
  ctx.fillRect(0, 0, W, H);

  // Subtle EPDM rubber granule speckle
  for (let i = 0; i < 1400; i++) {
    const x = (i * 97) % W;
    const y = (i * 53) % H;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,40,48,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Crisp white outer border lines + dashed/solid center lane divider (Photo 03!)
  ctx.fillStyle = 'rgba(246, 250, 252, 0.9)';
  ctx.fillRect(0, 8, W, 4);
  ctx.fillRect(0, H - 12, W, 4);
  ctx.fillRect(0, H / 2 - 1.5, W, 3);

  // White directional chevrons ">>>" & "RUNNING" stencil marker (Photo 03 top-center!)
  ctx.strokeStyle = 'rgba(248, 252, 255, 0.88)';
  ctx.lineWidth = 3.5;
  for (let k = 0; k < 3; k++) {
    const cx = 210 + k * 18;
    const cy = H * 0.28;
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 8);
    ctx.lineTo(cx + 5, cy);
    ctx.lineTo(cx - 6, cy + 8);
    ctx.stroke();
  }
  ctx.font = 'bold 13px sans-serif';
  ctx.fillStyle = 'rgba(248, 252, 255, 0.86)';
  ctx.fillText('RUNNING', 118, H * 0.33);

  cachedCyanTrackTex = new THREE.CanvasTexture(c);
  cachedCyanTrackTex.wrapS = THREE.RepeatWrapping;
  cachedCyanTrackTex.wrapT = THREE.ClampToEdgeWrapping;
  cachedCyanTrackTex.repeat.set(16, 1);
  cachedCyanTrackTex.colorSpace = THREE.SRGBColorSpace;
  cachedCyanTrackTex.anisotropy = 8;
  return cachedCyanTrackTex;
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

  ctx.fillStyle = '#cfc4b4';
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
    // Champagne-bronze horizontal slab cornice & dark louver line
    ctx.fillStyle = '#9c8a75';
    ctx.fillRect(0, r * rh, W, 4);
    ctx.fillStyle = '#e5dcd0';
    ctx.fillRect(0, r * rh + 4, W, 2.5);
    for (let col = 0; col < cols; col++) {
      const wx = col * cw + 3;
      const wy = r * rh + 7;
      const ww = cw - 6;
      const wh = rh - 9;
      ctx.fillStyle = '#26303b';
      ctx.fillRect(wx, wy, ww, wh);
      const g = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      g.addColorStop(0, '#38546e');
      g.addColorStop(0.55, '#4d6f8c');
      g.addColorStop(1, '#223547');
      ctx.fillStyle = g;
      ctx.fillRect(wx + 1.5, wy + 1.5, ww - 3, wh - 3);
      // Vertical casement mullion
      ctx.fillStyle = '#7e868f';
      ctx.fillRect(wx + ww * 0.5 - 0.8, wy + 1, 1.6, wh - 2);
      if (rnd() < 0.24) {
        ectx.fillStyle = rnd() < 0.72 ? '#ffd896' : '#cfe7ff';
        ectx.fillRect(wx + 2.5, wy + 2.5, ww - 5, wh - 5);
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

  ctx.fillStyle = '#262d36';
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
      g.addColorStop(0, '#324b61');
      g.addColorStop(1, '#1b2b3a');
      ctx.fillStyle = g;
      ctx.fillRect(x + 6, y + 7, cw - 8, rh - 10);

      if (rnd() < 0.26) {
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

export function getWaterNormalTexture(): THREE.CanvasTexture {
  if (cachedWaterNormal) return cachedWaterNormal;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(S, S);
  const d = img.data;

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

  ctx.fillStyle = '#36683a';
  ctx.fillRect(0, 0, S, S);

  let seed = 9921;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 4800; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = 3 + rnd() * 11;
    const shade = rnd();
    ctx.fillStyle =
      shade < 0.35
        ? 'rgba(22, 54, 29, 0.34)'
        : shade < 0.72
        ? 'rgba(70, 122, 62, 0.28)'
        : 'rgba(108, 126, 86, 0.22)';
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

  // Terracotta-red 6-lane athletic running track (exact match to delivered Yucai Qiuzhen School aerials 03 & 06!)
  drawStadiumPath(236, 210);
  ctx.fillStyle = '#c24e3c';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.74)';
  for (let i = 0; i < 6; i++) {
    drawStadiumPath(233 - i * 10, 207 - i * 10);
    ctx.stroke();
  }

  drawStadiumPath(174, 148);
  ctx.fillStyle = '#4c8f3d';
  ctx.fill();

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

  ctx.fillStyle = '#dadfe6';
  ctx.fillRect(0, 16, W, 3);
  ctx.fillRect(0, H - 19, W, 3);

  ctx.fillStyle = '#d9a443';
  ctx.fillRect(0, H / 2 - 4, W, 2.5);
  ctx.fillRect(0, H / 2 + 1.5, W, 2.5);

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

/**
 * Red-Brick & Pure-White Box-Grid Classroom Facade Texture for 蛇口育才教育集团育才求真学校
 * (exact match to real photos 10 & 11: terracotta brick columns/beams, crisp white upper lintel panel,
 * recessed dark classroom glazing, and dark horizontal louver safety rail!).
 */
export function getYucaiRedBrickGridTexture(): THREE.CanvasTexture {
  if (cachedYucaiBrickGridTex) return cachedYucaiBrickGridTex;
  const W = 512;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Base terracotta kiln-red brick masonry (#b34b3b)
  ctx.fillStyle = '#b24b3a';
  ctx.fillRect(0, 0, W, H);

  // Subtle brick bond course texture
  for (let y = 0; y < H; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,235,220,0.08)' : 'rgba(60,15,10,0.12)';
    ctx.fillRect(0, y, W, 1);
  }

  const cols = 6;
  const rows = 4; // 4 upper academic floors above 1F pilotis
  const cw = W / cols;
  const rh = H / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const bx = col * cw + 8;
      const by = r * rh + 7;
      const bw = cw - 16;
      const bh = rh - 13;

      // Crisp white recessed upper sunshade spandrel panel (Photo 10 & 11!)
      ctx.fillStyle = '#eef1f5';
      ctx.fillRect(bx, by, bw, Math.floor(bh * 0.3));

      // Recessed classroom window glazing
      const g = ctx.createLinearGradient(bx, by + bh * 0.3, bx, by + bh);
      g.addColorStop(0, '#1e3042');
      g.addColorStop(1, '#36526b');
      ctx.fillStyle = g;
      ctx.fillRect(bx + 2, by + Math.floor(bh * 0.3), bw - 4, Math.floor(bh * 0.7));

      // Dark charcoal horizontal louver balcony rail across bottom 32% of bay (Photo 11!)
      const ry = by + Math.floor(bh * 0.66);
      const rbh = Math.floor(bh * 0.34);
      ctx.fillStyle = '#242930';
      ctx.fillRect(bx + 1, ry, bw - 2, rbh);
      ctx.fillStyle = '#6c747e';
      for (let ly = ry + 2; ly < ry + rbh - 1; ly += 3.5) {
        ctx.fillRect(bx + 2, ly, bw - 4, 1.4);
      }
    }
  }

  cachedYucaiBrickGridTex = new THREE.CanvasTexture(c);
  cachedYucaiBrickGridTex.wrapS = THREE.RepeatWrapping;
  cachedYucaiBrickGridTex.wrapT = THREE.ClampToEdgeWrapping;
  cachedYucaiBrickGridTex.colorSpace = THREE.SRGBColorSpace;
  cachedYucaiBrickGridTex.anisotropy = 8;
  return cachedYucaiBrickGridTex;
}

/**
 * Main Entrance Gate Red-Brick Wall with White Metallic Relief Characters:
 * "深圳市蛇口育才教育集团 / 育才求真学校" (exact match to Photo 12!).
 */
export function getYucaiGateSignTexture(): THREE.CanvasTexture {
  if (cachedYucaiGateSignTex) return cachedYucaiGateSignTex;
  const W = 640;
  const H = 192;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#bd523f';
  ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 5) {
    ctx.fillStyle = y % 10 === 0 ? 'rgba(255,230,210,0.1)' : 'rgba(65,18,12,0.12)';
    ctx.fillRect(0, y, W, 1.5);
  }

  // Silver-grey aluminum portal frame along lower half (Photo 12!)
  ctx.fillStyle = '#9aa3ad';
  ctx.fillRect(96, 108, 456, 84);
  ctx.fillStyle = '#182028';
  ctx.fillRect(126, 126, 396, 66);

  // Stylized white Yucai wave-book emblem on left
  ctx.strokeStyle = '#f5f7fa';
  ctx.lineWidth = 5;
  ctx.strokeRect(76, 32, 48, 46);
  ctx.beginPath();
  ctx.moveTo(82, 48);
  ctx.quadraticCurveTo(100, 38, 118, 48);
  ctx.moveTo(82, 60);
  ctx.quadraticCurveTo(100, 50, 118, 60);
  ctx.stroke();

  // Explicitly reset textAlign='left' so all 6 characters of "育才求真学校" render 100% centered with wide margins!
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f7f9fc';
  ctx.font = '600 18px "Microsoft YaHei", "Noto Sans SC", sans-serif';
  ctx.fillText('深 圳 市 蛇 口 育 才 教 育 集 团', 144, 46);
  ctx.font = 'bold 46px "Microsoft YaHei", "Noto Sans SC", sans-serif';
  ctx.fillText('育 才 求 真 学 校', 144, 93);

  cachedYucaiGateSignTex = new THREE.CanvasTexture(c);
  cachedYucaiGateSignTex.colorSpace = THREE.SRGBColorSpace;
  cachedYucaiGateSignTex.anisotropy = 8;
  return cachedYucaiGateSignTex;
}

/**
 * Cream-Travertine Stone Portal Engraved Sign "深铁熙府" (Photo 02!)
 */
export function getXifuPortalSignTexture(): THREE.CanvasTexture {
  if (cachedXifuPortalSignTex) return cachedXifuPortalSignTex;
  const W = 128;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#e5ddd0';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(130, 120, 106, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 0; y < H; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#3b352f';
  ctx.font = 'bold 42px "Microsoft YaHei", "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ['深', '铁', '熙', '府'].forEach((ch, idx) => {
    ctx.fillText(ch, W / 2, 212 + idx * 68);
  });

  cachedXifuPortalSignTex = new THREE.CanvasTexture(c);
  cachedXifuPortalSignTex.colorSpace = THREE.SRGBColorSpace;
  return cachedXifuPortalSignTex;
}

/**
 * High-Zone Illuminated Warm-White LED Dot-Matrix "熙府" Skyline Emblem (Photo 09!)
 */
export function getXifuLedSignTexture(): THREE.CanvasTexture {
  if (cachedXifuLedSignTex) return cachedXifuLedSignTex;
  const W = 128;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#fff5dc';
  ctx.font = 'bold 74px "Microsoft YaHei", "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('熙', W / 2, 98);
  ctx.fillText('府', W / 2, 206);

  // Subtle LED dot-matrix grid overlay (Photo 09 close-up!)
  ctx.strokeStyle = 'rgba(15, 22, 30, 0.42)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x < W; x += 5) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  cachedXifuLedSignTex = new THREE.CanvasTexture(c);
  cachedXifuLedSignTex.colorSpace = THREE.SRGBColorSpace;
  return cachedXifuLedSignTex;
}

/**
 * Organic Cellular / Leaf-Vein White Space-Frame + Silver-Grey Acoustic Louver & Skylight Texture
 * matching ⑩ 隔音棚 (SOUNDPROOF SHED) in Plan C Master Plan (audit-annotations/01)!
 */
export function getAcousticShedCellularTexture(): THREE.CanvasTexture {
  if (cachedAcousticShedTex) return cachedAcousticShedTex;
  const W = 1024;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Base silver-grey acoustic louver & photovoltaic glass slats
  ctx.fillStyle = '#bcc6d0';
  ctx.fillRect(0, 0, W, H);

  // Fine transverse acoustic louver ribs across the cells (visible inside every cell on Plan C!)
  for (let x = 0; x < W; x += 7) {
    ctx.fillStyle = x % 14 === 0 ? '#9aa6b4' : '#d2dbe4';
    ctx.fillRect(x, 12, 3.5, H - 24);
  }

  // Subtle glass skylight sheen gradient across width
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(72, 138, 168, 0.35)');
  g.addColorStop(0.18, 'rgba(240, 246, 252, 0.18)');
  g.addColorStop(0.5, 'rgba(160, 185, 205, 0.12)');
  g.addColorStop(0.82, 'rgba(240, 246, 252, 0.18)');
  g.addColorStop(1, 'rgba(72, 138, 168, 0.35)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Organic Voronoi / Flowing Leaf-Cell White GRC Structural Web Ribs (exact match to Plan C red boxes!)
  ctx.strokeStyle = '#f7f9fc';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Flowing longitudinal S-ribs
  ctx.lineWidth = 11;
  for (const baseY of [22, H - 22]) {
    ctx.beginPath();
    ctx.moveTo(0, baseY);
    ctx.lineTo(W, baseY);
    ctx.stroke();
  }

  ctx.lineWidth = 10;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 16) {
    const y = H * 0.5 + Math.sin((x / W) * Math.PI * 6) * 34;
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  // Diagonal curved branching ribs forming organic leaf/petal cells
  const cellNodes = 9;
  const stepX = W / cellNodes;
  ctx.lineWidth = 9.5;
  for (let i = 0; i <= cellNodes; i++) {
    const x0 = i * stepX;
    const midY = H * 0.5 + Math.sin((x0 / W) * Math.PI * 6) * 34;
    // Upper petal rib
    ctx.beginPath();
    ctx.moveTo(x0 - 22, 22);
    ctx.quadraticCurveTo(x0 + 18, (22 + midY) * 0.5, x0 + 8, midY);
    ctx.stroke();
    // Lower petal rib
    ctx.beginPath();
    ctx.moveTo(x0 + 8, midY);
    ctx.quadraticCurveTo(x0 - 16, (midY + H - 22) * 0.5, x0 + 24, H - 22);
    ctx.stroke();
  }

  // Teal-blue outer edge trim bands (matching Plan C blue perimeter ribbon!)
  ctx.fillStyle = '#4c94b8';
  ctx.fillRect(0, 0, W, 13);
  ctx.fillRect(0, H - 13, W, 13);

  cachedAcousticShedTex = new THREE.CanvasTexture(c);
  cachedAcousticShedTex.wrapS = THREE.RepeatWrapping;
  cachedAcousticShedTex.wrapT = THREE.ClampToEdgeWrapping;
  cachedAcousticShedTex.colorSpace = THREE.SRGBColorSpace;
  cachedAcousticShedTex.anisotropy = 8;
  return cachedAcousticShedTex;
}

/**
 * Soft Multi-Puff Cumulus Cloud Sprite Texture (smooth radial alpha, zero boxy edges).
 */
export function getSoftCloudTexture(): THREE.CanvasTexture {
  if (cachedSoftCloudTex) return cachedSoftCloudTex;
  const W = 512;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, W, H);

  const puffs = [
    { x: 256, y: 122, r: 96, a: 0.72 },
    { x: 178, y: 134, r: 78, a: 0.62 },
    { x: 336, y: 132, r: 82, a: 0.64 },
    { x: 118, y: 152, r: 58, a: 0.45 },
    { x: 396, y: 150, r: 60, a: 0.46 },
    { x: 222, y: 98, r: 66, a: 0.58 },
    { x: 298, y: 102, r: 64, a: 0.56 },
  ];

  puffs.forEach((p) => {
    // Sunlit white cloud top + soft slate-blue shaded cloud base so cumulus clouds pop against blue sky!
    const g = ctx.createRadialGradient(p.x, p.y - p.r * 0.24, p.r * 0.08, p.x, p.y + p.r * 0.08, p.r);
    g.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, p.a * 1.22)})`);
    g.addColorStop(0.42, `rgba(246, 250, 255, ${p.a * 0.85})`);
    g.addColorStop(0.72, `rgba(192, 210, 230, ${p.a * 0.45})`);
    g.addColorStop(1, 'rgba(180, 200, 224, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  });

  cachedSoftCloudTex = new THREE.CanvasTexture(c);
  cachedSoftCloudTex.colorSpace = THREE.SRGBColorSpace;
  return cachedSoftCloudTex;
}

/**
 * Radiant Solar Corona Glow Sprite Texture for the 3D Sun Position Indicator.
 */
export function getSunHaloTexture(): THREE.CanvasTexture {
  if (cachedSunHaloTex) return cachedSunHaloTex;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;

  const cx = S / 2;
  const g = ctx.createRadialGradient(cx, cx, 6, cx, cx, cx);
  g.addColorStop(0, 'rgba(255, 253, 240, 1.0)');
  g.addColorStop(0.18, 'rgba(255, 232, 165, 0.88)');
  g.addColorStop(0.42, 'rgba(255, 190, 92, 0.36)');
  g.addColorStop(0.72, 'rgba(255, 155, 60, 0.1)');
  g.addColorStop(1, 'rgba(255, 140, 40, 0)');

  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  cachedSunHaloTex = new THREE.CanvasTexture(c);
  cachedSunHaloTex.colorSpace = THREE.SRGBColorSpace;
  return cachedSunHaloTex;
}
