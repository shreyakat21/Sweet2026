import { useMemo, useRef } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { colors, playerColors, type PlayerColor } from '@sweet/shared';
import { stickAxis } from '../flags/Flag';
import { merge, part, turned } from '../lib/geometry';
import { material } from '../lib/materials';
import { tick } from '../lib/tick';
import { buddy } from '../net/room';
import { useBuddy, useGame } from '../store/game';
import { labelPosition } from './labelPosition';
import { placeOn } from './placement';

/** A pointer that hasn't moved for this long is probably just resting there. */
const IDLE_MS = 8000;
const UP = new THREE.Vector3(0, 1, 0);

/** Piping bag standing on its nozzle: a dab of cream, a gold tip, soft folds, and a twisted top. */
function bagGeometry(color: PlayerColor): THREE.BufferGeometry {
  const tint = new THREE.Color(playerColors[color]);
  const folds = (a: number, row: number) => 1 + (row > 1 ? 0.045 : 0.015) * Math.sin(a * 9 + row * 0.5);
  const cloth = turned([[0.001, 0.13], [0.062, 0.13], [0.085, 0.2], [0.125, 0.31], [0.158, 0.42], [0.165, 0.5], [0.135, 0.57], [0.07, 0.615], [0.045, 0.64]], 72, folds);
  const ruffle = turned([[0.045, 0.635], [0.075, 0.67], [0.125, 0.74], [0.11, 0.745], [0.05, 0.68], [0.001, 0.67]], 72, (a, row) => 1 + (row > 0 && row < 4 ? 0.16 : 0) * Math.sin(a * 7));
  return merge([
    part(new THREE.SphereGeometry(0.034, 16, 10), colors.cream, { position: [0, 0.018, 0], scale: [1, 0.75, 1] }),
    part(turned([[0.001, 0.015], [0.02, 0.015], [0.062, 0.15], [0.066, 0.165], [0.001, 0.165]], 32), colors.gold),
    part(cloth, `#${tint.getHexString()}`),
    part(ruffle, `#${tint.clone().lerp(new THREE.Color('#ffffff'), 0.35).getHexString()}`),
    part(new THREE.TorusGeometry(0.052, 0.017, 10, 28), colors.cream, { position: [0, 0.637, 0], rotation: [Math.PI / 2, 0, 0] }),
  ]);
}

/** The other player's pointer: a little piping bag hopping around the cake with their name on it. */
export function BuddyBag() {
  const player = useBuddy();
  const color = player?.color ?? 'mint';
  const geometry = useMemo(() => bagGeometry(color), [color]);
  const root = useRef<THREE.Group>(null);
  const bag = useRef<THREE.Mesh>(null);
  const label = useRef<HTMLDivElement>(null);
  const motion = useRef({ size: 0, poke: buddy.poke, since: 9 });

  useFrame(({ clock }, delta) => {
    const g = root.current;
    const b = bag.current;
    if (!g || !b) return;
    const dt = tick(delta);
    const m = motion.current;
    const { cake } = useGame.getState();
    const resting = performance.now() - buddy.at > IDLE_MS;
    const anchor = buddy.anchor && !resting && buddy.anchor.tier < cake.tiers.length ? buddy.anchor : null;
    const hidden = m.size < 0.02;
    m.size = THREE.MathUtils.damp(m.size, anchor ? 1 : 0, 14, dt);
    g.visible = m.size > 0.02;
    if (label.current) label.current.style.opacity = String(m.size > 0.5 ? 1 : 0);
    if (anchor) {
      const [x, y, z] = placeOn(cake, anchor).position;
      const turn = new THREE.Quaternion().setFromUnitVectors(UP, stickAxis(cake, anchor));
      // Appears in place, then glides between updates.
      const k = hidden ? 1 : 1 - Math.exp(-dt * 16);
      g.position.lerp(new THREE.Vector3(x, y, z), k);
      g.quaternion.slerp(turn, k);
    }
    if (m.poke !== buddy.poke) {
      m.poke = buddy.poke;
      m.since = 0;
    }
    m.since += dt;
    // A squeeze each time they add something.
    const squeeze = Math.exp(-m.since * 6) * Math.cos(m.since * 20);
    g.scale.setScalar(m.size * 1.3);
    b.position.y = 0.06 + Math.sin(clock.elapsedTime * 3.2) * 0.018 - 0.07 * squeeze;
    b.rotation.z = -0.28;
    b.scale.set(1 - 0.2 * squeeze, 1 + 0.12 * squeeze, 1 - 0.2 * squeeze);
  });

  if (!player) return null;
  return (
    <group ref={root} visible={false}>
      <mesh ref={bag} geometry={geometry} material={material('ribbon', 'vertex')} castShadow raycast={() => null} />
      <Html center calculatePosition={labelPosition} position={[0.2, 0.95, 0]} zIndexRange={[9, 0]} style={{ pointerEvents: 'none' }}>
        <div ref={label} className="rounded-full px-2.5 py-0.5 text-sm font-bold whitespace-nowrap text-cocoa shadow-[0_3px_0_rgb(92_58_46/0.18)] transition-opacity" style={{ background: playerColors[color], opacity: 0 }}>
          {player.name}
        </div>
      </Html>
    </group>
  );
}
