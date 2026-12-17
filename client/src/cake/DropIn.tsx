import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { atRest, pose } from '../lib/pose';
import { tick } from '../lib/tick';

interface Props {
  children: ReactNode;
  delay?: number;
  height?: number;
  /** How much it flattens on landing, 0..1. */
  squash?: number;
}

const FALL = 0.42;

/** Falls in from above, then lands with a springy squash and stretch. */
export function DropIn({ children, delay = 0, height = 2.5, squash = 0.28 }: Props) {
  const ref = useRef<THREE.Group>(null);
  const time = useRef(-delay);
  useFrame((_, delta) => {
    const g = ref.current;
    if (!g || time.current > FALL + 1.6) return;
    time.current += tick(delta);
    const t = time.current;
    g.visible = t > 0;
    if (t <= 0) return;
    if (t < FALL) {
      const k = t / FALL;
      g.position.y = height * (1 - k * k);
      const stretch = 1 + squash * 0.5 * k;
      g.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
      return;
    }
    const s = t - FALL;
    const y = s > 1.5 ? 1 : 1 - squash * Math.exp(-s * 5) * Math.cos(s * 17);
    g.position.y = 0;
    g.scale.set(1 / Math.sqrt(y), y, 1 / Math.sqrt(y));
  });
  return <group ref={ref} userData={pose(() => atRest(ref.current))} visible={false} position-y={height}>{children}</group>;
}
