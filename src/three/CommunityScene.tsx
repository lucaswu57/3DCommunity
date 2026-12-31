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
import { SpatialAudioHint } from '../audio/mountainSeaAudioEngine';

export { computeShenzhenSun };
export type { SeasonKey, SolarInfo };

interface CameraRigProps {
  cameraGoal: { position: [number, number, number]; target: [number, number, number]; key: number };
  balconyMode: boolean;
  unitSelection: UnitSelection | null;
  onSpatialAudioChange?: (hint: SpatialAudioHint) => void;
}

const CameraRig: React.FC<CameraRigProps> = ({
  cameraGoal,
  balconyMode,
  unitSelection,
  onSpatialAudioChange,
}) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, gl } = useThree();
  const desiredPos = useRef(new THREE.Vector3(...cameraGoal.position));
  const desiredTarget = useRef(new THREE.Vector3(...cameraGoal.target));
  const animating = useRef(false);
  const prevBalconyRef = useRef(false);
  const audioSampleTimerRef = useRef(0);
  const lastAudioHintRef = useRef<SpatialAudioHint>({
    seaPresence: 0.65,
    mountainPresence: 0.35,
    breezeAltitude: 0.45,
  });
  const lookVec = useMemo(() => new THREE.Vector3(), []);

  // 1) Normal Preset Flight: ONLY runs when cameraGoal.key increments or when exiting balconyMode!
  //    Selecting units or dragging/releasing NEVER triggers camera snap-back!
  useEffect(() => {
    if (balconyMode) return;

    const persp = camera as THREE.PerspectiveCamera;
    persp.near = 2.2;
    persp.far = 4500;
    if (prevBalconyRef.current) {
      persp.fov = 43;
      prevBalconyRef.current = false;
    }
    persp.updateProjectionMatrix();

    desiredPos.current.set(...cameraGoal.position);
    desiredTarget.current.set(...cameraGoal.target);
    animating.current = true;
  }, [cameraGoal.key, balconyMode, camera]);

  // 2) Balcony First-Person 360° In-Place Panorama:
  //    Locks pivot right at the viewer's standing point on the apartment balcony (0.2m neck radius)
  //    so dragging rotates 360° in place without drifting away from the building!
  useEffect(() => {
    if (!balconyMode || !unitSelection) return;
    const tower = TOWER_UNITS.find((t) => t.id === unitSelection.unitId);
    if (!tower || !controlsRef.current) return;

    prevBalconyRef.current = true;
    animating.current = false;

    const persp = camera as THREE.PerspectiveCamera;
    persp.near = 0.25;
    persp.far = 4500;
    persp.fov = 50;
    persp.updateProjectionMatrix();

    const apt = tower.apartments[unitSelection.apartmentCode];
    const floor = Math.max(2, unitSelection.floor);
    // Exact human eye height (1.65m) standing on the selected floor's balcony deck
    const worldY =
      PODIUM_ELEVATION + tower.pilotisHeight + (floor - 2) * tower.floorHeight + 1.68;

    const cos = Math.cos(tower.rotationY);
    const sin = Math.sin(tower.rotationY);
    const bOff = apt.wingBlock.balconyOffset;
    const lx = bOff[0] + apt.localViewNormal[0] * 0.65;
    const lz = bOff[1] + apt.localViewNormal[1] * 0.65;
    const wx = tower.position[0] + lx * cos + lz * sin;
    const wz = tower.position[1] - lx * sin + lz * cos;

    const vnx = apt.localViewNormal[0] * cos + apt.localViewNormal[1] * sin;
    const vnz = -apt.localViewNormal[0] * sin + apt.localViewNormal[1] * cos;

    // Anchor target at the standing spot on the balcony and place camera 0.2m behind along view vector
    // so looking direction is (+vnx, -0.04, +vnz) and 360° drag spins cleanly in place!
    const R = 0.2;
    controlsRef.current.target.set(wx, worldY, wz);
    camera.position.set(wx - vnx * R, worldY + 0.01, wz - vnz * R);
    controlsRef.current.update();
  }, [
    balconyMode,
    unitSelection?.unitId,
    unitSelection?.floor,
    unitSelection?.apartmentCode,
    camera,
  ]);

  // Optical lens zoom (FOV 26°..72°) on mouse wheel while standing on the balcony
  useEffect(() => {
    if (!balconyMode) return;
    const dom = gl.domElement;
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      const persp = camera as THREE.PerspectiveCamera;
      persp.fov = THREE.MathUtils.clamp(persp.fov + ev.deltaY * 0.03, 26, 72);
      persp.updateProjectionMatrix();
    };
    dom.addEventListener('wheel', onWheel, { passive: false });
    return () => dom.removeEventListener('wheel', onWheel);
  }, [balconyMode, camera, gl]);

  useFrame((_, delta) => {
    if (!controlsRef.current) return;
    if (animating.current && !balconyMode) {
      const alpha = 1 - Math.exp(-delta * 5.0);
      camera.position.lerp(desiredPos.current, alpha);
      controlsRef.current.target.lerp(desiredTarget.current, alpha);
      controlsRef.current.update();

      if (
        camera.position.distanceTo(desiredPos.current) < 0.3 &&
        controlsRef.current.target.distanceTo(desiredTarget.current) < 0.3
      ) {
        animating.current = false;
      }
    }

    // Real-time Terrain Collision Guard (only in free-orbit mode so balcony height stays exact)
    if (!balconyMode) {
      const terrainY = sampleChiwanMountainHeight(camera.position.x, camera.position.z);
      const minSafeY = Math.max(2.5, terrainY + 5.5);
      if (camera.position.y < minSafeY) {
        camera.position.y = minSafeY;
        controlsRef.current.update();
      }
    }

    // Throttled 3D Spatial Audio Telemetry (~2.5 Hz, emits ONLY on meaningful viewpoint shift)
    if (onSpatialAudioChange) {
      audioSampleTimerRef.current += delta;
      if (audioSampleTimerRef.current >= 0.4) {
        audioSampleTimerRef.current = 0;
        lookVec.subVectors(controlsRef.current.target, camera.position).normalize();

        const seaLook = THREE.MathUtils.clamp((lookVec.z + 0.15) * 0.85, 0, 1);
        const seaPos = THREE.MathUtils.clamp((camera.position.z + 60) / 360, 0, 1);
        const seaPresence = Number(
          THREE.MathUtils.clamp(
            balconyMode ? 0.55 + seaLook * 0.45 : seaLook * 0.55 + seaPos * 0.45,
            0.18,
            1.0
          ).toFixed(2)
        );

        const mtnLook = THREE.MathUtils.clamp((-lookVec.z - 0.1) * 0.85, 0, 1);
        const mtnPos = THREE.MathUtils.clamp((-camera.position.z + 40) / 280, 0, 1);
        const mountainPresence = Number(
          THREE.MathUtils.clamp(mtnLook * 0.5 + mtnPos * 0.5, 0.12, 1.0).toFixed(2)
        );

        const breezeAltitude = Number(
          (balconyMode
            ? THREE.MathUtils.clamp(0.55 + camera.position.y / 180, 0.6, 1.0)
            : THREE.MathUtils.clamp(camera.position.y / 210, 0.22, 0.88)
          ).toFixed(2)
        );

        const prev = lastAudioHintRef.current;
        if (
          Math.abs(prev.seaPresence - seaPresence) >= 0.08 ||
          Math.abs(prev.mountainPresence - mountainPresence) >= 0.08 ||
          Math.abs(prev.breezeAltitude - breezeAltitude) >= 0.08
        ) {
          const next = { seaPresence, mountainPresence, breezeAltitude };
          lastAudioHintRef.current = next;
          onSpatialAudioChange(next);
        }
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.075}
      enablePan={!balconyMode}
      enableZoom={!balconyMode}
      rotateSpeed={balconyMode ? -0.45 : 0.82}
      minDistance={balconyMode ? 0.2 : 14}
      maxDistance={balconyMode ? 0.2 : 850}
      minAzimuthAngle={-Infinity}
      maxAzimuthAngle={Infinity}
      minPolarAngle={balconyMode ? Math.PI * 0.16 : 0.04}
      maxPolarAngle={balconyMode ? Math.PI * 0.84 : Math.PI * 0.494}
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
  onSpatialAudioChange?: (hint: SpatialAudioHint) => void;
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
  onSpatialAudioChange,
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

  // Global drag-vs-click guard: prevent releasing mouse after a 3D orbit/pan drag from firing object selection!
  const pointerDownPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const wasDraggedRef = useRef<boolean>(false);

  const safeSelectUnit = (sel: UnitSelection) => {
    if (wasDraggedRef.current) return;
    onSelectUnit(sel);
  };

  const safeSelectFacility = (id: string) => {
    if (wasDraggedRef.current) return;
    onSelectFacility(id);
  };

  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [-108, 174, 260], fov: 43, near: 2.2, far: 4500 }}
      onPointerDown={(e) => {
        pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
        wasDraggedRef.current = false;
      }}
      onPointerMove={(e) => {
        if (e.buttons !== 0) {
          const dx = e.clientX - pointerDownPosRef.current.x;
          const dy = e.clientY - pointerDownPosRef.current.y;
          if (dx * dx + dy * dy > 25) {
            wasDraggedRef.current = true;
          }
        }
      }}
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
        shadow-bias={-0.0006}
        shadow-normalBias={0.16}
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
        onSelectFacility={safeSelectFacility}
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
        onSelectUnit={safeSelectUnit}
        onSelectFacility={safeSelectFacility}
      />

      <CameraRig
        cameraGoal={cameraGoal}
        balconyMode={balconyMode}
        unitSelection={unitSelection}
        onSpatialAudioChange={onSpatialAudioChange}
      />

      <ArchVizBloomComposer
        goldenFactor={solar.goldenFactor}
        nightFactor={solar.nightFactor}
      />
    </Canvas>
  );
};
