import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Html } from '@react-three/drei';
import { getWaterNormalTexture } from './proceduralTextures';

interface ChiwanSportsParkProps {
  isNight: boolean;
  isGoldenHour: boolean;
  showLabels: boolean;
  selectedFacilityId: string | null;
  onSelectFacility: (id: string) => void;
  sampleTerrainY: (x: number, z: number) => number;
}

/**
 * 20,000㎡ 赤湾运动公园 & 栖山海境山体公园 (built after demolishing the northern thin rock spur 赤湾薄片山):
 * - ⑩ 地铁车辆段隔声棚顶高线公园 (linking Plot A NE entrance, Plot C School, and Sports Park)
 * - ② 840m 纯白流线型双层空中慢跑连桥 (white aerodynamic GRC ribbon bridge with glass guardrails & LED cove)
 * - ⑧ 25m「海上升明月」发光圆环城市地标 + 镜面水景入口广场 (aligned with Guihang Rd mountain-sea corridor)
 * - ④ 综合运动区：2片标准硅PU篮球场 + 2片国际标准网球场 + ③ 混凝土碗池滑板极限运动场 + ⑤ 儿童自然探索区 + 雨水花园
 * - ⑥ 2片五人制绿茵足球场 (1,800㎡)
 * - ① 伴山草坪剧场 & 林下台阶剧场 (stepping into 文体中心)
 * - ⑪ 600m「栖山海境」之字形悬崖架空镀锌格栅登山栈道 + 3座压型钢锈板悬挑观海平台 + 218.3m 文天祥山顶观景平台
 */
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

  // 840m White Aerodynamic Elevated Running Skybridge Loop + Column Supports + Cliff Hiking Trail
  const {
    bridgeDeckGeo,
    bridgeRailGeo,
    bridgeColumns,
    hikingSegments,
    viewingDecks,
    peakPlatformPos,
  } = useMemo(() => {
    // Closed 3D spline loop matching Page 7 & Page 16 Master Plan (x = +115..+472, z = -176..-106)
    const loopPts = [
      new THREE.Vector3(115, 11.2, -126), // West High-Line link from Plot A (Units 4 & 5)
      new THREE.Vector3(165, 11.8, -118), // Above Acoustic Shield & Skate Bowl
      new THREE.Vector3(228, 12.2, -112), // South of Basketball & Tennis Courts
      new THREE.Vector3(286, 12.6, -118), // West approach to Moon Ring
      new THREE.Vector3(318, 13.0, -125), // Passing right through 25m "海上升明月" Ring!
      new THREE.Vector3(356, 12.4, -116), // South of 5-a-side Football Pitches
      new THREE.Vector3(418, 12.6, -112), // Approaching Cultural Center & Lawn Amphitheater
      new THREE.Vector3(468, 13.4, -132), // East loop turnaround wrapping Lawn Amphitheater ①
      new THREE.Vector3(435, 13.8, -162), // North mountain-edge arc behind Amphitheater
      new THREE.Vector3(372, 13.2, -166), // Behind Football Pitches
      new THREE.Vector3(316, 12.8, -152), // Behind Moon Ring & Rainwater Garden
      new THREE.Vector3(252, 13.2, -168), // Passing ① Hiking Trail Entrance ("赤湾山径")
      new THREE.Vector3(186, 12.8, -166), // North of Tennis/Basketball Courts
      new THREE.Vector3(136, 12.0, -152), // West forest turnaround
    ];

    const curve = new THREE.CatmullRomCurve3(loopPts, true, 'catmullrom', 0.45);

    // Flat aerodynamic bridge ribbon cross-section extruded along closed 3D curve
    const segs = 180;
    const frames = curve.computeFrenetFrames(segs, true);
    const pts = curve.getSpacedPoints(segs);

    const buildRibbon = (halfW: number, yOffset: number, thickness: number) => {
      const positions: number[] = [];
      const indices: number[] = [];

      for (let i = 0; i <= segs; i++) {
        const p = pts[i % segs];
        // Horizontal binormal in XZ plane so bridge deck never banks/tilts sideways
        const t = frames.tangents[i % segs];
        const side = new THREE.Vector3(-t.z, 0, t.x).normalize();

        const tl = p.clone().addScaledVector(side, -halfW);
        tl.y += yOffset + thickness;
        const tr = p.clone().addScaledVector(side, halfW);
        tr.y += yOffset + thickness;
        const bl = p.clone().addScaledVector(side, -halfW * 0.86);
        bl.y += yOffset;
        const br = p.clone().addScaledVector(side, halfW * 0.86);
        br.y += yOffset;

        positions.push(
          tl.x, tl.y, tl.z,
          tr.x, tr.y, tr.z,
          br.x, br.y, br.z,
          bl.x, bl.y, bl.z
        );
      }

      for (let i = 0; i < segs; i++) {
        const a = i * 4;
        const b = (i + 1) * 4;
        // Top deck
        indices.push(a + 0, b + 0, b + 1, a + 0, b + 1, a + 1);
        // Right fascia
        indices.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
        // Bottom soffit
        indices.push(a + 2, b + 2, b + 3, a + 2, b + 3, a + 3);
        // Left fascia
        indices.push(a + 3, b + 3, b + 0, a + 3, b + 0, a + 0);
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    };

    const deckGeo = buildRibbon(2.4, 0, 0.58);
    const railGeo = buildRibbon(2.2, 0.58, 0.35);

    const cols: [number, number, number, number][] = [];
    for (let i = 0; i < segs; i += 8) {
      const p = pts[i];
      const baseH = 5.5;
      cols.push([p.x, (p.y + baseH) / 2, p.z, Math.max(1.5, p.y - baseH)]);
    }

    // ⑪ 600m Mountain Cliff Switchback Plank Skywalk (subdivided every ~8m so it hugs convex ridges cleanly with ZERO terrain clipping!)
    const trailWaypointsXZ: [number, number][] = [
      [252, -172], // ① 登山径入口 ("赤湾山径")
      [308, -188], // East cliff traverse 1 -> Viewing Deck 1
      [262, -206], // Switchback 2
      [322, -224], // Switchback 3 -> Viewing Deck 2 (Page 48 Corten balcony!)
      [256, -242], // Switchback 4
      [328, -262], // Switchback 5 -> Viewing Deck 3
      [212, -276], // Mid-mountain traverse west
      [152, -296], // West ecological grating switchback 1
      [196, -318], // Switchback 2
      [134, -346], // Switchback 3
      [184, -372], // Switchback 4
      [148, -408], // Upper ridge handmade trail ④
      [216, -448], // ⑤ 文天祥山顶观景平台 (218.3m Summit Sea-Viewing Deck, Page 53!)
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

    // 3 Cantilevered Corten-Steel ("仿集装箱压型钢锈板", Page 48 & 49!) Cliff Sea-Viewing Balconies
    const decks = [1, 3, 5].map((wpIdx) => {
      const p = cornerPts3D[wpIdx];
      return [p.x, p.y, p.z + 3.8] as [number, number, number];
    });

    const peak = cornerPts3D[cornerPts3D.length - 1];

    return {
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
      {/* ================= 运动公园基底绿地 & 地铁车辆段隔声棚上盖覆土台地 (+5.6m Base Deck) ================= */}
      <group
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('chiwan-sports-park');
        }}
      >
        {/* Main 20,000㎡ Sports Park Landscaped Valley Platform (extended north into foothill so zero grey seam appears!) */}
        <mesh position={[285, 2.8, -152]} receiveShadow castShadow>
          <boxGeometry args={[445, 5.6, 122]} />
          <meshStandardMaterial
            color={isNight ? '#1b3b28' : '#4a8c44'}
            roughness={0.85}
            emissive={selectedFacilityId === 'chiwan-sports-park' ? '#1c4230' : '#000000'}
          />
        </mesh>

        {/* Grand Mountain-Sea Entrance Staircase & 72-Car Park Drop-Off Plaza connecting Guihang Rd directly to Moon Ring (Page 9 & Image 03!) */}
        <group position={[324, 2.8, -104]} rotation={[0, 0.08, 0]}>
          <mesh receiveShadow castShadow>
            <boxGeometry args={[36, 5.5, 24]} />
            <meshStandardMaterial color={isNight ? '#47505c' : '#dce2e8'} roughness={0.55} />
          </mesh>
          {[0, 1, 2, 3].map((st) => (
            <mesh key={st} position={[0, -1.8 + st * 1.1, 13 - st * 1.8]} receiveShadow>
              <boxGeometry args={[28, 0.8, 2.2]} />
              <meshStandardMaterial color={isNight ? '#58626e' : '#e8edf2'} roughness={0.5} />
            </mesh>
          ))}
        </group>

        {/* ⑩ 隔声棚顶高线公园与光伏采光带 (Connecting Plot A NE corner Units 4/5 across Weiwu Rd to Sports Park, Page 5 & 74!) */}
        <group position={[118, 5.6, -134]} rotation={[0, -0.24, 0]}>
          <mesh position={[0, 1.8, 0]} castShadow receiveShadow>
            <boxGeometry args={[108, 3.6, 34]} />
            <meshStandardMaterial color={isNight ? '#333d47' : '#dce2e8'} roughness={0.55} />
          </mesh>
          {/* High-Line Rooftop Linear Lawn & Photovoltaic Acoustic Skylight Strips */}
          <mesh position={[0, 3.7, -4]} receiveShadow>
            <boxGeometry args={[102, 0.25, 18]} />
            <meshStandardMaterial color={isNight ? '#214d2e' : '#58a34d'} roughness={0.84} />
          </mesh>
          {[-32, -10, 12, 34].map((px, pi) => (
            <mesh key={pi} position={[px, 3.82, 8]}>
              <boxGeometry args={[16, 0.22, 8.5]} />
              <meshPhysicalMaterial
                color={isNight ? '#294866' : '#4e7ca3'}
                roughness={0.14}
                metalness={0.45}
                clearcoat={1}
              />
            </mesh>
          ))}
        </group>

        {/* ================= ④ 丛林觅氧 · 综合运动区 (2篮球场 + 2网球场 + ③ 滑板极限碗池 + ⑤ 儿童探索区, Page 7 & 29!) ================= */}
        <group position={[224, 5.72, -142]}>
          {/* Silver-Grey Sports Plaza Apron */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[104, 54]} />
            <meshStandardMaterial color={isNight ? '#3a434d' : '#cfd6de'} roughness={0.68} />
          </mesh>

          {/* ③ Concrete Extreme Skate Bowl & Pump Track (`极限运动场`, West end under Skybridge, Page 28!) */}
          <group position={[-42, 0.12, 2]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <circleGeometry args={[11.5, 28]} />
              <meshStandardMaterial color={isNight ? '#4c545e' : '#dce1e6'} roughness={0.52} />
            </mesh>
            {[-4.2, 3.8].map((bx, bi) => (
              <mesh key={bi} rotation={[-Math.PI / 2, 0, 0]} position={[bx, 0.06, bi === 0 ? -2.5 : 2.8]}>
                <ringGeometry args={[2.2, 4.4, 24]} />
                <meshStandardMaterial color="#b4bcc6" roughness={0.45} />
              </mesh>
            ))}
          </group>

          {/* 2 International Standard Tennis Courts (`23.8m × 11m`, Indigo & Acrylic Green, Page 29!) */}
          {[-17, 1].map((tx, ti) => (
            <group key={`tennis-${ti}`} position={[tx, 0.08, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <planeGeometry args={[15.5, 31]} />
                <meshStandardMaterial color="#2c5f9e" roughness={0.65} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
                <planeGeometry args={[11.0, 23.8]} />
                <meshStandardMaterial color="#3c8c6e" roughness={0.62} />
              </mesh>
              {/* Tennis Center Net */}
              <mesh position={[0, 0.55, 0]}>
                <boxGeometry args={[11.4, 0.95, 0.08]} />
                <meshStandardMaterial color="#f2f6fa" wireframe />
              </mesh>
            </group>
          ))}

          {/* 2 International FIBA Silicon-PU Basketball Courts (`28m × 15m`, Two-Tone Blue, Page 29!) */}
          {[20, 39].map((bx, bi) => (
            <group key={`bball-${bi}`} position={[bx, 0.08, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <planeGeometry args={[17.2, 31]} />
                <meshStandardMaterial color="#275996" roughness={0.65} />
              </mesh>
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
                <planeGeometry args={[15.0, 28.0]} />
                <meshStandardMaterial color="#468fd4" roughness={0.62} />
              </mesh>
              {[-13.5, 13.5].map((hz, hi) => (
                <mesh key={hi} position={[0, 2.7, hz]}>
                  <boxGeometry args={[1.8, 1.15, 0.14]} />
                  <meshStandardMaterial color="#f5f8fc" />
                </mesh>
              ))}
            </group>
          ))}

          {/* Court High-Mast Sports Floodlights */}
          {[-26, 10, 46].map((lx, li) => (
            <group key={li} position={[lx, 0, -18]}>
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

        {/* ================= ⑧ 25m「海上升明月」发光圆环城市地标 + 镜面水景主入口广场 + 低碳雨水花园 (Page 39–41, 70, 76!) ================= */}
        <group position={[318, 5.7, -126]}>
          {/* Black-Mirror Reflection Water Pool at Entrance Plaza (Page 40!) */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 4]} receiveShadow>
            <planeGeometry args={[38, 26]} />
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

          {/* Low-Carbon Rainwater Bioswale Garden behind the Moon Ring (`低碳雨水花园`, Page 24!) */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-6, 0.1, -22]} receiveShadow>
            <circleGeometry args={[14, 28]} />
            <meshStandardMaterial color={isNight ? '#16454f' : '#2e8c85'} roughness={0.55} />
          </mesh>

          {/* Monumental 25m-Tall Sculpted White "海上升明月" Ring Landmark (Glowing Starlight Violet-Cyan-Pearl at Night, Page 40!) */}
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
            {/* Inner Crescent Starlight Mist/Light-Curtain Ring Core at Night (Page 40 & 41!) */}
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

        {/* ================= ⑥ 2片标准五人制绿茵足球场 (1,800㎡, Page 7 & Page 46!) ================= */}
        <group position={[376, 5.75, -138]}>
          {[-14, 14].map((fx, fi) => (
            <group key={fi} position={[fx, 0, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
                <planeGeometry args={[23, 40]} />
                <meshStandardMaterial color={fi === 0 ? '#3f9642' : '#4aa34d'} roughness={0.78} />
              </mesh>
              {/* Crisp White 5-a-side Touchlines */}
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
                <ringGeometry args={[3.4, 3.65, 24]} />
                <meshBasicMaterial color="#f2f6fa" />
              </mesh>
              {[-18.5, 18.5].map((gz, gi) => (
                <mesh key={gi} position={[0, 1.1, gz]}>
                  <boxGeometry args={[4.2, 2.1, 0.25]} />
                  <meshStandardMaterial color="#f5f8fc" wireframe />
                </mesh>
              ))}
            </group>
          ))}
        </group>

        {/* ================= ① 300㎡ 伴山草坪剧场 & 林下台阶剧场 (Stepping into 文体中心, Page 7 & 20!) ================= */}
        <group position={[438, 5.75, -138]} rotation={[0, -0.35, 0]}>
          {/* Central Circular Open-Air Lawn Stage */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.1, 0]} receiveShadow>
            <circleGeometry args={[16.5, 36]} />
            <meshStandardMaterial color={isNight ? '#245432' : '#5cb34c'} roughness={0.82} />
          </mesh>
          {/* 4 Concentric Crescent White-Stone & Turf Amphitheater Seating Tiers */}
          {[1, 2, 3, 4].map((tier) => (
            <mesh
              key={tier}
              position={[0, tier * 0.55, -2]}
              rotation={[-Math.PI / 2, 0, 0]}
              receiveShadow
              castShadow
            >
              <ringGeometry
                args={[14.5 + tier * 2.8, 16.2 + tier * 2.8, 36, 1, 0.15, Math.PI * 1.15]}
              />
              <meshStandardMaterial
                color={tier % 2 === 0 ? '#65b553' : '#ebeff5'}
                roughness={0.65}
              />
            </mesh>
          ))}
        </group>

        {/* ================= ② 840m 纯白流线型空中运动慢跑连桥 (Elevated White GRC Ribbon Bridge, Page 7, 16, 25!) ================= */}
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
          {/* Translucent Glass Guardrail & Cyan Running Surface Accent */}
          <mesh geometry={bridgeRailGeo}>
            <meshPhysicalMaterial
              color={isNight ? '#7dc4ff' : '#3a9db5'}
              emissive={isNight ? '#5caeff' : '#000000'}
              emissiveIntensity={isNight ? 0.85 : 0}
              roughness={0.15}
              transparent
              opacity={0.62}
            />
          </mesh>
          {/* Slender Architectural Steel Columns supporting Skybridge */}
          {bridgeColumns.map(([cx, cy, cz, ch], idx) => (
            <mesh key={idx} position={[cx, cy, cz]} castShadow>
              <cylinderGeometry args={[0.32, 0.38, ch, 8]} />
              <meshStandardMaterial color="#cfd6de" metalness={0.45} roughness={0.4} />
            </mesh>
          ))}
        </group>

        {/* Lush Shade Tree Groves across Sports Park Plazas & Amphitheater Rim (Page 7 & Page 40!) */}
        {[
          [148, -124], [158, -158], [174, -120], [278, -120], [292, -156],
          [302, -114], [336, -114], [344, -156], [356, -162], [408, -116],
          [416, -164], [462, -118], [472, -152], [452, -166], [266, -162],
          [198, -114], [244, -114], [398, -162],
        ].map(([tx, tz], ti) => (
          <group key={`sp-tree-${ti}`} position={[tx, 5.7, tz]} scale={0.9 + (ti % 3) * 0.18}>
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

      {/* ================= ⑪ 栖山海境 · 600m 悬崖架空登山栈道 + 压型钢锈板观海挑台 + 218.3m 山顶观景平台 (Page 46–53!) ================= */}
      <group
        name="cliff-plank-hiking-trail"
        onClick={(e) => {
          e.stopPropagation();
          onSelectFacility('chiwan-mountain');
        }}
      >
        {/* ① "赤湾山径" Bright Yellow Trailhead Totem Sign at Foot of Trail (Page 47!) */}
        <mesh position={[250, 7.2, -170]} castShadow>
          <boxGeometry args={[0.9, 2.8, 0.45]} />
          <meshStandardMaterial
            color="#f2c94c"
            emissive={isNight ? '#f2b830' : '#000000'}
            emissiveIntensity={isNight ? 1.2 : 0}
            roughness={0.4}
          />
        </mesh>

        {/* Switchback Galvanized-Grating Elevated Plank Walk Segments + Support Piers + Warm Bamboo Handrails */}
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

        {/* ③ 3 Cantilevered Corten-Steel ("仿集装箱侧板压型钢锈板") Cliff Sea-Viewing Balconies (exact match to Page 48 & 49!) */}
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
            {/* Diagonal Steel Strut bracing into Cliff Rock */}
            <mesh position={[0, -2.4, -2.5]} rotation={[0.65, 0, 0]}>
              <boxGeometry args={[0.45, 0.45, 7.2]} />
              <meshStandardMaterial color="#6e7782" metalness={0.7} roughness={0.35} />
            </mesh>
          </group>
        ))}

        {/* ⑤ 218.3m 文天祥山顶瞰海观景大平台 (Summit Sea-Viewing Sky-Deck, Page 46 & Page 53!) */}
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
          <Html position={[318, 34, -126]} center zIndexRange={[8, 0]}>
            <button
              type="button"
              className="scene-landmark-tag scene-landmark-metro"
              onClick={() => onSelectFacility('chiwan-sports-park')}
            >
              赤湾运动公园 · 海上升明月地标
            </button>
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
              栖山海境登山栈道 · 山顶观景台
            </button>
          </Html>
        </>
      )}
    </group>
  );
};
