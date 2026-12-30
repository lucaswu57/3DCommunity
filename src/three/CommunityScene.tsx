import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sky, Stars } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  COMMUNITY_FACILITIES,
  PODIUM_ELEVATION,
  TOWER_UNITS,
} from '../data/communityData';
import { ChiwanEnvironment } from './ChiwanEnvironment';
import { PlotACommunity } from './PlotACommunity';
import { UnitSelection } from './ResidentialTower';

export type SeasonKey = 'winter' | 'equinox' | 'summer';

export interface SolarInfo {
  sunPos: [number, number, number];
  altitudeDeg: number;
  azimuthDeg: number;
  isNight: boolean;
  isGoldenHour: boolean;
}

// Compute real solar position for Shenzhen Chiwan (Lat 22.47° N)
export function computeShenzhenSun(hour: number, season: SeasonKey): SolarInfo {
  const lat = (22.47 * Math.PI) / 180;
  const declDeg = season === 'winter' ? -23.44 : season === 'summer' ? 23.44 : 0;
  const decl = (declDeg * Math.PI) / 180;

  // Hour angle (solar noon = 12.25 in Shenzhen UTC+8 at 113.89°E)
  const hAngle = ((hour - 12.25) * 15 * Math.PI) / 180;

  const sinAlt =
    Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hAngle);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const altDeg = (alt * 180) / Math.PI;

  // Azimuth measured from North (0°) clockwise -> East (90°), South (180°), West (270°)
  const y = -Math.sin(hAngle) * Math.cos(decl);
  const x =
    Math.sin(decl) * Math.cos(lat) - Math.cos(decl) * Math.sin(lat) * Math.cos(hAngle);
  let az = Math.atan2(y, x);
  if (az < 0) az += Math.PI * 2;
  const azDeg = (az * 180) / Math.PI;

  const dist = 460;
  const clampedAlt = Math.max(0.06, alt);
  // Three.js: North = -Z, East = +X, South = +Z, West = -X
  const sx = dist * Math.cos(clampedAlt) * Math.sin(az);
  const sy = dist * Math.sin(clampedAlt);
  const sz = -dist * Math.cos(clampedAlt) * Math.cos(az);

  const isNight = altDeg <= 1.5;
  const isGoldenHour = !isNight && altDeg < 18;

  return {
    sunPos: [sx, sy, sz],
    altitudeDeg: Math.round(altDeg * 10) / 10,
    azimuthDeg: Math.round(azDeg),
    isNight,
    isGoldenHour,
  };
}

interface CameraRigProps {
  cameraGoal: { position: [number, number, number]; target: [number, number, number]; key: number };
  balconyMode: boolean;
  unitSelection: UnitSelection | null;
}

