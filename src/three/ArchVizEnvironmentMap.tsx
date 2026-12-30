import React, { useEffect } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';

interface ArchVizEnvironmentMapProps {
  phaseKey: number;
  goldenFactor: number;
  nightFactor: number;
  sunPos: [number, number, number];
}

export const ArchVizEnvironmentMap: React.FC<ArchVizEnvironmentMapProps> = ({
  phaseKey,
  goldenFactor,
  nightFactor,
  sunPos,
}) => {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileCubemapShader();

    const envScene = new THREE.Scene();

    const skyGeo = new THREE.SphereGeometry(80, 32, 24);
    const pos = skyGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const zenith = new THREE.Color('#4a88c7')
      .lerp(new THREE.Color('#3a5482'), goldenFactor)
      .lerp(new THREE.Color('#061326'), nightFactor);

    const horizon = new THREE.Color('#d8ebfa')
      .lerp(new THREE.Color('#f09562'), goldenFactor)
      .lerp(new THREE.Color('#162c4a'), nightFactor);

    const ground = new THREE.Color('#4d6149')
      .lerp(new THREE.Color('#4a3d36'), goldenFactor)
      .lerp(new THREE.Color('#10151c'), nightFactor);

    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const ny = pos.getY(i) / 80;
      if (ny >= 0) {
        tmp.copy(horizon).lerp(zenith, Math.pow(ny, 0.65));
      } else {
        tmp.copy(horizon).lerp(ground, Math.min(1, Math.pow(-ny * 2.2, 0.8)));
      }
      colors[i * 3] = tmp.r;
      colors[i * 3 + 1] = tmp.g;
      colors[i * 3 + 2] = tmp.b;
    }
    skyGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const skyMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
    });
    envScene.add(new THREE.Mesh(skyGeo, skyMat));

    const sunDir = new THREE.Vector3(...sunPos).normalize().multiplyScalar(65);
    const moonDir = new THREE.Vector3(-35, 52, -40);
    const sunGeo = new THREE.SphereGeometry(THREE.MathUtils.lerp(5.5, 3.5, nightFactor), 16, 16);
    const sunColor = new THREE.Color('#fff9ed')
      .lerp(new THREE.Color('#ffb266'), goldenFactor)
      .lerp(new THREE.Color('#bfd8ff'), nightFactor)
      .multiplyScalar(THREE.MathUtils.lerp(4.5, 1.8, nightFactor));

    const sunMat = new THREE.MeshBasicMaterial({ color: sunColor });
    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    sunMesh.position.copy(sunDir.lerp(moonDir, nightFactor));
    envScene.add(sunMesh);

    if (nightFactor > 0.25) {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(10, 18, 1),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color('#ffba63').multiplyScalar(1.35 * nightFactor),
          })
        );
        panel.position.set(Math.cos(ang) * 48, 4, Math.sin(ang) * 48);
        panel.lookAt(0, 4, 0);
        envScene.add(panel);
      }
    }

    const rt = pmrem.fromScene(envScene, 0.025);
    const prevEnv = scene.environment;
    scene.environment = rt.texture;

    return () => {
      scene.environment = prevEnv;
      rt.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      sunGeo.dispose();
      sunMat.dispose();
      pmrem.dispose();
    };
  }, [gl, scene, phaseKey]);

  return null;
};
