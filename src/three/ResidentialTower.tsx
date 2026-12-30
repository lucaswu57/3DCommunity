import React, { useMemo, useRef, useState } from 'react';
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
  showColorMap: boolean; // Toggle master-plan apartment color overlay
  selection: UnitSelection | null;
  onSelectUnit: (sel: UnitSelection) => void;
}

const APT_CODES: ApartmentCode[] = ['01', '02', '03', '04', '05', '06', '07', '08'];

// Physical dimensions of each apartment block inside the butterfly twin-wing H-plan
const WING_BLOCKS: Record<
  ApartmentCode,
  { pos: [number, number]; size: [number, number] }
> = {
  '01': { pos: [-10.0, -8.8], size: [9.4, 8.2] },
  '02': { pos: [-11.4, -0.8], size: [8.8, 7.8] },
  '03': { pos: [-11.0, 7.6], size: [8.8, 8.8] },
  '04': { pos: [-4.5, 9.0], size: [6.4, 8.4] },
  '05': { pos: [4.5, 9.0], size: [6.4, 8.4] },
  '06': { pos: [11.0, 7.6], size: [8.8, 8.8] },
  '07': { pos: [11.4, -0.8], size: [8.8, 7.8] },
  '08': { pos: [10.0, -8.8], size: [9.4, 8.2] },
};

