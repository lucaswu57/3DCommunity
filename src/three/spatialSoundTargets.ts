import * as THREE from 'three';
import { sampleChiwanMountainHeight, sampleGuihangRoadSlope } from './solarAndTerrain';

export interface BirdSeed {
  id: string;
  species: 'seagull' | 'mountain-kite' | 'mountain-egret';
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  baseAlt: number;
  altAmp: number;
  w1: number;
  w2: number;
  w3: number;
  ph1: number;
  ph2: number;
  ph3: number;
  flapFreq: number;
  glideCycle: number;
  scale: number;
}

export type VehicleModelKind =
  | 'han-ev'
  | 'aito-m9'
  | 'model-y'
  | 'sz-taxi'
  | 'sz-bus'
  | 'port-truck';

export interface VehicleSpawnSpec {
  id: string;
  corridor: 'chiwan' | 'guihang' | 'xinghai';
  kind: VehicleModelKind;
  laneZ: number;
  dir: 1 | -1;
  speed: number;
  phaseOffset: number;
  span: number;
  bodyColor: string;
  roofColor?: string;
  containerColor?: string;
}

// Shared Fleet Definition (used by both 3D Renderer & 3D Proximity Audio Doppler Tracker!)
export const ROAD_FLEET_SPECS: VehicleSpawnSpec[] = [
  // === 赤湾路 (Chiwan Road — group pos [-230, 0.3, 157], rotY +0.11) ===
  { id: 'cw-e1', corridor: 'chiwan', kind: 'han-ev', laneZ: 3.4, dir: 1, speed: 15.5, phaseOffset: 40, span: 1520, bodyColor: '#9e242b' },
  { id: 'cw-e2', corridor: 'chiwan', kind: 'aito-m9', laneZ: 3.4, dir: 1, speed: 16.2, phaseOffset: 240, span: 1520, bodyColor: '#223142', roofColor: '#e2e8f0' },
  { id: 'cw-e3', corridor: 'chiwan', kind: 'sz-taxi', laneZ: 7.2, dir: 1, speed: 13.8, phaseOffset: 410, span: 1520, bodyColor: '#1d70c9' },
  { id: 'cw-e4', corridor: 'chiwan', kind: 'model-y', laneZ: 3.4, dir: 1, speed: 16.8, phaseOffset: 630, span: 1520, bodyColor: '#f1f5f9' },
  { id: 'cw-e5', corridor: 'chiwan', kind: 'sz-bus', laneZ: 7.4, dir: 1, speed: 11.4, phaseOffset: 820, span: 1520, bodyColor: '#1e64b8' },
  { id: 'cw-e6', corridor: 'chiwan', kind: 'port-truck', laneZ: 7.6, dir: 1, speed: 10.6, phaseOffset: 1140, span: 1520, bodyColor: '#dce2e8', containerColor: '#1f5e8f' },
  { id: 'cw-e7', corridor: 'chiwan', kind: 'han-ev', laneZ: 3.4, dir: 1, speed: 15.8, phaseOffset: 1340, span: 1520, bodyColor: '#20262e' },

  { id: 'cw-w1', corridor: 'chiwan', kind: 'model-y', laneZ: -3.4, dir: -1, speed: 15.6, phaseOffset: 110, span: 1520, bodyColor: '#8e97a4' },
  { id: 'cw-w2', corridor: 'chiwan', kind: 'sz-taxi', laneZ: -7.2, dir: -1, speed: 13.6, phaseOffset: 315, span: 1520, bodyColor: '#1d70c9' },
  { id: 'cw-w3', corridor: 'chiwan', kind: 'aito-m9', laneZ: -3.4, dir: -1, speed: 16.4, phaseOffset: 540, span: 1520, bodyColor: '#1f4238', roofColor: '#dce3ec' },
  { id: 'cw-w4', corridor: 'chiwan', kind: 'port-truck', laneZ: -7.6, dir: -1, speed: 10.8, phaseOffset: 790, span: 1520, bodyColor: '#c43a2f', containerColor: '#2b7856' },
  { id: 'cw-w5', corridor: 'chiwan', kind: 'han-ev', laneZ: -3.4, dir: -1, speed: 15.9, phaseOffset: 1060, span: 1520, bodyColor: '#e3e8ef' },
  { id: 'cw-w6', corridor: 'chiwan', kind: 'sz-bus', laneZ: -7.4, dir: -1, speed: 11.6, phaseOffset: 1310, span: 1520, bodyColor: '#1e64b8' },

  // === 归航路 (Guihang Road — 南低北高坡道 group pos [326.9, 0, 3.0], rotY -1.4602) ===
  { id: 'gh-1', corridor: 'guihang', kind: 'aito-m9', laneZ: 3.5, dir: 1, speed: 9.4, phaseOffset: 18, span: 183, bodyColor: '#b5a590', roofColor: '#eef2f6' },
  { id: 'gh-2', corridor: 'guihang', kind: 'sz-taxi', laneZ: 3.5, dir: 1, speed: 9.2, phaseOffset: 108, span: 183, bodyColor: '#1d70c9' },
  { id: 'gh-3', corridor: 'guihang', kind: 'model-y', laneZ: -3.5, dir: -1, speed: 9.8, phaseOffset: 56, span: 183, bodyColor: '#f2f5f9' },
  { id: 'gh-4', corridor: 'guihang', kind: 'han-ev', laneZ: -3.5, dir: -1, speed: 9.3, phaseOffset: 146, span: 183, bodyColor: '#9e242b' },

  // === 兴海大道 (Xinghai Avenue — group pos [645, 0.33, 95], rotY -1.08) ===
  { id: 'xh-1', corridor: 'xinghai', kind: 'han-ev', laneZ: 4.2, dir: 1, speed: 15.2, phaseOffset: 80, span: 680, bodyColor: '#dfe5ed' },
  { id: 'xh-2', corridor: 'xinghai', kind: 'port-truck', laneZ: 8.0, dir: 1, speed: 11.2, phaseOffset: 380, span: 680, bodyColor: '#e2e7ed', containerColor: '#b54838' },
  { id: 'xh-3', corridor: 'xinghai', kind: 'aito-m9', laneZ: -4.2, dir: -1, speed: 15.6, phaseOffset: 210, span: 680, bodyColor: '#253345', roofColor: '#e2e8f0' },
  { id: 'xh-4', corridor: 'xinghai', kind: 'sz-taxi', laneZ: -7.6, dir: -1, speed: 13.8, phaseOffset: 520, span: 680, bodyColor: '#1d70c9' },
];

