import * as THREE from 'three';

let cachedFacadeDay: THREE.CanvasTexture | null = null;
let cachedFacadeNightEmissive: THREE.CanvasTexture | null = null;
let cachedFacadeRoughness: THREE.CanvasTexture | null = null;
let cachedOfficeTex: THREE.CanvasTexture | null = null;
let cachedOfficeEmissive: THREE.CanvasTexture | null = null;
let cachedPitchTex: THREE.CanvasTexture | null = null;
let cachedRoadTex: THREE.CanvasTexture | null = null;

export function getTowerFacadeTextures() {
  if (cachedFacadeDay && cachedFacadeNightEmissive && cachedFacadeRoughness) {
    return {
      map: cachedFacadeDay,
      emissiveMap: cachedFacadeNightEmissive,
      roughnessMap: cachedFacadeRoughness,
    };
  }

  // 1 tile = 4 window bays wide x 1 floor high (512 x 128 px for ultra-crisp closeups)
  const W = 512;
  const H = 128;

  const dayCanvas = document.createElement('canvas');
  dayCanvas.width = W;
  dayCanvas.height = H;
  const ctx = dayCanvas.getContext('2d')!;

  const emCanvas = document.createElement('canvas');
  emCanvas.width = W;
  emCanvas.height = H;
  const ectx = emCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rctx = roughCanvas.getContext('2d')!;

  // Base warm champagne-beige aluminum/stone spandrel (from real photo 04)
  ctx.fillStyle = '#ddd4c6';
  ctx.fillRect(0, 0, W, H);

  // Horizontal slabband shadow + champagne trim line
  ctx.fillStyle = '#c8bda9';
  ctx.fillRect(0, 0, W, 18);
  ctx.fillStyle = '#eee7dc';
  ctx.fillRect(0, 18, W, 6);
  ctx.fillStyle = '#9a9082';
  ctx.fillRect(0, H - 5, W, 5);

  // Default roughness: matte architectural stone/paint (0.72), glass will be smooth (0.14)
  rctx.fillStyle = 'rgb(185,185,185)';
  rctx.fillRect(0, 0, W, H);

  // Default night emissive: black
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  // 4 architectural window / balcony bays per tile
  const bays = [
    { x: 16, w: 102, isBalcony: false },
    { x: 134, w: 112, isBalcony: true },
    { x: 264, w: 112, isBalcony: true },
    { x: 394, w: 102, isBalcony: false },
  ];

  bays.forEach((bay, idx) => {
    const wy = 26;
    const wh = H - 34;

    // Dark basalt-grey aluminum window frame
    ctx.fillStyle = '#2a313a';
    ctx.fillRect(bay.x, wy, bay.w, wh);

    // Glass pane gradient (reflecting sky/mountain tone)
    const grad = ctx.createLinearGradient(bay.x, wy, bay.x, wy + wh);
    grad.addColorStop(0, '#36495c');
    grad.addColorStop(0.55, '#4b6276');
    grad.addColorStop(1, '#293744');
    ctx.fillStyle = grad;
    ctx.fillRect(bay.x + 5, wy + 5, bay.w - 10, wh - 10);

    // Vertical mullions inside window bay
    ctx.fillStyle = '#232a32';
    ctx.fillRect(bay.x + Math.floor(bay.w * 0.5) - 2, wy, 4, wh);

    if (bay.isBalcony) {
      // Laminated glass balcony balustrade on lower half
      ctx.fillStyle = 'rgba(198, 216, 228, 0.36)';
      ctx.fillRect(bay.x + 3, wy + Math.floor(wh * 0.52), bay.w - 6, Math.floor(wh * 0.45));
      // Dark handrail bar
      ctx.fillStyle = '#1f252c';
      ctx.fillRect(bay.x + 2, wy + Math.floor(wh * 0.5), bay.w - 4, 4);
    }

    // Smooth glass roughness
    rctx.fillStyle = 'rgb(36,36,36)';
    rctx.fillRect(bay.x + 4, wy + 4, bay.w - 8, wh - 8);

    // Night interior room glow (varied per bay; tiled rows get modulated by 3D shader/material or multi-row canvas)
    if (idx === 1 || idx === 3) {
      const eGrad = ectx.createLinearGradient(bay.x, wy, bay.x, wy + wh);
      if (idx === 1) {
        eGrad.addColorStop(0, '#ffcf87');
        eGrad.addColorStop(1, '#c9883e');
      } else {
        eGrad.addColorStop(0, '#cce6ff');
        eGrad.addColorStop(1, '#7ea7cc');
      }
      ectx.fillStyle = eGrad;
      ectx.fillRect(bay.x + 7, wy + 8, bay.w - 14, wh - 16);
      // Mullion silhouette over lit window
      ectx.fillStyle = '#05070a';
      ectx.fillRect(bay.x + Math.floor(bay.w * 0.5) - 2, wy, 4, wh);
    }
  });

  // Expand night emissive into an 8-floor tall canvas so lit windows look randomized & organic, never stripey!
  const multiH = H * 8;
  const multiDay = document.createElement('canvas');
  multiDay.width = W;
  multiDay.height = multiH;
  const mdCtx = multiDay.getContext('2d')!;

  const multiRough = document.createElement('canvas');
  multiRough.width = W;
  multiRough.height = multiH;
  const mrCtx = multiRough.getContext('2d')!;

  const multiEm = document.createElement('canvas');
  multiEm.width = W;
  multiEm.height = multiH;
  const meCtx = multiEm.getContext('2d')!;
  meCtx.fillStyle = '#000000';
  meCtx.fillRect(0, 0, W, multiH);

  // Deterministic pseudo-random living window pattern matching photo 03
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let row = 0; row < 8; row++) {
    const yOff = row * H;
    mdCtx.drawImage(dayCanvas, 0, yOff);
    mrCtx.drawImage(roughCanvas, 0, yOff);

    bays.forEach((bay) => {
      const r = rand();
      if (r < 0.44) {
        const wy = yOff + 26;
        const wh = H - 34;
        const tone = rand();
        const g = meCtx.createLinearGradient(bay.x, wy, bay.x, wy + wh);
        if (tone < 0.68) {
          // Warm cozy home light
          g.addColorStop(0, '#ffd89a');
          g.addColorStop(1, '#b87735');
        } else if (tone < 0.88) {
          // Neutral daylight LED interior
          g.addColorStop(0, '#e3f0ff');
          g.addColorStop(1, '#84a3c2');
        } else {
          // Soft amber dim bedroom light
          g.addColorStop(0, '#e8a85f');
          g.addColorStop(1, '#78491d');
        }
        meCtx.fillStyle = g;
        meCtx.fillRect(bay.x + 7, wy + 8, bay.w - 14, wh - 16);
        meCtx.fillStyle = '#05070a';
        meCtx.fillRect(bay.x + Math.floor(bay.w * 0.5) - 2, wy, 4, wh);
        if (bay.isBalcony) {
          meCtx.fillStyle = 'rgba(10, 14, 20, 0.45)';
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

  return {
    map: cachedFacadeDay,
    emissiveMap: cachedFacadeNightEmissive,
    roughnessMap: cachedFacadeRoughness,
  };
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

  ctx.fillStyle = '#2d333b';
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
    // Horizontal aluminum mullion
    ctx.fillStyle = '#474f59';
    ctx.fillRect(0, r * rh, W, 7);
    for (let col = 0; col < cols; col++) {
      const x = col * cw;
      const y = r * rh;
      ctx.fillStyle = '#505862';
      ctx.fillRect(x, y, 6, rh);

      const g = ctx.createLinearGradient(x, y, x + cw, y + rh);
      g.addColorStop(0, '#2a3d4f');
      g.addColorStop(1, '#1b2836');
      ctx.fillStyle = g;
      ctx.fillRect(x + 6, y + 7, cw - 8, rh - 10);

      if (rnd() < 0.28) {
        ectx.fillStyle = rnd() < 0.6 ? '#ffe8b8' : '#d2ebff';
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

export function getStadiumPitchTexture(): THREE.CanvasTexture {
  if (cachedPitchTex) return cachedPitchTex;
  const W = 512;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;

  // Blue outer athletic track (matching Image 01 blue track!)
  ctx.fillStyle = '#2e66a8';
  ctx.fillRect(0, 0, W, H);

  // Track oval lanes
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

  // Track surface (royal blue lanes with crisp white lane dividers)
  drawStadiumPath(232, 206);
  ctx.fillStyle = '#2b6cb3';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  for (let i = 0; i < 5; i++) {
    drawStadiumPath(230 - i * 11, 204 - i * 11);
    ctx.stroke();
  }

  // Inner turf apron
  drawStadiumPath(174, 148);
  ctx.fillStyle = '#4e913e';
  ctx.fill();

  // Striped football pitch rectangle
  const px = 94;
  const py = 200;
  const pw = W - 188;
  const ph = H - 400;
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#5aa445' : '#67b34f';
    ctx.fillRect(px, py + (i * ph) / stripes, pw, ph / stripes + 1);
  }

  // Crisp white FIFA pitch markings
  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = 3;
  ctx.strokeRect(px, py, pw, ph);
  // Halfway line & center circle
  ctx.beginPath();
  ctx.moveTo(px, py + ph / 2);
  ctx.lineTo(px + pw, py + ph / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, py + ph / 2, 46, 0, Math.PI * 2);
  ctx.stroke();
  // Penalty boxes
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

  ctx.fillStyle = '#2b3038';
  ctx.fillRect(0, 0, W, H);

  // Subtle asphalt aggregate grain
  for (let i = 0; i < 1600; i++) {
    const x = (i * 73) % W;
    const y = (i * 137) % H;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Side curb lines
  ctx.fillStyle = '#cfd5dc';
  ctx.fillRect(0, 8, W, 4);
  ctx.fillRect(0, H - 12, W, 4);

  // Center double amber/yellow line
  ctx.fillStyle = '#d8a648';
  ctx.fillRect(0, H / 2 - 4, W, 2.5);
  ctx.fillRect(0, H / 2 + 1.5, W, 2.5);

  // Dashed lane dividers
  ctx.fillStyle = 'rgba(240, 244, 248, 0.72)';
  for (let x = 10; x < W; x += 42) {
    ctx.fillRect(x, H * 0.27, 22, 2.5);
    ctx.fillRect(x, H * 0.73, 22, 2.5);
  }

  cachedRoadTex = new THREE.CanvasTexture(c);
  cachedRoadTex.wrapS = THREE.RepeatWrapping;
  cachedRoadTex.wrapT = THREE.RepeatWrapping;
  cachedRoadTex.colorSpace = THREE.SRGBColorSpace;
  cachedRoadTex.anisotropy = 8;
  return cachedRoadTex;
}
