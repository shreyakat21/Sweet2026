import * as THREE from 'three';
import { colors } from '@sweet/shared';
import { merge, part } from '../../lib/geometry';
import { material } from '../../lib/materials';

const petal = new THREE.SphereGeometry(0.07, 16, 12);
const palettes = [colors.lavender, colors.cream, colors.strawberry];

const geometries = palettes.map((color) => {
  const parts = [
    part(new THREE.SphereGeometry(0.048, 16, 12), colors.butter, { position: [0, 0.04, 0], scale: [1, 0.7, 1] }),
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(part(petal, color, {
      position: [Math.cos(a) * 0.082, 0.03, Math.sin(a) * 0.082], rotation: [0, -a, 0.3], scale: [1, 0.36, 0.86],
    }));
  }
  return merge(parts);
});

export const Flower = ({ seed }: { seed: number }) => (
  <mesh geometry={geometries[seed % geometries.length]} material={material('frosting', 'vertex')} castShadow receiveShadow />
);
