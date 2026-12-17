import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { atRest, pose } from '../lib/pose';
import { tick } from '../lib/tick';

/** A happy little jelly wobble each time `beat` changes. */
export function Wobble({ beat, children }: { beat: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const time = useRef(Infinity);
  const seen = useRef(beat);
  useEffect(() => {
    if (seen.current === beat) return;
    seen.current = beat;
    time.current = 0;
  }, [beat]);
  useFrame((_, delta) => {
    const g = ref.current;
    if (!g || time.current > 1.4) return;
    time.current += tick(delta);
    const t = time.current;
    const decay = t > 1.4 ? 0 : Math.exp(-t * 4.2);
    const squash = 1 - 0.035 * decay * Math.sin(t * 19);
    g.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
    g.rotation.z = 0.016 * decay * Math.sin(t * 15);
    g.rotation.x = 0.01 * decay * Math.sin(t * 12 + 0.6);
  });
  return <group ref={ref} userData={pose(() => atRest(ref.current))}>{children}</group>;
}
