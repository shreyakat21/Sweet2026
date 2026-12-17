import * as THREE from 'three';
import { merge, part } from '../../lib/geometry';
import type { ToppingDef } from './define';

/** A snapped piece of chocolate bar: slanted top, softened edges. */
function shard(w: number, h: number, slant: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2 - 0.01, h - slant);
  s.lineTo(w * 0.05, h * 0.93);
  s.lineTo(-w / 2 + 0.015, h);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelSize: 0.011, bevelThickness: 0.011, bevelSegments: 3 });
  return geo.translate(0, 0, -0.011);
}

const looks = [0, 1].map((k) => merge([
  part(shard(0.16, 0.42, 0.13), '#5a2f20', { position: [0.02, -0.04, 0], rotation: [0.1, 0.2 + k, -0.16] }),
  part(shard(0.14, 0.33, 0.1), '#7a4630', { position: [-0.07, -0.04, 0.05], rotation: [-0.12, -0.5 + k, 0.24] }),
  part(shard(0.11, 0.24, 0.07), '#f3dfc2', { position: [0.08, -0.04, 0.07], rotation: [0.2, 0.7 + k, -0.34] }),
]));

export const chocolate: ToppingDef = { label: 'Chocolate', looks, material: 'glossy', grab: { y: 0.17, r: 0.21 } };
