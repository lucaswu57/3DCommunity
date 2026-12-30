import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sky, Stars } from '@react-three/drei';
import { ArchVizEnvironmentMap } from './ArchVizEnvironmentMap';
import { ArchVizBloomComposer } from './ArchVizBloomComposer';
import { SkySunAndClouds } from './SkySunAndClouds';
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

export function computeShenzhenSun(hour: number, season: SeasonKey): SolarInfo {
  const lat = (22.47 * Math.PI) / 180;
  const declDeg = season === 'winter' ? -23.44 : season === 'summer' ? 23.44 : 0;
  const decl = (declDeg * Math.PI) / 180;
  const hAngle = ((hour - 12.25) * 15 * Math.PI) / 180;

  const sinAlt =
    Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(hAngle);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
  const altDeg = (alt * 180) / Math.PI;

  const y = -Math.sin(hAngle) * Math.cos(decl);
  const x =
    Math.sin(decl) * Math.cos(lat) - Math.cos(decl) * Math.sin(lat) * Math.cos(hAngle);
  let az = Math.atan2(y, x);
  if (az < 0) az += Math.PI * 2;
  const azDeg = (az * 180) / Math.PI;

  const dist = 480;
  const clampedAlt = Math.max(0.06, alt);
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
        const lx = apt.localOffset[0] + apt.localViewNormal[0] * 5.6;
        const lz = apt.localOffset[1] + apt.localViewNormal[1] * 5.6;
        const wx = tower.position[0] + lx * cos + lz * sin;
        const wz = tower.position[1] - lx * sin + lz * cos;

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
      minDistance={balconyMode ? 2 : 16}
      maxDistance={balconyMode ? 220 : 680}
      maxPolarAngle={balconyMode ? Math.PI * 0.62 : Math.PI * 0.49}
      onStart={() => {
        animating.current = false;
      }}
    />
  );
};

interface CommunitySceneProps {
  solarHour: number;
  season: SeasonKey;
  showLabels: boolean;
  showPilotisTags: boolean;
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
  showPilotisTags,
  showColorMap,
  balconyMode,
  unitSelection,
  selectedFacilityId,
  cameraGoal,
  onSelectUnit,
  onSelectFacility,
}) => {
  const solar = useMemo(() => computeShenzhenSun(solarHour, season), [solarHour, season]);

  const bgHex = solar.isNight ? '#0a192e' : solar.isGoldenHour ? '#df7f4e' : '#cbe0f5';
  const fogHex = solar.isNight ? '#0d1e36' : solar.isGoldenHour ? '#e8986b' : '#d5e6f5';

  return (
    <Canvas
      shadows="soft"
      dpr={[1, 2]}
      camera={{ position: [-108, 174, 260], fov: 43, near: 0.8, far: 6500 }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: solar.isNight ? 1.15 : solar.isGoldenHour ? 1.04 : 1.0,
      }}
    >
      <color attach="background" args={[bgHex]} />
      <fog attach="fog" args={[fogHex, 850, 2900]} />

      {/* Offline GPU HDR Environment Cubemap for PBR Glass, Metal & Water Reflections */}
      <ArchVizEnvironmentMap
        isNight={solar.isNight}
        isGoldenHour={solar.isGoldenHour}
        sunPos={solar.sunPos}
      />

      {!solar.isNight ? (
        <Sky
          distance={4500}
          sunPosition={solar.sunPos}
          turbidity={solar.isGoldenHour ? 7.6 : 2.1}
          rayleigh={solar.isGoldenHour ? 2.5 : 1.55}
          mieCoefficient={0.0038}
          mieDirectionalG={0.85}
        />
      ) : (
        <>
          <Stars radius={900} depth={160} count={1600} factor={3.2} saturation={0.18} fade />
          {/* Glowing Moon in the Cobalt Night Sky (Photo 03!) */}
          <mesh position={[-190, 290, -340]}>
            <sphereGeometry args={[10.5, 24, 24]} />
            <meshBasicMaterial color={new THREE.Color('#fff6e0').multiplyScalar(2.2)} />
          </mesh>
        </>
      )}

      {/* Visible 3D Sun Disc, Full-Day Solar Trajectory Arc & Soft Layered Drifting Sky Clouds */}
      <SkySunAndClouds
        solar={solar}
        solarHour={solarHour}
        season={season}
        showLabels={showLabels && !balconyMode}
      />

      {/* Multi-Source ArchViz Lighting: Hemisphere + 4096px Sun Shadow Light + Soft Bounce Fill */}
      <hemisphereLight
        args={[
          solar.isNight ? '#2c5085' : solar.isGoldenHour ? '#ffd5a8' : '#e8f3ff',
          solar.isNight ? '#131b26' : '#5e6e58',
          solar.isNight ? 0.55 : solar.isGoldenHour ? 0.68 : 0.78,
        ]}
      />

      <directionalLight
        position={solar.isNight ? [-160, 240, 180] : solar.sunPos}
        intensity={solar.isNight ? 0.42 : solar.isGoldenHour ? 2.05 : 2.55}
        color={solar.isNight ? '#7ea9eb' : solar.isGoldenHour ? '#ffb570' : '#fff8ed'}
        castShadow
        shadow-mapSize-width={4096}
        shadow-mapSize-height={4096}
        shadow-camera-near={20}
        shadow-camera-far={1650}
        shadow-camera-left={-480}
        shadow-camera-right={480}
        shadow-camera-top={480}
        shadow-camera-bottom={-480}
        shadow-bias={-0.00035}
        shadow-normalBias={0.05}
      />

      {/* Subtle Counter-Sun Sky Fill Light to reveal 3D balcony & slab depth on shaded facades */}
      <directionalLight
        position={[-solar.sunPos[0] * 0.5, 140, -solar.sunPos[2] * 0.5]}
        intensity={solar.isNight ? 0.16 : 0.35}
        color={solar.isNight ? '#3d639c' : '#bfd9f2'}
      />

      {solar.isNight && (
        <>
          <pointLight position={[0, 18, 12]} intensity={24} distance={185} decay={1.4} color="#ffba63" />
          <pointLight position={[24, 11, 102]} intensity={18} distance={95} decay={1.5} color="#ffc470" />
        </>
      )}

      <ChiwanEnvironment
        isNight={solar.isNight}
        isGoldenHour={solar.isGoldenHour}
        showLabels={showLabels && !balconyMode}
        selectedFacilityId={selectedFacilityId}
        onSelectFacility={onSelectFacility}
        facilities={COMMUNITY_FACILITIES}
      />

      <PlotACommunity
        isNight={solar.isNight}
        showLabels={showLabels && !balconyMode}
        showPilotisTags={showPilotisTags && !balconyMode}
        showColorMap={showColorMap}
        unitSelection={unitSelection}
        selectedFacilityId={selectedFacilityId}
        onSelectUnit={onSelectUnit}
        onSelectFacility={onSelectFacility}
      />

      <CameraRig
        cameraGoal={cameraGoal}
        balconyMode={balconyMode}
        unitSelection={unitSelection}
      />

      {/* Cinematic ArchViz Post-Processing: MSAA + Unreal HDR Bloom */}
      <ArchVizBloomComposer
        isNight={solar.isNight}
        isGoldenHour={solar.isGoldenHour}
      />
    </Canvas>
  );
};
