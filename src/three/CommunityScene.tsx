import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  COMMUNITY_FACILITIES,
  PODIUM_ELEVATION,
  TOWER_UNITS,
} from '../data/communityData';
import { ArchVizEnvironmentMap } from './ArchVizEnvironmentMap';
import { ArchVizBloomComposer } from './ArchVizBloomComposer';
import { ChiwanEnvironment } from './ChiwanEnvironment';
import { PlotACommunity } from './PlotACommunity';
import { UnitSelection } from './ResidentialTower';
import { SkySunAndClouds } from './SkySunAndClouds';
import {
  computeShenzhenSun,
  sampleChiwanMountainHeight,
  SeasonKey,
  SolarInfo,
} from './solarAndTerrain';

export { computeShenzhenSun };
export type { SeasonKey, SolarInfo };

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

    // Real-time Terrain Collision Guard: prevent camera from EVER clipping inside Chiwan Mountain!
    const terrainY = sampleChiwanMountainHeight(camera.position.x, camera.position.z);
    const minSafeY = Math.max(2.5, terrainY + 5.5);
    if (camera.position.y < minSafeY) {
      camera.position.y = minSafeY;
      controlsRef.current.update();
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
      maxPolarAngle={balconyMode ? Math.PI * 0.62 : Math.PI * 0.488}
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

  // Continuous color & intensity interpolation across Daylight -> Sunset -> Twilight Afterglow -> Night!
  const lighting = useMemo(() => {
    const gf = solar.goldenFactor;
    const nf = solar.nightFactor;

    const bgHex =
      '#' +
      new THREE.Color('#7ab4e6')
        .lerp(new THREE.Color('#cf6348'), gf)
        .lerp(new THREE.Color('#061428'), nf)
        .getHexString();

    const fogHex =
      '#' +
      new THREE.Color('#bddaf2')
        .lerp(new THREE.Color('#d97a62'), gf)
        .lerp(new THREE.Color('#0b1b33'), nf)
        .getHexString();

    const hemiSky =
      '#' +
      new THREE.Color('#e8f3ff')
        .lerp(new THREE.Color('#ffc491'), gf)
        .lerp(new THREE.Color('#2c5085'), nf)
        .getHexString();

    const hemiGround =
      '#' +
      new THREE.Color('#5e6e58')
        .lerp(new THREE.Color('#4d3e38'), gf)
        .lerp(new THREE.Color('#131b26'), nf)
        .getHexString();

    const hemiIntensity = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(0.78, 0.68, gf),
      0.52,
      nf
    );

    const dirColor =
      '#' +
      new THREE.Color('#fff8ed')
        .lerp(new THREE.Color('#ff9d52'), gf)
        .lerp(new THREE.Color('#7ea9eb'), nf)
        .getHexString();

    const dirIntensity = THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(2.55, 1.95, gf),
      0.42,
      nf
    );

    const dirPos: [number, number, number] = [
      THREE.MathUtils.lerp(solar.sunPos[0], -160, nf),
      THREE.MathUtils.lerp(Math.max(18, solar.sunPos[1]), 240, nf),
      THREE.MathUtils.lerp(solar.sunPos[2], 180, nf),
    ];

    const fillColor =
      '#' +
      new THREE.Color('#bfd9f2')
        .lerp(new THREE.Color('#d68b7c'), gf)
        .lerp(new THREE.Color('#3d639c'), nf)
        .getHexString();

    const fillIntensity = THREE.MathUtils.lerp(0.35, 0.16, nf);
    const exposure = THREE.MathUtils.lerp(THREE.MathUtils.lerp(1.0, 1.04, gf), 1.14, nf);

    return {
      bgHex,
      fogHex,
      hemiSky,
      hemiGround,
      hemiIntensity,
      dirColor,
      dirIntensity,
      dirPos,
      fillColor,
      fillIntensity,
      exposure,
    };
  }, [solar]);

  // Bucketed quantized step for expensive PMREM cubemap regeneration so dragging slider stays 60fps smooth!
  const envPhaseKey = Math.round(solar.goldenFactor * 5) * 10 + Math.round(solar.nightFactor * 5);

  return (
    <Canvas
      shadows="soft"
      dpr={[1, 2]}
      camera={{ position: [-108, 174, 260], fov: 43, near: 0.8, far: 6500 }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: lighting.exposure,
      }}
    >
      <color attach="background" args={[lighting.bgHex]} />
      <fog attach="fog" args={[lighting.fogHex, 920, 2650]} />

      <ArchVizEnvironmentMap
        phaseKey={envPhaseKey}
        goldenFactor={solar.goldenFactor}
        nightFactor={solar.nightFactor}
        sunPos={solar.sunPos}
      />

      {solar.nightFactor > 0.12 && (
        <>
          <Stars radius={900} depth={160} count={1600} factor={3.2} saturation={0.18} fade />
          <mesh position={[-190, 290, -340]}>
            <sphereGeometry args={[10.5, 24, 24]} />
            <meshBasicMaterial
              color={new THREE.Color('#fff6e0').multiplyScalar(1.2 + solar.nightFactor)}
              transparent
              opacity={solar.nightFactor}
            />
          </mesh>
        </>
      )}

      <SkySunAndClouds
        solar={solar}
        solarHour={solarHour}
        season={season}
        showLabels={showLabels && !balconyMode}
      />

      <hemisphereLight
        args={[lighting.hemiSky, lighting.hemiGround, lighting.hemiIntensity]}
      />

      <directionalLight
        position={lighting.dirPos}
        intensity={lighting.dirIntensity}
        color={lighting.dirColor}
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

      <directionalLight
        position={[-solar.sunPos[0] * 0.5, 140, -solar.sunPos[2] * 0.5]}
        intensity={lighting.fillIntensity}
        color={lighting.fillColor}
      />

      {solar.lampFactor > 0.02 && (
        <>
          <pointLight
            position={[0, 18, 12]}
            intensity={24 * solar.lampFactor}
            distance={185}
            decay={1.4}
            color="#ffba63"
          />
          <pointLight
            position={[24, 11, 102]}
            intensity={18 * solar.lampFactor}
            distance={95}
            decay={1.5}
            color="#ffc470"
          />
        </>
      )}

      <ChiwanEnvironment
        sunPos={solar.sunPos}
        isNight={solar.isNight}
        isGoldenHour={solar.isGoldenHour}
        goldenFactor={solar.goldenFactor}
        nightFactor={solar.nightFactor}
        lampFactor={solar.lampFactor}
        showLabels={showLabels && !balconyMode}
        selectedFacilityId={selectedFacilityId}
        onSelectFacility={onSelectFacility}
        facilities={COMMUNITY_FACILITIES}
      />

      <PlotACommunity
        isNight={solar.isNight}
        nightFactor={solar.nightFactor}
        lampFactor={solar.lampFactor}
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

      <ArchVizBloomComposer
        goldenFactor={solar.goldenFactor}
        nightFactor={solar.nightFactor}
      />
    </Canvas>
  );
};
