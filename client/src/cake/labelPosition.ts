import * as THREE from 'three';

const HEADER = 104; // keeps floating labels clear of the step bar, in pixels

/** Screen position for a floating label, kept inside the visible area. */
export function labelPosition(el: THREE.Object3D, camera: THREE.Camera, size: { width: number; height: number }): [number, number] {
  const p = new THREE.Vector3().setFromMatrixPosition(el.matrixWorld).project(camera);
  const x = ((p.x + 1) / 2) * size.width;
  const y = ((1 - p.y) / 2) * size.height;
  return [THREE.MathUtils.clamp(x, 90, size.width - 90), Math.max(y, HEADER)];
}
