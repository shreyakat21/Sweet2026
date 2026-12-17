import * as THREE from 'three';
import { colors, seededRandom, sprinkleColors } from '@sweet/shared';
import { loft, merge, part } from '../../lib/geometry';
import type { ToppingDef } from './define';

const R = 0.135;
const TUBE = 0.075;

/** Glaze over the top half of the ring, with a wavy lower edge. */
const icing = loft(96, 16, (i, j) => {
  // Cross-section angle runs from the outer edge, over the top, to the inner edge.
  const a = (i / 96) * Math.PI * 2;
  const outer = -0.12 + 0.2 * Math.sin(a * 5) + 0.09 * Math.sin(a * 8 + 1);
  const inner = Math.PI - 0.25 + 0.12 * Math.sin(a * 4 + 2);
  const t = j / 15;
  const b = outer + (inner - outer) * t;
  const thick = TUBE + 0.012 * Math.sin(t * Math.PI) ** 0.4 + 0.001;
  const r = R + Math.cos(b) * thick;
  return [Math.cos(a) * r, TUBE + Math.sin(b) * thick, Math.sin(a) * r];
});

const looks = [colors.strawberry, '#6b3a28', colors.mint, colors.lavender].map((glaze, k) => {
  const rand = seededRandom(k + 3);
  const parts = [
    part(new THREE.TorusGeometry(R, TUBE, 16, 40), '#e5a860', { position: [0, TUBE, 0], rotation: [Math.PI / 2, 0, 0] }),
    part(icing, glaze),
  ];
  const grain = new THREE.CapsuleGeometry(0.007, 0.024, 2, 6);
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2;
    const b = 0.5 + rand() * 1.9;
    const r = R + Math.cos(b) * (TUBE + 0.014);
    parts.push(part(grain, sprinkleColors[Math.floor(rand() * 6)]!, {
      position: [Math.cos(a) * r, TUBE + Math.sin(b) * (TUBE + 0.014), Math.sin(a) * r],
      rotation: [Math.PI / 2, rand() * 3, rand() * 3],
    }));
  }
  return merge(parts).rotateX(0.06);
});

export const donut: ToppingDef = { label: 'Mini donut', looks, material: 'glossy', grab: { y: 0.09, r: 0.22 } };
