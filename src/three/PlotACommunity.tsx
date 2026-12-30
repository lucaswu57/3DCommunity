import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import {
  PARCEL_POLYGON,
  PODIUM_ELEVATION,
  TOWER_UNITS,
} from '../data/communityData';
import { getOfficeCurtainTextures } from './proceduralTextures';
import { ResidentialTower, UnitSelection } from './ResidentialTower';

interface PlotACommunityProps {
  isNight: boolean;
  showLabels: boolean;
  showColorMap: boolean;
  unitSelection: UnitSelection | null;
  selectedFacilityId: string | null;
  onSelectUnit: (sel: UnitSelection) => void;
  onSelectFacility: (id: string) => void;
}

export const PlotACommunity: React.FC<PlotACommunityProps> = ({
  isNight,
  showLabels,
  showColorMap,
  unitSelection,
  selectedFacilityId,
  onSelectUnit,
  onSelectFacility,
}) => {
  const waterMatRef = useRef<THREE.MeshPhysicalMaterial>(null);

  // Extrude the exact 32-vertex A-plot TOD elevated podium (+5.2m)
  // Note: shape in XY extruded along Z, then rotated -PI/2 around X -> shape (x, y_shape) maps to world (x, -y_shape), so pass (x, -z)!
  const { podiumGeo, lawnShapeGeo, centralPoolGeo, eastPoolGeo, canopyGeo } = useMemo(() => {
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
      bevelSegments: 2,
    });
    pGeo.rotateX(-Math.PI / 2);

    // Central organic green lawn shape inside the courtyard ring of Units 1..8
    const lawn = new THREE.Shape();
    const lawnPts: [number, number][] = [
      [-65, -28],
      [-28, -50],
      [18, -48],
      [48, -22],
      [38, 22],
      [12, 54],
      [-32, 58],
      [-68, 30],
      [-76, 0],
    ];
    lawn.moveTo(lawnPts[0][0], -lawnPts[0][1]);
    for (let i = 1; i < lawnPts.length; i++) {
      const curr = lawnPts[i];
      const next = lawnPts[(i + 1) % lawnPts.length];
      const mx = (curr[0] + next[0]) / 2;
      const mz = (curr[1] + next[1]) / 2;
      lawn.quadraticCurveTo(curr[0], -curr[1], mx, -mz);
    }
    lawn.closePath();
    const lGeo = new THREE.ShapeGeometry(lawn, 24);
    lGeo.rotateX(-Math.PI / 2);

    // Winding turquoise reflection water stream / courtyard pools (exact match to Image 01!)
    const pool = new THREE.Shape();
    const poolPts: [number, number][] = [
      [-64, 10],
      [-52, -16],
      [-24, -22],
      [2, -26],
      [18, -14],
      [6, 12],
      [-18, 38],
      [-42, 56],
      [-66, 48],
      [-72, 30],
    ];
    pool.moveTo(poolPts[0][0], -poolPts[0][1]);
    for (let i = 1; i < poolPts.length; i++) {
      const curr = poolPts[i];
      const next = poolPts[(i + 1) % poolPts.length];
      pool.quadraticCurveTo(curr[0], -curr[1], (curr[0] + next[0]) / 2, -(curr[1] + next[1]) / 2);
    }
    pool.closePath();
    const cpGeo = new THREE.ExtrudeGeometry(pool, { depth: 0.28, bevelEnabled: false });
    cpGeo.rotateX(-Math.PI / 2);

    // East entrance stepped water plaza between Unit 5, Unit 4, and Unit 3 (Image 01!)
    const ep = new THREE.Shape();
    ep.moveTo(46, 56);
    ep.lineTo(78, 72);
    ep.lineTo(96, 52);
    ep.lineTo(68, 34);
    ep.closePath();
    const epGeo = new THREE.ExtrudeGeometry(ep, { depth: 0.3, bevelEnabled: false });
    epGeo.rotateX(-Math.PI / 2);

    // Central curved S-shaped wooden/dark-bronze sky-canopy pavilion (提升大堂/中心会客廊架 in Image 01 & Photo 04!)
    const cShape = new THREE.Shape();
    cShape.absarc(0, 0, 21, -0.35, 2.35, false);
    cShape.absarc(0, 0, 14.5, 2.35, -0.35, true);
    cShape.closePath();
    const cGeo = new THREE.ExtrudeGeometry(cShape, {
      depth: 0.55,
      bevelEnabled: true,
      bevelSize: 0.2,
      bevelThickness: 0.15,
    });
    cGeo.rotateX(-Math.PI / 2);

    return {
      podiumGeo: pGeo,
      lawnShapeGeo: lGeo,
      centralPoolGeo: cpGeo,
      eastPoolGeo: epGeo,
      canopyGeo: cGeo,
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

  // Generate 210 lush courtyard & perimeter trees avoiding tower footprints
  const gardenTrees = useMemo(() => {
    const items: { pos: [number, number, number]; scale: number; variant: number }[] = [];
    let seed = 7717;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Point-in-polygon check for PARCEL_POLYGON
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

    for (let attempt = 0; attempt < 950 && items.length < 215; attempt++) {
      const tx = -160 + rnd() * 298;
      const tz = -150 + rnd() * 266;
      if (!insideParcel(tx, tz)) continue;

      // Avoid 8 residential tower footprints
      const nearTower = TOWER_UNITS.some(
        (u) => Math.hypot(tx - u.position[0], tz - u.position[1]) < 21.5
      );
      if (nearTower) continue;

      // Avoid Kindergarten (SE corner) & Metro Complex (SW corner)
      if (tx > 55 && tz > 28) continue;
      if (tx < -26 && tz > 68) continue;

      const sc = 0.75 + rnd() * 0.75;
      items.push({
        pos: [tx, PODIUM_ELEVATION, tz],
        scale: sc,
        variant: attempt % 3,
      });
    }
    return items;
  }, []);

  useFrame(({ clock }) => {
    if (waterMatRef.current) {
      const t = clock.getElapsedTime();
      waterMatRef.current.clearcoatRoughness = 0.08 + Math.sin(t * 1.6) * 0.03;
    }
  });

  return (
    <group name="shentie-xifu-plot-a">
      {/* ================= TOD 抬升园林盖板基座 (+5.2m Elevated Podium Deck) ================= */}
      <mesh geometry={podiumGeo} receiveShadow castShadow>
        <meshStandardMaterial
          color={isNight ? '#27303b' : '#d8d2c7'}
          roughness={0.82}
          metalness={0.05}
        />
      </mesh>

      {/* Podium Perimeter Stone & Landscaping Coping */}
      <lineLoop position={[0, PODIUM_ELEVATION + 0.55, 0]}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={PARCEL_POLYGON.length}
            array={
              new Float32Array(
                PARCEL_POLYGON.flatMap(([px, pz]) => [px, 0, pz])
              )
            }
            itemSize={3}
          />
        </bufferGeometry>
        <lineBasicMaterial color={isNight ? '#c79e5c' : '#8a8275'} />
      </lineLoop>

      {/* ================= “复山应海”中央阳光草坪 & 蜿蜒云境水院 ================= */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('central-garden');
        }}
      >
        {/* Central Manicured Green Lawn */}
        <mesh geometry={lawnShapeGeo} position={[0, PODIUM_ELEVATION + 0.12, 0]} receiveShadow>
          <meshStandardMaterial
            color={isNight ? '#1d402b' : '#5ca34e'}
            roughness={0.86}
            emissive={selectedFacilityId === 'central-garden' ? '#1f4f32' : '#000000'}
          />
        </mesh>

        {/* Winding Turquoise Courtyard Water Stream & Reflection Pool */}
        <mesh geometry={centralPoolGeo} position={[-6, PODIUM_ELEVATION + 0.08, 4]} receiveShadow>
          <meshPhysicalMaterial
            ref={waterMatRef}
            color={isNight ? '#124c63' : '#32a8c2'}
            emissive={isNight ? '#0e3e54' : '#0a2e38'}
            emissiveIntensity={isNight ? 0.85 : 0.18}
            roughness={0.12}
            metalness={0.22}
            clearcoat={0.95}
            clearcoatRoughness={0.08}
          />
        </mesh>

        {/* East Entrance Stepped Water Plaza (between Units 3, 4, 5) */}
        <mesh geometry={eastPoolGeo} position={[0, PODIUM_ELEVATION + 0.1, 0]} receiveShadow>
          <meshPhysicalMaterial
            color={isNight ? '#124c63' : '#2fa2bd'}
            emissive={isNight ? '#11475e' : '#000000'}
            emissiveIntensity={isNight ? 0.85 : 0}
            roughness={0.14}
            metalness={0.25}
            clearcoat={0.9}
          />
        </mesh>

        {/* Central Curved Skywalk / Lounge Canopy Pavilion (Photo 04 & Image 01 Brown Curved Canopy!) */}
        <group position={[4, PODIUM_ELEVATION, 2]} rotation={[0, 0.45, 0]}>
          <mesh geometry={canopyGeo} position={[0, 4.3, 0]} castShadow receiveShadow>
            <meshStandardMaterial
              color={isNight ? '#3b3028' : '#7b583e'}
              roughness={0.46}
              metalness={0.35}
            />
          </mesh>
          {/* Warm Recessed Ceiling Cove under Curved Canopy (Photo 04!) */}
          <mesh position={[6, 4.18, 12]}>
            <cylinderGeometry args={[12.5, 12.5, 0.12, 24, 1, false, 0, Math.PI * 0.8]} />
            <meshBasicMaterial color={isNight ? '#ffca7a' : '#ffe9c4'} />
          </mesh>
          {/* Slender Bronze Support Columns */}
          {[
            [-14, 8],
            [-6, 16],
            [6, 17],
            [15, 9],
            [16, -2],
          ].map(([cx, cz], ci) => (
            <mesh key={ci} position={[cx, 2.15, cz]} castShadow>
              <cylinderGeometry args={[0.24, 0.28, 4.3, 10]} />
              <meshStandardMaterial color="#2a2f36" metalness={0.6} roughness={0.35} />
            </mesh>
          ))}
        </group>

        {/* Circular Jogging Ring Path, Warm Stone Courtyard Plaza & Children's Play Island */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[-10, PODIUM_ELEVATION + 0.15, 4]}
          receiveShadow
        >
          <ringGeometry args={[36, 39.6, 48]} />
          <meshStandardMaterial color={isNight ? '#443c33' : '#c6b6a2'} roughness={0.76} />
        </mesh>
        {/* Warm Timber Viewing Deck & Play Island beside Water Stream */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[-26, PODIUM_ELEVATION + 0.18, 22]}
          receiveShadow
        >
          <circleGeometry args={[9.5, 28]} />
          <meshStandardMaterial color={isNight ? '#4a3828' : '#b88b5e'} roughness={0.72} />
        </mesh>
        {/* South Entrance Axis Ceremonial Stone Promenade */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0.14]}
          position={[18, PODIUM_ELEVATION + 0.14, 72]}
          receiveShadow
        >
          <planeGeometry args={[16, 52]} />
          <meshStandardMaterial color={isNight ? '#3d3933' : '#cbc2b4'} roughness={0.7} />
        </mesh>
      </group>

      {/* ================= 南主入口提升大堂 (Photo 04 Sweeping Dark-Bronze Curved Canopy & Glass Lobby!) ================= */}
      <group
        position={[24, 0, 104]}
        rotation={[0, 0.13, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('main-lobby');
        }}
      >
        {/* Ceremonial Stone Steps & Drop-off Forecourt at Street Level (0m) */}
        <mesh position={[0, 0.3, 7]} receiveShadow>
          <boxGeometry args={[32, 0.6, 12]} />
          <meshStandardMaterial color={isNight ? '#38342e' : '#dfd7c8'} roughness={0.65} />
        </mesh>

        {/* Double-Height Ultra-Clear Warm-Lit Glass Escalator/Elevator Hall (0m -> +8.8m) */}
        <mesh position={[0, 4.6, -2]} castShadow receiveShadow>
          <boxGeometry args={[22, 9.2, 11]} />
          <meshPhysicalMaterial
            color={isNight ? '#ffd089' : '#96aebf'}
            emissive={isNight ? '#ffb957' : '#ffdfad'}
            emissiveIntensity={isNight ? 1.35 : 0.25}
            roughness={0.14}
            metalness={0.22}
            transparent
            opacity={0.86}
          />
        </mesh>

        {/* Sweeping Curved Dark-Bronze Aluminum Entrance Canopy Overhang (exact tribute to Photo 04!) */}
        <mesh position={[0, 9.3, 0.5]} castShadow>
          <cylinderGeometry args={[15.5, 16.2, 0.72, 32, 1, false, -Math.PI * 0.5, Math.PI]} />
          <meshStandardMaterial
            color="#262b31"
            metalness={0.65}
            roughness={0.32}
            emissive={selectedFacilityId === 'main-lobby' ? '#5e4726' : '#000000'}
          />
        </mesh>
        {/* Warm Recessed Linear Cove Light under Lobby Canopy */}
        <mesh position={[0, 8.88, 3.2]}>
          <boxGeometry args={[18, 0.12, 3.6]} />
          <meshBasicMaterial color={isNight ? '#ffd285' : '#fff2d9'} />
        </mesh>
      </group>

      {/* ================= 物业服务用房 (North between Units 5 & 6) & 消防控制室 (West) ================= */}
      <group name="service-rooms">
        {/* 物业服务用房 (1-2F Podium Wing linking North of Unit 6 & Unit 5 as labeled in Image 01!) */}
        <mesh position={[2, PODIUM_ELEVATION + 3.2, -66]} rotation={[0, 0.38, 0]} castShadow receiveShadow>
          <boxGeometry args={[26, 6.4, 10]} />
          <meshStandardMaterial
            color={isNight ? '#3d352d' : '#c89b6e'}
            roughness={0.65}
            emissive={isNight ? '#2b2015' : '#000000'}
          />
        </mesh>
        {/* 消防控制室 (SW-West corner near Yingpan St as labeled in Image 01) */}
        <mesh position={[-112, PODIUM_ELEVATION + 2.2, 92]} rotation={[0, 0.25, 0]} castShadow>
          <boxGeometry args={[12, 4.4, 8]} />
          <meshStandardMaterial color={isNight ? '#343b44' : '#dcd6cc'} roughness={0.7} />
        </mesh>
      </group>

      {/* ================= 地铁综合楼 (SW Corner: 11F Dark Grid Office Tower + Green-Roof Courtyard) ================= */}
      <group
        position={[-60, 0, 94]}
        rotation={[0, 0.16, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('metro-complex');
        }}
      >
        {/* Podium Base & Green-Roof Courtyard */}
        <mesh position={[0, 4.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[56, 8.4, 34]} />
          <meshStandardMaterial color={isNight ? '#2b323b' : '#cfd5dc'} roughness={0.7} />
        </mesh>
        <mesh position={[0, 8.55, 0]} receiveShadow>
          <boxGeometry args={[50, 0.3, 28]} />
          <meshStandardMaterial color={isNight ? '#21452d' : '#5da14e'} roughness={0.86} />
        </mesh>

        {/* 11-Story Dark Metallic Grid Curtain-Wall Tower (exact match to Night Photo 03 bottom-left!) */}
        <mesh position={[8, 25, -3]} castShadow receiveShadow>
          <boxGeometry args={[32, 34, 20]} />
          <meshStandardMaterial
            map={officeTex.map}
            emissiveMap={isNight ? officeTex.emissiveMap : null}
            emissive={
              selectedFacilityId === 'metro-complex'
                ? new THREE.Color('#4d6b8a')
                : isNight
                ? new THREE.Color('#ffffff')
                : new THREE.Color('#000000')
            }
            emissiveIntensity={isNight ? 0.85 : 0.3}
            roughness={0.28}
            metalness={0.52}
          />
        </mesh>

        {showLabels && (
          <Html position={[8, 46, -3]} center distanceFactor={300} zIndexRange={[10, 0]}>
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

      {/* ================= A地块配建幼儿园 (SE Corner: 1栋9单元 3层退台绿顶幼儿园) ================= */}
      <group
        position={[92, PODIUM_ELEVATION, 58]}
        rotation={[0, 0.24, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('kindergarten');
        }}
      >
        {/* Outdoor Activity Turf & Safe Play Apron */}
        <mesh position={[0, 0.14, 4]} receiveShadow>
          <boxGeometry args={[62, 0.28, 44]} />
          <meshStandardMaterial color={isNight ? '#254a32' : '#74b559'} roughness={0.84} />
        </mesh>
        {/* Kids Colorful Mini Running Loop */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-6, 0.32, 8]}>
          <ringGeometry args={[9, 12.2, 32]} />
          <meshStandardMaterial color="#de864b" roughness={0.72} />
        </mesh>

        {/* U-Shaped 3-Story Courtyard Kindergarten Building with Planted Green Roofs */}
        <mesh position={[0, 5.4, -10]} castShadow receiveShadow>
          <boxGeometry args={[52, 10.8, 13]} />
          <meshStandardMaterial
            color={isNight ? '#4a4339' : '#ebe1cf'}
            roughness={0.65}
            emissive={selectedFacilityId === 'kindergarten' ? '#4d3a1f' : isNight ? '#2e2418' : '#000000'}
          />
        </mesh>
        <mesh position={[20, 4.2, 3]} castShadow receiveShadow>
          <boxGeometry args={[12, 8.4, 24]} />
          <meshStandardMaterial color={isNight ? '#4a4339' : '#e6d8c3'} roughness={0.65} />
        </mesh>
        {/* Rooftop Ecological Gardens */}
        <mesh position={[0, 11.0, -10]}>
          <boxGeometry args={[48, 0.4, 10.5]} />
          <meshStandardMaterial color={isNight ? '#22472e' : '#5ea64f'} roughness={0.86} />
        </mesh>
        <mesh position={[20, 8.6, 3]}>
          <boxGeometry args={[9.6, 0.4, 21]} />
          <meshStandardMaterial color={isNight ? '#22472e' : '#5ea64f'} roughness={0.86} />
        </mesh>

        {showLabels && (
          <Html position={[0, 16, -4]} center distanceFactor={300} zIndexRange={[10, 0]}>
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

      {/* ================= 社区园林多层次乔木与夜间草坪灯 ================= */}
      <group name="courtyard-trees">
        {gardenTrees.map((tr, idx) => (
          <group key={idx} position={tr.pos} scale={tr.scale}>
            <mesh position={[0, 1.9, 0]} castShadow>
              <cylinderGeometry args={[0.2, 0.32, 3.8, 6]} />
              <meshStandardMaterial color="#594535" roughness={0.9} />
            </mesh>
            <mesh position={[0, 4.6, 0]} castShadow receiveShadow>
              <dodecahedronGeometry args={[2.65, 1]} />
              <meshStandardMaterial
                color={
                  isNight
                    ? '#1b3d28'
                    : tr.variant === 0
                    ? '#3c7d44'
                    : tr.variant === 1
                    ? '#4b8f4e'
                    : '#2f6b3a'
                }
                roughness={0.84}
              />
            </mesh>
            {/* Every 9th tree gets a warm low-glare landscape bollard light at night */}
            {isNight && idx % 9 === 0 && (
              <mesh position={[1.1, 0.55, 0.8]}>
                <cylinderGeometry args={[0.14, 0.16, 0.9, 8]} />
                <meshBasicMaterial color="#ffca78" />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* ================= 1栋 1–8 单元住宅塔楼集群 ================= */}
      {TOWER_UNITS.map((tower) => (
        <ResidentialTower
          key={tower.id}
          tower={tower}
          isNight={isNight}
          showLabels={showLabels}
          showColorMap={showColorMap}
          selection={unitSelection}
          onSelectUnit={onSelectUnit}
        />
      ))}
    </group>
  );
};
