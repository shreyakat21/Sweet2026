import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Vec3 } from '@sweet/shared';

/**
 * Build a smooth closed surface from a grid of points. `col` wraps around, `row`
 * runs bottom to top (then inward for a cap), which makes faces point outward
 * for outlines wound from +x toward +z.
 */
export function loft(
  cols: number,
  rows: number,
  point: (col: number, row: number) => Vec3,
  uv?: (p: Vec3, col: number, row: number) => [number, number],
): THREE.BufferGeometry {
  const position = new Float32Array(cols * rows * 3);
  const uvs = uv ? new Float32Array(cols * rows * 2) : null;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      const p = point(i, j);
      position.set(p, k * 3);
      if (uv && uvs) uvs.set(uv(p, i, j), k * 2);
    }
  }
  const index: number[] = [];
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols; i++) {
      const i2 = (i + 1) % cols;
      const a = j * cols + i;
      const b = j * cols + i2;
      const c = a + cols;
      const d = b + cols;
      index.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  if (uvs) geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** Surface of revolution from [radius, y] pairs, with an optional radial ripple. */
export function turned(
  profile: [number, number][],
  cols = 96,
  ripple: (angle: number, row: number) => number = () => 1,
): THREE.BufferGeometry {
  return loft(cols, profile.length, (i, j) => {
    const a = (i / cols) * Math.PI * 2;
    const [r, y] = profile[j]!;
    const rr = r * ripple(a, j);
    return [Math.cos(a) * rr, y, Math.sin(a) * rr];
  });
}

export interface PartTransform {
  position?: Vec3;
  rotation?: Vec3;
  scale?: Vec3 | number;
}

/** A colored piece, ready to merge with others into a single draw call. */
export function part(
  source: THREE.BufferGeometry,
  color: string,
  { position = [0, 0, 0], rotation = [0, 0, 0], scale = 1 }: PartTransform = {},
): THREE.BufferGeometry {
  const geo = source.clone();
  for (const name of Object.keys(geo.attributes)) {
    if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
  }
  const count = geo.getAttribute('position').count;
  if (!geo.index) geo.setIndex(Array.from({ length: count }, (_, i) => i));
  const s: Vec3 = typeof scale === 'number' ? [scale, scale, scale] : scale;
  geo.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(...position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
      new THREE.Vector3(...s),
    ),
  );
  const c = new THREE.Color(color);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geo = mergeGeometries(parts);
  if (!geo) throw new Error('Could not merge geometry parts');
  return geo;
}

function hash(x: number, y: number, z: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Smooth value noise in -1..1, used for soft hand-made lumps. */
export function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const f = (t: number) => t * t * (3 - 2 * t);
  const u = f(x - xi);
  const v = f(y - yi);
  const w = f(z - zi);
  const l = THREE.MathUtils.lerp;
  const at = (a: number, b: number, c: number) => hash(xi + a, yi + b, zi + c);
  return (
    l(
      l(l(at(0, 0, 0), at(1, 0, 0), u), l(at(0, 1, 0), at(1, 1, 0), u), v),
      l(l(at(0, 0, 1), at(1, 0, 1), u), l(at(0, 1, 1), at(1, 1, 1), u), v),
      w,
    ) * 2 - 1
  );
}
