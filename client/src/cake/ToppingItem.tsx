import { useMemo } from 'react';
import * as THREE from 'three';
import { resolveAnchor, type Shape, type Topping } from '@sweet/shared';
import { DropIn } from './DropIn';
import { Cherry } from './toppings/Cherry';
import { Flower } from './toppings/Flower';
import { Macaron } from './toppings/Macaron';
import { Star } from './toppings/Star';
import { Strawberry } from './toppings/Strawberry';

const UP = new THREE.Vector3(0, 1, 0);

function Model({ topping: { type, seed, anchor } }: { topping: Topping }) {
  switch (type) {
    case 'strawberry': return <Strawberry />;
    case 'cherry': return <Cherry />;
    case 'macaron': return <Macaron seed={seed} />;
    case 'flower': return <Flower seed={seed} />;
    case 'star': return <Star upright={anchor.face === 'top'} big={anchor.face === 'top' && anchor.v < 0.1} />;
    default: return null;
  }
}

/** Places a topping on the cake so it stands along the surface normal. */
export function ToppingItem({ shape, topping, delay = 0 }: { shape: Shape; topping: Topping; delay?: number }) {
  const { position, quaternion } = useMemo(() => {
    const { position, normal } = resolveAnchor(shape, topping.anchor);
    return { position, quaternion: new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...normal)) };
  }, [shape, topping.anchor]);
  return (
    <group position={position} quaternion={quaternion}>
      <DropIn delay={delay} height={topping.anchor.face === 'top' ? 2.2 : 1}>
        <group rotation-y={topping.rotation}><Model topping={topping} /></group>
      </DropIn>
    </group>
  );
}
