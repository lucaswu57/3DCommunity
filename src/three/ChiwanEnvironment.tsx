import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { getAsphaltRoadTexture, getStadiumPitchTexture } from './proceduralTextures';
import { FacilityPOI } from '../data/communityData';

interface ChiwanEnvironmentProps {
  isNight: boolean;
  showLabels: boolean;
  selectedFacilityId: string | null;
  onSelectFacility: (id: string) => void;
  facilities: FacilityPOI[];
}

// Compute realistic Chiwan Mountain elevation north/northwest of A-plot
function sampleMountainHeight(x: number, z: number): number {
  // Weiwu Street runs diagonally from (-175, -18) to (+145, -165)
  // Line normal distance north of Weiwu Street:
  // Slope of Weiwu St: dz/dx = (-165 - (-18)) / (145 - (-175)) = -147 / 320 ≈ -0.46
  const boundaryZ = -95 - 0.45 * x;
  const distNorth = boundaryZ - z; // > 0 means inside mountain north of Weiwu St

  if (distNorth <= 0) return 0;

  // Smooth foothill ramp + layered peaks matching Chiwan Mountain & Xiaonanshan (up to ~195m in scene)
  const ramp = Math.pow(Math.min(distNorth / 340, 1.35), 1.42) * 145;
  const mainPeak =
    68 * Math.exp(-((x + 45) * (x + 45)) / (2 * 220 * 220) - ((z + 360) * (z + 360)) / (2 * 165 * 165));
  const westRidge =
    54 * Math.exp(-((x + 290) * (x + 290)) / (2 * 185 * 185) - ((z + 230) * (z + 230)) / (2 * 155 * 155));
  const eastShoulder =
    42 * Math.exp(-((x - 240) * (x - 240)) / (2 * 195 * 195) - ((z + 390) * (z + 390)) / (2 * 150 * 150));

  // Multi-frequency ridge undulation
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

  // Build Chiwan Mountain geometry + vertex coloring + instanced forest trees
  const { mountainGeo, treeMatrices, treeScales } = useMemo(() => {
    const width = 1500;
    const depth = 760;
    const segX = 128;
    const segZ = 76;
    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    // Shift center to (0, 0, -395) so Z spans [-775, -15]
    geo.translate(0, 0, -395);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cLow = new THREE.Color('#2f5e37');
    const cMid = new THREE.Color('#224d2d');
    const cHigh = new THREE.Color('#356a3e');
    const cRock = new THREE.Color('#5f665c');
    const tmp = new THREE.Color();

    const matrices: THREE.Matrix4[] = [];
    const scales: number[] = [];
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
      pos.setY(i, h - 0.35);

      if (h < 3) {
        tmp.copy(cLow).lerp(cRock, 0.25);
      } else if (h < 65) {
        tmp.copy(cLow).lerp(cMid, (h - 3) / 62);
      } else {
        tmp.copy(cMid).lerp(cHigh, Math.min(1, (h - 65) / 110));
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;

      // Scatter dense forest trees along visible south slope of Chiwan Mountain
      if (h > 4 && h < 155 && vx > -460 && vx < 460 && vz > -560 && rnd() < 0.32) {
        const jx = vx + (rnd() - 0.5) * 9;
        const jz = vz + (rnd() - 0.5) * 9;
        const jh = sampleMountainHeight(jx, jz);
        if (jh > 3.5) {
          const sc = 0.85 + rnd() * 0.95;
          dummy.position.set(jx, jh + 2.8 * sc, jz);
          dummy.rotation.y = rnd() * Math.PI * 2;
          dummy.scale.set(sc, sc * (0.9 + rnd() * 0.35), sc);
          dummy.updateMatrix();
          matrices.push(dummy.matrix.clone());
          scales.push(sc);
        }
      }
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return { mountainGeo: geo, treeMatrices: matrices, treeScales: scales };
  }, []);

  const forestRef = useRef<THREE.InstancedMesh>(null);
  React.useLayoutEffect(() => {
    if (!forestRef.current) return;
    treeMatrices.forEach((mat, idx) => {
      forestRef.current!.setMatrixAt(idx, mat);
    });
    forestRef.current.instanceMatrix.needsUpdate = true;
  }, [treeMatrices]);

  const roadTexMain = useMemo(() => {
    const t = getAsphaltRoadTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(36, 1);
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
    if (trainRef.current) {
      // Subtle Line 12 metro light shuttle gliding along Chiwan Rd toward Zuopaotai East Station
      const cycle = ((t * 28) % 640) - 240;
      trainRef.current.position.x = cycle;
    }
    if (seaMatRef.current) {
      seaMatRef.current.roughness = 0.16 + Math.sin(t * 0.8) * 0.02;
    }
  });

  // Contextual surrounding urban buildings (West Chiwan neighborhood & East D/G/H TOD plots)
  const westUrbanBlocks = useMemo(
    () => [
      { pos: [-235, 24, 30] as [number, number, number], size: [34, 48, 26] as [number, number, number], color: '#c4bfb6' },
      { pos: [-285, 32, 65] as [number, number, number], size: [32, 64, 28] as [number, number, number], color: '#bab5ac' },
      { pos: [-248, 20, 102] as [number, number, number], size: [42, 40, 24] as [number, number, number], color: '#c9c2b8' },
      { pos: [-330, 42, 18] as [number, number, number], size: [30, 84, 30] as [number, number, number], color: '#cfd4d8' },
      { pos: [-345, 38, -32] as [number, number, number], size: [28, 76, 28] as [number, number, number], color: '#c8cdd2' },
      { pos: [-218, 15, -36] as [number, number, number], size: [36, 30, 22] as [number, number, number], color: '#beb8ae' },
    ],
    []
  );

  // ShenTie XiFu D / G / H residential & cultural center plots to the East (from aerial photo 05)
  const eastTodTowers = useMemo(
    () => [
      // D地块商品房 (<=150m high-rise towers)
      { pos: [370, 62, -25] as [number, number, number], size: [28, 124, 26] as [number, number, number], label: 'D地块商品房' },
      { pos: [412, 68, -42] as [number, number, number], size: [28, 136, 26] as [number, number, number] },
      { pos: [396, 58, 26] as [number, number, number], size: [28, 116, 26] as [number, number, number] },
      { pos: [442, 64, 15] as [number, number, number], size: [28, 128, 26] as [number, number, number] },
      // G地块商品房+人才房 & H地块商品房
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
        <meshStandardMaterial color={isNight ? '#151c24' : '#cbd0c8'} roughness={0.92} />
      </mesh>

      {/* Subtle Ground Urban Grid / Context Apron */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[40, -0.05, 20]} receiveShadow>
        <planeGeometry args={[1250, 560]} />
        <meshStandardMaterial color={isNight ? '#1b232d' : '#bfc5be'} roughness={0.9} />
      </mesh>

      {/* Chiwan Mountain Real Topographic Mesh (North & NW) */}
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
          vertexColors
          roughness={0.88}
          metalness={0.04}
          emissive={selectedFacilityId === 'chiwan-mountain' ? '#1f4d36' : '#000000'}
          emissiveIntensity={0.35}
        />
      </mesh>

      {/* Instanced Subtropical Forest Canopy on Chiwan Mountain */}
      <instancedMesh
        ref={forestRef}
        args={[undefined, undefined, treeMatrices.length]}
        castShadow
        receiveShadow
      >
        <dodecahedronGeometry args={[4.2, 1]} />
        <meshStandardMaterial color={isNight ? '#173322' : '#2d6336'} roughness={0.86} />
      </instancedMesh>

      {/* South Coastline Promenade & Chiwan Port / Lingdingyang Sea (South across Chiwan Rd) */}
      <group position={[0, 0, 0]}>
        {/* Port & Coastal Waterfront Quay Wall */}
        <mesh position={[60, 0.6, 205]} receiveShadow>
          <boxGeometry args={[1900, 1.6, 46]} />
          <meshStandardMaterial color={isNight ? '#212934' : '#aeb6bf'} roughness={0.82} />
        </mesh>

        {/* Port Commercial Promenade Park Strip */}
        <mesh position={[60, 1.45, 188]} receiveShadow>
          <boxGeometry args={[1400, 0.3, 14]} />
          <meshStandardMaterial color={isNight ? '#1d3b2a' : '#588c52'} roughness={0.85} />
        </mesh>

        {/* Lingdingyang / Chiwan Bay Shimmering Sea */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[60, -0.02, 1020]}>
          <planeGeometry args={[2800, 1600]} />
          <meshPhysicalMaterial
            ref={seaMatRef}
            color={isNight ? '#0a1c2e' : '#1b5b7a'}
            roughness={0.16}
            metalness={0.35}
            clearcoat={0.85}
            clearcoatRoughness={0.15}
            reflectivity={0.9}
          />
        </mesh>

        {/* Distant Chiwan Container Port Cranes & Cargo Ship Silhouette (Authentic Chiwan Vista!) */}
        {[-220, -145, -70].map((cx, idx) => (
          <group key={idx} position={[cx, 1.4, 224]}>
            {/* Port Crane Legs & Boom */}
            <mesh position={[0, 16, 0]} castShadow>
              <boxGeometry args={[3.5, 32, 10]} />
              <meshStandardMaterial color="#c6493b" roughness={0.6} />
            </mesh>
            <mesh position={[0, 30, 16]} rotation={[0.12, 0, 0]}>
              <boxGeometry args={[2.4, 2.4, 46]} />
              <meshStandardMaterial color="#d8dde3" roughness={0.5} />
            </mesh>
            {/* Colorful Container Stacks */}
            <mesh position={[24, 4.5, -4]} castShadow>
              <boxGeometry args={[22, 9, 10]} />
              <meshStandardMaterial color={idx % 2 === 0 ? '#2f6599' : '#b85b37'} roughness={0.7} />
            </mesh>
          </group>
        ))}

        {/* Distant Container Vessel on the Bay */}
        <group position={[160, 0.2, 470]} rotation={[0, 0.12, 0]}>
          <mesh position={[0, 4, 0]}>
            <boxGeometry args={[92, 8, 20]} />
            <meshStandardMaterial color="#273646" roughness={0.65} />
          </mesh>
          <mesh position={[-28, 13, 0]}>
            <boxGeometry args={[14, 11, 16]} />
            <meshStandardMaterial
              color="#e6ebf0"
              emissive={isNight ? '#ffd48a' : '#000000'}
              emissiveIntensity={isNight ? 0.5 : 0}
            />
          </mesh>
          <mesh position={[12, 10.5, 0]}>
            <boxGeometry args={[48, 6, 16]} />
            <meshStandardMaterial color="#ba563c" roughness={0.75} />
          </mesh>
        </group>
      </group>

      {/* Arterial Road Network: 赤湾路 (South), 营盘街 (West), 威武街 (NW), 规划市政路 (East), 兴海大道 (Far East) */}
      <group name="road-network">
        {/* 赤湾路 (Chiwan Road - South arterial running WSW to ENE) */}
        <mesh rotation={[-Math.PI / 2, 0, 0.11]} position={[35, 0.08, 128]} receiveShadow>
          <planeGeometry args={[1180, 24]} />
          <meshStandardMaterial map={roadTexMain} roughness={0.82} />
        </mesh>

        {/* 威武街（规划中）along NW mountain edge */}
        <mesh rotation={[-Math.PI / 2, 0, 0.52]} position={[-42, 0.1, -98]} receiveShadow>
          <planeGeometry args={[315, 13]} />
          <meshStandardMaterial map={roadTexBranch} roughness={0.84} />
        </mesh>

        {/* 营盘街（规划中）along West edge */}
        <mesh rotation={[-Math.PI / 2, 0, 1.22]} position={[-142, 0.1, 56]} receiveShadow>
          <planeGeometry args={[210, 14]} />
          <meshStandardMaterial map={roadTexBranch} roughness={0.84} />
        </mesh>

        {/* 规划市政道路 between Plot A and Plot C School */}
        <mesh rotation={[-Math.PI / 2, 0, -1.18]} position={[136, 0.1, -12]} receiveShadow>
          <planeGeometry args={[250, 13]} />
          <meshStandardMaterial map={roadTexBranch} roughness={0.84} />
        </mesh>

        {/* Streetlamps along Chiwan Road (glowing warm amber at night) */}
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
                  emissiveIntensity={isNight ? 2.6 : 0}
                />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Shenzhen Metro Line 12 — 左炮台东站 (Zuopaotai East Station) */}
      <group
        position={[192, 0, 118]}
        rotation={[0, 0.11, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('zuopaotai-metro');
        }}
      >
        {/* Station Exit A Glass Pavilion */}
        <mesh position={[-22, 2.4, -4]} castShadow receiveShadow>
          <boxGeometry args={[16, 4.8, 8.5]} />
          <meshPhysicalMaterial
            color={isNight ? '#1f4f46' : '#3a6e63'}
            transparent
            opacity={0.82}
            roughness={0.18}
            metalness={0.3}
          />
        </mesh>
        <mesh position={[-22, 5.0, -4]} castShadow>
          <boxGeometry args={[18.5, 0.55, 10.5]} />
          <meshStandardMaterial
            color="#2b333d"
            emissive={selectedFacilityId === 'zuopaotai-metro' || isNight ? '#2ebd85' : '#000000'}
            emissiveIntensity={selectedFacilityId === 'zuopaotai-metro' ? 0.9 : 0.35}
          />
        </mesh>

        {/* Station Concourse Plaza & Exit B */}
        <mesh position={[18, 2.3, 2]} castShadow>
          <boxGeometry args={[15, 4.6, 8]} />
          <meshPhysicalMaterial color="#3a6e63" transparent opacity={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[18, 4.8, 2]}>
          <boxGeometry args={[17.5, 0.5, 9.8]} />
          <meshStandardMaterial color="#2b333d" />
        </mesh>

        {/* Line 12 Translucent Alignment Ribbon + Animated Train Light along Chiwan Rd */}
        <mesh position={[-40, 0.16, 12]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[520, 3.2]} />
          <meshBasicMaterial
            color="#8f68c9"
            transparent
            opacity={selectedFacilityId === 'zuopaotai-metro' ? 0.65 : isNight ? 0.32 : 0.16}
          />
        </mesh>
        <group ref={trainRef} position={[0, 0.45, 12]}>
          <mesh>
            <boxGeometry args={[42, 0.6, 2.4]} />
            <meshStandardMaterial
              color="#b18cf0"
              emissive="#a678f5"
              emissiveIntensity={isNight ? 1.8 : 0.6}
              transparent
              opacity={0.75}
            />
          </mesh>
        </group>
      </group>

      {/* Plot C Nine-Year Consistent School (C地块学校: Stadium + 2 Basketball Courts + Pinwheel Multi-Wing Campus) */}
      <group
        name="plot-c-school"
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('c-plot-school');
        }}
      >
        {/* Standard Running Track & Football Pitch (aligned directly east of Unit 3 & Kindergarten as in Image 01!) */}
        <group position={[184, 0.35, 2]} rotation={[0, 0.22, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[86, 168]} />
            <meshStandardMaterial map={pitchTex} roughness={0.8} />
          </mesh>
          {/* Soccer Goalposts */}
          {[-48, 48].map((gz, gi) => (
            <mesh key={gi} position={[0, 1.4, gz]}>
              <boxGeometry args={[7.4, 2.6, 0.3]} />
              <meshStandardMaterial color="#f5f7fa" wireframe />
            </mesh>
          ))}
        </group>

        {/* Two Blue Basketball Courts between Kindergarten & Stadium (exact match to Image 01!) */}
        {[38, 69].map((bz, bi) => (
          <group key={bi} position={[146, 0.38, bz]} rotation={[0, 0.28, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[19, 30]} />
              <meshStandardMaterial color="#2c67ab" roughness={0.75} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
              <planeGeometry args={[15, 26]} />
              <meshStandardMaterial color="#3c80c9" roughness={0.72} />
            </mesh>
          </group>
        ))}

        {/* Iconic Pinwheel / Branching Multi-Wing School Buildings with Planted Green Roofs (Aerial Image 05) */}
        <group position={[268, 0, 16]} rotation={[0, 0.14, 0]}>
          {/* Central Academic Spine */}
          <mesh position={[0, 9, 0]} castShadow receiveShadow>
            <boxGeometry args={[20, 18, 108]} />
            <meshStandardMaterial
              color="#c87b57"
              roughness={0.68}
              emissive={isNight ? '#3d2518' : '#000000'}
            />
          </mesh>
          {/* Green Roof on Spine */}
          <mesh position={[0, 18.3, 0]}>
            <boxGeometry args={[18, 0.6, 104]} />
            <meshStandardMaterial color="#4b8743" roughness={0.88} />
          </mesh>

          {/* Branching Classroom Wings */}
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
                  color={wi % 2 === 0 ? '#d8c3a8' : '#c4724e'}
                  roughness={0.65}
                  emissive={selectedFacilityId === 'c-plot-school' ? '#3d2e1b' : isNight ? '#2b2016' : '#000000'}
                />
              </mesh>
              <mesh position={[0, 8.3, 0]}>
                <boxGeometry args={[wing.len - 2.5, 0.5, 12.8]} />
                <meshStandardMaterial color="#528e49" roughness={0.85} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* East TOD Context: 深铁熙府 D / G / H 地块 & 文体中心 */}
      <group name="east-tod-plots">
        {/* Shared TOD Podium under D/G/H Plots */}
        <mesh position={[450, 3.2, -18]} receiveShadow castShadow>
          <boxGeometry args={[230, 6.4, 175]} />
          <meshStandardMaterial color={isNight ? '#242d38' : '#d2cec6'} roughness={0.8} />
        </mesh>
        {/* Cultural & Sports Center (文体中心规划中) */}
        <mesh position={[445, 11, -72]} castShadow>
          <boxGeometry args={[56, 15, 42]} />
          <meshPhysicalMaterial
            color={isNight ? '#2d3f52' : '#dce3ea'}
            roughness={0.3}
            metalness={0.2}
            transparent
            opacity={0.82}
          />
        </mesh>
        {eastTodTowers.map((tw, idx) => (
          <group key={idx} position={tw.pos}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={tw.size} />
              <meshPhysicalMaterial
                color={isNight ? '#263342' : '#dad5cb'}
                roughness={0.42}
                metalness={0.18}
                transparent
                opacity={0.76}
                emissive={isNight ? '#292218' : '#000000'}
              />
            </mesh>
            {showLabels && tw.label && (
              <Html position={[0, tw.size[1] / 2 + 10, 0]} center distanceFactor={360} zIndexRange={[8, 0]}>
                <div className="scene-context-chip">{tw.label}</div>
              </Html>
            )}
          </group>
        ))}
      </group>

      {/* West Existing Chiwan Urban Blocks */}
      <group name="west-chiwan-blocks">
        {westUrbanBlocks.map((b, idx) => (
          <mesh key={idx} position={b.pos} castShadow receiveShadow>
            <boxGeometry args={b.size} />
            <meshStandardMaterial
              color={isNight ? '#202833' : b.color}
              roughness={0.78}
              emissive={isNight ? '#1c1812' : '#000000'}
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