export const ResidentialTower: React.FC<ResidentialTowerProps> = ({
  tower,
  isNight,
  showLabels,
  showColorMap,
  selection,
  onSelectUnit,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState<{ floor: number; apt: ApartmentCode } | null>(null);

  const residentialFloors = tower.totalFloors - 1; // 1F is 架空层
  const bodyHeight = residentialFloors * tower.floorHeight;
  const bodyCenterY = tower.pilotisHeight + bodyHeight / 2;
  const roofBaseY = tower.pilotisHeight + bodyHeight;

  const { facadeMap, emissiveMap, roughnessMap } = useMemo(() => {
    const base = getTowerFacadeTextures();
    const m = base.map.clone();
    m.needsUpdate = true;
    m.repeat.set(1, residentialFloors / 8);

    const em = base.emissiveMap.clone();
    em.needsUpdate = true;
    em.repeat.set(1, residentialFloors / 8);
    // Offset slightly per unit so no two towers share identical lit window positions!
    em.offset.set((tower.unitNumber * 0.25) % 1, (tower.unitNumber * 0.13) % 1);

    const rm = base.roughnessMap.clone();
    rm.needsUpdate = true;
    rm.repeat.set(1, residentialFloors / 8);

    return { facadeMap: m, emissiveMap: em, roughnessMap: rm };
  }, [residentialFloors, tower.unitNumber]);

  // Resolve 3D hit point on tower to exact (floor, 01..08 apartment code)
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

    // Nearest apartment wing centroid in XZ plane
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
  const activeHighlight = isTowerSelected
    ? { floor: selection!.floor, apt: selection!.apartmentCode, isSelected: true }
    : hovered
    ? { floor: hovered.floor, apt: hovered.apt, isSelected: false }
    : null;

  // Vertical corner LED contour strips flush against wing facade corners (Photo 03)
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

  return (
    <group
      ref={groupRef}
      position={[tower.position[0], PODIUM_ELEVATION, tower.position[1]]}
      rotation={[0, tower.rotationY, 0]}
    >
      {/* ================= 1F 首层架空层 (4.8m Stilted Pan-Clubhouse & Glass Lobby) ================= */}
      <group
        onClick={handleClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
      >
        {/* Warm Travertine / Terrazzo Pilotis Floor Plinth */}
        <mesh position={[0, 0.2, 0]} receiveShadow>
          <boxGeometry args={[30.5, 0.4, 24.5]} />
          <meshStandardMaterial color={isNight ? '#332f2a' : '#cfc5b4'} roughness={0.65} />
        </mesh>

        {/* Central Recessed Warm-Lit Glass Elevator Lobby Core */}
        <mesh position={[0, tower.pilotisHeight / 2, -0.5]} castShadow receiveShadow>
          <boxGeometry args={[10.5, tower.pilotisHeight - 0.2, 8.6]} />
          <meshPhysicalMaterial
            color={isNight ? '#ffd596' : '#8da3b5'}
            emissive={isNight ? '#ffba5c' : '#ffe4b5'}
            emissiveIntensity={isNight ? 1.15 : 0.18}
            roughness={0.18}
            metalness={0.2}
            transparent
            opacity={0.88}
          />
        </mesh>

        {/* Open Pilotis Structural Columns (Dark Charcoal-Bronze Cladding as in Photo 04) */}
        {[
          [-13.2, -10.2],
          [-13.2, 0],
          [-13.2, 10.2],
          [-5.6, 11.2],
          [5.6, 11.2],
          [13.2, 10.2],
          [13.2, 0],
          [13.2, -10.2],
          [-6.2, -10.2],
          [6.2, -10.2],
        ].map(([px, pz], idx) => (
          <mesh key={idx} position={[px, tower.pilotisHeight / 2, pz]} castShadow receiveShadow>
            <boxGeometry args={[1.35, tower.pilotisHeight, 1.35]} />
            <meshStandardMaterial color="#30363e" roughness={0.45} metalness={0.4} />
          </mesh>
        ))}

        {/* Pan-Clubhouse Activity Zone Accent Mat (Children / Reading / Fitness / Elderly Zone) */}
        <mesh position={[-8.8, 0.44, 3.8]} receiveShadow>
          <boxGeometry args={[8.4, 0.08, 9.2]} />
          <meshStandardMaterial
            color={tower.unitNumber % 2 === 0 ? '#5a8f7b' : '#b88958'}
            roughness={0.75}
          />
        </mesh>
        <mesh position={[8.8, 0.44, 3.8]} receiveShadow>
          <boxGeometry args={[8.4, 0.08, 9.2]} />
          <meshStandardMaterial
            color={tower.unitNumber % 3 === 0 ? '#4e799e' : '#8c7a65'}
            roughness={0.75}
          />
        </mesh>

        {/* Unit Entrance Canopy Overhang at 1F */}
        <mesh position={[0, tower.pilotisHeight - 0.35, 8.8]} castShadow>
          <boxGeometry args={[11.2, 0.45, 5.4]} />
          <meshStandardMaterial color="#272d35" metalness={0.55} roughness={0.35} />
        </mesh>
        {/* Warm Entry Downlight Strip */}
        <mesh position={[0, tower.pilotisHeight - 0.6, 9.5]}>
          <boxGeometry args={[8.6, 0.08, 1.2]} />
          <meshBasicMaterial color={isNight ? '#ffd285' : '#fff0d4'} />
        </mesh>
      </group>

      {/* ================= 2F..Top 蝶式双翼住宅主体 (01..08 户分翼真实体块) ================= */}
      <group
        onClick={handleClick}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
      >
        {/* Central Elevator & Stairwell Core Spine */}
        <mesh position={[0, bodyCenterY + 1.6, -0.4]} castShadow receiveShadow>
          <boxGeometry args={[9.2, bodyHeight + 3.2, 7.6]} />
          <meshStandardMaterial color={isNight ? '#443f39' : '#d6cdc0'} roughness={0.72} />
        </mesh>

        {/* 8 Distinct Apartment Wing Volumes (01..08) */}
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
                  emissiveMap={isNight ? emissiveMap : null}
                  emissive={isNight ? new THREE.Color('#ffffff') : new THREE.Color('#000000')}
                  emissiveIntensity={isNight ? 0.92 : 0}
                  color={showColorMap ? aptSpec.colorTag : '#f2ece1'}
                  metalness={0.14}
                />
              </mesh>

              {/* Vertical Champagne-Stone Architectural Shear-Wall Fins (Stepped Rhythm from Photo 04) */}
              <mesh
                position={[
                  blk.pos[0] < 0 ? -blk.size[0] / 2 - 0.12 : blk.size[0] / 2 + 0.12,
                  0,
                  0,
                ]}
                castShadow
              >
                <boxGeometry args={[0.32, bodyHeight, 1.5]} />
                <meshStandardMaterial color={isNight ? '#4d463e' : '#e5ddd0'} roughness={0.62} />
              </mesh>
            </group>
          );
        })}

        {/* Horizontal Architectural Waistlines (Every 8 Floors Subtle Cornice Band) */}
        {Array.from({ length: Math.floor(residentialFloors / 8) }).map((_, idx) => {
          const wy = tower.pilotisHeight + (idx + 1) * 8 * tower.floorHeight;
          return (
            <mesh key={idx} position={[0, wy, 0.2]}>
              <boxGeometry args={[31.8, 0.36, 25.4]} />
              <meshStandardMaterial color={isNight ? '#524b42' : '#ebe4d8'} roughness={0.55} />
            </mesh>
          );
        })}
      </group>

      {/* ================= 屋顶高低错落塔冠 & 夜景竖向暖金轮廓灯带 (还原实拍图03!) ================= */}
      <group position={[0, roofBaseY, 0]}>
        {/* Main Roof Parapet Deck */}
        <mesh position={[0, 0.7, 0]} castShadow>
          <boxGeometry args={[29.6, 1.4, 23.6]} />
          <meshStandardMaterial color={isNight ? '#3a3631' : '#dfd7c9'} roughness={0.65} />
        </mesh>

        {/* Central Higher Core Crown + Glowing Vertical Fin Grille (|||||) */}
        <mesh position={[0, 3.4, -0.4]} castShadow>
          <boxGeometry args={[10.4, 5.4, 8.2]} />
          <meshStandardMaterial color={isNight ? '#453f38' : '#e4dcd0'} roughness={0.6} />
        </mesh>
        {/* Top Frame Beam of Central Crown */}
        <mesh position={[0, 6.25, -0.4]}>
          <boxGeometry args={[10.8, 0.42, 8.6]} />
          <meshStandardMaterial
            color="#f5dec0"
            emissive={isNight ? '#ffb147' : '#000000'}
            emissiveIntensity={isNight ? 2.8 : 0}
          />
        </mesh>
        {/* Vertical Illuminated Fin Grilles inside Central Crown (exact match to Photo 03!) */}
        {[-3.2, -1.6, 0, 1.6, 3.2].map((fx, fi) => (
          <mesh key={fi} position={[fx, 5.1, 3.75]}>
            <boxGeometry args={[0.26, 2.0, 0.28]} />
            <meshStandardMaterial
              color="#ebd7b9"
              emissive={isNight ? '#ffba52' : '#000000'}
              emissiveIntensity={isNight ? 2.5 : 0}
            />
          </mesh>
        ))}

        {/* West & East Wing Crowns + Glowing Vertical Fin Grilles */}
        {[-10.6, 10.6].map((wx, wi) => (
          <group key={wi} position={[wx, 2.2, 1.8]}>
            <mesh castShadow>
              <boxGeometry args={[9.4, 3.4, 15.8]} />
              <meshStandardMaterial color={isNight ? '#3d3832' : '#dfd7ca'} roughness={0.62} />
            </mesh>
            {/* Glowing Crown Rim */}
            <mesh position={[0, 1.82, 0]}>
              <boxGeometry args={[9.7, 0.34, 16.1]} />
              <meshStandardMaterial
                color="#f5dec0"
                emissive={isNight ? '#ffb147' : '#000000'}
                emissiveIntensity={isNight ? 2.6 : 0}
              />
            </mesh>
            {/* Vertical Fin Louvres on Front & Back of Wing Crowns */}
            {[-3.0, -1.5, 0, 1.5, 3.0].map((lx, li) => (
              <React.Fragment key={li}>
                <mesh position={[lx, 1.0, 7.96]}>
                  <boxGeometry args={[0.22, 1.45, 0.24]} />
                  <meshStandardMaterial
                    color="#ebd7b9"
                    emissive={isNight ? '#ffba52' : '#000000'}
                    emissiveIntensity={isNight ? 2.4 : 0}
                  />
                </mesh>
                <mesh position={[lx, 1.0, -7.96]}>
                  <boxGeometry args={[0.22, 1.45, 0.24]} />
                  <meshStandardMaterial
                    color="#ebd7b9"
                    emissive={isNight ? '#ffba52' : '#000000'}
                    emissiveIntensity={isNight ? 2.4 : 0}
                  />
                </mesh>
              </React.Fragment>
            ))}
          </group>
        ))}
      </group>

      {/* Full-Height Warm-Gold Vertical LED Architectural Strips (Photo 03 Signature Feature!) */}
      {ledStripCorners.map(([lx, lz], idx) => (
        <mesh key={idx} position={[lx, bodyCenterY + 1.8, lz]}>
          <boxGeometry args={[0.22, bodyHeight + 3.8, 0.22]} />
          <meshStandardMaterial
            color={isNight ? '#ffdca8' : '#d6cab8'}
            emissive={isNight ? '#ffab3d' : '#000000'}
            emissiveIntensity={isNight ? 2.9 : 0}
            roughness={0.35}
          />
        </mesh>
      ))}

      {/* ================= 3D 选中 / 悬停具体楼层与户号高亮框 ================= */}
      {activeHighlight && (
        <group>
          {activeHighlight.floor === 1 ? (
            <mesh position={[0, tower.pilotisHeight / 2, 0.4]}>
              <boxGeometry args={[31.4, tower.pilotisHeight + 0.3, 25.4]} />
              <meshBasicMaterial
                color={activeHighlight.isSelected ? '#f2c16b' : '#6fdcbf'}
                transparent
                opacity={activeHighlight.isSelected ? 0.36 : 0.22}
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
                    <boxGeometry args={[blk.size[0] + 0.65, tower.floorHeight + 0.35, blk.size[1] + 0.65]} />
                    <meshStandardMaterial
                      color={activeHighlight.isSelected ? '#ffcb70' : '#6ee2c3'}
                      emissive={activeHighlight.isSelected ? '#ffb647' : '#3ec9a7'}
                      emissiveIntensity={1.6}
                      transparent
                      opacity={activeHighlight.isSelected ? 0.58 : 0.35}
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
        <Html position={[0, roofBaseY + 11.5, 0]} center distanceFactor={280} zIndexRange={[10, 0]}>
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
