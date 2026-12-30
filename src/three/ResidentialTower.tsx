import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { ThreeEvent } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import {
  ApartmentCode,
  PODIUM_ELEVATION,
  TowerUnitSpec,
} from '../data/communityData';
import { getTowerFacadeTextures, getXifuLedSignTexture } from './proceduralTextures';

export interface UnitSelection {
  unitId: string;
  floor: number;
  apartmentCode: ApartmentCode;
}

interface ResidentialTowerProps {
  tower: TowerUnitSpec;
  isNight: boolean;
  nightFactor: number;
  lampFactor: number;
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
  '01': { pos: [-10.0, -8.85], size: [9.3, 8.05], balconyOffset: [-10.0, -13.15], balconySize: [5.2, 0.7] },
  '02': { pos: [-11.4, -0.8], size: [8.7, 7.75], balconyOffset: [-16.05, -0.8], balconySize: [0.7, 4.6] },
  '03': { pos: [-11.3, 7.6], size: [8.2, 8.75], balconyOffset: [-11.2, 12.28], balconySize: [5.4, 0.72] },
  '04': { pos: [-4.2, 9.0], size: [5.8, 8.35], balconyOffset: [-4.5, 13.48], balconySize: [4.4, 0.72] },
  '05': { pos: [4.2, 9.0], size: [5.8, 8.35], balconyOffset: [4.5, 13.48], balconySize: [4.4, 0.72] },
  '06': { pos: [11.3, 7.6], size: [8.2, 8.75], balconyOffset: [11.2, 12.28], balconySize: [5.4, 0.72] },
  '07': { pos: [11.4, -0.8], size: [8.7, 7.75], balconyOffset: [16.05, -0.8], balconySize: [0.7, 4.6] },
  '08': { pos: [10.0, -8.85], size: [9.3, 8.05], balconyOffset: [10.0, -13.15], balconySize: [5.2, 0.7] },
};

// Shared rounded-rectangle bullnose cornice geometry matching Photos 04, 14, 15!
let cachedRoundedWingCorniceGeo: THREE.ExtrudeGeometry | null = null;
function getRoundedWingCorniceGeo(): THREE.ExtrudeGeometry {
  if (cachedRoundedWingCorniceGeo) return cachedRoundedWingCorniceGeo;
  const w = 11.45;
  const d = 26.6;
  const r = 0.85; // Signature smooth rounded corner radius from Photo 14!
  const hw = w / 2;
  const hd = d / 2;

  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r);
  s.quadraticCurveTo(hw, hd, hw - r, hd);
  s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r);
  s.lineTo(-hw, -hd + r);
  s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.09,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  cachedRoundedWingCorniceGeo = geo;
  return geo;
}

