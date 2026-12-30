import React, { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import {
  getAsphaltRoadTexture,
  getContextBuildingTextures,
  getMountainDetailTexture,
  getStadiumPitchTexture,
  getWaterNormalTexture,
} from './proceduralTextures';
import { FacilityPOI } from '../data/communityData';

interface ChiwanEnvironmentProps {
  isNight: boolean;
  showLabels: boolean;
  selectedFacilityId: string | null;
  onSelectFacility: (id: string) => void;
  facilities: FacilityPOI[];
}

function sampleMountainHeight(x: number, z: number): number {
  const boundaryZ = -95 - 0.45 * x;
  const distNorth = boundaryZ - z;
  if (distNorth <= 0) return 0;

  const ramp = Math.pow(Math.min(distNorth / 340, 1.35), 1.42) * 145;
  const mainPeak =
    68 * Math.exp(-((x + 45) * (x + 45)) / (2 * 220 * 220) - ((z + 360) * (z + 360)) / (2 * 165 * 165));
  const westRidge =
    54 * Math.exp(-((x + 290) * (x + 290)) / (2 * 185 * 185) - ((z + 230) * (z + 230)) / (2 * 155 * 155));
  const eastShoulder =
    42 * Math.exp(-((x - 240) * (x - 240)) / (2 * 195 * 195) - ((z + 390) * (z + 390)) / (2 * 150 * 150));

  const detail =
    Math.sin(x * 0.021 + z * 0.017) * 6.5 +
    Math.cos(x * 0.043 - z * 0.031) * 3.8 +
    Math.sin(x * 0.085 + z * 0.075) * 1.6;

  const fade = Math.min(1, distNorth / 28);
  return Math.max(0, (ramp + mainPeak + westRidge + eastShoulder + detail * fade) * Math.min(1, distNorth / 18));
}

export const ChiwanEnvironment: React.FC<ChiwanEnvironmentProps> = ({
  isNight,
  showLabels,
  selectedFacilityId,
  onSelectFacility,
}) => {
  const seaMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const trainRef = useRef<THREE.Group>(null);
  const carsEastRef = useRef<THREE.Group>(null);
  const carsWestRef = useRef<THREE.Group>(null);

  const mountainDetailTex = useMemo(() => getMountainDetailTexture(), []);
  const seaNormalTex = useMemo(() => {
    const t = getWaterNormalTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(42, 28);
    return t;
  }, []);

  const contextBldgTex = useMemo(() => getContextBuildingTextures(), []);

  // Build Chiwan Mountain geometry + 1,750 blended fine-grained forest canopy clusters (no giant spheres!)
  const { mountainGeo, treeMatrices } = useMemo(() => {
    const width = 1560;
    const depth = 780;
    const segX = 148;
    const segZ = 88;
    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0, -400);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cLow = new THREE.Color('#34683b');
    const cMid = new THREE.Color('#275430');
    const cHigh = new THREE.Color('#3c7344');
    const cFoothill = new THREE.Color('#52704c');
    const tmp = new THREE.Color();

    const matrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    let s = 9001;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      const h = sampleMountainHeight(vx, vz);
      pos.setY(i, h - 0.3);

      if (h < 4) {
        tmp.copy(cLow).lerp(cFoothill, 0.35);
      } else if (h < 68) {
        tmp.copy(cLow).lerp(cMid, (h - 4) / 64);
      } else {
        tmp.copy(cMid).lerp(cHigh, Math.min(1, (h - 68) / 110));
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;

      // Dense, realistic-scale mountain canopy clusters embedded into slope
      if (h > 3.5 && h < 165 && vx > -480 && vx < 480 && vz > -560 && rnd() < 0.45) {
        const jx = vx + (rnd() - 0.5) * 8;
        const jz = vz + (rnd() - 0.5) * 8;
        const jh = sampleMountainHeight(jx, jz);
        if (jh > 3.2) {
          const sc = 0.65 + rnd() * 0.65;
          dummy.position.set(jx, jh + 1.4 * sc, jz);
          dummy.rotation.set((rnd() - 0.5) * 0.2, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.2);
          dummy.scale.set(sc * 1.25, sc * 0.85, sc * 1.2);
          dummy.updateMatrix();
          matrices.push(dummy.matrix.clone());
        }
      }
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return { mountainGeo: geo, treeMatrices: matrices };
  }, []);

  const forestRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!forestRef.current) return;
    treeMatrices.forEach((mat, idx) => {
      forestRef.current!.setMatrixAt(idx, mat);
    });
    forestRef.current.instanceMatrix.needsUpdate = true;
  }, [treeMatrices]);

  const roadTexMain = useMemo(() => {
    const t = getAsphaltRoadTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(38, 1);
    return t;
  }, []);

  const roadTexBranch = useMemo(() => {
    const t = getAsphaltRoadTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(14, 1);
    return t;
  }, []);

  const pitchTex = useMemo(() => getStadiumPitchTexture(), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    seaNormalTex.offset.set(t * 0.012, t * 0.008);
    if (trainRef.current) {
      const cycle = ((t * 28) % 640) - 240;
      trainRef.current.position.x = cycle;
    }
    if (carsEastRef.current) {
      carsEastRef.current.position.x = ((t * 18) % 520) - 260;
    }
    if (carsWestRef.current) {
      carsWestRef.current.position.x = 260 - ((t * 16) % 520);
    }
  });

  const westUrbanBlocks = useMemo(
    () => [
      { pos: [-235, 24, 30] as [number, number, number], size: [34, 48, 26] as [number, number, number] },
      { pos: [-285, 32, 65] as [number, number, number], size: [32, 64, 28] as [number, number, number] },
      { pos: [-248, 20, 102] as [number, number, number], size: [42, 40, 24] as [number, number, number] },
      { pos: [-330, 42, 18] as [number, number, number], size: [30, 84, 30] as [number, number, number] },
      { pos: [-345, 38, -32] as [number, number, number], size: [28, 76, 28] as [number, number, number] },
      { pos: [-218, 15, -36] as [number, number, number], size: [36, 30, 22] as [number, number, number] },
    ],
    []
  );

  const eastTodTowers = useMemo(
    () => [
      { pos: [370, 62, -25] as [number, number, number], size: [28, 124, 26] as [number, number, number], label: 'D地块商品房' },
      { pos: [412, 68, -42] as [number, number, number], size: [28, 136, 26] as [number, number, number] },
      { pos: [396, 58, 26] as [number, number, number], size: [28, 116, 26] as [number, number, number] },
      { pos: [442, 64, 15] as [number, number, number], size: [28, 128, 26] as [number, number, number] },
      { pos: [485, 70, -75] as [number, number, number], size: [30, 140, 28] as [number, number, number], label: 'G/H地块建筑群' },
      { pos: [532, 65, -45] as [number, number, number], size: [30, 130, 28] as [number, number, number] },
      { pos: [515, 56, 12] as [number, number, number], size: [28, 112, 26] as [number, number, number] },
    ],
    []
  );

  return (
    <group name="chiwan-environment">
      {/* Base Urban Ground Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.15, 0]} receiveShadow>
        <planeGeometry args={[2800, 2400]} />
        <meshStandardMaterial color={isNight ? '#131a22' : '#c6cbc2'} roughness={0.9} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[40, -0.05, 20]} receiveShadow>
        <planeGeometry args={[1280, 580]} />
        <meshStandardMaterial color={isNight ? '#1a222c' : '#bcc2ba'} roughness={0.88} />
      </mesh>

      {/* Chiwan Mountain Real Topographic Mesh with Dappled Forest Canopy Texture */}
      <mesh
        geometry={mountainGeo}
        receiveShadow
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('chiwan-mountain');
        }}
      >
        <meshStandardMaterial
          map={mountainDetailTex}
          vertexColors
          roughness={0.86}
          metalness={0.02}
          emissive={selectedFacilityId === 'chiwan-mountain' ? '#1f4d36' : '#000000'}
          emissiveIntensity={0.35}
        />
      </mesh>

      {/* Instanced Subtropical Forest Canopy Embedded Naturally on Chiwan Mountain */}
      <instancedMesh
        ref={forestRef}
        args={[undefined, undefined, treeMatrices.length]}
        castShadow
        receiveShadow
      >
        <icosahedronGeometry args={[3.1, 1]} />
        <meshStandardMaterial color={isNight ? '#163320' : '#316939'} roughness={0.85} />
      </instancedMesh>

      {/* South Coastline Promenade, Seawall & Normal-Mapped Rippling Lingdingyang Sea */}
      <group>
        <mesh position={[60, 0.7, 205]} receiveShadow>
          <boxGeometry args={[1900, 1.8, 46]} />
          <meshStandardMaterial color={isNight ? '#222b36' : '#b4bcc4'} roughness={0.78} />
        </mesh>

        {/* Waterfront Stone Seawall Coping */}
        <mesh position={[60, 1.75, 227.5]} receiveShadow>
          <boxGeometry args={[1900, 0.45, 1.8]} />
          <meshStandardMaterial color={isNight ? '#3c4552' : '#dce1e6'} roughness={0.6} />
        </mesh>

        {/* Coastal Green Park Belt */}
        <mesh position={[60, 1.5, 188]} receiveShadow>
          <boxGeometry args={[1450, 0.3, 15]} />
          <meshStandardMaterial color={isNight ? '#1d3d2b' : '#538e4d'} roughness={0.85} />
        </mesh>

        {/* Normal-Mapped Shimmering Lingdingyang / Chiwan Bay Ocean */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[60, -0.02, 1020]}>
          <planeGeometry args={[2800, 1600]} />
          <meshPhysicalMaterial
            ref={seaMatRef}
            normalMap={seaNormalTex}
            normalScale={new THREE.Vector2(0.42, 0.42)}
            color={isNight ? '#081a2e' : '#165a7a'}
            roughness={0.11}
            metalness={0.28}
            clearcoat={0.95}
            clearcoatRoughness={0.1}
            envMapIntensity={1.55}
          />
        </mesh>

        {/* Distant Island Silhouettes across Lingdingyang (Nei Lingding / Dachan Island) */}
        <mesh position={[-280, 18, 1250]} scale={[3.4, 0.55, 1.2]}>
          <coneGeometry args={[65, 90, 7]} />
          <meshStandardMaterial color={isNight ? '#0e1e33' : '#7ea3b8'} roughness={0.95} />
        </mesh>
        <mesh position={[420, 14, 1380]} scale={[4.2, 0.45, 1.3]}>
          <coneGeometry args={[55, 80, 7]} />
          <meshStandardMaterial color={isNight ? '#0e1e33' : '#86aabF'} roughness={0.95} />
        </mesh>

        {/* Detailed Chiwan Container Port Gantry Cranes & Container Stacks */}
        {[-225, -150, -75].map((cx, idx) => (
          <group key={idx} position={[cx, 1.4, 222]}>
            {/* A-Frame Port Gantry Legs */}
            <mesh position={[-1.4, 16, -3]} castShadow>
              <boxGeometry args={[1.1, 32, 1.2]} />
              <meshStandardMaterial color="#c94a3c" roughness={0.55} />
            </mesh>
            <mesh position={[1.4, 16, -3]} castShadow>
              <boxGeometry args={[1.1, 32, 1.2]} />
              <meshStandardMaterial color="#c94a3c" roughness={0.55} />
            </mesh>
            <mesh position={[-1.4, 16, 4]} castShadow>
              <boxGeometry args={[1.1, 32, 1.2]} />
              <meshStandardMaterial color="#c94a3c" roughness={0.55} />
            </mesh>
            <mesh position={[1.4, 16, 4]} castShadow>
              <boxGeometry args={[1.1, 32, 1.2]} />
              <meshStandardMaterial color="#c94a3c" roughness={0.55} />
            </mesh>
            {/* Horizontal Seaward Boom */}
            <mesh position={[0, 28.5, 16]} rotation={[0.06, 0, 0]}>
              <boxGeometry args={[3.2, 1.8, 48]} />
              <meshStandardMaterial color="#e3e7ec" roughness={0.48} />
            </mesh>
            {/* Multi-Colored Shipping Container Stacks */}
            <mesh position={[24, 3.2, -5]} castShadow>
              <boxGeometry args={[18, 6.4, 7.5]} />
              <meshStandardMaterial color={idx % 2 === 0 ? '#2b6194' : '#b85a38'} roughness={0.7} />
            </mesh>
            <mesh position={[22, 8.2, -5]} castShadow>
              <boxGeometry args={[12, 3.6, 7.4]} />
              <meshStandardMaterial color={idx % 2 === 0 ? '#378269' : '#c78c3c'} roughness={0.7} />
            </mesh>
          </group>
        ))}

        {/* Container Cargo Ship on Chiwan Bay */}
        <group position={[165, 0.2, 470]} rotation={[0, 0.12, 0]}>
          <mesh position={[0, 4, 0]}>
            <boxGeometry args={[94, 8, 20]} />
            <meshStandardMaterial color="#253445" roughness={0.62} />
          </mesh>
          <mesh position={[-30, 13.5, 0]}>
            <boxGeometry args={[14, 12, 16]} />
            <meshStandardMaterial
              color="#edf1f5"
              emissive={isNight ? '#ffd48a' : '#000000'}
              emissiveIntensity={isNight ? 0.9 : 0}
            />
          </mesh>
          <mesh position={[12, 10.5, 0]}>
            <boxGeometry args={[50, 6.5, 16]} />
            <meshStandardMaterial color="#ba563c" roughness={0.72} />
          </mesh>
        </group>
      </group>

      {/* Arterial Road Network + Animated Vehicles & Warm Night Streetlamps */}
      <group name="road-network">
        <mesh rotation={[-Math.PI / 2, 0, 0.11]} position={[35, 0.08, 128]} receiveShadow>
          <planeGeometry args={[1180, 25]} />
          <meshStandardMaterial map={roadTexMain} roughness={0.8} />
        </mesh>

        {/* Animated Traffic along Chiwan Road */}
        <group position={[35, 0.65, 128]} rotation={[0, 0.11, 0]}>
          <group ref={carsEastRef}>
            {[-90, 25, 145].map((cx, ci) => (
              <group key={ci} position={[cx, 0, 4.2]}>
                <mesh castShadow>
                  <boxGeometry args={[4.4, 1.35, 1.9]} />
                  <meshStandardMaterial color={ci === 1 ? '#e3e7ed' : '#3a4654'} metalness={0.5} roughness={0.3} />
                </mesh>
                {isNight && (
                  <mesh position={[2.3, 0, 0]}>
                    <boxGeometry args={[0.3, 0.4, 1.5]} />
                    <meshBasicMaterial color="#fff3cc" />
                  </mesh>
                )}
              </group>
            ))}
          </group>
          <group ref={carsWestRef}>
            {[-120, 10, 160].map((cx, ci) => (
              <group key={ci} position={[cx, 0, -4.2]}>
                <mesh castShadow>
                  <boxGeometry args={[4.4, 1.35, 1.9]} />
                  <meshStandardMaterial color={ci === 0 ? '#8c3b32' : '#cfd6de'} metalness={0.5} roughness={0.3} />
                </mesh>
                {isNight && (
                  <mesh position={[2.3, 0, 0]}>
                    <boxGeometry args={[0.3, 0.4, 1.5]} />
                    <meshBasicMaterial color="#ff4a3d" />
                  </mesh>
                )}
              </group>
            ))}
          </group>
        </group>

        <mesh rotation={[-Math.PI / 2, 0, 0.52]} position={[-42, 0.1, -98]} receiveShadow>
          <planeGeometry args={[315, 13.5]} />
          <meshStandardMaterial map={roadTexBranch} roughness={0.82} />
        </mesh>

        <mesh rotation={[-Math.PI / 2, 0, 1.22]} position={[-142, 0.1, 56]} receiveShadow>
          <planeGeometry args={[215, 14]} />
          <meshStandardMaterial map={roadTexBranch} roughness={0.82} />
        </mesh>

        <mesh rotation={[-Math.PI / 2, 0, -1.18]} position={[136, 0.1, -12]} receiveShadow>
          <planeGeometry args={[250, 13.5]} />
          <meshStandardMaterial map={roadTexBranch} roughness={0.82} />
        </mesh>

        {Array.from({ length: 16 }).map((_, idx) => {
          const lx = -220 + idx * 38;
          const lz = 138 - (lx - 35) * 0.11;
          return (
            <group key={idx} position={[lx, 0, lz]}>
              <mesh position={[0, 4.5, 0]}>
                <cylinderGeometry args={[0.14, 0.2, 9, 6]} />
                <meshStandardMaterial color="#4a525d" metalness={0.6} roughness={0.4} />
              </mesh>
              <mesh position={[0, 9.1, -1.1]}>
                <boxGeometry args={[0.8, 0.25, 2.4]} />
                <meshStandardMaterial
                  color="#f6e7c8"
                  emissive={isNight ? '#ffbe63' : '#000000'}
                  emissiveIntensity={isNight ? 3.2 : 0}
                />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Shenzhen Metro Line 12 — 左炮台东站 */}
      <group
        position={[192, 0, 118]}
        rotation={[0, 0.11, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('zuopaotai-metro');
        }}
      >
        <mesh position={[-22, 2.4, -4]} castShadow receiveShadow>
          <boxGeometry args={[16, 4.8, 8.5]} />
          <meshPhysicalMaterial
            color={isNight ? '#1f5c50' : '#3a7568'}
            emissive={isNight ? '#289e78' : '#000000'}
            emissiveIntensity={isNight ? 0.45 : 0}
            transparent
            opacity={0.84}
            roughness={0.12}
            metalness={0.3}
          />
        </mesh>
        <mesh position={[-22, 5.05, -4]} castShadow>
          <boxGeometry args={[18.8, 0.55, 10.6]} />
          <meshStandardMaterial
            color="#262e38"
            emissive={selectedFacilityId === 'zuopaotai-metro' || isNight ? '#2ebd85' : '#000000'}
            emissiveIntensity={selectedFacilityId === 'zuopaotai-metro' ? 1.4 : 0.65}
          />
        </mesh>

        <mesh position={[18, 2.3, 2]} castShadow>
          <boxGeometry args={[15, 4.6, 8]} />
          <meshPhysicalMaterial color="#3a7568" transparent opacity={0.8} roughness={0.15} />
        </mesh>
        <mesh position={[18, 4.8, 2]}>
          <boxGeometry args={[17.5, 0.5, 9.8]} />
          <meshStandardMaterial color="#262e38" />
        </mesh>

        <mesh position={[-40, 0.16, 12]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[520, 3.2]} />
          <meshBasicMaterial
            color="#9670d6"
            transparent
            opacity={selectedFacilityId === 'zuopaotai-metro' ? 0.65 : isNight ? 0.36 : 0.16}
          />
        </mesh>
        <group ref={trainRef} position={[0, 0.45, 12]}>
          <mesh>
            <boxGeometry args={[42, 0.6, 2.4]} />
            <meshStandardMaterial
              color="#c4a3ff"
              emissive="#a678f5"
              emissiveIntensity={isNight ? 2.4 : 0.7}
              transparent
              opacity={0.8}
            />
          </mesh>
        </group>
      </group>

      {/* Plot C Nine-Year School (Detailed Classroom Facades, Bleacher Canopy, Basketball Hoops & Stadium) */}
      <group
        name="plot-c-school"
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('c-plot-school');
        }}
      >
        <group position={[184, 0.35, 2]} rotation={[0, 0.22, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[86, 168]} />
            <meshStandardMaterial map={pitchTex} roughness={0.76} />
          </mesh>
          {/* Covered Spectator Stand Canopy on West Side of Track */}
          <mesh position={[-40, 4.2, 0]} castShadow>
            <boxGeometry args={[6.5, 6.8, 46]} />
            <meshStandardMaterial color="#e8e2d7" roughness={0.6} />
          </mesh>
          <mesh position={[-38.5, 8.2, 0]} rotation={[0, 0, -0.15]} castShadow>
            <boxGeometry args={[9.5, 0.45, 48]} />
            <meshStandardMaterial color="#f5f2eb" roughness={0.45} />
          </mesh>
          {[-48, 48].map((gz, gi) => (
            <mesh key={gi} position={[0, 1.4, gz]}>
              <boxGeometry args={[7.4, 2.6, 0.3]} />
              <meshStandardMaterial color="#f5f7fa" wireframe />
            </mesh>
          ))}
        </group>

        {[38, 69].map((bz, bi) => (
          <group key={bi} position={[146, 0.38, bz]} rotation={[0, 0.28, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[19, 30]} />
              <meshStandardMaterial color="#2a64a8" roughness={0.72} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
              <planeGeometry args={[15, 26]} />
              <meshStandardMaterial color="#3c82cf" roughness={0.68} />
            </mesh>
            {/* Basketball Backboards */}
            {[-12.5, 12.5].map((hz, hi) => (
              <mesh key={hi} position={[0, 2.8, hz]} castShadow>
                <boxGeometry args={[1.8, 1.2, 0.15]} />
                <meshStandardMaterial color="#f2f5f8" />
              </mesh>
            ))}
          </group>
        ))}

        <group position={[268, 0, 16]} rotation={[0, 0.14, 0]}>
          <mesh position={[0, 9, 0]} castShadow receiveShadow>
            <boxGeometry args={[20, 18, 108]} />
            <meshStandardMaterial
              map={contextBldgTex.map}
              color="#cf8663"
              roughness={0.62}
              emissiveMap={isNight ? contextBldgTex.emissiveMap : null}
              emissive={isNight ? new THREE.Color('#ffd394') : new THREE.Color('#000000')}
              emissiveIntensity={isNight ? 0.55 : 0}
            />
          </mesh>
          <mesh position={[0, 18.3, 0]}>
            <boxGeometry args={[18, 0.6, 104]} />
            <meshStandardMaterial color="#4e8c45" roughness={0.86} />
          </mesh>

          {[
            { pos: [-26, 8, -36] as [number, number, number], rot: 0.28, len: 52 },
            { pos: [-24, 8, 6] as [number, number, number], rot: -0.22, len: 48 },
            { pos: [26, 8, -24] as [number, number, number], rot: -0.26, len: 54 },
            { pos: [26, 8, 26] as [number, number, number], rot: 0.2, len: 54 },
            { pos: [0, 7, 58] as [number, number, number], rot: 1.52, len: 68 },
          ].map((wing, wi) => (
            <group key={wi} position={wing.pos} rotation={[0, wing.rot, 0]}>
              <mesh castShadow receiveShadow>
                <boxGeometry args={[wing.len, 16, 15]} />
                <meshStandardMaterial
                  map={contextBldgTex.map}
                  color={wi % 2 === 0 ? '#dfd0ba' : '#cc7d58'}
                  roughness={0.6}
                  emissiveMap={isNight ? contextBldgTex.emissiveMap : null}
                  emissive={
                    selectedFacilityId === 'c-plot-school'
                      ? new THREE.Color('#4f3c22')
                      : isNight
                      ? new THREE.Color('#ffd394')
                      : new THREE.Color('#000000')
                  }
                  emissiveIntensity={isNight ? 0.55 : 0.3}
                />
              </mesh>
              <mesh position={[0, 8.3, 0]}>
                <boxGeometry args={[wing.len - 2.5, 0.5, 12.8]} />
                <meshStandardMaterial color="#55944b" roughness={0.85} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* East TOD Context: Windowed D / G / H Plots & Cultural Center */}
      <group name="east-tod-plots">
        <mesh position={[450, 3.2, -18]} receiveShadow castShadow>
          <boxGeometry args={[230, 6.4, 175]} />
          <meshStandardMaterial color={isNight ? '#242d38' : '#d2cec6'} roughness={0.78} />
        </mesh>
        <mesh position={[445, 11, -72]} castShadow>
          <boxGeometry args={[56, 15, 42]} />
          <meshPhysicalMaterial
            color={isNight ? '#2d455c' : '#dce5ee'}
            roughness={0.18}
            metalness={0.25}
            transparent
            opacity={0.86}
          />
        </mesh>
        {eastTodTowers.map((tw, idx) => (
          <group key={idx} position={tw.pos}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={tw.size} />
              <meshStandardMaterial
                map={contextBldgTex.map}
                emissiveMap={isNight ? contextBldgTex.emissiveMap : null}
                emissive={isNight ? new THREE.Color('#ffffff') : new THREE.Color('#000000')}
                emissiveIntensity={isNight ? 0.6 : 0}
                color={isNight ? '#8796a8' : '#ebe6dc'}
                roughness={0.42}
                metalness={0.16}
                transparent
                opacity={0.88}
              />
            </mesh>
            {/* Rooftop Crown Trim on D/G/H Towers */}
            <mesh position={[0, tw.size[1] / 2 + 1.5, 0]}>
              <boxGeometry args={[tw.size[0] * 0.86, 3.0, tw.size[2] * 0.86]} />
              <meshStandardMaterial
                color={isNight ? '#3c4754' : '#ded8cc'}
                emissive={isNight ? '#ffba59' : '#000000'}
                emissiveIntensity={isNight ? 0.45 : 0}
              />
            </mesh>
            {showLabels && tw.label && (
              <Html position={[0, tw.size[1] / 2 + 11, 0]} center distanceFactor={360} zIndexRange={[8, 0]}>
                <div className="scene-context-chip">{tw.label}</div>
              </Html>
            )}
          </group>
        ))}
      </group>

      {/* West Existing Chiwan Urban Neighborhood with Textured Windows */}
      <group name="west-chiwan-blocks">
        {westUrbanBlocks.map((b, idx) => (
          <mesh key={idx} position={b.pos} castShadow receiveShadow>
            <boxGeometry args={b.size} />
            <meshStandardMaterial
              map={contextBldgTex.map}
              emissiveMap={isNight ? contextBldgTex.emissiveMap : null}
              emissive={isNight ? new THREE.Color('#ffffff') : new THREE.Color('#000000')}
              emissiveIntensity={isNight ? 0.55 : 0}
              color={isNight ? '#7a8694' : '#ded9d0'}
              roughness={0.62}
            />
          </mesh>
        ))}
      </group>

      {/* Floating Geographic Context Labels */}
      {showLabels && (
        <>
          <Html position={[-20, 125, -280]} center distanceFactor={420} zIndexRange={[8, 0]}>
            <button
              type="button"
              className="scene-landmark-tag scene-landmark-mountain"
              onClick={() => onSelectFacility('chiwan-mountain')}
            >
              赤湾山生态山体
            </button>
          </Html>
          <Html position={[192, 16, 124]} center distanceFactor={340} zIndexRange={[8, 0]}>
            <button
              type="button"
              className="scene-landmark-tag scene-landmark-metro"
              onClick={() => onSelectFacility('zuopaotai-metro')}
            >
              12号线 · 左炮台东站
            </button>
          </Html>
          <Html position={[235, 36, 12]} center distanceFactor={360} zIndexRange={[8, 0]}>
            <button
              type="button"
              className="scene-landmark-tag"
              onClick={() => onSelectFacility('c-plot-school')}
            >
              C地块九年制学校（含运动场）
            </button>
          </Html>
          <Html position={[15, 10, 255]} center distanceFactor={440} zIndexRange={[8, 0]}>
            <div className="scene-context-chip">赤湾港商业圈 · 远眺伶仃洋海景</div>
          </Html>
          <Html position={[-35, 3, 134]} center distanceFactor={300} zIndexRange={[8, 0]}>
            <div className="scene-road-label">赤湾路</div>
          </Html>
          <Html position={[-148, 3, 45]} center distanceFactor={300} zIndexRange={[8, 0]}>
            <div className="scene-road-label">营盘街（规划）</div>
          </Html>
          <Html position={[-55, 6, -98]} center distanceFactor={300} zIndexRange={[8, 0]}>
            <div className="scene-road-label">威武街（规划）</div>
          </Html>
        </>
      )}
    </group>
  );
};
