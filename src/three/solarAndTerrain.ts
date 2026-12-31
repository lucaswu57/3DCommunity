import * as THREE from 'three';

export type SeasonKey = 'winter' | 'equinox' | 'summer';

export interface SolarInfo {
  sunPos: [number, number, number];
  altitudeDeg: number;
  azimuthDeg: number;
  /** 0.0 (day) -> 1.0 (peak golden sunset / fire-clouds around alt +6°..-2°) -> 0.0 (deep night) */
  goldenFactor: number;
  /** 0.0 (day/sunset) -> smoothly ramps 0..1 across civil/nautical twilight (+3°..-10°) -> 1.0 (night) */
  nightFactor: number;
  /** Smooth 0..1 architectural & street lamp intensity curve (turns on gradually during dusk!) */
  lampFactor: number;
  isNight: boolean;
  isGoldenHour: boolean;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Longitudinal elevation & slope profile for 归航路 (Guihang Road — 南低北高实体坡道):
 * Local s ∈ [-91.5, +91.5] inside group position [326.9, 0, 3.0], rotation [0, -1.4602, 0]:
 * - s = +91.5 (South end at 赤湾路 junction, z ≈ +94): y = +0.28m (flush with Chiwan Rd!)
 * - s = +28.0 (Middle section at 育才求真学校东正门, z ≈ +31): y ≈ +4.25m (gentle forecourt steps to +5.20m gate!)
 * - s = -91.5 (North end at 赤湾运动公园 ⑤ 入口广场, z ≈ -88): y = +5.72m (flush with Sports Park plaza!)
 */
export const GUIHANG_HALF_LEN = 91.5;

export function sampleGuihangRoadSlope(s: number): { y: number; slopeDyDs: number } {
  const clampedS = Math.max(-GUIHANG_HALF_LEN, Math.min(GUIHANG_HALF_LEN, s));
  const totalLen = GUIHANG_HALF_LEN * 2; // 183m
  // u = 0 at South (s = +91.5) -> u = 1 at North (s = -91.5)
  const u = (GUIHANG_HALF_LEN - clampedS) / totalLen;
  const exp = 3.0;
  const oneMinusU = Math.max(0, 1 - u);
  const y = 0.28 + 5.44 * (1 - Math.pow(oneMinusU, exp));
  // dy/ds = (dy/du) * (du/ds) where dy/du = 5.44 * exp * (1-u)^(exp-1) and du/ds = -1 / totalLen
  const slopeDyDs = -(5.44 * exp * Math.pow(oneMinusU, exp - 1)) / totalLen;
  return { y, slopeDyDs };
}

/**
 * Shared terrain height function for Chiwan Mountain & Western Thin Spur (薄片山):
 * - Realistic height proportions: immediate west foothill (薄片山余脉 behind Units 6/7/8) is ~30–46m
 *   (approx 1/3 of the 115m 35F towers!), and the northern main Wen Tianxiang / Chiwan peak is ~104m.
 * - All outer boundaries (West, North, East, South) smoothly taper down to y = 0m so the mountain
 *   is 100% grounded with ZERO floating edges!
 * - Exported so CameraRig can enforce real-time terrain collision (zero hollow mountain clipping!).
 */
export function sampleChiwanMountainHeight(x: number, z: number): number {
  // Outside mountain domain -> strictly 0
  if (x <= -560 || x >= 650 || z >= -20 || z <= -740) return 0;

  // South toe line: gentle diagonal behind Units 6/7/8 on west, recessed north to z=-176m for Sports Park
  const naturalToeZ = -102 - 0.34 * Math.min(60, x);
  const inParkPocket =
    x > -95 && x < 540
      ? Math.sin((Math.min(1, Math.max(0, (x + 95) / 85)) * Math.PI) / 2) *
        Math.sin((Math.min(1, Math.max(0, (540 - x) / 85)) * Math.PI) / 2)
      : 0;
  const excavatedToeZ = -176 - Math.max(0, x - 320) * 0.04;
  const boundaryZ = naturalToeZ * (1 - inParkPocket) + excavatedToeZ * inParkPocket;

  const distNorth = boundaryZ - z;
  if (distNorth <= 0) return 0;

  // Smooth outer perimeter taper envelopes -> guaranteed y = 0m at West (-560), East (+650), and North (-740)!
  const westFade = smoothstep(-555, -340, x);
  const eastFade = 1 - smoothstep(450, 645, x);
  const northFade = 1 - smoothstep(-560, -735, z);
  const southFade = smoothstep(0, 26, distNorth);
  const envelope = westFade * eastFade * northFade * southFade;
  if (envelope <= 0.0001) return 0;

  // Realistic low foothill & summit elevations:
  // 1) Immediate west thin-spur ridge (薄片山残余缓坡 behind Units 6/7/8): gentle 32m–46m green hill!
  const westThinSpur =
    34 *
    Math.exp(-((x + 175) * (x + 175)) / (2 * 155 * 155) - ((z + 175) * (z + 175)) / (2 * 95 * 95));

  // 2) Main Chiwan Mountain / Wen Tianxiang Memorial Park ridge (max ~102–108m, lower than 35F 115m towers!)
  const ridgeBase = Math.pow(Math.min(distNorth / 290, 1.1), 1.18) * 64;
  const mainSummit =
    42 *
    Math.exp(-((x - 185) * (x - 185)) / (2 * 195 * 195) - ((z + 425) * (z + 425)) / (2 * 145 * 145));
  const centralShoulder =
    34 *
    Math.exp(-((x + 20) * (x + 20)) / (2 * 185 * 185) - ((z + 355) * (z + 355)) / (2 * 135 * 135));

  // Subtle stepped ecological slope benches behind Sports Park
  const benchStep = inParkPocket * Math.sin(distNorth * 0.14) * 1.6 * Math.min(1, distNorth / 40);

  const detail =
    Math.sin(x * 0.022 + z * 0.018) * 3.2 +
    Math.cos(x * 0.045 - z * 0.032) * 1.8;

  return Math.max(
    0,
    (ridgeBase + westThinSpur + mainSummit + centralShoulder + benchStep + detail) * envelope
  );
}

/**
 * Computes continuous, silk-smooth solar position and twilight lighting weights for Shenzhen (22.47°N).
 * Dragging the time slider from afternoon -> sunset -> dusk afterglow -> night transitions smoothly
 * with ZERO abrupt jumps to black!
 */
export function computeShenzhenSun(hour: number, season: SeasonKey): SolarInfo {
  const lat = (22.47 * Math.PI) / 180;
  const declDeg = season === 'winter' ? -23.44 : season === 'summer' ? 23.44 : 0;
  const decl = (declDeg * Math.PI) / 180;
  const hAngle = ((hour - 12.25) * 15 * Math.PI) / 180;

  const sinAlt =
    Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hAngle);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const altDeg = (alt * 180) / Math.PI;

