import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { hide, pose } from '../lib/pose';
import { tick } from '../lib/tick';
import { noise2, standingQuad, uprightVertex } from './billboard';

const LASTS = 4.5;

const fragmentShader = /* glsl */ `
  uniform float age, phase;
  varying vec2 vUv;
  ${noise2}
  void main() {
    float y = vUv.y;
    // Straight off the wick, then curling wider as it climbs.
    float curl = (noise(vec2(y * 3.2 - age * 1.1, phase)) - 0.5) * 0.95 * smoothstep(0.0, 0.7, y)
      + sin(y * 9.0 - age * 2.6 + phase) * 0.09 * y;
    float x = (vUv.x - 0.5) * 2.0 - curl;
    float wide = 0.035 + y * 0.16;
    float strand = exp(-x * x / (wide * wide)) * 0.8
      + exp(-pow(x - 0.1 * sin(y * 13.0 - age * 3.0 + phase), 2.0) / (wide * wide * 0.12)) * 0.45;
    float front = smoothstep(0.0, 0.16, age * 0.62 - y);
    float tail = 1.0 - smoothstep(0.0, 0.5, age * 0.42 - y - 0.45);
    float a = strand * front * tail * (1.0 - smoothstep(0.35, 1.0, y)) * smoothstep(0.0, 0.03, y) * 0.5;
    gl_FragColor = vec4(vec3(0.9, 0.86, 0.92), clamp(a, 0.0, 0.7));
  }`;

/** A curling wisp that rises once when the candle goes out. */
export function Smoke({ active, size, phase }: { active: boolean; size: number; phase: number }) {
  const mesh = useRef<THREE.Mesh>(null);
  const age = useRef(LASTS);
  useEffect(() => { if (active) age.current = 0; }, [active]);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: uprightVertex, fragmentShader, transparent: true, depthWrite: false,
    uniforms: { size: { value: new THREE.Vector2(size * 0.55, size) }, age: { value: 0 }, phase: { value: phase * 3 + 1 } },
  }), [size, phase]);
  useEffect(() => () => material.dispose(), [material]);
  useFrame((_, delta) => {
    age.current += tick(delta);
    if (!mesh.current) return;
    mesh.current.visible = active && age.current < LASTS;
    material.uniforms.age!.value = age.current;
  });
  return <mesh ref={mesh} userData={pose(() => hide(mesh.current))} geometry={standingQuad} material={material} visible={false} frustumCulled={false} renderOrder={5} raycast={() => null} />;
}
