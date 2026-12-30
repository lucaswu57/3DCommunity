import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import {
  ApartmentCode,
  PODIUM_ELEVATION,
  TowerUnitSpec,
} from '../data/communityData';
import { getTowerFacadeTextures } from './proceduralTextures';

export interface UnitSelection {
  unitId: string;
  floor: number; // 1 = 架空层, 2..totalFloors = 住宅层
  apartmentCode: ApartmentCode;
}

interface ResidentialTowerProps {
  tower: TowerUnitSpec;
  isNight: boolean;
  showLabels: boolean;
  showPilotisTags: boolean;
  showColorMap: boolean;
  selection: UnitSelection | null;
  onSelectUnit: (sel: UnitSelection) => void;
}

const APT_CODES: ApartmentCode[] = ['01', '02', '03', '04', '05', '06', '07', '08'];

const WING_BLOCKS: Record<
  ApartmentCode,
  {
    pos: [number, number];
    size: [number, number];
    balconyOffset: [number, number];
    balconySize: [number, number];
  }
> = {
  '01': { pos: [-10.0, -8.8], size: [9.4, 8.2], balconyOffset: [-10.0, -13.15], balconySize: [5.2, 0.7] },
  '02': { pos: [-11.4, -0.8], size: [8.8, 7.8], balconyOffset: [-16.05, -0.8], balconySize: [0.7, 4.6] },
  '03': { pos: [-11.0, 7.6], size: [8.8, 8.8], balconyOffset: [-11.2, 12.28], balconySize: [5.4, 0.72] },
  '04': { pos: [-4.5, 9.0], size: [6.4, 8.4], balconyOffset: [-4.5, 13.48], balconySize: [4.4, 0.72] },
  '05': { pos: [4.5, 9.0], size: [6.4, 8.4], balconyOffset: [4.5, 13.48], balconySize: [4.4, 0.72] },
  '06': { pos: [11.0, 7.6], size: [8.8, 8.8], balconyOffset: [11.2, 12.28], balconySize: [5.4, 0.72] },
  '07': { pos: [11.4, -0.8], size: [8.8, 7.8], balconyOffset: [16.05, -0.8], balconySize: [0.7, 4.6] },
  '08': { pos: [10.0, -8.8], size: [9.4, 8.2], balconyOffset: [10.0, -13.15], balconySize: [5.2, 0.7] },
};

