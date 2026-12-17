import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import {
  frostingColors, outlineAt, perimeter, TIER_HEIGHT, tierRadius,
  type FrostingColor, type Shape,
} from '@sweet/shared';
import { material } from '../lib/materials';
import { rosetteGeometry, ruffleRibbons, smoothShell } from './tierGeometry';

interface Props {
  shape: Shape;
  tier: number;
  color: FrostingColor;
}

const rosette = rosetteGeometry();

export function SmoothFrosting({ shape, tier, color }: Props) {
  const geometry = useMemo(() => smoothShell(shape, tier), [shape, tier]);
  return <mesh geometry={geometry} material={material('frosting', frostingColors[color])} castShadow receiveShadow />;
}

/** Evenly spaced swirls around an edge of the tier. */
function RosetteRing({ shape, tier, color, y, inset, size }: Props & { y: number; inset: number; size: number }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const r = tierRadius(tier);
  const count = Math.round((perimeter(shape, r) * (1 - inset / r)) / (size * 1.85));
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const o = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const p = outlineAt(shape, r, i / count);
      o.position.set(p.x - p.nx * inset, y, p.z - p.nz * inset);
      o.rotation.set(0, i * 1.7, 0);
      o.scale.setScalar(size * (0.97 + (i % 3) * 0.03));
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [shape, r, count, y, inset, size]);
  return (
    <instancedMesh
      key={count} ref={ref} args={[rosette, undefined, count]}
      material={material('frosting', frostingColors[color])} castShadow receiveShadow
    />
  );
}

export function Rosettes(props: Props) {
  const size = [0.17, 0.14, 0.11][props.tier] ?? 0.11;
  return (
    <>
      <SmoothFrosting {...props} />
      <RosetteRing {...props} y={TIER_HEIGHT - 0.02} inset={size * 0.95} size={size} />
      <RosetteRing {...props} y={0} inset={-size * 0.35} size={size * 0.9} />
    </>
  );
}

export function Ruffles(props: Props) {
  const { shape, tier, color } = props;
  const ribbons = useMemo(() => ruffleRibbons(shape, tier), [shape, tier]);
  return (
    <>
      <SmoothFrosting {...props} />
      {ribbons.map((g) => (
        <mesh key={g.uuid} geometry={g} material={material('ribbon', frostingColors[color])} castShadow receiveShadow />
      ))}
    </>
  );
}
