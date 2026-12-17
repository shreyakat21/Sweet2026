import { useMemo } from 'react';
import * as THREE from 'three';
import { colors, type Plate } from '@sweet/shared';
import { loft, merge, part, turned } from '../lib/geometry';
import { material } from '../lib/materials';
import { woodTexture } from '../lib/textures';

/** Height of the surface the cake rests on. */
export const PLATE_TOP: Record<Plate, number> = { plate: 0.13, stand: 1.0, board: 0.2, doily: 0.035 };

/** Dish with a softly scalloped, upturned rim. `y` is the resting surface. */
function dish(radius: number, y: number, scallops: number): THREE.BufferGeometry {
  const r = radius;
  const profile: [number, number][] = [
    [0, y - 0.1], [r * 0.6, y - 0.1], [r * 0.82, y - 0.08], [r * 0.94, y - 0.03], [r, y + 0.04], [r * 1.015, y + 0.075],
    [r * 1.0, y + 0.1], [r * 0.975, y + 0.085], [r * 0.93, y + 0.03], [r * 0.87, y + 0.004], [r * 0.8, y], [r * 0.5, y], [0, y],
  ];
  return turned(profile, 240, (a, row) => {
    const p = profile[row]![0] / r;
    return 1 + Math.max(0, p - 0.86) * 0.22 * Math.abs(Math.sin((a * scallops) / 2));
  });
}

function RoundPlate() {
  const body = useMemo(() => dish(2.05, PLATE_TOP.plate, 18), []);
  const band = useMemo(() => new THREE.TorusGeometry(1.8, 0.016, 10, 128), []);
  return (
    <>
      <mesh geometry={body} material={material('ceramic', colors.cream)} castShadow receiveShadow />
      <mesh geometry={band} material={material('ceramic', colors.strawberry)} position-y={PLATE_TOP.plate + 0.004} rotation-x={Math.PI / 2} />
    </>
  );
}

function Pedestal() {
  const top = PLATE_TOP.stand;
  const { plate, foot, beads } = useMemo(() => {
    const t = top - 0.06;
    const foot = turned([
      [0, 0], [1.02, 0], [1.07, 0.03], [1.05, 0.07], [0.9, 0.11], [0.55, 0.17], [0.3, 0.27], [0.2, 0.38], [0.18, 0.44],
      [0.25, 0.48], [0.28, 0.53], [0.25, 0.58], [0.18, 0.62], [0.19, 0.7], [0.3, 0.8], [0.62, t - 0.05], [0.7, t], [0, t],
    ], 128);
    const pearl = new THREE.SphereGeometry(0.052, 12, 8);
    const pearls = Array.from({ length: 40 }, (_, i) => {
      const a = ((i + 0.5) / 40) * Math.PI * 2;
      return part(pearl, colors.cream, { position: [Math.cos(a) * 2, top - 0.035, Math.sin(a) * 2] });
    });
    return { plate: dish(1.98, top, 20), foot, beads: merge(pearls) };
  }, [top]);
  return (
    <>
      <mesh geometry={plate} material={material('ceramic', '#bfeadb')} castShadow receiveShadow />
      <mesh geometry={foot} material={material('ceramic', '#bfeadb')} castShadow receiveShadow />
      <mesh geometry={beads} material={material('ceramic', 'vertex')} castShadow />
    </>
  );
}

function WoodenBoard() {
  const top = PLATE_TOP.board;
  const { disc, handle, loop, map } = useMemo(() => {
    const planar = (p: [number, number, number]): [number, number] => [p[0] / 4.4 + 0.5, p[2] / 4.4 + 0.5];
    const profile: [number, number][] = [
      [0, 0.01], [1.95, 0.01], [2.03, 0.035], [2.06, 0.1], [2.03, top - 0.035], [1.95, top], [1.2, top], [0, top],
    ];
    const disc = loft(160, profile.length, (i, j) => {
      const a = (i / 160) * Math.PI * 2;
      const [r, y] = profile[j]!;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    }, planar);
    const s = new THREE.Shape();
    s.moveTo(0, -0.26);
    s.lineTo(0.62, -0.2);
    s.absarc(0.72, 0, 0.22, -Math.PI / 2, Math.PI / 2, false);
    s.lineTo(0, 0.26);
    s.closePath();
    const hole = new THREE.Path();
    hole.absarc(0.7, 0, 0.085, 0, Math.PI * 2, true);
    s.holes.push(hole);
    const handle = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 5, curveSegments: 20 });
    handle.rotateX(Math.PI / 2);
    handle.translate(0, top - 0.04, 0);
    const uv = handle.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4.4 + 0.94, uv.getY(i) / 4.4 + 0.5);
    return { disc, handle, loop: new THREE.TorusGeometry(0.17, 0.018, 8, 40), map: woodTexture() };
  }, [top]);
  return (
    <group rotation-y={-0.75}>
      <mesh geometry={disc} castShadow receiveShadow><meshStandardMaterial map={map} roughness={0.6} /></mesh>
      <mesh geometry={handle} position-x={1.95} castShadow receiveShadow><meshStandardMaterial map={map} roughness={0.6} /></mesh>
      <mesh geometry={loop} material={material('matte', colors.strawberry)} position={[2.8, 0.09, 0]} rotation={[Math.PI / 2 - 0.3, 0, 0]} castShadow />
    </group>
  );
}

function Doily() {
  const geometry = useMemo(() => {
    const R = 2.1;
    const petals = 22;
    const s = new THREE.Shape();
    const n = petals * 14;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = R + 0.13 * Math.abs(Math.sin((a * petals) / 2)) ** 0.7;
      if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const cut = (r: number, a: number, rx: number, ry: number) => {
      const hole = new THREE.Path();
      hole.absellipse(Math.cos(a) * r, Math.sin(a) * r, rx, ry, 0, Math.PI * 2, true, a);
      s.holes.push(hole);
    };
    for (let i = 0; i < petals; i++) {
      const a = ((i + 0.5) / petals) * Math.PI * 2;
      const half = Math.PI / petals;
      cut(2.08, a, 0.075, 0.075);
      cut(1.88, a - half, 0.12, 0.085);
      cut(1.89, a, 0.06, 0.06);
      cut(1.67, a, 0.05, 0.09);
      cut(1.5, a - half, 0.04, 0.04);
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 10 });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, 0.01, 0);
    return geo;
  }, []);
  return <mesh geometry={geometry} material={material('matte', '#ffffff')} castShadow receiveShadow />;
}

export function CakeStand({ type }: { type: Plate }) {
  switch (type) {
    case 'plate': return <RoundPlate />;
    case 'stand': return <Pedestal />;
    case 'board': return <WoodenBoard />;
    case 'doily': return <Doily />;
  }
}
