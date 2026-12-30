import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import {
  getAcousticShedCellularTexture,
  getWaterNormalTexture,
} from './proceduralTextures';

interface ChiwanSportsParkProps {
  isNight: boolean;
  isGoldenHour: boolean;
  showLabels: boolean;
  selectedFacilityId: string | null;
  onSelectFacility: (id: string) => void;
  sampleTerrainY: (x: number, z: number) => number;
}

/**
 * Builds a curved, gently vaulted organic cellular-web Acoustic Shed Canopy mesh (`⑩ 隔音棚`)
 * with explicit (u, v) UVs so the white leaf-rib space-frame & silver acoustic louver texture maps cleanly,
 * plus perimeter steel colonnade skirt walls.
 */
function buildCurvedAcousticShedGeo(
  controlPts: [number, number, number][],
  halfWidths: number[],
  uRepeats: number
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    controlPts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'catmullrom',
    0.45
  );

  const segU = 56;
  const segV = 10; // Smooth shallow arch across width
  const pts = curve.getSpacedPoints(segU);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= segU; iu++) {
    const t = iu / segU;
    const p = pts[iu];
    const prev = pts[Math.max(0, iu - 1)];
    const next = pts[Math.min(segU, iu + 1)];
    const tan = next.clone().sub(prev).normalize();
    const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

    // Interpolate half-width along spine
    const wf = t * (halfWidths.length - 1);
    const wi = Math.min(halfWidths.length - 2, Math.floor(wf));
    const wt = wf - wi;
    const hw = halfWidths[wi] * (1 - wt) + halfWidths[wi + 1] * wt;

    for (let iv = 0; iv <= segV; iv++) {
      const vt = iv / segV; // 0 .. 1 across width
      const lat = (vt - 0.5) * 2 * hw;
      // Gentle aerodynamic shallow arch (+2.3m crown in center, +0.2m at eaves)
      const archY = Math.cos((vt - 0.5) * Math.PI) * 2.3;

      const vx = p.x + side.x * lat;
      const vy = p.y + archY;
      const vz = p.z + side.z * lat;

      positions.push(vx, vy, vz);
      uvs.push(t * uRepeats, vt);
    }
  }

  const stride = segV + 1;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * stride + iv;
      const b = (iu + 1) * stride + iv;
      const c = (iu + 1) * stride + (iv + 1);
      const d = iu * stride + (iv + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an elevated curved pedestrian overpass bridge (`空中跨桥人行通道`) crossing OVER the Acoustic Sheds!
 */
function buildPedestrianOverpassGeo(
  ptsList: [number, number, number][],
  halfW: number,
  yOffset: number,
  thickness: number
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(
    ptsList.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'catmullrom',
    0.45
  );
  const segs = 36;
  const pts = curve.getSpacedPoints(segs);
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const p = pts[i];
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(segs, i + 1)];
    const tan = next.clone().sub(prev).normalize();
    const side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

    const tl = p.clone().addScaledVector(side, -halfW);
    tl.y += yOffset + thickness;
    const tr = p.clone().addScaledVector(side, halfW);
    tr.y += yOffset + thickness;
    const br = p.clone().addScaledVector(side, halfW * 0.85);
    br.y += yOffset;
    const bl = p.clone().addScaledVector(side, -halfW * 0.85);
    bl.y += yOffset;

    positions.push(tl.x, tl.y, tl.z, tr.x, tr.y, tr.z, br.x, br.y, br.z, bl.x, bl.y, bl.z);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    indices.push(a + 0, b + 0, b + 1, a + 0, b + 1, a + 1);
    indices.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
    indices.push(a + 2, b + 2, b + 3, a + 2, b + 3, a + 3);
    indices.push(a + 3, b + 3, b + 0, a + 3, b + 0, a + 0);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export const ChiwanSportsPark: React.FC<ChiwanSportsParkProps> = ({
  isNight,
  showLabels,
  selectedFacilityId,
  onSelectFacility,
  sampleTerrainY,
}) => {
  const waterNormal = useMemo(() => {
    const t = getWaterNormalTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(4, 3);
    return t;
  }, []);

  const westShedTex = useMemo(() => {
    const t = getAcousticShedCellularTexture().clone();
    t.needsUpdate = true;
    return t;
  }, []);

  const {
    westAcousticShedGeo,
    eastAcousticShedGeo,
    overpassDecks,
    overpassWalkways,
    bridgeDeckGeo,
    bridgeRailGeo,
    bridgeColumns,
    hikingSegments,
    viewingDecks,
    peakPlatformPos,
  } = useMemo(() => {
    // 1) LEFT RED BOX — West Organic Cellular Acoustic Shed (`西段隔音棚 ⑩`, curving from Plot A NE corner to west edge of ⑤ Entrance Plaza!)
    const westShedGeo = buildCurvedAcousticShedGeo(
      [
        [88, 6.4, -124],
        [142, 6.4, -102],
        [214, 6.4, -88],
        [292, 6.4, -86],
      ],
      [11, 17, 19.5, 18.5],
      2.4
    );

    // 2) RIGHT RED BOX — East Organic Cellular Acoustic Shed (`东段隔音棚 ⑩`, curving from east edge of ⑤ Entrance Plaza NE past Football/Amphitheater/Cultural Center!)
    const eastShedGeo = buildCurvedAcousticShedGeo(
      [
        [346, 6.4, -88],
        [402, 6.4, -98],
        [462, 6.4, -118],
        [524, 6.4, -148],
      ],
      [19.0, 19.5, 18.0, 15.0],
      2.4
    );

    // 3) ELEVATED PEDESTRIAN OVERPASS BRIDGES (`上面有空中跨桥人行通道`) crossing right OVER both Acoustic Sheds!
    const overpassPaths: [number, number, number][][] = [
      // Bridge W1: Plot A NE Garden -> up & over West Acoustic Shed -> Sports Park West Loop
      [
        [104, 5.6, -98],
        [116, 11.4, -110],
        [132, 12.0, -124],
        [146, 12.0, -138],
      ],
      // Bridge W2: School / Plot A East Promenade -> up & over middle of West Acoustic Shed -> Basketball/Tennis Courts
      [
        [204, 3.2, -62],
        [206, 11.6, -86],
        [208, 12.2, -108],
        [210, 12.2, -122],
      ],
      // High-Line Skywalk Spine weaving over the crest of West Acoustic Shed into Entrance Plaza ⑤
      [
        [116, 11.4, -110],
        [168, 11.5, -96],
        [228, 11.6, -86],
        [292, 11.8, -96],
      ],
      // Bridge E1: D-Plot West Residential Garden -> up & over East Acoustic Shed ⑩ -> 5-a-side Football Pitches
      [
        [386, 6.6, -64],
        [385, 11.8, -92],
        [382, 12.4, -116],
      ],
      // Bridge E2: D-Plot East / Cultural Center Plaza -> up & over East Acoustic Shed ⑩ -> Lawn Amphitheater & Upper Courts
      [
        [466, 6.6, -86],
        [460, 12.2, -114],
        [454, 13.0, -136],
      ],
      // High-Line Skywalk Spine weaving over East Acoustic Shed ⑩ from Entrance Plaza ⑤ NE to Cultural Center
      [
        [344, 12.0, -98],
        [398, 11.8, -96],
        [458, 12.2, -115],
        [516, 12.4, -144],
      ],
    ];

    const opDecks = overpassPaths.map((pts) => buildPedestrianOverpassGeo(pts, 2.1, 0, 0.44));
    const opWalks = overpassPaths.map((pts) => buildPedestrianOverpassGeo(pts, 1.45, 0.5, 0.1));

    // 4) Main 840m Sports Park Elevated Running Skybridge Loop ②
    const loopPts = [
      new THREE.Vector3(122, 11.8, -136),
      new THREE.Vector3(172, 12.0, -124),
      new THREE.Vector3(228, 12.2, -120),
      new THREE.Vector3(286, 12.6, -122),
      new THREE.Vector3(318, 13.0, -126), // Passing right through 25m "海上升明月" Ring ⑧!
      new THREE.Vector3(358, 12.5, -120),
      new THREE.Vector3(418, 12.8, -122),
      new THREE.Vector3(468, 13.4, -138),
      new THREE.Vector3(436, 13.8, -166),
      new THREE.Vector3(372, 13.2, -168),
      new THREE.Vector3(316, 12.8, -154),
      new THREE.Vector3(252, 13.2, -170),
      new THREE.Vector3(186, 12.8, -168),
      new THREE.Vector3(138, 12.2, -156),
    ];

    const curve = new THREE.CatmullRomCurve3(loopPts, true, 'catmullrom', 0.45);
    const segs = 180;
    const frames = curve.computeFrenetFrames(segs, true);
    const pts = curve.getSpacedPoints(segs);

    const buildClosedRibbon = (halfW: number, yOffset: number, thickness: number) => {
      const positions: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const p = pts[i % segs];
        const t = frames.tangents[i % segs];
        const side = new THREE.Vector3(-t.z, 0, t.x).normalize();

        const tl = p.clone().addScaledVector(side, -halfW);
        tl.y += yOffset + thickness;
        const tr = p.clone().addScaledVector(side, halfW);
        tr.y += yOffset + thickness;
        const br = p.clone().addScaledVector(side, halfW * 0.86);
        br.y += yOffset;
        const bl = p.clone().addScaledVector(side, -halfW * 0.86);
        bl.y += yOffset;

        positions.push(tl.x, tl.y, tl.z, tr.x, tr.y, tr.z, br.x, br.y, br.z, bl.x, bl.y, bl.z);
      }
      for (let i = 0; i < segs; i++) {
        const a = i * 4;
        const b = (i + 1) * 4;
        indices.push(a + 0, b + 0, b + 1, a + 0, b + 1, a + 1);
        indices.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
        indices.push(a + 2, b + 2, b + 3, a + 2, b + 3, a + 3);
        indices.push(a + 3, b + 3, b + 0, a + 3, b + 0, a + 0);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    };

    const deckGeo = buildClosedRibbon(2.4, 0, 0.56);
    const railGeo = buildClosedRibbon(2.1, 0.56, 0.34);

    const cols: [number, number, number, number][] = [];
    for (let i = 0; i < segs; i += 8) {
      const p = pts[i];
      const baseH = 5.5;
      cols.push([p.x, (p.y + baseH) / 2, p.z, Math.max(1.5, p.y - baseH)]);
    }

    // ⑪ 600m Mountain Cliff Switchback Plank Skywalk (subdivided every ~8m)
    const trailWaypointsXZ: [number, number][] = [
      [252, -174],
      [308, -190],
      [262, -208],
      [322, -226],
      [256, -244],
      [328, -264],
      [212, -278],
      [152, -298],
      [196, -320],
      [134, -348],
      [184, -374],
      [148, -410],
      [216, -448],
    ];

    const segList: {
      mid: [number, number, number];
      len: number;
      rotY: number;
      pitch: number;
      isCliffSection: boolean;
      pierPos?: [number, number, number];
      pierH?: number;
    }[] = [];

    const cornerPts3D: THREE.Vector3[] = trailWaypointsXZ.map(([tx, tz], idx) => {
      const clearance = idx < 7 ? 4.4 : 3.8;
      return new THREE.Vector3(tx, sampleTerrainY(tx, tz) + clearance, tz);
    });

    for (let i = 0; i < trailWaypointsXZ.length - 1; i++) {
      const [ax, az] = trailWaypointsXZ[i];
      const [bx, bz] = trailWaypointsXZ[i + 1];
      const totalHoriz = Math.hypot(bx - ax, bz - az);
      const subSteps = Math.max(1, Math.ceil(totalHoriz / 8.5));
      const clearance = i < 6 ? 4.4 : 3.8;

      let prevPt = new THREE.Vector3(ax, sampleTerrainY(ax, az) + clearance, az);
      for (let s = 1; s <= subSteps; s++) {
        const t = s / subSteps;
        const nx = ax + (bx - ax) * t;
        const nz = az + (bz - az) * t;
        const groundY = sampleTerrainY(nx, nz);
        const nextPt = new THREE.Vector3(nx, groundY + clearance, nz);

        const diff = nextPt.clone().sub(prevPt);
        const len = diff.length();
        const horiz = Math.hypot(diff.x, diff.z);
        const rotY = Math.atan2(diff.x, diff.z);
        const pitch = -Math.atan2(diff.y, Math.max(0.01, horiz));
        const mid = prevPt.clone().add(nextPt).multiplyScalar(0.5);
        const midGround = sampleTerrainY(mid.x, mid.z);
        const pierH = Math.max(1.2, mid.y - midGround);

        segList.push({
          mid: [mid.x, mid.y, mid.z],
          len,
          rotY,
          pitch,
          isCliffSection: i < 6,
          pierPos: s % 2 === 1 ? [mid.x, mid.y - pierH / 2, mid.z] : undefined,
          pierH: s % 2 === 1 ? pierH : undefined,
        });
        prevPt = nextPt;
      }
    }

    const decks = [1, 3, 5].map((wpIdx) => {
      const p = cornerPts3D[wpIdx];
      return [p.x, p.y, p.z + 3.8] as [number, number, number];
    });

    const peak = cornerPts3D[cornerPts3D.length - 1];

    return {
      westAcousticShedGeo: westShedGeo,
      eastAcousticShedGeo: eastShedGeo,
      overpassDecks: opDecks,
      overpassWalkways: opWalks,
      bridgeDeckGeo: deckGeo,
      bridgeRailGeo: railGeo,
      bridgeColumns: cols,
      hikingSegments: segList,
      viewingDecks: decks,
      peakPlatformPos: [peak.x, peak.y, peak.z] as [number, number, number],
    };
  }, [sampleTerrainY]);

  const isSelected =
    selectedFacilityId === 'chiwan-sports-park' || selectedFacilityId === 'chiwan-mountain';

  return (
    <group name="chiwan-sports-and-mountain-park">
      <group
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta > 5) return;
          onSelectFacility('chiwan-sports-park');
        }}
      >
        {/* Main 20,000㎡ Sports Park Landscaped Valley Platform */}
        <mesh position={[292, 2.8, -156]} receiveShadow castShadow>
          <boxGeometry args={[460, 5.6, 128]} />
          <meshStandardMaterial
            color={isNight ? '#1b3b28' : '#4a8c44'}
            roughness={0.85}
            emissive={selectedFacilityId === 'chiwan-sports-park' ? '#1c4230' : '#000000'}
          />
        </mesh>

        {/* ⑤ 公园入口广场 (Central Dark-Asphalt & Stone Drop-Off Plaza between West & East Acoustic Sheds, Plan C #5!) */}
        <group position={[319, 2.85, -96]}>
          <mesh receiveShadow castShadow>
            <boxGeometry args={[46, 5.7, 36]} />
            <meshStandardMaterial color={isNight ? '#303842' : '#58606b'} roughness={0.65} />
          </mesh>
          {[0, 1, 2, 3].map((st) => (
            <mesh key={st} position={[0, -1.6 + st * 1.1, 18.5 - st * 1.8]} receiveShadow>
              <boxGeometry args={[36, 0.8, 2.2]} />
              <meshStandardMaterial color={isNight ? '#58626e' : '#dce2e8'} roughness={0.5} />
            </mesh>
          ))}
        </group>

        {/* ================= ⑩ 西段与东段有机叶脉流线网格隔音棚 (Exact Match to Plan C Red Boxes!) ================= */}
        <group name="organic-cellular-acoustic-sheds">
          {/* West Acoustic Shed (Left Red Box: between Plot A / Yucai School & Basketball/Tennis Courts) */}
          <mesh geometry={westAcousticShedGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              map={westShedTex}
              color={isNight ? '#9db0c4' : '#ffffff'}
              emissive={isNight ? '#3c5f82' : '#000000'}
              emissiveIntensity={isNight ? 0.35 : 0}
              roughness={0.28}
              metalness={0.22}
              clearcoat={0.6}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* West Shed Supporting Colonnade Base Wall */}
          {[102, 134, 166, 198, 230, 262, 286].map((wx, wi) => {
            const wz = -114 + Math.min(1, wi / 4) * 28;
            return (
              <React.Fragment key={`wcol-${wi}`}>
                <mesh position={[wx, 3.3, wz + 15]} castShadow>
                  <cylinderGeometry args={[0.38, 0.45, 6.6, 8]} />
                  <meshStandardMaterial color="#cfd7e0" metalness={0.4} roughness={0.45} />
                </mesh>
                {/* Row of Perimeter Street Trees lining South Edge of West Shed (Plan C!) */}
                <group position={[wx, 0.4, wz + 20]} scale={0.78}>
                  <mesh position={[0, 1.6, 0]}>
                    <cylinderGeometry args={[0.14, 0.24, 3.2, 6]} />
                    <meshStandardMaterial color="#59483a" />
                  </mesh>
                  <mesh position={[0, 3.8, 0]} scale={[1.15, 0.85, 1.15]} castShadow>
                    <icosahedronGeometry args={[1.9, 1]} />
                    <meshStandardMaterial color={isNight ? '#1e452b' : '#4e964b'} roughness={0.84} />
                  </mesh>
                </group>
              </React.Fragment>
            );
          })}

          {/* East Acoustic Shed ⑩ (Right Red Box: between D-Plot & 5-a-side Football / Lawn Amphitheater / Cultural Center) */}
          <mesh geometry={eastAcousticShedGeo} castShadow receiveShadow>
            <meshPhysicalMaterial
              map={westShedTex}
              color={isNight ? '#9db0c4' : '#ffffff'}
              emissive={isNight ? '#3c5f82' : '#000000'}
              emissiveIntensity={isNight ? 0.35 : 0}
              roughness={0.28}
              metalness={0.22}
              clearcoat={0.6}
              side={THREE.DoubleSide}
            />
          </mesh>
          {[356, 386, 418, 450, 482, 514].map((ex, ei) => {
            const ez = -88 - ei * 11.5;
            return (
              <mesh key={`ecol-${ei}`} position={[ex, 3.3, ez + 15]} castShadow>
                <cylinderGeometry args={[0.38, 0.45, 6.6, 8]} />
                <meshStandardMaterial color="#cfd7e0" metalness={0.4} roughness={0.45} />
              </mesh>
            );
          })}
        </group>

        {/* ================= 隔音棚上方多层空中跨桥人行通道 (Elevated Overpass Pedestrian Skywalks!) ================= */}
        <group name="acoustic-shed-pedestrian-overpasses">
          {overpassDecks.map((geo, idx) => (
            <mesh key={`opd-${idx}`} geometry={geo} castShadow receiveShadow>
              <meshStandardMaterial
                color={isNight ? '#d6e2f0' : '#f7f9fc'}
                emissive={isNight ? '#4f74a3' : '#000000'}
                emissiveIntensity={isNight ? 0.42 : 0}
                roughness={0.32}
                metalness={0.14}
              />
            </mesh>
          ))}
          {overpassWalkways.map((geo, idx) => (
            <mesh key={`opw-${idx}`} geometry={geo}>
              <meshStandardMaterial
                color={isNight ? '#58b4ff' : '#2d7fb8'}
                emissive={isNight ? '#4da6ff' : '#000000'}
                emissiveIntensity={isNight ? 0.95 : 0}
                roughness={0.45}
                polygonOffset
                polygonOffsetFactor={-1}
                polygonOffsetUnits={-2}
              />
            </mesh>
          ))}
          {/* Overpass Bridge Piers straddling the Acoustic Sheds */}
          {[
            [116, 11.4, -110],
            [206, 11.6, -86],
            [204, 5.5, -64],
            [385, 11.8, -92],
            [460, 12.2, -114],
          ].map(([px, py, pz], pi) => (
            <mesh key={`opp-${pi}`} position={[px, py / 2, pz]} castShadow>
              <cylinderGeometry args={[0.34, 0.42, py, 8]} />
              <meshStandardMaterial color="#dce3ec" metalness={0.45} roughness={0.38} />
            </mesh>
          ))}
        </group>

        {/* ================= ④ 室外篮球场/网球场 + ③ 极限运动场 ================= */}
        <group position={[224, 5.74, -148]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[102, 48]} />
            <meshStandardMaterial color={isNight ? '#3a434d' : '#cfd6de'} roughness={0.68} />
          </mesh>

          {/* ③ Concrete Extreme Skate Bowl */}
          <group position={[44, 0.12, 8]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <circleGeometry args={[10.5, 28]} />
              <meshStandardMaterial color={isNight ? '#4c545e' : '#dce1e6'} roughness={0.52} />
            </mesh>
            {[-3.6, 3.4].map((bx, bi) => (
              <mesh key={bi} rotation={[-Math.PI / 2, 0, 0]} position={[bx, 0.06, bi === 0 ? -2.2 : 2.4]}>
                <ringGeometry args={[2.0, 4.0, 24]} />
                <meshStandardMaterial color="#b4bcc6" roughness={0.45} />
              </mesh>
            ))}
          </group>

          {/* 2 Tennis Courts */}
          {[-32, -14].map((tx, ti) => (
            <group key={`tennis-${ti}`} position={[tx, 0.1, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <planeGeometry args={[15.5, 30]} />
                <meshStandardMaterial color="#2c5f9e" roughness={0.65} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
                <planeGeometry args={[11.0, 23.8]} />
                <meshStandardMaterial color="#3c8c6e" roughness={0.62} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
              </mesh>
              <mesh position={[0, 0.55, 0]}>
                <boxGeometry args={[11.4, 0.95, 0.08]} />
                <meshStandardMaterial color="#f2f6fa" transparent opacity={0.55} depthWrite={false} />
              </mesh>
            </group>
          ))}

          {/* 2 Basketball Courts */}
          {[5, 24].map((bx, bi) => (
            <group key={`bball-${bi}`} position={[bx, 0.1, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <planeGeometry args={[17.2, 30]} />
                <meshStandardMaterial color="#275996" roughness={0.65} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
                <planeGeometry args={[15.0, 28.0]} />
                <meshStandardMaterial color="#468fd4" roughness={0.62} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
              </mesh>
              {[-13.5, 13.5].map((hz, hi) => (
                <mesh key={hi} position={[0, 2.7, hz]}>
                  <boxGeometry args={[1.8, 1.15, 0.14]} />
                  <meshStandardMaterial color="#f5f8fc" />
                </mesh>
              ))}
            </group>
          ))}

          {[-26, 8, 36].map((lx, li) => (
            <group key={li} position={[lx, 0, -17]}>
              <mesh position={[0, 7.5, 0]}>
                <cylinderGeometry args={[0.14, 0.22, 15, 6]} />
                <meshStandardMaterial color="#5c6670" />
              </mesh>
              <mesh position={[0, 15.2, 0.8]}>
                <boxGeometry args={[1.8, 0.35, 0.9]} />
                <meshStandardMaterial
                  color="#fff5db"
                  emissive={isNight ? '#ffd280' : '#000000'}
                  emissiveIntensity={isNight ? 2.6 : 0}
                />
              </mesh>
            </group>
          ))}
        </group>

        {/* ================= ⑧ 25m「海上升明月」环形构筑 + ⑨ 雨水收集渠 ================= */}
        <group position={[318, 5.72, -132]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 4]} receiveShadow>
            <planeGeometry args={[36, 24]} />
            <meshPhysicalMaterial
              normalMap={waterNormal}
              normalScale={new THREE.Vector2(0.22, 0.22)}
              color={isNight ? '#0a192e' : '#1d6b87'}
              roughness={0.05}
              metalness={0.35}
              clearcoat={1}
              envMapIntensity={1.8}
            />
          </mesh>

          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-12, 0.1, -18]} receiveShadow>
            <circleGeometry args={[13, 28]} />
            <meshStandardMaterial color={isNight ? '#16454f' : '#2e8c85'} roughness={0.55} />
          </mesh>

          <group position={[0, 12.8, 0]} rotation={[0, 0.22, 0.08]}>
            <mesh castShadow>
              <torusGeometry args={[11.6, 1.45, 24, 72]} />
              <meshPhysicalMaterial
                color={isNight ? '#d8e4ff' : '#f4f7fb'}
                emissive={isNight ? '#96a8ff' : '#ffffff'}
                emissiveIntensity={isNight ? 1.85 : 0.08}
                roughness={0.18}
                metalness={0.15}
                clearcoat={0.9}
              />
            </mesh>
            <mesh>
              <torusGeometry args={[10.2, 0.42, 16, 64]} />
              <meshStandardMaterial
                color="#e6f4ff"
                emissive={isNight ? '#7cd4ff' : '#000000'}
                emissiveIntensity={isNight ? 2.4 : 0}
              />
            </mesh>
          </group>

          {isNight && (
            <pointLight position={[0, 14, 6]} intensity={26} distance={75} decay={1.5} color="#9bb8ff" />
          )}
        </group>

        {/* ================= ⑥ 五人足球场 + ① 草坪剧场 + 文体中心露天球场 (Plan C Upper-Right!) ================= */}
        <group position={[372, 5.75, -144]}>
          {[-13, 13].map((fx, fi) => (
            <group key={fi} position={[fx, 0, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <planeGeometry args={[22, 38]} />
                <meshStandardMaterial color={fi === 0 ? '#3f9642' : '#4aa34d'} roughness={0.78} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
                <ringGeometry args={[3.2, 3.45, 24]} />
                <meshBasicMaterial color="#f2f6fa" />
              </mesh>
              {[-17.5, 17.5].map((gz, gi) => (
                <mesh key={gi} position={[0, 1.1, gz]}>
                  <boxGeometry args={[4.2, 2.1, 0.25]} />
                  <meshStandardMaterial color="#f5f8fc" transparent opacity={0.5} depthWrite={false} />
                </mesh>
              ))}
            </group>
          ))}
        </group>

        {/* ① 草坪剧场 LAWN THEATER */}
        <group position={[434, 5.75, -146]} rotation={[0, -0.35, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]} receiveShadow>
            <circleGeometry args={[16.0, 36]} />
            <meshStandardMaterial color={isNight ? '#245432' : '#5cb34c'} roughness={0.82} />
          </mesh>
          {[1, 2, 3, 4].map((tier) => (
            <mesh
              key={tier}
              position={[0, tier * 0.55, -2]}
              rotation={[-Math.PI / 2, 0, 0]}
              receiveShadow
              castShadow
            >
              <ringGeometry
                args={[14.0 + tier * 2.7, 15.7 + tier * 2.7, 36, 1, 0.15, Math.PI * 1.15]}
              />
              <meshStandardMaterial
                color={tier % 2 === 0 ? '#65b553' : '#ebeff5'}
                roughness={0.65}
              />
            </mesh>
          ))}
        </group>

        {/* 文体中心露天网球/泳池平台 (Plan C Upper-Right white rectangular court deck north of East Acoustic Shed!) */}
        <group position={[492, 6.2, -168]} rotation={[0, -0.52, 0]}>
          <mesh receiveShadow castShadow>
            <boxGeometry args={[48, 1.2, 32]} />
            <meshStandardMaterial color={isNight ? '#444e59' : '#e2e7ed'} roughness={0.55} />
          </mesh>
          {[-11, 11].map((cx, ci) => (
            <mesh key={ci} rotation={[-Math.PI / 2, 0, 0]} position={[cx, 0.65, 0]}>
              <planeGeometry args={[18, 25]} />
              <meshStandardMaterial color={ci === 0 ? '#3a88b8' : '#469678'} roughness={0.5} />
            </mesh>
          ))}
        </group>

        {/* ================= ② 840m 纯白流线型空中运动慢跑连桥 ================= */}
        <group name="elevated-running-skybridge">
          <mesh geometry={bridgeDeckGeo} castShadow receiveShadow>
            <meshStandardMaterial
              color={isNight ? '#cdd8e6' : '#f4f7fb'}
              emissive={isNight ? '#5878a8' : '#000000'}
              emissiveIntensity={isNight ? 0.35 : 0}
              roughness={0.35}
              metalness={0.15}
            />
          </mesh>
          <mesh geometry={bridgeRailGeo}>
            <meshPhysicalMaterial
              color={isNight ? '#7dc4ff' : '#3a9db5'}
              emissive={isNight ? '#5caeff' : '#000000'}
              emissiveIntensity={isNight ? 0.85 : 0}
              roughness={0.15}
              transparent
              opacity={0.65}
            />
          </mesh>
          {bridgeColumns.map(([cx, cy, cz, ch], idx) => (
            <mesh key={idx} position={[cx, cy, cz]} castShadow>
              <cylinderGeometry args={[0.32, 0.38, ch, 8]} />
              <meshStandardMaterial color="#cfd6de" metalness={0.45} roughness={0.4} />
            </mesh>
          ))}
        </group>

        {/* Shade Tree Groves across Sports Park */}
        {[
          [148, -142], [164, -162], [278, -132], [292, -162],
          [344, -162], [356, -168], [406, -128], [416, -168],
          [462, -132], [452, -172], [266, -166], [398, -168],
        ].map(([tx, tz], ti) => (
          <group key={`sp-tree-${ti}`} position={[tx, 5.7, tz]} scale={0.9 + (ti % 3) * 0.16}>
            <mesh position={[0, 1.8, 0]} castShadow>
              <cylinderGeometry args={[0.16, 0.28, 3.6, 6]} />
              <meshStandardMaterial color="#59483a" roughness={0.9} />
            </mesh>
            <mesh position={[0, 4.3, 0]} scale={[1.25, 0.88, 1.2]} castShadow>
              <icosahedronGeometry args={[2.2, 1]} />
              <meshStandardMaterial color={isNight ? '#1b4029' : ti % 2 === 0 ? '#3a7d40' : '#4c944c'} roughness={0.84} />
            </mesh>
            <mesh position={[1.1, 3.8, 0.5]} scale={[0.9, 0.75, 0.9]}>
              <icosahedronGeometry args={[1.6, 1]} />
              <meshStandardMaterial color={isNight ? '#224d31' : '#5ca656'} roughness={0.82} />
            </mesh>
          </group>
        ))}
      </group>

      {/* ================= ⑪ 栖山海境 · 600m 悬崖架空登山栈道 + 压型钢锈板观海挑台 + 218.3m 山顶观景平台 ================= */}
      <group
        name="cliff-plank-hiking-trail"
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('chiwan-mountain');
        }}
      >
        <mesh position={[250, 7.2, -172]} castShadow>
          <boxGeometry args={[0.9, 2.8, 0.45]} />
          <meshStandardMaterial
            color="#f2c94c"
            emissive={isNight ? '#f2b830' : '#000000'}
            emissiveIntensity={isNight ? 1.2 : 0}
            roughness={0.4}
          />
        </mesh>

        {hikingSegments.map((seg, idx) => (
          <React.Fragment key={idx}>
            {seg.pierPos && seg.pierH && (
              <mesh position={seg.pierPos}>
                <cylinderGeometry args={[0.16, 0.2, seg.pierH, 6]} />
                <meshStandardMaterial color="#6e7782" metalness={0.6} roughness={0.4} />
              </mesh>
            )}
            <group position={seg.mid} rotation={[0, seg.rotY, 0]}>
              <group rotation={[seg.pitch, 0, 0]}>
                <mesh castShadow>
                  <boxGeometry args={[2.9, 0.3, seg.len + 0.45]} />
                  <meshStandardMaterial
                    color={seg.isCliffSection ? '#a4aeb8' : '#c2a788'}
                    metalness={0.48}
                    roughness={0.44}
                  />
                </mesh>
                {[-1.36, 1.36].map((rx, ri) => (
                  <mesh key={ri} position={[rx, 0.68, 0]}>
                    <boxGeometry args={[0.14, 0.16, seg.len + 0.45]} />
                    <meshStandardMaterial
                      color="#d89f62"
                      emissive={isNight ? '#ffb04d' : '#000000'}
                      emissiveIntensity={isNight ? 1.5 : 0}
                      roughness={0.55}
                    />
                  </mesh>
                ))}
              </group>
            </group>
          </React.Fragment>
        ))}

        {viewingDecks.map((pos, idx) => (
          <group key={idx} position={pos}>
            <mesh castShadow>
              <boxGeometry args={[4.6, 1.35, 9.5]} />
              <meshStandardMaterial color="#7d432d" metalness={0.45} roughness={0.62} />
            </mesh>
            <mesh position={[0, 0.55, 0]}>
              <boxGeometry args={[4.1, 0.2, 9.0]} />
              <meshStandardMaterial color="#9aa3ad" metalness={0.6} roughness={0.4} />
            </mesh>
            <mesh position={[0, -2.4, -2.5]} rotation={[0.65, 0, 0]}>
              <boxGeometry args={[0.45, 0.45, 7.2]} />
              <meshStandardMaterial color="#6e7782" metalness={0.7} roughness={0.35} />
            </mesh>
          </group>
        ))}

        <group position={peakPlatformPos}>
          <mesh position={[0, 0.4, 3]} castShadow>
            <cylinderGeometry args={[11.5, 9.2, 1.4, 6]} />
            <meshStandardMaterial
              color={isNight ? '#4c5663' : '#e6ebf0'}
              emissive={isSelected && isNight ? '#ffba59' : '#000000'}
              emissiveIntensity={0.4}
              roughness={0.48}
            />
          </mesh>
          <mesh position={[0, 1.65, 3]}>
            <cylinderGeometry args={[11.4, 11.4, 1.1, 6, 1, true]} />
            <meshPhysicalMaterial
              color="#a8d0eb"
              emissive={isNight ? '#ffca78' : '#000000'}
              emissiveIntensity={isNight ? 1.1 : 0}
              transparent
              opacity={0.55}
              roughness={0.1}
            />
          </mesh>
        </group>
      </group>

      {/* ================= 3D 悬浮地标标签 ================= */}
      {showLabels && (
        <>
          <Html position={[318, 34, -132]} center zIndexRange={[8, 0]}>
            <button
              type="button"
              className="scene-landmark-tag scene-landmark-metro"
              onClick={() => onSelectFacility('chiwan-sports-park')}
            >
              赤湾运动公园 · 海上升明月地标
            </button>
          </Html>
          <Html position={[212, 15, -88]} center zIndexRange={[8, 0]}>
            <div className="scene-context-chip">隔音棚及跨桥人行通道 (西段)</div>
          </Html>
          <Html position={[426, 15, -106]} center zIndexRange={[8, 0]}>
            <div className="scene-context-chip">隔音棚及跨桥人行通道 (东段⑩)</div>
          </Html>
          <Html
            position={[peakPlatformPos[0], peakPlatformPos[1] + 10, peakPlatformPos[2]]}
            center
            zIndexRange={[8, 0]}
          >
            <button
              type="button"
              className="scene-landmark-tag scene-landmark-mountain"
              onClick={() => onSelectFacility('chiwan-mountain')}
            >
              栖山海境登山栈道 · 文天祥纪念公园观景台
            </button>
          </Html>
        </>
      )}
    </group>
  );
};
