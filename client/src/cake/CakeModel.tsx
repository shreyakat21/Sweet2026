import { useMemo } from 'react';
import { tierBase, type Cake } from '@sweet/shared';
import { CakeTier } from './CakeTier';
import { DropIn } from './DropIn';
import { Sprinkles } from './toppings/Sprinkles';
import { ToppingItem } from './ToppingItem';

/** The whole cake, resting on y = 0. */
export function CakeModel({ cake }: { cake: Cake }) {
  const pinches = useMemo(() => cake.toppings.filter((t) => t.type === 'sprinkles'), [cake.toppings]);
  const solid = useMemo(() => cake.toppings.filter((t) => t.type !== 'sprinkles'), [cake.toppings]);
  const settled = 0.3 + cake.tiers.length * 0.28;
  return (
    <group>
      {cake.tiers.map((tier, i) => (
        <group key={i} position-y={tierBase(i)}>
          <DropIn delay={0.2 + i * 0.28} height={3} squash={0.2}>
            <CakeTier shape={cake.shape} index={i} tier={tier} seed={cake.seed} />
          </DropIn>
        </group>
      ))}
      <DropIn delay={settled} height={1.5} squash={0}>
        <Sprinkles shape={cake.shape} pinches={pinches} />
      </DropIn>
      {solid.map((t, i) => (
        <ToppingItem key={t.id} shape={cake.shape} topping={t} delay={settled + 0.15 + i * 0.045} />
      ))}
    </group>
  );
}
