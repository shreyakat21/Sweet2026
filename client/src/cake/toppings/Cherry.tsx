import * as THREE from 'three';
import { colors } from '@sweet/shared';
import { merge, part, turned } from '../../lib/geometry';
import { material } from '../../lib/materials';

const geometry = (() => {
  const R = 0.13;
  // Sphere with a soft dimple where the stem goes in.
  const profile: [number, number][] = Array.from({ length: 24 }, (_, i) => {
    const a = (i / 23) * Math.PI;
    const r = Math.sin(a) * R * 1.05;
    const dimple = a > 2 ? Math.exp(-((r / 0.035) ** 2)) * 0.03 : 0;
    return [i === 23 ? 0 : r, R - Math.cos(a) * R - dimple];
  });
  const stem = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.22, 0),
    new THREE.Vector3(0.015, 0.33, 0),
    new THREE.Vector3(0.07, 0.45, 0.01),
    new THREE.Vector3(0.15, 0.52, 0.02),
  ]);
  return merge([
    part(turned(profile, 36), colors.cherry),
    part(new THREE.TubeGeometry(stem, 16, 0.011, 8), '#6f8f3c'),
    part(new THREE.SphereGeometry(0.02, 10, 8), '#6f8f3c', { position: [0.15, 0.52, 0.02] }),
    part(new THREE.SphereGeometry(0.06, 14, 10), colors.leaf, {
      position: [0.1, 0.45, 0.05], rotation: [0.5, -0.6, -0.4], scale: [1.2, 0.18, 0.6],
    }),
  ]);
})();

export const Cherry = () => (
  <mesh geometry={geometry} material={material('glossy', 'vertex')} position-y={-0.015} castShadow receiveShadow />
);
