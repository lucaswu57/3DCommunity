import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { sampleChiwanMountainHeight } from './solarAndTerrain';

interface RealisticTrafficMetroAndBirdsProps {
  isNight: boolean;
  lampFactor: number;
  showLabels: boolean;
  selectedFacilityId: string | null;
  onSelectFacility: (id: string) => void;
}

type VehicleModelKind = 'han-ev' | 'aito-m9' | 'model-y' | 'sz-taxi' | 'sz-bus' | 'port-truck';

interface VehicleSpawnSpec {
  id: string;
  corridor: 'chiwan' | 'guihang' | 'xinghai' | 'wenzhong';
  kind: VehicleModelKind;
  laneZ: number; // +Z = right-hand lane for +X travel; -Z = right-hand lane for -X travel
  dir: 1 | -1;
  speed: number; // m/s
  phaseOffset: number; // initial distance along corridor
  span: number; // total corridor travel span
  bodyColor: string;
  roofColor?: string;
  containerColor?: string;
}

// ============================================================================
// Shared Extruded Manufacturer-Inspired Vehicle Body & Cabin Silhouettes
// (Built once & shared across all vehicles for 60fps performance!)
// ============================================================================

function buildExtrudedProfile(pts: [number, number][], width: number, bevel = 0.08): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  pts.forEach(([x, y], i) => {
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  // Center along Z (vehicle width axis)
  geo.translate(0, 0, -(width - bevel * 2) / 2);
  return geo;
}

interface SharedAutoGeometries {
  sedanBody: THREE.ExtrudeGeometry;
  sedanGlass: THREE.ExtrudeGeometry;
  suvBody: THREE.ExtrudeGeometry;
  suvGlass: THREE.ExtrudeGeometry;
  crossoverBody: THREE.ExtrudeGeometry;
  crossoverGlass: THREE.ExtrudeGeometry;
  metroCabNose: THREE.ExtrudeGeometry;
  metroCarShell: THREE.ExtrudeGeometry;
  wheelTire: THREE.CylinderGeometry;
  wheelRim: THREE.CylinderGeometry;
}

let cachedAutoGeos: SharedAutoGeometries | null = null;

function getSharedAutoGeometries(): SharedAutoGeometries {
  if (cachedAutoGeos) return cachedAutoGeos;

  // 1) BYD Han EV / Executive Fastback Sedan (4.98m long × 1.90m wide × 1.48m tall)
  const sedanBody = buildExtrudedProfile(
    [
      [-2.46, 0.22],
      [-2.38, 0.92],
      [-1.82, 1.02],
      [-0.95, 1.42],
      [0.45, 1.45],
      [1.32, 1.04],
      [2.32, 0.84],
      [2.48, 0.56],
      [2.42, 0.2],
    ],
    1.88,
    0.09
  );
  const sedanGlass = buildExtrudedProfile(
    [
      [-1.72, 1.01],
      [-0.92, 1.44],
      [0.44, 1.47],
      [1.24, 1.03],
    ],
    1.62,
    0.04
  );

  // 2) AITO M9 / Li Auto L9 Full-Size Flagship SUV (5.20m long × 1.98m wide × 1.78m tall)
  const suvBody = buildExtrudedProfile(
    [
      [-2.56, 0.26],
      [-2.5, 1.16],
      [-2.15, 1.72],
      [0.88, 1.75],
      [1.56, 1.16],
      [2.46, 1.04],
      [2.58, 0.68],
      [2.52, 0.25],
    ],
    1.96,
    0.1
  );
  const suvGlass = buildExtrudedProfile(
    [
      [-2.36, 1.18],
      [-2.08, 1.73],
      [0.84, 1.77],
      [1.48, 1.17],
    ],
    1.72,
    0.04
  );

  // 3) Tesla Model Y / Shenzhen EV Crossover (4.76m long × 1.92m wide × 1.62m tall)
  const crossoverBody = buildExtrudedProfile(
    [
      [-2.36, 0.24],
      [-2.32, 1.04],
      [-1.58, 1.42],
      [-0.45, 1.6],
      [0.62, 1.56],
      [1.46, 1.05],
      [2.28, 0.86],
      [2.38, 0.56],
      [2.32, 0.22],
    ],
    1.9,
    0.09
  );
  const crossoverGlass = buildExtrudedProfile(
    [
      [-1.88, 1.06],
      [-1.42, 1.46],
      [-0.42, 1.63],
      [0.6, 1.59],
      [1.38, 1.06],
    ],
    1.64,
    0.04
  );

  // 4) Shenzhen Metro Line 12 Unmanned A-Type Train Streamlined Bullet Cab Nose & Rounded Car Shell
  const metroCabNose = buildExtrudedProfile(
    [
      [-1.8, 0.35],
      [-1.8, 3.52],
      [0.15, 3.52],
      [1.15, 3.18],
      [2.05, 1.85],
      [2.22, 0.92],
      [1.98, 0.35],
    ],
    2.98,
    0.14
  );

  const metroCarShell = buildExtrudedProfile(
    [
      [-6.55, 0.35],
      [-6.55, 3.36],
      [-6.35, 3.52],
      [6.35, 3.52],
      [6.55, 3.36],
      [6.55, 0.35],
    ],
    2.98,
    0.12
  );

  const wheelTire = new THREE.CylinderGeometry(0.36, 0.36, 0.25, 16);
  wheelTire.rotateX(Math.PI / 2);

  const wheelRim = new THREE.CylinderGeometry(0.22, 0.22, 0.27, 10);
  wheelRim.rotateX(Math.PI / 2);

  cachedAutoGeos = {
    sedanBody,
    sedanGlass,
    suvBody,
    suvGlass,
    crossoverBody,
    crossoverGlass,
    metroCabNose,
    metroCarShell,
    wheelTire,
    wheelRim,
  };
  return cachedAutoGeos;
}

// ============================================================================
// Single Realistic Multi-Part Vehicle Component (+X forward orientation)
// ============================================================================

const RealisticVehicleMesh: React.FC<{
  spec: VehicleSpawnSpec;
  lampFactor: number;
  wheelRefs: React.MutableRefObject<THREE.Mesh[]>;
}> = ({ spec, lampFactor, wheelRefs }) => {
  const geos = useMemo(() => getSharedAutoGeometries(), []);
  const lightsOn = lampFactor > 0.08;
  const headIntensity = 0.7 + lampFactor * 2.8;
  const tailIntensity = 0.6 + lampFactor * 2.4;

  // 1) Shenzhen Pure-Electric City Bus (10.6m BYD K8 style)
  if (spec.kind === 'sz-bus') {
    const wheelPositions: [number, number, number][] = [
      [3.15, 0.48, 1.16],
      [3.15, 0.48, -1.16],
      [-2.85, 0.48, 1.16],
      [-2.85, 0.48, -1.16],
    ];
    return (
      <group rotation={[0, spec.dir === 1 ? 0 : Math.PI, 0]}>
        {/* Lower Ocean-Blue Skirt & Upper White Roof Body */}
        <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
          <boxGeometry args={[10.5, 1.35, 2.48]} />
          <meshStandardMaterial color={spec.bodyColor} metalness={0.35} roughness={0.32} />
        </mesh>
        <mesh position={[0, 2.38, 0]} castShadow>
          <boxGeometry args={[10.42, 1.34, 2.44]} />
          <meshStandardMaterial color="#f1f5f9" metalness={0.2} roughness={0.36} />
        </mesh>
        {/* Continuous Dark Panoramic Passenger Window Ribbon + Front Windshield */}
        <mesh position={[0.1, 2.24, 0]}>
          <boxGeometry args={[10.5, 0.96, 2.49]} />
          <meshStandardMaterial color="#18222e" metalness={0.65} roughness={0.18} />
        </mesh>
        {/* Roof Battery & AC Pod */}
        <mesh position={[-0.4, 3.16, 0]} castShadow>
          <boxGeometry args={[6.4, 0.26, 1.75]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
        </mesh>
        {/* Glowing Amber LED Route Sign ("M489") & Headlights/Taillights */}
        <mesh position={[5.26, 2.82, 0]}>
          <boxGeometry args={[0.06, 0.26, 1.4]} />
          <meshStandardMaterial color="#ffb84d" emissive="#ff9900" emissiveIntensity={1.6 + lampFactor} />
        </mesh>
        {[-0.92, 0.92].map((wz, i) => (
          <React.Fragment key={i}>
            <mesh position={[5.26, 0.78, wz]}>
              <boxGeometry args={[0.08, 0.22, 0.42]} />
              <meshStandardMaterial color="#fff9e6" emissive="#fff0c2" emissiveIntensity={headIntensity} />
            </mesh>
            <mesh position={[-5.26, 0.95, wz]}>
              <boxGeometry args={[0.08, 0.34, 0.32]} />
              <meshStandardMaterial color="#ff473d" emissive="#ff2a1f" emissiveIntensity={tailIntensity} />
            </mesh>
          </React.Fragment>
        ))}
        {wheelPositions.map((wp, wi) => (
          <group key={wi} position={wp} scale={1.32}>
            <mesh
              geometry={geos.wheelTire}
              ref={(el) => {
                if (el) wheelRefs.current[wi] = el;
              }}
            >
              <meshStandardMaterial color="#1c2026" roughness={0.82} />
            </mesh>
            <mesh geometry={geos.wheelRim}>
              <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.28} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  // 2) Chiwan Port Container Semi-Truck (Tractor Cab + 40ft Shipping Container)
  if (spec.kind === 'port-truck') {
    const truckWheels: [number, number, number][] = [
      [4.55, 0.5, 1.18],
      [4.55, 0.5, -1.18],
      [1.85, 0.5, 1.18],
      [1.85, 0.5, -1.18],
      [-3.85, 0.5, 1.18],
      [-3.85, 0.5, -1.18],
      [-5.15, 0.5, 1.18],
      [-5.15, 0.5, -1.18],
    ];
    return (
      <group rotation={[0, spec.dir === 1 ? 0 : Math.PI, 0]}>
        {/* Heavy Tractor Cab + Roof Aero Fairing */}
        <mesh position={[4.1, 1.65, 0]} castShadow>
          <boxGeometry args={[2.75, 2.35, 2.42]} />
          <meshStandardMaterial color={spec.bodyColor} metalness={0.35} roughness={0.38} />
        </mesh>
        <mesh position={[3.95, 3.05, 0]} rotation={[0, 0, -0.28]} castShadow>
          <boxGeometry args={[1.9, 0.65, 2.34]} />
          <meshStandardMaterial color={spec.bodyColor} roughness={0.4} />
        </mesh>
        {/* Cab Windshield */}
        <mesh position={[5.49, 2.08, 0]}>
          <boxGeometry args={[0.06, 0.92, 2.16]} />
          <meshStandardMaterial color="#182330" metalness={0.7} roughness={0.15} />
        </mesh>
        {/* Steel Semi-Trailer Chassis */}
        <mesh position={[-1.4, 0.88, 0]} castShadow>
          <boxGeometry args={[10.4, 0.34, 2.38]} />
          <meshStandardMaterial color="#333b45" metalness={0.5} roughness={0.55} />
        </mesh>
        {/* 40ft Corrugated Shipping Container */}
        <mesh position={[-1.65, 2.36, 0]} castShadow receiveShadow>
          <boxGeometry args={[9.8, 2.58, 2.44]} />
          <meshStandardMaterial color={spec.containerColor || '#1f5a8c'} roughness={0.62} />
        </mesh>
        {/* Headlights & Rear Marker Lights */}
        {[-0.88, 0.88].map((wz, i) => (
          <React.Fragment key={i}>
            <mesh position={[5.49, 0.86, wz]}>
              <boxGeometry args={[0.08, 0.22, 0.38]} />
              <meshStandardMaterial color="#fff8e0" emissive="#ffecb3" emissiveIntensity={headIntensity} />
            </mesh>
            <mesh position={[-6.58, 0.9, wz]}>
              <boxGeometry args={[0.08, 0.2, 0.36]} />
              <meshStandardMaterial color="#ff4236" emissive="#ff2419" emissiveIntensity={tailIntensity} />
            </mesh>
          </React.Fragment>
        ))}
        {truckWheels.map((wp, wi) => (
          <group key={wi} position={wp} scale={1.36}>
            <mesh
              geometry={geos.wheelTire}
              ref={(el) => {
                if (el) wheelRefs.current[wi] = el;
              }}
            >
              <meshStandardMaterial color="#1b1f24" roughness={0.85} />
            </mesh>
            <mesh geometry={geos.wheelRim}>
              <meshStandardMaterial color="#aeb8c4" metalness={0.65} roughness={0.32} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  // 3) Passenger Cars: BYD Han EV ('han-ev'), AITO M9 / Li L9 ('aito-m9'), Tesla Model Y ('model-y'), Shenzhen Taxi ('sz-taxi')
  const isSuv = spec.kind === 'aito-m9';
  const isSedan = spec.kind === 'han-ev';
  const bodyGeo = isSuv ? geos.suvBody : isSedan ? geos.sedanBody : geos.crossoverBody;
  const glassGeo = isSuv ? geos.suvGlass : isSedan ? geos.sedanGlass : geos.crossoverGlass;
  const wheelScale = isSuv ? 1.08 : 0.98;
  const wheelY = isSuv ? 0.39 : 0.35;
  const frontX = isSuv ? 2.55 : isSedan ? 2.45 : 2.35;
  const rearX = isSuv ? -2.53 : isSedan ? -2.43 : -2.33;
  const wheelbaseHalf = isSuv ? 1.56 : isSedan ? 1.48 : 1.42;
  const trackHalf = isSuv ? 0.92 : 0.88;

  const carWheels: [number, number, number][] = [
    [wheelbaseHalf, wheelY, trackHalf],
    [wheelbaseHalf, wheelY, -trackHalf],
    [-wheelbaseHalf, wheelY, trackHalf],
    [-wheelbaseHalf, wheelY, -trackHalf],
  ];

  return (
    <group rotation={[0, spec.dir === 1 ? 0 : Math.PI, 0]}>
      {/* Sculpted Metallic / Pearl Exterior Body */}
      <mesh geometry={bodyGeo} castShadow receiveShadow>
        <meshPhysicalMaterial
          color={spec.bodyColor}
          metalness={0.45}
          roughness={0.24}
          clearcoat={0.85}
          clearcoatRoughness={0.14}
        />
      </mesh>

      {/* Dark Tinted Panoramic Cabin Greenhouse & Windshield */}
      <mesh geometry={glassGeo}>
        <meshPhysicalMaterial
          color="#131c26"
          metalness={0.6}
          roughness={0.12}
          clearcoat={0.9}
        />
      </mesh>

      {/* AITO M9 Two-Tone Silver Floating Roof & Roof-Brow 192-Line LiDAR Pod */}
      {isSuv && (
        <>
          {spec.roofColor && (
            <mesh position={[-0.58, 1.76, 0]}>
              <boxGeometry args={[2.86, 0.08, 1.58]} />
              <meshStandardMaterial color={spec.roofColor} metalness={0.55} roughness={0.22} />
            </mesh>
          )}
          <mesh position={[0.88, 1.81, 0]}>
            <boxGeometry args={[0.32, 0.09, 0.36]} />
            <meshStandardMaterial color="#1c232b" metalness={0.5} roughness={0.3} />
          </mesh>
        </>
      )}

      {/* Shenzhen Electric Taxi White Side Stripes & Glowing Roof "TAXI" Crown */}
      {spec.kind === 'sz-taxi' && (
        <>
          <mesh position={[-0.1, 0.68, 0]}>
            <boxGeometry args={[3.6, 0.22, 1.94]} />
            <meshStandardMaterial color="#f5f8fc" roughness={0.3} />
          </mesh>
          <mesh position={[-0.15, 1.7, 0]}>
            <boxGeometry args={[0.52, 0.2, 0.88]} />
            <meshStandardMaterial
              color="#fff4cc"
              emissive="#ffb833"
              emissiveIntensity={1.2 + lampFactor * 1.4}
            />
          </mesh>
        </>
      )}

      {/* Left & Right Side Wing Mirrors */}
      {[-0.98, 0.98].map((mz, mi) => (
        <mesh key={mi} position={[0.78, isSuv ? 1.16 : 1.02, mz]}>
          <boxGeometry args={[0.2, 0.12, 0.16]} />
          <meshStandardMaterial color={spec.bodyColor} metalness={0.4} roughness={0.28} />
        </mesh>
      ))}

      {/* Front Matrix LED Headlights / Full-Width NEV Star-Ring DRL Bar */}
      {isSuv || isSedan ? (
        <mesh position={[frontX, isSuv ? 0.78 : 0.64, 0]}>
          <boxGeometry args={[0.08, 0.1, 1.66]} />
          <meshStandardMaterial
            color="#f5fbff"
            emissive="#d9f2ff"
            emissiveIntensity={headIntensity}
          />
        </mesh>
      ) : (
        [-0.68, 0.68].map((hz, hi) => (
          <mesh key={hi} position={[frontX, 0.64, hz]}>
            <boxGeometry args={[0.08, 0.14, 0.36]} />
            <meshStandardMaterial
              color="#fffbe8"
              emissive="#fff0bf"
              emissiveIntensity={headIntensity}
            />
          </mesh>
        ))
      )}

      {/* Soft Headlight Road Projection Cone on Asphalt at Dusk/Night */}
      {lightsOn && (
        <mesh position={[frontX + 3.4, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[6.4, 2.5]} />
          <meshBasicMaterial
            color="#ffe9b3"
            transparent
            opacity={0.16 * lampFactor}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Continuous Crimson Through-Type LED Taillight Bar (贯穿式尾灯) */}
      <mesh position={[rearX, isSuv ? 1.04 : 0.86, 0]}>
        <boxGeometry args={[0.08, 0.11, 1.68]} />
        <meshStandardMaterial
          color="#ff3b30"
          emissive="#ff2217"
          emissiveIntensity={tailIntensity}
        />
      </mesh>

      {/* 4 Rotating 3D Tires & 5-Spoke Alloy Rims */}
      {carWheels.map((wp, wi) => (
        <group key={wi} position={wp} scale={wheelScale}>
          <mesh
            geometry={geos.wheelTire}
            ref={(el) => {
              if (el) wheelRefs.current[wi] = el;
            }}
          >
            <meshStandardMaterial color="#1a1e24" roughness={0.82} />
          </mesh>
          <mesh geometry={geos.wheelRim}>
            <meshStandardMaterial
              color={spec.kind === 'model-y' ? '#2c333d' : '#d6dde6'}
              metalness={0.75}
              roughness={0.25}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
};

// ============================================================================
// Articulated 3D Bird (Offshore Seagull or Chiwan Mountain Kite / Egret)
// ============================================================================

interface BirdSeed {
  id: string;
  species: 'seagull' | 'mountain-kite' | 'mountain-egret';
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  baseAlt: number;
  altAmp: number;
  w1: number;
  w2: number;
  w3: number;
  ph1: number;
  ph2: number;
  ph3: number;
  flapFreq: number;
  glideCycle: number;
  scale: number;
}

function evalBirdPos(b: BirdSeed, t: number, out: THREE.Vector3) {
  // Multi-harmonic incommensurate irrational frequencies -> organic trajectory-free flight!
  const x =
    b.cx +
    Math.sin(t * b.w1 + b.ph1) * b.rx +
    Math.cos(t * b.w2 + b.ph2) * (b.rx * 0.46) +
    Math.sin(t * b.w3 + b.ph3) * (b.rx * 0.24);

  const z =
    b.cz +
    Math.cos(t * b.w1 * 0.91 + b.ph2) * b.rz +
    Math.sin(t * b.w2 * 1.07 + b.ph3) * (b.rz * 0.48) +
    Math.cos(t * b.w3 * 0.83 + b.ph1) * (b.rz * 0.25);

  const verticalWave =
    Math.sin(t * b.w2 * 1.35 + b.ph1) * b.altAmp +
    Math.cos(t * b.w3 * 1.9 + b.ph2) * (b.altAmp * 0.45);

  if (b.species === 'seagull') {
    const y = Math.max(11, b.baseAlt + verticalWave);
    out.set(x, y, z);
  } else {
    // Mountain birds follow Chiwan Mountain forest canopy & swoop to forage!
    const groundY = sampleChiwanMountainHeight(x, z);
    const y = Math.max(groundY + 10, groundY + b.baseAlt + verticalWave);
    out.set(x, y, z);
  }
}

const ArticulatedBird: React.FC<{
  bird: BirdSeed;
  isNight: boolean;
}> = ({ bird, isNight }) => {
  const rootRef = useRef<THREE.Group>(null);
  const leftWingRef = useRef<THREE.Group>(null);
  const leftOuterRef = useRef<THREE.Group>(null);
  const rightWingRef = useRef<THREE.Group>(null);
  const rightOuterRef = useRef<THREE.Group>(null);

  const pPrev = useMemo(() => new THREE.Vector3(), []);
  const pCurr = useMemo(() => new THREE.Vector3(), []);
  const pNext = useMemo(() => new THREE.Vector3(), []);

  const isGull = bird.species === 'seagull';
  const isKite = bird.species === 'mountain-kite';

  const bodyCol = isKite
    ? isNight
      ? '#2b221b'
      : '#8a6242'
    : isNight
    ? '#8fa0b5'
    : '#f7fafe';
  const mantleCol = isKite
    ? isNight
      ? '#241c16'
      : '#755034'
    : isGull
    ? isNight
      ? '#74869c'
      : '#cfd8e3'
    : bodyCol;
  const wingTipCol = isKite ? '#38261a' : isGull ? '#2c3540' : '#e6edf5';

  useFrame(({ clock }) => {
    if (!rootRef.current) return;
    const t = clock.getElapsedTime();
    const dt = 0.08;

    evalBirdPos(bird, t - dt, pPrev);
    evalBirdPos(bird, t, pCurr);
    evalBirdPos(bird, t + dt, pNext);

    rootRef.current.position.copy(pCurr);

    const vx = (pNext.x - pPrev.x) / (2 * dt);
    const vy = (pNext.y - pPrev.y) / (2 * dt);
    const vz = (pNext.z - pPrev.z) / (2 * dt);
    const speedSq = Math.max(0.01, vx * vx + vz * vz);
    const speed3D = Math.sqrt(speedSq + vy * vy);

    // Acceleration for natural banking roll into turns
    const ax = (pNext.x - 2 * pCurr.x + pPrev.x) / (dt * dt);
    const az = (pNext.z - 2 * pCurr.z + pPrev.z) / (dt * dt);
    const turnCurvature = (vz * ax - vx * az) / Math.pow(speedSq, 1.25);

    const yaw = Math.atan2(vx, vz);
    const pitch = THREE.MathUtils.clamp(-Math.asin(vy / Math.max(0.1, speed3D)), -0.45, 0.45);
    const bank = THREE.MathUtils.clamp(turnCurvature * 1.65, -0.52, 0.52);

    rootRef.current.rotation.set(pitch, yaw, bank, 'YXZ');

    // Biomechanical Flap-vs-Glide State:
    // Flaps actively when climbing (vy > 0.35) or during periodic burst window; glides in thermal V-dihedral otherwise!
    const cycleWave = Math.sin((t * Math.PI * 2) / bird.glideCycle + bird.ph1);
    const climbDrive = THREE.MathUtils.clamp((vy + 0.3) * 0.65, 0, 1);
    const flapEnvelope = THREE.MathUtils.clamp(cycleWave * 0.85 + climbDrive, 0.06, 1.0);

    const phase = t * bird.flapFreq * Math.PI * 2 + bird.ph2;
    const innerAngle =
      0.13 * (1 - flapEnvelope) + Math.sin(phase) * 0.52 * flapEnvelope;
    const outerAngle =
      -0.08 * (1 - flapEnvelope) + Math.sin(phase - 0.55) * 0.44 * flapEnvelope;

    if (leftWingRef.current && rightWingRef.current) {
      leftWingRef.current.rotation.z = innerAngle;
      rightWingRef.current.rotation.z = -innerAngle;
    }
    if (leftOuterRef.current && rightOuterRef.current) {
      leftOuterRef.current.rotation.z = outerAngle;
      rightOuterRef.current.rotation.z = -outerAngle;
    }
  });

  return (
    <group ref={rootRef} scale={bird.scale}>
      {/* Streamlined Avian Body + Head + Beak (+Z forward) */}
      <mesh rotation={[Math.PI / 2, 0, 0]} scale={[0.72, 1.0, 0.68]}>
        <capsuleGeometry args={[0.16, 0.72, 4, 8]} />
        <meshStandardMaterial color={bodyCol} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.05, 0.56]}>
        <sphereGeometry args={[0.12, 8, 8]} />
        <meshStandardMaterial color={bodyCol} roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.03, 0.74]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.045, 0.22, 6]} />
        <meshStandardMaterial color={isKite ? '#c9a64b' : '#f0a830'} roughness={0.5} />
      </mesh>
      {/* Fanned Tail (forked V-tail on Shenzhen Black-Eared Kite!) */}
      <mesh position={[0, 0.02, -0.58]} rotation={[0.08, 0, 0]}>
        <boxGeometry args={[isKite ? 0.36 : 0.26, 0.03, 0.38]} />
        <meshStandardMaterial color={mantleCol} roughness={0.75} />
      </mesh>

      {/* Left Hinged Wing (+X) */}
      <group ref={leftWingRef} position={[0.1, 0.05, 0.06]}>
        <mesh position={[0.42, 0, -0.02]} rotation={[0, -0.08, 0]}>
          <boxGeometry args={[0.86, 0.035, 0.36]} />
          <meshStandardMaterial color={mantleCol} roughness={0.72} />
        </mesh>
        <group ref={leftOuterRef} position={[0.84, 0, -0.05]}>
          <mesh position={[0.38, 0, -0.06]} rotation={[0, -0.22, 0]}>
            <boxGeometry args={[0.78, 0.028, 0.25]} />
            <meshStandardMaterial color={wingTipCol} roughness={0.75} />
          </mesh>
        </group>
      </group>

      {/* Right Hinged Wing (-X) */}
      <group ref={rightWingRef} position={[-0.1, 0.05, 0.06]}>
        <mesh position={[-0.42, 0, -0.02]} rotation={[0, 0.08, 0]}>
          <boxGeometry args={[0.86, 0.035, 0.36]} />
          <meshStandardMaterial color={mantleCol} roughness={0.72} />
        </mesh>
        <group ref={rightOuterRef} position={[-0.84, 0, -0.05]}>
          <mesh position={[-0.38, 0, -0.06]} rotation={[0, 0.22, 0]}>
            <boxGeometry args={[0.78, 0.028, 0.25]} />
            <meshStandardMaterial color={wingTipCol} roughness={0.75} />
          </mesh>
        </group>
      </group>
    </group>
  );
};

// ============================================================================
// Main Exported Component: Realistic Road Fleet + Line 12 Origin Train + Birds
// ============================================================================

export const RealisticTrafficMetroAndBirds: React.FC<RealisticTrafficMetroAndBirdsProps> = ({
  isNight,
  lampFactor,
  showLabels,
  selectedFacilityId,
  onSelectFacility,
}) => {
  const geos = useMemo(() => getSharedAutoGeometries(), []);

  // 1) Realistic Multi-Corridor Shenzhen NEV & Harbor Fleet
  const fleet = useMemo<VehicleSpawnSpec[]>(
    () => [
      // === 赤湾路 (Chiwan Road — Eastbound +X in +Z lanes, Westbound -X in -Z lanes) ===
      { id: 'cw-e1', corridor: 'chiwan', kind: 'han-ev', laneZ: 3.4, dir: 1, speed: 15.5, phaseOffset: 40, span: 1520, bodyColor: '#9e242b' },
      { id: 'cw-e2', corridor: 'chiwan', kind: 'aito-m9', laneZ: 3.4, dir: 1, speed: 16.2, phaseOffset: 240, span: 1520, bodyColor: '#223142', roofColor: '#e2e8f0' },
      { id: 'cw-e3', corridor: 'chiwan', kind: 'sz-taxi', laneZ: 7.2, dir: 1, speed: 13.8, phaseOffset: 410, span: 1520, bodyColor: '#1d70c9' },
      { id: 'cw-e4', corridor: 'chiwan', kind: 'model-y', laneZ: 3.4, dir: 1, speed: 16.8, phaseOffset: 630, span: 1520, bodyColor: '#f1f5f9' },
      { id: 'cw-e5', corridor: 'chiwan', kind: 'sz-bus', laneZ: 7.4, dir: 1, speed: 11.4, phaseOffset: 820, span: 1520, bodyColor: '#1e64b8' },
      { id: 'cw-e6', corridor: 'chiwan', kind: 'port-truck', laneZ: 7.6, dir: 1, speed: 10.6, phaseOffset: 1140, span: 1520, bodyColor: '#dce2e8', containerColor: '#1f5e8f' },
      { id: 'cw-e7', corridor: 'chiwan', kind: 'han-ev', laneZ: 3.4, dir: 1, speed: 15.8, phaseOffset: 1340, span: 1520, bodyColor: '#20262e' },

      { id: 'cw-w1', corridor: 'chiwan', kind: 'model-y', laneZ: -3.4, dir: -1, speed: 15.6, phaseOffset: 110, span: 1520, bodyColor: '#8e97a4' },
      { id: 'cw-w2', corridor: 'chiwan', kind: 'sz-taxi', laneZ: -7.2, dir: -1, speed: 13.6, phaseOffset: 315, span: 1520, bodyColor: '#1d70c9' },
      { id: 'cw-w3', corridor: 'chiwan', kind: 'aito-m9', laneZ: -3.4, dir: -1, speed: 16.4, phaseOffset: 540, span: 1520, bodyColor: '#1f4238', roofColor: '#dce3ec' },
      { id: 'cw-w4', corridor: 'chiwan', kind: 'port-truck', laneZ: -7.6, dir: -1, speed: 10.8, phaseOffset: 790, span: 1520, bodyColor: '#c43a2f', containerColor: '#2b7856' },
      { id: 'cw-w5', corridor: 'chiwan', kind: 'han-ev', laneZ: -3.4, dir: -1, speed: 15.9, phaseOffset: 1060, span: 1520, bodyColor: '#e3e8ef' },
      { id: 'cw-w6', corridor: 'chiwan', kind: 'sz-bus', laneZ: -7.4, dir: -1, speed: 11.6, phaseOffset: 1310, span: 1520, bodyColor: '#1e64b8' },

      // === 归航路 (Guihang Road — between Yucai School East Gate & D-Plot) ===
      { id: 'gh-1', corridor: 'guihang', kind: 'aito-m9', laneZ: 3.5, dir: 1, speed: 9.8, phaseOffset: 20, span: 196, bodyColor: '#b5a590', roofColor: '#eef2f6' },
      { id: 'gh-2', corridor: 'guihang', kind: 'sz-taxi', laneZ: 3.5, dir: 1, speed: 9.5, phaseOffset: 120, span: 196, bodyColor: '#1d70c9' },
      { id: 'gh-3', corridor: 'guihang', kind: 'model-y', laneZ: -3.5, dir: -1, speed: 10.2, phaseOffset: 65, span: 196, bodyColor: '#f2f5f9' },
      { id: 'gh-4', corridor: 'guihang', kind: 'han-ev', laneZ: -3.5, dir: -1, speed: 9.6, phaseOffset: 160, span: 196, bodyColor: '#9e242b' },

      // === 文忠路 (Wenzhong Road — between Plot A & Yucai School Field) ===
      { id: 'wz-1', corridor: 'wenzhong', kind: 'model-y', laneZ: 3.1, dir: 1, speed: 9.2, phaseOffset: 35, span: 215, bodyColor: '#e8edf3' },
      { id: 'wz-2', corridor: 'wenzhong', kind: 'sz-taxi', laneZ: -3.1, dir: -1, speed: 9.0, phaseOffset: 145, span: 215, bodyColor: '#1d70c9' },

      // === 兴海大道 (Xinghai Avenue — Eastern Arterial Corridor) ===
      { id: 'xh-1', corridor: 'xinghai', kind: 'han-ev', laneZ: 4.2, dir: 1, speed: 15.2, phaseOffset: 80, span: 680, bodyColor: '#dfe5ed' },
      { id: 'xh-2', corridor: 'xinghai', kind: 'port-truck', laneZ: 8.0, dir: 1, speed: 11.2, phaseOffset: 380, span: 680, bodyColor: '#e2e7ed', containerColor: '#b54838' },
      { id: 'xh-3', corridor: 'xinghai', kind: 'aito-m9', laneZ: -4.2, dir: -1, speed: 15.6, phaseOffset: 210, span: 680, bodyColor: '#253345', roofColor: '#e2e8f0' },
      { id: 'xh-4', corridor: 'xinghai', kind: 'sz-taxi', laneZ: -7.6, dir: -1, speed: 13.8, phaseOffset: 520, span: 680, bodyColor: '#1d70c9' },
    ],
    []
  );

  const vehicleGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const vehicleWheelRefs = useRef<React.MutableRefObject<THREE.Mesh[]>[]>([]);
  if (vehicleWheelRefs.current.length !== fleet.length) {
    vehicleWheelRefs.current = fleet.map(() => ({ current: [] }));
  }

  // 2) Shenzhen Metro Line 12 Six-Car Train Ref (Originating at 左炮台东站 -> West-to-East!)
  const metroTrainRef = useRef<THREE.Group>(null);
  const metroStatusBadgeRef = useRef<HTMLSpanElement>(null);

  // 3) Trajectory-Free Offshore Seagulls & Chiwan Mountain Soaring/Foraging Birds
  const birds = useMemo<BirdSeed[]>(() => {
    const list: BirdSeed[] = [];

    // 12 Offshore Seagulls soaring & dipping freely over Lingdingyang blue sea & SW sunset harbor corridor
    const gullCenters: [number, number, number, number, number][] = [
      [-180, 485, 135, 95, 26],
      [-55, 535, 145, 110, 30],
      [95, 495, 130, 92, 24],
      [230, 560, 150, 105, 32],
      [-285, 560, 150, 110, 34],
      [-365, 495, 140, 105, 38],
      [-430, 615, 165, 120, 44],
      [-240, 430, 125, 90, 29],
      [35, 645, 155, 120, 28],
      [165, 440, 118, 84, 22],
      [-115, 430, 112, 78, 21],
      [-320, 680, 170, 125, 42],
    ];
    gullCenters.forEach(([cx, cz, rx, rz, alt], i) => {
      const baseW = 0.085 + (i % 4) * 0.014;
      list.push({
        id: `seagull-${i}`,
        species: 'seagull',
        cx,
        cz,
        rx,
        rz,
        baseAlt: alt,
        altAmp: 7.5 + (i % 3) * 2.5,
        w1: baseW,
        w2: baseW * 1.4142 * 0.67,
        w3: baseW * 2.236 * 0.39,
        ph1: i * 1.93,
        ph2: i * 2.71 + 0.6,
        ph3: i * 3.47 + 1.2,
        flapFreq: 3.6 + (i % 3) * 0.45,
        glideCycle: 6.8 + (i % 4) * 1.7,
        scale: 2.35 + (i % 3) * 0.25,
      });
    });

    // 10 Chiwan Mountain Soaring & Foraging Birds (6 Black-Eared Kites 黑耳鸢 + 4 Forest Egrets 山林白鹭)
    const mtnCenters: [number, number, number, number, number, 'mountain-kite' | 'mountain-egret'][] = [
      [-135, -205, 78, 62, 22, 'mountain-kite'],
      [-35, -245, 92, 68, 26, 'mountain-kite'],
      [85, -295, 96, 74, 28, 'mountain-kite'],
      [195, -355, 105, 82, 30, 'mountain-kite'],
      [265, -265, 88, 66, 24, 'mountain-kite'],
      [35, -385, 110, 78, 32, 'mountain-kite'],
      [-85, -170, 64, 52, 17, 'mountain-egret'],
      [135, -225, 72, 56, 19, 'mountain-egret'],
      [235, -315, 76, 60, 21, 'mountain-egret'],
      [-18, -310, 82, 64, 20, 'mountain-egret'],
    ];
    mtnCenters.forEach(([cx, cz, rx, rz, alt, sp], i) => {
      const baseW = 0.095 + (i % 5) * 0.013;
      list.push({
        id: `mtn-bird-${i}`,
        species: sp,
        cx,
        cz,
        rx,
        rz,
        baseAlt: alt,
        altAmp: 8.5 + (i % 3) * 2.8, // Swoops down toward canopy to forage, then thermals up!
        w1: baseW,
        w2: baseW * 1.618 * 0.61,
        w3: baseW * 2.236 * 0.36,
        ph1: i * 2.17 + 0.4,
        ph2: i * 1.63 + 1.1,
        ph3: i * 2.89 + 2.0,
        flapFreq: sp === 'mountain-kite' ? 2.7 + (i % 3) * 0.3 : 3.4 + (i % 2) * 0.4,
        glideCycle: sp === 'mountain-kite' ? 8.5 + (i % 4) * 2.1 : 6.4 + (i % 3) * 1.6,
        scale: sp === 'mountain-kite' ? 2.55 + (i % 3) * 0.25 : 2.15 + (i % 2) * 0.2,
      });
    });

    return list;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();

    // Animate Road Vehicles + Wheel Rolling Rotation
    fleet.forEach((v, idx) => {
      const grp = vehicleGroupRefs.current[idx];
      if (!grp) return;
      const dist = (v.phaseOffset + t * v.speed) % v.span;
      const halfSpan = v.span / 2;
      const localX = v.dir === 1 ? -halfSpan + dist : halfSpan - dist;
      grp.position.set(localX, 0, v.laneZ);

      const wheelAngle = -(dist / 0.36);
      const wheels = vehicleWheelRefs.current[idx]?.current;
      if (wheels) {
        for (let wi = 0; wi < wheels.length; wi++) {
          if (wheels[wi]) wheels[wi].rotation.z = wheelAngle;
        }
      }
    });

    // Animate Shenzhen Metro Line 12 Six-Car Unmanned Train:
    // Strictly originates at 左炮台东站 (western terminus) and departs WEST -> EAST (自西向东)!
    if (metroTrainRef.current) {
      const cycle = 28.0;
      const phase = t % cycle;
      let centerOffset = 46; // Dwell position at 左炮台东站 island platform (cars span x = 4..88m)
      let scaleVis = 1.0;
      let statusLabel = '左炮台东站首发候客中';

      if (phase < 4.5) {
        // 0..4.5s: Dwelling at 左炮台东站 origin terminus platform
        centerOffset = 46;
        statusLabel = '12号线 · 左炮台东首发候客';
      } else if (phase < 24.0) {
        // 4.5..24.0s: Smooth S-curve traction acceleration WEST -> EAST toward 太子湾站!
        const u = (phase - 4.5) / 19.5; // 0 -> 1
        const accelCurve = u * u * (2.2 - 1.2 * u); // Smooth 0-velocity start, steady high-speed cruise east!
        centerOffset = 46 + accelCurve * 690; // Travels East from x=46m out to x=736m!
        if (u > 0.86) {
          scaleVis = Math.max(0.001, 1 - (u - 0.86) / 0.14);
        }
        statusLabel = u < 0.25 ? '12号线 · 自西向东加速发车' : '12号线 · 驶往太子湾方向 →';
      } else {
        // 24.0..28.0s: Next scheduled 6-car train glides smoothly onto the origin platform from turnback pocket
        const u = (phase - 24.0) / 4.0;
        const easeOut = 1 - Math.pow(1 - u, 2.4);
        centerOffset = -8 + easeOut * 54;
        scaleVis = THREE.MathUtils.clamp(u * 1.8, 0.01, 1);
        statusLabel = '12号线 · 首发列车进站备发';
      }

      metroTrainRef.current.position.x = centerOffset;
      metroTrainRef.current.scale.setScalar(scaleVis);
      metroTrainRef.current.visible = scaleVis > 0.02;

      if (metroStatusBadgeRef.current && metroStatusBadgeRef.current.textContent !== statusLabel) {
        metroStatusBadgeRef.current.textContent = statusLabel;
      }
    }
  });

  const isMetroSelected = selectedFacilityId === 'zuopaotai-metro';

  return (
    <group name="realistic-traffic-metro-and-birds">
      {/* ================= 1. 四条市政干道多车型仿真车流 ================= */}
      {/* 赤湾路主干道双向多车道车流 */}
      <group position={[-230, 0.3, 157]} rotation={[0, 0.11, 0]}>
        {fleet.map((v, idx) =>
          v.corridor === 'chiwan' ? (
            <group
              key={v.id}
              ref={(el) => {
                vehicleGroupRefs.current[idx] = el;
              }}
            >
              <RealisticVehicleMesh
                spec={v}
                lampFactor={lampFactor}
                wheelRefs={vehicleWheelRefs.current[idx]}
              />
            </group>
          ) : null
        )}
      </group>

      {/* 归航路车流（育才求真学校东正门前） */}
      <group position={[326, 0.31, 4]} rotation={[0, -1.46, 0]}>
        {fleet.map((v, idx) =>
          v.corridor === 'guihang' ? (
            <group
              key={v.id}
              ref={(el) => {
                vehicleGroupRefs.current[idx] = el;
              }}
            >
              <RealisticVehicleMesh
                spec={v}
                lampFactor={lampFactor}
                wheelRefs={vehicleWheelRefs.current[idx]}
              />
            </group>
          ) : null
        )}
      </group>

      {/* 文忠路车流 */}
      <group position={[136, 0.28, -12]} rotation={[0, -1.18, 0]}>
        {fleet.map((v, idx) =>
          v.corridor === 'wenzhong' ? (
            <group
              key={v.id}
              ref={(el) => {
                vehicleGroupRefs.current[idx] = el;
              }}
            >
              <RealisticVehicleMesh
                spec={v}
                lampFactor={lampFactor}
                wheelRefs={vehicleWheelRefs.current[idx]}
              />
            </group>
          ) : null
        )}
      </group>

      {/* 兴海大道车流 */}
      <group position={[645, 0.33, 95]} rotation={[0, -1.08, 0]}>
        {fleet.map((v, idx) =>
          v.corridor === 'xinghai' ? (
            <group
              key={v.id}
              ref={(el) => {
                vehicleGroupRefs.current[idx] = el;
              }}
            >
              <RealisticVehicleMesh
                spec={v}
                lampFactor={lampFactor}
                wheelRefs={vehicleWheelRefs.current[idx]}
              />
            </group>
          ) : null
        )}
      </group>

      {/* ================= 2. 深圳地铁 12 号线 · 左炮台东站首发（6节编组“丝路紫”A型列车 · 自西向东发车） ================= */}
      <group
        position={[146, 0, 134.5]}
        rotation={[0, 0.11, 0]}
        onClick={(e) => {
          e.stopPropagation();
          if (e.delta > 5) return;
          onSelectFacility('zuopaotai-metro');
        }}
      >
        {/* Recessed TOD Cutaway Subway Showcase Channel alongside Chiwan Rd South Verge (100% clear of road lanes!) */}
        <mesh position={[365, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[765, 6.2]} />
          <meshStandardMaterial
            color={isNight ? '#171124' : '#262033'}
            emissive="#6f48b8"
            emissiveIntensity={isMetroSelected ? 0.65 : isNight ? 0.32 : 0.12}
            roughness={0.42}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
        {/* Sleek Glass Balustrade Borders framing the Cutaway Metro Trench */}
        {[-3.05, 3.05].map((bz, bi) => (
          <mesh key={`trench-wall-${bi}`} position={[365, 0.55, bz]}>
            <boxGeometry args={[765, 0.9, 0.14]} />
            <meshPhysicalMaterial
              color={isNight ? '#7d5cc2' : '#9eb4cc'}
              emissive="#7c4fd4"
              emissiveIntensity={0.2 * lampFactor}
              transparent
              depthWrite={false}
              opacity={0.36}
              roughness={0.18}
            />
          </mesh>
        ))}

        {/* Twin Continuous Steel Running Rails (Strictly starting at 左炮台东站 Western Terminus Buffer x=-12 -> East x=+745!) */}
        {[-0.82, 0.82].map((rz, ri) => (
          <mesh key={ri} position={[366, 0.18, rz]}>
            <boxGeometry args={[756, 0.12, 0.14]} />
            <meshStandardMaterial color="#b8c4d0" metalness={0.82} roughness={0.24} />
          </mesh>
        ))}

        {/* Western Origin-Terminus Hydraulic Buffer Stop (首发终点站西端止挡车挡 — no tracks further west!) */}
        <group position={[-11, 0.9, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.8, 1.6, 3.6]} />
            <meshStandardMaterial color="#4a525e" metalness={0.5} roughness={0.45} />
          </mesh>
          <mesh position={[0.95, 0.35, 0]}>
            <boxGeometry args={[0.15, 0.45, 2.6]} />
            <meshStandardMaterial color="#e04838" emissive="#ff3b2f" emissiveIntensity={0.8} />
          </mesh>
        </group>

        {/* 左炮台东站 Illuminated Cutaway Island Platform & Glass Screen-Door Canopy (x = -4 .. +98m) */}
        <group position={[47, 0, -3.5]}>
          <mesh position={[0, 0.55, 0]} receiveShadow>
            <boxGeometry args={[102, 0.95, 3.4]} />
            <meshStandardMaterial color={isNight ? '#3d394a' : '#d8d4e0'} roughness={0.48} />
          </mesh>
          {/* Yellow Platform Safety Tactile Line */}
          <mesh position={[0, 1.04, 1.42]}>
            <boxGeometry args={[100, 0.04, 0.18]} />
            <meshStandardMaterial color="#f0b832" emissive="#f0a820" emissiveIntensity={0.45} />
          </mesh>
          {/* Translucent Purple-Tinted TOD Cutaway Viewing Canopy */}
          <mesh position={[0, 4.15, 2.6]}>
            <boxGeometry args={[104, 0.22, 8.6]} />
            <meshPhysicalMaterial
              color={isNight ? '#6949a6' : '#a992d4'}
              emissive="#8a5fd6"
              emissiveIntensity={0.22 + 0.55 * lampFactor}
              transparent
              depthWrite={false}
              opacity={0.34}
              roughness={0.16}
            />
          </mesh>
        </group>

        {/* Authentic 6-Car Shenzhen Metro Line 12 Unmanned A-Type Train ("丝路紫" Livery, Heading East +X!) */}
        <group ref={metroTrainRef} position={[46, 0.18, 0]}>
          {[-35.5, -21.3, -7.1, 7.1, 21.3, 35.5].map((carX, ci) => {
            const isEastLeadCab = ci === 5;
            const isWestTailCab = ci === 0;
            return (
              <group key={ci} position={[carX, 0, 0]}>
                {/* Brushed Aluminum-Silver Rounded Car Body Shell */}
                <mesh geometry={geos.metroCarShell} castShadow receiveShadow>
                  <meshPhysicalMaterial
                    color={isNight ? '#cfd6e2' : '#eef2f7'}
                    metalness={0.52}
                    roughness={0.24}
                    clearcoat={0.65}
                  />
                </mesh>

                {/* Official Shenzhen Metro Line 12 Signature "丝路紫 / 木棉紫" Waist & Upper Ribbon Stripes */}
                <mesh position={[0, 1.52, 0]}>
                  <boxGeometry args={[13.14, 0.32, 3.03]} />
                  <meshStandardMaterial
                    color="#8452c7"
                    emissive="#7c46c4"
                    emissiveIntensity={0.25 + 0.45 * lampFactor}
                    roughness={0.3}
                  />
                </mesh>
                <mesh position={[0, 2.98, 0]}>
                  <boxGeometry args={[13.12, 0.2, 3.01]} />
                  <meshStandardMaterial color="#8452c7" roughness={0.32} />
                </mesh>

                {/* Warm-Lit Passenger Windows & 4 Bi-Parting Flush Sliding Doors per Side */}
                {[-4.6, -1.55, 1.55, 4.6].map((dx, di) => (
                  <React.Fragment key={di}>
                    {/* Passenger Window Bays */}
                    <mesh position={[dx, 2.24, 0]}>
                      <boxGeometry args={[1.65, 0.88, 3.04]} />
                      <meshStandardMaterial
                        color={isNight ? '#fff0c7' : '#263445'}
                        emissive="#ffdf9e"
                        emissiveIntensity={0.22 + 1.35 * lampFactor}
                        roughness={0.18}
                      />
                    </mesh>
                    {/* Bi-Parting Metro Doors */}
                    {di < 3 && (
                      <mesh position={[dx + 1.52, 1.92, 0]}>
                        <boxGeometry args={[1.15, 1.92, 3.02]} />
                        <meshStandardMaterial color="#cfd7e2" metalness={0.45} roughness={0.32} />
                      </mesh>
                    )}
                  </React.Fragment>
                ))}

                {/* Roof-Mounted Low-Profile HVAC Air-Conditioning Pods */}
                {[-3.2, 3.2].map((hx, hi) => (
                  <mesh key={hi} position={[hx, 3.64, 0]}>
                    <boxGeometry args={[3.1, 0.22, 1.95]} />
                    <meshStandardMaterial color="#cfd6df" metalness={0.35} roughness={0.45} />
                  </mesh>
                ))}

                {/* Dual Bogie Wheelset Trucks under Each Car */}
                {[-4.4, 4.4].map((bx, bi) => (
                  <mesh key={bi} position={[bx, 0.28, 0]}>
                    <boxGeometry args={[2.1, 0.38, 2.45]} />
                    <meshStandardMaterial color="#252b33" metalness={0.5} roughness={0.6} />
                  </mesh>
                ))}

                {/* Articulated Dark-Grey Accordion Inter-Car Gangway Bellows */}
                {ci < 5 && (
                  <mesh position={[7.1, 1.95, 0]}>
                    <boxGeometry args={[1.1, 2.85, 2.68]} />
                    <meshStandardMaterial color="#343b45" roughness={0.75} />
                  </mesh>
                )}

                {/* East-Facing Aerodynamic Unmanned Driverless Lead Cab (+X = Eastbound Departure!) */}
                {isEastLeadCab && (
                  <group position={[6.55, 0, 0]}>
                    <mesh geometry={geos.metroCabNose} castShadow>
                      <meshPhysicalMaterial
                        color={isNight ? '#d5dce8' : '#f2f6fb'}
                        metalness={0.48}
                        roughness={0.22}
                        clearcoat={0.75}
                      />
                    </mesh>
                    {/* Slanted Panoramic Unmanned Cab Windshield */}
                    <mesh position={[1.45, 2.38, 0]} rotation={[0, 0, 0.56]}>
                      <boxGeometry args={[0.16, 1.38, 2.52]} />
                      <meshStandardMaterial color="#141c26" metalness={0.7} roughness={0.12} />
                    </mesh>
                    {/* Purple Front Aero Fin Accent & LED Destination Headsign */}
                    <mesh position={[1.05, 3.06, 0]} rotation={[0, 0, 0.52]}>
                      <boxGeometry args={[0.18, 0.28, 1.75]} />
                      <meshStandardMaterial
                        color="#d7b8ff"
                        emissive="#a870ff"
                        emissiveIntensity={1.6 + lampFactor}
                      />
                    </mesh>
                    {/* Bright White Dual LED Metro Headlights Shining Eastward */}
                    {[-0.95, 0.95].map((hz, hi) => (
                      <mesh key={hi} position={[2.14, 1.05, hz]}>
                        <boxGeometry args={[0.14, 0.24, 0.44]} />
                        <meshStandardMaterial
                          color="#ffffff"
                          emissive="#fff6d6"
                          emissiveIntensity={2.4 + lampFactor * 1.5}
                        />
                      </mesh>
                    ))}
                  </group>
                )}

                {/* West-Facing Rear Streamlined Tail Cab (-X = Origin Terminus End with Red Tail Lights) */}
                {isWestTailCab && (
                  <group position={[-6.55, 0, 0]} rotation={[0, Math.PI, 0]}>
                    <mesh geometry={geos.metroCabNose} castShadow>
                      <meshPhysicalMaterial
                        color={isNight ? '#d5dce8' : '#f2f6fb'}
                        metalness={0.48}
                        roughness={0.22}
                        clearcoat={0.75}
                      />
                    </mesh>
                    <mesh position={[1.45, 2.38, 0]} rotation={[0, 0, 0.56]}>
                      <boxGeometry args={[0.16, 1.38, 2.52]} />
                      <meshStandardMaterial color="#141c26" metalness={0.7} roughness={0.12} />
                    </mesh>
                    {[-0.95, 0.95].map((hz, hi) => (
                      <mesh key={hi} position={[2.14, 1.05, hz]}>
                        <boxGeometry args={[0.14, 0.22, 0.42]} />
                        <meshStandardMaterial
                          color="#ff3b30"
                          emissive="#ff2217"
                          emissiveIntensity={1.8 + lampFactor}
                        />
                      </mesh>
                    ))}
                  </group>
                )}
              </group>
            );
          })}

          {showLabels && (
            <Html position={[18, 6.2, 0]} center zIndexRange={[8, 0]}>
              <div className="scene-landmark-tag scene-landmark-metro" style={{ pointerEvents: 'none' }}>
                <span ref={metroStatusBadgeRef}>12号线 · 左炮台东首发候客</span>
              </div>
            </Html>
          )}
        </group>
      </group>

      {/* ================= 3. 远处海面无轨自由飞翔海鸥 & 赤湾山盘旋觅食飞鸟 ================= */}
      <group name="autonomous-seagulls-and-mountain-birds">
        {birds.map((b) => (
          <ArticulatedBird key={b.id} bird={b} isNight={isNight} />
        ))}
      </group>
    </group>
  );
};
