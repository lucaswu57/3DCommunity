import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface LivingOceanWaterProps {
  sunPos: [number, number, number];
  isNight: boolean;
  isGoldenHour: boolean;
}

const OCEAN_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uSunDir;
  uniform float uIsNight;
  uniform float uIsGolden;

  varying vec3 vWorldPos;
  varying vec2 vUv;

  // Hash & 2D smooth value noise for organic multi-scale ocean swells & wind ripples
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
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

  // Multi-directional animated ocean wave height field
  float waveHeight(vec2 p, float t) {
    float h = 0.0;
    // Primary South China Sea swell trains
    h += sin(dot(p, vec2(0.045, 0.062)) + t * 1.35) * 0.42;
    h += sin(dot(p, vec2(-0.058, 0.048)) + t * 1.12) * 0.34;
    h += sin(dot(p, vec2(0.11, -0.085)) + t * 1.85) * 0.18;
    // Fine wind-driven capillary ripples via multi-octave FBM noise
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

    // Attenuate high-frequency ripple aliasing at extreme horizon distances
    float detailFade = clamp(1.0 - distFromCam / 2600.0, 0.22, 1.0);
    float eps = mix(1.2, 0.28, detailFade);

    float hC = waveHeight(p, uTime);
    float hX = waveHeight(p + vec2(eps, 0.0), uTime);
    float hZ = waveHeight(p + vec2(0.0, eps), uTime);

    vec3 N = normalize(vec3((hC - hX) / eps * 1.15, 1.0, (hC - hZ) / eps * 1.15));
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDir);

    // Schlick Fresnel reflection factor
    float NoV = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = mix(0.03, 0.88, pow(1.0 - NoV, 4.4));

    // Distance from Chiwan Port coastline (seawall sits around z = 395..430)
    float coastDist = clamp((vWorldPos.z - 405.0) / 560.0, 0.0, 1.0);

    // True Linearized Jewel-Like Ocean Blue Palette (never washed out by OutputPass gamma!)
    vec3 shallowDay = toLin(vec3(0.04, 0.52, 0.74));   // Vibrant coastal turquoise-azure
    vec3 midDay     = toLin(vec3(0.03, 0.36, 0.69));   // Rich South China Sea sapphire blue
    vec3 deepDay    = toLin(vec3(0.02, 0.24, 0.54));   // Deep marine royal blue

    vec3 waterDay = mix(shallowDay, midDay, smoothstep(0.0, 0.35, coastDist));
    waterDay = mix(waterDay, deepDay, smoothstep(0.32, 1.0, coastDist));

    // Wave trough-to-crest modulation so individual 3D waves read clearly across the whole bay!
    float waveShade = clamp(0.5 + hC * 0.65, 0.08, 1.15);
    waterDay *= mix(0.72, 1.24, waveShade);
    waterDay += toLin(vec3(0.05, 0.42, 0.52)) * clamp(hC, 0.0, 1.0) * (1.0 - coastDist * 0.45);

    // Sunset water: deep marine sapphire-indigo troughs + warm fiery reflections on grazing wave facets
    vec3 waterGolden = mix(toLin(vec3(0.06, 0.28, 0.54)), toLin(vec3(0.04, 0.18, 0.40)), coastDist);
    waterGolden *= mix(0.75, 1.2, waveShade);
    vec3 waterNight  = mix(toLin(vec3(0.03, 0.13, 0.26)), toLin(vec3(0.02, 0.08, 0.18)), coastDist);

    vec3 baseWater = waterDay;
    if (uIsGolden > 0.5) baseWater = waterGolden;
    if (uIsNight > 0.5)  baseWater = waterNight;

    // Linearized Sky & Fire-Cloud reflections
    vec3 skyReflectDay    = mix(toLin(vec3(0.24, 0.58, 0.92)), toLin(vec3(0.62, 0.82, 0.98)), fresnel);
    vec3 skyReflectGolden = mix(toLin(vec3(0.22, 0.34, 0.58)), toLin(vec3(0.96, 0.40, 0.28)), pow(fresnel, 0.78));
    vec3 skyReflectNight  = toLin(vec3(0.08, 0.19, 0.36));

    vec3 skyReflect = skyReflectDay;
    if (uIsGolden > 0.5) skyReflect = skyReflectGolden;
    if (uIsNight > 0.5)  skyReflect = skyReflectNight;

    vec3 col = mix(baseWater, skyReflect, fresnel * (uIsGolden > 0.5 ? 0.68 : 0.48));

    // Crisp dancing sun/moon specular glitter diamonds across wave facets
    vec3 R = reflect(-V, N);
    float specAngle = max(dot(R, L), 0.0);
    float sunGlintCore = pow(specAngle, 240.0) * 3.4;
    float sunGlintPath = pow(specAngle, 28.0) * 0.38;

    vec3 glintColor = uIsNight > 0.5
      ? toLin(vec3(0.55, 0.74, 0.96)) * 0.4
      : uIsGolden > 0.5
      ? toLin(vec3(1.0, 0.58, 0.24)) * 1.8
      : toLin(vec3(1.0, 0.98, 0.92)) * 1.35;

    col += glintColor * (sunGlintCore + sunGlintPath);

    // Animated white coastal wave foam lapping near the quay wall
    float shoreZone = 1.0 - smoothstep(0.0, 28.0, abs(vWorldPos.z - 414.0));
    float foamWave = smoothstep(0.32, 0.74, sin((vWorldPos.z - uTime * 3.0) * 0.55 + noise(p * 0.15) * 3.0));
    col = mix(col, toLin(vec3(0.90, 0.96, 1.0)), shoreZone * foamWave * (uIsNight > 0.5 ? 0.18 : 0.52));

    // Soft distant horizon mist blend beyond 1750m
    float horizonMist = smoothstep(1650.0, 3150.0, distFromCam);
    vec3 mistColor = uIsNight > 0.5
      ? toLin(vec3(0.05, 0.11, 0.22))
      : uIsGolden > 0.5
      ? toLin(vec3(0.88, 0.46, 0.36))
      : toLin(vec3(0.64, 0.82, 0.96));

    col = mix(col, mistColor, horizonMist * 0.72);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const LivingOceanWater: React.FC<LivingOceanWaterProps> = ({
  sunPos,
  isNight,
  isGoldenHour,
}) => {
  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(...sunPos).normalize() },
      uIsNight: { value: isNight ? 1.0 : 0.0 },
      uIsGolden: { value: isGoldenHour ? 1.0 : 0.0 },
    }),
    []
  );

  useFrame(({ clock }) => {
    if (!matRef.current) return;
    matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    if (isNight) {
      matRef.current.uniforms.uSunDir.value.set(-190, 290, -340).normalize();
    } else {
      matRef.current.uniforms.uSunDir.value.set(...sunPos).normalize();
    }
    matRef.current.uniforms.uIsNight.value = isNight ? 1.0 : 0.0;
    matRef.current.uniforms.uIsGolden.value = isGoldenHour ? 1.0 : 0.0;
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
