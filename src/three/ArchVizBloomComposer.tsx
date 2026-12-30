import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

interface ArchVizBloomComposerProps {
  goldenFactor: number;
  nightFactor: number;
}

export const ArchVizBloomComposer: React.FC<ArchVizBloomComposerProps> = ({
  goldenFactor,
  nightFactor,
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
    const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.14, 0.3, 1.1);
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

  // Smoothly interpolate bloom parameters across day -> golden sunset -> night!
  useEffect(() => {
    const bloom = bloomRef.current;
    if (!bloom) return;
    const threshDay = THREE.MathUtils.lerp(1.18, 1.06, goldenFactor);
    bloom.threshold = THREE.MathUtils.lerp(threshDay, 0.92, nightFactor);

    const strDay = THREE.MathUtils.lerp(0.1, 0.17, goldenFactor);
    bloom.strength = THREE.MathUtils.lerp(strDay, 0.32, nightFactor);

    const radDay = THREE.MathUtils.lerp(0.28, 0.33, goldenFactor);
    bloom.radius = THREE.MathUtils.lerp(radDay, 0.38, nightFactor);
  }, [goldenFactor, nightFactor, size.width]);

  useFrame(() => {
    if (composerRef.current && size.width > 0 && size.height > 0) {
      composerRef.current.render();
    } else {
      gl.render(scene, camera);
    }
  }, 1);

  return null;
};
