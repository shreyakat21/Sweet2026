import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { colors, type CandleStyle, type Vec3 } from '@sweet/shared';
import { digitX, pipedDigits } from '../cake/toppings/numbers';
import { DropIn } from '../cake/DropIn';
import { merge, part } from '../lib/geometry';
import { material } from '../lib/materials';
import { breathLevel } from './breath';
import { Flame } from './Flame';
import { Smoke } from './Smoke';

const WICK = '#4a3029';
const wick = (x: number, y: number) => part(new THREE.CapsuleGeometry(0.009, 0.05, 4, 8), WICK, { position: [x, y + 0.03, 0] });

const RAISE = 0.12;
const wickX = [0, 0, 0, 0.055].map((dx, i) => digitX(i) + dx);

/** Pastel wax numbers, each with its own wick, on little sticks. */
const numbersGeometry = (() => {
  const wax = ['#ff8fb2', '#86dbbb', '#bda2f3', '#ffcb5c'];
  const digits = merge(pipedDigits(wax, 0.046)).translate(0, RAISE + 0.04, 0);
  const extras = wickX.flatMap((x, i) => [
    part(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 10), '#fff3e0', { position: [digitX(i), 0.02, 0] }),
    wick(x, RAISE + 0.38),
  ]);
  return merge([digits, ...extras]);
})();

const STRIPED = { r: 0.085, h: 0.78 };

/** Barley-twist candle: raised stripes winding around, with wax melting over the top. */
const stripedGeometry = (() => {
  const { r, h } = STRIPED;
  const bands = 8;
  const across = 5;
  const up = 56;
  const tints = [colors.cream, '#ff8fb2', colors.cream, '#86dbbb'];
  const parts: THREE.BufferGeometry[] = [];
  for (let b = 0; b < bands; b++) {
    const pos: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= up; j++) {
      for (let i = 0; i <= across; i++) {
        const a = ((b + i / across) / bands) * Math.PI * 2 + (j / up) * Math.PI * 3;
        const rr = r * (0.93 + 0.12 * Math.sin((i / across) * Math.PI));
        pos.push(Math.cos(a) * rr, (j / up) * h, Math.sin(a) * rr);
        if (i < across && j < up) {
          const k = j * (across + 1) + i;
          index.push(k, k + across + 1, k + 1, k + 1, k + across + 1, k + across + 2);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    parts.push(part(geo, tints[b % tints.length]!));
  }
  const wax = colors.cream;
  parts.push(part(new THREE.SphereGeometry(r * 1.1, 24, 12), wax, { position: [0, h, 0], scale: [1, 0.42, 1] }));
  for (const [a, len] of [[0.4, 0.12], [1.9, 0.2], [3.1, 0.09], [4.2, 0.16], [5.4, 0.11]] as const) {
    parts.push(part(new THREE.CapsuleGeometry(0.02, len, 6, 10), wax, {
      position: [Math.cos(a) * r * 1.03, h - len / 2, Math.sin(a) * r * 1.03],
    }));
  }
  parts.push(wick(0, h + 0.03));
  return merge(parts);
})();

const styles: Record<CandleStyle, { geometry: THREE.BufferGeometry; flames: Vec3[]; flame: number }> = {
  numbers: { geometry: numbersGeometry, flames: wickX.map((x): Vec3 => [x, RAISE + 0.46, 0]), flame: 0.2 },
  striped: { geometry: stripedGeometry, flames: [[0, STRIPED.h + 0.09, 0]], flame: 0.34 },
};

/** Middle of the flames above the candle's base, before scaling. */
export const flameHeight = (style: CandleStyle): number => styles[style].flames[0]![1] + styles[style].flame * 0.45;

interface Props {
  style: CandleStyle;
  lit: boolean;
  scale: number;
  /** False when it went out long ago. */
  smoky?: boolean;
}

/** Drops onto the cake, lights itself, and smokes when it's blown out. */
export function Candle({ style, lit, scale, smoky = true }: Props) {
  const { geometry, flames, flame } = styles[style];
  const body = useRef<THREE.Group>(null);
  const wax = useMemo(() => material('glossy', 'vertex'), []);
  useFrame(({ clock }) => {
    // The candle shivers a little as the breath builds.
    if (body.current) body.current.rotation.z = lit ? Math.sin(clock.elapsedTime * 40) * 0.012 * breathLevel.get() : 0;
  });
  return (
    <DropIn height={3} squash={0.18} delay={0.35}>
      <group ref={body} scale={scale}>
        <mesh geometry={geometry} material={wax} castShadow />
        {flames.map((at, i) => (
          <group key={i} position={at}>
            <Flame lit={lit} size={flame} phase={i * 2.3} delay={1.15 + i * 0.14} />
            <Smoke active={smoky && !lit} size={flame * 5} phase={i * 1.7} />
          </group>
        ))}
      </group>
    </DropIn>
  );
}