export const ALL_BIRD_SEEDS: BirdSeed[] = (() => {
  const list: BirdSeed[] = [];

  const gullCenters: [number, number, number, number, number][] = [
    [-180, 485, 135, 95, 26],
    [-55, 535, 145, 110, 30],
    [95, 495, 130, 92, 24],
    [230, 560, 150, 105, 32],
    [-285, 560, 150, 110, 34],
    [-365, 495, 140, 105, 38],
    [-430, 615, 165, 120, 44],
    [-240, 430, 125, 90, 29],
    [35, 645, 155, 120, 28],
    [165, 440, 118, 84, 22],
    [-115, 430, 112, 78, 21],
    [-320, 680, 170, 125, 42],
  ];
  gullCenters.forEach(([cx, cz, rx, rz, alt], i) => {
    const baseW = 0.085 + (i % 4) * 0.014;
    list.push({
      id: `seagull-${i}`,
      species: 'seagull',
      cx,
      cz,
      rx,
      rz,
      baseAlt: alt,
      altAmp: 7.5 + (i % 3) * 2.5,
      w1: baseW,
      w2: baseW * 1.4142 * 0.67,
      w3: baseW * 2.236 * 0.39,
      ph1: i * 1.93,
      ph2: i * 2.71 + 0.6,
      ph3: i * 3.47 + 1.2,
      flapFreq: 3.6 + (i % 3) * 0.45,
      glideCycle: 6.8 + (i % 4) * 1.7,
      scale: 2.35 + (i % 3) * 0.25,
    });
  });

  const mtnCenters: [number, number, number, number, number, 'mountain-kite' | 'mountain-egret'][] = [
    [-135, -205, 78, 62, 22, 'mountain-kite'],
    [-35, -245, 92, 68, 26, 'mountain-kite'],
    [85, -295, 96, 74, 28, 'mountain-kite'],
    [195, -355, 105, 82, 30, 'mountain-kite'],
    [265, -265, 88, 66, 24, 'mountain-kite'],
    [35, -385, 110, 78, 32, 'mountain-kite'],
    [-85, -170, 64, 52, 17, 'mountain-egret'],
    [135, -225, 72, 56, 19, 'mountain-egret'],
    [235, -315, 76, 60, 21, 'mountain-egret'],
    [-18, -310, 82, 64, 20, 'mountain-egret'],
  ];
  mtnCenters.forEach(([cx, cz, rx, rz, alt, sp], i) => {
    const baseW = 0.095 + (i % 5) * 0.013;
    list.push({
      id: `mtn-bird-${i}`,
      species: sp,
      cx,
      cz,
      rx,
      rz,
      baseAlt: alt,
      altAmp: 8.5 + (i % 3) * 2.8,
      w1: baseW,
      w2: baseW * 1.618 * 0.61,
      w3: baseW * 2.236 * 0.36,
      ph1: i * 2.17 + 0.4,
      ph2: i * 1.63 + 1.1,
      ph3: i * 2.89 + 2.0,
      flapFreq: sp === 'mountain-kite' ? 2.7 + (i % 3) * 0.3 : 3.4 + (i % 2) * 0.4,
      glideCycle: sp === 'mountain-kite' ? 8.5 + (i % 4) * 2.1 : 6.4 + (i % 3) * 1.6,
      scale: sp === 'mountain-kite' ? 2.55 + (i % 3) * 0.25 : 2.15 + (i % 2) * 0.2,
    });
  });

  return list;
})();

