import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

interface ArchVizBloomComposerProps {
  isNight: boolean;
  isGoldenHour: boolean;
}

/**
 * Rock-solid Three.js EffectComposer + UnrealBloomPass + OutputPass.
 * Initializes cleanly after WebGL canvas dimensions are non-zero so frame 1
 * always renders immediately without black-frame race conditions.
 */
export const ArchVizBloomComposer: React.FC<ArchVizBloomComposerProps> = ({
  isNight,
  isGoldenHour,
}) => {
  const { gl, scene, camera, size } = useThree();
  const composerRef = useRef<EffectComposer | null>(null);
  const bloomRef = useRef<UnrealBloomPass | null>(null);

  useEffect(() => {
    const w = Math.max(1, size.width);
    const h = Math.max(1, size.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const rt = new THREE.WebGLRenderTarget(Math.floor(w * dpr), Math.floor(h * dpr), {
      type: THREE.HalfFloatType,
      samples: 4,
    });

    const comp = new EffectComposer(gl, rt);
    comp.setPixelRatio(dpr);
    comp.setSize(w, h);

    const renderPass = new RenderPass(scene, camera);
    const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.28, 0.38, 0.94);
    const outputPass = new OutputPass();

    comp.addPass(renderPass);
    comp.addPass(bloom);
    comp.addPass(outputPass);

    composerRef.current = comp;
    bloomRef.current = bloom;

    return () => {
      composerRef.current = null;
      bloomRef.current = null;
      comp.dispose();
      rt.dispose();
    };
  }, [gl, scene, camera]);

  useEffect(() => {
    const comp = composerRef.current;
    const bloom = bloomRef.current;
    if (!comp || !bloom) return;
    const w = Math.max(1, size.width);
    const h = Math.max(1, size.height);
    comp.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    comp.setSize(w, h);
    bloom.resolution.set(w, h);
  }, [size.width, size.height]);

  useEffect(() => {
    const bloom = bloomRef.current;
    if (!bloom) return;
    if (isNight) {
      // Crisp, tight architectural LED glow matching night photo 03 without over-washing facades
      bloom.threshold = 0.92;
      bloom.strength = 0.32;
      bloom.radius = 0.38;
    } else if (isGoldenHour) {
      bloom.threshold = 1.08;
      bloom.strength = 0.16;
      bloom.radius = 0.32;
    } else {
      bloom.threshold = 1.18;
      bloom.strength = 0.1;
      bloom.radius = 0.28;
    }
  }, [isNight, isGoldenHour, size.width]);

  useFrame(() => {
    if (composerRef.current && size.width > 0 && size.height > 0) {
      composerRef.current.render();
    } else {
      gl.render(scene, camera);
    }
  }, 1);

  return null;
};
