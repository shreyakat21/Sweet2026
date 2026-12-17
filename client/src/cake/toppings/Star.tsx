import * as THREE from 'three';
import { material } from '../../lib/materials';

/** Puffy five-point star with rounded tips, centered, facing +z. */
const geometry = (() => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.6 : 1;
    return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
  });
  const shape = new THREE.Shape();
  pts.forEach((p, i) => {
    const k = i % 2 ? 0.25 : 0.38;
    const from = p.clone().lerp(pts[(i + 9) % 10]!, k);
    const to = p.clone().lerp(pts[(i + 1) % 10]!, k);
    if (i === 0) shape.moveTo(from.x, from.y);
    else shape.lineTo(from.x, from.y);
    shape.quadraticCurveTo(p.x, p.y, to.x, to.y);
  });
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.12, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.16, bevelSegments: 5, curveSegments: 5,
  });
  geo.center();
  geo.scale(0.135, 0.135, 0.135);
  return geo;
})();

/** Stands up on top of the cake, lies flat against its sides. */
export function Star({ upright, big = false }: { upright: boolean; big?: boolean }) {
  const s = big ? 2.5 : 0.9;
  return (
    <mesh
      geometry={geometry} material={material('gold', '#ffd45e')} scale={s}
      position-y={upright ? 0.12 * s : 0.02} rotation-x={upright ? 0 : -Math.PI / 2} castShadow receiveShadow
    />
  );
}
