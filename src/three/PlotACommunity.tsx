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
  getOfficeCurtainTextures,
  getPodiumLandscapeTexture,
  getWaterNormalTexture,
} from './proceduralTextures';
import { ResidentialTower, UnitSelection } from './ResidentialTower';

interface PlotACommunityProps {
  isNight: boolean;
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
  showLabels,
  showPilotisTags,
  showColorMap,
  unitSelection,
  selectedFacilityId,
  onSelectUnit,
  onSelectFacility,
}) => {
  const waterMatRef = useRef<THREE.MeshPhysicalMaterial>(null);

  const podiumStoneTex = useMemo(() => getPodiumLandscapeTexture(), []);
  const poolNormalTex = useMemo(() => {
    const t = getWaterNormalTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(1 / 6, 1 / 6);
    return t;
  }, []);

  const {
    podiumGeo,
    outerLawnGeo,
    centralLawnGeo,
    centralPoolGeo,
    centralPoolBorderGeo,
    eastPoolGeo,
    canopyGeo,
    gardenWalkwaysGeo,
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

    // Lush green perimeter & courtyard park base layer inset slightly inside podium
    const outerLawn = new THREE.Shape();
    const outerPts: [number, number][] = [
      [-154, -12],
      [-126, -48],
      [-65, -84],
      [8, -124],
      [66, -144],
      [130, -102],
      [96, -42],
      [108, 16],
      [42, 86],
      [-24, 96],
      [-115, 68],
      [-142, 18],
    ];
    outerLawn.moveTo(outerPts[0][0], -outerPts[0][1]);
    for (let i = 1; i < outerPts.length; i++) {
      const curr = outerPts[i];
      const next = outerPts[(i + 1) % outerPts.length];
      outerLawn.quadraticCurveTo(curr[0], -curr[1], (curr[0] + next[0]) / 2, -(curr[1] + next[1]) / 2);
    }
    outerLawn.closePath();
    const olGeo = new THREE.ShapeGeometry(outerLawn, 28);
    olGeo.rotateX(-Math.PI / 2);

    // Central undulating sunshine lawn mound
    const lawn = new THREE.Shape();
    const lawnPts: [number, number][] = [
      [-64, -26],
      [-26, -48],
      [18, -46],
      [46, -20],
      [38, 22],
      [12, 52],
      [-32, 56],
      [-66, 28],
      [-74, 0],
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

    // Winding turquoise reflection water stream / courtyard pools (CAD Page 1 & Image 01)
    const buildPoolShape = (expand = 0) => {
      const pool = new THREE.Shape();
      const poolPts: [number, number][] = [
        [-64 - expand, 10],
        [-52 - expand, -16 - expand],
        [-24, -22 - expand],
        [2, -26 - expand],
        [18 + expand, -14],
        [6 + expand, 12],
        [-18 + expand, 38 + expand],
        [-42, 56 + expand],
        [-66 - expand, 48 + expand],
        [-72 - expand, 30],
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

    const cpGeo = new THREE.ExtrudeGeometry(buildPoolShape(0), { depth: 0.34, bevelEnabled: false });
    cpGeo.rotateX(-Math.PI / 2);

    const cpBorderGeo = new THREE.ExtrudeGeometry(buildPoolShape(1.4), {
      depth: 0.24,
      bevelEnabled: true,
      bevelSize: 0.15,
      bevelThickness: 0.08,
    });
    cpBorderGeo.rotateX(-Math.PI / 2);

    // East entrance stepped cascade water plaza (between Units 3, 4, 5)
    const ep = new THREE.Shape();
    ep.moveTo(46, 56);
    ep.lineTo(78, 72);
    ep.lineTo(96, 52);
    ep.lineTo(68, 34);
    ep.closePath();
    const epGeo = new THREE.ExtrudeGeometry(ep, { depth: 0.36, bevelEnabled: false });
    epGeo.rotateX(-Math.PI / 2);

    // Central curved S-shaped bronze/timber lounge sky-canopy (Photo 04 & CAD Page 1!)
    const cShape = new THREE.Shape();
    cShape.absarc(0, 0, 21.5, -0.38, 2.38, false);
    cShape.absarc(0, 0, 14.5, 2.38, -0.38, true);
    cShape.closePath();
    const cGeo = new THREE.ExtrudeGeometry(cShape, {
      depth: 0.55,
      bevelEnabled: true,
      bevelSize: 0.22,
      bevelThickness: 0.16,
    });
    cGeo.rotateX(-Math.PI / 2);

    // Warm granite & sandstone radial garden pathways linking all 8 unit lobbies (`新增大堂`) to central ring
    const walkGeos: THREE.BufferGeometry[] = [];
    TOWER_UNITS.forEach((u) => {
      const dx = -10 - u.position[0];
      const dz = 4 - u.position[1];
      const len = Math.hypot(dx, dz);
      const ang = Math.atan2(dx, dz);
      const pg = new THREE.PlaneGeometry(4.2, len * 0.68);
      pg.rotateX(-Math.PI / 2);
      pg.rotateY(ang);
      pg.translate(
        u.position[0] + dx * 0.36,
        0,
        u.position[1] + dz * 0.36
      );
      walkGeos.push(pg);
    });

    return {
      podiumGeo: pGeo,
      outerLawnGeo: olGeo,
      centralLawnGeo: clGeo,
      centralPoolGeo: cpGeo,
      centralPoolBorderGeo: cpBorderGeo,
      eastPoolGeo: epGeo,
      canopyGeo: cGeo,
      gardenWalkwaysGeo: walkGeos,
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

  // Generate 195 multi-crown botanical canopy trees + 28 waterside King Palms + flowering shrub mounds!
  const { canopyTrees, palmTrees, shrubMounds } = useMemo(() => {
    const trees: { pos: [number, number, number]; scale: number; variant: number; rot: number }[] = [];
    const palms: { pos: [number, number, number]; scale: number; rot: number }[] = [];
    const shrubs: { pos: [number, number, number]; scale: [number, number, number] }[] = [];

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

    for (let attempt = 0; attempt < 1100 && trees.length < 195; attempt++) {
      const tx = -160 + rnd() * 298;
      const tz = -150 + rnd() * 266;
      if (!insideParcel(tx, tz)) continue;

      const nearTower = TOWER_UNITS.some(
        (u) => Math.hypot(tx - u.position[0], tz - u.position[1]) < 22.0
      );
      if (nearTower) continue;

      if (tx > 54 && tz > 26) continue; // Kindergarten
      if (tx < -25 && tz > 66) continue; // Metro Complex
      // Keep central open sunshine lawn clear for views
      if (Math.hypot(tx + 8, tz - 4) < 25) continue;

      const sc = 0.78 + rnd() * 0.68;
      trees.push({
        pos: [tx, PODIUM_ELEVATION, tz],
        scale: sc,
        variant: attempt % 3,
        rot: rnd() * Math.PI * 2,
      });

      if (attempt % 2 === 0 && shrubs.length < 130) {
        shrubs.push({
          pos: [tx + (rnd() - 0.5) * 3.5, PODIUM_ELEVATION + 0.35, tz + (rnd() - 0.5) * 3.5],
          scale: [1.5 + rnd() * 1.6, 0.55 + rnd() * 0.35, 1.4 + rnd() * 1.5],
        });
      }
    }

    // Iconic Shenzhen Subtropical King Palms lining the central water stream & South Entrance Lobby
    const palmCoords: [number, number][] = [
      [-60, 14],
      [-52, -4],
      [-38, -16],
      [-18, -21],
      [6, -18],
      [14, -4],
      [-12, 32],
      [-32, 48],
      [-54, 46],
      [10, 86],
      [26, 84],
      [12, 98],
      [32, 96],
      [56, -44],
      [72, -56],
      [84, -46],
    ];
    palmCoords.forEach(([px, pz], idx) => {
      palms.push({
        pos: [px, PODIUM_ELEVATION, pz],
        scale: 0.9 + (idx % 3) * 0.14,
        rot: idx * 1.1,
      });
    });

    return { canopyTrees: trees, palmTrees: palms, shrubMounds: shrubs };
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
      {/* ================= TOD 抬升石材园林盖板基座 (+5.2m Elevated Granite Podium Deck) ================= */}
      <mesh geometry={podiumGeo} receiveShadow castShadow>
        <meshStandardMaterial
          map={podiumStoneTex}
          color={isNight ? '#444b54' : '#e6dfd3'}
          roughness={0.74}
          metalness={0.06}
        />
      </mesh>

      {/* Podium Perimeter Architectural Glass & Champagne-Bronze Balustrade */}
      <lineLoop position={[0, PODIUM_ELEVATION + 0.95, 0]}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            count={PARCEL_POLYGON.length}
            array={new Float32Array(PARCEL_POLYGON.flatMap(([px, pz]) => [px, 0, pz]))}
            itemSize={3}
          />
        </bufferGeometry>
        <lineBasicMaterial color={isNight ? '#e0b36a' : '#8c8376'} />
      </lineLoop>

      {/* Perimeter Park Greenbelt Layer */}
      <mesh geometry={outerLawnGeo} position={[0, PODIUM_ELEVATION + 0.06, 0]} receiveShadow>
        <meshStandardMaterial color={isNight ? '#1b3b27' : '#4a8a43'} roughness={0.88} />
      </mesh>

      {/* ================= “复山应海”中央阳光草坪 & 法线波纹镜面水院 ================= */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('central-garden');
        }}
      >
        {/* Central Contoured Sunshine Lawn */}
        <mesh geometry={centralLawnGeo} position={[0, PODIUM_ELEVATION + 0.11, 0]} receiveShadow>
          <meshStandardMaterial
            color={isNight ? '#21472f' : '#5ea64f'}
            roughness={0.84}
            emissive={selectedFacilityId === 'central-garden' ? '#1f4f32' : '#000000'}
          />
        </mesh>

        {/* Stone Coping Rim around Winding Central Water Pool */}
        <mesh geometry={centralPoolBorderGeo} position={[-6, PODIUM_ELEVATION + 0.05, 4]} receiveShadow>
          <meshStandardMaterial
            color={isNight ? '#4d463c' : '#dfd7c8'}
            emissive={isNight ? '#387894' : '#000000'}
            emissiveIntensity={isNight ? 0.35 : 0}
            roughness={0.48}
          />
        </mesh>

        {/* Winding Turquoise Courtyard Reflection Water Stream with Rippling Normal Map! */}
        <mesh geometry={centralPoolGeo} position={[-6, PODIUM_ELEVATION + 0.1, 4]} receiveShadow>
          <meshPhysicalMaterial
            ref={waterMatRef}
            normalMap={poolNormalTex}
            normalScale={new THREE.Vector2(0.35, 0.35)}
            color={isNight ? '#135a75' : '#259db8'}
            emissive={isNight ? '#156482' : '#0a3340'}
            emissiveIntensity={isNight ? 1.05 : 0.22}
            roughness={0.07}
            metalness={0.18}
            clearcoat={1}
            clearcoatRoughness={0.06}
            envMapIntensity={1.6}
          />
        </mesh>

        {/* Stepping-Stone Water Bridge across Central Stream */}
        {[-5, -2.5, 0, 2.5, 5].map((sx, si) => (
          <mesh
            key={si}
            position={[-28 + sx * 1.1, PODIUM_ELEVATION + 0.46, 36 - sx * 0.6]}
            receiveShadow
            castShadow
          >
            <boxGeometry args={[1.6, 0.14, 1.1]} />
            <meshStandardMaterial color="#e6ded0" roughness={0.5} />
          </mesh>
        ))}

        {/* East Entrance Stepped Waterfall & Reflection Plaza (Units 3, 4, 5) */}
        <mesh geometry={eastPoolGeo} position={[0, PODIUM_ELEVATION + 0.12, 0]} receiveShadow>
          <meshPhysicalMaterial
            normalMap={poolNormalTex}
            normalScale={new THREE.Vector2(0.3, 0.3)}
            color={isNight ? '#135a75' : '#259db8'}
            emissive={isNight ? '#166887' : '#000000'}
            emissiveIntensity={isNight ? 1.05 : 0}
            roughness={0.08}
            metalness={0.2}
            clearcoat={1}
            envMapIntensity={1.5}
          />
        </mesh>

        {/* Central Curved Skywalk / Outdoor Lounge Pavilion (Photo 04 & CAD Page 1!) */}
        <group position={[4, PODIUM_ELEVATION, 2]} rotation={[0, 0.45, 0]}>
          {/* Teak Timber Deck Platform under Pavilion */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2, 0.16, 4]} receiveShadow>
            <ringGeometry args={[13.2, 22.2, 36, 1, -0.35, 2.75]} />
            <meshStandardMaterial color={isNight ? '#4a3727' : '#a87d56'} roughness={0.68} />
          </mesh>
          <mesh geometry={canopyGeo} position={[0, 4.35, 0]} castShadow receiveShadow>
            <meshStandardMaterial
              color="#262b32"
              roughness={0.34}
              metalness={0.62}
            />
          </mesh>
          {/* Champagne Fascia Edge + Warm Recessed Cove Light Strip under Curved Canopy (Photo 04!) */}
          <mesh position={[6, 4.22, 12]}>
            <cylinderGeometry args={[12.8, 12.8, 0.14, 28, 1, false, 0, Math.PI * 0.85]} />
            <meshStandardMaterial
              color="#ffe8bf"
              emissive="#ffbd59"
              emissiveIntensity={isNight ? 2.8 : 0.8}
            />
          </mesh>
          {[
            [-14, 8],
            [-6, 16],
            [6, 17],
            [15, 9],
            [16, -2],
          ].map(([cx, cz], ci) => (
            <mesh key={ci} position={[cx, 2.18, cz]} castShadow>
              <cylinderGeometry args={[0.22, 0.26, 4.35, 12]} />
              <meshStandardMaterial color="#232830" metalness={0.65} roughness={0.3} />
            </mesh>
          ))}
        </group>

        {/* 650m Jogging Ring Path (Terracotta/Warm Stone Track) & Radial Lobby Walkways */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[-10, PODIUM_ELEVATION + 0.15, 4]}
          receiveShadow
        >
          <ringGeometry args={[35.5, 39.8, 64]} />
          <meshStandardMaterial color={isNight ? '#4a3d33' : '#c9b49b'} roughness={0.72} />
        </mesh>

        {gardenWalkwaysGeo.map((wg, wi) => (
          <mesh key={wi} geometry={wg} position={[0, PODIUM_ELEVATION + 0.13, 0]} receiveShadow>
            <meshStandardMaterial color={isNight ? '#47423a' : '#d6cec0'} roughness={0.68} />
          </mesh>
        ))}

        {/* Waterside Teak Viewing Deck & Outdoor Kids Play Plaza */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[-26, PODIUM_ELEVATION + 0.18, 22]}
          receiveShadow
        >
          <circleGeometry args={[10.2, 32]} />
          <meshStandardMaterial color={isNight ? '#4d3a29' : '#b88a5c'} roughness={0.68} />
        </mesh>

        {/* North Secondary Circular Drop-Off & Escalator Lobby Courtyard (between Units 5 & 6 from CAD Page 1!) */}
        <group position={[3, PODIUM_ELEVATION, -58]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.16, 0]} receiveShadow>
            <ringGeometry args={[5.5, 10.5, 32]} />
            <meshStandardMaterial color={isNight ? '#4a453e' : '#ded6c8'} roughness={0.62} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.18, 0]}>
            <circleGeometry args={[5.4, 28]} />
            <meshStandardMaterial color="#4e9447" roughness={0.85} />
          </mesh>
        </group>

        {/* South Ceremonial Axis Promenade */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0.14]}
          position={[18, PODIUM_ELEVATION + 0.14, 72]}
          receiveShadow
        >
          <planeGeometry args={[16, 52]} />
          <meshStandardMaterial color={isNight ? '#433e37' : '#d9d0c1'} roughness={0.62} />
        </mesh>
      </group>

      {/* ================= 南主入口双公共提升大堂 (Photo 04 Sweeping Dark-Bronze Canopy + CAD 公共提升大堂 1&2!) ================= */}
      <group
        position={[24, 0, 104]}
        rotation={[0, 0.13, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('main-lobby');
        }}
      >
        {/* Multi-Step Granite Forecourt & Feature Water Wall at Street Level (0m) */}
        <mesh position={[0, 0.3, 7]} receiveShadow>
          <boxGeometry args={[36, 0.6, 13]} />
          <meshStandardMaterial color={isNight ? '#3d3831' : '#e2dacc'} roughness={0.55} />
        </mesh>

        {/* Double-Height Ultra-Clear Warm-Lit Glass Escalator/Elevator Hall */}
        <mesh position={[0, 4.6, -2]} castShadow receiveShadow>
          <boxGeometry args={[24, 9.2, 11.5]} />
          <meshPhysicalMaterial
            color={isNight ? '#ffd48f' : '#9eb8cc'}
            emissive="#ffbe5c"
            emissiveIntensity={isNight ? 1.65 : 0.28}
            roughness={0.08}
            metalness={0.2}
            transparent
            opacity={0.84}
            clearcoat={1}
          />
        </mesh>

        {/* Sweeping Curved Dark-Bronze Aluminum Entrance Canopy Overhang (Photo 04!) */}
        <mesh position={[0, 9.35, 0.6]} castShadow>
          <cylinderGeometry args={[16.8, 17.6, 0.68, 36, 1, false, -Math.PI * 0.5, Math.PI]} />
          <meshStandardMaterial
            color="#22272e"
            metalness={0.68}
            roughness={0.28}
            emissive={selectedFacilityId === 'main-lobby' ? '#5e4726' : '#000000'}
          />
        </mesh>
        {/* Warm Recessed Linear Cove Light under Lobby Canopy */}
        <mesh position={[0, 8.95, 3.4]}>
          <boxGeometry args={[20, 0.12, 3.8]} />
          <meshStandardMaterial
            color="#fff0d4"
            emissive="#ffc263"
            emissiveIntensity={isNight ? 3.1 : 0.75}
          />
        </mesh>
      </group>

      {/* ================= 物业服务用房 (North between Units 5 & 6) & 消防控制室 (West) ================= */}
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

      {/* ================= 地铁综合楼 (SW Corner: 11F 3D Extruded Aluminum Grid Curtain-Wall Office Tower!) ================= */}
      <group
        position={[-60, 0, 94]}
        rotation={[0, 0.16, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('metro-complex');
        }}
      >
        {/* Podium Base & Sunken/Rooftop Green Courtyard */}
        <mesh position={[0, 4.2, 0]} castShadow receiveShadow>
          <boxGeometry args={[56, 8.4, 34]} />
          <meshStandardMaterial color={isNight ? '#2b323b' : '#cfd5dc'} roughness={0.62} />
        </mesh>
        <mesh position={[0, 8.55, 0]} receiveShadow>
          <boxGeometry args={[50, 0.3, 28]} />
          <meshStandardMaterial color={isNight ? '#21452d' : '#589e4b'} roughness={0.85} />
        </mesh>

        {/* 11-Story Reflective Curtain-Wall Office Tower (Photo 03 Bottom-Left!) */}
        <group position={[8, 25.5, -3]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[32, 35, 20]} />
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
              emissiveIntensity={isNight ? 0.95 : 0.3}
              roughness={0.14}
              metalness={0.62}
              envMapIntensity={1.45}
            />
          </mesh>

          {/* 3D Protruding Architectural Silver-Grey Vertical Curtain-Wall Mullion Fins! */}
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
          {/* Rooftop Parapet Crown & Mechanical Louver Box */}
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
          <Html position={[8, 48, -3]} center distanceFactor={300} zIndexRange={[10, 0]}>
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

      {/* ================= A地块配建幼儿园 (SE Corner: 1栋9单元 3层现代木纹退台绿顶幼儿园!) ================= */}
      <group
        position={[92, PODIUM_ELEVATION, 58]}
        rotation={[0, 0.24, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('kindergarten');
        }}
      >
        {/* Outdoor Eco-Turf Yard + Colorful EPDM Kids Track & Play Pods */}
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
        {/* Play Dome & Sandpit */}
        <mesh position={[8, 0.9, 12]} castShadow>
          <sphereGeometry args={[2.4, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#f0bc56" roughness={0.5} />
        </mesh>

        {/* U-Shaped 3-Story Stepped Courtyard Building with Ribbon Windows & Wood Fins */}
        <mesh position={[0, 5.4, -10]} castShadow receiveShadow>
          <boxGeometry args={[52, 10.8, 13.4]} />
          <meshStandardMaterial
            color={isNight ? '#4a4339' : '#efe6d5'}
            roughness={0.58}
            emissive={selectedFacilityId === 'kindergarten' ? '#4d3a1f' : isNight ? '#2e2418' : '#000000'}
          />
        </mesh>
        {/* Ribbon Classroom Glass Strips on Kindergarten */}
        {[2.4, 5.8, 9.0].map((ky, ki) => (
          <mesh key={ki} position={[0, ky, -3.22]}>
            <boxGeometry args={[46, 1.85, 0.18]} />
            <meshPhysicalMaterial
              color={isNight ? '#ffd996' : '#52738c'}
              emissive={isNight ? '#ffbe61' : '#000000'}
              emissiveIntensity={isNight ? 0.85 : 0}
              roughness={0.12}
              metalness={0.25}
            />
          </mesh>
        ))}
        {/* Horizontal Warm Timber Sunshade Cornices */}
        {[3.6, 7.2, 10.7].map((cy, ci) => (
          <mesh key={ci} position={[0, cy, -3.0]} castShadow>
            <boxGeometry args={[53.2, 0.36, 1.2]} />
            <meshStandardMaterial color="#b57d4a" roughness={0.55} />
          </mesh>
        ))}

        <mesh position={[20, 4.2, 3]} castShadow receiveShadow>
          <boxGeometry args={[12.4, 8.4, 24]} />
          <meshStandardMaterial color={isNight ? '#4a4339' : '#e8dac5'} roughness={0.6} />
        </mesh>
        {/* Rooftop Ecological Gardens */}
        <mesh position={[0, 11.0, -10]}>
          <boxGeometry args={[48, 0.4, 10.5]} />
          <meshStandardMaterial color={isNight ? '#22472e' : '#5ba34c'} roughness={0.86} />
        </mesh>
        <mesh position={[20, 8.6, 3]}>
          <boxGeometry args={[9.8, 0.4, 21]} />
          <meshStandardMaterial color={isNight ? '#22472e' : '#5ba34c'} roughness={0.86} />
        </mesh>

        {showLabels && (
          <Html position={[0, 16.5, -4]} center distanceFactor={300} zIndexRange={[10, 0]}>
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

      {/* ================= 多冠层亚热带植物群落（乔木 + 大王椰棕榈 + 灌木花境 + 夜景暖光庭院灯） ================= */}
      <group name="botanical-courtyard-vegetation">
        {/* Multi-Crown Subtropical Banyan / Camphor Canopy Trees */}
        {canopyTrees.map((tr, idx) => {
          const cMain = isNight
            ? '#1b3d28'
            : tr.variant === 0
            ? '#38783f'
            : tr.variant === 1
            ? '#498c4b'
            : '#2d6837';
          const cLight = isNight ? '#234a31' : '#5ca356';
          return (
            <group key={idx} position={tr.pos} scale={tr.scale} rotation={[0, tr.rot, 0]}>
              {/* Tapered Trunk + Branch Forks */}
              <mesh position={[0, 1.8, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.3, 3.6, 7]} />
                <meshStandardMaterial color="#574435" roughness={0.9} />
              </mesh>
              {/* 3 Overlapping Organic Foliage Clusters instead of a single lollipop ball! */}
              <mesh position={[0, 4.3, 0]} scale={[1.25, 0.88, 1.18]} castShadow receiveShadow>
                <icosahedronGeometry args={[2.1, 1]} />
                <meshStandardMaterial color={cMain} roughness={0.84} />
              </mesh>
              <mesh position={[1.15, 3.85, 0.65]} scale={[0.95, 0.78, 0.95]} castShadow>
                <icosahedronGeometry args={[1.65, 1]} />
                <meshStandardMaterial color={cLight} roughness={0.82} />
              </mesh>
              <mesh position={[-1.05, 3.95, -0.55]} scale={[0.92, 0.75, 0.92]} castShadow>
                <icosahedronGeometry args={[1.55, 1]} />
                <meshStandardMaterial color={cMain} roughness={0.85} />
              </mesh>

              {/* Warm Landscape Bollard Light every 8th tree */}
              {isNight && idx % 8 === 0 && (
                <mesh position={[1.2, 0.52, 0.9]}>
                  <cylinderGeometry args={[0.12, 0.14, 0.95, 8]} />
                  <meshStandardMaterial
                    color="#ffe4b5"
                    emissive="#ffbe5e"
                    emissiveIntensity={2.6}
                  />
                </mesh>
              )}
            </group>
          );
        })}

        {/* Waterside & Entrance Subtropical King Palms (`大王椰`) */}
        {palmTrees.map((pl, idx) => (
          <group key={`palm-${idx}`} position={pl.pos} scale={pl.scale} rotation={[0, pl.rot, 0]}>
            <mesh position={[0, 3.4, 0]} castShadow>
              <cylinderGeometry args={[0.15, 0.28, 6.8, 8]} />
              <meshStandardMaterial color="#8c7d6b" roughness={0.85} />
            </mesh>
            {[0, 1, 2, 3, 4, 5].map((fi) => (
              <mesh
                key={fi}
                position={[
                  Math.cos((fi * Math.PI) / 3) * 1.45,
                  6.65,
                  Math.sin((fi * Math.PI) / 3) * 1.45,
                ]}
                rotation={[
                  Math.sin((fi * Math.PI) / 3) * 0.42,
                  (fi * Math.PI) / 3,
                  -Math.cos((fi * Math.PI) / 3) * 0.42,
                ]}
                castShadow
              >
                <boxGeometry args={[2.8, 0.12, 0.62]} />
                <meshStandardMaterial color={isNight ? '#214d2e' : '#4a9445'} roughness={0.76} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Manicured Dark-Green Shrub Mounds */}
        {shrubMounds.map((sh, idx) => (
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
