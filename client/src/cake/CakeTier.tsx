import { useMemo } from 'react';
import { colors, spongeColors, type Shape, type Tier } from '@sweet/shared';
import { material } from '../lib/materials';
import { Drip } from './Drip';
import { Rosettes, Ruffles, SmoothFrosting } from './Frosting';
import { nakedLayers } from './tierGeometry';

function NakedTier({ shape, index, tier }: { shape: Shape; index: number; tier: Tier }) {
  const layers = useMemo(() => nakedLayers(shape, index), [shape, index]);
  return (
    <>
      {layers.sponge.map((g) => (
        <mesh key={g.uuid} geometry={g} material={material('sponge', spongeColors[tier.flavor])} castShadow receiveShadow />
      ))}
      {layers.cream.map((g) => (
        <mesh key={g.uuid} geometry={g} material={material('frosting', colors.cream)} castShadow receiveShadow />
      ))}
    </>
  );
}

/** One tier with its frosting and drip. Sits on y = 0. */
export function CakeTier({ shape, index, tier, seed }: { shape: Shape; index: number; tier: Tier; seed: number }) {
  const props = { shape, tier: index, color: tier.frostingColor };
  return (
    <group>
      {tier.frosting === 'naked' && <NakedTier shape={shape} index={index} tier={tier} />}
      {tier.frosting === 'smooth' && <SmoothFrosting {...props} />}
      {tier.frosting === 'rosettes' && <Rosettes {...props} />}
      {tier.frosting === 'ruffles' && <Ruffles {...props} />}
      {tier.drip !== 'none' && <Drip shape={shape} tier={index} type={tier.drip} seed={seed} />}
    </group>
  );
}
