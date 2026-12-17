import type * as THREE from 'three';

/** Holds something still for a photo taken from `lens`. Returns how to undo it, unless the next frame does. */
export type Pose = (lens: THREE.Vector3) => (() => void) | undefined | void;

/** `userData` for an object that should change for photos. */
export const pose = (p: Pose): { pose: Pose } => ({ pose: p });

/** Stand a group where it belongs, even if it's still falling. */
export function atRest(g: THREE.Object3D | null): () => void {
  if (!g) return () => {};
  const { visible } = g;
  const position = g.position.clone();
  const scale = g.scale.clone();
  const rotation = g.rotation.clone();
  g.visible = true;
  g.position.set(0, 0, 0);
  g.scale.set(1, 1, 1);
  g.rotation.set(0, 0, 0);
  return () => {
    g.visible = visible;
    g.position.copy(position);
    g.scale.copy(scale);
    g.rotation.copy(rotation);
  };
}

export function hide(o: THREE.Object3D | null): () => void {
  if (!o) return () => {};
  const { visible } = o;
  o.visible = false;
  return () => { o.visible = visible; };
}