export const ResidentialTower: React.FC<ResidentialTowerProps> = ({
  tower,
  isNight,
  nightFactor,
  lampFactor,
  showLabels,
  showPilotisTags,
  showColorMap,
  selection,
  onSelectUnit,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const slabInstRef = useRef<THREE.InstancedMesh>(null);
  const steppedCorniceInstRef = useRef<THREE.InstancedMesh>(null);
  const glassRailInstRef = useRef<THREE.InstancedMesh>(null);
  const balconyDeckInstRef = useRef<THREE.InstancedMesh>(null);

  const [hovered, setHovered] = useState<{ floor: number; apt: ApartmentCode } | null>(null);

  const residentialFloors = tower.totalFloors - 1;
  const bodyHeight = residentialFloors * tower.floorHeight;
  const bodyCenterY = tower.pilotisHeight + bodyHeight / 2;
  const roofBaseY = tower.pilotisHeight + bodyHeight;

  const roundedCorniceGeo = useMemo(() => getRoundedWingCorniceGeo(), []);
  const xifuLedTex = useMemo(() => getXifuLedSignTexture(), []);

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

  const { slabMatrices, steppedCorniceMatrices, glassRailMatrices, deckMatrices } = useMemo(() => {
    const slabs: THREE.Matrix4[] = [];
    const steppedCornices: THREE.Matrix4[] = [];
    const rails: THREE.Matrix4[] = [];
    const decks: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (let f = 0; f < residentialFloors; f++) {
      const floorBaseY = tower.pilotisHeight + f * tower.floorHeight;

      // Every-3-floor rounded-corner champagne-bronze bullnose cornice (Photos 04, 14, 15!)
      if (f % 3 === 0) {
        for (const side of [-1, 1]) {
          dummy.position.set(side * 10.2, floorBaseY + 0.02, -0.3);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          steppedCornices.push(dummy.matrix.clone());
        }
      } else {
        for (const side of [-1, 1]) {
          dummy.position.set(side * 10.2, floorBaseY + 0.12, -0.3);
          dummy.scale.set(11.05, 0.2, 26.0);
          dummy.updateMatrix();
          slabs.push(dummy.matrix.clone());
        }
      }

      for (const code of APT_CODES) {
        const blk = WING_BLOCKS[code];
        dummy.position.set(blk.balconyOffset[0], floorBaseY + 0.14, blk.balconyOffset[1]);
        dummy.scale.set(blk.balconySize[0] + 0.16, 0.22, blk.balconySize[1] + 0.16);
        dummy.updateMatrix();
        decks.push(dummy.matrix.clone());

        dummy.position.set(blk.balconyOffset[0], floorBaseY + 0.82, blk.balconyOffset[1]);
        dummy.scale.set(blk.balconySize[0], 1.12, blk.balconySize[1]);
        dummy.updateMatrix();
        rails.push(dummy.matrix.clone());
      }
    }
    return {
      slabMatrices: slabs,
      steppedCorniceMatrices: steppedCornices,
      glassRailMatrices: rails,
      deckMatrices: decks,
    };
  }, [residentialFloors, tower.pilotisHeight, tower.floorHeight]);

  useLayoutEffect(() => {
    if (slabInstRef.current) {
      slabMatrices.forEach((m, i) => slabInstRef.current!.setMatrixAt(i, m));
      slabInstRef.current.instanceMatrix.needsUpdate = true;
    }
    if (steppedCorniceInstRef.current) {
      steppedCorniceMatrices.forEach((m, i) => steppedCorniceInstRef.current!.setMatrixAt(i, m));
      steppedCorniceInstRef.current.instanceMatrix.needsUpdate = true;
    }
    if (balconyDeckInstRef.current) {
      deckMatrices.forEach((m, i) => balconyDeckInstRef.current!.setMatrixAt(i, m));
      balconyDeckInstRef.current.instanceMatrix.needsUpdate = true;
    }
    if (glassRailInstRef.current) {
      glassRailMatrices.forEach((m, i) => glassRailInstRef.current!.setMatrixAt(i, m));
      glassRailInstRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [slabMatrices, steppedCorniceMatrices, deckMatrices, glassRailMatrices]);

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
    if (e.delta > 5) return;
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

  const hasLamp = lampFactor > 0.01;
  // Smooth continuous stone & glass shading tint so zero abrupt dark pop occurs at sunset!
  const stoneColor = useMemo(
    () => '#' + new THREE.Color('#dfd5c6').lerp(new THREE.Color('#52483e'), nightFactor).getHexString(),
    [nightFactor]
  );
  const slabColor = useMemo(
    () => '#' + new THREE.Color('#ded4c6').lerp(new THREE.Color('#4c453d'), nightFactor).getHexString(),
    [nightFactor]
  );
  const corniceColor = useMemo(
    () => '#' + new THREE.Color('#9c8b7a').lerp(new THREE.Color('#5c5044'), nightFactor).getHexString(),
    [nightFactor]
  );
  const crownGlassColor = useMemo(
    () => '#' + new THREE.Color('#5c87ab').lerp(new THREE.Color('#243a4f'), nightFactor).getHexString(),
    [nightFactor]
  );
  const isTowerSelected = selection?.unitId === tower.id;
  const isPilotisFocused = showPilotisTags;
  const activeHighlight = isTowerSelected
    ? { floor: selection!.floor, apt: selection!.apartmentCode, isSelected: true }
    : hovered
    ? { floor: hovered.floor, apt: hovered.apt, isSelected: false }
    : null;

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
      {/* ================= 1F 首层架空层 (圆弧米白石材柱墩 + 斜切香槟铜雨棚 + 最新泛会所功能区!) ================= */}
      <group
        onClick={handleClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
      >
        <mesh position={[0, 0.16, 0]} receiveShadow>
          <boxGeometry args={[32.6, 0.32, 27.6]} />
          <meshStandardMaterial color={stoneColor} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.34, 0]} receiveShadow>
          <boxGeometry args={[30.8, 0.1, 25.8]} />
          <meshStandardMaterial color={stoneColor} roughness={0.4} />
        </mesh>

        {/* Central Elevator & Stairwell Core Lobby */}
        <mesh position={[0, tower.pilotisHeight / 2, -0.4]} castShadow receiveShadow>
          <boxGeometry args={[8.8, tower.pilotisHeight - 0.15, 7.6]} />
          <meshStandardMaterial
            color={stoneColor}
            emissive="#ffba5c"
            emissiveIntensity={0.06 + 0.28 * lampFactor}
            roughness={0.38}
          />
        </mesh>

        {/* 1F Functional Pan-Clubhouse Rooms */}
        {tower.pilotisZones.map((zone) => (
          <group key={zone.id} position={[zone.localPos[0], 0.4, zone.localPos[1]]}>
            <mesh position={[0, 0.05, 0]} receiveShadow>
              <boxGeometry args={[zone.size[0] - 0.3, 0.1, zone.size[1] - 0.3]} />
              <meshStandardMaterial color={zone.color} roughness={0.55} />
            </mesh>

            <mesh position={[0, tower.pilotisHeight - 0.56, 0]}>
              <boxGeometry args={[zone.size[0] * 0.68, 0.08, zone.size[1] * 0.68]} />
              <meshStandardMaterial
                color="#fff3db"
                emissive="#ffca78"
                emissiveIntensity={0.45 + 1.45 * lampFactor}
              />
            </mesh>

            {zone.zoneType === 'billiards' && (
              <mesh position={[0, 0.82, 0]} castShadow>
                <boxGeometry args={[1.6, 0.78, 2.9]} />
                <meshStandardMaterial color="#1f7a4c" roughness={0.5} />
              </mesh>
            )}
            {zone.zoneType === 'pingpong' && (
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
              <>
                <mesh position={[-1.4, 0.45, -1.2]} castShadow>
                  <cylinderGeometry args={[0.9, 0.9, 0.65, 16]} />
                  <meshStandardMaterial color="#e3dacc" roughness={0.68} />
                </mesh>
                <mesh position={[1.4, 0.45, 1.2]} castShadow>
                  <boxGeometry args={[2.2, 0.62, 1.8]} />
                  <meshStandardMaterial color="#8c6849" roughness={0.65} />
                </mesh>
              </>
            )}
            {zone.zoneType === 'kids' && (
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

            {zone.zoneType !== 'open' && (
              <mesh position={[0, (tower.pilotisHeight - 0.5) / 2, 0]}>
                <boxGeometry args={[zone.size[0] - 0.15, tower.pilotisHeight - 0.6, zone.size[1] - 0.15]} />
                <meshPhysicalMaterial
                  color={isNight ? '#ffe3b5' : '#b8d1e3'}
                  emissive={isNight ? new THREE.Color(zone.color) : new THREE.Color('#000000')}
                  emissiveIntensity={isNight ? 0.22 : 0}
                  roughness={0.18}
                  metalness={0.1}
                  transparent
                  depthWrite={false}
                  opacity={isNight ? 0.32 : 0.26}
                  clearcoat={0.6}
                />
              </mesh>
            )}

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

        {/* Smooth Rounded-Corner Cream-Travertine Stone 1F Columns (exact match to Photo 08 & Photo 14!) */}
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
          <mesh key={idx} position={[px, tower.pilotisHeight / 2, pz]} castShadow receiveShadow>
            <cylinderGeometry args={[0.82, 0.84, tower.pilotisHeight, 16]} />
            <meshStandardMaterial color={stoneColor} roughness={0.44} metalness={0.08} />
          </mesh>
        ))}

        {/* Protruding Unit Entrance Vestibule (`新增大堂`) with Beveled Champagne-Bronze Marquee (Photo 08 bottom-left!) */}
        <group position={lobbyTransform.pos} rotation={[0, lobbyTransform.rot, 0]}>
          <mesh position={[0, tower.pilotisHeight - 0.36, 2.0]} castShadow>
            <boxGeometry args={[10.4, 0.34, 5.6]} />
            <meshStandardMaterial color="#8f7e6d" metalness={0.55} roughness={0.32} />
          </mesh>
          <mesh position={[0, tower.pilotisHeight - 0.56, 1.8]}>
            <boxGeometry args={[9.8, 0.14, 5.1]} />
            <meshStandardMaterial color="#e6ded2" roughness={0.4} />
          </mesh>
          {/* Rounded Cream-Stone Entrance Piers + Barrier-Free Ramp */}
          {[-3.4, 3.4].map((lx, li) => (
            <mesh key={li} position={[lx, (tower.pilotisHeight - 0.5) / 2, 1.2]} castShadow>
              <cylinderGeometry args={[0.72, 0.72, tower.pilotisHeight - 0.5, 16]} />
              <meshStandardMaterial color={stoneColor} roughness={0.42} />
            </mesh>
          ))}
          <mesh position={[0, (tower.pilotisHeight - 0.7) / 2 + 0.3, 0.8]} castShadow>
            <boxGeometry args={[6.2, tower.pilotisHeight - 0.9, 2.8]} />
            <meshPhysicalMaterial
              color="#a8c0d4"
              emissive="#ffc266"
              emissiveIntensity={0.16 + 1.15 * lampFactor}
              roughness={0.08}
              metalness={0.18}
              transparent
              opacity={0.8}
            />
          </mesh>
        </group>

        {/* Double-Tier Rounded-Corner Champagne-Bronze Podium Bullnose Overhang at 1F->2F (Photo 14!) */}
        {[-10.2, 10.2].map((wx, wi) => (
          <React.Fragment key={wi}>
            <mesh
              geometry={roundedCorniceGeo}
              position={[wx, tower.pilotisHeight - 0.12, -0.3]}
              scale={[1.03, 1.25, 1.02]}
              castShadow
            >
              <meshStandardMaterial color="#968473" metalness={0.48} roughness={0.36} />
            </mesh>
            <mesh
              geometry={roundedCorniceGeo}
              position={[wx, tower.pilotisHeight + 0.24, -0.3]}
              scale={[1.01, 0.95, 1.01]}
              castShadow
            >
              <meshStandardMaterial color="#a89684" metalness={0.45} roughness={0.38} />
            </mesh>
          </React.Fragment>
        ))}
      </group>

      {/* ================= 2F..Top 住宅主体 (圆弧阶梯腰线 + 窗间百叶 + 悬挑玻璃阳台!) ================= */}
      <group
        onClick={handleClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
      >
        {/* Central Elevator & Stairwell Core Spine */}
        <mesh position={[0, bodyCenterY + 1.6, -0.4]} castShadow receiveShadow>
          <boxGeometry args={[9.2, bodyHeight + 3.2, 7.6]} />
          <meshStandardMaterial color={stoneColor} roughness={0.62} />
        </mesh>

        {Array.from({ length: Math.floor(residentialFloors / 2) }).map((_, bi) => (
          <mesh
            key={bi}
            position={[0, tower.pilotisHeight + (bi * 2 + 1) * tower.floorHeight, 4.8]}
          >
            <boxGeometry args={[3.4, 0.28, 1.4]} />
            <meshStandardMaterial color="#434b54" metalness={0.45} roughness={0.45} />
          </mesh>
        ))}

        {/* 8 Apartment Wing Volumes */}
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
                  bumpScale={0.016}
                  emissiveMap={hasLamp ? emissiveMap : null}
                  emissive={hasLamp ? new THREE.Color('#ffffff') : new THREE.Color('#000000')}
                  emissiveIntensity={0.84 * lampFactor}
                  color={showColorMap ? aptSpec.colorTag : '#f5efe8'}
                  metalness={0.16}
                  envMapIntensity={THREE.MathUtils.lerp(0.88, 0.58, nightFactor)}
                />
              </mesh>

              {/* Rounded Champagne-Taupe Corner Pilasters & Vertical Bronze S-Step Trim */}
              <mesh
                position={[
                  blk.pos[0] < 0 ? -blk.size[0] / 2 - 0.14 : blk.size[0] / 2 + 0.14,
                  0,
                  blk.pos[1] > 0 ? blk.size[1] * 0.26 : -blk.size[1] * 0.26,
                ]}
                castShadow
              >
                <boxGeometry args={[0.38, bodyHeight, 2.2]} />
                <meshStandardMaterial color={stoneColor} roughness={0.52} />
              </mesh>
              <mesh
                position={[
                  blk.pos[0] < 0 ? -blk.size[0] / 2 - 0.34 : blk.size[0] / 2 + 0.34,
                  0,
                  blk.pos[1] > 0 ? blk.size[1] * 0.26 - 1.1 : -blk.size[1] * 0.26 + 1.1,
                ]}
              >
                <boxGeometry args={[0.12, bodyHeight, 0.18]} />
                <meshStandardMaterial color="#8f7e6d" metalness={0.5} roughness={0.36} />
              </mesh>
            </group>
          );
        })}

        <instancedMesh
          ref={slabInstRef}
          args={[undefined, undefined, slabMatrices.length]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={slabColor} roughness={0.54} />
        </instancedMesh>

        <instancedMesh
          ref={steppedCorniceInstRef}
          args={[roundedCorniceGeo, undefined, steppedCorniceMatrices.length]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color={corniceColor} metalness={0.46} roughness={0.36} />
        </instancedMesh>

        <instancedMesh
          ref={balconyDeckInstRef}
          args={[undefined, undefined, deckMatrices.length]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={slabColor} roughness={0.58} />
        </instancedMesh>

        {/* Instanced Reflective Low-E Laminated Glass Balcony Balustrades */}
        <instancedMesh
          ref={glassRailInstRef}
          args={[undefined, undefined, glassRailMatrices.length]}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshPhysicalMaterial
            color={isNight ? '#486882' : '#9ac2de'}
            roughness={0.22}
            metalness={0.15}
            transparent
            depthWrite={false}
            opacity={0.54}
            envMapIntensity={0.85}
            clearcoat={0.5}
          />
        </instancedMesh>
      </group>

      {/* ================= 实拍同款双翼对称天空蓝玻璃塔冠 + 中央透空连梁 + 高区发光「熙府」点阵标识 (Photos 01, 05, 09, 13!) ================= */}
      <group position={[0, roofBaseY, 0]}>
        {[-10.2, 10.2].map((wx, wi) => (
          <mesh key={`parapet-${wi}`} position={[wx, 0.55, 0.3]} castShadow>
            <boxGeometry args={[11.2, 1.1, 24.6]} />
            <meshStandardMaterial color={stoneColor} roughness={0.55} />
          </mesh>
        ))}

        {/* Twin Symmetrical Sky-Blue Glass Wing Crowns */}
        {[-10.2, 10.2].map((wx, wi) => (
          <group key={wi} position={[wx, 2.95, 0.8]}>
            <mesh castShadow>
              <boxGeometry args={[10.4, 3.8, 17.6]} />
              <meshPhysicalMaterial
                color={crownGlassColor}
                roughness={0.07}
                metalness={0.36}
                envMapIntensity={1.65}
                clearcoat={1}
              />
            </mesh>
            {/* 4-Edge Hollow Perimeter Champagne-Gold Glowing Top Crown Frame */}
            <mesh position={[0, 2.02, 8.85]}>
              <boxGeometry args={[10.7, 0.3, 0.32]} />
              <meshStandardMaterial
                color="#ffe4bd"
                emissive="#ffb142"
                emissiveIntensity={2.2 * lampFactor}
              />
            </mesh>
            <mesh position={[0, 2.02, -8.85]}>
              <boxGeometry args={[10.7, 0.3, 0.32]} />
              <meshStandardMaterial
                color="#ffe4bd"
                emissive="#ffb142"
                emissiveIntensity={2.2 * lampFactor}
              />
            </mesh>
            <mesh position={[-5.25, 2.02, 0]}>
              <boxGeometry args={[0.32, 0.3, 17.9]} />
              <meshStandardMaterial
                color="#ffe4bd"
                emissive="#ffb142"
                emissiveIntensity={2.2 * lampFactor}
              />
            </mesh>
            <mesh position={[5.25, 2.02, 0]}>
              <boxGeometry args={[0.32, 0.3, 17.9]} />
              <meshStandardMaterial
                color="#ffe4bd"
                emissive="#ffb142"
                emissiveIntensity={2.2 * lampFactor}
              />
            </mesh>
            {/* Vertical Fin Mullions across Glass Crown */}
            {[-3.6, -1.8, 0, 1.8, 3.6].map((lx, li) => (
              <React.Fragment key={li}>
                <mesh position={[lx, 0, 8.86]}>
                  <boxGeometry args={[0.18, 3.8, 0.18]} />
                  <meshStandardMaterial
                    color="#c7b8a3"
                    emissive="#ffba4d"
                    emissiveIntensity={1.8 * lampFactor}
                  />
                </mesh>
                <mesh position={[lx, 0, -8.86]}>
                  <boxGeometry args={[0.18, 3.8, 0.18]} />
                  <meshStandardMaterial
                    color="#c7b8a3"
                    emissive="#ffba4d"
                    emissiveIntensity={1.8 * lampFactor}
                  />
                </mesh>
              </React.Fragment>
            ))}
          </group>
        ))}

        {/* Open-Sky Central Louvered Tie-Beam */}
        <group position={[0, 4.35, 6.2]}>
          <mesh castShadow>
            <boxGeometry args={[10.2, 0.85, 1.2]} />
            <meshStandardMaterial
              color={stoneColor}
              emissive="#ffb142"
              emissiveIntensity={0.65 * lampFactor}
              roughness={0.48}
            />
          </mesh>
          {[-3.2, -1.6, 0, 1.6, 3.2].map((bx, bi) => (
            <mesh key={bi} position={[bx, -0.85, 0]}>
              <boxGeometry args={[0.16, 1.1, 0.3]} />
              <meshStandardMaterial
                color="#b8aa96"
                emissive="#ffba4d"
                emissiveIntensity={1.6 * lampFactor}
              />
            </mesh>
          ))}
        </group>

        {/* Illuminated High-Zone LED Dot-Matrix "熙府" Skyline Emblem */}
        {(tower.unitNumber === 1 || tower.unitNumber === 8 || tower.unitNumber === 4) && (
          <>
            <mesh position={[12.8, -4.8, 12.16]}>
              <planeGeometry args={[3.6, 7.2]} />
              <meshStandardMaterial
                map={xifuLedTex}
                emissiveMap={xifuLedTex}
                emissive={new THREE.Color('#fff2d1')}
                emissiveIntensity={0.35 + 2.15 * lampFactor}
                transparent
              />
            </mesh>
            <mesh position={[15.55, -4.8, 7.6]} rotation={[0, Math.PI / 2, 0]}>
              <planeGeometry args={[3.6, 7.2]} />
              <meshStandardMaterial
                map={xifuLedTex}
                emissiveMap={xifuLedTex}
                emissive={new THREE.Color('#fff2d1')}
                emissiveIntensity={0.35 + 2.15 * lampFactor}
                transparent
              />
            </mesh>
          </>
        )}

        {lampFactor > 0.4 && tower.totalFloors >= 35 && (
          <mesh position={[-10.2, 5.4, 0.8]}>
            <sphereGeometry args={[0.22, 10, 10]} />
            <meshBasicMaterial color="#ff4238" />
          </mesh>
        )}
      </group>

      {/* Full-Height Warm-Gold Vertical LED Architectural Strips (smooth ramp via lampFactor!) */}
      {ledStripCorners.map(([lx, lz], idx) => (
        <mesh key={idx} position={[lx, bodyCenterY + 2.1, lz]}>
          <boxGeometry args={[0.22, bodyHeight + 4.4, 0.22]} />
          <meshStandardMaterial
            color="#d8cab8"
            emissive="#ffab38"
            emissiveIntensity={2.25 * lampFactor}
            roughness={0.3}
          />
        </mesh>
      ))}

      {/* 3D Highlight Box */}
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

      {showLabels && (
        <Html
          position={[0, roofBaseY + 9.5, 0]}
          center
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
