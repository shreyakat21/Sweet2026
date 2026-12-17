import type * as THREE from 'three';
import type { MaterialKind } from '../../lib/materials';

/** Everything the game needs to draw one kind of topping. Local +y is the surface normal. */
export interface ToppingDef {
  label: string;
  /** One or more looks; the topping's seed picks one. */
  looks: THREE.BufferGeometry[];
  material: MaterialKind;
  /** Grab area: a sphere centered above the surface. */
  grab: { y: number; r: number };
  /** Modelled standing up and facing +z. Laid flat when placed on a side. */
  stands?: { lift: number; flat: number };
  scale?: number;
}
