import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import { getSoftCloudTexture, getSunHaloTexture } from './proceduralTextures';
import { computeShenzhenSun, SeasonKey, SolarInfo } from './solarAndTerrain';

interface SkySunAndCloudsProps {
  solar: SolarInfo;
  solarHour: number;
  season: SeasonKey;
  showLabels: boolean;
}

const SKY_CLOUD_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_CLOUD_FRAGMENT = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec3 uSunDir;
  uniform float uGoldenFactor;
  uniform float uNightFactor;

  varying vec3 vDir;

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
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

    // 1. Continuous Sky Gradient Interpolation: Daylight -> Golden Fire-Cloud Sunset -> Twilight Afterglow -> Deep Night
    vec3 dayZenith  = toLin(vec3(0.14, 0.44, 0.80));
    vec3 dayMid     = toLin(vec3(0.32, 0.64, 0.92));
    vec3 dayHorizon = toLin(vec3(0.68, 0.84, 0.97));
    vec3 skyDay = mix(dayHorizon, dayMid, smoothstep(0.0, 0.18, elev));
    skyDay = mix(skyDay, dayZenith, smoothstep(0.16, 0.72, elev));

    vec3 goldHorizon = mix(toLin(vec3(0.95, 0.50, 0.30)), toLin(vec3(1.0, 0.85, 0.50)), pow(sunAlign, 2.0));
    vec3 goldMid     = toLin(vec3(0.76, 0.30, 0.42));
    vec3 goldZenith  = toLin(vec3(0.24, 0.21, 0.39));
    vec3 skyGolden = mix(goldHorizon, goldMid, smoothstep(0.02, 0.22, elev));
    skyGolden = mix(skyGolden, goldZenith, smoothstep(0.20, 0.68, elev));

    vec3 skyNight = mix(toLin(vec3(0.07, 0.14, 0.26)), toLin(vec3(0.02, 0.05, 0.13)), smoothstep(0.0, 0.55, elev));

    vec3 skyCol = mix(skyDay, skyGolden, uGoldenFactor);
    skyCol = mix(skyCol, skyNight, uNightFactor);

    // 2. Continuous Volumetric Cloud Deck Interpolation (White Cumulus -> Fiery Mackerel "火烧云" -> Moonlit Night Clouds)
    if (d.y > 0.012) {
      vec2 skyUV = d.xz / (d.y + 0.12);
      vec2 drift = vec2(uTime * 0.012, uTime * 0.006);

      // Daylight Cumulus Field
      vec2 dayUV = skyUV * 0.76 + drift;
      float baseN = fbm(dayUV);
      float puffDetail = fbm(dayUV * 2.35 - drift * 0.5);
      float combinedDay = baseN * 0.72 + puffDetail * 0.28;
      float dayMask = smoothstep(0.46, 0.71, combinedDay);

      float topHighlight = smoothstep(0.48, 0.74, baseN + d.y * 0.12);
      vec3 dayCloud = mix(toLin(vec3(0.70, 0.81, 0.93)), toLin(vec3(1.0, 1.0, 1.0)), topHighlight);

      // Fiery Mackerel "火烧云" Field
      vec2 streakUV = skyUV * vec2(0.85, 1.65) + drift;
      float warp = fbm(streakUV * 0.75);
      float cVal = fbm(streakUV * 1.5 + vec2(warp * 0.88, -warp * 0.45));
      float ribs = sin(skyUV.x * 5.0 + skyUV.y * 7.2 + warp * 5.2) * 0.09;
      float fireMask = smoothstep(0.39, 0.72, cVal + ribs);

      float litEdge = clamp(1.0 - (cVal - 0.40) * 2.0, 0.0, 1.0);
      vec3 fireBelly  = mix(toLin(vec3(0.96, 0.30, 0.28)), toLin(vec3(1.0, 0.60, 0.22)), pow(sunAlign, 1.4));
      vec3 fireRose   = toLin(vec3(0.88, 0.30, 0.44));
      vec3 darkShadow = toLin(vec3(0.28, 0.21, 0.37));
      vec3 fireCloud  = mix(darkShadow, fireRose, smoothstep(0.14, 0.56, litEdge));
      fireCloud = mix(fireCloud, fireBelly, smoothstep(0.52, 0.94, litEdge));

      // Night Moonlit Cloud Wisps
      vec3 nightCloud = toLin(vec3(0.13, 0.22, 0.36));

      float horizonFade = smoothstep(0.025, 0.10, elev) * (1.0 - smoothstep(0.78, 0.98, elev));
      float activeMask = mix(dayMask * 0.92, fireMask * 0.94, uGoldenFactor);
      activeMask = mix(activeMask, dayMask * 0.46, uNightFactor) * horizonFade;

      vec3 activeCloudCol = mix(dayCloud, fireCloud, uGoldenFactor);
      activeCloudCol = mix(activeCloudCol, nightCloud, uNightFactor);

      skyCol = mix(skyCol, activeCloudCol, activeMask);
    } else {
      vec3 lowDay    = toLin(vec3(0.62, 0.80, 0.95));
      vec3 lowGolden = toLin(vec3(0.76, 0.38, 0.32));
      vec3 lowNight  = toLin(vec3(0.04, 0.09, 0.18));
      skyCol = mix(mix(lowDay, lowGolden, uGoldenFactor), lowNight, uNightFactor);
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
      uGoldenFactor: { value: solar.goldenFactor },
      uNightFactor: { value: solar.nightFactor },
    }),
    []
  );

  const seasonLabel =
    season === 'winter' ? '冬至测光' : season === 'summer' ? '夏至日' : '春秋分';

  const { sunArcPoints, comparisonArcs, sunDisplayPos, sunLabelPos, markerTicks } = useMemo(() => {
    const R_ARC = 680;
    const R_SUN = 2450;
    const buildArc = (sKey: SeasonKey) => {
      const p: [number, number, number][] = [];
      for (let h = 6.5; h <= 18.0; h += 0.25) {
        const info = computeShenzhenSun(h, sKey);
        if (info.altitudeDeg > 0.5) {
          const v = new THREE.Vector3(...info.sunPos).normalize().multiplyScalar(R_ARC);
          p.push([v.x, v.y, v.z]);
        }
      }
      return p;
    };

    const pts = buildArc(season);
    const others = (['winter', 'equinox', 'summer'] as SeasonKey[])
      .filter((k) => k !== season)
      .map((k) => ({ key: k, pts: buildArc(k) }));

    const dir = new THREE.Vector3(...solar.sunPos).normalize();
    const curSun = dir.clone().multiplyScalar(R_SUN);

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
      comparisonArcs: others,
      sunDisplayPos: [curSun.x, curSun.y, curSun.z] as [number, number, number],
      sunLabelPos: [curSun.x, curSun.y - 95, curSun.z] as [number, number, number],
      markerTicks: ticks,
    };
  }, [season, solar.sunPos]);

  const horizonCloudPuffs = useMemo(() => {
    const list: { pos: [number, number, number]; scale: [number, number]; opacityFactor: number }[] = [];
    const count = 16;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + 0.18;
      const r = 1480 + ((i * 83) % 260);
      const y = 165 + ((i * 47) % 115);
      const w = 360 + ((i * 61) % 150);
      const h = 115 + ((i * 31) % 50);
      list.push({
        pos: [Math.cos(ang) * r, y, Math.sin(ang) * r],
        scale: [w, h],
        opacityFactor: 0.62 + ((i * 19) % 28) / 100,
      });
    }
    return list;
  }, []);

  // Distant Hazy Scenery ONLY over Sea & Eastern Prince Bay Coast (NO buildings behind Chiwan Mountain!)
  const { distantSeaHillsGeo, eastPrinceBayTowers } = useMemo(() => {
    // Southern & Eastern hazy coastal/island horizon arc (skipping North behind Chiwan Mountain)
    const segs = 128;
    const radius = 2150;
    const g = new THREE.CylinderGeometry(radius, radius, 1, segs, 1, true, -Math.PI * 0.15, Math.PI * 1.3);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      if (vy > 0) {
        const ang = Math.atan2(vz, vx);
        // Smooth taper to 0 on north ends so no abrupt side edges
        const arcFade = Math.max(0, Math.sin(ang + 0.25));
        const profile =
          0.5 + 0.35 * Math.sin(ang * 4.0 + 0.5) + 0.2 * Math.cos(ang * 9.0);
        pos.setY(i, Math.max(0, profile * arcFade * 96));
      } else {
        pos.setY(i, -4);
      }
    }
    g.computeVertexNormals();

    // Only East/SE Prince Bay (太子湾 / 蛇口邮轮母港) coastal skyline — ZERO buildings behind North/NW mountain!
    const towers: { pos: [number, number, number]; size: [number, number, number] }[] = [
      { pos: [1040, 72, 180], size: [52, 144, 46] },
      { pos: [1125, 88, 115], size: [54, 176, 48] },
      { pos: [1195, 66, 225], size: [58, 132, 44] },
      { pos: [1260, 96, 65], size: [54, 192, 50] },
    ];

    return {
      distantSeaHillsGeo: g,
      eastPrinceBayTowers: towers,
    };
  }, []);

  useFrame(({ clock }, delta) => {
    if (skyMatRef.current) {
      skyMatRef.current.uniforms.uTime.value = clock.getElapsedTime();
      skyMatRef.current.uniforms.uSunDir.value.set(...solar.sunPos).normalize();
      skyMatRef.current.uniforms.uGoldenFactor.value = solar.goldenFactor;
      skyMatRef.current.uniforms.uNightFactor.value = solar.nightFactor;
    }
    if (cloudsGroupRef.current) {
      cloudsGroupRef.current.rotation.y += delta * 0.0032;
    }
  });

  const formatClock = (hr: number) => {
    const h = Math.floor(hr);
    const m = Math.round((hr - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m === 60 ? 59 : m).padStart(2, '0')}`;
  };

  // Smoothly interpolate helper colors via THREE.Color
  const puffTint = useMemo(() => {
    const cDay = new THREE.Color('#ffffff');
    const cGold = new THREE.Color('#ff7b54');
    const cNight = new THREE.Color('#283a59');
    return '#' + cDay.lerp(cGold, solar.goldenFactor).lerp(cNight, solar.nightFactor).getHexString();
  }, [solar.goldenFactor, solar.nightFactor]);

  const hazyColor = useMemo(() => {
    const cDay = new THREE.Color('#7ca3c2');
    const cGold = new THREE.Color('#5e4359');
    const cNight = new THREE.Color('#102036');
    return '#' + cDay.lerp(cGold, solar.goldenFactor).lerp(cNight, solar.nightFactor).getHexString();
  }, [solar.goldenFactor, solar.nightFactor]);

  // Smoothly fade out Sun Disc & Arc as sun dips below horizon (-3° .. +2°)
  const sunVisibility = Math.max(0, Math.min(1, (solar.altitudeDeg + 3.2) / 5.2));

  return (
    <group name="sky-sun-and-clouds">
      {/* 1. 360° Continuous Volumetric Cloud & Fiery Sunset Dome */}
      <mesh>
        <sphereGeometry args={[3150, 80, 48]} />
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

      {/* 2. Distant Hazy Sea Islands & Eastern Prince Bay Coast (Zero Buildings behind North Mountain!) */}
      <group name="blurred-distant-horizon">
        <mesh geometry={distantSeaHillsGeo}>
          <meshBasicMaterial
            color={hazyColor}
            side={THREE.BackSide}
            transparent
            opacity={0.46}
            fog={false}
          />
        </mesh>

        {eastPrinceBayTowers.map((tw, idx) => (
          <mesh key={idx} position={tw.pos}>
            <boxGeometry args={tw.size} />
            <meshBasicMaterial
              color={hazyColor}
              transparent
              opacity={0.34}
              fog={false}
            />
          </mesh>
        ))}

        {/* Distant Lingdingyang Misty Oceanic Islands */}
        <mesh position={[380, 24, 1780]} scale={[4.8, 0.62, 1.5]}>
          <coneGeometry args={[75, 92, 8]} />
          <meshBasicMaterial color={hazyColor} transparent opacity={0.5} fog={false} />
        </mesh>
        <mesh position={[-860, 20, 1650]} scale={[4.2, 0.55, 1.4]}>
          <coneGeometry args={[68, 84, 8]} />
          <meshBasicMaterial color={hazyColor} transparent opacity={0.44} fog={false} />
        </mesh>
      </group>

      {/* 3. Low-Horizon Drifting Cloud Billows */}
      <group ref={cloudsGroupRef}>
        {horizonCloudPuffs.map((cl, idx) => {
          const baseOp =
            (1 - solar.nightFactor) * (0.68 - solar.goldenFactor * 0.06) + solar.nightFactor * 0.2;
          return (
            <sprite key={idx} position={cl.pos} scale={[cl.scale[0], cl.scale[1], 1]}>
              <spriteMaterial
                map={cloudTex}
                color={puffTint}
                transparent
                opacity={baseOp * cl.opacityFactor}
                depthWrite={false}
                fog={false}
              />
            </sprite>
          );
        })}
      </group>

      {/* 4. 3D Sun Disc, Corona & Solar Trajectory Arc (with Ghost Comparison Solstice Arcs!) */}
      {sunVisibility > 0.01 && (
        <group>
          {showLabels &&
            comparisonArcs.map(
              (arc) =>
                arc.pts.length >= 2 && (
                  <Line
                    key={arc.key}
                    points={arc.pts}
                    color="#d8dee8"
                    lineWidth={1.1}
                    dashed
                    dashSize={10}
                    gapSize={12}
                    transparent
                    opacity={0.22 * sunVisibility}
                    fog={false}
                  />
                )
            )}

          {sunArcPoints.length >= 2 && (
            <Line
              points={sunArcPoints}
              color={solar.goldenFactor > 0.4 ? '#ffb35c' : '#ffaa22'}
              lineWidth={2.6}
              dashed
              dashSize={14}
              gapSize={8}
              transparent
              opacity={0.9 * sunVisibility}
              fog={false}
            />
          )}

          {showLabels &&
            sunVisibility > 0.3 &&
            markerTicks.map((tk, ti) => (
              <group key={ti} position={tk.pos}>
                <mesh>
                  <sphereGeometry args={[3.4, 10, 10]} />
                  <meshBasicMaterial
                    color="#ffb838"
                    transparent
                    opacity={sunVisibility}
                    fog={false}
                  />
                </mesh>
              </group>
            ))}

          <group position={sunDisplayPos}>
            <mesh>
              <sphereGeometry args={[62, 24, 24]} />
              <meshBasicMaterial
                color={new THREE.Color('#fff9de')
                  .lerp(new THREE.Color('#ff9d3b'), solar.goldenFactor)
                  .multiplyScalar(1.85)}
                transparent
                opacity={sunVisibility}
                fog={false}
              />
            </mesh>
            <sprite scale={[540, 540, 1]}>
              <spriteMaterial
                map={sunHaloTex}
                color={solar.goldenFactor > 0.4 ? '#ff7b29' : '#ffe294'}
                transparent
                opacity={0.92 * sunVisibility}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                fog={false}
              />
            </sprite>
          </group>

          {showLabels && sunVisibility > 0.25 && (
            <Html position={sunLabelPos} center zIndexRange={[9, 0]}>
              <div className="sun-position-badge" style={{ opacity: sunVisibility }}>
                <span>
                  {seasonLabel} · 太阳 {formatClock(solarHour)}（高度 {solar.altitudeDeg}° / 方位 {solar.azimuthDeg}°）
                </span>
              </div>
            </Html>
          )}
        </group>
      )}
    </group>
  );
};
