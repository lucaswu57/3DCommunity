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
 * Renders:
 * 1) Visible 3D Sun Disc + Radiant Solar Corona + Real-time Solar Trajectory Arc (East -> South -> West)
 *    so users immediately see the exact Sun position driving the building shadows!
 * 2) Soft Multi-Layered Cumulus Sky Clouds drifting gently across the Shenzhen Bay sky,
 *    dynamically tinted for Clear Daylight, Golden Sunset, and Starry Night.
 */
export const SkySunAndClouds: React.FC<SkySunAndCloudsProps> = ({
  solar,
  solarHour,
  season,
  showLabels,
}) => {
  const cloudsGroupRef = useRef<THREE.Group>(null);
  const cloudTex = useMemo(() => getSoftCloudTexture(), []);
  const sunHaloTex = useMemo(() => getSunHaloTexture(), []);

  // Compute full-day solar trajectory arc at true celestial dome depth (R_SUN = 2450m behind all hills & Castle Peak; R_ARC = 680m above community)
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
      sunLabelPos: [curArc.x, curArc.y - 26, curArc.z] as [number, number, number],
      markerTicks: ticks,
    };
  }, [season, solar.sunPos]);

  // 22 Soft Multi-Layered Cumulus Cloud Billows encircling the sky horizon & upper dome
  const cloudClusters = useMemo(() => {
    const list: {
      pos: [number, number, number];
      scale: [number, number];
      rotY: number;
      opacityFactor: number;
    }[] = [];

    const ringSpecs = [
      { count: 14, radius: 960, yBase: 235, wBase: 360, hBase: 138 },
      { count: 12, radius: 580, yBase: 285, wBase: 265, hBase: 104 },
    ];

    let idx = 0;
    ringSpecs.forEach((ring) => {
      for (let i = 0; i < ring.count; i++) {
        const ang = (i / ring.count) * Math.PI * 2 + ring.yBase * 0.01;
        const jitterR = ring.radius + ((idx * 53) % 140) - 70;
        const x = Math.cos(ang) * jitterR;
        const z = Math.sin(ang) * jitterR;
        const y = ring.yBase + ((idx * 37) % 68);
        const w = ring.wBase * (0.82 + ((idx * 19) % 45) / 100);
        const h = ring.hBase * (0.82 + ((idx * 29) % 40) / 100);
        list.push({
          pos: [x, y, z],
          scale: [w, h],
          rotY: -ang - Math.PI / 2,
          opacityFactor: 0.72 + ((idx * 17) % 25) / 100,
        });
        idx++;
      }
    });
    return list;
  }, []);

  useFrame((_, delta) => {
    if (cloudsGroupRef.current) {
      // Gentle breeze drifting clouds slowly across the sky
      cloudsGroupRef.current.rotation.y += delta * 0.0045;
    }
  });

  const formatClock = (hr: number) => {
    const h = Math.floor(hr);
    const m = Math.round((hr - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m === 60 ? 59 : m).padStart(2, '0')}`;
  };

  const cloudTint = solar.isNight
    ? '#3b5275'
    : solar.isGoldenHour
    ? '#ffb27e'
    : '#ffffff';

  const baseCloudOpacity = solar.isNight ? 0.28 : solar.isGoldenHour ? 0.88 : 0.86;

  return (
    <group name="sky-sun-and-clouds">
      {/* ================= 3D 实时太阳位置球体 + 光晕 + 东升西落太阳运行轨迹弧 ================= */}
      {!solar.isNight && (
        <group>
          {/* Dashed Golden Solar Path Arc across East -> South -> West */}
          {sunArcPoints.length >= 2 && (
            <Line
              points={sunArcPoints}
              color={solar.isGoldenHour ? '#ff9d3b' : '#e89c25'}
              lineWidth={2.2}
              dashed
              dashSize={14}
              gapSize={9}
              transparent
              opacity={0.85}
              fog={false}
            />
          )}

          {/* Subtle Solar Arc Time Nodes (08:00 / 12:15 / 16:48) */}
          {showLabels &&
            markerTicks.map((tk, ti) => (
              <group key={ti} position={tk.pos}>
                <mesh>
                  <sphereGeometry args={[3.4, 10, 10]} />
                  <meshBasicMaterial color="#ffb838" fog={false} />
                </mesh>
              </group>
            ))}

          {/* Active 3D Glowing Sun Disc & Radiant Corona Sprite at True 2450m Sky Depth (naturally occluded by hills!) */}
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
            <sprite scale={[520, 520, 1]}>
              <spriteMaterial
                map={sunHaloTex}
                color={solar.isGoldenHour ? '#ff8c2e' : '#ffe294'}
                transparent
                opacity={0.94}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                fog={false}
              />
            </sprite>
          </group>

          {/* Clear 3D Sun Position Telemetry Badge along Solar Arc */}
          {showLabels && (
            <Html position={sunLabelPos} center zIndexRange={[9, 0]}>
              <div className="sun-position-badge">
                <span>
                  太阳位置 · {formatClock(solarHour)}（高度 {solar.altitudeDeg}° / 方位 {solar.azimuthDeg}°）
                </span>
              </div>
            </Html>
          )}

          {/* Subtle Ground Compass Rose & Sun Direction Ray Indicator around Community Perimeter */}
          <group position={[0, 0.35, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[218, 220.2, 72]} />
              <meshBasicMaterial color="#dfb97a" transparent opacity={0.28} />
            </mesh>
          </group>
        </group>
      )}

      {/* ================= 柔和多层立体天空云团（随晴空 / 晚霞 / 夜色自然变色并微风飘动） ================= */}
      <group ref={cloudsGroupRef}>
        {cloudClusters.map((cl, idx) => (
          <sprite
            key={idx}
            position={cl.pos}
            scale={[cl.scale[0], cl.scale[1], 1]}
          >
            <spriteMaterial
              map={cloudTex}
              color={cloudTint}
              transparent
              opacity={baseCloudOpacity * cl.opacityFactor}
              depthWrite={false}
              fog={false}
            />
          </sprite>
        ))}
      </group>
    </group>
  );
};
