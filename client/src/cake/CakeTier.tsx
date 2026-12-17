import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  colors, outlineAt, seededRandom, spongeColors, sprinkleColors, TIER_HEIGHT, tierRadius, type Shape, type Tier,
} from '@sweet/shared';
import { material } from '../lib/materials';
import { Drip } from './Drip';
import { Rosettes, Ruffles, SmoothFrosting } from './Frosting';
import { nakedLayers } from './tierGeometry';

const DOTS = 200;
const dot = new THREE.SphereGeometry(0.024, 8, 6);
const dotMaterial = new THREE.MeshStandardMaterial({ roughness: 0.7 });

/** Rainbow flecks baked into the sponge layers. */
function Funfetti({ shape, index }: { shape: Shape; index: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const rand = seededRandom(index + 40);
    const o = new THREE.Object3D();
    for (let i = 0; i < DOTS; i++) {
      const p = outlineAt(shape, tierRadius(index), rand());
      const layer = Math.floor(rand() * 3);
      o.position.set(p.x - p.nx * 0.048, (layer + 0.14 + rand() * 0.5) * (TIER_HEIGHT / 3), p.z - p.nz * 0.048);
      o.rotation.set(0, Math.atan2(p.nx, p.nz), rand() * 3);
      o.scale.set(1.2, 0.7, 0.4);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, new THREE.Color(sprinkleColors[i % 5]));
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [shape, index]);
  return <instancedMesh ref={ref} args={[dot, dotMaterial, DOTS]} />;
}

function NakedTier({ shape, index, tier }: { shape: Shape; index: number; tier: Tier }) {
  const layers = nakedLayers(shape, index);
  return (
    <>
      {layers.sponge.map((g) => (
        <mesh key={g.uuid} geometry={g} material={material('sponge', spongeColors[tier.flavor])} castShadow receiveShadow />
      ))}
      {layers.cream.map((g) => (
        <mesh key={g.uuid} geometry={g} material={material('frosting', colors.cream)} castShadow receiveShadow />
      ))}
      {tier.flavor === 'funfetti' && <Funfetti shape={shape} index={index} />}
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
      {tier.drip !== 'none' && <Drip shape={shape} tier={index} type={tier.drip} seed={seed} overRuffles={tier.frosting === 'ruffles'} />}
    </group>
  );
}
