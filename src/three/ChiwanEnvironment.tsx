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
  getYucaiGateSignTexture,
  getYucaiRedBrickGridTexture,
} from './proceduralTextures';
import { FacilityPOI, PODIUM_ELEVATION } from '../data/communityData';
import { ChiwanSportsPark } from './ChiwanSportsPark';
import { LivingOceanWater } from './LivingOceanWater';
import { RealisticTrafficMetroAndBirds } from './RealisticTrafficMetroAndBirds';
import { sampleChiwanMountainHeight, sampleGuihangRoadSlope } from './solarAndTerrain';

interface ChiwanEnvironmentProps {
  sunPos: [number, number, number];
  isNight: boolean;
  isGoldenHour: boolean;
  goldenFactor: number;
  nightFactor: number;
  lampFactor: number;
  showLabels: boolean;
  selectedFacilityId: string | null;
  onSelectFacility: (id: string) => void;
  facilities: FacilityPOI[];
}

export const ChiwanEnvironment: React.FC<ChiwanEnvironmentProps> = ({
  sunPos,
  isNight,
  isGoldenHour,
  goldenFactor,
  nightFactor,
  lampFactor,
  showLabels,
  selectedFacilityId,
  onSelectFacility,
}) => {
  const mountainDetailTex = useMemo(() => getMountainDetailTexture(), []);
  const seaNormalTex = useMemo(() => {
    const t = getWaterNormalTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(48, 32);
    return t;
  }, []);

  const contextBldgTex = useMemo(() => getContextBuildingTextures(), []);
  const yucaiBrickTex = useMemo(() => {
    const t = getYucaiRedBrickGridTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(3, 1);
    return t;
  }, []);
  const yucaiGateTex = useMemo(() => getYucaiGateSignTexture(), []);

  // Build Grounded Chiwan Mountain (100% tapered to y=0m on ALL outer edges, realistic ~36m west foothill & ~104m main peak!)
  const { mountainGeo, treeMatrices, zuopaotaiGeo, hkRidgeGeo } = useMemo(() => {
    const width = 1260;
    const depth = 760;
    const segX = 144;
    const segZ = 92;
    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    // Center at (45, 0, -385) so X spans [-585..+675] and Z spans [-765..-5], completely enclosing the tapered 0m perimeter!
    geo.translate(45, 0, -385);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cLow = new THREE.Color('#3b7341');
    const cMid = new THREE.Color('#2b5c34');
    const cHigh = new THREE.Color('#3f7847');
    const cFoot = new THREE.Color('#5f7858');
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
      const h = sampleChiwanMountainHeight(vx, vz);
      // Sit slightly below ground (-0.08) ONLY where h == 0 so flat apron never z-fights, while mountain perimeter seamlessly meets y=0!
      pos.setY(i, h > 0.02 ? h : -0.08);

      if (h < 10) {
        tmp.copy(cFoot).lerp(cLow, h / 10);
      } else if (h < 54) {
        tmp.copy(cLow).lerp(cMid, (h - 10) / 44);
      } else {
        tmp.copy(cMid).lerp(cHigh, Math.min(1, (h - 54) / 55));
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;

      if (h > 4.0 && h < 102 && vx > -510 && vx < 560 && vz > -640 && rnd() < 0.44) {
        const jx = vx + (rnd() - 0.5) * 8;
        const jz = vz + (rnd() - 0.5) * 8;
        if (jx > 124 && jx < 338 && jz > -462 && jz < -166 && rnd() < 0.62) continue;
        const jh = sampleChiwanMountainHeight(jx, jz);
        if (jh > 3.8) {
          const sc = 0.62 + rnd() * 0.58;
          dummy.position.set(jx, jh + 1.3 * sc, jz);
          dummy.rotation.set((rnd() - 0.5) * 0.2, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.2);
          dummy.scale.set(sc * 1.22, sc * 0.82, sc * 1.18);
          dummy.updateMatrix();
          matrices.push(dummy.matrix.clone());
        }
      }
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    // Distant WSW Zuopaotai Hill (also tapered smoothly to 0 at edges!)
    const zpGeo = new THREE.PlaneGeometry(340, 260, 44, 34);
    zpGeo.rotateX(-Math.PI / 2);
    const zPos = zpGeo.attributes.position;
    for (let i = 0; i < zPos.count; i++) {
      const lx = zPos.getX(i);
      const lz = zPos.getZ(i);
      const edgeTaper =
        Math.max(0, 1 - Math.pow(lx / 162, 4)) * Math.max(0, 1 - Math.pow(lz / 124, 4));
      const h =
        (44 * Math.exp(-(lx * lx) / (2 * 78 * 78) - (lz * lz) / (2 * 60 * 60)) +
          Math.sin(lx * 0.05 + lz * 0.04) * 1.8) *
        edgeTaper;
      zPos.setY(i, h > 0.05 ? h : -0.08);
      if (h > 7 && rnd() < 0.46) {
        const sc = 0.68 + rnd() * 0.5;
        dummy.position.set(-685 + lx, h + 1.0, 315 + lz);
        dummy.rotation.set(0, rnd() * Math.PI * 2, 0);
        dummy.scale.set(sc * 1.2, sc * 0.85, sc * 1.2);
        dummy.updateMatrix();
        matrices.push(dummy.matrix.clone());
      }
    }
    zpGeo.computeVertexNormals();

    // Smooth natural undulating mountain range across Lingdingyang (Hong Kong Castle Peak 583m + Deep Bay ridges!)
    const hkGeo = new THREE.PlaneGeometry(2800, 380, 120, 22);
    hkGeo.rotateX(-Math.PI / 2);
    const hPos = hkGeo.attributes.position;
    for (let i = 0; i < hPos.count; i++) {
      const hx = hPos.getX(i);
      const hz = hPos.getZ(i);
      const envZ = Math.exp(-(hz * hz) / (2 * 95 * 95));
      // Castle Peak prominent summit + flanking natural saddles & secondary ridges (Photo 01 silhouette!)
      const castlePeak = 132 * Math.exp(-((hx + 95) * (hx + 95)) / (2 * 135 * 135));
      const secondaryRight = 88 * Math.exp(-((hx - 240) * (hx - 240)) / (2 * 190 * 190));
      const secondaryLeft = 94 * Math.exp(-((hx + 460) * (hx + 460)) / (2 * 220 * 220));
      const farEast = 72 * Math.exp(-((hx - 660) * (hx - 660)) / (2 * 240 * 240));
      const ridgeNoise =
        Math.sin(hx * 0.014 + hz * 0.01) * 11 +
        Math.cos(hx * 0.033 - hz * 0.02) * 5.5 +
        Math.sin(hx * 0.068) * 2.4;
      const yVal = Math.max(0, (24 + castlePeak + secondaryRight + secondaryLeft + farEast + ridgeNoise) * envZ - 4);
      hPos.setY(i, yVal);
    }
    hkGeo.computeVertexNormals();

    return { mountainGeo: geo, treeMatrices: matrices, zuopaotaiGeo: zpGeo, hkRidgeGeo: hkGeo };
  }, []);

  // Build C-Plot (+5.2m Raised School Podium flush with Kindergarten/Plot A!) & Sloped 归航路 (南低北高实体坡道!)
  const { schoolPodiumGeo, guihangSlopeRoadGeo, guihangEmbankmentGeo } = useMemo(() => {
    // 1) Raised +5.17m School Parcel Podium seamlessly adjoining Plot A eastern & SE boundary (zero road gap, flush south wall!)
    const sPts: [number, number][] = [
      [140.0, -96.0],
      [108.0, -68.0],
      [101.0, -36.8],
      [108.0, -18.4],
      [117.0, 0.8],
      [127.0, 26.0],
      [135.0, 52.8],
      [131.0, 81.5],
      [106.5, 95.0],
      [148.0, 96.0],
      [230.0, 84.0],
      [304.0, 72.0],
      [321.5, 66.0],
      [318.8, 31.0],
      [313.8, -25.0],
      [307.5, -88.0],
      [225.0, -94.0],
    ];
    const sShape = new THREE.Shape();
    sPts.forEach(([px, pz], idx) => {
      if (idx === 0) sShape.moveTo(px, -pz);
      else sShape.lineTo(px, -pz);
    });
    sShape.closePath();

    const spGeo = new THREE.ExtrudeGeometry(sShape, {
      depth: PODIUM_ELEVATION - 0.03,
      bevelEnabled: true,
      bevelThickness: 0.22,
      bevelSize: 0.22,
      bevelSegments: 2,
    });
    spGeo.rotateX(-Math.PI / 2);
    spGeo.translate(0, -0.22, 0); // Top surface sits strictly at y = +5.17m (flush with +5.20m Kindergarten/Plot A, zero z-fighting!)

    // 2) Sloped 归航路 Asphalt Surface (s ∈ [-91.5, +91.5]: South s=+91.5 y=+0.28m -> North s=-91.5 y=+5.72m!)
    const rGeo = new THREE.PlaneGeometry(183, 16, 48, 1);
    rGeo.rotateX(-Math.PI / 2);
    const rPos = rGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const sx = rPos.getX(i);
      rPos.setY(i, sampleGuihangRoadSlope(sx).y + 0.02);
    }
    rGeo.computeVertexNormals();

    // 3) Solid Stone/Concrete Road Embankment & Dual Sidewalks under Sloped 归航路 (zero floating gap!)
    const eGeo = new THREE.BoxGeometry(183, 1, 19.8, 48, 1, 1);
    const ePos = eGeo.attributes.position;
    for (let i = 0; i < ePos.count; i++) {
      const sx = ePos.getX(i);
      const vy = ePos.getY(i);
      if (vy > 0) {
        ePos.setY(i, sampleGuihangRoadSlope(sx).y - 0.02);
      } else {
        ePos.setY(i, -0.35);
      }
    }
    eGeo.computeVertexNormals();

    return {
      schoolPodiumGeo: spGeo,
      guihangSlopeRoadGeo: rGeo,
      guihangEmbankmentGeo: eGeo,
    };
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
    t.repeat.set(66, 1);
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
    seaNormalTex.offset.set(t * 0.011, t * 0.007);
  });

  // South Coastal Lawn Trees across Chiwan Rd so the southern open land looks lush & natural!
  const southParkTrees = useMemo(() => {
    const list: [number, number, number][] = [];
    let sd = 6123;
    const rnd = () => {
      sd = (sd * 16807) % 2147483647;
      return (sd - 1) / 2147483646;
    };
    for (let i = 0; i < 64; i++) {
      const tx = -460 + rnd() * 780;
      const tz = 175 + rnd() * 170;
      // Avoid Equestrian Sand Arena [88, 215]
      if (Math.abs(tx - 88) < 52 && Math.abs(tz - 215) < 34) continue;
      list.push([tx, tz, 0.75 + rnd() * 0.55]);
    }
    return list;
  }, []);

  const groundTint = useMemo(
    () => '#' + new THREE.Color('#c5cdc0').lerp(new THREE.Color('#161e26'), nightFactor).getHexString(),
    [nightFactor]
  );
  const meadowTint = useMemo(
    () => '#' + new THREE.Color('#6ba35d').lerp(new THREE.Color('#1b3826'), nightFactor).getHexString(),
    [nightFactor]
  );
  const lushLawnTint = useMemo(
    () => '#' + new THREE.Color('#58994d').lerp(new THREE.Color('#183322'), nightFactor).getHexString(),
    [nightFactor]
  );

  // Realistic East TOD Plots matching 03-official-road-names-tod-master-aerial.jpg:
  // D地块商品房 (5 high-rise towers <=149.15m between Guihang Rd x=342 and Fuyou Rd x=495)
  // G地块 (2 hillside towers on north elevated podium) + H地块 (3 towers east of Fuyou Rd)
  const eastTodTowers = useMemo(
    () => [
      // D地块商品房 (5栋超高层商品房 <=149.15m)
      { pos: [380, 72, -32] as [number, number, number], size: [26, 138, 24] as [number, number, number], label: 'D地块商品房 (5栋)' },
      { pos: [382, 70, 18] as [number, number, number], size: [26, 134, 24] as [number, number, number] },
      { pos: [432, 74, -28] as [number, number, number], size: [27, 142, 25] as [number, number, number] },
      { pos: [436, 72, 26] as [number, number, number], size: [27, 138, 25] as [number, number, number] },
      { pos: [468, 68, 4] as [number, number, number], size: [26, 130, 24] as [number, number, number] },
      // G地块 (北侧半山台地 2栋)
      { pos: [528, 76, -124] as [number, number, number], size: [27, 128, 25] as [number, number, number], label: 'G地块 (半山2栋)' },
      { pos: [574, 78, -142] as [number, number, number], size: [27, 132, 25] as [number, number, number] },
      // H地块 (福佑路东侧 3栋)
      { pos: [548, 68, -28] as [number, number, number], size: [28, 128, 25] as [number, number, number], label: 'H地块商品房 (3栋)' },
      { pos: [552, 65, 22] as [number, number, number], size: [28, 122, 25] as [number, number, number] },
      { pos: [596, 70, -8] as [number, number, number], size: [28, 132, 25] as [number, number, number] },
    ],
    []
  );

  // Oyster Raft Matrices (`伶仃洋海上蚝排矩阵`, Photos 01, 02, 12, 13!)
  const oysterRafts = useMemo(() => {
    const list: [number, number, number][] = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 7; c++) {
        list.push([-320 + c * 92 + (r % 2) * 35, 0.08, 620 + r * 85]);
      }
    }
    return list;
  }, []);

  return (
    <group name="chiwan-environment">
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.45, 0]} receiveShadow>
        <planeGeometry args={[3400, 3000]} />
        <meshStandardMaterial color={groundTint} roughness={0.9} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[40, -0.18, 20]} receiveShadow>
        <planeGeometry args={[1280, 580]} />
        <meshStandardMaterial color={groundTint} roughness={0.88} />
      </mesh>

      {/* Chiwan Mountain Topographic Mesh */}
      <mesh
        geometry={mountainGeo}
        receiveShadow
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta > 5) return;
          onSelectFacility('chiwan-mountain');
        }}
      >
        <meshStandardMaterial
          map={mountainDetailTex}
          vertexColors
          side={THREE.DoubleSide}
          roughness={0.86}
          metalness={0.02}
          emissive={selectedFacilityId === 'chiwan-mountain' ? '#1f4d36' : '#000000'}
          emissiveIntensity={0.35}
        />
      </mesh>

      {/* ================= 西南远端左炮台山（赤湾左炮台 & 林则徐铜像, 真实地图距离 x=-685, z=+315，位于西延赤湾路南侧！） ================= */}
      <group position={[-685, 0, 315]}>
        <mesh geometry={zuopaotaiGeo} receiveShadow castShadow>
          <meshStandardMaterial map={mountainDetailTex} color={isNight ? '#172e20' : '#2d5c34'} roughness={0.88} />
        </mesh>
        {/* Hilltop Signal Tower & Heritage Fort Platform */}
        <group position={[0, 53, 0]}>
          <mesh position={[0, 11, 0]}>
            <cylinderGeometry args={[0.45, 2.2, 22, 4, 4, true]} />
            <meshStandardMaterial color="#8f98a3" wireframe />
          </mesh>
          <mesh position={[0, 23.5, 0]}>
            <cylinderGeometry args={[0.12, 0.25, 6, 6]} />
            <meshStandardMaterial color="#d8dee6" />
          </mesh>
          {isNight && (
            <mesh position={[0, 26.8, 0]}>
              <sphereGeometry args={[0.35, 8, 8]} />
              <meshBasicMaterial color="#ff3b30" />
            </mesh>
          )}
        </group>

        {/* White Cylindrical Port Storage Tanks at Western Harbor Foot */}
        {[
          [-95, 36],
          [-72, 42],
          [-48, 48],
          [88, 66],
          [110, 68],
          [132, 70],
        ].map(([sx, sz], si) => (
          <group key={si} position={[sx, 0, sz]}>
            <mesh position={[0, 6.5, 0]} castShadow>
              <cylinderGeometry args={[7.8, 7.8, 13, 20]} />
              <meshStandardMaterial color={isNight ? '#586270' : '#e6ebf0'} roughness={0.52} />
            </mesh>
            <mesh position={[0, 15.2, 0]} castShadow>
              <coneGeometry args={[8.0, 4.4, 20]} />
              <meshStandardMaterial color={isNight ? '#4a5360' : '#d5dce3'} roughness={0.55} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Instanced Forest Canopy across Chiwan Mountain & Zuopaotai Hill */}
      <instancedMesh
        ref={forestRef}
        args={[undefined, undefined, treeMatrices.length]}
        castShadow
        receiveShadow
      >
        <icosahedronGeometry args={[3.1, 1]} />
        <meshStandardMaterial color={isNight ? '#163320' : '#316939'} roughness={0.85} />
      </instancedMesh>

      {/* ================= 东北/北向远景天际线：330m 扭转玻璃幕墙「世茂前海中心」+ 赤湾学校红砖「里仁楼」(Photo 08!) ================= */}
      {/* ================= 小区西侧真实开阔草地 & 赤湾路南侧生态草坪绿地/步道/营地（告别单调灰板，山后零建筑！） ================= */}
      <group name="west-open-land-and-south-lawns">
        {/* West Open Meadow Parcel strictly WEST of Yingpan Rd (x < -165 so Yingpan Rd sits cleanly between Plot A & West Meadow!) */}
        <mesh rotation={[-Math.PI / 2, 0, 0.11]} position={[-372, 0.05, 54]} receiveShadow>
          <planeGeometry args={[365, 175]} />
          <meshStandardMaterial color={meadowTint} roughness={0.9} />
        </mesh>
        {/* Natural dirt/gravel clearings on West vacant parcel */}
        <mesh rotation={[-Math.PI / 2, 0, 0.11]} position={[-298, 0.11, 58]} receiveShadow>
          <planeGeometry args={[158, 92]} />
          <meshStandardMaterial
            color={'#' + new THREE.Color('#aeb8a4').lerp(new THREE.Color('#1d2622'), nightFactor).getHexString()}
            roughness={0.92}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>

        {/* South of ShenTie XiFu across Chiwan Rd: Expansive Coastal Greenbelt Lawns, Park Paths & Shade Trees! */}
        <mesh rotation={[-Math.PI / 2, 0, 0.11]} position={[-65, 0.06, 258]} receiveShadow>
          <planeGeometry args={[920, 215]} />
          <meshStandardMaterial color={meadowTint} roughness={0.88} />
        </mesh>

        {/* Multi-Patch Manicured Emerald Park Lawns & Curved Sandstone Park Trails */}
        {[
          { pos: [-345, 255] as [number, number], size: [175, 110] as [number, number] },
          { pos: [-140, 242] as [number, number], size: [155, 105] as [number, number] },
          { pos: [-35, 312] as [number, number], size: [210, 72] as [number, number] },
          { pos: [225, 238] as [number, number], size: [165, 108] as [number, number] },
        ].map((lw, li) => (
          <mesh
            key={li}
            rotation={[-Math.PI / 2, 0, 0.11]}
            position={[lw.pos[0], 0.15, lw.pos[1]]}
            receiveShadow
          >
            <planeGeometry args={lw.size} />
            <meshStandardMaterial
              color={lushLawnTint}
              roughness={0.85}
              polygonOffset
              polygonOffsetFactor={-1}
              polygonOffsetUnits={-1}
            />
          </mesh>
        ))}

        {/* Curved Park Footpath Ribbon across South Greenbelt */}
        <mesh rotation={[-Math.PI / 2, 0, 0.11]} position={[-60, 0.23, 276]} receiveShadow>
          <planeGeometry args={[760, 4.5]} />
          <meshStandardMaterial
            color={'#' + new THREE.Color('#d8cfc2').lerp(new THREE.Color('#34383d'), nightFactor).getHexString()}
            roughness={0.75}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
          />
        </mesh>

        {/* 威灵国际马术中心 Equestrian Sand Arena & Pavilion */}
        <mesh rotation={[-Math.PI / 2, 0, 0.11]} position={[88, 0.2, 215]} receiveShadow>
          <planeGeometry args={[84, 52]} />
          <meshStandardMaterial
            color={'#' + new THREE.Color('#d8caa8').lerp(new THREE.Color('#3d382e'), nightFactor).getHexString()}
            roughness={0.84}
          />
        </mesh>
        <mesh position={[118, 3.2, 208]} rotation={[0, 0.11, 0]} castShadow>
          <boxGeometry args={[28, 6.2, 18]} />
          <meshStandardMaterial
            color={'#' + new THREE.Color('#ebeff5').lerp(new THREE.Color('#454e59'), nightFactor).getHexString()}
            roughness={0.5}
          />
        </mesh>

        {/* Scattered Coastal Park Trees across South Greenbelt */}
        {southParkTrees.map(([tx, tz, sc], ti) => (
          <group key={ti} position={[tx, 0.15, tz]} scale={sc}>
            <mesh position={[0, 1.7, 0]} castShadow>
              <cylinderGeometry args={[0.15, 0.25, 3.4, 6]} />
              <meshStandardMaterial color="#59483a" roughness={0.9} />
            </mesh>
            <mesh position={[0, 4.0, 0]} scale={[1.22, 0.86, 1.18]} castShadow>
              <icosahedronGeometry args={[2.1, 1]} />
              <meshStandardMaterial
                color={'#' + new THREE.Color(ti % 2 === 0 ? '#3f8242' : '#4f964e').lerp(new THREE.Color('#193824'), nightFactor).getHexString()}
                roughness={0.85}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* ================= 南向与西南远端赤湾/蛇口港集装箱码头 (推至真实地图海岸距离 z=+390..+540!) ================= */}
      <group name="chiwan-port-and-bay" position={[0, 0, 135]}>
        {/* Port Terminal Apron & Western Container Pier */}
        <mesh position={[20, 0.7, 235]} receiveShadow>
          <boxGeometry args={[1950, 1.8, 106]} />
          <meshStandardMaterial color={isNight ? '#222b36' : '#aeb6bf'} roughness={0.76} />
        </mesh>

        {/* Western Jetty Finger Pier jutting into Lingdingyang (Photos 09, 10, 11, 13!) */}
        <mesh position={[-420, 0.75, 420]} rotation={[0, 0.25, 0]} receiveShadow>
          <boxGeometry args={[165, 1.8, 340]} />
          <meshStandardMaterial color={isNight ? '#252e3a' : '#a8b0b9'} roughness={0.78} />
        </mesh>

        {/* Mawan Power Plant 3 Iconic Red-and-White Striped Tall Chimneys (Photos 10 & 11 West-NW!) */}
        {[-680, -645, -610].map((mx, mi) => (
          <group key={mi} position={[mx, 0, 310 - mi * 28]}>
            <mesh position={[0, 62, 0]}>
              <cylinderGeometry args={[2.6, 4.6, 124, 14]} />
              <meshStandardMaterial color={isNight ? '#6e7680' : '#dce2e8'} roughness={0.55} />
            </mesh>
            {[92, 106, 118].map((ry, ri) => (
              <mesh key={ri} position={[0, ry, 0]}>
                <cylinderGeometry args={[3.1 - ri * 0.15, 3.2 - ri * 0.15, 4.5, 14]} />
                <meshStandardMaterial
                  color="#c93b2b"
                  emissive={isNight ? '#ff4230' : '#000000'}
                  emissiveIntensity={isNight ? 0.8 : 0}
                />
              </mesh>
            ))}
          </group>
        ))}

        {/* Dense Multi-Color Shipping Container Stacks & Golden Terminal High-Mast Floodlights (Photos 10, 12, 13!) */}
        {Array.from({ length: 14 }).map((_, ci) => {
          const cx = -210 + (ci % 7) * 58;
          const cz = 222 + Math.floor(ci / 7) * 28;
          const palette = ['#265b8c', '#b84a39', '#2e7d5b', '#c78a36', '#8c3b4a', '#356f8c'];
          return (
            <group key={ci} position={[cx, 1.6, cz]}>
              <mesh position={[0, 3.2, 0]} castShadow>
                <boxGeometry args={[26, 6.4, 9.5]} />
                <meshStandardMaterial color={palette[ci % palette.length]} roughness={0.68} />
              </mesh>
              <mesh position={[-3, 8.2, 0]} castShadow>
                <boxGeometry args={[18, 3.6, 9.3]} />
                <meshStandardMaterial color={palette[(ci + 2) % palette.length]} roughness={0.68} />
              </mesh>
              {/* Port High-Mast Golden Floodlights glowing at Sunset/Night (Photos 10, 11, 13!) */}
              {ci % 2 === 0 && (
                <group position={[16, 0, 5]}>
                  <mesh position={[0, 13, 0]}>
                    <cylinderGeometry args={[0.18, 0.35, 26, 6]} />
                    <meshStandardMaterial color="#58626e" />
                  </mesh>
                  <mesh position={[0, 26.2, 0]}>
                    <sphereGeometry args={[0.9, 8, 8]} />
                    <meshStandardMaterial
                      color="#ffe5a3"
                      emissive="#ffaa33"
                      emissiveIntensity={isNight || isGoldenHour ? 2.8 : 0}
                    />
                  </mesh>
                </group>
              )}
            </group>
          );
        })}

        {/* 9 Red-and-White Port Gantry & Luffing Cranes along South & West Quays (Photos 01, 02, 12, 13!) */}
        {[
          [-455, 480],
          [-435, 415],
          [-415, 350],
          [-230, 278],
          [-165, 278],
          [-100, 278],
          [-35, 278],
          [45, 278],
          [115, 278],
        ].map(([gx, gz], idx) => (
          <group key={idx} position={[gx, 1.5, gz]} rotation={[0, gx < -350 ? -1.3 : 0, 0]}>
            <mesh position={[-1.6, 17, -3.5]} castShadow>
              <boxGeometry args={[1.1, 34, 1.2]} />
              <meshStandardMaterial color="#c94336" roughness={0.5} />
            </mesh>
            <mesh position={[1.6, 17, -3.5]} castShadow>
              <boxGeometry args={[1.1, 34, 1.2]} />
              <meshStandardMaterial color="#c94336" roughness={0.5} />
            </mesh>
            <mesh position={[-1.6, 17, 4.5]} castShadow>
              <boxGeometry args={[1.1, 34, 1.2]} />
              <meshStandardMaterial color="#c94336" roughness={0.5} />
            </mesh>
            <mesh position={[1.6, 17, 4.5]} castShadow>
              <boxGeometry args={[1.1, 34, 1.2]} />
              <meshStandardMaterial color="#c94336" roughness={0.5} />
            </mesh>
            {/* Seaward Red-and-White Crane Boom */}
            <mesh position={[0, 31, 18]} rotation={[-0.18, 0, 0]}>
              <boxGeometry args={[3.0, 1.8, 52]} />
              <meshStandardMaterial
                color="#e8ecf0"
                emissive={isNight ? '#ffae42' : '#000000'}
                emissiveIntensity={isNight ? 0.55 : 0}
                roughness={0.45}
              />
            </mesh>
          </group>
        ))}

        {/* Real-Time GLSL Living Blue Ocean Shader (Continuous Daylight -> Sunset -> Night interpolation!) */}
        <LivingOceanWater
          sunPos={sunPos}
          goldenFactor={goldenFactor}
          nightFactor={nightFactor}
        />

        {/* Offshore Oyster Raft Grids (`海上蚝排矩阵`, Photos 01, 02, 12, 13!) */}
        {oysterRafts.map(([ox, oy, oz], oi) => (
          <mesh key={oi} rotation={[-Math.PI / 2, 0, 0.08]} position={[ox, oy, oz]}>
            <planeGeometry args={[48, 18]} />
            <meshStandardMaterial
              color={isNight ? '#101d2b' : isGoldenHour ? '#3b3235' : '#264859'}
              roughness={0.75}
              transparent
              opacity={0.72}
            />
          </mesh>
        ))}

        {/* Anchored Container Vessel */}
        <group position={[185, 0.2, 540]} rotation={[0, 0.12, 0]}>
          <mesh position={[0, 4, 0]}>
            <boxGeometry args={[96, 8, 20]} />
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

        {/* ================= 对岸香港屯门青山 (Castle Peak 583m 自然连续山脊轮廓) ================= */}
        <group position={[-220, 0, 1455]}>
          <mesh geometry={hkRidgeGeo}>
            <meshStandardMaterial
              color={isNight ? '#0d1b2e' : isGoldenHour ? '#3b2c3c' : '#6386a1'}
              roughness={0.95}
              fog={false}
            />
          </mesh>
        </group>
      </group>

      {/* Arterial Road Network: 赤湾路大幅向西延伸超2.1公里直达左炮台山北侧与深水码头! */}
      <group name="road-network">
        <mesh rotation={[-Math.PI / 2, 0, 0.11]} position={[-230, 0.28, 157]} receiveShadow>
          <planeGeometry args={[2150, 25]} />
          <meshStandardMaterial map={roadTexMain} roughness={0.8} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </mesh>

        {/* 天祥路 (Tianxiang Rd — branching south around east foot of 左炮台山 to Port, Real Map!) */}
        <mesh rotation={[-Math.PI / 2, 0, 1.32]} position={[-525, 0.26, 320]} receiveShadow>
          <planeGeometry args={[290, 16]} />
          <meshStandardMaterial map={roadTexBranch} roughness={0.82} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
        </mesh>

        {/* 威武路 (Weiwu Road — strictly NORTHWEST outside Plot A red-line, linking Yingpan Rd north end (-186,-22) to (+32,-162)!) */}
        <mesh rotation={[-Math.PI / 2, 0, 0.5709]} position={[-77, 0.26, -92]} receiveShadow>
          <planeGeometry args={[260, 13.5]} />
          <meshStandardMaterial map={roadTexBranch} roughness={0.82} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
        </mesh>

        {/* 营盘路 (Yingpan Road — strictly WEST of ShenTie XiFu Plot A red-line! Parallel ~15m outside west podium wall from (-120,+145) at Chiwan Rd to (-186,-22) at Weiwu Rd!) */}
        <mesh rotation={[-Math.PI / 2, 0, -1.1944]} position={[-148, 0.22, 60]} receiveShadow>
          <planeGeometry args={[178, 22]} />
          <meshStandardMaterial
            color={'#' + new THREE.Color('#cfd5dc').lerp(new THREE.Color('#28303a'), nightFactor).getHexString()}
            roughness={0.85}
          />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, -1.1944]} position={[-153, 0.29, 61.5]} receiveShadow>
          <planeGeometry args={[180, 14]} />
          <meshStandardMaterial map={roadTexBranch} roughness={0.82} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </mesh>

        {/* 归航路 (Guihang Road — 南低北高实体坡道! South Chiwan Rd y=+0.28m climbing smoothly North into Sports Park ⑤ Entrance Plaza y=+5.72m!) */}
        <group position={[326.9, 0, 3.0]} rotation={[0, -1.4602, 0]}>
          <mesh geometry={guihangEmbankmentGeo} receiveShadow castShadow>
            <meshStandardMaterial
              color={isNight ? '#303842' : '#c9d0d8'}
              roughness={0.78}
            />
          </mesh>
          <mesh geometry={guihangSlopeRoadGeo} receiveShadow>
            <meshStandardMaterial
              map={roadTexBranch}
              roughness={0.82}
              polygonOffset
              polygonOffsetFactor={-2}
              polygonOffsetUnits={-2}
            />
          </mesh>
        </group>

        {/* 福佑路 (Fuyou Road — terminates cleanly at Wenzhong Rd T-intersection) */}
        <mesh rotation={[-Math.PI / 2, 0, -1.42]} position={[506, 0.27, -18]} receiveShadow>
          <planeGeometry args={[196, 15]} />
          <meshStandardMaterial map={roadTexBranch} roughness={0.82} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
        </mesh>

        {/* 兴海大道 (Xinghai Avenue — Eastern arterial corridor linking Chiwan to Prince Bay / Qianhai, Aerial & Map!) */}
        <mesh rotation={[-Math.PI / 2, 0, -1.08]} position={[645, 0.31, 95]} receiveShadow>
          <planeGeometry args={[760, 26]} />
          <meshStandardMaterial map={roadTexMain} roughness={0.8} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </mesh>

        {Array.from({ length: 28 }).map((_, idx) => {
          const lx = -780 + idx * 46;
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

      {/* ================= 深圳地铁 12 号线 · 左炮台东站 (真实 A / B / C 三出口 + 3400㎡ 下沉 TOD 商业广场, Image 03!) ================= */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta > 5) return;
          onSelectFacility('zuopaotai-metro');
        }}
      >
        {/* A 出口 (西段 · 紧邻深铁熙府A地块东南侧幼儿园/赤湾路北侧) */}
        <group position={[154, 0, 114]} rotation={[0, 0.11, 0]}>
          <mesh position={[0, 2.3, 0]} castShadow>
            <boxGeometry args={[14, 4.6, 7.5]} />
            <meshPhysicalMaterial
              color={isNight ? '#1f5c50' : '#3a7568'}
              emissive={isNight ? '#289e78' : '#000000'}
              emissiveIntensity={isNight ? 0.5 : 0}
              transparent
              opacity={0.85}
              roughness={0.12}
            />
          </mesh>
          <mesh position={[0, 4.8, 0]}>
            <boxGeometry args={[16.2, 0.5, 9.2]} />
            <meshStandardMaterial
              color="#262e38"
              emissive={selectedFacilityId === 'zuopaotai-metro' || isNight ? '#2ebd85' : '#000000'}
              emissiveIntensity={selectedFacilityId === 'zuopaotai-metro' ? 1.4 : 0.65}
            />
          </mesh>
        </group>

        {/* B 出口 (育才求真学校东正门南侧低区坡脚 · 紧贴归航路西侧人行道!) */}
        <group position={[322, 0, 79]} rotation={[0, -1.46, 0]}>
          <mesh position={[0, 0.6, 0]} receiveShadow>
            <boxGeometry args={[15.8, 1.2, 9.2]} />
            <meshStandardMaterial color={isNight ? '#343c45' : '#cfd5dc'} roughness={0.72} />
          </mesh>
          <mesh position={[0, 3.3, 0]} castShadow>
            <boxGeometry args={[13.5, 4.4, 7.2]} />
            <meshPhysicalMaterial color="#3a7568" transparent opacity={0.85} roughness={0.14} />
          </mesh>
          <mesh position={[0, 5.7, 0]}>
            <boxGeometry args={[15.6, 0.5, 8.8]} />
            <meshStandardMaterial
              color="#262e38"
              emissive="#2ebd85"
              emissiveIntensity={selectedFacilityId === 'zuopaotai-metro' ? 1.4 : 0.6 * lampFactor}
            />
          </mesh>
        </group>

        {/* C 出口 (东段 · 归航路东侧 + 3400㎡ 下沉式 TOD 商业广场 & 无障碍直梯, Image 03 bottom-right!) */}
        <group position={[354, 0, 92]} rotation={[0, 0.11, 0]}>
          {/* Multi-Level White Sunken Commercial Atrium Plaza */}
          <mesh position={[12, 2.2, -16]} castShadow receiveShadow>
            <boxGeometry args={[46, 4.4, 32]} />
            <meshStandardMaterial
              color={isNight ? '#5c554a' : '#efe9df'}
              emissive={isNight ? '#ffc266' : '#000000'}
              emissiveIntensity={isNight ? 0.45 : 0}
              roughness={0.48}
            />
          </mesh>
          <mesh position={[0, 2.5, 0]} castShadow>
            <boxGeometry args={[15, 5.0, 8.2]} />
            <meshPhysicalMaterial color="#3a7568" transparent opacity={0.85} roughness={0.12} />
          </mesh>
          {/* Accessible Vertical Glass Elevator Shaft at Exit C */}
          <mesh position={[10, 3.6, 1.5]} castShadow>
            <boxGeometry args={[3.4, 7.2, 3.4]} />
            <meshPhysicalMaterial
              color={isNight ? '#ffe0a3' : '#9ac4de'}
              emissive={isNight ? '#ffbe59' : '#000000'}
              emissiveIntensity={isNight ? 1.1 : 0}
              transparent
              opacity={0.82}
            />
          </mesh>
        </group>
      </group>

      {/* ================= 厂家级仿真多车型车流 + 12号线左炮台东首发6节列车(自西向东) + 海面海鸥与赤湾山盘旋飞鸟 ================= */}
      <RealisticTrafficMetroAndBirds
        isNight={isNight}
        lampFactor={lampFactor}
        showLabels={showLabels}
        selectedFacilityId={selectedFacilityId}
        onSelectFacility={onSelectFacility}
      />

      {/* ================= 深圳市蛇口育才教育集团 · 育才求真学校（全地块抬升至 +5.2m 台地，与幼儿园/A地块完全齐平无缝衔接！） ================= */}
      <group
        name="yucai-qiuzhen-school"
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta > 5) return;
          onSelectFacility('c-plot-school');
        }}
      >
        {/* Solid +5.17m Raised C-Plot School Podium Base & Retaining Walls (flush with Kindergarten & Plot A!) */}
        <mesh geometry={schoolPodiumGeo} receiveShadow castShadow>
          <meshStandardMaterial
            color={isNight ? '#3c4550' : '#d6dce2'}
            roughness={0.74}
          />
        </mesh>

        {/* Elevated School Campus Content Group at y = PODIUM_ELEVATION (+5.20m) */}
        <group position={[0, PODIUM_ELEVATION, 0]}>
          {/* Grounded Stone Entrance Steps inside West Sidewalk (x=318.5, strictly west of 归航路 asphalt lanes!) */}
          <mesh position={[318.2, -0.55, 31.5]} rotation={[0, 0.11, 0]} receiveShadow>
            <boxGeometry args={[3.4, 1.15, 30]} />
            <meshStandardMaterial color={isNight ? '#46423e' : '#d5ccc3'} roughness={0.65} />
          </mesh>

          {/* Standard Blue Track & Striped Green Soccer Pitch */}
          <group position={[184, 0.08, 2]} rotation={[0, 0.22, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[86, 168]} />
            <meshStandardMaterial map={pitchTex} roughness={0.76} />
          </mesh>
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
              <meshStandardMaterial color="#f5f7fa" transparent opacity={0.5} depthWrite={false} />
            </mesh>
          ))}
        </group>

        {/* Two Two-Tone Blue Basketball Courts + Tall White Ball-Stop Fence (Flush with Kindergarten at +5.2m!) */}
        {[38, 69].map((bz, bi) => (
          <group key={bi} position={[146, 0.12, bz]} rotation={[0, 0.28, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <planeGeometry args={[19, 30]} />
              <meshStandardMaterial color="#2762a6" roughness={0.72} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
              <planeGeometry args={[15, 26]} />
              <meshStandardMaterial color="#4c9be0" roughness={0.68} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
            </mesh>
            {/* Tall White Sports Fence surrounding Courts (non-wireframe to prevent sub-pixel shimmer!) */}
            <mesh position={[-9.5, 2.6, 0]}>
              <boxGeometry args={[0.1, 5.2, 30]} />
              <meshStandardMaterial color="#eef3f8" transparent opacity={0.28} depthWrite={false} />
            </mesh>
            {[-14, -7, 0, 7, 14].map((fz, fi) => (
              <mesh key={fi} position={[-9.5, 2.6, fz]}>
                <cylinderGeometry args={[0.09, 0.09, 5.3, 6]} />
                <meshStandardMaterial color="#f5f8fc" />
              </mesh>
            ))}
            {[-12.5, 12.5].map((hz, hi) => (
              <mesh key={hi} position={[0, 2.8, hz]} castShadow>
                <boxGeometry args={[1.8, 1.2, 0.15]} />
                <meshStandardMaterial color="#f2f5f8" />
              </mesh>
            ))}
          </group>
        ))}

        {/* Undulating Red-Brick Micro-Mound Courtyard + Circular Emerald Turf Island (exact match to Photo 10!) */}
        <group position={[232, 0.12, 22]} rotation={[0, 0.16, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[38, 66]} />
            <meshStandardMaterial color={isNight ? '#523029' : '#c97c6b'} roughness={0.74} />
          </mesh>
          {/* Gentle Brick Play Mound (Photo 10 background mound) */}
          <mesh position={[8, 0.45, -14]} scale={[1.8, 0.22, 1.3]} receiveShadow>
            <sphereGeometry args={[7.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={isNight ? '#59342c' : '#d48777'} roughness={0.72} />
          </mesh>
          {/* Vivid Circular Emerald Turf Island embedded in Red-Brick Courtyard (Photo 10 foreground!) */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-4, 0.08, 6]} receiveShadow>
            <circleGeometry args={[11.5, 36]} />
            <meshStandardMaterial color={isNight ? '#1f542c' : '#33a33f'} roughness={0.82} />
          </mesh>
        </group>

        {/* Main Branching Red-Brick & White Box-Grid Academic Campus + White Louver Skybridges + Rooftop Sky-Park (Photos 06, 10, 11, 12!) */}
        <group position={[272, 0, 14]} rotation={[0, 0.14, 0]}>
          {/* Sunken Grey-Stone Landscaped Courtyard Apron (Photo 11 bottom!) */}
          <mesh position={[0, 0.22, 0]} receiveShadow>
            <boxGeometry args={[86, 0.44, 118]} />
            <meshStandardMaterial color={isNight ? '#343c45' : '#aeb6bf'} roughness={0.72} />
          </mesh>

          {/* 5 Branching Red-Brick & White Box-Grid Classroom Wings (East wings trimmed cleanly back so East Main Gate stands 100% unobstructed!) */}
          {[
            { pos: [-26, 0, -42] as [number, number, number], rot: 0.22, len: 52, w: 14.5 },
            { pos: [-24, 0, -6] as [number, number, number], rot: -0.18, len: 50, w: 14.5 },
            { pos: [17, 0, -30] as [number, number, number], rot: -0.24, len: 46, w: 15.0 },
            { pos: [16, 0, 8] as [number, number, number], rot: 0.16, len: 44, w: 15.0 },
            { pos: [-3, 0, 50] as [number, number, number], rot: 0.08, len: 56, w: 15.5 },
          ].map((wing, wi) => (
            <group key={wi} position={wing.pos} rotation={[0, wing.rot, 0]}>
              {/* 1F Open White/Grey Stilted Pilotis Level (3.6m high, Photo 10 bottom!) */}
              <mesh position={[0, 1.8, 0]} castShadow>
                <boxGeometry args={[wing.len - 4, 3.6, wing.w - 3.5]} />
                <meshStandardMaterial color={isNight ? '#38404a' : '#dce1e8'} roughness={0.6} />
              </mesh>
              {/* 2F–5F Red-Brick & White Box-Grid Academic Body (14.8m high) */}
              <mesh position={[0, 11.0, 0]} castShadow receiveShadow>
                <boxGeometry args={[wing.len, 14.8, wing.w]} />
                <meshStandardMaterial
                  map={yucaiBrickTex}
                  color={isNight ? '#8f655c' : '#ffffff'}
                  roughness={0.62}
                  emissive={
                    selectedFacilityId === 'c-plot-school'
                      ? new THREE.Color('#4d2b22')
                      : isNight
                      ? new THREE.Color('#3b281c')
                      : new THREE.Color('#000000')
                  }
                  emissiveIntensity={0.55}
                />
              </mesh>
              {/* Solid Red-Brick Perforated Gable End-Caps (Photo 10 left & Photo 12 top-left!) */}
              {[-wing.len / 2 - 0.15, wing.len / 2 + 0.15].map((gx, gi) => (
                <mesh key={gi} position={[gx, 11.0, 0]} castShadow>
                  <boxGeometry args={[0.35, 15.2, wing.w + 0.2]} />
                  <meshStandardMaterial color={isNight ? '#592922' : '#ab4535'} roughness={0.7} />
                </mesh>
              ))}
              {/* Continuous Rooftop Sky-Park Garden (Terracotta Sky-Path + Green Turf + Rooftop Trees, Photo 06!) */}
              <mesh position={[0, 18.6, 0]}>
                <boxGeometry args={[wing.len - 1.2, 0.35, wing.w - 1.2]} />
                <meshStandardMaterial color={isNight ? '#5c392e' : '#cc7d66'} roughness={0.75} />
              </mesh>
              <mesh position={[0, 18.85, 0]}>
                <boxGeometry args={[wing.len - 5.0, 0.25, wing.w - 4.2]} />
                <meshStandardMaterial color={isNight ? '#214d2b' : '#4fa147'} roughness={0.85} />
              </mesh>
            </group>
          ))}

          {/* Iconic Pure-White Multi-Story Vertical-Louver Skybridge Spine & Open White Zig-Zag Staircase Core (Photo 11!) */}
          <group position={[-1, 0, -4]}>
            {/* Multi-Story White Connecting Spine */}
            {[4.2, 7.8, 11.4, 15.0].map((sy, si) => (
              <group key={si} position={[0, sy, 0]}>
                <mesh castShadow receiveShadow>
                  <boxGeometry args={[12.5, 0.65, 88]} />
                  <meshStandardMaterial color={isNight ? '#8a94a0' : '#f2f5f9'} roughness={0.45} />
                </mesh>
                {/* Dense White Vertical Sunshade Louver Fins along Skybridge (Photo 11 center!) */}
                {Array.from({ length: 18 }).map((_, fi) => (
                  <React.Fragment key={fi}>
                    <mesh position={[-6.1, 1.6, -38 + fi * 4.4]}>
                      <boxGeometry args={[0.16, 2.8, 0.22]} />
                      <meshStandardMaterial color={isNight ? '#838d99' : '#eef2f7'} roughness={0.45} />
                    </mesh>
                    <mesh position={[6.1, 1.6, -38 + fi * 4.4]}>
                      <boxGeometry args={[0.16, 2.8, 0.22]} />
                      <meshStandardMaterial color={isNight ? '#838d99' : '#eef2f7'} roughness={0.45} />
                    </mesh>
                  </React.Fragment>
                ))}
              </group>
            ))}

            {/* 5-Story Sculptural Pure-White Open Zig-Zag Staircase Core (Photo 11 center-right!) */}
            <group position={[9.5, 9.5, 8]}>
              <mesh castShadow>
                <boxGeometry args={[7.2, 19.0, 7.2]} />
                <meshStandardMaterial color={isNight ? '#8d97a3' : '#f5f8fc'} roughness={0.42} />
              </mesh>
              {[-6, -2, 2, 6].map((zy, zi) => (
                <mesh key={zi} position={[0, zy, 3.7]} rotation={[0, 0, zi % 2 === 0 ? 0.26 : -0.26]}>
                  <boxGeometry args={[6.4, 1.15, 0.4]} />
                  <meshStandardMaterial color="#ffffff" roughness={0.4} />
                </mesh>
              ))}
            </group>
          </group>

          {/* Ceremonial Red-Brick & Silver-Frame Main School Gate on EAST Side facing Sloped Guihang Rd (Zero Overhang onto Road!) */}
          <group position={[41.8, 0, 24]} rotation={[0, Math.PI / 2, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.12, 2.2]} receiveShadow>
              <planeGeometry args={[30, 4.4]} />
              <meshStandardMaterial color={isNight ? '#4c4642' : '#d8cfc6'} roughness={0.62} />
            </mesh>
            <mesh position={[0, 3.8, 0]} castShadow receiveShadow>
              <boxGeometry args={[26.4, 7.6, 3.2]} />
              <meshStandardMaterial color={isNight ? '#632d24' : '#bd523f'} roughness={0.65} />
            </mesh>
            <mesh position={[0, 3.8, 1.65]}>
              <planeGeometry args={[26.0, 7.4]} />
              <meshStandardMaterial map={yucaiGateTex} roughness={0.52} />
            </mesh>
            {[-7.2, -2.4, 2.4, 7.2].map((tx, ti) => (
              <group key={ti} position={[tx, 8.2, -0.6]}>
                <mesh scale={[1.3, 0.75, 1.1]} castShadow>
                  <icosahedronGeometry args={[1.45, 1]} />
                  <meshStandardMaterial color={isNight ? '#214d2c' : '#4fa346'} roughness={0.84} />
                </mesh>
                <mesh position={[0.7, -0.2, 0.3]} scale={[0.9, 0.65, 0.9]}>
                  <icosahedronGeometry args={[1.1, 1]} />
                  <meshStandardMaterial color={isNight ? '#1b4024' : '#3d8737'} roughness={0.86} />
                </mesh>
              </group>
            ))}
          </group>
        </group>
        </group>
      </group>

      {/* ================= 北侧薄片山拆除后新建：20,000㎡ 赤湾运动公园 & 栖山海境山体公园 ================= */}
      <ChiwanSportsPark
        isNight={isNight}
        isGoldenHour={isGoldenHour}
        showLabels={showLabels}
        selectedFacilityId={selectedFacilityId}
        onSelectFacility={onSelectFacility}
        sampleTerrainY={sampleChiwanMountainHeight}
      />

      {/* East TOD Context: Separate D-Plot, G-Plot & H-Plot Landscaped Podiums + F-Plot 文体中心 (Zero Road Collisions!) */}
      <group name="east-tod-plots">
        {/* D地块 Podium (x = 356..488) */}
        <mesh position={[422, 3.2, -4]} receiveShadow castShadow>
          <boxGeometry args={[128, 6.4, 136]} />
          <meshStandardMaterial color={isNight ? '#242d38' : '#d6d1c7'} roughness={0.76} />
        </mesh>
        <mesh position={[422, 6.5, -4]}>
          <boxGeometry args={[120, 0.25, 128]} />
          <meshStandardMaterial color={isNight ? '#1f452c' : '#589e4b'} roughness={0.85} />
        </mesh>
        {/* H地块 Podium East of Fuyou Rd (x = 526..618) */}
        <mesh position={[572, 3.2, -4]} receiveShadow castShadow>
          <boxGeometry args={[92, 6.4, 124]} />
          <meshStandardMaterial color={isNight ? '#242d38' : '#d6d1c7'} roughness={0.76} />
        </mesh>
        <mesh position={[572, 6.5, -4]}>
          <boxGeometry args={[84, 0.25, 116]} />
          <meshStandardMaterial color={isNight ? '#1f452c' : '#589e4b'} roughness={0.85} />
        </mesh>
        {/* G地块 Elevated Hillside Podium (x = 505..600, z = -132) */}
        <mesh position={[552, 8.0, -134]} receiveShadow castShadow>
          <boxGeometry args={[94, 16.0, 62]} />
          <meshStandardMaterial color={isNight ? '#293340' : '#dad5cb'} roughness={0.76} />
        </mesh>
        <mesh position={[552, 16.15, -134]}>
          <boxGeometry args={[88, 0.3, 56]} />
          <meshStandardMaterial color={isNight ? '#1f452c' : '#5ca34e'} roughness={0.85} />
        </mesh>
        {/* Sculptural Multi-Tier Cantilevered White-Glass F地块 文体中心 */}
        <group position={[448, 6.4, -86]}>
          <mesh position={[0, 4.2, 0]} castShadow>
            <boxGeometry args={[52, 8.4, 38]} />
            <meshPhysicalMaterial color={isNight ? '#354c63' : '#d8e2ec'} roughness={0.16} metalness={0.3} />
          </mesh>
          <mesh position={[-3, 11.2, 2]} rotation={[0, 0.06, 0]} castShadow>
            <boxGeometry args={[58, 5.4, 40]} />
            <meshPhysicalMaterial
              color={isNight ? '#4c6b8a' : '#eef3f8'}
              emissive={isNight ? '#8ab8e6' : '#000000'}
              emissiveIntensity={isNight ? 0.45 : 0}
              roughness={0.14}
              metalness={0.25}
            />
          </mesh>
          <mesh position={[2, 16.4, -1]} rotation={[0, -0.04, 0]} castShadow>
            <boxGeometry args={[54, 4.8, 36]} />
            <meshStandardMaterial color={isNight ? '#5d6c7d' : '#f5f8fc'} roughness={0.35} />
          </mesh>
        </group>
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
            <mesh position={[0, tw.size[1] / 2 + 1.5, 0]}>
              <boxGeometry args={[tw.size[0] * 0.86, 3.0, tw.size[2] * 0.86]} />
              <meshStandardMaterial
                color={isNight ? '#3c4754' : '#ded8cc'}
                emissive={isNight ? '#ffba59' : '#000000'}
                emissiveIntensity={isNight ? 0.45 : 0}
              />
            </mesh>
            {showLabels && tw.label && (
              <Html position={[0, tw.size[1] / 2 + 10, 0]} center zIndexRange={[8, 0]}>
                <div className="scene-context-chip">{tw.label}</div>
              </Html>
            )}
          </group>
        ))}
      </group>

      {/* Floating Geographic Context Labels (Zero behind-mountain clutter!) */}
      {showLabels && (
        <>
          <Html position={[-685, 68, 315]} center zIndexRange={[8, 0]}>
            <div className="scene-context-chip">赤湾左炮台 & 林则徐铜像</div>
          </Html>
          <Html position={[-135, 5, 238]} center zIndexRange={[8, 0]}>
            <div className="scene-context-chip">ZOZOTOP 价值营地</div>
          </Html>
          <Html position={[95, 8, 215]} center zIndexRange={[8, 0]}>
            <div className="scene-context-chip">威灵国际马术中心</div>
          </Html>
          <Html position={[154, 12, 114]} center zIndexRange={[8, 0]}>
            <button
              type="button"
              className="scene-landmark-tag scene-landmark-metro"
              onClick={() => onSelectFacility('zuopaotai-metro')}
            >
              12号线左炮台东站 · A出口
            </button>
          </Html>
          <Html position={[322, 11.8, 79]} center zIndexRange={[8, 0]}>
            <button
              type="button"
              className="scene-landmark-tag scene-landmark-metro"
              onClick={() => onSelectFacility('zuopaotai-metro')}
            >
              左炮台东站 · B出口
            </button>
          </Html>
          <Html position={[354, 13, 92]} center zIndexRange={[8, 0]}>
            <button
              type="button"
              className="scene-landmark-tag scene-landmark-metro"
              onClick={() => onSelectFacility('zuopaotai-metro')}
            >
              左炮台东站 · C出口 (商业广场)
            </button>
          </Html>
          <Html position={[252, 37.2, 14]} center zIndexRange={[8, 0]}>
            <button
              type="button"
              className="scene-landmark-tag"
              onClick={() => onSelectFacility('c-plot-school')}
            >
              蛇口育才教育集团 · 育才求真学校
            </button>
          </Html>
          <Html position={[-45, 22, 420]} center zIndexRange={[8, 0]}>
            <div className="scene-context-chip">赤湾/蛇口港码头 · 远眺香港青山</div>
          </Html>
          <Html position={[-35, 3, 134]} center zIndexRange={[8, 0]}>
            <div className="scene-road-label">赤湾路</div>
          </Html>
          <Html position={[-440, 3, 178]} center zIndexRange={[8, 0]}>
            <div className="scene-road-label">赤湾路 (西延段)</div>
          </Html>
          <Html position={[215, 3, 116]} center zIndexRange={[8, 0]}>
            <div className="scene-road-label">文忠路</div>
          </Html>
          <Html position={[330, 7.6, 28]} center zIndexRange={[8, 0]}>
            <div className="scene-road-label">归航路 (南低北高坡道)</div>
          </Html>
          <Html position={[318, 18.2, 35]} center zIndexRange={[8, 0]}>
            <div className="scene-context-chip">育才求真学校 · 东正门 (归航路)</div>
          </Html>
          <Html position={[635, 5, 105]} center zIndexRange={[8, 0]}>
            <div className="scene-road-label">兴海大道 (通往太子湾)</div>
          </Html>
          <Html position={[1040, 145, 130]} center zIndexRange={[8, 0]}>
            <div className="scene-context-chip">远眺蛇口太子湾 & 邮轮母港</div>
          </Html>
          <Html position={[506, 4, 24]} center zIndexRange={[8, 0]}>
            <div className="scene-road-label">福佑路</div>
          </Html>
          <Html position={[-156, 3.5, 58]} center zIndexRange={[8, 0]}>
            <div className="scene-road-label">营盘路</div>
          </Html>
          <Html position={[-86, 5.5, -86]} center zIndexRange={[8, 0]}>
            <div className="scene-road-label">威武路</div>
          </Html>
        </>
      )}
    </group>
  );
};
