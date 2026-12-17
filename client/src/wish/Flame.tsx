import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { tick } from '../lib/tick';
import { breathLevel } from './breath';
import { noise2, standingQuad, uprightVertex } from './billboard';

const fragmentShader = /* glsl */ `
  uniform float time, life, blow;
  varying vec2 vUv;
  ${noise2}
  void main() {
    float y = vUv.y;
    // Blowing bends the flame over, flattens it and makes it ragged.
    float sway = (noise(vec2(time * 1.3, 4.0)) - 0.5) * 0.22 + blow * (0.5 + 0.28 * (noise(vec2(time * 11.0, 9.0)) - 0.5));
    float x = (vUv.x - 0.5) * 2.0 - sway * y * y * 1.7;
    x += (noise(vec2(vUv.x * 3.0, y * 4.0 - time * 5.0)) - 0.5) * (0.1 + blow * 0.45) * y;
    float tall = life * (0.82 + 0.1 * noise(vec2(time * 4.0, 1.0)) - blow * (0.34 + 0.16 * noise(vec2(time * 17.0, 2.0))));
    float t = y / max(tall, 0.001);
    // Teardrop: round at the bottom, drawn to a point on top.
    float wide = 0.4 * sqrt(clamp(t * 5.0, 0.0, 1.0)) * pow(clamp(1.0 - t, 0.0, 1.0), 0.72);
    float edge = wide - abs(x);
    float body = smoothstep(0.0, 0.09, edge);
    float core = smoothstep(0.12, 0.34, edge) * (1.0 - smoothstep(0.25, 0.7, t));
    vec3 color = mix(vec3(2.1, 0.38, 0.04), vec3(2.5, 1.02, 0.14), smoothstep(0.02, 0.2, edge));
    color = mix(color, vec3(2.8, 1.9, 0.75), core);
    color = mix(color, vec3(0.35, 0.55, 2.2), (1.0 - smoothstep(0.0, 0.16, t)) * 0.65);
    // Soft halo around the whole flame.
    vec2 h = vec2(x * 1.1, (y - 0.3) * 1.5);
    float halo = exp(-dot(h, h) * 7.0) * 0.16 * life * (1.0 - smoothstep(0.75, 1.0, max(abs(vUv.x - 0.5) * 2.0, y)));
    float alpha = body * smoothstep(0.0, 0.05, life);
    gl_FragColor = vec4(color * alpha + vec3(1.0, 0.5, 0.18) * halo, alpha);
  }`;

interface Props {
  lit: boolean;
  size: number;
  phase: number;
  /** Seconds before it catches. */
  delay: number;
}

export function Flame({ lit, size, phase, delay }: Props) {
  const mesh = useRef<THREE.Mesh>(null);
  const wait = useRef(delay);
  const life = useRef(0);
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: uprightVertex, fragmentShader, transparent: true, depthWrite: false,
    // Colors arrive already multiplied by alpha, so the halo can simply add light.
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { size: { value: new THREE.Vector2(size * 1.7, size * 1.25) }, time: { value: 0 }, life: { value: 0 }, blow: { value: 0 } },
  }), [size]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ clock }, delta) => {
    const dt = tick(delta);
    wait.current -= dt;
    const burning = lit && wait.current <= 0;
    // Springs up past full size when it catches; snuffs out quickly.
    life.current = THREE.MathUtils.damp(life.current, burning ? 1 : 0, burning ? 6 : 16, dt);
    const u = material.uniforms;
    u.time!.value = clock.elapsedTime + phase * 7;
    u.life!.value = life.current;
    u.blow!.value = THREE.MathUtils.damp(u.blow!.value, lit ? breathLevel.get() : 1, 12, dt);
    if (mesh.current) mesh.current.visible = life.current > 0.02;
  });
  return <mesh ref={mesh} geometry={standingQuad} material={material} frustumCulled={false} renderOrder={4} raycast={() => null} />;
}