  const y = -Math.sin(hAngle) * Math.cos(decl);
  const x =
    Math.sin(decl) * Math.cos(lat) - Math.cos(decl) * Math.sin(lat) * Math.cos(hAngle);
  let az = Math.atan2(y, x);
  if (az < 0) az += Math.PI * 2;
  const azDeg = (az * 180) / Math.PI;

  const dist = 480;
  // Allow sun vector to dip smoothly slightly below horizon during twilight
  const clampedAlt = Math.max(-0.18, alt);
  const sx = dist * Math.cos(clampedAlt) * Math.sin(az);
  const sy = dist * Math.sin(clampedAlt);
  const sz = -dist * Math.cos(clampedAlt) * Math.cos(az);

  // Continuous golden/fire-cloud factor:
  // Rises smoothly as sun drops from 22° -> 5°, stays strong through sunset (5° -> -2.5°),
  // then fades smoothly out during late twilight (-2.5° -> -11°)!
  const riseIntoGolden = 1 - smoothstep(5.0, 22.0, altDeg);
  const fadeOutAfterglow = smoothstep(-11.5, -2.2, altDeg);
  const goldenFactor = Number((riseIntoGolden * fadeOutAfterglow).toFixed(4));

  // Continuous night darkness factor:
  // 0 in daylight, gently deepens across civil/nautical twilight (+3.5° down to -11.5°), 1 in full night!
  const nightFactor = Number((1 - smoothstep(-11.5, 3.5, altDeg)).toFixed(4));

  // Continuous architectural & street lamp factor (gradually warms on as dusk settles from +4.5° to -6.5°)
  const lampFactor = Number((1 - smoothstep(-6.5, 4.5, altDeg)).toFixed(4));

  return {
    sunPos: [sx, sy, sz],
    altitudeDeg: Math.round(altDeg * 10) / 10,
    azimuthDeg: Math.round(azDeg),
    goldenFactor,
    nightFactor,
    lampFactor,
    isNight: nightFactor > 0.55,
    isGoldenHour: goldenFactor > 0.35 && nightFactor <= 0.55,
  };
}
