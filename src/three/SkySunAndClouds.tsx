import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import { getSoftCloudTexture, getSunHaloTexture } from './proceduralTextures';
import type { SeasonKey, SolarInfo } from './CommunityScene';
import { computeShenzhenSun } from './CommunityScene';

interface SkySunAndCloudsProps {
  solar: SolarInfo;
  solarHour: number;
  season: SeasonKey;
  showLabels: boolean;
}

/**
 * Full-Sky Procedural Volumetric Cloud & Shenzhen Bay "火烧云" (Crimson Sunset Mackerel Sky) Dome Shader:
 * - Daylight: Crisp coastal cerulean-azure sky with billowing sunlit white cumulus & stratocumulus clouds
 *   visible right above the horizon in every camera view!
 * - Golden Hour / Dusk: Authentic fiery crimson-coral-gold altocumulus "火烧云" sky + glowing golden horizon band
 *   calibrated directly to the user's real sunset photos (site-photos/12 & 02)!
 * - Night: Deep cobalt-indigo twilight dome with subtle moonlit drifting cloud wisps!
 */
const SKY_CLOUD_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_CLOUD_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform float uIsNight;
  uniform float uIsGolden;

  varying vec3 vDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.04;
      a *= 0.5;
    }
    return v;
  }

  vec3 toLin(vec3 srgb) {
    return pow(max(srgb, vec3(0.0)), vec3(2.2));
  }

  void main() {
    vec3 d = normalize(vDir);
    float elev = clamp(d.y, 0.0, 1.0);
    vec3 L = normalize(uSunDir);
    float sunAlign = clamp(dot(d, L) * 0.5 + 0.5, 0.0, 1.0);

    // ================= 1. Linearized Atmospheric Sky Gradient =================
    // Daylight vivid coastal Shenzhen azure sky (makes white clouds pop with realistic contrast!)
    vec3 dayZenith  = toLin(vec3(0.14, 0.44, 0.80));
    vec3 dayMid     = toLin(vec3(0.32, 0.64, 0.92));
    vec3 dayHorizon = toLin(vec3(0.68, 0.84, 0.97));
    vec3 skyDay = mix(dayHorizon, dayMid, smoothstep(0.0, 0.18, elev));
    skyDay = mix(skyDay, dayZenith, smoothstep(0.16, 0.72, elev));

    // Sunset / Dusk "火烧云" base sky (matching Photo 12 & Photo 02: molten golden horizon -> fiery coral -> deep twilight purple zenith!)
    vec3 goldHorizon = mix(toLin(vec3(0.95, 0.52, 0.30)), toLin(vec3(1.0, 0.86, 0.52)), pow(sunAlign, 2.0));
    vec3 goldMid     = toLin(vec3(0.76, 0.30, 0.40));
    vec3 goldZenith  = toLin(vec3(0.24, 0.21, 0.38));
    vec3 skyGolden = mix(goldHorizon, goldMid, smoothstep(0.02, 0.22, elev));
    skyGolden = mix(skyGolden, goldZenith, smoothstep(0.20, 0.68, elev));

    // Night deep cobalt dome
    vec3 skyNight = mix(toLin(vec3(0.08, 0.15, 0.27)), toLin(vec3(0.02, 0.06, 0.15)), smoothstep(0.0, 0.55, elev));

    vec3 skyCol = skyDay;
    if (uIsGolden > 0.5) skyCol = skyGolden;
    if (uIsNight > 0.5)  skyCol = skyNight;

    // ================= 2. Volumetric Planar-Projected Cloud Deck (visible right above horizon!) =================
    if (d.y > 0.012) {
      vec2 skyUV = d.xz / (d.y + 0.12);
      vec2 drift = vec2(uTime * 0.012, uTime * 0.006);

      if (uIsGolden > 0.5) {
        // Dramatic ribbed Mackerel / Altocumulus "火烧云" clouds (Photo 12!)
        vec2 streakUV = skyUV * vec2(0.85, 1.65) + drift;
        float warp = fbm(streakUV * 0.75);
        float cVal = fbm(streakUV * 1.5 + vec2(warp * 0.88, -warp * 0.45));
        float ribs = sin(skyUV.x * 5.0 + skyUV.y * 7.2 + warp * 5.2) * 0.09;
        float cloudMask = smoothstep(0.39, 0.72, cVal + ribs);
        float horizonBandFade = smoothstep(0.028, 0.095, elev) * (1.0 - smoothstep(0.76, 0.98, elev));
        cloudMask *= horizonBandFade;

        // Saturated fiery crimson-orange under-belly vs smoky indigo-purple upper shadow (Photo 12!)
        float litEdge = clamp(1.0 - (cVal - 0.40) * 2.0, 0.0, 1.0);
        vec3 fireBelly  = mix(toLin(vec3(0.96, 0.30, 0.28)), toLin(vec3(1.0, 0.60, 0.22)), pow(sunAlign, 1.4));
        vec3 fireRose   = toLin(vec3(0.88, 0.30, 0.44));
        vec3 darkShadow = toLin(vec3(0.28, 0.21, 0.37));

        vec3 fireCloud = mix(darkShadow, fireRose, smoothstep(0.14, 0.56, litEdge));
        fireCloud = mix(fireCloud, fireBelly, smoothstep(0.52, 0.94, litEdge));

        skyCol = mix(skyCol, fireCloud, cloudMask * 0.94);
      } else if (uIsNight > 0.5) {
        float nVal = fbm(skyUV * 0.85 + drift * 0.6);
        float mask = smoothstep(0.48, 0.78, nVal) * smoothstep(0.03, 0.15, elev);
        skyCol = mix(skyCol, toLin(vec3(0.14, 0.23, 0.38)), mask * 0.48);
      } else {
        // Crisp, fluffy fair-weather white Cumulus clouds against vivid blue daytime sky!
        vec2 dayUV = skyUV * 0.76 + drift;
        float baseN = fbm(dayUV);
        float puffDetail = fbm(dayUV * 2.35 - drift * 0.5);
        float combined = baseN * 0.72 + puffDetail * 0.28;
        float cloudMask = smoothstep(0.46, 0.71, combined);
        float horizonFade = smoothstep(0.022, 0.10, elev) * (1.0 - smoothstep(0.80, 0.98, elev));
        cloudMask *= horizonFade;

        float topHighlight = smoothstep(0.48, 0.74, baseN + d.y * 0.12);
        vec3 cloudBase = toLin(vec3(0.70, 0.81, 0.93));
        vec3 cloudTop  = toLin(vec3(1.0, 1.0, 1.0));
        vec3 dayCloud  = mix(cloudBase, cloudTop, topHighlight);

        skyCol = mix(skyCol, dayCloud, cloudMask * 0.92);
      }
    } else {
      skyCol = uIsNight > 0.5
        ? toLin(vec3(0.04, 0.09, 0.18))
        : uIsGolden > 0.5
        ? toLin(vec3(0.76, 0.38, 0.32))
        : toLin(vec3(0.62, 0.80, 0.95));
    }

    gl_FragColor = vec4(skyCol, 1.0);
  }
