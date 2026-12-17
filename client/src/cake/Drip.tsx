import { useMemo } from 'react';
import { dripColors, type DripType, type Shape } from '@sweet/shared';
import { material } from '../lib/materials';
import { dripGeometry } from './tierGeometry';

interface Props {
  shape: Shape;
  tier: number;
  type: Exclude<DripType, 'none'>;
  seed: number;
}

export function Drip({ shape, tier, type, seed }: Props) {
  const geometry = useMemo(() => dripGeometry(shape, tier, seed), [shape, tier, seed]);
  return <mesh geometry={geometry} material={material('glossy', dripColors[type])} castShadow receiveShadow />;
}
