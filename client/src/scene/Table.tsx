import { useMemo } from 'react';
import * as THREE from 'three';
import { loft } from '../lib/geometry';
import { ginghamTexture } from '../lib/textures';
import { ToppingModel } from '../cake/ToppingModel';

const RADIUS = 3.5;
const CHECK = 0.62;

/** Round bakery counter with a gingham cloth that folds over the edge. Top is y = 0. */
function Tablecloth() {
  const { geometry, texture } = useMemo(() => {
    const cols = 220;
    const bevel = 0.14;
    const drop = 2.6;
    // Hem first, then up the folds, over the rim, and in to the center.
    const rows: { r: number; y: number; along: number; hang: number }[] = [];
    const rim = RADIUS - bevel;
    for (let i = 0; i < 18; i++) {
      const t = 1 - i / 18;
      rows.push({ r: RADIUS, y: -bevel - t * drop, along: rim + bevel * 1.57 + t * drop, hang: t });
    }
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * (Math.PI / 2);
      rows.push({ r: rim + bevel * Math.cos(a), y: -bevel + bevel * Math.sin(a), along: rim + bevel * (1.57 - a), hang: 0 });
    }
    for (const k of [0.9, 0.7, 0.45, 0.2, 0]) rows.push({ r: rim * k, y: 0, along: rim * k, hang: 0 });
    const geometry = loft(
      cols, rows.length,
      (i, j) => {
        const a = (i / cols) * Math.PI * 2;
        const { r, y, hang } = rows[j]!;
        const fold = Math.sin(a * 22 + Math.sin(a * 3) * 0.8) * 0.16 * Math.min(1, hang * 2.2) + hang * 0.28;
        return [Math.cos(a) * (r + fold), y, Math.sin(a) * (r + fold)];
      },
      (_p, i, j) => {
        // Measure the pattern along the cloth so checks continue over the edge.
        const a = (i / cols) * Math.PI * 2;
        const s = rows[j]!.along / CHECK;
        return [Math.cos(a) * s, Math.sin(a) * s];
      },
    );
    return { geometry, texture: ginghamTexture() };
  }, []);
  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial map={texture} roughness={0.92} side={THREE.DoubleSide} />
    </mesh>
  );
}

export function Table() {
  return (
    <group>
      <Tablecloth />
      {/* A few treats left out on the counter. */}
      <group position={[2.25, 0, 1.5]} scale={1.25}>
        <ToppingModel type="macaron" seed={1} />
        <group position={[0.02, 0.27, 0]} rotation-y={1}><ToppingModel type="macaron" seed={0} /></group>
        <group position={[0.36, 0.18, 0.14]} rotation={[0, 0.4, 1.25]}><ToppingModel type="macaron" seed={2} /></group>
      </group>
      <group position={[-2.35, 0.17, 1.35]} scale={1.1}>
        <group rotation={[1.5, 0, 0.5]}><ToppingModel type="strawberry" seed={0} /></group>
        <group position={[-0.42, 0, 0.05]} rotation={[1.45, 0, -0.9]}><ToppingModel type="strawberry" seed={0} /></group>
      </group>
    </group>
  );
}
