import type { Anchor, ToppingType } from '@sweet/shared';
import { material } from '../lib/materials';
import { Outline } from './Outline';
import { toppingDefs } from './toppings';

interface Props {
  type: ToppingType;
  seed: number;
  face?: Anchor['face'];
  /** Draws a soft outline in this color. */
  outline?: string | null;
}

export function ToppingModel({ type, seed, face = 'top', outline }: Props) {
  const def = toppingDefs[type];
  const look = def.looks[seed % def.looks.length]!;
  const scale = def.scale ?? 1;
  const flat = def.stands && face === 'side';
  const y = def.stands ? (flat ? def.stands.flat : def.stands.lift * scale) : 0;
  return (
    <mesh
      geometry={look} material={material(def.material, 'vertex')}
      scale={scale} position-y={y} rotation-x={flat ? -Math.PI / 2 : 0} castShadow receiveShadow
    >
      {outline && <Outline geometry={look} color={outline} />}
    </mesh>
  );
}