export function evalBirdPos(b: BirdSeed, t: number, out: THREE.Vector3) {
  const x =
    b.cx +
    Math.sin(t * b.w1 + b.ph1) * b.rx +
    Math.cos(t * b.w2 + b.ph2) * (b.rx * 0.46) +
    Math.sin(t * b.w3 + b.ph3) * (b.rx * 0.24);

  const z =
    b.cz +
    Math.cos(t * b.w1 * 0.91 + b.ph2) * b.rz +
    Math.sin(t * b.w2 * 1.07 + b.ph3) * (b.rz * 0.48) +
    Math.cos(t * b.w3 * 0.83 + b.ph1) * (b.rz * 0.25);

  const verticalWave =
    Math.sin(t * b.w2 * 1.35 + b.ph1) * b.altAmp +
    Math.cos(t * b.w3 * 1.9 + b.ph2) * (b.altAmp * 0.45);

  if (b.species === 'seagull') {
    const y = Math.max(11, b.baseAlt + verticalWave);
    out.set(x, y, z);
  } else {
    const groundY = sampleChiwanMountainHeight(x, z);
    const y = Math.max(groundY + 10, groundY + b.baseAlt + verticalWave);
    out.set(x, y, z);
  }
}

const CORRIDOR_TRANSFORMS: Record<
  VehicleSpawnSpec['corridor'],
  { ox: number; oy: number; oz: number; cos: number; sin: number }
> = {
  chiwan: { ox: -230, oy: 0.3, oz: 157, cos: Math.cos(0.11), sin: Math.sin(0.11) },
  guihang: { ox: 326.9, oy: 0, oz: 3.0, cos: Math.cos(-1.4602), sin: Math.sin(-1.4602) },
  xinghai: { ox: 645, oy: 0.33, oz: 95, cos: Math.cos(-1.08), sin: Math.sin(-1.08) },
};

export function evalVehicleWorldPos(v: VehicleSpawnSpec, t: number, out: THREE.Vector3) {
  const dist = (v.phaseOffset + t * v.speed) % v.span;
  const halfSpan = v.span / 2;
  const localX = v.dir === 1 ? -halfSpan + dist : halfSpan - dist;
  const localY = v.corridor === 'guihang' ? sampleGuihangRoadSlope(localX).y + 0.02 : 0;

  const tr = CORRIDOR_TRANSFORMS[v.corridor];
  const wx = tr.ox + localX * tr.cos + v.laneZ * tr.sin;
  const wy = tr.oy + localY + 0.8;
  const wz = tr.oz - localX * tr.sin + v.laneZ * tr.cos;
  out.set(wx, wy, wz);
}

export function evalMetroTrainWorldState(
  t: number,
  out: THREE.Vector3
): { isDeparting: boolean; isMoving: boolean; speedFactor: number } {
  const cycle = 28.0;
  const phase = t % cycle;
  let centerOffset = 46;
  let isDeparting = false;
  let isMoving = false;
  let speedFactor = 0;

  if (phase < 4.5) {
    centerOffset = 46;
  } else if (phase < 24.0) {
    const u = (phase - 4.5) / 19.5;
    const accelCurve = u * u * (2.2 - 1.2 * u);
    centerOffset = 46 + accelCurve * 690;
    isDeparting = u < 0.35;
    isMoving = u < 0.86;
    speedFactor = Math.sin(Math.min(1, u * 1.4) * Math.PI * 0.85);
  } else {
    const u = (phase - 24.0) / 4.0;
    const easeOut = 1 - Math.pow(1 - u, 2.4);
    centerOffset = -8 + easeOut * 54;
    isMoving = true;
    speedFactor = (1 - u) * 0.45;
  }

  const cos = Math.cos(0.11);
  const sin = Math.sin(0.11);
  out.set(146 + centerOffset * cos, 1.8, 134.5 - centerOffset * sin);
  return { isDeparting, isMoving, speedFactor };
}
