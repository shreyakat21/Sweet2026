import { dripColors, type DripType, type Shape } from '@sweet/shared';
import { material } from '../lib/materials';
import { dripGeometry } from './tierGeometry';

interface Props {
  shape: Shape;
  tier: number;
  type: Exclude<DripType, 'none'>;
  seed: number;
  overRuffles: boolean;
}

export function Drip({ shape, tier, type, seed, overRuffles }: Props) {
  const geometry = dripGeometry(shape, tier, seed, overRuffles ? 0.115 : 0);
  return <mesh geometry={geometry} material={material('glossy', dripColors[type])} castShadow receiveShadow />;
}
