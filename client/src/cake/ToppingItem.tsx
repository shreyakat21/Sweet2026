import { useMemo } from 'react';
import type { Topping } from '@sweet/shared';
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
  return (
    <group position={position} quaternion={quaternion}>
      <DropIn delay={delay} height={anchor.face === 'top' ? 2.2 : 1}>
        <group rotation-y={rotation}>
          <ToppingModel type={type} seed={seed} face={anchor.face} outline={outline} />
        </group>
      </DropIn>
    </group>
  );
}
