import * as THREE from 'three';
import { resolveAnchor, type Anchor, type Cake, type Vec3 } from '@sweet/shared';

export type CakeBody = Pick<Cake, 'shape' | 'tiers'>;

/** How far the frosting and drip stand out from the plain tier at a spot. */
function relief(cake: CakeBody, { tier, face, v }: Anchor): number {
  const t = cake.tiers[tier];
  if (!t) return 0;
  const drip = t.drip !== 'none';
  if (face === 'top') return drip ? 0.03 : 0;
  // Drips cover the upper part of a side and thin out below.
  const dripped = drip ? 0.065 * THREE.MathUtils.smoothstep(v, 0.25, 0.55) : 0;
  return { smooth: 0.01, rosettes: 0.01, ruffles: 0.1, naked: -0.04 }[t.frosting] + dripped;
}

/**
 * Position and orientation for something sitting on the cake. Local +y is the
 * surface normal; on a side, local -z points up so flat items read the right way.
 */
export function placeOn(cake: CakeBody, anchor: Anchor): { position: Vec3; quaternion: THREE.Quaternion } {
  const { position, normal } = resolveAnchor(cake.shape, anchor);
  const out = relief(cake, anchor);
  position.forEach((p, i) => { position[i] = p + normal[i]! * out; });
  const quaternion = new THREE.Quaternion();
  if (anchor.face === 'side') {
    const y = new THREE.Vector3(...normal);
    const z = new THREE.Vector3(0, -1, 0);
    const x = new THREE.Vector3().crossVectors(y, z);
    quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }
  return { position, quaternion };
}
