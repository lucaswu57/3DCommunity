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
  const bayWindowInstRef = useRef<THREE.InstancedMesh>(null);
  const vrvLouverInstRef = useRef<THREE.InstancedMesh>(null);

  const [hovered, setHovered] = useState<{ floor: number; apt: ApartmentCode } | null>(null);

  const residentialFloors = tower.totalFloors - 1;
  const bodyHeight = residentialFloors * tower.floorHeight;
  const bodyCenterY = tower.pilotisHeight + bodyHeight / 2;
  const roofBaseY = tower.pilotisHeight + bodyHeight;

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

  const {
    slabMatrices,
    steppedCorniceMatrices,
    glassRailMatrices,
    deckMatrices,
    bayWindowMatrices,
    vrvLouverMatrices,
    ledStripCorners,
    plinthBounds,
  } = useMemo(() => {
    const slabs: THREE.Matrix4[] = [];
    const steppedCornices: THREE.Matrix4[] = [];
    const rails: THREE.Matrix4[] = [];
    const decks: THREE.Matrix4[] = [];
    const bayWins: THREE.Matrix4[] = [];
    const vrvBoxes: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (const code of APT_CODES) {
      const blk = tower.apartments[code].wingBlock;
      minX = Math.min(minX, blk.pos[0] - blk.size[0] / 2);
      maxX = Math.max(maxX, blk.pos[0] + blk.size[0] / 2);
      minZ = Math.min(minZ, blk.pos[1] - blk.size[1] / 2);
      maxZ = Math.max(maxZ, blk.pos[1] + blk.size[1] / 2);
    }

    for (let f = 0; f < residentialFloors; f++) {
      const actualFloor = f + 2;
      const floorBaseY = tower.pilotisHeight + f * tower.floorHeight;
      const isRefuge = tower.refugeFloor === actualFloor;

      for (const code of APT_CODES) {
        const blk = tower.apartments[code].wingBlock;

        // Every-3-floor stepped champagne-bronze cornice following exact wing footprint
        if (f % 3 === 0 || isRefuge) {
          dummy.position.set(blk.pos[0], floorBaseY + 0.12, blk.pos[1]);
          dummy.scale.set(
            blk.size[0] + (isRefuge ? 0.68 : 0.42),
            isRefuge ? 0.34 : 0.26,
            blk.size[1] + (isRefuge ? 0.68 : 0.42)
          );
          dummy.updateMatrix();
          steppedCornices.push(dummy.matrix.clone());
        } else {
          dummy.position.set(blk.pos[0], floorBaseY + 0.1, blk.pos[1]);
          dummy.scale.set(blk.size[0] + 0.16, 0.18, blk.size[1] + 0.16);
          dummy.updateMatrix();
          slabs.push(dummy.matrix.clone());
        }

        // Refuge floor (16F on Units 1-2, 17F on Units 4-8) has no residential balconies or bay windows
        if (isRefuge) continue;

        // Cantilevered Living-Room Balcony Deck & Laminated Glass Balustrade
        dummy.position.set(blk.balconyOffset[0], floorBaseY + 0.14, blk.balconyOffset[1]);
        dummy.scale.set(blk.balconySize[0] + 0.14, 0.22, blk.balconySize[1] + 0.14);
        dummy.updateMatrix();
        decks.push(dummy.matrix.clone());

        dummy.position.set(blk.balconyOffset[0], floorBaseY + 0.82, blk.balconyOffset[1]);
        dummy.scale.set(blk.balconySize[0], 1.12, blk.balconySize[1]);
        dummy.updateMatrix();
        rails.push(dummy.matrix.clone());

        // Official CAD Bedroom Bay Windows (凸窗) & Multi-Split VRV Outdoor AC Louver Platforms
        for (const bw of blk.bayWindows) {
          if (bw.isVrv) {
            dummy.position.set(bw.offset[0], floorBaseY + 1.45, bw.offset[1]);
            dummy.scale.set(bw.size[0], 1.95, bw.size[1]);
            dummy.updateMatrix();
            vrvBoxes.push(dummy.matrix.clone());
          } else {
            dummy.position.set(bw.offset[0], floorBaseY + 1.48, bw.offset[1]);
            dummy.scale.set(bw.size[0], 1.85, bw.size[1]);
            dummy.updateMatrix();
            bayWins.push(dummy.matrix.clone());
          }
        }
      }
    }

    // Salient outer facade corners for warm-gold vertical LED architectural strips
    const strips: [number, number][] = [];
    if (tower.towerShape === 'h-wing') {
      strips.push(
        [-13.48, -13.88],
        [13.48, -13.88],
        [-13.62, 14.18],
        [-7.55, 14.18],
        [7.55, 14.18],
        [13.62, 14.18],
        [-1.48, 14.18],
        [1.48, 14.18]
      );
    } else if (tower.towerShape === 'pinwheel-45') {
      const eastMax = tower.unitNumber === 7 ? 17.98 : 19.08;
      const eastZ = tower.unitNumber === 7 ? 6.92 : 8.28;
      strips.push(
        [-19.28, -4.05],
        [-19.28, 6.25],
        [-8.28, 19.08],
        [8.28, 19.08],
        [eastMax, eastZ],
        [eastMax, -eastZ],
        [6.25, -19.28],
        [-4.05, -19.28]
      );
    } else {
      strips.push(
        [-5.15, -17.35],
        [4.05, -17.35],
        [-19.25, -6.85],
        [-19.25, 6.85],
        [-6.85, 17.35],
        [8.85, 17.35],
        [19.25, 4.05],
        [19.25, -5.15]
      );
    }

    return {
      slabMatrices: slabs,
      steppedCorniceMatrices: steppedCornices,
      glassRailMatrices: rails,
      deckMatrices: decks,
      bayWindowMatrices: bayWins,
      vrvLouverMatrices: vrvBoxes,
      ledStripCorners: strips,
      plinthBounds: {
        cx: (minX + maxX) / 2,
        cz: (minZ + maxZ) / 2,
        w: maxX - minX,
        d: maxZ - minZ,
      },
    };
  }, [residentialFloors, tower]);

  useLayoutEffect(() => {
    const apply = (ref: React.RefObject<THREE.InstancedMesh>, mats: THREE.Matrix4[]) => {
      if (!ref.current) return;
      mats.forEach((m, i) => ref.current!.setMatrixAt(i, m));
      ref.current.instanceMatrix.needsUpdate = true;
    };
    apply(slabInstRef, slabMatrices);
    apply(steppedCorniceInstRef, steppedCorniceMatrices);
    apply(balconyDeckInstRef, deckMatrices);
    apply(glassRailInstRef, glassRailMatrices);
    apply(bayWindowInstRef, bayWindowMatrices);
    apply(vrvLouverInstRef, vrvLouverMatrices);
  }, [
    slabMatrices,
    steppedCorniceMatrices,
    deckMatrices,
    glassRailMatrices,
    bayWindowMatrices,
    vrvLouverMatrices,
  ]);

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

    let bestApt: ApartmentCode = '03';
    let bestDist = Infinity;
    for (const code of APT_CODES) {
      const blk = tower.apartments[code].wingBlock;
      // Normalized distance to each apartment wing rectangle so every wing selects accurately
      const dx = Math.max(0, Math.abs(localPt.x - blk.pos[0]) - blk.size[0] * 0.45);
      const dz = Math.max(0, Math.abs(localPt.z - blk.pos[1]) - blk.size[1] * 0.45);
      const centerTieBreak =
        ((localPt.x - blk.pos[0]) ** 2 + (localPt.z - blk.pos[1]) ** 2) * 0.01;
      const score = dx * dx + dz * dz + centerTieBreak;
      if (score < bestDist) {
        bestDist = score;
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

  const lobbyTransform = useMemo(() => {
    if (tower.lobbySide === 'north') {
      return { pos: [0, 0, -10.8] as [number, number, number], rot: Math.PI };
    }
    if (tower.lobbySide === 'east') {
      return { pos: [10.6, 0, 0] as [number, number, number], rot: Math.PI / 2 };
    }
    return { pos: [0, 0, 10.8] as [number, number, number], rot: 0 };
  }, [tower.lobbySide]);

  // Rooftop Sky-Blue Glass Crown Configurations tailored to each tower's official CAD shape!
  const crownWings = useMemo(() => {
    if (tower.towerShape === 'h-wing') {
      return [
        { pos: [-9.2, 2.85, 0.4] as [number, number, number], size: [9.4, 3.7, 21.8] as [number, number, number] },
        { pos: [9.2, 2.85, 0.4] as [number, number, number], size: [9.4, 3.7, 21.8] as [number, number, number] },
      ];
    }
    if (tower.towerShape === 'pinwheel-45') {
      const eastX = tower.unitNumber === 7 ? 12.6 : 13.2;
      const eastW = tower.unitNumber === 7 ? 9.2 : 10.2;
      const eastD = tower.unitNumber === 7 ? 12.6 : 15.2;
      return [
        { pos: [0, 2.85, 13.2] as [number, number, number], size: [15.2, 3.7, 10.2] as [number, number, number] },
        { pos: [eastX, 2.85, 0] as [number, number, number], size: [eastW, 3.7, eastD] as [number, number, number] },
        { pos: [-14.2, 2.55, 1.1] as [number, number, number], size: [8.6, 3.1, 9.6] as [number, number, number] },
        { pos: [1.1, 2.55, -14.2] as [number, number, number], size: [9.6, 3.1, 8.6] as [number, number, number] },
      ];
    }
    // pinwheel-8
    return [
      { pos: [-14.2, 2.75, 0] as [number, number, number], size: [9.2, 3.5, 12.8] as [number, number, number] },
      { pos: [0.8, 2.75, 12.5] as [number, number, number], size: [14.8, 3.5, 9.0] as [number, number, number] },
      { pos: [14.8, 2.55, -0.5] as [number, number, number], size: [7.6, 3.1, 8.6] as [number, number, number] },
      { pos: [-0.5, 2.55, -13.0] as [number, number, number], size: [8.6, 3.1, 7.8] as [number, number, number] },
    ];
  }, [tower.towerShape, tower.unitNumber]);

  const refugeY =
    tower.refugeFloor !== null
      ? tower.pilotisHeight + (tower.refugeFloor - 1.5) * tower.floorHeight
      : null;

  return (
    <group
      ref={groupRef}
      position={[tower.position[0], PODIUM_ELEVATION, tower.position[1]]}
      rotation={[0, tower.rotationY, 0]}
    >
      {/* ================= 1F 首层架空层（匹配各栋真实平面底盘 + 1F/2F 外围钢结构防护雨棚 + 泛会所功能区） ================= */}
      <group
        onClick={handleClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
      >
        {/* 1F Stepped Stone Plinth under each apartment wing + central core */}
        {APT_CODES.map((code) => {
          const blk = tower.apartments[code].wingBlock;
          return (
            <React.Fragment key={`plinth-${code}`}>
              <mesh position={[blk.pos[0], 0.18, blk.pos[1]]} receiveShadow>
                <boxGeometry args={[blk.size[0] + 0.8, 0.36, blk.size[1] + 0.8]} />
                <meshStandardMaterial color={stoneColor} roughness={0.5} />
              </mesh>
              {/* 1F->2F Perimeter Steel-Structure Rain Canopy Overhang (《售房说明书》P72 第9条!) */}
              <mesh position={[blk.pos[0], tower.pilotisHeight - 0.08, blk.pos[1]]} castShadow>
                <boxGeometry args={[blk.size[0] + 1.45, 0.24, blk.size[1] + 1.45]} />
                <meshStandardMaterial color="#8f7e6d" metalness={0.5} roughness={0.35} />
              </mesh>
            </React.Fragment>
          );
        })}

        {/* Central Elevator & Scissor-Stairwell Core Lobby (45° rotated in 4-7单元, orthogonal in 1-3 & 8单元!) */}
        <mesh
          position={[tower.coreSpec.pos[0], tower.pilotisHeight / 2, tower.coreSpec.pos[1]]}
          rotation={[0, tower.coreSpec.rotY, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[tower.coreSpec.size[0], tower.pilotisHeight - 0.15, tower.coreSpec.size[1]]}
          />
          <meshStandardMaterial
            color={stoneColor}
            emissive="#ffba5c"
            emissiveIntensity={0.08 + 0.3 * lampFactor}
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

        {/* Smooth Rounded Cream-Travertine Stone 1F Pilotis Columns placed under every wing corner */}
        {APT_CODES.map((code) => {
          const blk = tower.apartments[code].wingBlock;
          const cx = blk.pos[0] + (blk.pos[0] >= 0 ? blk.size[0] * 0.34 : -blk.size[0] * 0.34);
          const cz = blk.pos[1] + (blk.pos[1] >= 0 ? blk.size[1] * 0.34 : -blk.size[1] * 0.34);
          return (
            <mesh
              key={`col-${code}`}
              position={[cx, tower.pilotisHeight / 2, cz]}
              castShadow
              receiveShadow
            >
              <cylinderGeometry args={[0.74, 0.78, tower.pilotisHeight - 0.2, 14]} />
              <meshStandardMaterial color={stoneColor} roughness={0.44} metalness={0.08} />
            </mesh>
          );
        })}

        {/* Protruding Unit Entrance Vestibule (新增大堂) */}
        <group position={lobbyTransform.pos} rotation={[0, lobbyTransform.rot, 0]}>
          <mesh position={[0, tower.pilotisHeight - 0.36, 2.0]} castShadow>
            <boxGeometry args={[9.6, 0.34, 5.2]} />
            <meshStandardMaterial color="#8f7e6d" metalness={0.55} roughness={0.32} />
          </mesh>
          <mesh position={[0, (tower.pilotisHeight - 0.7) / 2 + 0.3, 0.8]} castShadow>
            <boxGeometry args={[5.8, tower.pilotisHeight - 0.9, 2.6]} />
            <meshPhysicalMaterial
              color="#a8c0d4"
              emissive="#ffc266"
              emissiveIntensity={0.16 + 1.15 * lampFactor}
              roughness={0.16}
              metalness={0.16}
              transparent
              depthWrite={false}
              opacity={0.78}
            />
          </mesh>
        </group>
      </group>

      {/* ================= 2F..Top 住宅主体（工字双翼 / 45°斜向十字四翼风车 / 8单元错位四翼风车 + 16F/17F避难层 + 凸窗 + VRV百叶机位） ================= */}
      <group
        onClick={handleClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
      >
        {/* Central Elevator & Stairwell Core Spine (45°-diamond on Units 4-7, orthogonal on Units 1-3 & 8!) */}
        <mesh
          position={[tower.coreSpec.pos[0], bodyCenterY + 1.1, tower.coreSpec.pos[1]]}
          rotation={[0, tower.coreSpec.rotY, 0]}
          castShadow
          receiveShadow
        >
          <boxGeometry
            args={[tower.coreSpec.size[0], bodyHeight + 2.2, tower.coreSpec.size[1]]}
          />
          <meshStandardMaterial color={stoneColor} roughness={0.62} />
        </mesh>

        {/* 8 Official CAD Apartment Wing Volumes (01..08) */}
        {APT_CODES.map((code) => {
          const aptSpec = tower.apartments[code];
          const blk = aptSpec.wingBlock;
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

              {/* Champagne-Taupe Vertical Corner Pilasters & Sunshade Fins (《售房说明书》P72 第2(3)条 竖向遮阳板!) */}
              <mesh
                position={[
                  blk.pos[0] < 0 ? -blk.size[0] / 2 - 0.12 : blk.size[0] / 2 + 0.12,
                  0,
                  blk.pos[1] >= 0 ? blk.size[1] * 0.28 : -blk.size[1] * 0.28,
                ]}
                castShadow
              >
                <boxGeometry args={[0.32, bodyHeight, 1.85]} />
                <meshStandardMaterial color={stoneColor} roughness={0.52} />
              </mesh>
            </group>
          );
        })}

        {/* Official Refuge Floor (16F on Units 1-2; 17F on Units 4-8) Continuous Dark-Bronze Ventilation Louver Ring */}
        {refugeY !== null &&
          APT_CODES.map((code) => {
            const blk = tower.apartments[code].wingBlock;
            return (
              <mesh
                key={`refuge-${code}`}
                position={[blk.pos[0], refugeY, blk.pos[1]]}
                castShadow
              >
                <boxGeometry
                  args={[blk.size[0] + 0.24, tower.floorHeight - 0.32, blk.size[1] + 0.24]}
                />
                <meshStandardMaterial
                  color={isNight ? '#262b32' : '#4a4642'}
                  metalness={0.42}
                  roughness={0.48}
                />
              </mesh>
            );
          })}

        {/* Instanced Intermediate Floor Slabs */}
        <instancedMesh
          ref={slabInstRef}
          args={[undefined, undefined, slabMatrices.length]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={slabColor} roughness={0.54} />
        </instancedMesh>

        {/* Instanced Every-3-Floor Stepped Champagne-Bronze Cornices & Refuge Overhangs */}
        <instancedMesh
          ref={steppedCorniceInstRef}
          args={[undefined, undefined, steppedCorniceMatrices.length]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={corniceColor} metalness={0.46} roughness={0.36} />
        </instancedMesh>

        {/* Instanced Cantilevered Balcony Decks */}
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

        {/* Instanced Official CAD Bedroom Bay Windows (飘窗/凸窗) */}
        <instancedMesh
          ref={bayWindowInstRef}
          args={[undefined, undefined, Math.max(1, bayWindowMatrices.length)]}
          castShadow
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            color={isNight ? '#3c5064' : '#6c8aa3'}
            metalness={0.28}
            roughness={0.24}
          />
        </instancedMesh>

        {/* Instanced VRV Multi-Split AC Outdoor Louver Platforms (多联机百叶机位) */}
        <instancedMesh
          ref={vrvLouverInstRef}
          args={[undefined, undefined, Math.max(1, vrvLouverMatrices.length)]}
          castShadow
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial
            color={isNight ? '#383430' : '#6e645a'}
            metalness={0.42}
            roughness={0.52}
          />
        </instancedMesh>
      </group>

      {/* ================= 形态定制屋顶天空蓝玻璃塔冠 + 发光冠冕框 + 航空障碍灯 +「熙府」点阵标识 ================= */}
      <group position={[0, roofBaseY, 0]}>
        {/* Rooftop Parapet following every apartment wing */}
        {APT_CODES.map((code) => {
          const blk = tower.apartments[code].wingBlock;
          return (
            <mesh
              key={`parapet-${code}`}
              position={[blk.pos[0], 0.52, blk.pos[1]]}
              castShadow
            >
              <boxGeometry args={[blk.size[0] + 0.15, 1.04, blk.size[1] + 0.15]} />
              <meshStandardMaterial color={stoneColor} roughness={0.55} />
            </mesh>
          );
        })}

        {/* Morphology-Matched Sky-Blue Glass Wing Crowns */}
        {crownWings.map((cw, wi) => {
          const [w, h, d] = cw.size;
          return (
            <group key={wi} position={cw.pos}>
              <mesh castShadow>
                <boxGeometry args={[w, h, d]} />
                <meshPhysicalMaterial
                  color={crownGlassColor}
                  roughness={0.14}
                  metalness={0.34}
                  envMapIntensity={1.25}
                  clearcoat={0.85}
                />
              </mesh>
              {/* 4-Edge Hollow Perimeter Champagne-Gold Glowing Top Crown Frame */}
              <mesh position={[0, h / 2 + 0.12, d / 2 + 0.05]}>
                <boxGeometry args={[w + 0.3, 0.28, 0.28]} />
                <meshStandardMaterial
                  color="#ffe4bd"
                  emissive="#ffb142"
                  emissiveIntensity={2.15 * lampFactor}
                />
              </mesh>
              <mesh position={[0, h / 2 + 0.12, -d / 2 - 0.05]}>
                <boxGeometry args={[w + 0.3, 0.28, 0.28]} />
                <meshStandardMaterial
                  color="#ffe4bd"
                  emissive="#ffb142"
                  emissiveIntensity={2.15 * lampFactor}
                />
              </mesh>
              <mesh position={[-w / 2 - 0.05, h / 2 + 0.12, 0]}>
                <boxGeometry args={[0.28, 0.28, d + 0.3]} />
                <meshStandardMaterial
                  color="#ffe4bd"
                  emissive="#ffb142"
                  emissiveIntensity={2.15 * lampFactor}
                />
              </mesh>
              <mesh position={[w / 2 + 0.05, h / 2 + 0.12, 0]}>
                <boxGeometry args={[0.28, 0.28, d + 0.3]} />
                <meshStandardMaterial
                  color="#ffe4bd"
                  emissive="#ffb142"
                  emissiveIntensity={2.15 * lampFactor}
                />
              </mesh>
            </group>
          );
        })}

        {/* Open-Sky Central Louvered Tie-Beam for H-Wing Towers (Units 1-3) */}
        {tower.towerShape === 'h-wing' && (
          <group position={[0, 4.25, 6.2]}>
            <mesh castShadow>
              <boxGeometry args={[9.4, 0.85, 1.2]} />
              <meshStandardMaterial
                color={stoneColor}
                emissive="#ffb142"
                emissiveIntensity={0.65 * lampFactor}
                roughness={0.48}
              />
            </mesh>
          </group>
        )}

        {/* Illuminated High-Zone LED Dot-Matrix "熙府" Skyline Emblem */}
        {(tower.unitNumber === 1 || tower.unitNumber === 8 || tower.unitNumber === 4) && (
          <mesh
            position={
              tower.towerShape === 'h-wing'
                ? [10.6, -4.8, 14.3]
                : tower.towerShape === 'pinwheel-45'
                ? [4.2, -4.8, 19.2]
                : [4.4, -4.8, 17.5]
            }
          >
            <planeGeometry args={[3.5, 7.0]} />
            <meshStandardMaterial
              map={xifuLedTex}
              emissiveMap={xifuLedTex}
              emissive={new THREE.Color('#fff2d1')}
              emissiveIntensity={0.35 + 2.15 * lampFactor}
              transparent
              depthWrite={false}
            />
          </mesh>
        )}

        {/* Rooftop Red Aviation Obstacle Beacon Lights (《售房说明书》P72 第2(6)条 航空障碍灯!) */}
        {lampFactor > 0.35 && (
          <mesh position={[0, 5.2, 0]}>
            <sphereGeometry args={[0.24, 10, 10]} />
            <meshBasicMaterial color="#ff4238" />
          </mesh>
        )}
      </group>

      {/* Full-Height Warm-Gold Vertical LED Architectural Strips on Salient Wing Corners */}
      {ledStripCorners.map(([lx, lz], idx) => (
        <mesh key={idx} position={[lx, bodyCenterY + 2.0, lz]}>
          <boxGeometry args={[0.22, bodyHeight + 4.2, 0.22]} />
          <meshStandardMaterial
            color="#d8cab8"
            emissive="#ffab38"
            emissiveIntensity={2.2 * lampFactor}
            roughness={0.3}
          />
        </mesh>
      ))}

      {/* 3D Interactive Selection / Hover Highlight */}
      {activeHighlight && (
        <group>
          {activeHighlight.floor === 1 ? (
            <mesh position={[plinthBounds.cx, tower.pilotisHeight / 2, plinthBounds.cz]}>
              <boxGeometry
                args={[plinthBounds.w + 1.4, tower.pilotisHeight + 0.35, plinthBounds.d + 1.4]}
              />
              <meshStandardMaterial
                color={activeHighlight.isSelected ? '#f5c773' : '#6fdcbf'}
                emissive={activeHighlight.isSelected ? '#ffb84d' : '#40c9a7'}
                emissiveIntensity={1.4}
                transparent
                depthWrite={false}
                opacity={activeHighlight.isSelected ? 0.3 : 0.18}
              />
            </mesh>
          ) : tower.refugeFloor === activeHighlight.floor ? (
            /* Refuge Floor Whole-Ring Highlight */
            <group>
              {APT_CODES.map((code) => {
                const blk = tower.apartments[code].wingBlock;
                const fy =
                  tower.pilotisHeight + (activeHighlight.floor - 1.5) * tower.floorHeight;
                return (
                  <mesh key={`hl-ref-${code}`} position={[blk.pos[0], fy, blk.pos[1]]}>
                    <boxGeometry
                      args={[blk.size[0] + 0.9, tower.floorHeight + 0.3, blk.size[1] + 0.9]}
                    />
                    <meshStandardMaterial
                      color="#ff9b54"
                      emissive="#ff7b29"
                      emissiveIntensity={1.8}
                      transparent
                      depthWrite={false}
                      opacity={0.44}
                    />
                  </mesh>
                );
              })}
            </group>
          ) : (
            (() => {
              const blk = tower.apartments[activeHighlight.apt].wingBlock;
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
                      depthWrite={false}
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
        <Html position={[0, roofBaseY + 9.2, 0]} center zIndexRange={[10, 0]}>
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
