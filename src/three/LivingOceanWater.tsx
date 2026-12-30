import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface LivingOceanWaterProps {
  sunPos: [number, number, number];
  goldenFactor: number;
  nightFactor: number;
}

const OCEAN_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform vec3 uSunDir;
  uniform float uGoldenFactor;
  uniform float uNightFactor;

  varying vec3 vWorldPos;

  float hash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float waveHeight(vec2 p, float t) {
    float h = 0.0;
    h += sin(dot(p, vec2(0.045, 0.062)) + t * 1.35) * 0.42;
    h += sin(dot(p, vec2(-0.058, 0.048)) + t * 1.12) * 0.34;
    h += sin(dot(p, vec2(0.11, -0.085)) + t * 1.85) * 0.18;
    h += (noise(p * 0.22 + vec2(t * 0.65, -t * 0.48)) - 0.5) * 0.36;
    h += (noise(p * 0.58 - vec2(t * 0.92, t * 0.74)) - 0.5) * 0.18;
    h += (noise(p * 1.45 + vec2(t * 1.3, t * 1.1)) - 0.5) * 0.08;
    return h;
  }

  vec3 toLin(vec3 srgb) {
    return pow(max(srgb, vec3(0.0)), vec3(2.2));
  }

  void main() {
    vec2 p = vWorldPos.xz;
    float distFromCam = length(vWorldPos - cameraPosition);

    float detailFade = clamp(1.0 - distFromCam / 2600.0, 0.22, 1.0);
    float eps = mix(1.2, 0.28, detailFade);

    float hC = waveHeight(p, uTime);
    float hX = waveHeight(p + vec2(eps, 0.0), uTime);
    float hZ = waveHeight(p + vec2(0.0, eps), uTime);

    vec3 N = normalize(vec3((hC - hX) / eps * 1.15, 1.0, (hC - hZ) / eps * 1.15));
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    float NoV = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = mix(0.03, 0.88, pow(1.0 - NoV, 4.4));

    float coastDist = clamp((vWorldPos.z - 405.0) / 560.0, 0.0, 1.0);

    vec3 shallowDay = toLin(vec3(0.04, 0.52, 0.74));
    vec3 midDay     = toLin(vec3(0.03, 0.36, 0.69));
    vec3 deepDay    = toLin(vec3(0.02, 0.24, 0.54));

    vec3 waterDay = mix(shallowDay, midDay, smoothstep(0.0, 0.35, coastDist));
    waterDay = mix(waterDay, deepDay, smoothstep(0.32, 1.0, coastDist));

    float waveShade = clamp(0.5 + hC * 0.65, 0.08, 1.15);
    waterDay *= mix(0.72, 1.24, waveShade);
    waterDay += toLin(vec3(0.05, 0.42, 0.52)) * clamp(hC, 0.0, 1.0) * (1.0 - coastDist * 0.45);

    vec3 waterGolden = mix(toLin(vec3(0.06, 0.28, 0.54)), toLin(vec3(0.04, 0.18, 0.40)), coastDist) * mix(0.75, 1.2, waveShade);
    vec3 waterNight  = mix(toLin(vec3(0.03, 0.12, 0.24)), toLin(vec3(0.02, 0.07, 0.16)), coastDist) * mix(0.8, 1.15, waveShade);

    // 100% Continuous Ocean Water Blending!
    vec3 baseWater = mix(waterDay, waterGolden, uGoldenFactor);
    baseWater = mix(baseWater, waterNight, uNightFactor);

    vec3 skyReflectDay    = mix(toLin(vec3(0.24, 0.58, 0.92)), toLin(vec3(0.62, 0.82, 0.98)), fresnel);
    vec3 skyReflectGolden = mix(toLin(vec3(0.22, 0.34, 0.58)), toLin(vec3(0.96, 0.40, 0.28)), pow(fresnel, 0.78));
    vec3 skyReflectNight  = toLin(vec3(0.07, 0.17, 0.32));

    vec3 skyReflect = mix(skyReflectDay, skyReflectGolden, uGoldenFactor);
    skyReflect = mix(skyReflect, skyReflectNight, uNightFactor);

    float reflStrength = mix(0.48, 0.66, uGoldenFactor);
    vec3 col = mix(baseWater, skyReflect, fresnel * reflStrength);

    vec3 R = reflect(-V, N);
    float specAngle = max(dot(R, L), 0.0);
    float sunGlintCore = pow(specAngle, 240.0) * 3.4;
    float sunGlintPath = pow(specAngle, 28.0) * 0.38;

    vec3 glintDay    = toLin(vec3(1.0, 0.98, 0.92)) * 1.35;
    vec3 glintGolden = toLin(vec3(1.0, 0.58, 0.24)) * 1.8;
    vec3 glintNight  = toLin(vec3(0.55, 0.74, 0.96)) * 0.38;

    vec3 glintColor = mix(mix(glintDay, glintGolden, uGoldenFactor), glintNight, uNightFactor);
    col += glintColor * (sunGlintCore + sunGlintPath);

    float shoreZone = 1.0 - smoothstep(0.0, 28.0, abs(vWorldPos.z - 414.0));
    float foamWave = smoothstep(0.32, 0.74, sin((vWorldPos.z - uTime * 3.0) * 0.55 + noise(p * 0.15) * 3.0));
    float foamAlpha = mix(0.52, 0.18, uNightFactor);
    col = mix(col, toLin(vec3(0.90, 0.96, 1.0)), shoreZone * foamWave * foamAlpha);

    float horizonMist = smoothstep(1650.0, 3150.0, distFromCam);
    vec3 mistDay    = toLin(vec3(0.64, 0.82, 0.96));
    vec3 mistGolden = toLin(vec3(0.86, 0.44, 0.36));
    vec3 mistNight  = toLin(vec3(0.05, 0.11, 0.21));
    vec3 mistColor  = mix(mix(mistDay, mistGolden, uGoldenFactor), mistNight, uNightFactor);

    col = mix(col, mistColor, horizonMist * 0.72);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const LivingOceanWater: React.FC<LivingOceanWaterProps> = ({
  sunPos,
  goldenFactor,
  nightFactor,
}) => {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(...sunPos).normalize() },
      uGoldenFactor: { value: goldenFactor },
      uNightFactor: { value: nightFactor },
    }),
    []
  );

  useFrame(({ clock }) => {
    if (!matRef.current) return;
    matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    const sunV = new THREE.Vector3(...sunPos).normalize();
    const moonV = new THREE.Vector3(-190, 290, -340).normalize();
    matRef.current.uniforms.uSunDir.value.copy(sunV.lerp(moonV, nightFactor).normalize());
    matRef.current.uniforms.uGoldenFactor.value = goldenFactor;
    matRef.current.uniforms.uNightFactor.value = nightFactor;
  });

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 1380]}>
      <planeGeometry args={[4600, 2400, 1, 1]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={OCEAN_VERTEX_SHADER}
        fragmentShader={OCEAN_FRAGMENT_SHADER}
        uniforms={uniforms}
        fog={false}
      />
    </mesh>
  );
};