`;

export const SkySunAndClouds: React.FC<SkySunAndCloudsProps> = ({
  solar,
  solarHour,
  season,
  showLabels,
}) => {
  const skyMatRef = useRef<THREE.ShaderMaterial>(null);
  const cloudsGroupRef = useRef<THREE.Group>(null);
  const cloudTex = useMemo(() => getSoftCloudTexture(), []);
  const sunHaloTex = useMemo(() => getSunHaloTexture(), []);

  const skyUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(...solar.sunPos).normalize() },
      uIsNight: { value: solar.isNight ? 1.0 : 0.0 },
      uIsGolden: { value: solar.isGoldenHour ? 1.0 : 0.0 },
    }),
    []
  );

  const { sunArcPoints, sunDisplayPos, sunLabelPos, markerTicks } = useMemo(() => {
    const R_ARC = 680;
    const R_SUN = 2450;
    const pts: [number, number, number][] = [];
    for (let h = 6.5; h <= 18.0; h += 0.25) {
      const info = computeShenzhenSun(h, season);
      if (info.altitudeDeg > 0.5) {
        const v = new THREE.Vector3(...info.sunPos).normalize().multiplyScalar(R_ARC);
        pts.push([v.x, v.y, v.z]);
      }
    }

    const dir = new THREE.Vector3(...solar.sunPos).normalize();
    const curSun = dir.clone().multiplyScalar(R_SUN);
    const curArc = dir.clone().multiplyScalar(R_ARC);

    const ticks: { pos: [number, number, number]; label: string }[] = [];
    [
      { h: 8.0, label: '东升 08:00' },
      { h: 12.25, label: '正午 12:15' },
      { h: 16.8, label: '西斜 16:48' },
    ].forEach((tk) => {
      const info = computeShenzhenSun(tk.h, season);
      if (info.altitudeDeg > 2) {
        const tv = new THREE.Vector3(...info.sunPos).normalize().multiplyScalar(R_ARC);
        ticks.push({ pos: [tv.x, tv.y, tv.z], label: tk.label });
      }
    });

    return {
      sunArcPoints: pts,
      sunDisplayPos: [curSun.x, curSun.y, curSun.z] as [number, number, number],
      sunLabelPos: [curSun.x, curSun.y - 95, curSun.z] as [number, number, number],
      markerTicks: ticks,
    };
  }, [season, solar.sunPos]);

  // Low-to-mid horizon 3D billboard cloud puffs (`y = 145..260m`, `radius = 1250..1650m`) visible right behind the distant mountains & sea!
  const horizonCloudPuffs = useMemo(() => {
    const list: { pos: [number, number, number]; scale: [number, number]; opacityFactor: number }[] = [];
    const count = 18;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.18;
      const r = 1420 + ((i * 83) % 280);
      const y = 145 + ((i * 47) % 115);
      const w = 380 + ((i * 61) % 160);
      const h = 125 + ((i * 31) % 55);
      list.push({
        pos: [Math.cos(ang) * r, y, Math.sin(ang) * r],
        scale: [w, h],
        opacityFactor: 0.65 + ((i * 19) % 30) / 100,
      });
    }
    return list;
  }, []);

  // ================= 360° 远处朦胧层叠远景 (Blurred Distant Mountains, Oceanic Islands, Prince Bay / Qianhai Skyline & Bridge!) =================
  const { distantRingOuterGeo, distantRingInnerGeo, hazySkylineTowers } = useMemo(() => {
    // Outer hazy 360° mountain & island silhouette ring (radius 2150m)
    const buildPanoramaRing = (radius: number, heightScale: number, phase: number) => {
      const segs = 160;
      const g = new THREE.CylinderGeometry(radius, radius, 1, segs, 1, true);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        if (vy > 0) {
          const ang = Math.atan2(vz, vx);
          // Modulate silhouette height by compass direction:
          // North/NW (Dananshan / Xiaonanshan), East (Shekou / Shenzhen Bay hills), South/SW (Lingdingyang islands & Lantau)
          const profile =
            0.55 +
            0.45 * Math.sin(ang * 3.0 + phase) +
            0.28 * Math.cos(ang * 7.0 - phase * 1.4) +
            0.16 * Math.sin(ang * 13.0 + phase * 2.0);
          // Leave soft low sea channels in SE & WSW so ocean horizon breathes naturally!
          const seaChannelMask = 0.42 + 0.58 * Math.pow(Math.abs(Math.sin(ang * 1.5 + 0.4)), 0.75);
          pos.setY(i, Math.max(8, profile * seaChannelMask * heightScale));
        } else {
          pos.setY(i, -4);
        }
      }
      g.computeVertexNormals();
      return g;
    };

    const outerG = buildPanoramaRing(2250, 128, 0.4);
    const innerG = buildPanoramaRing(1680, 74, 2.1);

    // Distant blurred urban skyscraper silhouettes:
    // 1) North/NW Qianhai CBD cluster (behind Shimao Tower, z ~ -1150..-1450)
    // 2) East/NE Prince Bay (太子湾邮轮母港 / K11 / 海上世界) & Shekou Peninsula cluster (x ~ +980..+1450)
    const towers: { pos: [number, number, number]; size: [number, number, number] }[] = [
      // Qianhai Guiwan / Mawan distant hazy skyscrapers (North-Northwest)
      { pos: [-180, 115, -1220], size: [52, 230, 48] },
      { pos: [-95, 138, -1310], size: [56, 276, 52] },
      { pos: [-15, 105, -1180], size: [48, 210, 44] },
      { pos: [75, 126, -1260], size: [54, 252, 48] },
      { pos: [210, 96, -1190], size: [50, 192, 46] },
      { pos: [-310, 88, -1140], size: [48, 176, 44] },
      // East Prince Bay (太子湾 / 蛇口母港) hazy coastal skyline
      { pos: [980, 82, 160], size: [54, 164, 48] },
      { pos: [1065, 98, 95], size: [56, 196, 50] },
      { pos: [1140, 74, 210], size: [62, 148, 46] },
      { pos: [1020, 62, -65], size: [52, 124, 46] },
      { pos: [1220, 110, 40], size: [56, 220, 52] },
    ];

    return {
      distantRingOuterGeo: outerG,
      distantRingInnerGeo: innerG,
      hazySkylineTowers: towers,
    };
  }, []);

  useFrame(({ clock }, delta) => {
    if (skyMatRef.current) {
      skyMatRef.current.uniforms.uTime.value = clock.getElapsedTime();
      skyMatRef.current.uniforms.uSunDir.value.set(...solar.sunPos).normalize();
      skyMatRef.current.uniforms.uIsNight.value = solar.isNight ? 1.0 : 0.0;
      skyMatRef.current.uniforms.uIsGolden.value = solar.isGoldenHour ? 1.0 : 0.0;
    }
    if (cloudsGroupRef.current) {
      cloudsGroupRef.current.rotation.y += delta * 0.0035;
    }
  });

  const formatClock = (hr: number) => {
    const h = Math.floor(hr);
    const m = Math.round((hr - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m === 60 ? 59 : m).padStart(2, '0')}`;
  };

  const puffTint = solar.isNight
    ? '#2b3e5e'
    : solar.isGoldenHour
    ? '#ff7b54'
    : '#ffffff';

  const distantOuterColor = solar.isNight
    ? '#0c1a2e'
    : solar.isGoldenHour
    ? '#5c4358'
    : '#8fb3cf';

  const distantInnerColor = solar.isNight
    ? '#102138'
    : solar.isGoldenHour
    ? '#4a3649'
    : '#769dba';

  const hazyCityColor = solar.isNight
    ? '#162942'
    : solar.isGoldenHour
    ? '#694b5c'
    : '#8aaec9';

  return (
    <group name="sky-sun-and-clouds">
      {/* ================= 1. 360° 全景体积白云 & 傍晚漫天火烧云着色器天穹 ================= */}
      <mesh>
        <sphereGeometry args={[3150, 48, 32]} />
        <shaderMaterial
          ref={skyMatRef}
          vertexShader={SKY_CLOUD_VERTEX}
          fragmentShader={SKY_CLOUD_FRAGMENT}
          uniforms={skyUniforms}
          side={THREE.BackSide}
          depthWrite={false}
          fog={false}
        />
      </mesh>

      {/* ================= 2. 远处 360° 朦胧层叠山岛与前海/太子湾雾化城市远景 ================= */}
      <group name="blurred-distant-horizon">
        <mesh geometry={distantRingOuterGeo}>
          <meshBasicMaterial
            color={distantOuterColor}
            side={THREE.BackSide}
            transparent
            opacity={solar.isNight ? 0.55 : 0.44}
            fog={false}
          />
        </mesh>
        <mesh geometry={distantRingInnerGeo}>
          <meshBasicMaterial
            color={distantInnerColor}
            side={THREE.BackSide}
            transparent
            opacity={solar.isNight ? 0.62 : 0.52}
            fog={false}
          />
        </mesh>

        {/* Soft Atmospheric Hazy Distant Qianhai & Prince Bay Skyscraper Silhouettes */}
        {hazySkylineTowers.map((tw, idx) => (
          <mesh key={idx} position={tw.pos}>
            <boxGeometry args={tw.size} />
            <meshBasicMaterial
              color={hazyCityColor}
              transparent
              opacity={solar.isNight ? 0.48 : 0.36}
              fog={false}
            />
          </mesh>
        ))}

        {/* Distant Lingdingyang Misty Oceanic Islands (Nei Lingding & Dachan Islands) */}
        <mesh position={[380, 26, 1750]} scale={[4.8, 0.65, 1.5]}>
          <coneGeometry args={[75, 95, 8]} />
          <meshBasicMaterial
            color={distantInnerColor}
            transparent
            opacity={0.54}
            fog={false}
          />
        </mesh>
        <mesh position={[-860, 22, 1620]} scale={[4.2, 0.58, 1.4]}>
          <coneGeometry args={[68, 86, 8]} />
          <meshBasicMaterial
            color={distantOuterColor}
            transparent
            opacity={0.46}
            fog={false}
          />
        </mesh>
      </group>

      {/* ================= 3. 低空地平线立体飘浮云团 ================= */}
      <group ref={cloudsGroupRef}>
        {horizonCloudPuffs.map((cl, idx) => (
          <sprite
            key={idx}
            position={cl.pos}
            scale={[cl.scale[0], cl.scale[1], 1]}
          >
            <spriteMaterial
              map={cloudTex}
              color={puffTint}
              transparent
              opacity={(solar.isNight ? 0.22 : solar.isGoldenHour ? 0.68 : 0.72) * cl.opacityFactor}
              depthWrite={false}
              fog={false}
            />
          </sprite>
        ))}
      </group>

      {/* ================= 4. 3D 实时太阳位置球体 + 光晕 + 东升西落太阳运行轨迹弧 ================= */}
      {!solar.isNight && (
        <group>
          {sunArcPoints.length >= 2 && (
            <Line
              points={sunArcPoints}
              color={solar.isGoldenHour ? '#ffb35c' : '#f0a830'}
              lineWidth={2.2}
              dashed
              dashSize={14}
              gapSize={9}
              transparent
              opacity={0.85}
              fog={false}
            />
          )}

          {showLabels &&
            markerTicks.map((tk, ti) => (
              <group key={ti} position={tk.pos}>
                <mesh>
                  <sphereGeometry args={[3.4, 10, 10]} />
                  <meshBasicMaterial color="#ffb838" fog={false} />
                </mesh>
              </group>
            ))}

          <group position={sunDisplayPos}>
            <mesh>
              <sphereGeometry args={[62, 24, 24]} />
              <meshBasicMaterial
                color={
                  solar.isGoldenHour
                    ? new THREE.Color('#ffb84d').multiplyScalar(1.85)
                    : new THREE.Color('#fff9de').multiplyScalar(1.95)
                }
                fog={false}
              />
            </mesh>
            <sprite scale={[540, 540, 1]}>
              <spriteMaterial
                map={sunHaloTex}
                color={solar.isGoldenHour ? '#ff7b29' : '#ffe294'}
                transparent
                opacity={0.94}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                fog={false}
              />
            </sprite>
          </group>

          {showLabels && (
            <Html position={sunLabelPos} center zIndexRange={[9, 0]}>
              <div className="sun-position-badge">
                <span>
                  太阳位置 · {formatClock(solarHour)}（高度 {solar.altitudeDeg}° / 方位 {solar.azimuthDeg}°）
                </span>
              </div>
            </Html>
          )}

          <group position={[0, 0.35, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[218, 220.2, 72]} />
              <meshBasicMaterial color="#dfb97a" transparent opacity={0.26} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
};