const CameraRig: React.FC<CameraRigProps> = ({ cameraGoal, balconyMode, unitSelection }) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const desiredPos = useRef(new THREE.Vector3(...cameraGoal.position));
  const desiredTarget = useRef(new THREE.Vector3(...cameraGoal.target));
  const animating = useRef(false);

  // Update desired camera pose whenever preset/POI changes or balcony mode engages
  useEffect(() => {
    if (balconyMode && unitSelection) {
      const tower = TOWER_UNITS.find((t) => t.id === unitSelection.unitId);
      if (tower) {
        const apt = tower.apartments[unitSelection.apartmentCode];
        const floor = Math.max(2, unitSelection.floor);
        const worldY =
          PODIUM_ELEVATION + tower.pilotisHeight + (floor - 1.35) * tower.floorHeight;

        const cos = Math.cos(tower.rotationY);
        const sin = Math.sin(tower.rotationY);
        // Push camera slightly outward onto the balcony rail (+4.6m along apartment outward normal)
        const lx = apt.localOffset[0] + apt.localViewNormal[0] * 5.2;
        const lz = apt.localOffset[1] + apt.localViewNormal[1] * 5.2;
        const wx = tower.position[0] + lx * cos + lz * sin;
        const wz = tower.position[1] - lx * sin + lz * cos;

        // Look outward 140m along the apartment's true viewing normal (slightly pitched down -4m to see both garden & horizon)
        const vnx = apt.localViewNormal[0] * cos + apt.localViewNormal[1] * sin;
        const vnz = -apt.localViewNormal[0] * sin + apt.localViewNormal[1] * cos;

        desiredPos.current.set(wx, worldY, wz);
        desiredTarget.current.set(wx + vnx * 140, worldY - 7, wz + vnz * 140);
        animating.current = true;
        return;
      }
    }

    desiredPos.current.set(...cameraGoal.position);
    desiredTarget.current.set(...cameraGoal.target);
    animating.current = true;
  }, [cameraGoal, balconyMode, unitSelection]);

  useFrame((_, delta) => {
    if (!controlsRef.current) return;
    if (animating.current) {
      const alpha = 1 - Math.exp(-delta * 4.5);
      camera.position.lerp(desiredPos.current, alpha);
      controlsRef.current.target.lerp(desiredTarget.current, alpha);
      controlsRef.current.update();

      if (
        camera.position.distanceTo(desiredPos.current) < 0.35 &&
        controlsRef.current.target.distanceTo(desiredTarget.current) < 0.35
      ) {
        animating.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={balconyMode ? 2 : 22}
      maxDistance={balconyMode ? 220 : 680}
      maxPolarAngle={balconyMode ? Math.PI * 0.62 : Math.PI * 0.485}
      onStart={() => {
        // Stop auto-glide as soon as the user manually drags or zooms
        animating.current = false;
      }}
    />
  );
};

interface CommunitySceneProps {
  solarHour: number;
  season: SeasonKey;
  showLabels: boolean;
  showColorMap: boolean;
  balconyMode: boolean;
  unitSelection: UnitSelection | null;
  selectedFacilityId: string | null;
  cameraGoal: { position: [number, number, number]; target: [number, number, number]; key: number };
  onSelectUnit: (sel: UnitSelection) => void;
  onSelectFacility: (id: string) => void;
}

export const CommunityScene: React.FC<CommunitySceneProps> = ({
  solarHour,
  season,
  showLabels,
  showColorMap,
  balconyMode,
  unitSelection,
  selectedFacilityId,
  cameraGoal,
  onSelectUnit,
  onSelectFacility,
}) => {
  const solar = useMemo(() => computeShenzhenSun(solarHour, season), [solarHour, season]);

  const bgHex = solar.isNight ? '#071529' : solar.isGoldenHour ? '#d89b6c' : '#cde0f2';
  const fogHex = solar.isNight ? '#09192e' : solar.isGoldenHour ? '#dfb18b' : '#d5e5f2';

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [-115, 178, 265], fov: 44, near: 0.8, far: 3200 }}
      gl={{
        antialias: true,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: solar.isNight ? 1.12 : solar.isGoldenHour ? 1.05 : 1.02,
      }}
    >
      <color attach="background" args={[bgHex]} />
      <fog attach="fog" args={[fogHex, 420, 1750]} />

      {/* Sky Atmosphere / Night Twilight Dome + Moon (Tribute to Night Photo 03!) */}
      {!solar.isNight ? (
        <Sky
          distance={4500}
          sunPosition={solar.sunPos}
          turbidity={solar.isGoldenHour ? 8.5 : 3.6}
          rayleigh={solar.isGoldenHour ? 2.6 : 1.2}
          mieCoefficient={0.005}
          mieDirectionalG={0.82}
        />
      ) : (
        <>
          <Stars radius={900} depth={160} count={1400} factor={3.2} saturation={0.15} fade />
          {/* Glowing Waxing Moon in the Cobalt Night Sky (as seen in Photo 03!) */}
          <mesh position={[-190, 290, -340]}>
            <sphereGeometry args={[10.5, 24, 24]} />
            <meshBasicMaterial color="#fff6e0" />
          </mesh>
        </>
      )}

      {/* Physical Hemisphere + Directional Sun/Moon Shadow Lighting */}
      <hemisphereLight
        args={[
          solar.isNight ? '#2a4b7c' : solar.isGoldenHour ? '#ffd5a8' : '#e6f2ff',
          solar.isNight ? '#111821' : '#586953',
          solar.isNight ? 0.52 : solar.isGoldenHour ? 0.72 : 0.86,
        ]}
      />

      <directionalLight
        position={solar.isNight ? [-160, 240, 180] : solar.sunPos}
        intensity={solar.isNight ? 0.36 : solar.isGoldenHour ? 1.85 : 2.35}
        color={solar.isNight ? '#7aa6e8' : solar.isGoldenHour ? '#ffb673' : '#fff7eb'}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={20}
        shadow-camera-far={1100}
        shadow-camera-left={-260}
        shadow-camera-right={260}
        shadow-camera-top={260}
        shadow-camera-bottom={-260}
        shadow-bias={-0.00035}
      />

      {/* Warm Courtyard Ambient Bounce at Night */}
      {solar.isNight && (
        <pointLight position={[0, 22, 18]} intensity={18} distance={190} decay={1.4} color="#ffba66" />
      )}

      {/* Chiwan Mountain, Roads, Line 12 Station, Plot C School, D/G/H Plots & Port Sea */}
      <ChiwanEnvironment
        isNight={solar.isNight}
        showLabels={showLabels && !balconyMode}
        selectedFacilityId={selectedFacilityId}
        onSelectFacility={onSelectFacility}
        facilities={COMMUNITY_FACILITIES}
      />

      {/* ShenTie XiFu Plot A Podium, Central Courtyard, Lobbies, Kindergarten, Metro Complex & 1-8 Units */}
      <PlotACommunity
        isNight={solar.isNight}
        showLabels={showLabels && !balconyMode}
        showColorMap={showColorMap}
        unitSelection={unitSelection}
        selectedFacilityId={selectedFacilityId}
        onSelectUnit={onSelectUnit}
        onSelectFacility={onSelectFacility}
      />

      {/* Camera Controller supporting Orbit Sandbox & First-Person Balcony View */}
      <CameraRig
        cameraGoal={cameraGoal}
        balconyMode={balconyMode}
        unitSelection={unitSelection}
      />
    </Canvas>
  );
};
