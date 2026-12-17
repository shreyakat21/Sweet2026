import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  anchorFromPoint, MAX_TOPPINGS, perimeter, resolveAnchor, seededRandom, sprinkleColors, TIER_HEIGHT, tierRadius,
  type Shape, type Topping,
} from '@sweet/shared';
import { pose } from '../../lib/pose';
import { tick } from '../../lib/tick';
import { placeOn, type CakeBody } from '../placement';

const PER_PINCH = 26;
const SPREAD = 0.3;
const CAPACITY = MAX_TOPPINGS * PER_PINCH;
const FALL = 0.5;
const grain = new THREE.CapsuleGeometry(0.014, 0.052, 3, 6);
const grainMaterial = new THREE.MeshStandardMaterial({ roughness: 0.35 });
const ONE = new THREE.Vector3(1, 1, 1);

interface Grain {
  pinch: string;
  rest: THREE.Vector3;
  turn: THREE.Quaternion;
  normal: THREE.Vector3;
  color: THREE.Color;
  lag: number;
}

function scatter(cake: CakeBody, pinch: Topping): Grain[] {
  const { shape, tiers } = cake;
  const rand = seededRandom(pinch.seed);
  const { anchor } = pinch;
  const around = perimeter(shape, tierRadius(anchor.tier));
  return Array.from({ length: PER_PINCH }, () => {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * SPREAD;
    const dx = Math.cos(a) * d;
    const dy = Math.sin(a) * d;
    const side = anchor.face === 'side';
    // Follow the curve of the side, and keep grains on top from hanging past the edge.
    const [x, y, z] = resolveAnchor(shape, anchor).position;
    const at = side
      ? { ...anchor, u: anchor.u + dx / around, v: THREE.MathUtils.clamp(anchor.v + dy / TIER_HEIGHT, 0.05, 0.86) }
      : anchorFromPoint(shape, tiers.length, anchor.tier, 'top', [x + dx, y, z + dy]);
    const { position, quaternion } = placeOn(cake, at);
    const normal = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion);
    const rest = new THREE.Vector3(...position).addScaledVector(normal, 0.02);
    if (!side) rest.y += 0.02;
    const lie = new THREE.Euler(0, rand() * Math.PI * 2, Math.PI / 2 + (rand() - 0.5) * 0.4, 'YXZ');
    return {
      pinch: pinch.id, rest, normal, turn: quaternion.multiply(new THREE.Quaternion().setFromEuler(lie)),
      color: new THREE.Color(sprinkleColors[Math.floor(rand() * sprinkleColors.length)]),
      lag: rand() * 0.28,
    };
  });
}

/** Every pinch of sprinkles on the cake in one draw call. New pinches rain down and settle. */
interface Props {
  shape: Shape;
  tiers: CakeBody['tiers'];
  pinches: Topping[];
  delay?: number;
}

export function Sprinkles({ shape, tiers, pinches, delay = 0 }: Props) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const ages = useRef(new Map<string, number>());
  const moving = useRef(true);
  const grains = useMemo(() => pinches.flatMap((p) => scatter({ shape, tiers }, p)), [shape, tiers, pinches]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const live = new Set(pinches.map((p) => p.id));
    for (const id of ages.current.keys()) if (!live.has(id)) ages.current.delete(id);
    for (const p of pinches) if (!ages.current.has(p.id)) ages.current.set(p.id, -delay);
    mesh.count = grains.length;
    grains.forEach((g, i) => mesh.setColorAt(i, g.color));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    moving.current = true;
  }, [grains, pinches, delay]);

  useFrame((_, delta) => {
    const mesh = ref.current;
    if (!mesh || !moving.current) return;
    let busy = false;
    for (const [id, age] of ages.current) ages.current.set(id, age + tick(delta));
    const m = new THREE.Matrix4();
    const p = new THREE.Vector3();
    grains.forEach((g, i) => {
      const t = (ages.current.get(g.pinch)! - g.lag) / FALL;
      if (t < 1.5) busy = true;
      // Fall, then one small hop.
      const height = t < 1 ? 1 - Math.max(t, 0) ** 2 : t < 1.5 ? 0.05 * Math.sin((t - 1) * 2 * Math.PI) : 0;
      p.copy(g.rest).addScaledVector(g.normal, height * 0.9);
      m.compose(p, g.turn, ONE);
      if (t <= 0) m.scale(new THREE.Vector3(0, 0, 0));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    moving.current = busy;
  });

  // Falling grains are put back by the next frame.
  const landed = pose(() => {
    const m = new THREE.Matrix4();
    grains.forEach((g, i) => ref.current?.setMatrixAt(i, m.compose(g.rest, g.turn, ONE)));
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={ref} userData={landed} args={[grain, grainMaterial, CAPACITY]} castShadow frustumCulled={false} />;
}
