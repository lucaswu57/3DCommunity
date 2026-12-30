import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import {
  PARCEL_POLYGON,
  PODIUM_ELEVATION,
  TOWER_UNITS,
} from '../data/communityData';
import {
  getCyanTrackTexture,
  getOfficeCurtainTextures,
  getPodiumLandscapeTexture,
  getPodiumRoughnessTexture,
  getWaterNormalTexture,
  getXifuPortalSignTexture,
} from './proceduralTextures';
import { ResidentialTower, UnitSelection } from './ResidentialTower';

interface PlotACommunityProps {
  isNight: boolean;
  nightFactor: number;
  lampFactor: number;
  showLabels: boolean;
  showPilotisTags: boolean;
  showColorMap: boolean;
  unitSelection: UnitSelection | null;
  selectedFacilityId: string | null;
  onSelectUnit: (sel: UnitSelection) => void;
  onSelectFacility: (id: string) => void;
}

export const PlotACommunity: React.FC<PlotACommunityProps> = ({
  isNight,
  nightFactor,
  lampFactor,
  showLabels,
  showPilotisTags,
  showColorMap,
  unitSelection,
  selectedFacilityId,
  onSelectUnit,
  onSelectFacility,
}) => {
  const podiumTint = useMemo(
    () => '#' + new THREE.Color('#e6eaee').lerp(new THREE.Color('#5c6673'), nightFactor).getHexString(),
    [nightFactor]
  );
  const lawnTint = useMemo(
    () => '#' + new THREE.Color('#539c46').lerp(new THREE.Color('#214a30'), nightFactor).getHexString(),
    [nightFactor]
  );
  const kdgTint = useMemo(
    () => '#' + new THREE.Color('#efe3be').lerp(new THREE.Color('#665e4b'), nightFactor).getHexString(),
    [nightFactor]
  );

  const waterMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const podiumStoneTex = useMemo(() => getPodiumLandscapeTexture(), []);
  const podiumRoughTex = useMemo(() => getPodiumRoughnessTexture(), []);
  const cyanTrackTex = useMemo(() => getCyanTrackTexture(), []);
  const xifuPortalTex = useMemo(() => getXifuPortalSignTexture(), []);
  const poolNormalTex = useMemo(() => {
    const t = getWaterNormalTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(1 / 6, 1 / 6);
    return t;
  }, []);

  const {
    podiumGeo,
    centralLawnGeo,
    centralPoolGeo,
    centralPoolBorderGeo,
    eastPoolGeo,
    canopyGeo,
    gardenWalkwaysGeo,
    leafPlanterGeo,
  } = useMemo(() => {
    const shape = new THREE.Shape();
    PARCEL_POLYGON.forEach(([px, pz], idx) => {
      if (idx === 0) shape.moveTo(px, -pz);
      else shape.lineTo(px, -pz);
    });
    shape.closePath();

    const pGeo = new THREE.ExtrudeGeometry(shape, {
      depth: PODIUM_ELEVATION,
      bevelEnabled: true,
      bevelThickness: 0.35,
      bevelSize: 0.35,
      bevelSegments: 3,
    });
    pGeo.rotateX(-Math.PI / 2);
    // Shift down by bevelThickness (0.35m) so top granite surface sits strictly at y = PODIUM_ELEVATION (5.20m) — zero z-fighting!
    pGeo.translate(0, -0.35, 0);

    // Lush manicured central lawn mound (Photo 06!)
    const lawn = new THREE.Shape();
    const lawnPts: [number, number][] = [
      [-48, -22],
      [-18, -38],
      [16, -36],
      [34, -14],
      [28, 20],
      [8, 44],
      [-24, 46],
      [-48, 24],
      [-54, 0],
    ];
    lawn.moveTo(lawnPts[0][0], -lawnPts[0][1]);
    for (let i = 1; i < lawnPts.length; i++) {
      const curr = lawnPts[i];
      const next = lawnPts[(i + 1) % lawnPts.length];
      lawn.quadraticCurveTo(curr[0], -curr[1], (curr[0] + next[0]) / 2, -(curr[1] + next[1]) / 2);
    }
    lawn.closePath();
    const clGeo = new THREE.ShapeGeometry(lawn, 28);
    clGeo.rotateX(-Math.PI / 2);

    // Winding turquoise reflection pool in SW courtyard sector
    const buildPoolShape = (expand = 0) => {
      const pool = new THREE.Shape();
      const poolPts: [number, number][] = [
        [-64 - expand, 16],
        [-54 - expand, 2 - expand],
        [-36, 12 - expand],
        [-22 + expand, 34],
        [-38, 56 + expand],
        [-64 - expand, 48 + expand],
        [-70 - expand, 32],
      ];
      pool.moveTo(poolPts[0][0], -poolPts[0][1]);
      for (let i = 1; i < poolPts.length; i++) {
        const curr = poolPts[i];
        const next = poolPts[(i + 1) % poolPts.length];
        pool.quadraticCurveTo(curr[0], -curr[1], (curr[0] + next[0]) / 2, -(curr[1] + next[1]) / 2);
      }
      pool.closePath();
      return pool;
    };

    const cpGeo = new THREE.ExtrudeGeometry(buildPoolShape(0), { depth: 0.3, bevelEnabled: false });
    cpGeo.rotateX(-Math.PI / 2);

    const cpBorderGeo = new THREE.ExtrudeGeometry(buildPoolShape(1.2), {
      depth: 0.22,
      bevelEnabled: true,
      bevelSize: 0.14,
      bevelThickness: 0.08,
    });
    cpBorderGeo.rotateX(-Math.PI / 2);

    // East entrance stepped cascade water plaza
    const ep = new THREE.Shape();
    ep.moveTo(46, 56);
    ep.lineTo(78, 72);
    ep.lineTo(96, 52);
    ep.lineTo(68, 34);
    ep.closePath();
    const epGeo = new THREE.ExtrudeGeometry(ep, { depth: 0.34, bevelEnabled: false });
    epGeo.rotateX(-Math.PI / 2);

    // Sweeping oval-boomerang dark-bronze overhang roof (Photos 04, 05, 06!)
    const cShape = new THREE.Shape();
    cShape.absarc(0, 0, 22.0, -0.42, 2.42, false);
    cShape.absarc(0, 0, 13.6, 2.42, -0.42, true);
    cShape.closePath();
    const cGeo = new THREE.ExtrudeGeometry(cShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelSize: 0.25,
      bevelThickness: 0.14,
    });
    cGeo.rotateX(-Math.PI / 2);

    // Leaf/Eye-shaped planter island geometry (Photo 03 twin striped grass planters!)
    const leaf = new THREE.Shape();
    leaf.moveTo(0, -8.8);
    leaf.quadraticCurveTo(5.6, -4.0, 5.6, 0);
    leaf.quadraticCurveTo(5.6, 4.0, 0, 8.8);
    leaf.quadraticCurveTo(-5.6, 4.0, -5.6, 0);
    leaf.quadraticCurveTo(-5.6, -4.0, 0, -8.8);
    const lfGeo = new THREE.ExtrudeGeometry(leaf, { depth: 0.26, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.08 });
    lfGeo.rotateX(-Math.PI / 2);

    // Silver-grey granite plaza walkways linking all 8 unit lobbies
    const walkGeos: THREE.BufferGeometry[] = [];
    TOWER_UNITS.forEach((u) => {
      const dx = -8 - u.position[0];
      const dz = 4 - u.position[1];
      const len = Math.hypot(dx, dz);
      const ang = Math.atan2(dx, dz);
      const pg = new THREE.PlaneGeometry(5.2, len * 0.72);
      pg.rotateX(-Math.PI / 2);
      pg.rotateY(ang);
      pg.translate(u.position[0] + dx * 0.36, 0, u.position[1] + dz * 0.36);
      walkGeos.push(pg);
    });

    return {
      podiumGeo: pGeo,
      centralLawnGeo: clGeo,
      centralPoolGeo: cpGeo,
      centralPoolBorderGeo: cpBorderGeo,
      eastPoolGeo: epGeo,
      canopyGeo: cGeo,
      gardenWalkwaysGeo: walkGeos,
      leafPlanterGeo: lfGeo,
    };
  }, []);

  const officeTex = useMemo(() => {
    const base = getOfficeCurtainTextures();
    const m = base.map.clone();
    m.needsUpdate = true;
    m.repeat.set(3, 2);
    const em = base.emissiveMap.clone();
    em.needsUpdate = true;
    em.repeat.set(3, 2);
    return { map: m, emissiveMap: em };
  }, []);

  // Multi-crown trees + Signature Blooming Pink Trumpet Trees (`粉花风铃木`, Photos 04, 14, 15!) + Fruiting Persimmon Trees (`Photo 08`) + Glowing Bronze Light Bollards (`Photos 05, 06, 07, 15`)
  const { canopyTrees, pinkTrumpetTrees, shrubs, lightPillars } = useMemo(() => {
    const trees: { pos: [number, number, number]; scale: number; variant: number; rot: number }[] = [];
    const shrubList: { pos: [number, number, number]; scale: [number, number, number] }[] = [];

    let seed = 7717;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const insideParcel = (x: number, z: number) => {
      let inside = false;
      for (let i = 0, j = PARCEL_POLYGON.length - 1; i < PARCEL_POLYGON.length; j = i++) {
        const [xi, zi] = PARCEL_POLYGON[i];
        const [xj, zj] = PARCEL_POLYGON[j];
        const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-6) + xi;
        if (intersect) inside = !inside;
      }
      return inside;
    };

    for (let attempt = 0; attempt < 1100 && trees.length < 185; attempt++) {
      const tx = -160 + rnd() * 298;
      const tz = -150 + rnd() * 266;
      if (!insideParcel(tx, tz)) continue;

      const nearTower = TOWER_UNITS.some(
        (u) =>
          Math.hypot(tx - u.position[0], tz - u.position[1]) <
          (u.towerShape === 'h-wing' ? 20.5 : 24.5)
      );
      if (nearTower) continue;

      if (tx > 54 && tz > 26) continue;
      if (tx < -25 && tz > 66) continue;
      // Keep South Main Entrance canopy clear of poking trees
      if (Math.hypot(tx - 24, tz - 101) < 20) continue;
      // Keep central lawn & twin leaf planters clear
      if (Math.hypot(tx + 8, tz - 4) < 30) continue;
      if (Math.hypot(tx + 44, tz + 18) < 16) continue;

      const sc = 0.76 + rnd() * 0.65;
      trees.push({
        pos: [tx, PODIUM_ELEVATION, tz],
        scale: sc,
        variant: attempt % 3,
        rot: rnd() * Math.PI * 2,
      });

      if (attempt % 2 === 0 && shrubList.length < 140) {
        shrubList.push({
          pos: [tx + (rnd() - 0.5) * 3.5, PODIUM_ELEVATION + 0.35, tz + (rnd() - 0.5) * 3.5],
          scale: [1.6 + rnd() * 1.6, 0.55 + rnd() * 0.35, 1.5 + rnd() * 1.5],
        });
      }
    }

    // Blooming Pink Trumpet Trees (`粉花风铃木`, Photos 04, 14, 15!) at signature courtyard focal spots
    const trumpetSpots: { pos: [number, number, number]; scale: number; rot: number }[] = [
      { pos: [2, PODIUM_ELEVATION, 23], scale: 1.08, rot: 0.4 },     // Directly in front of curved central pavilion (Photo 04!)
      { pos: [-26, PODIUM_ELEVATION, 20], scale: 1.0, rot: 1.2 },    // Beside kids stainless-steel slide playground (Photo 15!)
      { pos: [16, PODIUM_ELEVATION, 60], scale: 0.96, rot: 2.1 },    // Near Unit 1 / Unit 2 corner (Photo 14!)
      { pos: [-10, PODIUM_ELEVATION, -26], scale: 1.04, rot: 0.8 },  // South of Unit 6 lawn edge
      { pos: [46, PODIUM_ELEVATION, -34], scale: 0.94, rot: 2.7 },   // East garden plaza
      { pos: [-66, PODIUM_ELEVATION, -6], scale: 0.95, rot: 1.7 },   // West plaza near Unit 7
      { pos: [14, PODIUM_ELEVATION, 88], scale: 1.02, rot: 0.5 },    // South entrance promenade
    ];

    // Tall Bronze Cylindrical Landscape Light Pillars with Warm Amber Vertical Slots (Photos 05, 06, 07, 15!)
    const pillars: [number, number][] = [
      [-10, 22],
      [14, 20],
      [20, 6],
      [-22, 14],
      [-32, -8],
      [-14, -30],
      [18, -28],
      [34, -4],
      [10, 56],
      [24, 72],
      [12, 86],
      [28, 86],
      [-48, 22],
      [56, -32],
    ];

    return {
      canopyTrees: trees,
      pinkTrumpetTrees: trumpetSpots,
      shrubs: shrubList,
      lightPillars: pillars,
    };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    poolNormalTex.offset.set(t * 0.018, t * 0.012);
    if (waterMatRef.current) {
      waterMatRef.current.clearcoatRoughness = 0.06 + Math.sin(t * 1.5) * 0.02;
    }
  });

  return (
    <group name="shentie-xifu-plot-a">
      {/* ================= TOD 抬升浅银灰花岗岩盖板广场 (+5.2m Honed Silver-Grey Granite Podium, Photos 03, 05, 07, 08!) ================= */}
      <mesh geometry={podiumGeo} receiveShadow castShadow>
        <meshStandardMaterial
          map={podiumStoneTex}
          roughnessMap={podiumRoughTex}
          color={podiumTint}
          roughness={THREE.MathUtils.lerp(0.54, 0.36, nightFactor)}
          metalness={0.08}
          envMapIntensity={THREE.MathUtils.lerp(0.85, 1.15, nightFactor)}
        />
      </mesh>

      {/* Perimeter Park Greenbelt Patches (leaving silver-grey granite plazas open around towers as in Photo 03!) */}
      {[
        { pos: [-118, -42], r: 22 },
        { pos: [-48, -86], r: 20 },
        { pos: [26, -118], r: 24 },
        { pos: [115, -96], r: 18 },
        { pos: [-136, 18], r: 18 },
      ].map((patch, pi) => (
        <mesh
          key={pi}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[patch.pos[0], PODIUM_ELEVATION + 0.07, patch.pos[1]]}
          receiveShadow
        >
          <circleGeometry args={[patch.r, 24]} />
          <meshStandardMaterial color={isNight ? '#1b3d28' : '#468740'} roughness={0.86} />
        </mesh>
      ))}

      {/* ================= 实拍同款核心园林：蓝青色双道跑道 + 双叶形条带草坪池 + 密集竖格栅弧形廊架 + 水滴雕塑亭 ================= */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('central-garden');
        }}
      >
        {/* Central Contoured Sunshine Lawn */}
        <mesh geometry={centralLawnGeo} position={[-6, PODIUM_ELEVATION + 0.1, 4]} receiveShadow>
          <meshStandardMaterial
            color={lawnTint}
            roughness={0.84}
            emissive={selectedFacilityId === 'central-garden' ? '#1f4f32' : '#000000'}
          />
        </mesh>

        {/* Signature Teal-Cyan Dual-Lane EPDM Jogging Track (`RUNNING >>>`, Photo 03 & Photo 07!) */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[-8, PODIUM_ELEVATION + 0.14, 4]}
          receiveShadow
        >
          <ringGeometry args={[34.5, 38.2, 72]} />
          <meshStandardMaterial
            map={cyanTrackTex}
            color={isNight ? '#267985' : '#ffffff'}
            roughness={0.62}
          />
        </mesh>

        {/* Parallel Terracotta-Rose Brick Inner Garden Promenade Walk (Photo 03 top-left!) */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[-8, PODIUM_ELEVATION + 0.13, 4]}
          receiveShadow
        >
          <ringGeometry args={[29.8, 33.4, 72, 1, 0.4, Math.PI * 1.45]} />
          <meshStandardMaterial color={isNight ? '#5c4642' : '#b88f86'} roughness={0.7} />
        </mesh>

        {/* Twin Leaf/Eye-Shaped Striped Grass Planter Islands in Silver-Grey Granite Plaza (exact match to Photo 03!) */}
        {[
          { pos: [-52, -16] as [number, number], rot: 0.36 },
          { pos: [-38, -24] as [number, number], rot: 0.12 },
        ].map((lf, li) => (
          <group
            key={li}
            position={[lf.pos[0], PODIUM_ELEVATION + 0.08, lf.pos[1]]}
            rotation={[0, lf.rot, 0]}
          >
            {/* Dark Charcoal Basalt Planter Base */}
            <mesh geometry={leafPlanterGeo} receiveShadow castShadow>
              <meshStandardMaterial color={isNight ? '#282a2e' : '#3d3936'} roughness={0.78} />
            </mesh>
            {/* 5 Parallel Green Turf Strips with White Granite Divider Curbs (Photo 03!) */}
            {[-5.2, -2.6, 0, 2.6, 5.2].map((sz, si) => {
              const sw = (1 - Math.abs(sz) / 9.2) * 8.4;
              return (
                <group key={si} position={[0, 0.28, sz]}>
                  <mesh receiveShadow>
                    <boxGeometry args={[sw, 0.06, 1.55]} />
                    <meshStandardMaterial color={isNight ? '#2b5732' : '#659e4c'} roughness={0.85} />
                  </mesh>
                  <mesh position={[0, 0.02, 0.82]}>
                    <boxGeometry args={[sw + 0.1, 0.08, 0.16]} />
                    <meshStandardMaterial color="#e8ecef" roughness={0.5} />
                  </mesh>
                </group>
              );
            })}
          </group>
        ))}

        {/* Winding Turquoise Courtyard Reflection Pool */}
        <mesh geometry={centralPoolBorderGeo} position={[-6, PODIUM_ELEVATION + 0.05, 4]} receiveShadow>
          <meshStandardMaterial color={isNight ? '#4d545c' : '#dce1e6'} roughness={0.48} />
        </mesh>
        <mesh geometry={centralPoolGeo} position={[-6, PODIUM_ELEVATION + 0.1, 4]} receiveShadow>
          <meshPhysicalMaterial
            ref={waterMatRef}
            normalMap={poolNormalTex}
            normalScale={new THREE.Vector2(0.35, 0.35)}
            color={isNight ? '#135a75' : '#259db8'}
            emissive={isNight ? '#156482' : '#0a3340'}
            emissiveIntensity={isNight ? 0.95 : 0.2}
            roughness={0.07}
            metalness={0.18}
            clearcoat={1}
            clearcoatRoughness={0.06}
            envMapIntensity={1.6}
          />
        </mesh>

        {/* East Entrance Stepped Reflection Water Plaza */}
        <mesh geometry={eastPoolGeo} position={[0, PODIUM_ELEVATION + 0.12, 0]} receiveShadow>
          <meshPhysicalMaterial
            normalMap={poolNormalTex}
            normalScale={new THREE.Vector2(0.3, 0.3)}
            color={isNight ? '#135a75' : '#259db8'}
            emissive={isNight ? '#166887' : '#000000'}
            emissiveIntensity={isNight ? 0.95 : 0}
            roughness={0.08}
            metalness={0.2}
            clearcoat={1}
            envMapIntensity={1.5}
          />
        </mesh>

        {/* ================= 实拍同款中央弧形竖向古铜格栅会客廊架 (Photos 04, 05, 06!) ================= */}
        <group position={[4, PODIUM_ELEVATION, 3]} rotation={[0, 0.45, 0]}>
          {/* Honed Warm Stone & Dark Wet-Slate Plaza Apron under Pavilion (Photo 05!) */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1, 0.16, 4]} receiveShadow>
            <ringGeometry args={[12.8, 22.8, 40, 1, -0.42, 2.84]} />
            <meshStandardMaterial
              color={isNight ? '#383634' : '#c6c2bc'}
              roughness={0.32}
              metalness={0.12}
            />
          </mesh>

          {/* Sweeping Dark-Bronze Roof + Warm Illuminated Champagne Soffit (Photos 05 & 06!) */}
          <mesh geometry={canopyGeo} position={[0, 4.45, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#252930" roughness={0.3} metalness={0.65} />
          </mesh>
          <mesh geometry={canopyGeo} position={[0, 4.3, 0]} scale={[0.985, 0.35, 0.985]}>
            <meshStandardMaterial
              color={isNight ? '#ffd08a' : '#c9b092'}
              emissive={isNight ? '#ffad42' : '#000000'}
              emissiveIntensity={isNight ? 0.85 : 0}
              roughness={0.4}
              metalness={0.25}
            />
          </mesh>
          {isNight && (
            <pointLight position={[2, 3.6, 14]} intensity={22} distance={36} decay={1.6} color="#ffb957" />
          )}

          {/* Central Enclosed Cream-Stone & Floor-to-Ceiling Glass Elevator / Lounge Core (exact match to Photo 05 & Photo 06!) */}
          <group position={[1.5, 2.2, 16.8]} rotation={[0, -0.1, 0]}>
            <mesh position={[2.2, 0, 0]} castShadow receiveShadow>
              <boxGeometry args={[4.2, 4.3, 4.8]} />
              <meshStandardMaterial
                color={isNight ? '#8a745a' : '#e6ddd0'}
                emissive={isNight ? '#ffb85c' : '#000000'}
                emissiveIntensity={isNight ? 0.35 : 0}
                roughness={0.42}
              />
            </mesh>
            <mesh position={[-1.4, 0, 0]} castShadow>
              <boxGeometry args={[3.0, 4.3, 4.6]} />
              <meshPhysicalMaterial
                color={isNight ? '#96c8e8' : '#7ba3bf'}
                emissive={isNight ? '#ffca7a' : '#000000'}
                emissiveIntensity={isNight ? 0.65 : 0}
                roughness={0.08}
                metalness={0.2}
                transparent
                opacity={0.78}
              />
            </mesh>
          </group>

          {/* Dense Clusters of Slender Vertical Bronze Louver Fins (`密集竖向古铜格栅柱`, Photo 05!) */}
          {Array.from({ length: 28 }).map((_, li) => {
            const ang = -0.32 + (li / 27) * 2.62;
            // Leave clear openings while clustering 5-6 slender fins per bay as in Photo 05
            if (li % 7 === 3 || li % 7 === 4) return null;
            const rad = li % 2 === 0 ? 20.6 : 15.0;
            return (
              <mesh
                key={li}
                position={[Math.cos(ang) * rad, 2.2, -Math.sin(ang) * rad]}
                castShadow
              >
                <boxGeometry args={[0.14, 4.4, 0.22]} />
                <meshStandardMaterial color="#4a3c31" metalness={0.62} roughness={0.34} />
              </mesh>
            );
          })}

          {/* Curved Recessed Golden LED Cove Light Ribbon + Warm Ceiling Downlights (Photos 05 & 06!) */}
          {Array.from({ length: 14 }).map((_, di) => {
            const ang = -0.25 + (di / 13) * 2.48;
            const rad = 17.8;
            return (
              <mesh
                key={di}
                position={[Math.cos(ang) * rad, 4.26, -Math.sin(ang) * rad]}
              >
                <cylinderGeometry args={[0.28, 0.28, 0.08, 12]} />
                <meshStandardMaterial
                  color="#fff0cc"
                  emissive="#ffb84d"
                  emissiveIntensity={isNight ? 2.6 : 0.7}
                />
              </mesh>
            );
          })}
        </group>

        {/* ================= 双色波浪 EPDM 儿童游乐区 + 实拍不锈钢滑梯 (Photo 15 Bottom!) ================= */}
        <group position={[-25, PODIUM_ELEVATION, 21]} rotation={[0, 0.5, 0]}>
          {/* Sandy-Ochre & Ocean-Blue Wave EPDM Safety Surfacing */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.16, 0]} receiveShadow>
            <circleGeometry args={[9.2, 32]} />
            <meshStandardMaterial color={isNight ? '#6e5739' : '#deb87c'} roughness={0.72} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.2, 0.17, 1.4]} receiveShadow>
            <circleGeometry args={[5.8, 28]} />
            <meshStandardMaterial color={isNight ? '#1f4d6e' : '#3a84b8'} roughness={0.7} />
          </mesh>
          {/* Brushed Stainless-Steel Slide + Safety Handrail Bar (Photo 15 foreground!) */}
          <mesh position={[-1.5, 0.55, 0]} receiveShadow castShadow>
            <boxGeometry args={[2.2, 0.8, 1.6]} />
            <meshStandardMaterial color="#e0be84" roughness={0.68} />
          </mesh>
          <mesh position={[1.1, 0.46, 0]} rotation={[0, 0, -0.26]} castShadow>
            <boxGeometry args={[3.6, 0.14, 1.05]} />
            <meshStandardMaterial color="#cfd6de" metalness={0.85} roughness={0.18} />
          </mesh>
          <mesh position={[-2.3, 1.3, 0]}>
            <boxGeometry args={[0.08, 0.9, 1.05]} />
            <meshStandardMaterial color="#dce2e8" metalness={0.88} roughness={0.16} wireframe />
          </mesh>
        </group>

        {/* ================= 白色镂空水滴网壳雕塑亭 & “熙府”竖向发光导视精神堡垒 (Photo 07 Right!) ================= */}
        <group position={[10, PODIUM_ELEVATION, 58]}>
          {/* White Wireframe Teardrop / Cocoon Art Pavilion (Photo 07!) */}
          <mesh position={[0, 3.2, 0]} scale={[1, 1.45, 1]}>
            <coneGeometry args={[2.6, 4.8, 14, 4, true]} />
            <meshStandardMaterial
              color="#eef3f8"
              emissive={isNight ? '#ffdba3' : '#000000'}
              emissiveIntensity={isNight ? 0.45 : 0}
              wireframe
            />
          </mesh>
          {/* Champagne-Bronze Wayfinding Totem Stele (`熙府 样板房 >>>`, Photo 07 bottom-right!) */}
          <group position={[8.5, 0, 14]}>
            <mesh position={[0, 1.35, 0]} castShadow>
              <boxGeometry args={[0.68, 2.7, 0.22]} />
              <meshStandardMaterial color="#6e5744" metalness={0.5} roughness={0.38} />
            </mesh>
            <mesh position={[-0.28, 1.45, 0.12]}>
              <boxGeometry args={[0.1, 1.6, 0.08]} />
              <meshStandardMaterial
                color="#ffe6b3"
                emissive="#ffae38"
                emissiveIntensity={isNight ? 2.6 : 0.4}
              />
            </mesh>
          </group>
        </group>

        {gardenWalkwaysGeo.map((wg, wi) => (
          <mesh key={wi} geometry={wg} position={[0, PODIUM_ELEVATION + 0.12, 0]} receiveShadow>
            <meshStandardMaterial color={isNight ? '#4f5761' : '#d6dce2'} roughness={0.52} />
          </mesh>
        ))}

        {/* Garden Sub-Entrance Cream-Stone & Dark-Bronze Vertical-Louver Portal facing Central Lawn (Photo 05 bottom-center!) */}
        <group position={[-18, PODIUM_ELEVATION, -30]} rotation={[0, 0.58, 0]}>
          <mesh position={[0, 2.3, 0]} castShadow>
            <boxGeometry args={[11.2, 4.6, 2.2]} />
            <meshStandardMaterial color={isNight ? '#595147' : '#ebe4d8'} roughness={0.45} />
          </mesh>
          <mesh position={[0, 2.0, 0.2]}>
            <boxGeometry args={[5.4, 3.8, 2.0]} />
            <meshStandardMaterial
              color="#221d18"
              emissive={isNight ? '#ffb85c' : '#000000'}
              emissiveIntensity={isNight ? 0.85 : 0}
            />
          </mesh>
          {[-4.2, -3.6, -3.0, 3.0, 3.6, 4.2].map((lx, li) => (
            <mesh key={li} position={[lx, 2.3, 1.16]}>
              <boxGeometry args={[0.18, 4.5, 0.16]} />
              <meshStandardMaterial color="#574333" metalness={0.55} roughness={0.35} />
            </mesh>
          ))}
        </group>

        {/* North Secondary Circular Plaza (between Units 5 & 6) */}
        <group position={[3, PODIUM_ELEVATION, -58]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.14, 0]} receiveShadow>
            <ringGeometry args={[5.5, 10.5, 32]} />
            <meshStandardMaterial color={isNight ? '#4f565e' : '#dce1e6'} roughness={0.52} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.16, 0]}>
            <circleGeometry args={[5.4, 28]} />
            <meshStandardMaterial color="#4e9447" roughness={0.85} />
          </mesh>
        </group>
      </group>

      {/* ================= 南主入口提升大堂 + 实拍「深铁熙府」巨型石材门楼 + 沿街通透玻璃裙房 (Photo 02 & Photo 04!) ================= */}
      <group
        position={[24, 0, 104]}
        rotation={[0, 0.13, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('main-lobby');
        }}
      >
        <mesh position={[0, 0.3, 7]} receiveShadow>
          <boxGeometry args={[42, 0.6, 13]} />
          <meshStandardMaterial color={isNight ? '#454c54' : '#dce1e6'} roughness={0.48} />
        </mesh>

        {/* Monumental Cream-Travertine Stone Portal Pylon Engraved "深铁熙府" (exact match to Photo 02!) */}
        <mesh position={[-6.8, 4.5, 3.8]} castShadow receiveShadow>
          <boxGeometry args={[3.6, 8.8, 3.4]} />
          <meshStandardMaterial map={xifuPortalTex} roughness={0.42} />
        </mesh>
        <mesh position={[9.5, 4.5, 2.6]} castShadow receiveShadow>
          <boxGeometry args={[3.2, 8.8, 4.8]} />
          <meshStandardMaterial color={isNight ? '#5c554c' : '#e4dcd0'} roughness={0.44} />
        </mesh>

        {/* Double-Height Ultra-Clear Warm-Lit Glass Escalator/Elevator Hall */}
        <mesh position={[1.2, 4.5, -1.2]} castShadow receiveShadow>
          <boxGeometry args={[24, 8.8, 10.5]} />
          <meshPhysicalMaterial
            color={isNight ? '#ffd48f' : '#9eb8cc'}
            emissive="#ffbe5c"
            emissiveIntensity={isNight ? 1.45 : 0.25}
            roughness={0.08}
            metalness={0.2}
            transparent
            opacity={0.84}
            clearcoat={1}
          />
        </mesh>

        {/* Massive Rounded-Corner Dark Champagne-Bronze Cantilevered Portal Canopy (Photo 02!) */}
        <mesh position={[1.5, 9.15, 2.2]} castShadow>
          <boxGeometry args={[27, 0.68, 13.5]} />
          <meshStandardMaterial
            color="#4d3d31"
            metalness={0.58}
            roughness={0.3}
            emissive={selectedFacilityId === 'main-lobby' ? '#5e4726' : '#000000'}
          />
        </mesh>
        <mesh position={[1.5, 8.76, 3.4]}>
          <boxGeometry args={[21, 0.12, 4.2]} />
          <meshStandardMaterial
            color="#fff0d4"
            emissive="#ffc263"
            emissiveIntensity={isNight ? 2.3 : 0.65}
          />
        </mesh>

        {/* Continuous Cream-Stone & Warm-Glass TOD Streetfront Podium Skirt along 赤湾路 (Image 03 & 04!) */}
        <mesh position={[28, 2.7, 2.2]} castShadow receiveShadow>
          <boxGeometry args={[152, 5.2, 3.2]} />
          <meshStandardMaterial color={isNight ? '#575046' : '#e3dbd0'} roughness={0.5} />
        </mesh>
        {[-38, -22, 24, 42, 62, 82].map((sx, si) => (
          <mesh key={si} position={[sx, 2.5, 3.6]} castShadow>
            <boxGeometry args={[14.2, 4.2, 0.8]} />
            <meshPhysicalMaterial
              color={isNight ? '#ffe0a6' : '#7b9ab2'}
              emissive="#ffbe63"
              emissiveIntensity={isNight ? 1.15 : 0.15}
              roughness={0.1}
              metalness={0.22}
            />
          </mesh>
        ))}
      </group>

      {/* Service Rooms */}
      <group name="service-rooms">
        <mesh position={[2, PODIUM_ELEVATION + 3.2, -68]} rotation={[0, 0.38, 0]} castShadow receiveShadow>
          <boxGeometry args={[26, 6.4, 9.5]} />
          <meshStandardMaterial
            color={isNight ? '#423930' : '#cfb89d'}
            roughness={0.6}
            emissive={isNight ? '#2e2216' : '#000000'}
          />
        </mesh>
        <mesh position={[-112, PODIUM_ELEVATION + 2.2, 92]} rotation={[0, 0.25, 0]} castShadow>
          <boxGeometry args={[12, 4.4, 8]} />
          <meshStandardMaterial color={isNight ? '#343b44' : '#dcd6cc'} roughness={0.68} />
        </mesh>
      </group>

      {/* ================= 地铁综合楼 (SW Corner: 11F 3D Extruded Aluminum Grid Curtain-Wall Office Tower) ================= */}
      <group
        position={[-60, 0, 94]}
        rotation={[0, 0.16, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('metro-complex');
        }}
      >
        <mesh position={[0, 4.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[56, 8.4, 34]} />
          <meshStandardMaterial color={isNight ? '#2b323b' : '#cfd5dc'} roughness={0.62} />
        </mesh>
        <mesh position={[0, 8.55, 0]} receiveShadow>
          <boxGeometry args={[50, 0.3, 28]} />
          <meshStandardMaterial color={isNight ? '#21452d' : '#589e4b'} roughness={0.85} />
        </mesh>

        <group position={[8, 25.5, -3]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[32, 35, 20]} />
            <meshStandardMaterial
              map={officeTex.map}
              emissiveMap={lampFactor > 0.01 ? officeTex.emissiveMap : null}
              emissive={
                selectedFacilityId === 'metro-complex'
                  ? new THREE.Color('#4d6b8a')
                  : new THREE.Color('#ffffff')
              }
              emissiveIntensity={selectedFacilityId === 'metro-complex' ? 0.45 : 0.9 * lampFactor}
              roughness={0.24}
              metalness={0.52}
              envMapIntensity={0.95}
            />
          </mesh>

          {[-14, -10, -6, -2, 2, 6, 10, 14].map((mx, mi) => (
            <React.Fragment key={mi}>
              <mesh position={[mx, 0, 10.12]} castShadow>
                <boxGeometry args={[0.38, 35.2, 0.32]} />
                <meshStandardMaterial color="#6e7782" metalness={0.65} roughness={0.32} />
              </mesh>
              <mesh position={[mx, 0, -10.12]} castShadow>
                <boxGeometry args={[0.38, 35.2, 0.32]} />
                <meshStandardMaterial color="#6e7782" metalness={0.65} roughness={0.32} />
              </mesh>
            </React.Fragment>
          ))}
          <mesh position={[0, 18.2, 0]} castShadow>
            <boxGeometry args={[32.8, 1.4, 20.8]} />
            <meshStandardMaterial color="#555e69" metalness={0.55} roughness={0.38} />
          </mesh>
          <mesh position={[0, 19.8, 0]} castShadow>
            <boxGeometry args={[14, 2.2, 9]} />
            <meshStandardMaterial color="#3c444d" metalness={0.5} roughness={0.45} />
          </mesh>
        </group>

        {showLabels && (
          <Html position={[8, 46, -3]} center zIndexRange={[10, 0]}>
            <button
              type="button"
              className="scene-landmark-tag"
              onClick={(e) => {
                e.stopPropagation();
                onSelectFacility('metro-complex');
              }}
            >
              地铁综合楼
            </button>
          </Html>
        )}
      </group>

      {/* ================= A地块配建幼儿园 (Photo 01 实景还原：3层奶黄圆弧退台挑板 + 白色菱形网格栏板!) ================= */}
      <group
        position={[92, PODIUM_ELEVATION, 58]}
        rotation={[0, 0.24, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('kindergarten');
        }}
      >
        <mesh position={[0, 0.14, 4]} receiveShadow>
          <boxGeometry args={[62, 0.28, 44]} />
          <meshStandardMaterial color={isNight ? '#244a32' : '#6cb054'} roughness={0.84} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-6, 0.32, 8]}>
          <ringGeometry args={[8.8, 12.6, 36]} />
          <meshStandardMaterial color="#e07e46" roughness={0.68} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-6, 0.33, 8]}>
          <circleGeometry args={[6.2, 28]} />
          <meshStandardMaterial color="#58a8d8" roughness={0.7} />
        </mesh>

        {/* 3 Stepped Tiers of Creamy-Butter / Warm-Ivory Rounded-Corner Terraces (Photo 01 bottom-right!) */}
        {[
          { y: 1.9, h: 3.6, w: 53, d: 15.2 },
          { y: 5.5, h: 3.6, w: 49, d: 13.6 },
          { y: 9.0, h: 3.4, w: 44, d: 12.0 },
        ].map((tier, ti) => (
          <group key={ti} position={[0, tier.y, -10]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[tier.w, tier.h, tier.d]} />
              <meshStandardMaterial
                color={kdgTint}
                roughness={0.5}
                emissive={selectedFacilityId === 'kindergarten' ? '#4d3a1f' : '#2e2618'}
                emissiveIntensity={selectedFacilityId === 'kindergarten' ? 0.6 : 0.3 * lampFactor}
              />
            </mesh>
            {/* Rounded-Corner Cylindrical End-Fillets */}
            {[-tier.w / 2, tier.w / 2].map((cx, ci) => (
              <mesh key={ci} position={[cx, 0, tier.d / 2 - 1.2]} castShadow>
                <cylinderGeometry args={[1.3, 1.3, tier.h, 16]} />
                <meshStandardMaterial color={kdgTint} roughness={0.5} />
              </mesh>
            ))}
            {/* Cantilevered Cream Slab Overhang + White Diamond-Mesh Terrace Guardrail (Photo 01!) */}
            <mesh position={[0, tier.h / 2 + 0.12, 0.5]} castShadow>
              <boxGeometry args={[tier.w + 1.4, 0.34, tier.d + 1.2]} />
              <meshStandardMaterial color={isNight ? '#706852' : '#f5ebd0'} roughness={0.44} />
            </mesh>
            <mesh position={[0, tier.h / 2 + 0.72, tier.d / 2 + 0.95]}>
              <boxGeometry args={[tier.w + 0.6, 0.9, 0.08]} />
              <meshStandardMaterial
                color="#eef3f8"
                transparent
                opacity={0.48}
                depthWrite={false}
                roughness={0.4}
              />
            </mesh>
            {/* Recessed Classroom Window Bays */}
            <mesh position={[0, -0.1, tier.d / 2 + 0.06]}>
              <boxGeometry args={[tier.w - 5, 2.0, 0.14]} />
              <meshPhysicalMaterial
                color={isNight ? '#ffd996' : '#587891'}
                emissive={isNight ? '#ffbe61' : '#000000'}
                emissiveIntensity={isNight ? 0.8 : 0}
                roughness={0.12}
              />
            </mesh>
          </group>
        ))}

        {/* East Wing of Creamy-Ivory Kindergarten */}
        <mesh position={[20, 4.2, 3]} castShadow receiveShadow>
          <boxGeometry args={[12.4, 8.4, 24]} />
          <meshStandardMaterial color={isNight ? '#635c49' : '#efe3be'} roughness={0.52} />
        </mesh>
        <mesh position={[0, 11.0, -10]}>
          <boxGeometry args={[42, 0.35, 9.8]} />
          <meshStandardMaterial color={isNight ? '#22472e' : '#5ba34c'} roughness={0.86} />
        </mesh>
        <mesh position={[20, 8.6, 3]}>
          <boxGeometry args={[9.8, 0.35, 21]} />
          <meshStandardMaterial color={isNight ? '#22472e' : '#5ba34c'} roughness={0.86} />
        </mesh>

        {showLabels && (
          <Html position={[0, 15, -4]} center zIndexRange={[10, 0]}>
            <button
              type="button"
              className="scene-landmark-tag"
              onClick={(e) => {
                e.stopPropagation();
                onSelectFacility('kindergarten');
              }}
            >
              幼儿园（9单元）
            </button>
          </Html>
        )}
      </group>

      {/* ================= 实拍植物与发光立柱庭院灯（粉花风铃木 + 挂果乔木 + 多冠层常绿树 + 古铜竖槽庭院灯） ================= */}
      <group name="botanical-courtyard-vegetation">
        {/* Signature Blooming Pink Trumpet Trees (`粉花风铃木`, Airy Multi-Branch Blossoms, Photos 04, 14, 15!) */}
        {pinkTrumpetTrees.map((pt, idx) => (
          <group key={`pink-${idx}`} position={pt.pos} scale={pt.scale} rotation={[0, pt.rot, 0]}>
            {/* Main Pale Trunk + 3 Forked Ascending Branches */}
            <mesh position={[0, 1.35, 0]} castShadow>
              <cylinderGeometry args={[0.11, 0.2, 2.7, 7]} />
              <meshStandardMaterial color="#bfb6a8" roughness={0.85} />
            </mesh>
            {[
              { pos: [0.45, 3.1, 0.25] as [number, number, number], rot: [0.18, 0, -0.32] as [number, number, number] },
              { pos: [-0.42, 3.15, -0.2] as [number, number, number], rot: [-0.15, 0, 0.3] as [number, number, number] },
              { pos: [0.05, 3.25, -0.38] as [number, number, number], rot: [-0.28, 0, -0.05] as [number, number, number] },
            ].map((br, bi) => (
              <mesh key={`br-${bi}`} position={br.pos} rotation={br.rot} castShadow>
                <cylinderGeometry args={[0.05, 0.09, 2.1, 6]} />
                <meshStandardMaterial color="#c7beb0" roughness={0.85} />
              </mesh>
            ))}
            {/* Tree-Support Tripod Struts (Photos 04 & 15) */}
            {[0, 2.1, 4.2].map((ang, si) => (
              <mesh
                key={si}
                position={[Math.cos(ang) * 0.46, 0.85, Math.sin(ang) * 0.46]}
                rotation={[Math.sin(ang) * 0.35, 0, -Math.cos(ang) * 0.35]}
              >
                <cylinderGeometry args={[0.025, 0.025, 1.9, 5]} />
                <meshStandardMaterial color="#2b3036" />
              </mesh>
            ))}
            {/* 11 Delicate Airy Sakura-Pink Blossom Sprigs */}
            {[
              [0, 4.7, 0, 0.72],
              [1.15, 4.15, 0.55, 0.66],
              [-1.1, 4.25, -0.45, 0.64],
              [0.55, 5.15, -0.65, 0.6],
              [-0.65, 3.85, 0.88, 0.58],
              [1.55, 4.55, -0.25, 0.52],
              [-1.45, 4.65, 0.35, 0.54],
              [0.25, 4.3, 1.25, 0.56],
              [-0.25, 4.85, -1.15, 0.55],
              [0.88, 3.7, -0.85, 0.5],
              [-0.85, 5.2, 0.45, 0.5],
            ].map(([bx, by, bz, br], bi) => (
              <mesh key={bi} position={[bx, by, bz]} scale={[1.15, 0.82, 1.1]} castShadow>
                <icosahedronGeometry args={[br, 1]} />
                <meshStandardMaterial
                  color={isNight ? '#965479' : bi % 2 === 0 ? '#e87ea9' : '#f59ec4'}
                  roughness={0.74}
                />
              </mesh>
            ))}
            {idx === 2 && (
              <mesh position={[1.4, 0.42, 0.9]} castShadow>
                <cylinderGeometry args={[0.18, 0.22, 0.78, 10]} />
                <meshStandardMaterial color="#c9302c" roughness={0.4} />
              </mesh>
            )}
          </group>
        ))}

        {/* Tall Bronze Cylindrical Landscape Light Pillars with Glowing Vertical Amber Light Slots (Photos 05, 06, 07, 15!) */}
        {lightPillars.map(([lx, lz], idx) => (
          <group key={`pillar-${idx}`} position={[lx, PODIUM_ELEVATION, lz]}>
            <mesh position={[0, 1.45, 0]} castShadow>
              <cylinderGeometry args={[0.13, 0.14, 2.9, 10]} />
              <meshStandardMaterial color="#4f3f32" metalness={0.65} roughness={0.32} />
            </mesh>
            <mesh position={[0, 1.95, 0]}>
              <cylinderGeometry args={[0.142, 0.142, 1.05, 10]} />
              <meshStandardMaterial
                color="#ffe6b5"
                emissive="#ffaa33"
                emissiveIntensity={isNight ? 2.55 : 0.25}
              />
            </mesh>
          </group>
        ))}

        {/* Multi-Crown Evergreen Banyan / Camphor / Fruiting Persimmon Canopy Trees */}
        {canopyTrees.map((tr, idx) => {
          const cMain = isNight
            ? '#1b3d28'
            : tr.variant === 0
            ? '#35733c'
            : tr.variant === 1
            ? '#468748'
            : '#2c6335';
          const cLight = isNight ? '#234a31' : '#589e52';
          return (
            <group key={idx} position={tr.pos} scale={tr.scale} rotation={[0, tr.rot, 0]}>
              <mesh position={[0, 1.8, 0]} castShadow>
                <cylinderGeometry args={[0.15, 0.28, 3.6, 7]} />
                <meshStandardMaterial color="#59483a" roughness={0.9} />
              </mesh>
              <mesh position={[0, 4.3, 0]} scale={[1.25, 0.88, 1.18]} castShadow receiveShadow>
                <icosahedronGeometry args={[2.05, 1]} />
                <meshStandardMaterial color={cMain} roughness={0.84} />
              </mesh>
              <mesh position={[1.15, 3.85, 0.65]} scale={[0.95, 0.78, 0.95]} castShadow>
                <icosahedronGeometry args={[1.6, 1]} />
                <meshStandardMaterial color={cLight} roughness={0.82} />
              </mesh>
              <mesh position={[-1.05, 3.95, -0.55]} scale={[0.92, 0.75, 0.92]} castShadow>
                <icosahedronGeometry args={[1.5, 1]} />
                <meshStandardMaterial color={cMain} roughness={0.85} />
              </mesh>
            </group>
          );
        })}

        {/* Manicured Dark-Green Shrub Mounds */}
        {shrubs.map((sh, idx) => (
          <mesh key={`shrub-${idx}`} position={sh.pos} scale={sh.scale} receiveShadow>
            <icosahedronGeometry args={[0.75, 1]} />
            <meshStandardMaterial color={isNight ? '#173623' : '#2e6b35'} roughness={0.88} />
          </mesh>
        ))}
      </group>

      {/* ================= 1栋 1–8 单元高精度住宅塔楼集群 ================= */}
      {TOWER_UNITS.map((tower) => (
        <ResidentialTower
          key={tower.id}
          tower={tower}
          isNight={isNight}
          nightFactor={nightFactor}
          lampFactor={lampFactor}
          showLabels={showLabels}
          showPilotisTags={showPilotisTags}
          showColorMap={showColorMap}
          selection={unitSelection}
          onSelectUnit={onSelectUnit}
        />
      ))}
    </group>
  );
};
