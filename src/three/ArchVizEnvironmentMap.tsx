import React, { useEffect } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';

interface ArchVizEnvironmentMapProps {
  isNight: boolean;
  isGoldenHour: boolean;
  sunPos: [number, number, number];
}

/**
 * Generates an offline-proof, zero-CDN GPU HDR Environment Map using PMREMGenerator
 * so glass curtain walls, balcony balustrades, metallic canopies, courtyard pools,
 * and the Lingdingyang sea reflect realistic sky, sun, mountain, and night city light.
 */
export const ArchVizEnvironmentMap: React.FC<ArchVizEnvironmentMapProps> = ({
  isNight,
  isGoldenHour,
  sunPos,
}) => {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    pmrem.compileCubemapShader();

    const envScene = new THREE.Scene();

    // Sky dome gradient shell
    const skyGeo = new THREE.SphereGeometry(80, 32, 24);
    const pos = skyGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const zenith = new THREE.Color(
      isNight ? '#061326' : isGoldenHour ? '#3a628f' : '#4a88c7'
    );
    const horizon = new THREE.Color(
      isNight ? '#162c4a' : isGoldenHour ? '#f0a66e' : '#d8ebfa'
    );
    const ground = new THREE.Color(
      isNight ? '#10151c' : isGoldenHour ? '#4a4338' : '#4d6149'
    );
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const ny = pos.getY(i) / 80; // -1 .. +1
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

    // Bright specular Sun / Moon disc for crisp Fresnel glints on glass & water
    const sunDir = new THREE.Vector3(...sunPos).normalize().multiplyScalar(65);
    const sunGeo = new THREE.SphereGeometry(isNight ? 3.5 : 5.5, 16, 16);
    const sunMat = new THREE.MeshBasicMaterial({
      color: isNight
        ? new THREE.Color('#bfd8ff').multiplyScalar(1.8)
        : isGoldenHour
        ? new THREE.Color('#ffbe78').multiplyScalar(5.0)
        : new THREE.Color('#fff9ed').multiplyScalar(4.5),
    });
    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    sunMesh.position.copy(isNight ? new THREE.Vector3(-35, 52, -40) : sunDir);
    envScene.add(sunMesh);

    // Warm architectural horizon bounce panels at night so glass reflects warm golden ambient
    if (isNight) {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(10, 18, 1),
          new THREE.MeshBasicMaterial({
            color: new THREE.Color('#ffba63').multiplyScalar(1.35),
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
  }, [gl, scene, isNight, isGoldenHour, sunPos[0], sunPos[1], sunPos[2]]);

  return null;
};
