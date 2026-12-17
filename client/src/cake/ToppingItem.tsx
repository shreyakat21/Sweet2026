import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Topping } from '@sweet/shared';
import { tick } from '../lib/tick';
import { DropIn } from './DropIn';
import { placeOn, type CakeBody } from './placement';
import { ToppingModel } from './ToppingModel';

interface Props {
  shape: CakeBody['shape'];
  tiers: CakeBody['tiers'];
  topping: Topping;
  delay?: number;
  outline?: string | null;
}

/** Places a topping on the cake so it stands along the surface normal. */
export function ToppingItem({ shape, tiers, topping, delay = 0, outline }: Props) {
  const { type, seed, anchor, rotation } = topping;
  const { position, quaternion } = useMemo(() => placeOn({ shape, tiers }, anchor), [shape, tiers, anchor]);
  const body = useRef<THREE.Group>(null);
  // Perks up while hovered or picked.
  useFrame((_, delta) => {
    const g = body.current;
    const size = outline ? 1.14 : 1;
    if (g && g.scale.x !== size) g.scale.setScalar(Math.abs(g.scale.x - size) < 0.002 ? size : THREE.MathUtils.damp(g.scale.x, size, 16, tick(delta)));
  });
  return (
    <group position={position} quaternion={quaternion}>
      <DropIn delay={delay} height={anchor.face === 'top' ? 2.2 : 1}>
        <group ref={body} rotation-y={rotation}>
          <ToppingModel type={type} seed={seed} face={anchor.face} outline={outline} />
        </group>
      </DropIn>
    </group>
  );
}
