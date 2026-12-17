import * as THREE from 'three';
import { seededRandom, sprinkleColors } from '@sweet/shared';
import { merge, part } from '../../lib/geometry';
import type { ToppingDef } from './define';

const grain = new THREE.CapsuleGeometry(0.014, 0.052, 3, 6);

/** A loose pinch, shown in the tray and under the pointer. Placed sprinkles are instanced in Sprinkles.tsx. */
const pinch = (() => {
  const rand = seededRandom(8);
  return merge(Array.from({ length: 24 }, () => {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * 0.24;
    return part(grain, sprinkleColors[Math.floor(rand() * 6)]!, {
      position: [Math.cos(a) * d, 0.02 + rand() * 0.03, Math.sin(a) * d], rotation: [Math.PI / 2, 0, rand() * 3],
    });
  }));
})();

export const sprinkles: ToppingDef = { label: 'Sprinkles', looks: [pinch], material: 'matte', grab: { y: 0, r: 0.2 } };