export const ResidentialTower: React.FC<ResidentialTowerProps> = ({
  tower,
  isNight,
  showLabels,
  showPilotisTags,
  showColorMap,
  selection,
  onSelectUnit,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const slabInstRef = useRef<THREE.InstancedMesh>(null);
  const glassRailInstRef = useRef<THREE.InstancedMesh>(null);
  const balconyDeckInstRef = useRef<THREE.InstancedMesh>(null);

  const [hovered, setHovered] = useState<{ floor: number; apt: ApartmentCode } | null>(null);

  const residentialFloors = tower.totalFloors - 1;
  const bodyHeight = residentialFloors * tower.floorHeight;
  const bodyCenterY = tower.pilotisHeight + bodyHeight / 2;
  const roofBaseY = tower.pilotisHeight + bodyHeight;

  const { facadeMap, emissiveMap, roughnessMap, bumpMap } = useMemo(() => {
    const base = getTowerFacadeTextures();
    const m = base.map.clone();
    m.needsUpdate = true;
    m.repeat.set(1, residentialFloors / 8);

    const em = base.emissiveMap.clone();
    em.needsUpdate = true;
    em.repeat.set(1, residentialFloors / 8);
    em.offset.set((tower.unitNumber * 0.25) % 1, (tower.unitNumber * 0.13) % 1);

    const rm = base.roughnessMap.clone();
    rm.needsUpdate = true;
    rm.repeat.set(1, residentialFloors / 8);

    const bm = base.bumpMap.clone();
    bm.needsUpdate = true;
    bm.repeat.set(1, residentialFloors / 8);

    return { facadeMap: m, emissiveMap: em, roughnessMap: rm, bumpMap: bm };
  }, [residentialFloors, tower.unitNumber]);

  // Populate 3D floor-by-floor protruding slab cornices & cantilevered glass balconies via InstancedMesh!
  const { slabMatrices, glassRailMatrices, deckMatrices } = useMemo(() => {
    const slabs: THREE.Matrix4[] = [];
    const rails: THREE.Matrix4[] = [];
    const decks: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (let f = 0; f < residentialFloors; f++) {
      const floorBaseY = tower.pilotisHeight + f * tower.floorHeight;

      // Protruding 3D horizontal slab cornice for West Wing & East Wing on EVERY floor
      for (const side of [-1, 1]) {
        dummy.position.set(side * 10.2, floorBaseY + 0.12, -0.3);
        dummy.scale.set(11.1, 0.24, 26.2);
        dummy.updateMatrix();
        slabs.push(dummy.matrix.clone());
      }

      // 8 Real 3D Cantilevered Balconies (slab deck + reflective glass balustrade) on EVERY floor!
      for (const code of APT_CODES) {
        const blk = WING_BLOCKS[code];
        // Concrete balcony deck
        dummy.position.set(blk.balconyOffset[0], floorBaseY + 0.14, blk.balconyOffset[1]);
        dummy.scale.set(blk.balconySize[0] + 0.16, 0.24, blk.balconySize[1] + 0.16);
        dummy.updateMatrix();
        decks.push(dummy.matrix.clone());

        // Laminated Low-E Glass Balcony Railing (1.15m high)
        dummy.position.set(blk.balconyOffset[0], floorBaseY + 0.82, blk.balconyOffset[1]);
        dummy.scale.set(blk.balconySize[0], 1.12, blk.balconySize[1]);
        dummy.updateMatrix();
        rails.push(dummy.matrix.clone());
      }
    }
    return { slabMatrices: slabs, glassRailMatrices: rails, deckMatrices: decks };
  }, [residentialFloors, tower.pilotisHeight, tower.floorHeight]);

  useLayoutEffect(() => {
    if (slabInstRef.current) {
      slabMatrices.forEach((m, i) => slabInstRef.current!.setMatrixAt(i, m));
      slabInstRef.current.instanceMatrix.needsUpdate = true;
    }
    if (balconyDeckInstRef.current) {
      deckMatrices.forEach((m, i) => balconyDeckInstRef.current!.setMatrixAt(i, m));
      balconyDeckInstRef.current.instanceMatrix.needsUpdate = true;
    }
    if (glassRailInstRef.current) {
      glassRailMatrices.forEach((m, i) => glassRailInstRef.current!.setMatrixAt(i, m));
      glassRailInstRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [slabMatrices, deckMatrices, glassRailMatrices]);

  const resolveHit = (e: ThreeEvent<MouseEvent>): { floor: number; apt: ApartmentCode } | null => {
    if (!groupRef.current) return null;
    const localPt = groupRef.current.worldToLocal(e.point.clone());
    let floor = 1;
    if (localPt.y > tower.pilotisHeight) {
      floor = Math.min(
        tower.totalFloors,
        Math.max(2, Math.floor((localPt.y - tower.pilotisHeight) / tower.floorHeight) + 2)
      );
    }

    let bestApt: ApartmentCode = '04';
    let bestDist = Infinity;
    for (const code of APT_CODES) {
      const [bx, bz] = WING_BLOCKS[code].pos;
      const d = (localPt.x - bx) ** 2 + (localPt.z - bz) ** 2;
      if (d < bestDist) {
        bestDist = d;
        bestApt = code;
      }
    }
    return { floor, apt: bestApt };
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const hit = resolveHit(e);
    if (hit) {
      onSelectUnit({
        unitId: tower.id,
        floor: hit.floor,
        apartmentCode: hit.apt,
      });
    }
  };

  const handlePointerMove = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const hit = resolveHit(e);
    if (hit && (!hovered || hovered.floor !== hit.floor || hovered.apt !== hit.apt)) {
      setHovered(hit);
    }
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    setHovered(null);
    document.body.style.cursor = 'auto';
  };

  const isTowerSelected = selection?.unitId === tower.id;
  const isPilotisFocused = showPilotisTags;
  const activeHighlight = isTowerSelected
    ? { floor: selection!.floor, apt: selection!.apartmentCode, isSelected: true }
    : hovered
    ? { floor: hovered.floor, apt: hovered.apt, isSelected: false }
    : null;

  // Vertical corner LED contour strips (with HDR emissive intensity > 2.5 for Mipmap Bloom!)
  const ledStripCorners: [number, number][] = useMemo(
    () => [
      [-15.32, 11.92],
      [-6.62, 11.92],
      [-1.32, 13.15],
      [1.32, 13.15],
      [6.62, 11.92],
      [15.32, 11.92],
      [-14.62, -12.82],
      [14.62, -12.82],
    ],
    []
  );

  // Position of protruding CAD 新增大堂 entrance vestibule per unit's CAD blueprint
  const lobbyTransform = useMemo(() => {
    if (tower.lobbySide === 'north') {
      return { pos: [0, 0, -10.8] as [number, number, number], rot: Math.PI };
    }
    if (tower.lobbySide === 'east') {
      return { pos: [11.6, 0, 0] as [number, number, number], rot: Math.PI / 2 };
    }
    return { pos: [0, 0, 11.4] as [number, number, number], rot: 0 };
  }, [tower.lobbySide]);

  return (
    <group
      ref={groupRef}
      position={[tower.position[0], PODIUM_ELEVATION, tower.position[1]]}
      rotation={[0, tower.rotationY, 0]}
    >
      {/* ================= 1F 首层架空层 (真实还原最新 CAD 平面图功能室 + 新增大堂!) ================= */}
      <group
        onClick={handleClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
      >
        {/* Two-Tier Granite & Terrazzo Pilotis Plinth with Barrier-Free Ramp */}
        <mesh position={[0, 0.16, 0]} receiveShadow>
          <boxGeometry args={[32.6, 0.32, 27.6]} />
          <meshStandardMaterial color={isNight ? '#34302a' : '#cfc5b5'} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0.34, 0]} receiveShadow>
          <boxGeometry args={[30.8, 0.1, 25.8]} />
          <meshStandardMaterial color={isNight ? '#443d34' : '#e0d6c7'} roughness={0.42} />
        </mesh>

        {/* Central Elevator & Stairwell Core Lobby in Warm Honed Stone */}
        <mesh position={[0, tower.pilotisHeight / 2, -0.4]} castShadow receiveShadow>
          <boxGeometry args={[8.8, tower.pilotisHeight - 0.15, 7.6]} />
          <meshStandardMaterial
            color={isNight ? '#594b3a' : '#d8cbb8'}
            emissive={isNight ? '#ffba5c' : '#ffe3b3'}
            emissiveIntensity={isNight ? 0.35 : 0.08}
            roughness={0.4}
          />
        </mesh>

        {/* Actual 1F Functional Pan-Clubhouse Rooms from Latest CAD PDF (会客厅 / 健身 / 四点半学堂 / 台球 / 乒乓 / 插花 / 儿童游乐) */}
        {tower.pilotisZones.map((zone) => (
          <group key={zone.id} position={[zone.localPos[0], 0.4, zone.localPos[1]]}>
            {/* Colored Interior Flooring Zone (Wood / EPDM / Terrazzo) */}
            <mesh position={[0, 0.05, 0]} receiveShadow>
              <boxGeometry args={[zone.size[0] - 0.3, 0.1, zone.size[1] - 0.3]} />
              <meshStandardMaterial color={zone.color} roughness={0.58} />
            </mesh>

            {/* Warm Glowing Recessed Ceiling Light Cove inside Functional Room */}
            <mesh position={[0, tower.pilotisHeight - 0.56, 0]}>
              <boxGeometry args={[zone.size[0] * 0.68, 0.08, zone.size[1] * 0.68]} />
              <meshStandardMaterial
                color="#fff3db"
                emissive="#ffca78"
                emissiveIntensity={isNight ? 2.1 : 0.55}
              />
            </mesh>

            {/* Miniature 3D Interior Furnishings inside Transparent Glass Pan-Clubhouse! */}
            {zone.zoneType === 'billiards' && (
              /* Green Billiard Table in Unit 3 */
              <mesh position={[0, 0.82, 0]} castShadow>
                <boxGeometry args={[1.6, 0.78, 2.9]} />
                <meshStandardMaterial color="#1f7a4c" roughness={0.5} />
              </mesh>
            )}
            {zone.zoneType === 'pingpong' && (
              /* Dual Blue Ping-Pong Tables in Unit 7 */
              <>
                <mesh position={[-2.4, 0.78, 0]} castShadow>
                  <boxGeometry args={[1.55, 0.76, 2.74]} />
                  <meshStandardMaterial color="#235c9e" roughness={0.45} />
                </mesh>
                <mesh position={[2.4, 0.78, 0]} castShadow>
                  <boxGeometry args={[1.55, 0.76, 2.74]} />
                  <meshStandardMaterial color="#235c9e" roughness={0.45} />
                </mesh>
              </>
            )}
            {zone.zoneType === 'lounge' && (
              /* Lounge Sofa Circle & Warm Wood Tea Tables (including upgraded former 棋牌室!) */
              <>
                <mesh position={[-1.4, 0.45, -1.2]} castShadow>
                  <cylinderGeometry args={[0.9, 0.9, 0.65, 16]} />
                  <meshStandardMaterial color="#dfd5c5" roughness={0.7} />
                </mesh>
                <mesh position={[1.4, 0.45, 1.2]} castShadow>
                  <boxGeometry args={[2.2, 0.62, 1.8]} />
                  <meshStandardMaterial color="#8c6849" roughness={0.65} />
                </mesh>
              </>
            )}
            {zone.zoneType === 'kids' && (
              /* Colorful Kids Bubble Pool & Climbing Pod */
              <>
                <mesh position={[-1.4, 0.42, 0.8]}>
                  <cylinderGeometry args={[1.35, 1.45, 0.52, 20]} />
                  <meshStandardMaterial color="#58b5d6" roughness={0.4} />
                </mesh>
                <mesh position={[1.5, 0.55, -1.0]}>
                  <boxGeometry args={[1.8, 0.8, 1.8]} />
                  <meshStandardMaterial color="#f0a84b" roughness={0.5} />
                </mesh>
              </>
            )}
            {(zone.zoneType === 'fitness' || zone.zoneType === 'floral' || zone.zoneType === 'school430') && (
              <mesh position={[0, 0.52, 0]} castShadow>
                <boxGeometry args={[zone.size[0] * 0.45, 0.68, zone.size[1] * 0.35]} />
                <meshStandardMaterial color="#52463b" roughness={0.6} />
              </mesh>
            )}

            {/* Floor-to-Ceiling Ultra-Clear Pan-Clubhouse Glass Enclosure (Skip on open corridors) */}
            {zone.zoneType !== 'open' && (
              <mesh position={[0, (tower.pilotisHeight - 0.5) / 2, 0]}>
                <boxGeometry args={[zone.size[0] - 0.15, tower.pilotisHeight - 0.6, zone.size[1] - 0.15]} />
                <meshPhysicalMaterial
                  color={isNight ? '#ffe3b5' : '#b8d1e3'}
                  emissive={isNight ? new THREE.Color(zone.color) : new THREE.Color('#000000')}
                  emissiveIntensity={isNight ? 0.25 : 0}
                  roughness={0.08}
                  metalness={0.12}
                  transparent
                  opacity={isNight ? 0.34 : 0.28}
                  clearcoat={1}
                />
              </mesh>
            )}

            {/* 3D Floating Pilotis Zone Pill (fixed screen-space size so close-ups never bloat!) */}
            {isPilotisFocused && (
              <Html position={[0, 2.9, 0]} center zIndexRange={[10, 0]}>
                <div
                  className={`pilotis-3d-chip ${zone.upgradedFromChess ? 'pilotis-3d-chip-upgraded' : ''}`}
                >
                  <span
                    className="pilotis-3d-dot"
                    style={{ backgroundColor: zone.color }}
                  />
                  <span>{zone.name}</span>
                </div>
              </Html>
            )}
          </group>
        ))}

        {/* Architectural Dark-Bronze & Champagne Fluted Pilotis Columns */}
        {[
          [-13.8, -10.8],
          [-13.8, 0],
          [-13.8, 10.8],
          [-5.6, 11.4],
          [5.6, 11.4],
          [13.8, 10.8],
          [13.8, 0],
          [13.8, -10.8],
          [-6.2, -10.8],
          [6.2, -10.8],
        ].map(([px, pz], idx) => (
          <group key={idx} position={[px, tower.pilotisHeight / 2, pz]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1.28, tower.pilotisHeight, 1.28]} />
              <meshStandardMaterial color="#272d35" roughness={0.36} metalness={0.55} />
            </mesh>
            {/* Champagne Vertical Trim Reveal on Column */}
            <mesh>
              <boxGeometry args={[1.34, tower.pilotisHeight - 0.3, 0.24]} />
              <meshStandardMaterial color="#cbbba2" roughness={0.4} metalness={0.45} />
            </mesh>
          </group>
        ))}

        {/* Protruding Grand Unit Entrance Vestibule (`新增大堂` from CAD Pages 2-9!) */}
        <group position={lobbyTransform.pos} rotation={[0, lobbyTransform.rot, 0]}>
          {/* Cantilevered Dark-Bronze Entrance Canopy with Champagne Fascia */}
          <mesh position={[0, tower.pilotisHeight - 0.42, 1.8]} castShadow>
            <boxGeometry args={[9.6, 0.48, 5.2]} />
            <meshStandardMaterial color="#232930" metalness={0.62} roughness={0.28} />
          </mesh>
          <mesh position={[0, tower.pilotisHeight - 0.42, 4.42]}>
            <boxGeometry args={[9.7, 0.16, 0.12]} />
            <meshStandardMaterial
              color="#e3c38d"
              emissive={isNight ? '#ffba59' : '#000000'}
              emissiveIntensity={isNight ? 2.2 : 0}
              metalness={0.7}
              roughness={0.25}
            />
          </mesh>
          {/* Glowing Lobby Vestibule Glass Box */}
          <mesh position={[0, (tower.pilotisHeight - 0.6) / 2 + 0.3, 0.8]} castShadow>
            <boxGeometry args={[6.8, tower.pilotisHeight - 0.8, 3.2]} />
            <meshPhysicalMaterial
              color={isNight ? '#ffd99e' : '#a8c2d6'}
              emissive="#ffc266"
              emissiveIntensity={isNight ? 1.45 : 0.22}
              roughness={0.1}
              metalness={0.15}
              transparent
              opacity={0.78}
            />
          </mesh>
        </group>

        {/* 1F -> 2F Transition Podium Cornice Belt */}
        <mesh position={[0, tower.pilotisHeight + 0.15, 0]} castShadow receiveShadow>
          <boxGeometry args={[32.2, 0.42, 26.8]} />
          <meshStandardMaterial color={isNight ? '#474139' : '#dfd6c7'} roughness={0.5} />
        </mesh>
      </group>

      {/* ================= 2F..Top 高精度立体蝶式住宅主体 (真实悬挑玻璃阳台 + 层间挑板 + 阶梯剪力墙!) ================= */}
      <group
        onClick={handleClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
      >
        {/* Central Elevator & Stairwell Core Spine */}
        <mesh position={[0, bodyCenterY + 1.6, -0.4]} castShadow receiveShadow>
          <boxGeometry args={[9.2, bodyHeight + 3.2, 7.6]} />
          <meshStandardMaterial color={isNight ? '#443f39' : '#d8cfc2'} roughness={0.68} />
        </mesh>
        {/* Open Corridor Skybridges visible in the H-canyon between West & East wings */}
        {Array.from({ length: Math.floor(residentialFloors / 2) }).map((_, bi) => (
          <mesh
            key={bi}
            position={[0, tower.pilotisHeight + (bi * 2 + 1) * tower.floorHeight, 4.8]}
          >
            <boxGeometry args={[3.4, 0.28, 1.4]} />
            <meshStandardMaterial color="#363d47" metalness={0.4} roughness={0.5} />
          </mesh>
        ))}

        {/* 8 Distinct Apartment Wing Volumes with PBR Albedo + Roughness + Bump + Night Emissive */}
        {APT_CODES.map((code) => {
          const blk = WING_BLOCKS[code];
          const aptSpec = tower.apartments[code];
          return (
            <group key={code} position={[blk.pos[0], bodyCenterY, blk.pos[1]]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[blk.size[0], bodyHeight, blk.size[1]]} />
                <meshStandardMaterial
                  map={facadeMap}
                  roughnessMap={roughnessMap}
                  bumpMap={bumpMap}
                  bumpScale={0.08}
                  emissiveMap={isNight ? emissiveMap : null}
                  emissive={isNight ? new THREE.Color('#ffffff') : new THREE.Color('#000000')}
                  emissiveIntensity={isNight ? 0.82 : 0}
                  color={showColorMap ? aptSpec.colorTag : '#f5efe6'}
                  metalness={0.18}
                  envMapIntensity={isNight ? 0.65 : 1.15}
                />
              </mesh>

              {/* Signature Stepped Champagne-Stone Shear-Wall Fins (Photo 04 Right Tower!) */}
              <mesh
                position={[
                  blk.pos[0] < 0 ? -blk.size[0] / 2 - 0.16 : blk.size[0] / 2 + 0.16,
                  0,
                  0,
                ]}
                castShadow
              >
                <boxGeometry args={[0.38, bodyHeight, 1.65]} />
                <meshStandardMaterial color={isNight ? '#4f4840' : '#e8e0d3'} roughness={0.58} />
              </mesh>
            </group>
          );
        })}

        {/* Instanced 3D Protruding Horizontal Slab Cornices on EVERY Floor */}
        <instancedMesh
          ref={slabInstRef}
          args={[undefined, undefined, slabMatrices.length]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={isNight ? '#4c453d' : '#eae2d6'} roughness={0.56} />
        </instancedMesh>

        {/* Instanced 3D Cantilevered Balcony Concrete Decks on EVERY Floor */}
        <instancedMesh
          ref={balconyDeckInstRef}
          args={[undefined, undefined, deckMatrices.length]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={isNight ? '#3d3832' : '#ded6c9'} roughness={0.6} />
        </instancedMesh>

        {/* Instanced 3D Reflective Low-E Laminated Glass Balcony Balustrades on EVERY Floor */}
        <instancedMesh
          ref={glassRailInstRef}
          args={[undefined, undefined, glassRailMatrices.length]}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshPhysicalMaterial
            color={isNight ? '#4a6882' : '#9cc2db'}
            roughness={0.09}
            metalness={0.18}
            transparent
            opacity={0.52}
            envMapIntensity={1.4}
            clearcoat={1}
          />
        </instancedMesh>
      </group>

      {/* ================= 镂空双层高低塔冠 & HDR 发光竖向格栅 + 暖金轮廓灯带 (Photo 03!) ================= */}
      <group position={[0, roofBaseY, 0]}>
        {/* Main Roof Parapet & Mechanical Deck */}
        <mesh position={[0, 0.75, 0]} castShadow>
          <boxGeometry args={[30.4, 1.5, 24.4]} />
          <meshStandardMaterial color={isNight ? '#3a3631' : '#dfd7c9'} roughness={0.6} />
        </mesh>

        {/* Central Higher Core Crown + Hollow Sky-Frame Pergola + HDR Glowing Vertical Fin Grille */}
        <mesh position={[0, 3.3, -0.4]} castShadow>
          <boxGeometry args={[10.4, 4.8, 8.2]} />
          <meshStandardMaterial color={isNight ? '#464039' : '#e5ddd1'} roughness={0.58} />
        </mesh>
        {/* Hollow Architectural Crown Frame Pillars & Top Beam */}
        {[-5.0, 5.0].map((px, pi) =>
          [-3.9, 3.9].map((pz, pzi) => (
            <mesh key={`${pi}-${pzi}`} position={[px, 6.2, -0.4 + pz]} castShadow>
              <boxGeometry args={[0.55, 1.6, 0.55]} />
              <meshStandardMaterial color={isNight ? '#524b42' : '#ebe3d6'} roughness={0.5} />
            </mesh>
          ))
        )}
        <mesh position={[0, 7.05, -0.4]}>
          <boxGeometry args={[10.9, 0.44, 8.7]} />
          <meshStandardMaterial
            color="#ffe4bd"
            emissive={isNight ? '#ffb142' : '#000000'}
            emissiveIntensity={isNight ? 2.15 : 0}
          />
        </mesh>
        {/* Vertical Illuminated Fin Grilles inside Central Crown (Photo 03!) */}
        {[-3.4, -1.7, 0, 1.7, 3.4].map((fx, fi) => (
          <React.Fragment key={fi}>
            <mesh position={[fx, 6.15, 3.65]}>
              <boxGeometry args={[0.26, 1.45, 0.28]} />
              <meshStandardMaterial
                color="#f0dcc0"
                emissive={isNight ? '#ffba4d' : '#000000'}
                emissiveIntensity={isNight ? 2.0 : 0}
              />
            </mesh>
            <mesh position={[fx, 6.15, -4.45]}>
              <boxGeometry args={[0.26, 1.45, 0.28]} />
              <meshStandardMaterial
                color="#f0dcc0"
                emissive={isNight ? '#ffba4d' : '#000000'}
                emissiveIntensity={isNight ? 2.0 : 0}
              />
            </mesh>
          </React.Fragment>
        ))}

        {/* West & East Wing Crowns + Hollow Frames + Glowing Vertical Fin Grilles */}
        {[-10.6, 10.6].map((wx, wi) => (
          <group key={wi} position={[wx, 2.3, 1.8]}>
            <mesh castShadow>
              <boxGeometry args={[9.4, 3.2, 15.8]} />
              <meshStandardMaterial color={isNight ? '#3e3933' : '#e0d8cb'} roughness={0.6} />
            </mesh>
            <mesh position={[0, 2.55, 0]}>
              <boxGeometry args={[9.8, 0.38, 16.2]} />
              <meshStandardMaterial
                color="#ffe4bd"
                emissive={isNight ? '#ffb142' : '#000000'}
                emissiveIntensity={isNight ? 2.05 : 0}
              />
            </mesh>
            {[-3.0, -1.5, 0, 1.5, 3.0].map((lx, li) => (
              <React.Fragment key={li}>
                <mesh position={[lx, 1.85, 7.95]}>
                  <boxGeometry args={[0.22, 1.15, 0.24]} />
                  <meshStandardMaterial
                    color="#f0dcc0"
                    emissive={isNight ? '#ffba4d' : '#000000'}
                    emissiveIntensity={isNight ? 1.95 : 0}
                  />
                </mesh>
                <mesh position={[lx, 1.85, -7.95]}>
                  <boxGeometry args={[0.22, 1.15, 0.24]} />
                  <meshStandardMaterial
                    color="#f0dcc0"
                    emissive={isNight ? '#ffba4d' : '#000000'}
                    emissiveIntensity={isNight ? 1.95 : 0}
                  />
                </mesh>
              </React.Fragment>
            ))}
          </group>
        ))}

        {/* Subtle Aviation Obstruction Red Beacon on 35F Towers at Night */}
        {isNight && tower.totalFloors >= 35 && (
          <mesh position={[0, 7.65, -0.4]}>
            <sphereGeometry args={[0.24, 10, 10]} />
            <meshBasicMaterial color="#ff4238" />
          </mesh>
        )}
      </group>

      {/* Full-Height Warm-Gold Vertical LED Architectural Strips (Crisp HDR Bloom!) */}
      {ledStripCorners.map(([lx, lz], idx) => (
        <mesh key={idx} position={[lx, bodyCenterY + 2.1, lz]}>
          <boxGeometry args={[0.22, bodyHeight + 4.4, 0.22]} />
          <meshStandardMaterial
            color={isNight ? '#ffe3b3' : '#d8ccb9'}
            emissive={isNight ? '#ffab38' : '#000000'}
            emissiveIntensity={isNight ? 2.25 : 0}
            roughness={0.3}
          />
        </mesh>
      ))}

      {/* ================= 3D 选中 / 悬停具体楼层与户号高亮框 ================= */}
      {activeHighlight && (
        <group>
          {activeHighlight.floor === 1 ? (
            <mesh position={[0, tower.pilotisHeight / 2, 0.2]}>
              <boxGeometry args={[32.8, tower.pilotisHeight + 0.35, 27.6]} />
              <meshStandardMaterial
                color={activeHighlight.isSelected ? '#f5c773' : '#6fdcbf'}
                emissive={activeHighlight.isSelected ? '#ffb84d' : '#40c9a7'}
                emissiveIntensity={1.4}
                transparent
                opacity={activeHighlight.isSelected ? 0.32 : 0.18}
              />
            </mesh>
          ) : (
            (() => {
              const blk = WING_BLOCKS[activeHighlight.apt];
              const fy =
                tower.pilotisHeight + (activeHighlight.floor - 1.5) * tower.floorHeight;
              return (
                <group position={[blk.pos[0], fy, blk.pos[1]]}>
                  <mesh>
                    <boxGeometry
                      args={[blk.size[0] + 0.85, tower.floorHeight + 0.35, blk.size[1] + 0.85]}
                    />
                    <meshStandardMaterial
                      color={activeHighlight.isSelected ? '#ffd07a' : '#6ee2c3'}
                      emissive={activeHighlight.isSelected ? '#ffb647' : '#3ec9a7'}
                      emissiveIntensity={2.1}
                      transparent
                      opacity={activeHighlight.isSelected ? 0.56 : 0.34}
                    />
                  </mesh>
                </group>
              );
            })()
          )}
        </group>
      )}

      {/* ================= 楼栋顶部悬浮标识胶囊 ================= */}
      {showLabels && (
        <Html
          position={[0, roofBaseY + 12.2, 0]}
          center
          distanceFactor={280}
          zIndexRange={[10, 0]}
        >
          <button
            type="button"
            className={`tower-badge ${isTowerSelected ? 'tower-badge-active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onSelectUnit({
                unitId: tower.id,
                floor: Math.min(22, tower.totalFloors),
                apartmentCode: '03',
              });
            }}
          >
            <span className="tower-badge-name">{tower.name}</span>
            <span className="tower-badge-floors">{tower.totalFloors}层</span>
          </button>
        </Html>
      )}
    </group>
  );
};
