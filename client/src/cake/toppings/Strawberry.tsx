import * as THREE from 'three';
import { colors } from '@sweet/shared';
import { merge, part, turned } from '../../lib/geometry';
import { material } from '../../lib/materials';

const H = 0.36;

/** Radius of the berry at height t (0 = rounded tip, 1 = shoulders). */
const berryRadius = (t: number) => 0.175 * Math.sqrt(Math.max(0, Math.sin(Math.PI * t ** 1.45))) * (0.72 + 0.4 * t);

const geometry = (() => {
  const profile: [number, number][] = Array.from({ length: 24 }, (_, i) => {
    const t = (1 - Math.cos((i / 23) * Math.PI)) / 2;
    return [berryRadius(t), t * H];
  });
  const parts = [part(turned(profile, 28), '#e8324f')];
  const seed = new THREE.SphereGeometry(0.011, 6, 4);
  for (let row = 0; row < 5; row++) {
    const t = 0.2 + row * 0.145;
    const n = [5, 7, 8, 8, 7][row]!;
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) * 0.5) / n) * Math.PI * 2;
      const r = berryRadius(t) + 0.001;
      parts.push(part(seed, '#ffe08a', {
        position: [Math.cos(a) * r, t * H, Math.sin(a) * r], rotation: [0, -a, 0], scale: [0.55, 1.5, 1],
      }));
    }
  }
  const leaf = new THREE.SphereGeometry(0.06, 12, 8);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    parts.push(part(leaf, i % 2 ? colors.leaf : '#7fc46b', {
      position: [Math.cos(a) * 0.07, H - 0.012, Math.sin(a) * 0.07], rotation: [0, -a, -0.32], scale: [1.35, 0.22, 0.6],
    }));
  }
  parts.push(part(new THREE.CapsuleGeometry(0.013, 0.05, 4, 8), colors.leaf, {
    position: [0, H + 0.03, 0], rotation: [0.2, 0, 0.25],
  }));
  return merge(parts);
})();

export const Strawberry = () => (
  <mesh geometry={geometry} material={material('glossy', 'vertex')} position-y={-0.03} castShadow receiveShadow />
);
