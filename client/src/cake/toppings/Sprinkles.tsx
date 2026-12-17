import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  perimeter, resolveAnchor, seededRandom, sprinkleColors, TIER_HEIGHT, tierRadius,
  type Shape, type Topping,
} from '@sweet/shared';

const PER_PINCH = 26;
const SPREAD = 0.3;
const grain = new THREE.CapsuleGeometry(0.014, 0.052, 4, 8);
const grainMaterial = new THREE.MeshStandardMaterial({ roughness: 0.35 });

/** Every pinch of sprinkles on the cake, drawn in one call. */
export function Sprinkles({ shape, pinches }: { shape: Shape; pinches: Topping[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const count = pinches.length * PER_PINCH;

  const items = useMemo(() => {
    const out: { matrix: THREE.Matrix4; color: THREE.Color }[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    const one = new THREE.Vector3(1, 1, 1);
    for (const pinch of pinches) {
      const rand = seededRandom(pinch.seed);
      const around = perimeter(shape, tierRadius(pinch.anchor.tier));
      for (let i = 0; i < PER_PINCH; i++) {
        const a = rand() * Math.PI * 2;
        const d = Math.sqrt(rand()) * SPREAD;
        const dx = Math.cos(a) * d;
        const dy = Math.sin(a) * d;
        let { position, normal } = resolveAnchor(shape, pinch.anchor);
        if (pinch.anchor.face === 'side') {
          // Follow the curve of the side rather than a flat disc.
          const v = THREE.MathUtils.clamp(pinch.anchor.v + dy / TIER_HEIGHT, 0.05, 0.86);
          ({ position, normal } = resolveAnchor(shape, { ...pinch.anchor, u: pinch.anchor.u + dx / around, v }));
        } else {
          position = [position[0] + dx, position[1], position[2] + dy];
        }
        const n = new THREE.Vector3(...normal);
        const q = new THREE.Quaternion().setFromUnitVectors(up, n);
        const lie = new THREE.Euler(0, rand() * Math.PI * 2, Math.PI / 2 + (rand() - 0.5) * 0.4, 'YXZ');
        q.multiply(new THREE.Quaternion().setFromEuler(lie));
        const p = new THREE.Vector3(...position).addScaledVector(n, 0.02);
        out.push({
          matrix: new THREE.Matrix4().compose(p, q, one),
          color: new THREE.Color(sprinkleColors[Math.floor(rand() * sprinkleColors.length)]),
        });
      }
    }
    return out;
  }, [shape, pinches]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((s, i) => {
      mesh.setMatrixAt(i, s.matrix);
      mesh.setColorAt(i, s.color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);

  if (!count) return null;
  return <instancedMesh key={count} ref={ref} args={[grain, grainMaterial, count]} castShadow />;
}
