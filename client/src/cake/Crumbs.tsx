import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { colors, type Anchor } from '@sweet/shared';
import { calm } from '../lib/calm';
import { onMoment } from '../lib/moments';
import { tick } from '../lib/tick';
import { useGame } from '../store/game';
import { placeOn } from './placement';

const POOL = 96;
const LIFE = 0.75;

/** Chubby little star. */
const star = (() => {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.026 : 0.05;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ExtrudeGeometry(shape.closePath(), { depth: 0.012, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }).center();
})();
const icing = new THREE.MeshStandardMaterial({ roughness: 0.4, emissive: '#ffffff', emissiveIntensity: 0.12 });

interface Bit { age: number; at: THREE.Vector3; speed: THREE.Vector3; spin: THREE.Vector3; size: number }

/** Sugar stars that hop out when something lands on the cake or leaves it. */
export function Crumbs() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const bits = useRef<Bit[]>(Array.from({ length: POOL }, () => ({
    age: LIFE, at: new THREE.Vector3(), speed: new THREE.Vector3(), spin: new THREE.Vector3(), size: 0,
  })));
  const next = useRef(0);
  const busy = useRef(true);

  useEffect(() => {
    const burst = (anchor: Anchor, tint: string, count: number, power: number) => {
      const { cake } = useGame.getState();
      const mesh = ref.current;
      if (!mesh || calm() || anchor.tier >= cake.tiers.length) return;
      const { position, quaternion } = placeOn(cake, anchor);
      const out = new THREE.Vector3(0, 1, 0).applyQuaternion(quaternion);
      const shades = [tint, colors.cream, colors.butter];
      for (let i = 0; i < count; i++) {
        const n = next.current++ % POOL;
        const bit = bits.current[n]!;
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.6;
        const ring = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).applyQuaternion(quaternion);
        bit.age = -Math.random() * 0.04;
        bit.at.set(...position).addScaledVector(out, 0.08).addScaledVector(ring, 0.12);
        bit.speed.copy(ring).multiplyScalar((0.7 + Math.random() * 0.5) * power).addScaledVector(out, (1.1 + Math.random() * 0.8) * power);
        bit.spin.set(Math.random() * 9, Math.random() * 9, Math.random() * 9);
        bit.size = 0.75 + Math.random() * 0.7;
        mesh.setColorAt(n, new THREE.Color(shades[i % 3]));
      }
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      busy.current = true;
    };
    return onMoment((m) => {
      if (m.kind === 'topping') burst(m.anchor, m.color, 9, 1);
      else if (m.kind === 'flag') burst(m.anchor, m.color, 16, 1.35);
      else if (m.kind === 'poof') burst(m.anchor, m.color, 7, 0.7);
    });
  }, []);

  useFrame((_, delta) => {
    const mesh = ref.current;
    if (!mesh || !busy.current) return;
    const dt = tick(delta);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s = new THREE.Vector3();
    busy.current = false;
    bits.current.forEach((bit, i) => {
      if (bit.age < LIFE) {
        busy.current = true;
        bit.age += dt;
        bit.speed.y -= 4.6 * dt;
        bit.at.addScaledVector(bit.speed, dt);
      }
      const k = THREE.MathUtils.clamp(bit.age / LIFE, 0, 1);
      // Pops in, then melts away.
      const size = bit.age < 0 ? 0 : bit.size * Math.min(1, k * 8) * (1 - k * k);
      e.set(bit.spin.x * k, bit.spin.y * k, bit.spin.z * k);
      mesh.setMatrixAt(i, m.compose(bit.at, q.setFromEuler(e), s.setScalar(size)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[star, icing, POOL]} frustumCulled={false} raycast={() => null} />;
}
